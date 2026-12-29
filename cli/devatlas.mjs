#!/usr/bin/env node
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {startLocalWeb} from './localWeb.mjs'

const [command,...args]=process.argv.slice(2)
if(command==='web'){
 const port=args.length===0?4173:args.length===2&&args[0]==='--port'?Number(args[1]):NaN
 if(!Number.isInteger(port)||port<1024||port>65535){console.error('Usage: devatlas web [--port 1024-65535]');process.exitCode=2}
 else {
  try{await startLocalWeb({root:fileURLToPath(new URL('../web/',import.meta.url)),port});console.log('DevAtlas local workspace: http://127.0.0.1:'+port+'/#workspace')}
  catch(error){console.error('Unable to start the local workspace:',error.message);process.exitCode=1}
 }
}else if(command==='mcp'){
 const root=args[0]||process.env.DEVATLAS_REPOSITORY_PATH
 if(args.length>1||!root||!path.isAbsolute(root)){console.error('Usage: devatlas mcp <absolute-repository-path>');process.exitCode=2}
 else {
  process.argv=[process.execPath,'devatlas-mcp',root]
  await import('../mcp-server/server.mjs')
 }
}else if(command==='setup'){
 const [client,...flags]=args
 let repositoryPath=process.cwd(),replace=false,dryRun=false
 try{
  for(let i=0;i<flags.length;i++){
   if(flags[i]==='--repo'&&flags[i+1])repositoryPath=flags[++i]
   else if(flags[i]==='--replace')replace=true
   else if(flags[i]==='--dry-run')dryRun=true
   else throw Error('Unknown setup option: '+flags[i])
  }
  // npx installs into disposable cache; require a stable global or source installation.
  if(fileURLToPath(import.meta.url).split(/[\\/]/).includes('_npx'))throw Error('Install the CLI globally first (npm install -g @skdevforge/devatlas-cli), then run devatlas setup '+(client||'all')+'.')
  const {setupMcp}=await import('./setupMcp.mjs')
  for(const item of await setupMcp({client,repositoryPath,replace,dryRun}))console.log(item.client+': '+item.status+' — '+item.path+(item.backup?' (backup: '+item.backup+')':''))
  console.log(dryRun?'No files changed.':'Reload your MCP client, review and approve the local server. Do not commit machine-specific config or credential-containing backups.')
 }catch(error){console.error('Setup failed: '+error.message);process.exitCode=2}
}else if(command==='--version'||command==='-v'){
 const {readFile}=await import('node:fs/promises')
 const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'))
 console.log(pkg.version)
}else{
 console.log('DevAtlas CLI — local browser workspace and MCP server\n\n  devatlas web [--port 4173]\n  devatlas mcp <absolute-repository-path>\n  devatlas setup <cursor|vscode|claude|gemini|all> [--repo PATH] [--dry-run] [--replace]\n  devatlas --version\n\nGit history tools are opt-in (DEVATLAS_GIT_HISTORY=1).')
 if(command&&command!=='--help'&&command!=='-h')process.exitCode=2
}
