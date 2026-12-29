import path from 'node:path'
import { grammarForPath, withSyntaxTree } from './treeSitter.mjs'
const JS = new Set(['javascript','typescript','tsx'])
const MAX_AST_FILES=2000, MAX_NODES=500000
const fileTypes=['','.ts','.tsx','.js','.jsx','.mjs','.cjs','.mts','.cts']
const conventional=/(?:^|\/)(?:index|main|app|server|cli|entry(?:-client|-server)?)(?:\.[cm]?[jt]sx?)$/i
const framework=/(?:^|\/)(?:pages|routes|app|tests?|__tests__|scripts|migrations|functions|fixtures|examples|stories)(?:\/|$)|\.(?:test|spec|config|stories)\.[cm]?[jt]sx?$/i
function resolveLocal(from,spec,paths) {
 if (!spec.startsWith('.')) return null
 const base=path.posix.normalize(path.posix.join(path.posix.dirname(from),spec))
 if (base.startsWith('../') || base==='..') return null
 const variants=[base,...fileTypes.slice(1).map(ext=>base+ext),...fileTypes.slice(1).map(ext=>base+'/index'+ext)]
 if (/\.[cm]?js$/.test(base)) variants.push(base.replace(/\.[cm]?js$/,'.ts'),base.replace(/\.[cm]?js$/,'.tsx'))
 const matches=[...new Set(variants.filter(v=>paths.has(v)))]
 return matches.length===1?matches[0]:null
}
function literal(node) {
 if (!node||node.type!=='string') return null
 const raw=node.text
 return /^['"][^'"\\\r\n]*['"]$/.test(raw)?raw.slice(1,-1):null
}
function extract(root) {
 const refs=new Map(), imports=[], declared=[], exports=[], flags=new Set()
 let visited=0
 const stack=[root]
 const mark=(node)=>{if(node)refs.set(node.text,(refs.get(node.text)??0)+1)}
 for(const top of root.namedChildren) {
  const exported=top.type==='export_statement'
  const declaration=exported?top.childForFieldName('declaration'):top
  if (exported&&!declaration) flags.add('re-export or indirect export')
  if(declaration?.type==='function_declaration'||declaration?.type==='generator_function_declaration') {
   const name=declaration.childForFieldName('name')
   if(name?.type==='identifier') (exported?exports:declared).push({name:name.text,line:name.startPosition.row+1})
  }
  if(exported&&declaration?.type==='lexical_declaration') for(const d of declaration.namedChildren) {
   const name=d.childForFieldName('name')
   if(name?.type==='identifier') exports.push({name:name.text,line:name.startPosition.row+1})
  }
  if(exported&&/\bdefault\b/.test(top.text.slice(0,30))) flags.add('default export')
 }
 while(stack.length) {
  const node=stack.pop()
  if(++visited>MAX_NODES) {flags.add('AST node budget exceeded');break}
  if(['identifier','type_identifier','shorthand_property_identifier','property_identifier'].includes(node.type))mark(node)
  if(node.type==='import_statement'||node.type==='export_statement') {
   const source=node.childForFieldName('source')
   if(source) { const value=literal(source); if(value)imports.push(value); else flags.add('nonliteral module reference') }
  }
  if(node.type==='call_expression') {
   const fn=node.childForFieldName('function')
   if(fn?.type==='import'||fn?.text==='require'||fn?.text==='require.resolve') {
    const args=node.childForFieldName('arguments')
    const value=literal(args?.namedChildren[0])
    if(value) imports.push(value);else flags.add('dynamic module reference')
    // CommonJS and dynamic imports can consume exports via non-static names.
    flags.add('dynamic or CommonJS import')
   }
   if(fn?.text==='eval'||fn?.text==='Function'||fn?.text==='import.meta.glob')flags.add('runtime name or glob lookup')
  }
  if(node.type==='assignment_expression'&&/^(?:module\.exports|exports\.)/.test(node.childForFieldName('left')?.text??''))flags.add('CommonJS exports')
  for(const child of node.namedChildren)stack.push(child)
 }
 return {refs,imports,declared,exports,flags:[...flags],syntaxError:root.hasError}
}
function manifestRoots(manifests,paths) {
 const roots=new Set();let privateRoot=false,uncertain=false
 function values(v){return typeof v==='string'?[v]:v&&typeof v==='object'?Object.values(v).flatMap(values):[]}
 for(const file of manifests.filter(f=>f.name==='package.json')) {
  try {
   const m=JSON.parse(file.content)
   if(file.path==='package.json')privateRoot=m.private===true&&!m.workspaces
   if(m.workspaces||m.imports||m.scripts&&Object.keys(m.scripts).length)uncertain=true
   const dir=path.posix.dirname(file.path)
   for(const item of [m.main,m.module,m.types,m.browser,m.bin,m.exports].flatMap(values)) {
    const candidate=path.posix.normalize(path.posix.join(dir,item))
    if(paths.has(candidate))roots.add(candidate);else uncertain=true
   }
  }catch{uncertain=true}
 }
 return {roots,privateRoot,uncertain}
}
export async function findDeadCode(snapshot,{entryPoints=[],limit=100}={}) {
 const files=snapshot.sourceFiles.filter(f=>JS.has(grammarForPath(f.path)))
 const selected=files.slice(0,MAX_AST_FILES)
 const paths=new Set(files.map(f=>f.path)), records=new Map(), blockers=new Set(), findings=[]
 const coverage={eligible:files.length,parsed:0,syntaxErrors:0,otherLanguageFiles:snapshot.sourceFiles.length-files.length,indexPartial:Boolean(snapshot.coverage?.skippedSourceFiles||snapshot.coverage?.fileLimitReached),truncated:files.length>selected.length}
 if(coverage.indexPartial||coverage.truncated)blockers.add('Incomplete repository coverage')
 const manifest=manifestRoots(snapshot.manifests??[],paths)
 const roots=new Set([...manifest.roots,...files.filter(f=>conventional.test(f.path)||framework.test(f.path)).map(f=>f.path)])
 for(const point of entryPoints) {
  if(!paths.has(point))throw Error('Entry point must be an indexed JS/TS path: '+point)
  roots.add(point)
 }
 for(const file of selected) {
  try {
   const record=await withSyntaxTree(file.path,file.content,extract)
   if(!record||record.syntaxError||record.flags.includes('AST node budget exceeded')){coverage.syntaxErrors++;blockers.add('Syntax errors or AST budget');continue}
   coverage.parsed++
   records.set(file.path,record)
   for(const flag of record.flags)if(flag!=='default export')blockers.add(flag)
  }catch{coverage.syntaxErrors++;blockers.add('Parser failure')}
 }
 const graph=new Map(), counts=new Map()
 for(const [file,record] of records) {
  const edges=[]
  for(const spec of record.imports) {
   const to=resolveLocal(file,spec,paths)
   if(to)edges.push(to)
   else if(spec.startsWith('.')||spec.startsWith('@/')||spec.startsWith('~/')||spec.startsWith('#'))blockers.add('Unresolved local or aliased import')
  }
  graph.set(file,edges)
  for(const [name,count] of record.refs)counts.set(name,(counts.get(name)??0)+count)
 }
 // No root guessing for library reachability without confirmed or user-specified roots.
 if(!roots.size)blockers.add('No entry points discovered')
 if(manifest.uncertain&&!entryPoints.length)blockers.add('Package scripts, workspaces or unresolved package entries may load files')
 if(coverage.otherLanguageFiles)blockers.add('Non-JS/TS source may reference JS/TS files')
 const reachable=new Set(), queue=[...roots]
 while(queue.length){const item=queue.pop();if(reachable.has(item))continue;reachable.add(item);for(const next of graph.get(item)??[])queue.push(next)}
 const complete=blockers.size===0
 const add=(kind,file,line,name,reason)=>findings.push({kind,path:file,line,name,reason,status:'candidate'})
 for(const [file,record] of records) {
  if(complete&&!reachable.has(file))add('unused_file',file,1,null,'No static import path from discovered or supplied entry points.')
  if(!record.flags.some(flag=>flag.includes('runtime')||flag.includes('CommonJS'))&&!record.flags.includes('re-export or indirect export')) {
   for(const declaration of record.declared)if(record.refs.get(declaration.name)===1)add('unused_function',file,declaration.line,declaration.name,'Top-level non-exported function name has no other identifier occurrence in this file.')
  }
  if(complete&&manifest.privateRoot&&!roots.has(file)&&reachable.has(file)&&!record.flags.length) {
   for(const declaration of record.exports)if(counts.get(declaration.name)===1)add('unused_export',file,declaration.line,declaration.name,'Named export in a private package has no other indexed identifier occurrence.')
  }
 }
 return {kind:'dead-code-candidates',parser:'tree-sitter-wasm',coverage,entryPoints:[...roots].sort(),reachabilityComplete:complete,blockers:[...blockers].sort(),counts:{unusedFiles:findings.filter(f=>f.kind==='unused_file').length,unusedFunctions:findings.filter(f=>f.kind==='unused_function').length,unusedExports:findings.filter(f=>f.kind==='unused_export').length},findings:findings.slice(0,limit),truncated:findings.length>limit,limitations:['JS/TS/JSX/TSX candidate analysis only. No code is executed or changed.','Dynamic loading, aliases, framework conventions, generated code and external callers can hide real usage. Review all findings; do not auto-delete.','Export candidates are limited to private packages with no detected analysis blockers. Refresh the repository after changes.']}
}
