import {lstat,realpath,readFile,mkdir,writeFile,rename,unlink} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

export const MCP_CLIENTS=Object.freeze({
 cursor:{file:'.cursor/mcp.json',key:'mcpServers'},
 vscode:{file:'.vscode/mcp.json',key:'servers',type:'stdio'},
 claude:{file:'.mcp.json',key:'mcpServers'},
 gemini:{file:'.gemini/settings.json',key:'mcpServers'},
})
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
async function inspect(file) {
 try{return await lstat(file)}catch(e){if(e.code==='ENOENT')return null;throw e}
}
export async function setupMcp({client,repositoryPath,replace=false,dryRun=false,cliPath=fileURLToPath(new URL('./devatlas.mjs',import.meta.url)),nodePath=process.execPath}) {
 const root=await realpath(path.resolve(repositoryPath))
 if(root===path.parse(root).root||!(await lstat(root)).isDirectory())throw Error('Choose a project directory, not a filesystem root.')
 const targets=client==='all'?Object.keys(MCP_CLIENTS):[client]
 if(targets.some(c=>!Object.hasOwn(MCP_CLIENTS,c)))throw Error('Choose cursor, vscode, claude, gemini or all.')
 // Preflight every target before writing; never follow configuration symlinks.
 const plans=[]
 for(const name of targets) {
  const target=MCP_CLIENTS[name],file=path.join(root,target.file),dir=path.dirname(file)
  const parent=await inspect(dir)
  if(parent&&(!parent.isDirectory()||parent.isSymbolicLink()||await realpath(dir)!==dir))throw Error('Unsafe configuration directory: '+target.file)
  const stat=await inspect(file)
  if(stat&&(!stat.isFile()||stat.isSymbolicLink()||stat.size>1024*1024))throw Error('Unsafe or oversized configuration: '+target.file)
  const original=stat?await readFile(file,'utf8'):null
  let config={}
  if(original!==null)try{config=JSON.parse(original)}catch{throw Error('Existing '+target.file+' is not strict JSON. Merge manually; nothing was overwritten.')}
  if(!object(config)||config[target.key]!==undefined&&!object(config[target.key]))throw Error('Invalid configuration shape: '+target.file)
  const server={...(target.type?{type:target.type}:{}),command:nodePath,args:[cliPath,'mcp',root]}
  if(Object.hasOwn(config[target.key]??{},'devatlas')) {
   if(isDeepStrictEqual(config[target.key].devatlas,server)){plans.push({name,file,original,unchanged:true});continue}
   if(!replace)throw Error('DevAtlas already configured differently in '+target.file+'. Use --replace only if intended.')
  }
  config[target.key]={...config[target.key],devatlas:server}
  plans.push({name,file,original,content:JSON.stringify(config,null,2)+'\n'})
 }
 const results=[]
 for(const plan of plans) {
  if(plan.unchanged){results.push({client:plan.name,path:plan.file,status:'unchanged'});continue}
  if(dryRun){results.push({client:plan.name,path:plan.file,status:'planned'});continue}
  await mkdir(path.dirname(plan.file),{recursive:true})
  const current=await inspect(plan.file)
  if(current?.isSymbolicLink()||Boolean(current)!==(plan.original!==null)||current&&await readFile(plan.file,'utf8')!==plan.original)throw Error('Configuration changed during setup; retry: '+plan.file)
  let backup=null
  if(plan.original!==null){backup=plan.file+'.devatlas-backup-'+randomUUID();await writeFile(backup,plan.original,{flag:'wx',mode:0o600})}
  const temp=plan.file+'.devatlas-'+randomUUID()
  try{await writeFile(temp,plan.content,{flag:'wx',mode:0o600});await rename(temp,plan.file)}finally{await unlink(temp).catch(()=>{})}
  results.push({client:plan.name,path:plan.file,status:'configured',backup})
 }
 return results
}
