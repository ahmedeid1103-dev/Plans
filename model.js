'use strict';
(function(root){
const safeURL = value => {if(!value)return '';try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)?u.href:'';}catch{return '';}};

function validate(data){
  if(!Array.isArray(data)||data.length>500)throw Error('Invalid plans list.');
  const ids=new Set();const str=(v,max,required=false)=>{if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('Invalid text field.');return v.trim();};
  const id=v=>{const k=str(v,160,true);if(!/^[a-zA-Z0-9_-]+$/.test(k)||ids.has(k))throw Error('Invalid or duplicate identifier.');ids.add(k);return k;};
  return data.map(p=>{if(!p||!Array.isArray(p.phases)||p.phases.length<1||p.phases.length>100)throw Error('Invalid phases.');const link=str(p.link??'',1000);if(link&&!safeURL(link))throw Error('Only HTTP or HTTPS resource links are supported.');return {id:id(p.id),title:str(p.title,120,true),category:str(p.category,40,true),description:str(p.description,280,true),intro:str(p.intro??'',1500),duration:str(p.duration??'',60),link:safeURL(link),unit:p.unit==='courses'?'courses':'tasks',phases:p.phases.map(ph=>{if(!ph||!Array.isArray(ph.tasks)||!ph.tasks.length||ph.tasks.length>200)throw Error('Invalid tasks.');return {id:id(ph.id),title:str(ph.title,120,true),time:str(ph.time??'',100),practice:str(ph.practice??'',1000),tasks:ph.tasks.map(t=>{const resourceUrl=str(t.resourceUrl??'',1000);if(resourceUrl&&!safeURL(resourceUrl))throw Error('Only HTTP or HTTPS resource links are supported.');return {id:id(t.id),title:str(t.title,240,true),description:str(t.description??'',500),resourceUrl:safeURL(resourceUrl),done:t.done===true};})};})};});
}

const KEY='plans-app-v1';
const LEGACY=[{id:'work',category:'Work',title:'Project Launch Plan',description:'A practical checklist to take a software project from idea to release.',duration:'3 phases',unit:'tasks',icon:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',intro:'An example work plan. Define the scope, build a reliable first version, and launch when it is ready.',phases:[{title:'Define',time:'Phase 1',tasks:[['Set project goals','Define the problem and success criteria.'],['Prioritize requirements','Choose the minimum viable scope.']]},{title:'Build',time:'Phase 2',tasks:[['Create a prototype','Validate the main experience.'],['Implement and test','Review code and verify key workflows.']]},{title:'Launch',time:'Phase 3',tasks:[['Prepare deployment','Check environment and release readiness.'],['Review feedback','Record improvements for the next iteration.']]}]},
{id:'personal',category:'Personal',title:'Personal Growth Plan',description:'Build better habits and make consistent progress toward personal goals.',duration:'4 weeks',unit:'tasks',icon:'<path d="M12 21v-9M12 17c-6 0-8-4-8-9 5 0 8 3 8 7M12 12c0-5 3-8 8-9 0 6-3 9-8 9"/>',intro:'An example personal plan focused on simple habits and realistic progress.',phases:[{title:'Set a direction',time:'Week 1',tasks:[['Choose one goal','Make it specific and achievable.'],['Create a daily routine','Reserve a small amount of time every day.']]},{title:'Build consistency',time:'Weeks 2–3',tasks:[['Track daily habits','Record your progress regularly.'],['Review each week','Adjust the routine when necessary.']]},{title:'Reflect',time:'Week 4',tasks:[['Evaluate your progress','Identify what worked and what did not.'],['Plan the next month','Choose your next achievable milestone.']]}]}];
function seedPlans(seeds){
 return validate(seeds.map(p=>({...p,phases:p.phases.map((ph,i)=>({...ph,id:ph.id||p.id+'-phase-'+i,tasks:ph.tasks.map((t,j)=>{const source=Array.isArray(t)?{title:t[0],description:t[1]}:t;return {id:source.id||p.id+'-task-'+i+'-'+j,title:source.title,description:source.description??'',resourceUrl:source.resourceUrl??'',done:false};})}))})));
}
function upgradeTWFPlan(existing,seed){
 const fresh=seedPlans([seed])[0];
 const rawTasks=seed.phases.flatMap(phase=>phase.tasks);
 const legacyIds=new Set(rawTasks.flatMap(task=>Array.isArray(task.legacyIds)?task.legacyIds:[]));
 const oldTasks=existing.phases.flatMap(phase=>phase.tasks);
 const newTaskIds=new Set(fresh.phases.flatMap(phase=>phase.tasks.map(task=>task.id)));
 const oldById=new Map(oldTasks.map(task=>[task.id,task]));
 const consumed=new Set();
 const phases=fresh.phases.map((phase,phaseIndex)=>({...phase,tasks:phase.tasks.map((task,taskIndex)=>{
  const source=seed.phases[phaseIndex]?.tasks[taskIndex]||{};
  const ids=Array.isArray(source.legacyIds)?source.legacyIds:[];
  let previous=oldById.get(task.id)||ids.map(id=>oldById.get(id)).find(Boolean);
  if(previous){consumed.add(previous.id);return {...task,done:previous.done===true,resourceUrl:previous.resourceUrl||task.resourceUrl};}
  return task;
 })}));
 const legacyPhaseTargets=[6,0,4,6,7,9,11,12,15,17];
 const sameStageStructure=existing.phases.length===fresh.phases.length;
 const freshPhaseIndexes=new Map(fresh.phases.map((phase,index)=>[phase.id,index]));
 existing.phases.forEach((oldPhase,oldPhaseIndex)=>{
  for(const oldTask of oldPhase.tasks){
   if(legacyIds.has(oldTask.id)||newTaskIds.has(oldTask.id)||consumed.has(oldTask.id))continue;
   let target=sameStageStructure?(freshPhaseIndexes.get(oldPhase.id)??oldPhaseIndex):(legacyPhaseTargets[oldPhaseIndex]??17);
   if(phases[target].tasks.length>=200)target=phases.findIndex(phase=>phase.tasks.length<200);
   if(target<0){
    target=phases.length;
    phases.push({id:'twf-carry-forward-phase',title:'Carried-forward personal work',time:'',practice:'User-created tasks retained during the roadmap update.',tasks:[]});
   }
   phases[target].tasks.push({...oldTask});
  }
 });
 return validate([{
  ...fresh,
  title:existing.title||fresh.title,
  category:existing.category||fresh.category,
  link:existing.link||fresh.link,
  unit:'tasks',
  phases
 }])[0];
}
const baseline=seedPlans(LEGACY);
function migrate(payload,seeds){
 if(!payload||![1,2,3,4,5,6,7,8,9].includes(payload.version))throw Error('Unsupported storage version.');
 let plans=validate(payload.plans);
 if(payload.version===1)plans=plans.filter(p=>!baseline.some(old=>old.id===p.id&&JSON.stringify(old)===JSON.stringify(p)));
 if(Array.isArray(seeds)){
  const migrationIds=payload.version<3
   ? ['nextjs-twf','ai-engineering-workflow','plans-development-roadmap','twf-development-master-plan']
   : payload.version<4
    ? ['ai-engineering-workflow','plans-development-roadmap','twf-development-master-plan']
    : payload.version<5
     ? ['plans-development-roadmap','twf-development-master-plan']
     : payload.version<6
      ? ['twf-development-master-plan']
      : [];
  const additions=seedPlans(seeds).filter(p=>migrationIds.includes(p.id)&&!plans.some(existing=>existing.id===p.id));
  if(additions.length)plans=validate([...plans,...additions]);
  // Schema upgrades update the existing TWF plan in place. A TWF plan deleted after v6 stays deleted.
  if(payload.version<9){
   const twfSeed=seeds.find(plan=>plan.id==='twf-development-master-plan');
   const twfIndex=plans.findIndex(plan=>plan.id==='twf-development-master-plan');
   if(twfSeed&&twfIndex>=0){
    plans[twfIndex]=upgradeTWFPlan(plans[twfIndex],twfSeed);
    plans=validate(plans);
   }
  }
 }
 return plans;
}
function load(storage,seeds){
 const initial=seedPlans(seeds);let raw;
 try{raw=storage.getItem(KEY);}catch{return {plans:initial,raw:undefined,state:'unavailable'};}
 if(raw!==null){try{return {plans:migrate(JSON.parse(raw),seeds),raw,state:'ready'};}catch{return {plans:initial,raw,state:'invalid'};}}
 try{const old=JSON.parse(storage.getItem('plans-preview-v1')||'{}');initial.forEach(p=>p.phases.forEach((ph,i)=>ph.tasks.forEach((task,j)=>task.done=old[p.id+'-'+i+'-'+j]===true)));}catch{}
 return {plans:initial,raw:null,state:'ready'};
}
function persist(storage,plans,snapshot){
 if(snapshot.state==='invalid')return {...snapshot,state:'invalid'};
 try{
 const current=storage.getItem(KEY);
 if(snapshot.raw===undefined?current!==null:current!==snapshot.raw)return {...snapshot,state:'conflict'};
 const next=JSON.stringify({version:9,plans:validate(plans)});
 if(current!==next)storage.setItem(KEY,next);
 return {raw:next,state:'ready'};
 }catch{return {...snapshot,state:'unavailable'};}
}
function copyPlan(plan,id){const p=JSON.parse(JSON.stringify(plan));p.id=id();p.title=plan.title.slice(0,112)+' (copy)';p.phases.forEach(ph=>{ph.id=id();ph.tasks.forEach(t=>{t.id=id();t.done=false;});});return p;}
const api={KEY,safeURL,validate,seedPlans,migrate,load,persist,copyPlan};
if(typeof module==='object'&&module.exports)module.exports=api;else root.PlansModel=api;
})(globalThis);
