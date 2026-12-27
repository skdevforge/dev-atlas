import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {parseInstantRepository,instantShareLink,readInstantLink,scanPublicInstant,createInstantDemo,INSTANT_LIMITS} from '../src/lib/intelligence/publicInstantGraph.mjs'
import {classifyRepositoryLayers} from '../src/lib/intelligence/repositoryLayers.mjs'
const commit='1'.repeat(40), tree='2'.repeat(40), repository='owner/example'
const source={'frontend/app.ts':"import {helper} from './helper'\nexport const app=helper()",'frontend/helper.ts':'export const helper=()=>1','backend/routes.ts':"app.get('/api/tasks', listTasks)\nfunction listTasks(req,res){res.json([])}"}
const blob=(path,content)=>{const bytes=Buffer.from(content);return{type:'blob',mode:'100644',path,size:bytes.length,sha:createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')}}
function fixture({privateRepo=false,alter=false,extra=[],truncated=false,rateLimited=false,rawStatus=200}={}){
 const calls=[]
 const fetcher=async(url,options)=>{
  calls.push({url,options})
  if(rateLimited)return new Response('',{status:429})
  if(url==='https://api.github.com/repos/'+repository)return Response.json({private:privateRepo,default_branch:'main'})
  if(url.startsWith('https://api.github.com/repos/'+repository+'/commits/'))return Response.json({sha:commit,commit:{tree:{sha:tree}}})
  if(url==='https://api.github.com/repos/'+repository+'/git/trees/'+tree+'?recursive=1')return Response.json({sha:tree,truncated,tree:[...Object.entries(source).map(([p,s])=>blob(p,s)),...extra]})
  const raw='https://raw.githubusercontent.com/'+repository+'/'+commit+'/'
  if(url.startsWith(raw)){const path=decodeURIComponent(url.slice(raw.length));return new Response(alter&&path==='frontend/app.ts'?'changed':source[path]??'',{status:rawStatus})}
  throw new Error('Unexpected URL '+url)
 }
 return {calls,fetcher}
}
test('Instant accepts strict public repo identities and pins share URL without credentials or source',()=>{
 for(const input of ['owner/example','https://github.com/owner/example/','github.com/owner/example','https://github.com/owner/example.git'])assert.equal(parseInstantRepository(input),repository)
 for(const input of ['http://github.com/owner/example','https://github.com:123/owner/example','https://github.com.evil.test/owner/example','https://user:secret@github.com/owner/example','https://github.com/owner/example/tree/main','https://github.com/../example','https://evil.test/owner/example'])assert.equal(parseInstantRepository(input),null)
 const link=instantShareLink(repository,commit)
 assert.equal(new URL(link).origin,'https://skdevforge.github.io')
 assert.deepEqual(readInstantLink(new URL(link).search),{repository,commit})
 assert.equal(readInstantLink('?repo=owner%2Fexample&commit=main'),null)
 assert.throws(()=>instantShareLink(repository,'main'))
})
test('public scan pins raw reads, verifies blob content and computes real imports without credentials',async()=>{
 const {fetcher,calls}=fixture()
 const progress=[]
 const result=await scanPublicInstant(repository,{fetcher,onProgress:p=>progress.push(p)})
 assert.equal(result.graph.commit,commit);assert.equal(result.graph.branch,'main')
 assert.equal(result.graph.files.length,3);assert.equal(result.graph.partial,false)
 assert.ok(result.graph.dependencies.some(e=>e.from==='frontend/app.ts'&&e.to==='frontend/helper.ts'))
 assert.ok(calls.filter(c=>c.url.startsWith('https://raw.')).every(c=>c.url.includes('/'+commit+'/')))
 assert.ok(calls.every(c=>c.options.credentials==='omit'&&c.options.redirect==='error'&&!c.options.headers?.Authorization))
 assert.equal(progress.at(-1).phase,'Building the architecture graph')
 const pinned=fixture()
 await scanPublicInstant(repository,{fetcher:pinned.fetcher,commit})
 assert.ok(pinned.calls.some(c=>c.url.endsWith('/commits/'+commit)))
})
test('private repositories and rate limits fail before any source requests',async()=>{
 const p=fixture({privateRepo:true})
 await assert.rejects(scanPublicInstant(repository,{fetcher:p.fetcher}),/Only public/)
 assert.equal(p.calls.length,1)
 const r=fixture({rateLimited:true})
 await assert.rejects(scanPublicInstant(repository,{fetcher:r.fetcher}),/rate limit/)
 assert.equal(r.calls.length,1)
})
test('skips large/sensitive files and rejects altered blobs, marks incomplete snapshot partial',async()=>{
 const extra=[{...blob('backend/huge.ts','x'),size:INSTANT_LIMITS.fileBytes+1},blob('.env','SECRET=abc'),blob('backend/secrets.ts','token'),{...blob('bad.ts','x'),mode:'120000'}]
 const {fetcher,calls}=fixture({alter:true,extra,truncated:true})
 const result=await scanPublicInstant(repository,{fetcher})
 assert.equal(result.graph.partial,true);assert.equal(result.graph.files.length,2)
 assert.equal(result.skipped,2)
 assert.ok(!calls.some(c=>/huge\.ts|\.env|secrets\.ts|bad\.ts/.test(c.url)))
 assert.ok(!result.graph.files.some(f=>f.path==='frontend/app.ts'))
})
test('aborted or entirely unreadable scan never creates a graph',async()=>{
 const controller=new AbortController();controller.abort()
 const {fetcher,calls}=fixture()
 await assert.rejects(scanPublicInstant(repository,{fetcher,signal:controller.signal}),{name:'AbortError'})
 assert.equal(calls.length,0)
 await assert.rejects(scanPublicInstant(repository,{fetcher:fixture({rawStatus:404}).fetcher}),/No source files could be verified/)
})
test('bundled example is a computed full-stack graph with verified imports',()=>{
 const graph=createInstantDemo(),layers=classifyRepositoryLayers(graph)
 assert.equal(graph.files.length,7)
 assert.ok(graph.dependencies.length>=4)
 assert.equal(layers.kind,'full-stack')
 assert.equal(graph.partial,false)
})
