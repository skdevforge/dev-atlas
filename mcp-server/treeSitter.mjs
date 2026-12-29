import { createRequire } from 'node:module'
import { Parser, Language } from 'web-tree-sitter'
const require = createRequire(import.meta.url)
const grammars = new Map()
let initialized
export function grammarForPath(file) {
 if (/\.tsx$/i.test(file)) return 'tsx'
 if (/\.(?:ts|mts|cts)$/i.test(file)) return 'typescript'
 if (/\.(?:js|jsx|mjs|cjs)$/i.test(file)) return 'javascript'
 return ({py:'python',dart:'dart',java:'java',go:'go',rs:'rust'})[file.split('.').pop()?.toLowerCase()] ?? null
}
export async function withSyntaxTree(file, content, visit) {
 const grammar=grammarForPath(file)
 if (!grammar) return null
 await (initialized ??= Parser.init())
 if (!grammars.has(grammar)) grammars.set(grammar, Language.load(require.resolve('tree-sitter-wasms/out/tree-sitter-'+grammar+'.wasm')))
 const parser=new Parser()
 let tree
 try {
  parser.setLanguage(await grammars.get(grammar))
  tree=parser.parse(content)
  if (!tree) throw Error('Tree-sitter produced no tree.')
  return visit(tree.rootNode,grammar)
 } finally { tree?.delete(); parser.delete() }
}
