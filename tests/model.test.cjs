'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../model.js'),L=require('../locale.js');
global.window={};require('../data.js');require('../i18n.js');require('../nextjs-plan.js');require('../codex-engineering-plan.js');require('../plans-development-roadmap.js');
const seeds=window.PLAN_SEEDS,initial=M.seedPlans(seeds);
function storage(value=null){return {value,fail:false,getItem(k){return k===M.KEY?this.value:null},setItem(k,v){if(this.fail)throw Error('quota');this.value=v;}};}
test('bundled seeds include four bilingual roadmaps and the gated Plans development roadmap',()=>{
 assert.equal(initial.length,4);
 assert.equal(initial.find(p=>p.id==='ai').phases.flatMap(p=>p.tasks).length,12);
 const roadmap=initial.find(p=>p.id==='nextjs-twf');
 assert.ok(roadmap);assert.equal(roadmap.phases.length,14);
 assert.equal(roadmap.phases.reduce((n,p)=>n+p.tasks.length,0),70);
 assert.ok(roadmap.phases.flatMap(p=>p.tasks).every(t=>M.safeURL(t.resourceUrl)));
 const engineering=initial.find(p=>p.id==='ai-engineering-workflow');
 assert.ok(engineering);assert.equal(engineering.phases.length,10);
 assert.equal(engineering.phases.reduce((n,p)=>n+p.tasks.length,0),40);
 assert.ok(engineering.phases.flatMap(p=>p.tasks).every(t=>M.safeURL(t.resourceUrl)));
 const development=initial.find(p=>p.id==='plans-development-roadmap');
 assert.ok(development);assert.equal(development.phases.length,6);
 assert.equal(development.phases.reduce((n,p)=>n+p.tasks.length,0),24);
 assert.ok(development.phases.flatMap(p=>p.tasks).every(t=>M.safeURL(t.resourceUrl)));
});
test('roundtrip preserves completion and documentation links',()=>{
 const s=storage(),snap=M.load(s,seeds),roadmap=snap.plans.find(p=>p.id==='nextjs-twf');
 roadmap.phases[0].tasks[0].done=true;
 assert.equal(M.persist(s,snap.plans,snap).state,'ready');
 const reloaded=M.load(s,seeds),task=reloaded.plans.find(p=>p.id==='nextjs-twf').phases[0].tasks[0];
 assert.equal(task.done,true);assert.match(task.resourceUrl,/^https:\/\//);
 assert.equal(JSON.parse(s.value).version,5);
});
test('quota error is not success; retry works',()=>{const s=storage(),snap=M.load(s,seeds);s.fail=true;const failed=M.persist(s,snap.plans,snap);assert.equal(failed.state,'unavailable');s.fail=false;assert.equal(M.persist(s,snap.plans,failed).state,'ready');});
test('stale writer is refused',()=>{const s=storage(),a=M.load(s,seeds),b=M.load(s,seeds);a.plans[0].phases[0].tasks[0].done=true;M.persist(s,a.plans,a);assert.equal(M.persist(s,b.plans,b).state,'conflict');assert.equal(M.load(s,seeds).plans[0].phases[0].tasks[0].done,true);});
test('malformed data remains untouched',()=>{const s=storage('{oops'),snap=M.load(s,seeds);assert.equal(snap.state,'invalid');assert.equal(M.persist(s,snap.plans,snap).state,'invalid');assert.equal(s.value,'{oops');});
test('unavailable initial read cannot overwrite existing data',()=>{const s=storage(JSON.stringify({version:3,plans:initial}));const snap=M.load(null,seeds);assert.equal(M.persist(s,snap.plans,snap).state,'conflict');});
test('safe URLs and validation',()=>{
 assert.equal(M.safeURL('javascript:alert(1)'),'');assert.equal(M.safeURL('https://example.com'),'https://example.com/');
 assert.throws(()=>M.validate([...initial,...initial]));
 assert.throws(()=>M.validate([{...initial[1],phases:[{...initial[1].phases[0],tasks:[{id:'bad',title:'x',resourceUrl:'javascript:alert(1)'}]}]}]));
});
test('copy resets progress with unique ids and retains resource links',()=>{
 let i=0;const p=M.copyPlan(initial[1],()=> 'new-'+(++i));
 assert.equal(p.phases[0].tasks[0].done,false);assert.ok(p.phases[0].tasks[0].resourceUrl);
 assert.equal(M.validate([...initial,p]).length,5);
});
test('localization covers the new TWF roadmap',()=>{
 const l=L.translator('ar',window.PLAN_UI_AR,window.PLAN_SEED_AR,initial);
 const roadmap=initial.find(p=>p.id==='nextjs-twf');
 assert.equal(l.plan(roadmap,'title'),'إتقان Next.js من خلال TWF');
 assert.notEqual(l.phase(roadmap,roadmap.phases[0],'title'),roadmap.phases[0].title);
 assert.notEqual(l.task(roadmap,roadmap.phases[0],roadmap.phases[0].tasks[0],'title'),roadmap.phases[0].tasks[0].title);
 assert.equal(l.plan({...roadmap,id:'custom'},'title'),roadmap.title);
 assert.equal(L.lookup({},'constructor'),'constructor');
});
test('localization covers the AI Engineering & Codex roadmap',()=>{
 const l=L.translator('ar',window.PLAN_UI_AR,window.PLAN_SEED_AR,initial);
 const roadmap=initial.find(p=>p.id==='ai-engineering-workflow');
 assert.equal(l.plan(roadmap,'title'),'إتقان هندسة البرمجيات بالذكاء الاصطناعي وCodex');
 assert.notEqual(l.phase(roadmap,roadmap.phases[0],'title'),roadmap.phases[0].title);
 assert.notEqual(l.task(roadmap,roadmap.phases[0],roadmap.phases[0].tasks[0],'title'),roadmap.phases[0].tasks[0].title);
 assert.notEqual(l.phase(roadmap,roadmap.phases[0],'practice'),roadmap.phases[0].practice);
});
test('localization covers the Plans development roadmap',()=>{
 const l=L.translator('ar',window.PLAN_UI_AR,window.PLAN_SEED_AR,initial);
 const roadmap=initial.find(p=>p.id==='plans-development-roadmap');
 assert.equal(l.plan(roadmap,'title'),'خارطة تطوير Plans');
 assert.notEqual(l.phase(roadmap,roadmap.phases[0],'title'),roadmap.phases[0].title);
 assert.notEqual(l.phase(roadmap,roadmap.phases[0],'practice'),roadmap.phases[0].practice);
 assert.notEqual(l.task(roadmap,roadmap.phases[0],roadmap.phases[0].tasks[0],'title'),roadmap.phases[0].tasks[0].title);
 assert.notEqual(l.task(roadmap,roadmap.phases[0],roadmap.phases[0].tasks[0],'description'),roadmap.phases[0].tasks[0].description);
});
test('v1 migration removes only untouched old sample plans and adds current roadmaps',()=>{
 const old=M.seedPlans(require('./legacy-seeds.json'));
 const clean=M.migrate({version:1,plans:old},seeds);
 assert.equal(clean.length,4);
 assert.ok(clean.some(p=>p.id==='ai'));
 assert.ok(clean.some(p=>p.id==='nextjs-twf'));
 assert.ok(clean.some(p=>p.id==='ai-engineering-workflow'));
 assert.ok(clean.some(p=>p.id==='plans-development-roadmap'));
 old[0].phases[0].tasks[0].done=true;old[1].title='Edited work plan';old[2].phases[0].tasks[0].done=true;
 const migrated=M.migrate({version:1,plans:old},seeds);assert.equal(migrated.length,6);
 assert.equal(migrated[0].phases[0].tasks[0].done,true);assert.equal(migrated[1].title,'Edited work plan');assert.equal(migrated[2].phases[0].tasks[0].done,true);
});
test('existing v2 users receive all newer roadmaps once without losing saved progress',()=>{
 const old=M.seedPlans([window.PLAN_SEEDS[0]]);old[0].phases[0].tasks[0].done=true;
 const s=storage(JSON.stringify({version:2,plans:old}));const migrated=M.load(s,seeds);
 assert.equal(migrated.plans.length,4);assert.equal(migrated.plans[0].phases[0].tasks[0].done,true);
 assert.ok(migrated.plans.some(p=>p.id==='nextjs-twf'));
 assert.ok(migrated.plans.some(p=>p.id==='ai-engineering-workflow'));
 assert.ok(migrated.plans.some(p=>p.id==='plans-development-roadmap'));
 assert.equal(M.persist(s,migrated.plans,migrated).state,'ready');
 const saved=M.load(s,seeds);assert.equal(saved.plans.length,4);
 const withoutRoadmap=saved.plans.filter(p=>p.id!=='nextjs-twf');
 assert.equal(M.persist(s,withoutRoadmap,saved).state,'ready');
 assert.equal(M.load(s,seeds).plans.length,3);
});
test('existing v3 users receive the Codex and Plans development roadmaps once',()=>{
 const old=M.seedPlans(seeds.filter(p=>p.id!=='ai-engineering-workflow'&&p.id!=='plans-development-roadmap'));
 old[0].phases[0].tasks[0].done=true;
 const s=storage(JSON.stringify({version:3,plans:old}));
 const migrated=M.load(s,seeds);
 assert.equal(migrated.plans.length,4);
 assert.equal(migrated.plans[0].phases[0].tasks[0].done,true);
 assert.ok(migrated.plans.some(p=>p.id==='nextjs-twf'));
 assert.ok(migrated.plans.some(p=>p.id==='ai-engineering-workflow'));
 assert.ok(migrated.plans.some(p=>p.id==='plans-development-roadmap'));
 assert.equal(M.persist(s,migrated.plans,migrated).state,'ready');
 assert.equal(JSON.parse(s.value).version,5);
 const saved=M.load(s,seeds);assert.equal(saved.plans.length,4);
 const withoutCodex=saved.plans.filter(p=>p.id!=='ai-engineering-workflow');
 assert.equal(M.persist(s,withoutCodex,saved).state,'ready');
 assert.equal(M.load(s,seeds).plans.length,3);
});
test('existing v4 users receive the Plans development roadmap once and can later delete it',()=>{
 const old=M.seedPlans(seeds.filter(p=>p.id!=='plans-development-roadmap'));
 old[0].phases[0].tasks[0].done=true;
 const s=storage(JSON.stringify({version:4,plans:old}));
 const migrated=M.load(s,seeds);
 assert.equal(migrated.plans.length,4);
 assert.equal(migrated.plans[0].phases[0].tasks[0].done,true);
 assert.ok(migrated.plans.some(p=>p.id==='plans-development-roadmap'));
 assert.equal(M.persist(s,migrated.plans,migrated).state,'ready');
 assert.equal(JSON.parse(s.value).version,5);
 const saved=M.load(s,seeds);assert.equal(saved.plans.length,4);
 const withoutDevelopment=saved.plans.filter(p=>p.id!=='plans-development-roadmap');
 assert.equal(M.persist(s,withoutDevelopment,saved).state,'ready');
 assert.equal(M.load(s,seeds).plans.length,3);
});
