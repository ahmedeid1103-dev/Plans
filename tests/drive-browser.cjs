const assert=require('node:assert/strict');
const { chromium }=require('playwright');
const { createServer }=require('node:http');
const { readFileSync }=require('node:fs');
const { join }=require('node:path');

(async()=>{
 const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=join(__dirname,'..',path==='/'?'index.html':path);
  try{
   const type=path.endsWith('.js')?'application/javascript':path.endsWith('.css')?'text/css':path.endsWith('.svg')?'image/svg+xml':'text/html';
   res.setHeader('Content-Type',type);res.end(readFileSync(file));
  }catch{res.statusCode=404;res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox']});
  for(const width of [320,390,1024,1440]){
   const page=await browser.newPage({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
   let active=true, restores=0, prompts=0;
   await page.route('**/api/drive-auth?*',route=>{
    const action=new URL(route.request().url()).searchParams.get('action');
    assert.equal(route.request().method(),'POST');
    if(action==='token'){restores++;return route.fulfill({status:active?200:401,json:active?{accessToken:'mock-short-token',expiresIn:3600}:{error:'not_connected'}});}
    if(action==='disconnect'){active=false;return route.fulfill({json:{connected:false}});}
    if(action.startsWith('live-'))return route.fulfill({status:503,json:{error:'live_not_configured'}});
    prompts++;return route.abort();
   });
   await page.route('https://www.googleapis.com/drive/v3/**',route=>route.fulfill({json:{files:[]}}));
   await page.route('https://www.googleapis.com/upload/drive/v3/**',route=>route.fulfill({json:{id:'f1',version:'4'}}));
   await page.route('https://accounts.google.com/**',route=>{prompts++;return route.abort();});
   await page.goto('http://127.0.0.1:'+server.address().port);
   const enabled=()=>page.waitForFunction(()=>document.getElementById('drive-connect')?.disabled===false);
   for(let i=0;i<3;i++){
    await enabled();
    assert.equal(await page.locator('#drive-status').getAttribute('data-state'),'ok');
    if(i<2)await page.reload();
   }
   assert.equal(restores,3);assert.equal(prompts,0);
   const drive=page.locator('#drive-menu-button');
   const rect=await drive.boundingBox(), logo=await drive.locator('svg').boundingBox();
   assert.equal(rect.width,44);assert.equal(rect.height,44);assert.equal(logo.width,17);
   const before=await drive.boundingBox();
   await page.locator('#language button[data-lang="ar"]').count().then(async n=>{
    if(n)await page.locator('#language button[data-lang="ar"]').click();
    else await page.locator('#language button[lang="ar"]').click();
   });
   const after=await drive.boundingBox();
   assert.equal(before.x,after.x);
   await drive.click();
   assert.equal(await page.locator('#drive-connect').isHidden(),true);
   assert.equal(await page.locator('#drive-sync-now').isVisible(),true);
   assert.equal(await page.locator('#drive-auto-note').isVisible(),true);
   assert.match(await page.locator('#drive-auto-note').innerText(),/بيتزامن/);
   assert.equal(await page.locator('#drive-use-cloud').isHidden(),true);
   assert.equal(await page.locator('#drive-overwrite-cloud').isHidden(),true);
   await page.locator('#drive-disconnect').click();
   await enabled();
   await page.reload();
   await enabled();
   assert.equal(prompts,0);
   assert.notEqual(await page.locator('#drive-status').getAttribute('data-state'),'ok');
   await drive.click();
   assert.equal(await page.locator('#drive-connect').isVisible(),true);
   assert.equal(await page.locator('#drive-sync-now').isHidden(),true);
   assert.equal(await page.locator('#drive-auto-note').isHidden(),true);
   assert.equal(await page.evaluate(()=>Object.values(localStorage).some(x=>x.includes('mock-short-token'))),false);
   await page.close();
  }
  const url='http://127.0.0.1:'+server.address().port;
  let cloud=null, version=0, writes=0, authRedirects=0;
  const device=async()=>{
   const context=await browser.newContext({viewport:{width:390,height:844}});
   const page=await context.newPage();
   const state={offline:false};
   await page.route('**/api/drive-auth?*',route=>{
    const action=new URL(route.request().url()).searchParams.get('action');
    if(action.startsWith('live-'))return route.fulfill({status:503,json:{error:'live_not_configured'}});
    if(action!=='token'){authRedirects++;return route.abort();}
    return route.fulfill({json:{accessToken:'device-token',expiresIn:3600}});
   });
   await page.route('https://www.googleapis.com/drive/v3/**',route=>{
    if(state.offline)return route.abort();
    const meta={id:'shared-file',version:String(version)};
    if(route.request().url().includes('alt=media'))return route.fulfill({headers:{etag:'"'+version+'"'},json:cloud});
    return route.fulfill({json:{files:cloud?[meta]:[]}});
   });
   await page.route('https://www.googleapis.com/upload/drive/v3/**',route=>{
    if(state.offline)return route.abort();
    const req=route.request();
    if(req.method()==='PATCH'&&req.headers()['if-match']&&req.headers()['if-match']!=='"'+version+'"')return route.fulfill({status:412,json:{}});
    const m=req.postData().match(/\r\n\r\n(\{"version":3.*\})\r\n--/);
    assert.ok(m,'valid multipart plans');
    cloud=JSON.parse(m[1]);writes++;version++;
    return route.fulfill({json:{id:'shared-file',version:String(version)}});
   });
   const ready=()=>page.waitForFunction(()=>!document.getElementById('drive-connect').disabled);
   const task=n=>page.locator('[data-task]').nth(n);
   return {page,state,ready,task};
  };
  const first=await device(), second=await device();
  await second.page.clock.install();
  await first.page.goto(url+'/?drive=connected#ai');
  await first.ready();
  assert.equal(writes,1);
  await first.task(0).check();
  await first.ready();
  assert.equal(writes,2);
  assert.equal(await first.page.locator('#drive-status').textContent(),'All changes synced');
  await second.page.goto(url+'/#ai');
  await second.ready();
  assert.equal(await second.task(0).isChecked(),true,'fresh device pulls automatically');
  assert.equal(writes,2,'a clean device never overwrites newer progress');
  await first.task(1).check();
  await first.ready();
  assert.equal(writes,3);
  await second.page.clock.fastForward(16000);
  await second.ready();
  assert.equal(await second.task(1).isChecked(),true,'an open device pulls without Refresh or Sync now');
  await second.page.locator('#edit-plan').click();
  await second.page.locator('#plan-title').fill('Untouched local draft');
  await first.task(4).check();
  await first.ready();
  const secondWritesBeforeDraftCheck=writes;
  await second.page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await second.ready();
  assert.equal(await second.page.locator('#plan-title').inputValue(),'Untouched local draft');
  assert.equal(writes,secondWritesBeforeDraftCheck);
  second.page.once('dialog',d=>d.accept());
  await second.page.locator('#cancel-top').click();
  await second.page.reload();
  await second.ready();
  assert.equal(await second.task(4).isChecked(),true);
  first.state.offline=true;
  await first.task(2).check();
  await first.ready();
  await second.task(3).check();
  await second.ready();
  assert.equal(writes,5);
  first.state.offline=false;
  await first.page.reload();
  await first.ready();
  assert.equal(await first.page.locator('#drive-status').getAttribute('data-state'),'conflict');
  await first.page.locator('#drive-menu-button').click();
  assert.equal(await first.page.getByRole('button',{name:'Load progress from Drive'}).isVisible(),true);
  assert.equal(await first.page.getByRole('button',{name:'Upload this device’s progress'}).isVisible(),true);
  first.page.once('dialog',d=>d.dismiss());
  await first.page.getByRole('button',{name:'Upload this device’s progress'}).click();
  assert.equal(writes,5,'dismissing overwrite does not change Drive');
  assert.equal(await first.task(2).isChecked(),true,'preserves local offline changes');
  assert.equal(await first.task(3).isChecked(),false);
  assert.equal(await second.task(3).isChecked(),true,'preserves the cloud copy');
  assert.equal(writes,5);
  assert.equal(authRedirects,0);
  console.log('Cross-device progress checks passed: first load, foreground auto-refresh, draft safety and divergent copies.');
  // Hold the browsers' interval timers still: only an event can update the receiver.
  const publisher=await browser.newPage(), receiver=await browser.newPage();
  const channel='plans:'+'a'.repeat(64);
  let saved=null, revision=0, notices=0, uploads=0;
  for(const page of [publisher,receiver]){
   await page.clock.install();
   await page.addInitScript(()=>{
    class TestEventSource {
     static CLOSED=2;
     constructor(url){
      this.url=String(url);this.readyState=1;
      window.testLiveSource=this;
     }
     close(){this.readyState=2;}
    }
    window.EventSource=TestEventSource;
   });
   await page.route('**/api/drive-auth?*',async route=>{
    const action=new URL(route.request().url()).searchParams.get('action');
    if(action==='token')return route.fulfill({json:{accessToken:'mock-drive-test',expiresIn:3600}});
    if(action==='live-subscribe')return route.fulfill({json:{channel,token:'test-read-only',expiresAt:Date.now()+600000}});
    if(action==='live-publish'){
     assert.ok(saved,'changes are saved to Drive before broadcasting');
     notices++;
     await route.fulfill({json:{sent:true}});
     await receiver.evaluate(()=>window.testLiveSource?.onmessage?.({data:JSON.stringify({name:'progress-changed',data:'changed'})}));
     return;
    }
    return route.abort();
   });
   await page.route('https://www.googleapis.com/drive/v3/**',route=>{
    if(route.request().url().includes('alt=media'))return route.fulfill({json:saved});
    return route.fulfill({json:{files:saved?[{id:'live-progress',version:String(revision)}]:[]}});
   });
   await page.route('https://www.googleapis.com/upload/drive/v3/**',route=>{
    const body=route.request().postData().match(/\r\n\r\n(\{"version":3.*\})\r\n--/);
    assert.ok(body);saved=JSON.parse(body[1]);revision++;uploads++;
    return route.fulfill({json:{id:'live-progress',version:String(revision)}});
   });
  }
  await receiver.goto(url+'/#ai');
  await receiver.waitForFunction(()=>!!window.testLiveSource);
  await publisher.goto(url+'/?drive=connected#ai');
  await publisher.waitForFunction(()=>!!window.testLiveSource&&!document.getElementById('drive-connect').disabled);
  const unsubscribedPath=await receiver.evaluate(()=>new URL(window.testLiveSource.url).pathname);
  assert.equal(unsubscribedPath,'/event-stream');
  await receiver.waitForFunction(()=>document.getElementById('drive-status').textContent==='All changes synced');
  let receiverNavigations=0;
  receiver.on('framenavigated',()=>receiverNavigations++);
  const remoteTask=receiver.locator('[data-task]').first();
  assert.equal(await remoteTask.isChecked(),false);
  await publisher.locator('[data-task]').first().check();
  await receiver.waitForFunction(()=>document.querySelector('[data-task]').checked,undefined,{timeout:4000});
  assert.equal(await remoteTask.isChecked(),true);
  assert.equal(uploads,2);
  assert.equal(notices,2);
  assert.equal(receiverNavigations,0,'the second open page does not reload');
  console.log('A live notification updates the second open device without user action or waiting for a periodic check.');
  console.log('Drive browser checks passed at 320, 390, 1024 and 1440px.');
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
