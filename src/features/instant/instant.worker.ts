import {scanPublicInstant} from '../../lib/intelligence/publicInstantGraph.mjs'
self.onmessage=async (event:MessageEvent<{repository:string;commit?:string}>)=>{
  try {
    const result=await scanPublicInstant(event.data.repository,{commit:event.data.commit,onProgress:progress=>self.postMessage({type:'progress',progress})})
    self.postMessage({type:'result',result})
  } catch(error) { self.postMessage({type:'error',message:error instanceof Error?error.message:'Graph generation failed.'}) }
}
