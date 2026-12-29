// Usage: node scripts/generate-public-examples.mjs /path/to/parent-of-clones
// Scans known public clones locally; emits only graph metadata, not source bodies.
import {createCodebaseService} from '../mcp-server/codebase.mjs'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
const base=process.argv[2]
if(!base)throw Error('Provide parent folder containing express, flask, supabase-js and takenote clones.')
const targets=[['express','expressjs/express'],['flask','pallets/flask'],['supabase-js','supabase/supabase-js'],['takenote','taniarascia/takenote'],['full-stack','DevAtlas full-stack example']]
await mkdir('public/examples',{recursive:true})
for(const [id,repository] of targets){
 const sample=id==='full-stack'
 const root=sample?path.resolve('examples/full-stack'):path.resolve(base,id)
 const commit=sample?'local-example':execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim()
 const branch=sample?'example':execFileSync('git',['-C',root,'branch','--show-current'],{encoding:'utf8'}).trim()
 const service=await createCodebaseService(root),summary=await service.refresh()
 const files=service.listModules().modules.flatMap(m=>service.getModule(m.id).files).filter(f=>f.language!=='config').map(({path,language})=>({path,language}))
 const deps=files.flatMap(f=>service.getDependencies(f.path).outgoing.map(({from,to,line,status})=>({from,to,line,status})))
 const arch=service.getFullStackArchitecture({limit:2000})
 const dead=service.findDeadCode({limit:30})
 const graph={schemaVersion:1,kind:'authorized-github-graph',repository,branch,commit,generatedAt:summary.repository.indexedAt,files,dependencies:deps,nodes:arch.nodes.map(n=>({id:n.id,label:n.label,type:n.type,path:n.evidence.path,line:n.evidence.lineStart,status:n.evidence.status})),edges:arch.edges.map(e=>({id:e.id,from:e.from,to:e.to,type:e.type,path:e.evidence.path,line:e.evidence.lineStart,status:e.status})),partial:summary.coverage.skippedSourceFiles>0||summary.coverage.fileLimitReached||arch.resultTruncated}
 const snapshot={graph,architecture:{schemaVersion:arch.schemaVersion,kind:arch.kind,generatedAt:arch.generatedAt,nodes:arch.nodes,edges:arch.edges.map(({id,from,to,type,status,evidence})=>({id,from,to,type,status,evidence,detail:''})),unresolved:[],summary:arch.summary,limitations:arch.limitations},dead:{counts:dead.counts,totalCandidates:dead.totalCandidates,candidates:dead.candidates,coverage:{parsedFiles:dead.coverage.parsedFiles,parserFailures:dead.coverage.parserFailures}},coverage:summary.coverage}
 await writeFile('public/examples/'+id+'.json',JSON.stringify(snapshot)+'\n')
 console.log(repository,commit.slice(0,8),files.length,deps.length,arch.summary,dead.totalCandidates)
}
