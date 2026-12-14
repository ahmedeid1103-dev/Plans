const assert=require('node:assert/strict');
const { chromium }=require('playwright');
const { createServer }=require('node:http');
const { readFileSync }=require('node:fs');
const { join }=require('node:path');

const ablyMock = `window.__ablyListeners=[];
window.AblyPubSub={createClient(options){
 const listeners=[];
 const connection={state:'connecting',on(fn){listeners.push(fn);}};
 return {
  connection,
  channels:{get(){return {subscribe(handler){
   window.__ablyListeners.push(handler);
   return new Promise((resolve,reject)=>options.authCallback({clientId:options.clientId},(error,token)=>{
    if(error)return reject(error);
    connection.state='connected';listeners.forEach(fn=>fn({current:'connected'}));resolve(token);
   }));
  }}}},
  close(){connection.state='closed';}
 };
}};
window.__emitAblyMessage=()=>{for(const listener of window.__ablyListeners||[])listener({name:'progress-changed',data:'changed'});};`;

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
   await page.route('https://cdn.ably.com/lib/ably.min-3.js',route=>route.fulfill({contentType:'application/javascript',body:ablyMock}));
   await page.route('**/api/ably-token*',route=>route.fulfill({status:200,json:{token:'test.jwt.signature',channel:'plans:'+'a'.repeat(64)}}));
   await page.route('**/api/ably-publish',route=>route.fulfill({status:204,body:''}));
   await page.route('**/api/drive-auth?*',route=>{
    const action=new URL(route.request().url()).searchParams.get('action');
    assert.equal(route.request().method(),'POST');
    if(action==='session')return route.fulfill({status:active?200:401,json:active?{accountKey:'a'.repeat(64)}:{error:'not_connected'}});
    if(action==='token'){restores++;return route.fulfill({status:active?200:401,json:active?{accessToken:'mock-short-token',expiresIn:3600,accountKey:'a'.repeat(64)}:{error:'not_connected'}});}
    if(action==='disconnect'){active=false;return route.fulfill({json:{connected:false}});}
    prompts++;return route.abort();
   });
   await page.route('https://www.googleapis.com/drive/v3/**',route=>route.fulfill({json:{files:[]}}));
   await page.route('https://www.googleapis.com/upload/drive/v3/**',route=>route.fulfill({json:{id:'f1',version:'4'}}));
   await page.route('https://accounts.google.com/**',route=>{prompts++;return route.abort();});
   await page.goto('http://127.0.0.1:'+server.address().port);
   const enabled=()=>page.waitForFunction(()=>!document.getElementById('plans-shell').hidden&&document.getElementById('drive-sync-now')?.disabled===false);
   for(let i=0;i<3;i++){
    await enabled();
    assert.equal(await page.locator('#drive-status').getAttribute('data-state'),'ok');
    await page.waitForFunction(()=>document.getElementById('drive-realtime-status')?.textContent==='Realtime sync connected');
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
   assert.equal(await page.locator('#drive-sync-now').isVisible(),true);
   assert.equal(await page.locator('#drive-auto-note').isVisible(),true);
   assert.match(await page.locator('#drive-auto-note').innerText(),/بيتزامن/);
   assert.equal(await page.locator('#drive-use-cloud').isHidden(),true);
   assert.equal(await page.locator('#drive-overwrite-cloud').isHidden(),true);
   await page.locator('#drive-disconnect').click();
   await page.locator('#plans-google-login').waitFor();
   await page.reload();
   await page.locator('#plans-google-login').waitFor();
   assert.equal(prompts,0);
   assert.equal(await page.locator('#plans-shell').isHidden(),true);
   assert.equal(await page.evaluate(()=>Object.values(localStorage).some(x=>x.includes('mock-short-token'))),false);
   await page.close();
  }
  const url='http://127.0.0.1:'+server.address().port;
  let cloud=null, version=0, writes=0, authRedirects=0;
  const livePages=[];
  const device=async()=>{
   const context=await browser.newContext({viewport:{width:390,height:844}});
   const page=await context.newPage();
   livePages.push(page);
   const state={offline:false,staleList:null,directReads:0,mediaReads:0,listReads:0,missingEtag:false};
   await page.route('https://cdn.ably.com/lib/ably.min-3.js',route=>route.fulfill({contentType:'application/javascript',body:ablyMock}));
   await page.route('**/api/ably-token*',route=>route.fulfill({status:200,json:{token:'test.jwt.signature',channel:'plans:'+'a'.repeat(64)}}));
   await page.route('**/api/ably-publish',async route=>{
    assert.ok(cloud,'Ably only notifies after the Drive copy has been written');
    await route.fulfill({status:204,body:''});
    await Promise.all(livePages.map(async target=>{try{await target.evaluate(()=>window.__emitAblyMessage?.());}catch{}}));
   });
   await page.route('**/api/drive-auth?*',route=>{
    const action=new URL(route.request().url()).searchParams.get('action');
    if(action==='session')return route.fulfill({json:{accountKey:'a'.repeat(64)}});
    if(action!=='token'){authRedirects++;return route.abort();}
    return route.fulfill({json:{accessToken:'device-token',expiresIn:3600,accountKey:'a'.repeat(64)}});
   });
   await page.route('https://www.googleapis.com/drive/v3/**',route=>{
    if(state.offline)return route.abort();
    const meta={id:'shared-file',version:String(version)};
    const address=new URL(route.request().url());
    if(address.searchParams.get('alt')==='media'){state.mediaReads++;return route.fulfill({headers:state.missingEtag?{}:{etag:'"'+version+'"','access-control-expose-headers':'ETag'},json:cloud});}
    if(address.pathname.endsWith('/shared-file')){
     state.directReads++;
     return route.fulfill({json:{...meta,name:'plans-sync-v1.json',trashed:false}});
    }
    state.listReads++;
    return route.fulfill({json:{files:cloud?[{...meta,version:state.staleList??meta.version}]:[]}});
   });
   await page.route('https://www.googleapis.com/upload/drive/v3/**',route=>{
    if(state.offline)return route.abort();
    const req=route.request();
    if(req.method()==='PATCH'&&req.headers()['if-match']&&req.headers()['if-match']!=='"'+version+'"')return route.fulfill({status:412,json:{}});
     const m=req.postData().match(/\r\n\r\n(\{"version":9.*\})\r\n--/);
    assert.ok(m,'valid multipart plans');
    cloud=JSON.parse(m[1]);writes++;version++;
    return route.fulfill({json:{id:'shared-file',version:String(version)}});
   });
   const ready=()=>page.waitForFunction(()=>!document.getElementById('plans-shell').hidden&&!document.getElementById('drive-sync-now').disabled);
   const task=n=>page.locator('[data-task]').nth(n);
   return {page,state,ready,task};
  };
  const saveTask=async(target,n)=>{
   const saved=target.page.waitForResponse(response=>
    response.url().startsWith('https://www.googleapis.com/upload/drive/v3/')&&response.request().method()==='PATCH');
   await target.task(n).check();
   await saved;
   await target.ready();
  };
  const first=await device(), second=await device();
  await second.page.clock.install();
  await first.page.goto(url+'/?drive=connected#ai');
  await first.ready();
  await first.page.waitForFunction(()=>window.__ablyListeners?.length>0);
  assert.equal(writes,1);
  await saveTask(first,0);
  assert.equal(writes,2);
  assert.equal(await first.page.locator('#drive-status').textContent(),'All changes synced');
  await second.page.goto(url+'/#ai');
  await second.ready();
  await second.page.waitForFunction(()=>window.__ablyListeners?.length>0);
  assert.equal(await second.task(0).isChecked(),true,'fresh device pulls automatically');
  assert.equal(writes,2,'a clean device never overwrites newer progress');
  second.state.staleList=String(version);
  const directBefore=second.state.directReads, mediaBefore=second.state.mediaReads;
  await saveTask(first,1);
  assert.equal(writes,3);
  await second.page.waitForFunction(()=>document.querySelectorAll('[data-task]')[1]?.checked===true,undefined,{timeout:4000});
  assert.equal(await second.task(1).isChecked(),true,'an Ably notification updates the open device immediately');
  assert.equal(second.state.directReads,directBefore,'clean receivers do not wait for a metadata request');
  assert.equal(second.state.mediaReads,mediaBefore+1,'Ably fetches fresh content in one Drive request even while list is stale');
  second.state.staleList=null;
  await second.page.clock.fastForward(16000);
  await second.ready();
  assert.equal(await second.task(1).isChecked(),true,'an open device pulls without Refresh or Sync now');
  await second.page.locator('#edit-plan').click();
  await second.page.locator('#plan-title').fill('Untouched local draft');
  await saveTask(first,4);
  const secondWritesBeforeDraftCheck=writes;
  await second.page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await second.ready();
  assert.equal(await second.page.locator('#plan-title').inputValue(),'Untouched local draft');
  assert.equal(writes,secondWritesBeforeDraftCheck);
  second.page.once('dialog',d=>d.accept());
  await second.page.locator('#cancel-top').click();
  const listsBeforeWarmReload=second.state.listReads;
  await second.page.reload();
  await second.page.locator('[data-task]').first().waitFor();
  await second.ready();
  assert.equal(await second.task(4).isChecked(),true);
  assert.equal(second.state.listReads,listsBeforeWarmReload,'returning clean device skips filename discovery');
  first.state.offline=true;
  await first.task(2).check();
  await first.page.waitForFunction(()=>document.querySelector('#drive-status')?.dataset.state==='error');
  await saveTask(second,3);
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
  const guarded=await device();
  await guarded.page.goto(url+'/#ai');
  await guarded.ready();
  await guarded.page.waitForFunction(()=>window.__ablyListeners?.length>0);
  await guarded.page.waitForFunction(()=>document.querySelector('#drive-status')?.dataset.state==='ok');
  const writesBeforeMissingEtag=writes;
  guarded.state.missingEtag=true;
  await guarded.task(5).check();
  await guarded.page.waitForFunction(()=>document.querySelector('#drive-status')?.dataset.state==='error');
  assert.equal(writes,writesBeforeMissingEtag,'missing ETag must never permit an unconditional Drive overwrite');
  assert.match(await guarded.page.locator('#drive-status').textContent(),/concurrency token/i);
  const legacyPlans=await guarded.page.evaluate(()=>window.PlansModel.seedPlans(window.PLAN_SEEDS.filter(plan=>plan.id!=='ai-engineering-workflow'&&plan.id!=='plans-development-roadmap')));
  legacyPlans[0].phases[0].tasks[0].done=true;
  cloud={version:3,plans:legacyPlans};
  const writesBeforeLegacyMigration=writes;
  const legacy=await device();
  await legacy.page.goto(url+'/#ai');
  await legacy.ready();
  await legacy.page.locator('#detail-title').waitFor();
  assert.equal(await legacy.task(0).isChecked(),true,'v3 Drive progress is preserved during migration');
  assert.equal(writes,writesBeforeLegacyMigration,'loading a legacy cloud copy does not upload automatically');
  await legacy.page.click('#back');
  await legacy.page.locator('[data-plan="ai-engineering-workflow"]').waitFor();
  await legacy.page.locator('[data-plan="plans-development-roadmap"]').waitFor();
  await legacy.page.locator('[data-plan="twf-development-master-plan"]').waitFor();
  assert.equal(await legacy.page.locator('.plan').count(),5,'the Codex, Plans and TWF development roadmaps are added to a v3 Drive copy');
  await legacy.page.locator('[data-plan="ai"]').click();
  await legacy.page.locator('#detail-title').waitFor();
  await saveTask(legacy,1);
  assert.equal(cloud.version,9,'the next explicit save upgrades the Drive copy to schema v9');
  assert.ok(cloud.plans.some(plan=>plan.id==='ai-engineering-workflow'));
  assert.ok(cloud.plans.some(plan=>plan.id==='plans-development-roadmap'));
  assert.ok(cloud.plans.some(plan=>plan.id==='twf-development-master-plan'));
  assert.equal(writes,writesBeforeLegacyMigration+1);
  const v6Fixture=await legacy.page.evaluate(()=>{
   const seed=window.PLAN_SEEDS.find(p=>p.id==='twf-development-master-plan');
   const other=window.PlansModel.seedPlans(window.PLAN_SEEDS.filter(p=>p.id!=='twf-development-master-plan'));
   other[0].phases[0].tasks[0].done=true;
   const fresh=window.PlansModel.seedPlans([seed])[0];
   const legacyTasks=[],expected=[];let index=0;
   for(const phase of seed.phases)for(const item of phase.tasks)for(const oldId of item.legacyIds||[]){
    const done=index%2===0;
    legacyTasks.push({id:oldId,title:'Old cloud task '+index,description:'Old cloud description '+index,resourceUrl:item.resourceUrl||'',done});
    expected.push({id:item.id,done});index++;
   }
   const custom={id:'cloud-custom-twf-task',title:'Cloud custom task',description:'Preserve this custom task',resourceUrl:'https://example.com/cloud-custom',done:true};
   const oldPlan={...fresh,description:'Old schema v6 description',phases:[{id:'twf-development-master-plan-phase-0',title:'Old cloud phase',time:'Legacy',practice:'Legacy cloud content',tasks:[...legacyTasks,custom]}]};
   return {payload:{version:6,plans:[...other,oldPlan]},expected,customId:custom.id};
  });
  cloud=v6Fixture.payload;version++;
  const writesBeforeV6Migration=writes;
  const v6first=await device();
  await v6first.page.goto(url+'/#twf-development-master-plan');
  await v6first.ready();
  await v6first.page.locator('#detail-title').waitFor();
  const firstMigration=await v6first.page.evaluate(({expected,customId})=>{
   const raw=window.PlansAccount.store.getItem('plans-app-v1');
   const payload=JSON.parse(raw);
   const twf=payload.plans.find(p=>p.id==='twf-development-master-plan');
   const tasks=twf.phases.flatMap(p=>p.tasks);
   const ai=payload.plans.find(p=>p.id==='ai');
   return {version:payload.version,phaseCount:twf.phases.length,progressPreserved:expected.every(item=>tasks.find(t=>t.id===item.id)?.done===item.done),customPreserved:tasks.some(t=>t.id===customId&&t.done===true),otherPlanPreserved:ai.phases[0].tasks[0].done===true};
  },v6Fixture);
  assert.equal(firstMigration.version,9);
  assert.equal(firstMigration.phaseCount,18);
  assert.equal(firstMigration.progressPreserved,true);
  assert.equal(firstMigration.customPreserved,true);
  assert.equal(firstMigration.otherPlanPreserved,true);
  assert.equal(writes,writesBeforeV6Migration,'loading a v6 Drive backup migrates locally without uploading automatically');
  const v6second=await device();
  await v6second.page.goto(url+'/#twf-development-master-plan');
  await v6second.ready();
  await v6second.page.locator('#detail-title').waitFor();
  await v6first.page.click('#back');
  await v6first.page.locator('[data-plan="ai"]').waitFor();
  await v6first.page.locator('[data-plan="ai"]').click();
  await v6first.page.locator('#detail-title').waitFor();
  await saveTask(v6first,1);
  assert.equal(cloud.version,9,'the next explicit Drive save writes schema v9');
  const cloudTWF=cloud.plans.find(p=>p.id==='twf-development-master-plan');
  const cloudTasks=cloudTWF.phases.flatMap(p=>p.tasks);
  assert.equal(cloudTWF.phases.length,18);
  assert.ok(v6Fixture.expected.every(item=>cloudTasks.find(t=>t.id===item.id)?.done===item.done),'v9 cloud save preserves all legacy completion states');
  assert.ok(cloudTasks.some(t=>t.id===v6Fixture.customId&&t.done===true),'v9 cloud save preserves user-created work');
  const cloudAI=cloud.plans.find(p=>p.id==='ai');
  assert.equal(cloudAI.phases[0].tasks[0].done,true,'v9 cloud save preserves unrelated existing completion');
  assert.equal(cloudAI.phases[0].tasks[1].done,true,'v9 cloud save includes the explicit edit');
  await v6second.page.waitForFunction(({expected,customId})=>{
   const payload=window.PlansModel.load(window.PlansAccount.store,window.PLAN_SEEDS);
   const twf=payload.plans.find(p=>p.id==='twf-development-master-plan');
   const tasks=twf.phases.flatMap(p=>p.tasks);
   const ai=payload.plans.find(p=>p.id==='ai');
   return twf.phases.length===18&&expected.every(item=>tasks.find(t=>t.id===item.id)?.done===item.done)&&tasks.some(t=>t.id===customId&&t.done===true)&&ai.phases[0].tasks.slice(0,2).every(t=>t.done===true);
  },{expected:v6Fixture.expected,customId:v6Fixture.customId},{timeout:5000});
  const secondMigration=await v6second.page.evaluate(()=>{
   const payload=window.PlansModel.load(window.PlansAccount.store,window.PLAN_SEEDS).plans;
   return payload.find(p=>p.id==='ai').phases[0].tasks.slice(0,2).every(t=>t.done===true);
  });
  assert.equal(secondMigration,true,'Ably-triggered Drive refresh preserves unrelated plan progress');

  const v8Fixture=await v6first.page.evaluate(()=>{
   const seed=window.PLAN_SEEDS.find(p=>p.id==='twf-development-master-plan');
   const addedIds=new Set([
    'twf-implement-task-subtasks-checklists',
    'twf-implement-task-dependencies',
    'twf-implement-recurring-task-rules',
    'twf-implement-task-templates',
    'twf-implement-safe-bulk-task-actions',
    'twf-complete-task-scheduling-dates-times',
    'twf-implement-project-templates',
    'twf-implement-project-milestones-and-status-updates',
    'twf-implement-calendar-and-timeline-views',
    'twf-implement-saved-views',
    'twf-implement-task-attachments-and-linked-documents',
    'twf-implement-follow-up-activities',
    'twf-implement-watchers-and-mentions',
    'twf-implement-notification-preferences-and-reminders',
    'twf-implement-workload-and-capacity-planning',
    'twf-implement-authorized-global-search',
    'twf-implement-internal-request-intake-and-triage',
    'twf-implement-approval-workflows',
    'twf-implement-bounded-workflow-automations',
    'twf-implement-workspace-audit-trail'
   ]);
   const other=window.PlansModel.seedPlans(window.PLAN_SEEDS.filter(p=>p.id!=='twf-development-master-plan'));
   other[0].phases[0].tasks[0].done=true;
   const oldPlan=window.PlansModel.seedPlans([seed])[0];
   oldPlan.phases.forEach(phase=>phase.tasks=phase.tasks.filter(task=>!addedIds.has(task.id)));
   const oldTaskCount=oldPlan.phases.reduce((n,p)=>n+p.tasks.length,0);
   const expected=[];let index=0;
   for(const phase of oldPlan.phases)for(const task of phase.tasks){task.done=index%2===0;expected.push({id:task.id,done:task.done});index++;}
   const custom={id:'v8-cloud-custom-task',title:'Cloud custom v8 task',description:'Preserve custom cloud work',resourceUrl:'https://example.com/v8-cloud-custom',done:true};
   const lateCustom={id:'v8-cloud-late-stage-task',title:'Late-stage cloud task',description:'Keep its original stage',resourceUrl:'https://example.com/v8-late-stage',done:true};
   oldPlan.phases[0].tasks.push(custom);
   oldPlan.phases[15].tasks.push(lateCustom);
   return {payload:{version:8,plans:[...other,oldPlan]},oldTaskCount,expected,customId:custom.id,lateCustomId:lateCustom.id,addedIds:[...addedIds]};
  });
  cloud=v8Fixture.payload;version++;
  assert.equal(v8Fixture.oldTaskCount,87,'the saved v8 Drive copy starts with 87 tasks');
  const writesBeforeV8Migration=writes;
  const v8first=await device();
  await v8first.page.goto(url+'/#twf-development-master-plan');
  await v8first.ready();
  await v8first.page.locator('#detail-title').waitFor();
  const v8Local=await v8first.page.evaluate(({expected,customId,lateCustomId,addedIds})=>{
   const payload=JSON.parse(window.PlansAccount.store.getItem('plans-app-v1'));
   const twf=payload.plans.find(p=>p.id==='twf-development-master-plan');
   const tasks=twf.phases.flatMap(p=>p.tasks);
   const ai=payload.plans.find(p=>p.id==='ai');
   return {
    version:payload.version,
    phaseCount:twf.phases.length,
    progressPreserved:expected.every(item=>tasks.find(t=>t.id===item.id)?.done===item.done),
    customPreserved:tasks.some(t=>t.id===customId&&t.done===true),
    lateCustomPreserved:twf.phases[15].tasks.some(t=>t.id===lateCustomId&&t.done===true),
    addedPresent:addedIds.every(id=>tasks.some(t=>t.id===id)),
    unrelatedPreserved:ai.phases[0].tasks[0].done===true
   };
  },v8Fixture);
  assert.equal(v8Local.version,9);
  assert.equal(v8Local.phaseCount,18);
  assert.equal(v8Local.progressPreserved,true,'v8 cloud migration preserves progress for stable task IDs');
  assert.equal(v8Local.customPreserved,true);
  assert.equal(v8Local.lateCustomPreserved,true,'later-stage custom task remains in its original stage');
  assert.equal(v8Local.addedPresent,true);
  assert.equal(v8Local.unrelatedPreserved,true);
  assert.equal(writes,writesBeforeV8Migration,'loading a v8 Drive copy migrates locally without uploading automatically');
  const v8second=await device();
  await v8second.page.goto(url+'/#twf-development-master-plan');
  await v8second.ready();
  await v8second.page.locator('#detail-title').waitFor();
  await v8second.page.waitForFunction(()=>window.__ablyListeners?.length>0);
  await v8first.page.click('#back');
  await v8first.page.locator('[data-plan="ai"]').waitFor();
  await v8first.page.locator('[data-plan="ai"]').click();
  await v8first.page.locator('#detail-title').waitFor();
  await saveTask(v8first,1);
  assert.equal(cloud.version,9,'the next explicit save upgrades a v8 Drive copy to schema v9');
  const savedV8TWF=cloud.plans.find(p=>p.id==='twf-development-master-plan');
  const savedV8Tasks=savedV8TWF.phases.flatMap(p=>p.tasks);
  assert.ok(v8Fixture.expected.every(item=>savedV8Tasks.find(t=>t.id===item.id)?.done===item.done),'v9 Drive save preserves all prior v8 completion states');
  assert.ok(savedV8Tasks.some(t=>t.id===v8Fixture.customId&&t.done===true),'v9 Drive save preserves user-added v8 work');
  assert.ok(savedV8TWF.phases[15].tasks.some(t=>t.id===v8Fixture.lateCustomId&&t.done===true),'v9 Drive save preserves later-stage placement');
  assert.ok(v8Fixture.addedIds.every(id=>savedV8Tasks.some(t=>t.id===id)),'v9 Drive save includes all new database milestones');
  await v8second.page.waitForFunction(({expected,customId,addedIds})=>{
   const payload=window.PlansModel.load(window.PlansAccount.store,window.PLAN_SEEDS).plans;
   const twf=payload.find(p=>p.id==='twf-development-master-plan');
   const tasks=twf.phases.flatMap(p=>p.tasks);
   const ai=payload.find(p=>p.id==='ai');
   return expected.every(item=>tasks.find(t=>t.id===item.id)?.done===item.done)
    &&tasks.some(t=>t.id===customId&&t.done===true)
    &&twf.phases[15].tasks.some(t=>t.id==='v8-cloud-late-stage-task'&&t.done===true)
    &&addedIds.every(id=>tasks.some(t=>t.id===id))
    &&ai.phases[0].tasks[0].done===true
    &&ai.phases[0].tasks[1].done===true;
  },{expected:v8Fixture.expected,customId:v8Fixture.customId,addedIds:v8Fixture.addedIds},{timeout:5000});
  await v8first.page.close();
  await v8second.page.close();

  await v6first.page.close();
  await v6second.page.close();
  await legacy.page.close();
  await guarded.page.close();
  console.log('Cross-device progress checks passed: first load, foreground auto-refresh, draft safety and divergent copies.');
  console.log('Drive conditional-write safety passed: missing ETag fails closed.');
  console.log('Drive browser checks passed at 320, 390, 1024 and 1440px.');
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
