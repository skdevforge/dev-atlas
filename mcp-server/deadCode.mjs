// Knip-inspired graph reachability; independent implementation, no code deletion.
import path from 'node:path'
import {isJsGrammar} from './treeSitter.mjs'
const normalize = value=>String(value).replace(/^\.\//,'').replace(/\\/g,'/')
const convention = /(?:^|\/)(?:index|main|app|server|cli|entry|[\w.-]+\.test|[\w.-]+\.spec|[\w.-]+\.config|route|page|layout|middleware)\.[cm]?[jt]sx?$|(?:^|\/)(?:tests?|__tests__|pages|routes|scripts|migrations|fixtures|examples|functions|api)\//i
function manifestEntries(manifests,paths){
 const entries=new Set()
 for(const manifest of manifests.filter(m=>m.name==='package.json')){
  try{
   const pkg=JSON.parse(manifest.content),dir=path.posix.dirname(manifest.path)
   const visit=value=>{
    if(typeof value==='string'){
     if(value.includes('*')){const prefix=path.posix.join(dir,value.split('*')[0]);for(const p of paths)if(p.startsWith(prefix))entries.add(p);return}
     const p=path.posix.normalize(path.posix.join(dir,value))
     for(const candidate of [p,p+'.js',p+'.ts',p+'/index.js',p+'/index.ts'])if(paths.has(candidate))entries.add(candidate)
    }else if(value&&typeof value==='object')Object.values(value).forEach(visit)
   }
   for(const v of [pkg.main,pkg.module,pkg.types,pkg.bin,pkg.exports])visit(v)
   for(const script of Object.values(pkg.scripts||{}))if(typeof script==='string')for(const token of script.match(/[\w./-]+\.[cm]?[jt]sx?\b/g)||[])visit(token)
  }catch{}
 }
 return entries
}
export function findDeadCode({sourceFiles,syntax,dependencies,manifests,coverage},{entryFiles=[],limit=100}={}){
 if(!Number.isInteger(limit)||limit<1||limit>500||!Array.isArray(entryFiles)||entryFiles.length>100)throw new RangeError('Invalid dead-code query limits')
 const jsSyntax=new Map([...syntax].filter(([,v])=>isJsGrammar(v.grammar)))
 const parsed=new Map([...jsSyntax].filter(([,v])=>v.ok))
 const paths=new Set(parsed.keys())
 const explicit=entryFiles.map(normalize)
 for(const file of explicit)if(!paths.has(file))throw Error('Entry file is not a successfully parsed JS/TS source: '+file)
 const roots=manifestEntries(manifests,paths)
 for(const p of paths)if(convention.test(p))roots.add(p)
 for(const p of explicit)roots.add(p)
 const outgoing=new Map(), incoming=new Map()
 for(const edge of dependencies.edges){
  if(!outgoing.has(edge.from))outgoing.set(edge.from,[])
  outgoing.get(edge.from).push(edge.to)
  if(!incoming.has(edge.to))incoming.set(edge.to,[])
  incoming.get(edge.to).push(edge)
 }
 const reached=new Set(roots),queue=[...roots]
 for(let i=0;i<queue.length;i++)for(const target of outgoing.get(queue[i])||[])if(!reached.has(target)){reached.add(target);queue.push(target)}
 const candidates=[]
 const add=(kind,file,line,name,reason)=>candidates.push({kind,path:file,line,name,status:'inferred',confidence:'review-required',reason})
 for(const [file,meta] of parsed){
  if(roots.size&&!reached.has(file))add('unreachable-file',file,1,file,'No indexed import path from the detected or supplied entry files.')
  // Protect package/public/conventional entry exports. Wildcard and CJS consumers protect all exports.
  const used=new Set()
  for(const edge of incoming.get(file)||[]){
   const source=parsed.get(edge.from)
   const items=source?.imports.filter(i=>i.specifier===edge.specifier&&i.line===edge.line)
   for(const name of items?.length?items.flatMap(i=>i.names):['*'])used.add(name)
  }
  if(roots.size&&reached.has(file)&&!roots.has(file)&&!used.has('*')){
   for(const exp of meta.exports)if(!used.has(exp.name))add('unused-export',file,exp.line,exp.name,'No indexed named import or re-export references this export.')
  }
  for(const local of meta.locals)if(!local.exported&&!meta.exports.some(exp=>exp.local===local.name||exp.name===local.name)&&meta.references.get(local.name)===1)
   add('unreferenced-function',file,local.line,local.name,'Top-level non-exported function name appears only at its declaration in the parsed file.')
 }
 const counts={}
 for(const item of candidates)counts[item.kind]=(counts[item.kind]||0)+1
 const dynamic=[...parsed.values()].filter(v=>v.dynamic).length
 const unresolvedRelative=dependencies.unresolved.filter(x=>x.specifier?.startsWith('.')).length
 const failed=[...jsSyntax.values()].filter(v=>!v.ok).length
 return {analysis:'tree-sitter-js-ts-static',entryFiles:[...roots].sort().slice(0,200),entryFilesCount:roots.size,coverage:{...coverage,parsedFiles:parsed.size,parserFailures:failed,unsupportedSourceFiles:sourceFiles.length-jsSyntax.size,dynamicImportFiles:dynamic,unresolvedRelativeImports:unresolvedRelative},counts,totalCandidates:candidates.length,candidates:candidates.slice(0,limit),truncated:candidates.length>limit,limitations:['Candidates only: do not delete automatically.','JS/JSX/TS/TSX only; entry discovery is conservative, not a complete framework/plugin resolver.','Aliases, dynamic imports, reflection, public APIs, JSX/framework registration, partial scans and unsupported languages can cause false positives.',...(!roots.size?['No entry files detected; unreachable files and unused exports are suppressed. Supply entry_files.']:[])]}
}
