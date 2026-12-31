// Local WASM parsers: no native build, no execution of repository code.
import { Parser } from 'web-tree-sitter'
import {extractPythonRoutes} from './pythonRoutes.mjs'
import {syntaxGrammar,isJsGrammar} from './syntaxGrammar.mjs'
export {syntaxGrammar,isJsGrammar} from './syntaxGrammar.mjs'
const kinds = {function_declaration:'function',generator_function_declaration:'function',class_declaration:'class',abstract_class_declaration:'class',method_definition:'method',interface_declaration:'type',type_alias_declaration:'type',enum_declaration:'enum'}
const identifier = n => n && ['identifier','type_identifier','property_identifier','private_property_identifier','field_identifier','simple_identifier','name','constant','word'].includes(n.type)
const otherKinds = {
 python:{class_definition:'class',function_definition:'function'},
 dart:{class_definition:'class',enum_declaration:'enum',mixin_declaration:'mixin',extension_declaration:'extension',function_signature:'function',type_alias:'typedef'},
 java:{class_declaration:'class',interface_declaration:'type',enum_declaration:'enum',record_declaration:'record',method_declaration:'method',constructor_declaration:'method'},
 go:{type_spec:'type',function_declaration:'function',method_declaration:'method'},
 rust:{struct_item:'struct',enum_item:'enum',trait_item:'trait',type_item:'type',function_item:'function'},
 c:{struct_specifier:'struct',enum_specifier:'enum',union_specifier:'type',function_definition:'function'},
 cpp:{class_specifier:'class',struct_specifier:'struct',enum_specifier:'enum',union_specifier:'type',function_definition:'function'},
 c_sharp:{class_declaration:'class',struct_declaration:'struct',interface_declaration:'type',enum_declaration:'enum',record_declaration:'record',method_declaration:'method',constructor_declaration:'method'},
 kotlin:{class_declaration:'class',object_declaration:'class',function_declaration:'function',type_alias:'type'},
 swift:{class_declaration:'class',protocol_declaration:'type',function_declaration:'function',typealias_declaration:'type'},
 php:{class_declaration:'class',interface_declaration:'type',trait_declaration:'trait',enum_declaration:'enum',function_definition:'function',method_declaration:'method'},
 ruby:{class:'class',module:'type',method:'method',singleton_method:'method'},
 lua:{function_definition_statement:'function',local_function_definition_statement:'function'},
 bash:{function_definition:'function'}
}
function declarationName(grammar,n){
 let name=n.childForFieldName('name')
 if(!name&&['c','cpp'].includes(grammar)&&n.type==='function_definition'){
  let d=n.childForFieldName('declarator')
  // Descend only the declarator chain, never parameter identifiers.
  for(let i=0;d&&i<12&&!identifier(d);i++)d=d.childForFieldName('declarator')
  if(identifier(d))name=d
 }
 if(!name&&grammar==='kotlin')name=n.namedChildren.find(c=>['simple_identifier','type_identifier'].includes(c.type))
 return name
}
function declarationKind(grammar,n) {
 let kind=otherKinds[grammar]?.[n.type]
 if(grammar==='swift'&&n.type==='class_declaration'){
  const prefix=n.text.trimStart()
  if(prefix.startsWith('struct '))return 'struct'
  if(prefix.startsWith('enum '))return 'enum'
 }
 if(kind!=='function')return kind
 if(['cpp','kotlin','swift'].includes(grammar)){
  for(let p=n.parent;p;p=p.parent){
   if(['function_definition','function_declaration'].includes(p.type))break
   if(['class_specifier','struct_specifier','class_declaration','object_declaration'].includes(p.type))return 'method'
  }
 }
 if(grammar==='python'){
  for(let p=n.parent;p;p=p.parent){if(p.type==='function_definition')break;if(p.type==='class_definition')return 'method'}
 }
 if(grammar==='dart'&&n.parent?.type==='method_signature')return 'method'
 if(grammar==='rust'){
  for(let p=n.parent;p;p=p.parent){if(p.type==='function_item')break;if(['impl_item','trait_item'].includes(p.type))return 'method'}
 }
 return kind
}
function literal(node) {
  if (node?.type !== 'string' || !/^['"][^'"\\\r\n]+['"]$/.test(node.text)) return null
  return node.text.slice(1,-1)
}
// New-language file edges require literal import syntax, not strings/comments.
function extraLiteralImport(grammar,n){
 let specifier=null,kind='include'
 const unquote=text=>/^['"][^'"\\\r\n]+['"]$/.test(text??'')?text.slice(1,-1):null
 if(['c','cpp'].includes(grammar)&&n.type==='preproc_include'){
  const path=n.childForFieldName('path');if(path?.type==='string_literal')specifier=unquote(path.text)
 }else if(grammar==='ruby'&&n.type==='call'&&n.childForFieldName('method')?.text==='require_relative'&&!n.childForFieldName('receiver')){
  const args=n.childForFieldName('arguments')?.namedChildren??[]
  if(args.length===1&&args[0].type==='string')specifier=unquote(args[0].text)
  kind='require-relative'
 }else if(grammar==='php'&&['include_expression','include_once_expression','require_expression','require_once_expression'].includes(n.type)){
  const arg=n.namedChild(0)
  if(['string','encapsed_string'].includes(arg?.type)&&!arg.text.includes('$')){
   const text=unquote(arg.text);if(text?.startsWith('./')||text?.startsWith('../'))specifier=text
  }
 }else if(grammar==='bash'&&n.type==='command'&&['source','.'].includes(n.childForFieldName('name')?.text)){
  const arg=n.childForFieldName('argument')
  if(arg?.type==='word'&&/^(?:\.\.?\/)[A-Za-z0-9_./-]+$/.test(arg.text))specifier=arg.text
  kind='source'
 }
 return specifier?{specifier,line:n.startPosition.row+1,statement:n.text.split(/\r?\n/,1)[0].slice(0,200),kind}:null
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
export function makeSyntaxParser(loadLanguage,initialize=()=>Parser.init()){
 const languages=new Map()
 let runtime
 async function getLanguage(grammar){
  runtime??=initialize()
  await runtime
  if(!languages.has(grammar)){
   const pending=loadLanguage(grammar).catch(error=>{languages.delete(grammar);throw error})
   languages.set(grammar,pending)
  }
  return languages.get(grammar)
 }
 return async function parseSyntax(file, limit=50000) {
  const grammar=syntaxGrammar(file)
  if(!grammar)return null
  let parser, tree
  try {
    const language=await getLanguage(grammar)
    parser=new Parser()
    parser.setLanguage(language)
    tree=parser.parse(file.content)
    if(!tree||tree.rootNode.hasError)return {ok:false,grammar,reason:'syntax-error'}
    const js=isJsGrammar(grammar)
    const symbols=[], imports=[], exports=[], locals=[], references=new Map()
    let dynamic=false, truncated=false
    const stack=[tree.rootNode]
    let visited=0
    while(stack.length){
      const n=stack.pop()
      if(++visited>250000){truncated=true;break}
      if(js&&identifier(n))references.set(n.text,(references.get(n.text)||0)+1)
      let kind=js?kinds[n.type]:declarationKind(grammar,n), name=js?n.childForFieldName('name'):declarationName(grammar,n)
      if(js&&n.type==='variable_declarator'&&['arrow_function','function_expression','generator_function'].includes(n.childForFieldName('value')?.type))kind='function'
      if(kind&&identifier(name)){
        const line=name.startPosition.row+1
        if(symbols.length<limit)symbols.push({id:file.path+':'+line+':'+kind+':'+name.text,name:name.text,kind,language:file.language,path:file.path,line,signature:n.text.split(/\r?\n/,1)[0].slice(0,160)})
        else truncated=true
        if(js){
        const parent=n.type==='variable_declarator'?n.parent:n
        const exportParent=parent?.parent?.type==='export_statement'?parent.parent:null
        const topLevel=parent?.parent?.type==='program'||exportParent?.parent?.type==='program'
        if(topLevel&&kind==='function')locals.push({name:name.text,line,exported:!!exportParent})
        if(topLevel&&exportParent)exports.push({name:exportParent.text.startsWith('export default')?'default':name.text,line})
        }
      }
      if(!js){const item=extraLiteralImport(grammar,n);if(item)imports.push(item)}
      if(js&&n.type==='variable_declarator'&&!kind&&identifier(name)&&n.parent?.parent?.type==='export_statement'&&n.parent.parent.parent?.type==='program')exports.push({name:name.text,line:name.startPosition.row+1})
      if(js&&(n.type==='import_statement'||n.type==='export_statement')){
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
      if(js&&n.type==='call_expression'){
        const fn=n.childForFieldName('function')
        if(fn?.type==='import'||fn?.text==='require'){
          const specifier=literal(n.childForFieldName('arguments')?.namedChildren[0])
          if(specifier)imports.push({specifier,line:n.startPosition.row+1,statement:n.text.slice(0,200),kind:'dynamic-or-require',names:['*']})
          else dynamic=true
        }
      }
      for(let i=n.namedChildCount-1;i>=0;i--)stack.push(n.namedChild(i))
    }
    return {ok:!truncated,grammar,symbols,imports,exports,locals,references,dynamic,...(grammar==='python'&&!truncated?{pythonRoutes:extractPythonRoutes(tree.rootNode)}:{}),reason:truncated?'AST or symbol limit':undefined}
  } catch(error) {
    return {ok:false,grammar,reason:'parser-unavailable'}
  } finally {tree?.delete();parser?.delete()}
}
}
