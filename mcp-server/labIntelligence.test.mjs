import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {createCodebaseService} from './codebase.mjs'
import {parseSyntax} from './treeSitter.mjs'
const fixture=async(files,fn)=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'devatlas-lab-'))
 try{for(const [name,source] of Object.entries(files)){const p=path.join(dir,name);await mkdir(path.dirname(p),{recursive:true});await writeFile(p,source)}const service=await createCodebaseService(dir);await service.refresh();await fn(service,dir)}finally{await rm(dir,{recursive:true,force:true})}
}
test('Tree-sitter extracts real declarations in all seven language adapters, not commented code',async()=>{
 const examples=[
 ['a.py','python','# def fake(): pass\nclass X:\n    def real(self):\n        pass\n'],
 ['a.dart','dart','// void fake() {}\nclass X { void real() {} }'],
 ['a.java','java','// class Fake {}\nclass X { void real(){} }'],
 ['a.go','go','package main\n// func fake() {}\nfunc real() {}'],
 ['a.rs','rust','// fn fake() {}\nfn real() {}'],
 ['a.ts','typescript','// function fake() {}\nfunction real() {}'],
 ['a.jsx','javascript','// function fake() {}\nfunction real(){ return <div/> }'],
 ['a.tsx','typescript','// function fake() {}\nfunction real(){ return <div/> }']
 ]
 for(const [path,language,content] of examples){
  const parsed=await parseSyntax({path,language,content})
  assert.equal(parsed.ok,true,path)
  assert.ok(parsed.symbols.some(x=>x.name==='real'),path)
  assert.ok(!parsed.symbols.some(x=>x.name.toLowerCase()==='fake'),path)
 }
})
test('content hash reuses unchanged parsed files and invalidates modifications/deletions',async()=>fixture({'a.py':'def original():\n    pass\n','main.ts':'export function start(){}'},async(s,dir)=>{
 assert.equal(s.getSummary().coverage.treeSitterParsedFiles,2)
 assert.equal((await s.refresh()).coverage.reusedSyntaxFiles,2)
 await writeFile(path.join(dir,'a.py'),'def updated():\n    pass\n')
 assert.equal((await s.refresh()).coverage.reusedSyntaxFiles,1)
 assert.ok(s.searchCode('updated').symbols.some(x=>x.name==='updated'))
 assert.equal(s.searchCode('original').symbols.length,0)
 await rm(path.join(dir,'a.py'));assert.equal((await s.refresh()).coverage.reusedSyntaxFiles,1)
 assert.equal(s.getSummary().coverage.treeSitterParsedFiles,1)
 assert.ok(!s.findDeadCode().candidates.some(c=>c.path.endsWith('.py')))
}))
test('code health identifies strongly connected import groups and cautiously reports unobserved dependencies',async()=>fixture({
 'package.json':JSON.stringify({dependencies:{'used-package':'1','@scope/tool':'1','unused-review':'1','script-tool':'1','optional':'1'},optionalDependencies:{optional:'1'},scripts:{build:'script-tool build'}}),
 'index.js':"import './a'; import 'used-package'; import '@scope/tool/subpath';",
 'a.js':"import './b';",'b.js':"import './a';",'solo.js':"export function x(){}"
},async s=>{
 let report=s.getCodeHealth()
 assert.equal(report.cycles.totalGroups,1);assert.deepEqual(report.cycles.groups[0].members,['a.js','b.js'])
 assert.equal(report.cycles.groups[0].evidence.length,2)
 assert.deepEqual(report.npmDependencies.candidates.map(x=>x.name),['unused-review'])
 assert.equal(report.coverage.languages.javascript.treeSitterParsed,4)
 assert.throws(()=>s.getCodeHealth({limit:201}),/Limit/)
}))
test('npm absence claims are suppressed for dynamic imports, parser failure, nested packages, and mixed languages',async()=>{
 for(const files of [
  {'index.js':'import(name)'},{'index.js':'function broken( {'},{'nested/package.json':'{}','index.js':'import "used"'},{'index.js':'import "used"','server.py':'def x():\n    pass'}
 ])await fixture({'package.json':'{"dependencies":{"example":"1"}}',...files},async s=>assert.equal(s.getCodeHealth().npmDependencies.status,'unavailable'))
})
test('MCP local static Python routes map literal frontend requests; ambiguous paths stay unresolved',async()=>fixture({
 'client.js':"fetch('/users'); fetch('/dupe'); fetch('/unknown');",
 'api.py':"from flask import Flask\napp = Flask(__name__)\n@app.route('/users', methods=['GET','POST'])\ndef users():\n    pass\n@app.get('/dupe')\ndef dupe():\n    pass\n@app.get(variable)\ndef unknown():\n    pass\n",
 'api2.py':"from fastapi import FastAPI\napi=FastAPI()\n@api.get('/dupe')\ndef dup():\n    pass\n"
},async s=>{
 const g=s.getFullStackArchitecture()
 assert.equal(g.summary.pythonCoverage.parsedFiles,2)
 assert.equal(g.summary.routes,4)
 const n=new Map(g.nodes.map(x=>[x.id,x]))
 assert.ok(g.edges.some(e=>e.type==='client-requests-route'&&n.get(e.to)?.label==='GET /users'&&e.status==='inferred'))
 assert.ok(g.edges.some(e=>e.type==='route-handles'&&n.get(e.to)?.label==='users'))
 assert.ok(!g.edges.some(e=>e.type==='client-requests-route'&&n.get(e.to)?.label==='GET /dupe'))
 assert.ok(g.unresolved.some(x=>x.target==='GET /dupe'&&x.reason.includes('ambiguous')))
 assert.ok(!g.nodes.some(x=>x.label==='GET /unknown'&&x.type==='backend-route'))
}))
