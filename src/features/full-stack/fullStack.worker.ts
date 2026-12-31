import {parseBrowserSyntax} from '../../lib/languages/browserSyntax.mjs'
import type {PythonRoute} from '../../lib/languages/browserSyntax.mjs'
import { analyzeFullStackArchitecture } from '../../lib/intelligence/fullStackArchitecture.mjs'
import type { FullStackFile, FullStackResult } from '../../lib/intelligence/fullStackArchitecture.mjs'

type Reply = {result:FullStackResult}|{error:string}
const worker = self as unknown as {
  onmessage: ((event:MessageEvent<FullStackFile[]>)=>void)|null
  postMessage: (reply:Reply)=>void
}
worker.onmessage = async ({data}) => {
  try {
    const routes:Array<PythonRoute & {path:string}>=[]
    let parsedFiles=0,skippedFiles=0,truncated=false
    const other=[]
    for(const file of data){
      if(!/\.py$/i.test(file.path)){other.push(file);continue}
      const parsed=await parseBrowserSyntax({...file,language:'python'})
      if(!parsed?.ok){skippedFiles++;continue}
      parsedFiles++;truncated||=Boolean(parsed.pythonRoutes?.truncated)
      for(const route of parsed.pythonRoutes?.routes??[]){
        if(routes.length>=2000){truncated=true;break}
        routes.push({...route,path:file.path})
      }
    }
    worker.postMessage({result:analyzeFullStackArchitecture(other,{pythonRoutes:routes,pythonCoverage:parsedFiles||skippedFiles?{parsedFiles,skippedFiles,truncated}:null})})
  }
  catch(error) { worker.postMessage({error:error instanceof Error?error.message:'Analysis failed.'}) }
}
