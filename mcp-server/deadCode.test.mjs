import test from 'node:test'
import assert from 'node:assert/strict'
import {findDeadCode} from './deadCode.mjs'
import {withSyntaxTree} from './treeSitter.mjs'
const snap=(sources,extra={})=>({sourceFiles:Object.entries(sources).map(([path,content])=>({path,content})),manifests:[{name:'package.json',path:'package.json',content:'{"private":true}'}],...extra})
test('real AST finds unreachable file, unused local function and private export',async()=>{
 const report=await findDeadCode(snap({'src/main.ts':"import {used} from './util'; used()", 'src/util.ts':"export function used(){}; export const junk=1; function orphan(){}; // orphan()",'src/old.ts':"export function abandoned(){}"}))
 assert.deepEqual(report.counts,{unusedFiles:1,unusedFunctions:1,unusedExports:1})
 assert.equal(report.coverage.parsed,3)
 assert.ok(report.findings.every(f=>f.status==='candidate'))
})
test('dynamic imports and incomplete coverage suppress file and export claims',async()=>{
 const report=await findDeadCode(snap({'main.ts':"import(name);",'unused.ts':'export function abandoned(){}'},{coverage:{skippedSourceFiles:1}}))
 assert.equal(report.reachabilityComplete,false)
 assert.equal(report.counts.unusedFiles,0);assert.equal(report.counts.unusedExports,0)
 await assert.rejects(findDeadCode(snap({'main.ts':'let x=1'}),{entryPoints:['../outside.js']}),/indexed/)
})
test('TSX and Python grammars parse actual syntax',async()=>{
 assert.equal(await withSyntaxTree('App.tsx','const App=()=> <div>Hello</div>',root=>root.hasError),false)
 assert.equal(await withSyntaxTree('example.py','def hello():\n    return 1',root=>root.hasError),false)
})
