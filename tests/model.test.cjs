'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../model.js'),L=require('../locale.js');
global.window={};require('../data.js');require('../i18n.js');
const seeds=window.PLAN_SEEDS,initial=M.seedPlans(seeds);
function storage(value=null){return {value,fail:false,getItem(k){return k===M.KEY?this.value:null},setItem(k,v){if(this.fail)throw Error('quota');this.value=v;}};}
test('only one seed and 12 courses',()=>{assert.equal(initial.length,1);assert.equal(initial[0].phases.flatMap(p=>p.tasks).length,12);});
test('roundtrip preserves completed course',()=>{const s=storage(),snap=M.load(s,seeds);snap.plans[0].phases[0].tasks[0].done=true;assert.equal(M.persist(s,snap.plans,snap).state,'ready');assert.equal(M.load(s,seeds).plans[0].phases[0].tasks[0].done,true);});
test('quota error is not success; retry works',()=>{const s=storage(),snap=M.load(s,seeds);s.fail=true;const failed=M.persist(s,snap.plans,snap);assert.equal(failed.state,'unavailable');s.fail=false;assert.equal(M.persist(s,snap.plans,failed).state,'ready');});
test('stale writer is refused',()=>{const s=storage(),a=M.load(s,seeds),b=M.load(s,seeds);a.plans[0].phases[0].tasks[0].done=true;M.persist(s,a.plans,a);assert.equal(M.persist(s,b.plans,b).state,'conflict');assert.equal(M.load(s,seeds).plans[0].phases[0].tasks[0].done,true);});
test('malformed data remains untouched',()=>{const s=storage('{oops'),snap=M.load(s,seeds);assert.equal(snap.state,'invalid');assert.equal(M.persist(s,snap.plans,snap).state,'invalid');assert.equal(s.value,'{oops');});
test('unavailable initial read cannot overwrite existing data',()=>{const s=storage(JSON.stringify({version:2,plans:initial}));const snap=M.load(null,seeds);assert.equal(M.persist(s,snap.plans,snap).state,'conflict');});
test('safe urls and validation',()=>{assert.equal(M.safeURL('javascript:alert(1)'),'');assert.equal(M.safeURL('https://example.com'),'https://example.com/');assert.throws(()=>M.validate([...initial,...initial]));});
test('copy resets progress with unique ids',()=>{let i=0;const p=M.copyPlan(initial[0],()=> 'new-'+(++i));assert.equal(p.phases[0].tasks[0].done,false);assert.equal(M.validate([...initial,p]).length,2);});
test('localization only translates original seed values and own properties',()=>{const l=L.translator('ar',window.PLAN_UI_AR,window.PLAN_SEED_AR,initial);assert.notEqual(l.plan(initial[0],'title'),initial[0].title);assert.equal(l.plan({...initial[0],id:'custom'},'title'),initial[0].title);assert.equal(L.lookup({},'constructor'),'constructor');});

test('v1 migration removes only untouched old sample plans',()=>{const old=M.seedPlans(require('./legacy-seeds.json'));assert.equal(M.migrate({version:1,plans:old}).length,1);old[0].phases[0].tasks[0].done=true;old[1].title='Edited work plan';old[2].phases[0].tasks[0].done=true;const migrated=M.migrate({version:1,plans:old});assert.equal(migrated.length,3);assert.equal(migrated[0].phases[0].tasks[0].done,true);assert.equal(migrated[1].title,'Edited work plan');assert.equal(migrated[2].phases[0].tasks[0].done,true);});
