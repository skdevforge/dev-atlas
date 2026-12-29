import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {createCodebaseService} from './codebase.mjs'
import {parseSyntax} from './treeSitter.mjs'
test('Tree-sitter handles multiline imports, comments, arrow functions and aliased exports',async()=>{
 const actual=await parseSyntax({path:'src/a.ts',language:'typescript',content:"// function fake(){}\nimport {\n live as useLive\n} from './b'\nexport const liveFn = () => useLive()\nfunction unused() {}\nexport { liveFn as other }"})
 assert.equal(actual.ok,true)
 assert.deepEqual(actual.symbols.map(x=>x.name),['liveFn','unused'])
 assert.deepEqual(actual.imports[0].names,['live'])
 assert.ok(actual.exports.some(x=>x.name==='other'))
})
test('dead-code reports unreachable cycle, unused export, local function; protects explicitly used names and entry exports',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'devatlas-dead-'))
 try{
  await mkdir(path.join(root,'src'))
  const files={
   'package.json':'{"main":"src/main.ts"}',
   'src/main.ts':"import {\n live as alias\n} from './lib'; alias(); export function publicAPI(){}",
   'src/lib.ts':"export function live(){}; export function stale(){}; function unused(){}; function kept(){}; kept();",
   'src/orphan.ts':"import './cycle'; export function disconnected(){}",
   'src/cycle.ts':"import './orphan'",
  }
  for(const [name,content] of Object.entries(files))await writeFile(path.join(root,name),content)
  const service=await createCodebaseService(root)
  const summary=await service.refresh()
  assert.equal(summary.coverage.treeSitterParsedFiles,4)
  const report=service.findDeadCode()
  assert.ok(report.candidates.some(c=>c.kind==='unreachable-file'&&c.path==='src/orphan.ts'))
  assert.ok(report.candidates.some(c=>c.name==='stale'&&c.kind==='unused-export'))
  assert.ok(report.candidates.some(c=>c.name==='unused'&&c.kind==='unreferenced-function'))
  assert.ok(!report.candidates.some(c=>['live','kept','publicAPI'].includes(c.name)))
  assert.ok(report.candidates.every(c=>c.status==='inferred'))
  assert.throws(()=>service.findDeadCode({entryFiles:['../outside.ts']}),/not a successfully parsed/)
  const bounded=service.findDeadCode({limit:1})
  assert.equal(bounded.candidates.length,1);assert.equal(bounded.truncated,true)
 }finally{await rm(root,{recursive:true,force:true})}
})
test('failed parses are exposed and no entry means no unreachable-file claim',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'devatlas-dead-'))
 try{
  await writeFile(path.join(root,'some.ts'),'function privateFn(){}')
  await writeFile(path.join(root,'bad.ts'),'function invalid( {')
  const service=await createCodebaseService(root);await service.refresh()
  const report=service.findDeadCode()
  assert.equal(report.coverage.parserFailures,1)
  assert.equal(report.entryFilesCount,0)
  assert.ok(!report.candidates.some(c=>c.kind==='unreachable-file'))
 }finally{await rm(root,{recursive:true,force:true})}
})
