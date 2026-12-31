import {syntaxGrammar} from './syntaxGrammar.mjs'
// One grammar worker at a time; never upload source or run project code.
// Keeping compilation off the UI thread also keeps the atlas responsive.
let active=null,queue=Promise.resolve()
async function parse(file,limit){
 const grammar=syntaxGrammar(file);if(!grammar)return null
 if(active?.grammar!==grammar){active?.worker.terminate();active=null;try{active={grammar,worker:new Worker(new URL('./browserSyntaxWorker.mjs',import.meta.url),{type:'module'})}}catch{return {ok:false,grammar,reason:'parser-unavailable'}}}
 const current=active,worker=current.worker
 try{return await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>finish(reject,new Error('Parser timeout')),20000)
   const message=e=>finish(resolve,e.data??{ok:false,grammar,reason:'parser-unavailable'})
   const error=()=>finish(reject,new Error('Parser failed'))
   function finish(fn,value){clearTimeout(timer);worker.removeEventListener('message',message);worker.removeEventListener('error',error);fn(value)}
   worker.addEventListener('message',message);worker.addEventListener('error',error)
   try{worker.postMessage({file,limit})}catch(e){finish(reject,e)}
 })}
 catch{worker.terminate();if(active===current)active=null;return {ok:false,grammar,reason:'parser-unavailable'}}
}
export function parseBrowserSyntax(file,limit=10000){const task=queue.then(()=>parse(file,limit));queue=task.catch(()=>{});return task}
