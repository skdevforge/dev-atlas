import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {startLocalWeb} from '../cli/localWeb.mjs'
const server=await startLocalWeb({root:'dist',port:0})
let browser
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})})
 await mkdir('test-artifacts',{recursive:true})
 const origin='http://127.0.0.1:'+server.address().port
 const page=await browser.newPage({viewport:{width:1440,height:940}}), errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 await page.goto(origin)
 await page.getByRole('link',{name:/Explore example repos/}).click()
 const section=page.locator('#examples')
 await section.locator('.example-trace-step').last().waitFor()
 assert.equal(await section.locator('.example-trace-step').count(),5)
 await page.screenshot({path:'test-artifacts/public-examples-desktop.png'})
 for(const [name,repo] of [['Express','expressjs/express'],['Flask','pallets/flask'],['Supabase JS','supabase/supabase-js'],['TakeNote','taniarascia/takenote']]){
  await section.getByRole('button',{name:new RegExp('^'+name)}).click()
  await section.locator('.example-report-head strong').filter({hasText:repo}).waitFor()
  assert.ok(await section.locator('.repo-overview-node').count()>0)
  assert.equal(await page.getByRole('dialog').count(),0)
 }
 await section.getByRole('button',{name:/^Supabase JS/}).click()
 await section.locator('.example-report-head strong').filter({hasText:'supabase/supabase-js'}).waitFor()
 await section.getByRole('button',{name:'Backend tracing',exact:true}).click()
 await section.locator('.example-trace-step').first().waitFor()
 assert.ok(await section.locator('.example-trace-step').count()>1)
 await section.getByRole('button',{name:'Dead-code review',exact:true}).click()
 assert.ok(await section.locator('.example-dead-list li').count()>0)
 await page.setViewportSize({width:390,height:844})
 await section.getByRole('button',{name:/^Full-stack walkthrough/}).click()
 await section.locator('.example-trace-step').last().waitFor()
 await section.scrollIntoViewIfNeeded()
 await page.screenshot({path:'test-artifacts/public-examples-mobile.png'})
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Mobile document overflow')
 assert.deepEqual(errors,[])
 console.log('Public examples smoke passed: 5 snapshots, graph views, full-stack trace, dead-code review, desktop/mobile, no sign-in.')
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
