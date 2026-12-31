import {fork} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {syntaxGrammar} from '../src/lib/languages/syntaxGrammar.mjs'
export {syntaxGrammar,isJsGrammar} from '../src/lib/languages/syntaxGrammar.mjs'
// One grammar subprocess at a time. Reclaim the complete WASM runtime on a
// grammar switch; source is only passed over local IPC, never evaluated.
let active=null,queue=Promise.resolve()
function dispose(){
 const current=active;active=null
 if(current){current.child.kill();current.child.unref();current.child.channel?.unref()}
}
process.once('exit',dispose)
async function parse(file,limit){
 const grammar=syntaxGrammar(file);if(!grammar)return null
 if(active?.grammar!==grammar||!active.child.connected){
  dispose()
  const child=fork(fileURLToPath(new URL('./syntaxWorker.mjs',import.meta.url)),[],{execArgv:[],stdio:['ignore','ignore','ignore','ipc'],serialization:'advanced',windowsHide:true})
  // Keep the parent safe if an idle parser unexpectedly dies.
  child.on('error',()=>{if(active?.child===child)dispose()})
  active={grammar,child}
 }
 const current=active,child=current.child
 child.ref();child.channel?.ref()
 try{
  return await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>finish(reject,new Error('Parser timed out')),20000)
   const message=value=>finish(resolve,value??{ok:false,grammar,reason:'parser-unavailable'})
   const error=e=>finish(reject,e)
   const exit=code=>finish(reject,new Error('Parser process exited '+code))
   function finish(fn,value){clearTimeout(timer);child.off('message',message);child.off('error',error);child.off('exit',exit);fn(value)}
   child.once('message',message);child.once('error',error);child.once('exit',exit)
   try{child.send({file,limit},e=>{if(e)finish(reject,e)})}catch(e){finish(reject,e)}
  })
 }catch{dispose();return {ok:false,grammar,reason:'parser-unavailable'}}
 finally{if(active===current){child.unref();child.channel?.unref()}}
}
export function parseSyntax(file,limit=50000){const task=queue.then(()=>parse(file,limit));queue=task.catch(()=>{});return task}
