import {parseBrowserSyntax} from './browserSyntaxRuntime.mjs'
self.onmessage=async ({data:{file,limit}})=>{
 try{self.postMessage(await parseBrowserSyntax(file,limit))}
 catch{self.postMessage(null)}
}
