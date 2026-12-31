// AST-only first slice for local Python Flask/FastAPI route decorators.
// Accept direct top-level framework imports and constructor assignments.
const methods=new Set(['get','post','put','patch','delete','head','options'])
const literal=n=>n?.type==='string'&&/^['"][\w/.-]+['"]$/.test(n.text)?n.text.slice(1,-1):null
export function extractPythonRoutes(root,limit=200){
 const imports=new Map(),assigned=new Map(),duplicates=new Set(),routes=[]
 for(const n of root.namedChildren){
  if(n.type==='import_from_statement'){
   const module=n.childForFieldName('module_name')?.text
   for(const i of n.namedChildren){
    const val=i.text
    if(module==='flask'&&val==='Flask')imports.set(val,'Flask')
    if(module==='fastapi'&&val==='FastAPI')imports.set(val,'FastAPI')
   }
  }
  const a=n.type==='expression_statement'?n.namedChild(0):null
  if(a?.type==='assignment'){
   const left=a.childForFieldName('left'),right=a.childForFieldName('right')
   if(left?.type!=='identifier')continue
   if(assigned.has(left.text))duplicates.add(left.text)
   const constructor=right?.type==='call'?right.childForFieldName('function')?.text:null
   assigned.set(left.text,imports.get(constructor)??null)
  }
 }
 for(const n of root.namedChildren){
  if(n.type!=='decorated_definition')continue
  const def=n.childForFieldName('definition')
  const name=def?.childForFieldName('name')?.text
  if(def?.type!=='function_definition'||!name)continue
  for(const d of n.namedChildren.filter(c=>c.type==='decorator')){
   const call=d.namedChild(0),fn=call?.childForFieldName('function')
   if(call?.type!=='call'||fn?.type!=='attribute')continue
   const obj=fn.childForFieldName('object'),member=fn.childForFieldName('attribute')?.text
   if(obj?.type!=='identifier'||duplicates.has(obj.text))continue
   const framework=assigned.get(obj.text)
   if(!framework)continue
   const args=call.childForFieldName('arguments')?.namedChildren??[]
   const url=literal(args[0])
   if(!url||!/^\/(?!\/)[\w/.-]{0,250}$/.test(url))continue
   let verbs
   if(methods.has(member)&&args.length===1)verbs=[member.toUpperCase()]
   else if(framework==='Flask'&&member==='route'){
    if(args.length===1)verbs=['GET']
    else if(args.length===2&&args[1].type==='keyword_argument'&&args[1].childForFieldName('name')?.text==='methods'){
     const value=args[1].childForFieldName('value')
     if(!['list','tuple'].includes(value?.type))continue
     verbs=value.namedChildren.map(x=>literal(x)?.toUpperCase())
     if(!verbs.length||verbs.some(x=>!methods.has(x?.toLowerCase())))continue
    }
   }
   if(!verbs)continue
   for(const method of new Set(verbs)){
    if(routes.length>=limit)return {routes,truncated:true}
    routes.push({framework,method,route:url.replace(/\/$/,'')||'/',name,line:d.startPosition.row+1,handlerLine:def.startPosition.row+1,offset:d.startIndex})
   }
  }
 }
 return {routes,truncated:false}
}
