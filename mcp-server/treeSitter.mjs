// Local WASM parsers: no native build, no execution of repository code.
import { Parser, Language } from 'web-tree-sitter'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const languages = new Map()
let runtime
export function syntaxGrammar(file) {
  if (/\.tsx$/i.test(file.path)) return 'tsx'
  if (file.language === 'typescript') return 'typescript'
  if (file.language === 'javascript') return 'javascript'
  return null
}
async function getLanguage(grammar) {
  runtime ??= Parser.init()
  await runtime
  if (!languages.has(grammar)) languages.set(grammar, Language.load(require.resolve('tree-sitter-wasms/out/tree-sitter-'+grammar+'.wasm')))
  return languages.get(grammar)
}
const kinds = {function_declaration:'function',generator_function_declaration:'function',class_declaration:'class',abstract_class_declaration:'class',method_definition:'method',interface_declaration:'type',type_alias_declaration:'type',enum_declaration:'enum'}
const identifier = n => n && ['identifier','type_identifier','property_identifier','private_property_identifier'].includes(n.type)
function literal(node) {
  if (node?.type !== 'string' || !/^['"][^'"\\\r\n]+['"]$/.test(node.text)) return null
  return node.text.slice(1,-1)
}
function descendants(node, type) {
  const out=[], stack=[node]
  while(stack.length){const n=stack.pop();if(n.type===type)out.push(n);stack.push(...n.namedChildren.slice().reverse())}
  return out
}
function importedNames(n) {
  const clause=n.namedChildren.find(c=>c.type==='import_clause'||c.type==='export_clause')
  if (!clause) return n.type==='export_statement'?['*']:[]
  const names=descendants(clause,n.type==='export_statement'?'export_specifier':'import_specifier').map(s=>s.childForFieldName('name')?.text).filter(Boolean)
  if(clause.namedChildren.some(c=>c.type==='identifier'))names.push('default')
  if(descendants(clause,'namespace_import').length||descendants(clause,'namespace_export').length)names.push('*')
  return names
}
export async function parseSyntax(file, limit=50000) {
  const grammar=syntaxGrammar(file)
  if(!grammar)return null
  let parser, tree
  try {
    const language=await getLanguage(grammar)
    parser=new Parser()
    parser.setLanguage(language)
    tree=parser.parse(file.content)
    if(!tree||tree.rootNode.hasError)return {ok:false,grammar,reason:'syntax-error'}
    const symbols=[], imports=[], exports=[], locals=[], references=new Map()
    let dynamic=false, truncated=false
    const stack=[tree.rootNode]
    let visited=0
    while(stack.length){
      const n=stack.pop()
      if(++visited>250000){truncated=true;break}
      if(identifier(n))references.set(n.text,(references.get(n.text)||0)+1)
      let kind=kinds[n.type], name=n.childForFieldName('name')
      if(n.type==='variable_declarator'&&['arrow_function','function_expression','generator_function'].includes(n.childForFieldName('value')?.type))kind='function'
      if(kind&&identifier(name)){
        const line=name.startPosition.row+1
        if(symbols.length<limit)symbols.push({id:file.path+':'+line+':'+kind+':'+name.text,name:name.text,kind,language:file.language,path:file.path,line,signature:n.text.split(/\r?\n/,1)[0].slice(0,160)})
        else truncated=true
        const parent=n.type==='variable_declarator'?n.parent:n
        const exportParent=parent?.parent?.type==='export_statement'?parent.parent:null
        const topLevel=parent?.parent?.type==='program'||exportParent?.parent?.type==='program'
        if(topLevel&&kind==='function')locals.push({name:name.text,line,exported:!!exportParent})
        if(topLevel&&exportParent)exports.push({name:exportParent.text.startsWith('export default')?'default':name.text,line})
      }
      if(n.type==='variable_declarator'&&!kind&&identifier(name)&&n.parent?.parent?.type==='export_statement'&&n.parent.parent.parent?.type==='program')exports.push({name:name.text,line:name.startPosition.row+1})
      if(n.type==='import_statement'||n.type==='export_statement'){
        const source=n.childForFieldName('source')
        const specifier=literal(source)
        if(specifier)imports.push({specifier,line:n.startPosition.row+1,statement:n.text.slice(0,200),kind:n.type==='import_statement'?'import':'export',names:importedNames(n)})
        else if(source)dynamic=true
        if(n.type==='export_statement'&&!source){
          for(const s of descendants(n,'export_specifier')){
            const local=s.childForFieldName('name')?.text, alias=s.childForFieldName('alias')?.text
            if(local)exports.push({name:alias||local,line:s.startPosition.row+1,local})
          }
        }
      }
      if(n.type==='call_expression'){
        const fn=n.childForFieldName('function')
        if(fn?.type==='import'||fn?.text==='require'){
          const specifier=literal(n.childForFieldName('arguments')?.namedChildren[0])
          if(specifier)imports.push({specifier,line:n.startPosition.row+1,statement:n.text.slice(0,200),kind:'dynamic-or-require',names:['*']})
          else dynamic=true
        }
      }
      for(let i=n.namedChildCount-1;i>=0;i--)stack.push(n.namedChild(i))
    }
    return {ok:!truncated,grammar,symbols,imports,exports,locals,references,dynamic,reason:truncated?'AST or symbol limit':undefined}
  } catch(error) {
    return {ok:false,grammar,reason:'parser-unavailable'}
  } finally {tree?.delete();parser?.delete()}
}
