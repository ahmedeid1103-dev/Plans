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
   let active=true, restores=0, prompts=0, reads=0;
   await page.route('**/api/drive-auth?*',route=>{
    const action=new URL(route.request().url()).searchParams.get('action');
    assert.equal(route.request().method(),'POST');
    if(action==='token'){restores++;return route.fulfill({status:active?200:401,json:active?{accessToken:'mock-short-token',expiresIn:3600}:{error:'not_connected'}});}
    if(action==='disconnect'){active=false;return route.fulfill({json:{connected:false}});}
    prompts++;return route.abort();
   });
   await page.route('https://www.googleapis.com/drive/v3/**',route=>{reads++;return route.fulfill({json:{files:[{id:'f1',version:'3'}]}});});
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
   await page.evaluate(()=>{localStorage.setItem('plans-app-v1',JSON.stringify({version:3,plans:[]}));localStorage.setItem('plans-drive-remote-version-v1','f1:3');});
   await drive.click();
   await page.locator('#drive-sync-now').click();
   await enabled();
   assert.equal(reads,1);
   assert.equal(await page.evaluate(()=>localStorage.getItem('plans-drive-remote-version-v1')),'f1:4');
   await page.locator('#drive-disconnect').click();
   await enabled();
   await page.reload();
   await enabled();
   assert.equal(prompts,0);
   assert.notEqual(await page.locator('#drive-status').getAttribute('data-state'),'ok');
   assert.equal(await page.evaluate(()=>Object.values(localStorage).some(x=>x.includes('mock-short-token'))),false);
   await page.close();
  }
  console.log('Drive browser checks passed at 320, 390, 1024 and 1440px.');
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
