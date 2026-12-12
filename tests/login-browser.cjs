'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {createServer}=require('node:http');
const {readFileSync}=require('node:fs');
const {resolve,sep}=require('node:path');
const root=resolve(__dirname,'..');
(async()=>{
 const server=createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!path.startsWith(root+sep)){res.statusCode=404;return res.end();}
  try{res.setHeader('Content-Type',path.endsWith('.js')?'application/javascript':path.endsWith('.css')?'text/css':'text/html');res.end(readFileSync(path));}
  catch{res.statusCode=404;res.end();}
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox']});
  const ctx=await browser.newContext();
  const page=await ctx.newPage();
  let account=null, uploads=0, connects=0;
  await ctx.route('**/api/drive-auth?*',route=>{
   const action=new URL(route.request().url()).searchParams.get('action');
   if(action==='connect'){connects++;return route.fulfill({json:{url:'https://accounts.google.com/test-login'}});}
   if(action==='disconnect'){account=null;return route.fulfill({json:{connected:false}});}
   if(!account)return route.fulfill({status:401,json:{error:'not_connected'}});
   return route.fulfill({json:action==='session'?{accountKey:account}:{accountKey:account,accessToken:'fixture',expiresIn:3600}});
  });
  await ctx.route('https://accounts.google.com/**',route=>{
   account='a'.repeat(64);
   return route.fulfill({status:302,headers:{location:origin+'/?drive=connected#ai'}});
  });
  await ctx.route('https://cdn.ably.com/**',r=>r.abort());
  await ctx.route('**/api/ably-publish',r=>r.fulfill({status:204}));
  await ctx.route('https://www.googleapis.com/drive/v3/**',r=>r.fulfill({json:{files:[]}}));
  await ctx.route('https://www.googleapis.com/upload/drive/v3/**',r=>{uploads++;return r.fulfill({json:{id:'test-file',version:'1'}});});
  await page.addInitScript(()=>{if(!localStorage.getItem('plans-app-v1'))localStorage.setItem('plans-app-v1','legacy data stays untouched');});
  for(const width of [320,390,768,1024,1440]){
   for(const lang of ['en','ar']){
    const screen=await ctx.newPage();
    await screen.setViewportSize({width,height:820});
    await screen.addInitScript(lang=>localStorage.setItem('plans-language-v1',lang),lang);
    await screen.goto(origin);
    const control=screen.getByRole('button',{name:lang==='ar'?'المتابعة باستخدام Google':'Continue with Google'});
    await control.waitFor();
    assert.equal(await screen.getByRole('button').count(),1,'logged-out UI has one button');
    assert.equal(await screen.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
    const bounds=await control.boundingBox();
    assert.ok(bounds.width>0&&bounds.height>=44&&bounds.x>=0&&bounds.x+bounds.width<=width);
    assert.ok(await screen.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await screen.close();
   }
  }
  await page.addInitScript(()=>localStorage.setItem('plans-language-v1','en'));
  await page.goto(origin+'/#ai');
  await page.getByRole('button',{name:'Continue with Google'}).waitFor();
  assert.equal(await page.locator('#plans-shell').isHidden(),true);
  await page.getByRole('button',{name:'Continue with Google'}).click();
  await page.locator('[data-task]').first().waitFor();
  assert.equal(connects,1);
  await page.waitForFunction(()=>document.querySelector('#drive-status').dataset.state==='ok');
  assert.equal(uploads,1,'same authorization automatically saves to Drive');
  await page.locator('[data-task]').first().check();
  assert.equal(await page.locator('[data-task]').first().isChecked(),true);
  await page.reload();
  await page.locator('[data-task]').first().waitFor();
  assert.equal(await page.locator('[data-task]').first().isChecked(),true);
  assert.equal(connects,1,'reload requires no additional consent');
  account='b'.repeat(64);
  await page.reload();
  await page.locator('[data-task]').first().waitFor();
  assert.equal(await page.locator('[data-task]').first().isChecked(),false,'other account does not inherit progress');
  assert.equal(await page.evaluate(()=>localStorage.getItem('plans-app-v1')),'legacy data stays untouched');
  const old=await page.evaluate(()=>localStorage.getItem('plans-account:'+'a'.repeat(64)+':plans-app-v1'));
  assert.ok(JSON.parse(old).plans.find(p=>p.id==='ai').phases[0].tasks[0].done);
  const secondTab=await ctx.newPage();
  await secondTab.goto(origin+'/#ai');
  await secondTab.locator('[data-task]').first().waitFor();
  await page.locator('#drive-menu-button').click();
  await page.locator('#drive-disconnect').click();
  await secondTab.getByRole('button',{name:'Continue with Google'}).waitFor();
  assert.equal(await secondTab.locator('#plans-shell').isHidden(),true,'signing out hides another open tab');
  console.log('Google login browser checks passed: one consent, refresh, automatic Drive, account isolation, legacy safety, and cross-tab sign-out.');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
