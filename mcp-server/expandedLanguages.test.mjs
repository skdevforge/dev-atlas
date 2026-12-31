import test from 'node:test'
import assert from 'node:assert/strict'
import {parseSyntax} from './treeSitter.mjs'
import {languageForPath, SOURCE_LANGUAGES,buildAdditionalDependencyGraph} from '../src/lib/languages/adapters.mjs'
import {buildRepositoryIndex,saveRepositoryIndex,loadRepositoryIndex} from '../src/lib/repositoryIndex.mjs'
import {getCodeHealth} from './codeHealth.mjs'

const fixtures=[
 ['a.c','c','struct Item { int x; };\nint run(int x) {return x;}','run'],
 ['a.cpp','cpp','class Item { public: int run(){return 1;} };\nint start(){return 0;}','run'],
 ['a.cs','csharp','namespace Demo { class Item { int Run(){ return 1; } } }','Run'],
 ['a.kt','kotlin','package demo\nclass Item {\n fun run(): Int { return 1 }\n}\n','run'],
 ['a.swift','swift','struct Item {\n func run() -> Int { return 1 }\n}\n','run'],
 ['a.php','php','<?php\nclass Item { function run(){ return 1; } }','run'],
 ['a.rb','ruby','class Item\n def run\n  1\n end\nend','run'],
 ['a.lua','lua','local function run()\n return 1\nend\n','run'],
 ['a.sh','bash','run() { echo ok; }','run'],
]
test('all nine new grammars parse real declarations in one bounded process',async()=>{
 for(const [path,language,content,name] of fixtures){
  assert.equal(languageForPath(path),language)
  const parsed=await parseSyntax({path,language,content})
  assert.ok(parsed.ok,path+': '+parsed.reason)
  assert.ok(parsed.symbols.some(s=>s.name===name&&s.line>0&&s.language===language),path)
 }
})
test('new extensions accept metadata and persist/load correctly',()=>{
 assert.equal(SOURCE_LANGUAGES.length,16)
 const index=buildRepositoryIndex(fixtures.map(([name,,content])=>({name,size:content.length})))
 assert.equal(index.files.length,9);assert.equal(index.projectType,'mixed')
 const memory=new Map(), storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}
 assert.equal(saveRepositoryIndex(index,storage),true);assert.deepEqual(loadRepositoryIndex(storage),index)
})
test('only explicit local include/require paths become new-language graph edges',()=>{
 const files=[
 {path:'src/a.c',language:'c',content:'#include "a.h"\n#include <stdio.h>'},
 {path:'src/a.h',language:'c',content:'int run();'},
 {path:'src/a.rb',language:'ruby',content:'require_relative "helper"\nrequire "external"'},
 {path:'src/helper.rb',language:'ruby',content:'def run\nend'},
 {path:'src/x.php',language:'php',content:'<?php\nrequire_once "./y.php";'},
 {path:'src/y.php',language:'php',content:'<?php'},
 {path:'src/a.sh',language:'bash',content:'source ./lib.sh'},
 {path:'src/lib.sh',language:'bash',content:'true'}
 ]
 const graph=buildAdditionalDependencyGraph(files)
 assert.deepEqual(graph.edges.map(e=>e.to).sort(),['src/a.h','src/helper.rb','src/lib.sh','src/y.php'])
})
test('code health gracefully suppresses malformed package manifest rather than throwing',async()=>{
 const f={path:'index.js',language:'javascript',content:'export function main() {}'}
 const parsed=await parseSyntax(f)
 const data={manifests:[{name:'package.json',path:'package.json',content:'null'}],sourceFiles:[f],syntax:new Map([[f.path,parsed]]),coverage:{fileLimitReached:false,skippedSourceFiles:0},dependencies:{edges:[]}}
 assert.equal(getCodeHealth(data).npmDependencies.status,'unavailable')
})

test('AST-backed C include excludes commented out source paths',async()=>{
 const file={path:'src/app.c',language:'c',content:'#include "real.h"\n/*\n#include "fake.h"\n*/\n'}
 const parsed=await parseSyntax(file);assert.ok(parsed.ok)
 assert.deepEqual(parsed.imports.map(i=>i.specifier),['real.h'])
})
