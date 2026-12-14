'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../model.js'),L=require('../locale.js');
global.window={};require('../data.js');require('../i18n.js');require('../nextjs-plan.js');require('../codex-engineering-plan.js');require('../plans-development-roadmap.js');require('../twf-development-master-plan.js');
const seeds=window.PLAN_SEEDS,initial=M.seedPlans(seeds);
function storage(value=null){return {value,fail:false,getItem(k){return k===M.KEY?this.value:null},setItem(k,v){if(this.fail)throw Error('quota');this.value=v;}};}
test('bundled seeds include five bilingual roadmaps including the TWF master plan',()=>{
 assert.equal(initial.length,5);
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
 const twf=initial.find(p=>p.id==='twf-development-master-plan');
 assert.ok(twf);assert.equal(twf.phases.length,18);
 assert.equal(twf.phases.reduce((n,p)=>n+p.tasks.length,0),107);
 const legacyIds=window.PLAN_SEEDS.find(p=>p.id==='twf-development-master-plan').phases.flatMap(p=>p.tasks.flatMap(t=>t.legacyIds||[]));
 assert.equal(legacyIds.length,40);assert.equal(new Set(legacyIds).size,40);
 assert.ok(twf.phases.flatMap(p=>p.tasks).every(t=>/^twf-/.test(t.id)));
});
test('roundtrip preserves completion and documentation links',()=>{
 const s=storage(),snap=M.load(s,seeds),roadmap=snap.plans.find(p=>p.id==='nextjs-twf');
 roadmap.phases[0].tasks[0].done=true;
 assert.equal(M.persist(s,snap.plans,snap).state,'ready');
 const reloaded=M.load(s,seeds),task=reloaded.plans.find(p=>p.id==='nextjs-twf').phases[0].tasks[0];
 assert.equal(task.done,true);assert.match(task.resourceUrl,/^https:\/\//);
 assert.equal(JSON.parse(s.value).version,9);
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
 assert.equal(M.validate([...initial,p]).length,6);
});
test('localization covers the Next.js roadmap',()=>{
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
test('localization covers the TWF Product Development Master Plan',()=>{
 const l=L.translator('ar',window.PLAN_UI_AR,window.PLAN_SEED_AR,initial);
 const roadmap=initial.find(p=>p.id==='twf-development-master-plan');
 assert.equal(l.plan(roadmap,'title'),'الخطة الرئيسية لتطوير منتج TWF');
 assert.notEqual(l.plan(roadmap,'description'),roadmap.description);
 assert.notEqual(l.plan(roadmap,'duration'),roadmap.duration);
 assert.notEqual(l.plan(roadmap,'intro'),roadmap.intro);
 for(const phase of roadmap.phases){
  assert.notEqual(l.phase(roadmap,phase,'title'),phase.title);
  assert.notEqual(l.phase(roadmap,phase,'time'),phase.time);
  assert.notEqual(l.phase(roadmap,phase,'practice'),phase.practice);
  for(const item of phase.tasks){
   assert.notEqual(l.task(roadmap,phase,item,'title'),item.title);
   assert.notEqual(l.task(roadmap,phase,item,'description'),item.description);
  }
 }
});
test('v1 migration removes only untouched old sample plans and adds current roadmaps',()=>{
 const old=M.seedPlans(require('./legacy-seeds.json'));
 const clean=M.migrate({version:1,plans:old},seeds);
 assert.equal(clean.length,5);
 assert.ok(clean.some(p=>p.id==='ai'));
 assert.ok(clean.some(p=>p.id==='nextjs-twf'));
 assert.ok(clean.some(p=>p.id==='ai-engineering-workflow'));
 assert.ok(clean.some(p=>p.id==='plans-development-roadmap'));
 assert.ok(clean.some(p=>p.id==='twf-development-master-plan'));
 old[0].phases[0].tasks[0].done=true;old[1].title='Edited work plan';old[2].phases[0].tasks[0].done=true;
 const migrated=M.migrate({version:1,plans:old},seeds);assert.equal(migrated.length,7);
 assert.equal(migrated[0].phases[0].tasks[0].done,true);assert.equal(migrated[1].title,'Edited work plan');assert.equal(migrated[2].phases[0].tasks[0].done,true);
});
test('existing v2 users receive all newer roadmaps once without losing saved progress',()=>{
 const old=M.seedPlans([window.PLAN_SEEDS[0]]);old[0].phases[0].tasks[0].done=true;
 const s=storage(JSON.stringify({version:2,plans:old}));const migrated=M.load(s,seeds);
 assert.equal(migrated.plans.length,5);assert.equal(migrated.plans[0].phases[0].tasks[0].done,true);
 assert.ok(migrated.plans.some(p=>p.id==='nextjs-twf'));
 assert.ok(migrated.plans.some(p=>p.id==='ai-engineering-workflow'));
 assert.ok(migrated.plans.some(p=>p.id==='plans-development-roadmap'));
 assert.ok(migrated.plans.some(p=>p.id==='twf-development-master-plan'));
 assert.equal(M.persist(s,migrated.plans,migrated).state,'ready');
 const saved=M.load(s,seeds);assert.equal(saved.plans.length,5);
 const withoutRoadmap=saved.plans.filter(p=>p.id!=='nextjs-twf');
 assert.equal(M.persist(s,withoutRoadmap,saved).state,'ready');
 assert.equal(M.load(s,seeds).plans.length,4);
});
test('existing v3 users receive the Codex and Plans development roadmaps once',()=>{
 const old=M.seedPlans(seeds.filter(p=>p.id!=='ai-engineering-workflow'&&p.id!=='plans-development-roadmap'&&p.id!=='twf-development-master-plan'));
 old[0].phases[0].tasks[0].done=true;
 const s=storage(JSON.stringify({version:3,plans:old}));
 const migrated=M.load(s,seeds);
 assert.equal(migrated.plans.length,5);
 assert.equal(migrated.plans[0].phases[0].tasks[0].done,true);
 assert.ok(migrated.plans.some(p=>p.id==='nextjs-twf'));
 assert.ok(migrated.plans.some(p=>p.id==='ai-engineering-workflow'));
 assert.ok(migrated.plans.some(p=>p.id==='plans-development-roadmap'));
 assert.ok(migrated.plans.some(p=>p.id==='twf-development-master-plan'));
 assert.equal(M.persist(s,migrated.plans,migrated).state,'ready');
 assert.equal(JSON.parse(s.value).version,9);
 const saved=M.load(s,seeds);assert.equal(saved.plans.length,5);
 const withoutCodex=saved.plans.filter(p=>p.id!=='ai-engineering-workflow');
 assert.equal(M.persist(s,withoutCodex,saved).state,'ready');
 assert.equal(M.load(s,seeds).plans.length,4);
});
test('v6 migration upgrades the existing TWF plan in place and preserves progress, custom tasks and other plans',()=>{
 const seed=window.PLAN_SEEDS.find(p=>p.id==='twf-development-master-plan');
 const other=M.seedPlans(seeds.filter(p=>p.id!=='twf-development-master-plan'));
 other[0].title='User-edited unrelated plan';
 other[0].phases[0].tasks[0].done=true;
 const legacyTasks=[],expected=[];let index=0;
 for(const phase of seed.phases)for(const item of phase.tasks)for(const oldId of item.legacyIds||[]){
  const done=index%2===0;
  const resourceUrl='https://example.com/legacy-'+index;
  legacyTasks.push({id:oldId,title:'Legacy task '+index,description:'Legacy description '+index,resourceUrl,done});
  expected.push({id:item.id,done,resourceUrl});index++;
 }
 assert.equal(index,40);
 const custom={id:'user-added-twf-task',title:'My carried-forward task',description:'Keep my own note.',resourceUrl:'https://example.com/custom',done:true};
 const original=M.seedPlans([seed])[0];
 const oldTWF={...original,description:'Old description',duration:'10 phases',phases:[{id:'twf-development-master-plan-phase-0',title:'My previous custom phase',time:'Legacy',practice:'Keep user work',tasks:[...legacyTasks,custom]}]};
 const migrated=M.migrate({version:6,plans:[...other,oldTWF]},seeds);
 const twf=migrated.find(p=>p.id==='twf-development-master-plan');
 assert.ok(twf);assert.equal(twf.phases.length,18);
 const newTasks=twf.phases.flatMap(p=>p.tasks);
 for(const item of expected){const migratedTask=newTasks.find(t=>t.id===item.id);assert.equal(migratedTask?.done,item.done,'preserves progress for '+item.id);assert.equal(migratedTask?.resourceUrl,item.resourceUrl,'preserves resource link for '+item.id);}
 assert.ok(twf.phases[6].tasks.some(t=>t.id===custom.id&&t.done===true&&t.title===custom.title&&t.description===custom.description),'preserves user-added task content in its related stage');
 assert.equal(twf.title,oldTWF.title);assert.equal(twf.category,oldTWF.category);assert.equal(twf.link,oldTWF.link);
 assert.equal(twf.description,seed.description);
 assert.deepEqual(migrated.filter(p=>p.id!=='twf-development-master-plan'),other,'all unrelated plans remain unchanged');
 assert.deepEqual(M.migrate({version:9,plans:migrated},seeds),migrated,'v9 migration is idempotent');
});

test('v7 migration preserves every stable TWF task ID, completion state, custom work and unrelated plans',()=>{
 const seed=window.PLAN_SEEDS.find(p=>p.id==='twf-development-master-plan');
 const addedIds=new Set([
  'twf-audit-database-foundation','twf-compare-database-providers','twf-define-database-domain-model',
  'twf-verify-auth-persistence-boundary','twf-persist-platform-provisioning-atomically',
  'twf-enforce-workspace-data-boundaries','twf-enforce-membership-data-integrity',
  'twf-design-task-storage-and-query-indexes','twf-migrate-project-task-relations',
  'twf-persist-collaboration-events-consistently','twf-implement-transactional-notification-outbox',
  'twf-optimize-workspace-scoped-reporting-queries',
  'twf-implement-task-subtasks-checklists','twf-implement-task-dependencies',
  'twf-implement-recurring-task-rules','twf-implement-task-templates',
  'twf-implement-safe-bulk-task-actions','twf-complete-task-scheduling-dates-times',
  'twf-implement-project-templates','twf-implement-project-milestones-and-status-updates',
  'twf-implement-calendar-and-timeline-views','twf-implement-saved-views',
  'twf-implement-task-attachments-and-linked-documents','twf-implement-follow-up-activities',
  'twf-implement-watchers-and-mentions','twf-implement-notification-preferences-and-reminders',
  'twf-implement-workload-and-capacity-planning','twf-implement-authorized-global-search',
  'twf-implement-internal-request-intake-and-triage','twf-implement-approval-workflows',
  'twf-implement-bounded-workflow-automations','twf-implement-workspace-audit-trail'
 ]);
 const other=M.seedPlans(seeds.filter(p=>p.id!=='twf-development-master-plan'));
 other[0].title='User-edited unrelated plan';
 other[0].phases[0].tasks[0].done=true;
 const oldTWF=M.seedPlans([seed])[0];
 oldTWF.phases.forEach(phase=>phase.tasks=phase.tasks.filter(item=>!addedIds.has(item.id)));
 const expected=[];let index=0;
 for(const phase of oldTWF.phases)for(const item of phase.tasks){
  item.done=index%2===0;expected.push({id:item.id,done:item.done});index++;
 }
 const custom={id:'v7-user-added-task',title:'My v7 custom task',description:'Keep this task and its progress.',resourceUrl:'https://example.com/v7-custom',done:true};
 const lateCustom={id:'v7-late-stage-custom-task',title:'My late-stage task',description:'Keep this task in its original stage.',resourceUrl:'https://example.com/v7-late-stage',done:true};
 oldTWF.phases[0].tasks.push(custom);
 oldTWF.phases[15].tasks.push(lateCustom);
 const migrated=M.migrate({version:7,plans:[...other,oldTWF]},seeds);
 const twf=migrated.find(p=>p.id==='twf-development-master-plan');
 assert.ok(twf);assert.equal(twf.phases.length,18);
 const tasks=twf.phases.flatMap(p=>p.tasks);
 for(const item of expected)assert.equal(tasks.find(t=>t.id===item.id)?.done,item.done,'preserves stable task progress for '+item.id);
 assert.ok(expected.every(item=>tasks.some(t=>t.id===item.id)),'preserves every pre-existing stable task ID');
 assert.ok([...addedIds].every(id=>tasks.some(t=>t.id===id)),'adds every new database milestone task');
 assert.ok([...addedIds].every(id=>tasks.find(t=>t.id===id)?.done===false),'new milestone tasks start incomplete');
 assert.ok(tasks.some(t=>t.id===custom.id&&t.done===true&&t.title===custom.title&&t.description===custom.description),'preserves user-added task content and progress');
 assert.ok(twf.phases[15].tasks.some(t=>t.id===lateCustom.id&&t.done===true),'preserves user-added tasks in their original later stage');
 assert.deepEqual(migrated.filter(p=>p.id!=='twf-development-master-plan'),other,'all unrelated plans remain unchanged');
 assert.deepEqual(M.migrate({version:9,plans:migrated},seeds),migrated,'v9 migration is idempotent');
});

test('v8 migration adds 20 TWF tasks and preserves all 87 existing tasks and progress',()=>{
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
 const other=M.seedPlans(seeds.filter(p=>p.id!=='twf-development-master-plan'));
 other[0].title='User-edited unrelated plan';
 other[0].phases[0].tasks[0].done=true;
 const oldTWF=M.seedPlans([seed])[0];
 assert.equal(oldTWF.phases.reduce((n,p)=>n+p.tasks.length,0)-addedIds.size,87,'the saved v8 plan contains 87 tasks before migration');
 oldTWF.phases.forEach(phase=>phase.tasks=phase.tasks.filter(item=>!addedIds.has(item.id)));
 const expected=[];let index=0;
 for(const phase of oldTWF.phases)for(const item of phase.tasks){
  item.done=index%2===0;expected.push({id:item.id,done:item.done});index++;
 }
 const custom={id:'v8-user-added-task',title:'My v8 custom task',description:'Keep this task and its progress.',resourceUrl:'https://example.com/v8-custom',done:true};
 const lateCustom={id:'v8-late-stage-custom-task',title:'My late-stage task',description:'Keep this task in its original stage.',resourceUrl:'https://example.com/v8-late-stage',done:true};
 oldTWF.phases[0].tasks.push(custom);
 oldTWF.phases[15].tasks.push(lateCustom);
 const migrated=M.migrate({version:8,plans:[...other,oldTWF]},seeds);
 const twf=migrated.find(p=>p.id==='twf-development-master-plan');
 assert.ok(twf);assert.equal(twf.phases.length,18);
 const tasks=twf.phases.flatMap(p=>p.tasks);
 assert.equal(tasks.length,109,'107 roadmap tasks plus two user-created tasks are available after migration');
 for(const item of expected)assert.equal(tasks.find(t=>t.id===item.id)?.done,item.done,'preserves stable task progress for '+item.id);
 assert.ok(expected.every(item=>tasks.some(t=>t.id===item.id)),'preserves every pre-existing stable task ID');
 assert.ok([...addedIds].every(id=>tasks.some(t=>t.id===id)),'adds every new database milestone task');
 assert.ok([...addedIds].every(id=>tasks.find(t=>t.id===id)?.done===false),'new milestone tasks start incomplete');
 assert.ok(tasks.some(t=>t.id===custom.id&&t.done===true&&t.title===custom.title&&t.description===custom.description),'preserves user-added task content and progress');
 assert.ok(twf.phases[15].tasks.some(t=>t.id===lateCustom.id&&t.done===true),'preserves user-added tasks in their original later stage');
 assert.deepEqual(migrated.filter(p=>p.id!=='twf-development-master-plan'),other,'all unrelated plans remain unchanged');
 assert.deepEqual(M.migrate({version:9,plans:migrated},seeds),migrated,'v9 migration is idempotent');
});

test('v6 migration does not re-add a TWF plan the user previously deleted',()=>{
 const other=M.seedPlans(seeds.filter(p=>p.id!=='twf-development-master-plan'));
 const migrated=M.migrate({version:6,plans:other},seeds);
 assert.equal(migrated.some(p=>p.id==='twf-development-master-plan'),false);
});
test('existing v5 users receive the TWF roadmap once and can later delete it',()=>{
 const old=M.seedPlans(seeds.filter(p=>p.id!=='twf-development-master-plan'));
 old[0].phases[0].tasks[0].done=true;
 const s=storage(JSON.stringify({version:5,plans:old}));
 const migrated=M.load(s,seeds);
 assert.equal(migrated.plans.length,5);
 assert.equal(migrated.plans[0].phases[0].tasks[0].done,true);
 assert.ok(migrated.plans.some(p=>p.id==='twf-development-master-plan'));
 assert.equal(M.persist(s,migrated.plans,migrated).state,'ready');
 assert.equal(JSON.parse(s.value).version,9);
 const saved=M.load(s,seeds);assert.equal(saved.plans.length,5);
 const withoutTWF=saved.plans.filter(p=>p.id!=='twf-development-master-plan');
 assert.equal(M.persist(s,withoutTWF,saved).state,'ready');
 assert.equal(M.load(s,seeds).plans.length,4);
});
test('existing v4 users receive the Plans development roadmap once and can later delete it',()=>{
 const old=M.seedPlans(seeds.filter(p=>p.id!=='plans-development-roadmap'&&p.id!=='twf-development-master-plan'));
 old[0].phases[0].tasks[0].done=true;
 const s=storage(JSON.stringify({version:4,plans:old}));
 const migrated=M.load(s,seeds);
 assert.equal(migrated.plans.length,5);
 assert.equal(migrated.plans[0].phases[0].tasks[0].done,true);
 assert.ok(migrated.plans.some(p=>p.id==='plans-development-roadmap'));
 assert.equal(M.persist(s,migrated.plans,migrated).state,'ready');
 assert.equal(JSON.parse(s.value).version,9);
 const saved=M.load(s,seeds);assert.equal(saved.plans.length,5);
 const withoutDevelopment=saved.plans.filter(p=>p.id!=='plans-development-roadmap');
 assert.equal(M.persist(s,withoutDevelopment,saved).state,'ready');
 assert.equal(M.load(s,seeds).plans.length,4);
});
