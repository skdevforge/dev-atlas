import {parse as parseToml} from 'smol-toml'
import {mkdir,readFile,writeFile,rename,realpath,lstat,rm} from 'node:fs/promises'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
const clients={
 cursor:{file:'.cursor/mcp.json',key:'mcpServers'},
 vscode:{file:'.vscode/mcp.json',key:'servers'},
 'claude-code':{file:'.mcp.json',key:'mcpServers'},
 codex:{file:'.codex/config.toml',key:'mcp_servers',toml:true},
}
const isObject=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
export async function setupMcp({repository,client='all',cliPath=fileURLToPath(new URL('./devatlas.mjs',import.meta.url)),nodePath=process.execPath,force=false,dryRun=false}){
 const root=await realpath(repository)
 if(!(await lstat(root)).isDirectory())throw Error('Repository must be a directory.')
 const selected=client==='all'?Object.keys(clients):[client]
 const plans=[]
 // Validate every target first. Do not overwrite invalid JSON, symlinks or unrelated servers.
 for(const name of selected){
  const target=clients[name]
  if(!target)throw Error('Unknown client. Choose cursor, vscode, claude-code, codex or all.')
  const file=path.join(root,target.file),dir=path.dirname(file)
  try{if(!(await lstat(dir)).isDirectory()||await realpath(dir)!==dir)throw Error('Config directory is not a real local directory: '+dir)}catch(error){if(error.code!=='ENOENT')throw error}
  let raw=null
  try{if(!(await lstat(file)).isFile())throw Error('Config is not a regular file: '+file);raw=await readFile(file,'utf8')}catch(error){if(error.code!=='ENOENT')throw error}
  const server={...(name==='vscode'||name==='claude-code'?{type:'stdio'}:{}),command:nodePath,args:[cliPath,'mcp',root]}
  let document={}
  if(target.toml){
   if(raw!==null){try{document=parseToml(raw)}catch{throw Error('Existing configuration is not valid TOML; merge DevAtlas manually: '+file)}}
   const existing=document.mcp_servers?.devatlas
   const same=existing?.command===server.command&&JSON.stringify(existing?.args)===JSON.stringify(server.args)
   if(existing&&!same)throw Error('Existing Codex DevAtlas entry differs; edit it manually to preserve unrelated TOML settings: '+file)
   const content=(raw??'').trimEnd()+'\n\n[mcp_servers.devatlas]\ncommand = '+JSON.stringify(server.command)+'\nargs = '+JSON.stringify(server.args)+'\n'
   if(!same){try{parseToml(content)}catch{throw Error('Cannot append a Codex server without restructuring existing TOML: '+file)}}
   plans.push({name,file,dir,raw,unchanged:!!same,content})
  }else{
   if(raw!==null){try{document=JSON.parse(raw)}catch{throw Error('Existing configuration is not strict JSON; merge DevAtlas manually: '+file)}}
   if(!isObject(document)||document[target.key]!==undefined&&!isObject(document[target.key]))throw Error('Unsupported configuration format: '+file)
   document[target.key]??={}
   const existing=document[target.key].devatlas
   if(existing&&JSON.stringify(existing)!==JSON.stringify(server)&&!force)throw Error('Existing DevAtlas entry differs: '+file+' (inspect it before using --force).')
   document[target.key].devatlas=server
   plans.push({name,file,dir,raw,unchanged:JSON.stringify(existing)===JSON.stringify(server),content:JSON.stringify(document,null,2)+'\n'})
  }
 }
 const results=[]
 for(const plan of plans){
  if(!dryRun&&!plan.unchanged){
   await mkdir(plan.dir,{recursive:true})
   if(await realpath(plan.dir)!==plan.dir)throw Error('Config directory changed: '+plan.dir)
   let current=null
   try{if(!(await lstat(plan.file)).isFile())throw Error('Config changed: '+plan.file);current=await readFile(plan.file,'utf8')}catch(error){if(error.code!=='ENOENT')throw error}
   if(current!==plan.raw)throw Error('Config changed during setup: '+plan.file)
   const temp=path.join(plan.dir,'.devatlas-'+randomUUID()+'.tmp')
   try{await writeFile(temp,plan.content,{flag:'wx',mode:0o600});await rename(temp,plan.file)}finally{await rm(temp,{force:true})}
  }
  results.push({client:plan.name,file:plan.file,status:dryRun?'preview':plan.unchanged?'unchanged':'configured'})
 }
 return results
}
export const setupUsage='devatlas setup [--client cursor|vscode|claude-code|codex|all] [--repo <folder>] [--dry-run] [--force]'
