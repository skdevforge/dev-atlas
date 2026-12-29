// Production browser integration: isolated mocked GitHub responses, no real credentials.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {startLocalWeb} from '../cli/localWeb.mjs'
import {mkdir,readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const server=await startLocalWeb({root:'dist',port:0})
const origin='http://127.0.0.1:'+server.address().port
const repo='owner/example',commit='1'.repeat(40),tree='2'.repeat(40)
const source={'frontend/app.ts':"import {helper} from './helper'\nexport const app=helper()",'frontend/helper.ts':'export const helper=()=>1','backend/routes.ts':"app.get('/api/tasks', listTasks)\nfunction listTasks(req,res){res.json([])}"}
const entries=Object.entries(source).map(([path,content])=>{const bytes=Buffer.from(content);return{path,type:'blob',mode:'100644',size:bytes.length,sha:createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')}})
let browser
const errors=[]
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})})
 await mkdir('test-artifacts',{recursive:true})
 const context=await browser.newContext({viewport:{width:1440,height:960},acceptDownloads:true})
 const calls=[]
 await context.route('https://api.github.com/**',async route=>{
  const url=route.request().url();calls.push(url)
  const headers={'access-control-allow-origin':'*'}
  if(url.endsWith('/repos/'+repo)||url.endsWith('/repos/expressjs/express'))return route.fulfill({status:200,headers,json:{private:false,default_branch:'main'}})
  if(url.includes('/repos/'+repo+'/commits/')||url.includes('/repos/expressjs/express/commits/'))return route.fulfill({status:200,headers,json:{sha:commit,commit:{tree:{sha:tree}}}})
  if(url.includes('/git/trees/'+tree))return route.fulfill({status:200,headers,json:{sha:tree,truncated:false,tree:entries}})
  return route.fulfill({status:404,headers,body:'Not found'})
 })
 await context.route('https://raw.githubusercontent.com/**',async route=>{
  const url=route.request().url();calls.push(url)
  const path=decodeURIComponent(url.split('/'+commit+'/')[1]??'')
  return route.fulfill({status:path in source?200:404,headers:{'access-control-allow-origin':'*'},body:source[path]??'Not found'})
 })
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message))
 await page.goto(origin)
 const section=page.locator('#instant')
 await section.getByRole('button',{name:'Explore example →'}).click()
 await section.getByRole('heading',{name:'Task app · example architecture'}).waitFor()
 assert.equal(await page.getByRole('dialog').count(),0)
 assert.equal(calls.length,0)
 assert.ok(await section.getByRole('region',{name:'Backend trace'}).isVisible())
 assert.equal(await section.locator('[data-repository-node]').count(),4)
 await section.locator('[data-repository-node="frontend"]').click()
 await section.locator('[data-repository-node="frontend/App.tsx"]').click()
 await section.getByText('Selected file',{exact:true}).waitFor()
 assert.ok(await section.getByText(/frontend\/api.ts/).count()>0)
 await section.getByRole('button',{name:'Modules',exact:true}).click()
 const downloadPromise=page.waitForEvent('download')
 await section.getByRole('button',{name:'Export module PNG'}).click()
 const download=await downloadPromise
 const path=await download.path(),bytes=await readFile(path)
 assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10])
 await page.screenshot({path:'test-artifacts/instant-desktop-example.png',fullPage:true})
 await section.getByLabel('Public GitHub repository').fill('https://github.com/owner/example')
 await section.getByRole('button',{name:'Generate graph',exact:false}).click()
 await section.getByRole('heading',{name:repo,exact:true}).waitFor({timeout:20000})
 assert.equal(await page.getByRole('dialog').count(),0)
 const share=await section.getByLabel('Public snapshot link').inputValue()
 assert.equal(new URL(share).searchParams.get('commit'),commit)
 assert.equal(new URL(share).searchParams.get('repo'),repo)
 assert.ok(calls.some(url=>url.includes('/'+commit+'/frontend/app.ts')))
 assert.ok(await section.getByRole('link',{name:commit.slice(0,12)}).isVisible())
 await page.screenshot({path:'test-artifacts/instant-desktop-public.png',fullPage:true})
 await section.getByRole('button',{name:/Express JavaScript/}).click()
 await section.getByRole('heading',{name:'expressjs/express',exact:true}).waitFor({timeout:20000})
 assert.ok(calls.some(url=>url.endsWith('/repos/expressjs/express')))
 const mobile=await context.newPage({viewport:{width:390,height:844}})
 await mobile.setViewportSize({width:390,height:844})
 mobile.on('pageerror',e=>errors.push(e.message))
 const sharedUrl=new URL(share)
 await mobile.goto(origin+sharedUrl.search+sharedUrl.hash)
 const mobileSection=mobile.locator('#instant')
 assert.equal(await mobileSection.getByLabel('Public GitHub repository').inputValue(),'https://github.com/'+repo)
 await mobileSection.getByRole('button',{name:'Generate graph',exact:false}).click()
 await mobileSection.getByRole('heading',{name:repo,exact:true}).waitFor({timeout:20000})
 assert.ok(calls.some(url=>url.endsWith('/commits/'+commit)))
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1))
 await mobile.screenshot({path:'test-artifacts/instant-mobile-public.png',fullPage:true})
 await mobileSection.getByLabel('Public GitHub repository').fill('https://evil.example/steal')
 await mobileSection.getByRole('button',{name:'Generate graph',exact:false}).click()
 await mobileSection.getByRole('alert').waitFor()
 assert.deepEqual(errors,[])
 console.log('Instant production smoke passed: local sample, drill-down, PNG, public worker scan, pinned share, mobile, invalid URL.')
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
