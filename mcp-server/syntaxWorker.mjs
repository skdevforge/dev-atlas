import {Language} from 'web-tree-sitter'
import {createRequire} from 'node:module'
import {makeSyntaxParser} from '../src/lib/languages/syntaxCore.mjs'
const require=createRequire(import.meta.url)
const parse=makeSyntaxParser(grammar=>Language.load(require.resolve('tree-sitter-wasms/out/tree-sitter-'+grammar+'.wasm')))
process.on('message',async ({file,limit})=>{
 try{process.send?.(await parse(file,limit))}
 catch{process.send?.(null)}
})
