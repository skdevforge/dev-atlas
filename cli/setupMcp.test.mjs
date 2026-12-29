import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, mkdir, writeFile, readFile, rm, symlink} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {setupMcp} from './setupMcp.mjs'
test('all-client setup preserves unrelated JSON, backs up and is idempotent',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'devatlas setup '))
 try {
  await mkdir(path.join(root,'.cursor'));const file=path.join(root,'.cursor/mcp.json')
  await writeFile(file,JSON.stringify({mcpServers:{existing:{command:'example'}},other:true}))
  const opts={client:'all',repositoryPath:root}
  assert.equal((await setupMcp({...opts,dryRun:true})).length,4)
  const result=await setupMcp(opts);assert.equal(result.length,4)
  assert.ok(result[0].backup)
  const cursor=JSON.parse(await readFile(file,'utf8'));assert.equal(cursor.other,true);assert.equal(cursor.mcpServers.existing.command,'example');assert.equal(cursor.mcpServers.devatlas.args[2],root)
  const vscode=JSON.parse(await readFile(path.join(root,'.vscode/mcp.json'),'utf8'));assert.equal(vscode.servers.devatlas.type,'stdio')
  assert.ok((await setupMcp(opts)).every(r=>r.status==='unchanged'))
  await writeFile(file,'{invalid json}')
  await assert.rejects(setupMcp(opts),/not strict JSON/)
 }finally{await rm(root,{recursive:true,force:true})}
})
test('setup refuses symlinked configuration',async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'devatlas-safe-'))
 try{await mkdir(path.join(root,'external'));try{await symlink(path.join(root,'external'),path.join(root,'.cursor'),'junction')}catch(e){if(e.code==='EPERM')return;throw e}await assert.rejects(setupMcp({client:'cursor',repositoryPath:root}),/Unsafe/)}finally{await rm(root,{recursive:true,force:true})}
})
