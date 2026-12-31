// Bounded, read-only advisory reports. Verified import cycles are not runtime cycles.
import {isJsGrammar} from './treeSitter.mjs'

function stronglyConnectedComponents(paths,edges) {
 const nodes=new Set(paths), outgoing=new Map(), reverse=new Map()
 for(const p of nodes){outgoing.set(p,[]);reverse.set(p,[])}
 for(const e of edges)if(e.status==='verified'&&nodes.has(e.from)&&nodes.has(e.to)){
  outgoing.get(e.from).push(e.to);reverse.get(e.to).push(e.from)
 }
 const seen=new Set(),order=[]
 // Iterative DFS (large repositories do not consume the JS call stack).
 for(const root of nodes){
  if(seen.has(root))continue
  seen.add(root)
  const stack=[[root,0]]
  while(stack.length){
   const frame=stack.at(-1), next=outgoing.get(frame[0])
   if(frame[1]<next.length){
    const target=next[frame[1]++]
    if(!seen.has(target)){seen.add(target);stack.push([target,0])}
   }else{order.push(frame[0]);stack.pop()}
  }
 }
 const assigned=new Set(),groups=[]
 for(let i=order.length-1;i>=0;i--){
  const root=order[i]
  if(assigned.has(root))continue
  assigned.add(root)
  const members=[],stack=[root]
  while(stack.length){
   const current=stack.pop();members.push(current)
   for(const source of reverse.get(current))if(!assigned.has(source)){assigned.add(source);stack.push(source)}
  }
  if(members.length>1||outgoing.get(root).includes(root))groups.push(members.sort())
 }
 return groups.sort((a,b)=>b.length-a.length||a[0].localeCompare(b[0]))
}
const packageName=specifier=>{
 if(typeof specifier!=='string'||specifier.startsWith('.')||specifier.startsWith('/')||specifier.startsWith('#')||specifier.includes(':'))return null
 const parts=specifier.split('/')
 return specifier.startsWith('@')?parts.slice(0,2).join('/'):parts[0]
}
function npmReview(data,limit){
 const manifests=data.manifests.filter(m=>m.name==='package.json')
 const parsed=[...data.syntax.values()].filter(s=>isJsGrammar(s.grammar))
 const partial=data.coverage.fileLimitReached||data.coverage.skippedSourceFiles>0
 const reasons=[]
 if(manifests.length!==1||manifests[0].path!=='package.json')reasons.push('Only a single root package.json is supported; workspaces/nested packages are not inferred.')
 if(partial||!parsed.length||parsed.some(s=>!s.ok||s.dynamic))reasons.push('Incomplete JS/TS syntax coverage or dynamic imports; absence is not reliable.')
 if(data.sourceFiles.some(f=>!['javascript','typescript','sql'].includes(f.language)))reasons.push('Mixed-language source may access packages outside this analyzer.')
 let pkg
 try{pkg=JSON.parse(manifests[0]?.content??'{}')}catch{reasons.push('Invalid package manifest.')}
 const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
 if(!record(pkg)||['dependencies','devDependencies','optionalDependencies','peerDependencies','scripts'].some(k=>Object.hasOwn(pkg,k)&&!record(pkg[k])))reasons.push('Invalid package manifest shape.')
 if(pkg?.workspaces)reasons.push('Workspace dependency ownership is not evaluated.')
 if(reasons.length)return {status:'unavailable',reasons,declared:0,observed:0,totalCandidates:0,candidates:[],truncated:false}
 const declared=Object.keys(pkg.dependencies??{}).filter(n=>/^(?:@[a-zA-Z0-9_.-]+\/)?[a-zA-Z0-9_.-]+$/.test(n)).sort()
 const protectedNames=new Set([...Object.keys(pkg.optionalDependencies??{}),...Object.keys(pkg.peerDependencies??{}),...Object.keys(pkg.devDependencies??{}),...(Array.isArray(pkg.bundledDependencies)?pkg.bundledDependencies:[]),...(Array.isArray(pkg.bundleDependencies)?pkg.bundleDependencies:[])])
 const used=new Set()
 for(const s of parsed)for(const item of s.imports){const name=packageName(item.specifier);if(name)used.add(name)}
 // Script mentions only protect candidates; a bin alias or generated config can still hide real use.
 const scripts=Object.values(pkg.scripts??{}).filter(x=>typeof x==='string').join('\n')
 for(const token of scripts.match(/(?:@[A-Za-z0-9_.-]+\/)?[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*/g)??[]){const name=packageName(token);if(name)used.add(name)}
 const candidates=declared.filter(name=>!used.has(name)&&!protectedNames.has(name))
 return {status:'review-required',declared:declared.length,observed:declared.filter(n=>used.has(n)).length,totalCandidates:candidates.length,
  candidates:candidates.slice(0,limit).map(name=>({name,path:'package.json',kind:'unobserved-npm-dependency',status:'inferred',reason:'No matching literal JS/TS import, require, re-export or package script token in the bounded scan.'})),truncated:candidates.length>limit,
  limitations:['Dependency use through plugin discovery, binary aliases, configuration, generated code and runtime loading can be missed. Not proof of unused dependencies. Dev, peer, optional and bundled dependencies are not candidates.']}
}
export function getCodeHealth(data,{limit=50}={}){
 if(!Number.isInteger(limit)||limit<1||limit>200)throw new RangeError('Limit must be between 1 and 200.')
 const groups=stronglyConnectedComponents(data.sourceFiles.map(f=>f.path),data.dependencies.edges)
 const selected=groups.slice(0,limit), memberToGroup=new Map(), evidence=selected.map(()=>[])
 selected.forEach((members,i)=>members.forEach(p=>memberToGroup.set(p,i)))
 for(const e of data.dependencies.edges){
  const i=memberToGroup.get(e.from)
  if(i!==undefined&&i===memberToGroup.get(e.to)&&e.status==='verified'&&evidence[i].length<20)evidence[i].push({from:e.from,to:e.to,path:e.evidence?.path??e.from,line:e.line,status:'verified'})
 }
 const languages={}
 for(const file of data.sourceFiles){
  const item=languages[file.language]??={files:0,treeSitterParsed:0,heuristicFallback:0}
  item.files++
  const parsed=data.syntax.get(file.path)
  if(parsed?.ok)item.treeSitterParsed++
  else if(parsed)item.heuristicFallback++
 }
 return {analysis:'bounded-static-code-health',coverage:{...data.coverage,languages},cycles:{totalGroups:groups.length,truncated:groups.length>limit,groups:selected.map((members,i)=>({status:'verified-import-cycle',memberCount:members.length,members:members.slice(0,100),membersTruncated:members.length>100,evidence:evidence[i],evidenceLimit:20}))},
  npmDependencies:npmReview(data,limit),
  limitations:['Cycles are strongly connected groups of verified indexed static imports, not runtime recursion. Partial scans may miss cycles.','Dependency candidates are advisory; never delete or uninstall based only on this report.','All scanning is local; no commands, package scripts or source code are executed.']}
}
