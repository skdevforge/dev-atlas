import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,readFile,rm,realpath,symlink} from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {setupMcp} from './setupMcp.mjs'
test('setup writes four scoped configs, retains unrelated servers, is idempotent',async()=>{
 const root=await realpath(await mkdtemp(path.join(os.tmpdir(),'devatlas-setup-')))
 try{
  await mkdir(path.join(root,'.cursor'))
  await writeFile(path.join(root,'.cursor/mcp.json'),JSON.stringify({mcpServers:{other:{command:'other'}},custom:true}))
  await mkdir(path.join(root,'.codex'));await writeFile(path.join(root,'.codex/config.toml'),'# keep this comment\nmodel = "some-model"\n[mcp_servers.other]\ncommand = "other"\n')
  const options={repository:root,cliPath:'/installed/devatlas.mjs',nodePath:'/installed/node'}
  assert.equal((await setupMcp({...options,dryRun:true})).length,4)
  await assert.rejects(readFile(path.join(root,'.mcp.json')),/ENOENT/)
  const result=await setupMcp(options)
  assert.equal(result.length,4)
  const cursor=JSON.parse(await readFile(path.join(root,'.cursor/mcp.json'),'utf8'))
  assert.equal(cursor.mcpServers.other.command,'other');assert.equal(cursor.custom,true)
  assert.deepEqual(cursor.mcpServers.devatlas.args,['/installed/devatlas.mjs','mcp',root])
  assert.equal(JSON.parse(await readFile(path.join(root,'.vscode/mcp.json'),'utf8')).servers.devatlas.type,'stdio')
  assert.equal(JSON.parse(await readFile(path.join(root,'.mcp.json'),'utf8')).mcpServers.devatlas.type,'stdio')
  const toml=await readFile(path.join(root,'.codex/config.toml'),'utf8');assert.match(toml,/keep this comment/);assert.match(toml,/\[mcp_servers\.devatlas\]/);assert.match(toml,/\[mcp_servers\.other\]/)
  assert.ok((await setupMcp(options)).every(x=>x.status==='unchanged'))
  await assert.rejects(setupMcp({...options,cliPath:'/different.mjs'}),/entry differs/)
 }finally{await rm(root,{recursive:true,force:true})}
})
test('setup refuses invalid JSON before making other client files',async()=>{
 const root=await realpath(await mkdtemp(path.join(os.tmpdir(),'devatlas-setup-')))
 try{
  await writeFile(path.join(root,'.mcp.json'),'{ broken')
  await assert.rejects(setupMcp({repository:root}),/not strict JSON/)
  await assert.rejects(readFile(path.join(root,'.cursor/mcp.json')),/ENOENT/)
 }finally{await rm(root,{recursive:true,force:true})}
})
