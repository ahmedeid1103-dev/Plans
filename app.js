'use strict';
const {KEY,safeURL,validate,seedPlans,load:loadModel,persist,copyPlan}=window.PlansModel;
const $ = id => document.getElementById(id);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const E = escapeHTML;
const LANG_KEY = 'plans-language-v1';
let lang='en'; try{if(localStorage.getItem(LANG_KEY)==='ar')lang='ar';}catch{}
const originals=seedPlans(window.PLAN_SEEDS);
const locale=()=>window.PlansLocale.translator(lang,window.PLAN_UI_AR,window.PLAN_SEED_AR,originals);
const tr=value=>locale().tr(value);
const planText=(p,k)=>locale().plan(p,k);
const phaseText=(p,ph,k)=>locale().phase(p,ph,k);
const taskText=(p,ph,t,k)=>locale().task(p,ph,t,k);
const ar = () => lang==='ar';
const categoryText = value => ['Learning','Work','Personal'].includes(value)?tr(value):value;
const categoryValue = value => ['Learning','Personal','Work'].find(c=>value.trim().toLowerCase()===c.toLowerCase()||value.trim()===window.PLAN_UI_AR[c])||value.trim();
function syncCategoryDropdown(){
 const value=$('plan-category').value||'Learning';
 $('category-current').textContent=categoryText(value);
 $('category-trigger').setAttribute('aria-expanded',String($('category-select').open));
 document.querySelectorAll('.category-option').forEach(option=>{
  const selected=option.dataset.category===value;
  option.setAttribute('aria-checked',String(selected));
  option.querySelector('.category-option-label').textContent=categoryText(option.dataset.category);
  option.querySelector('.category-option-check').hidden=!selected;
 });
}
function setupCategoryDropdown(){
 const details=$('category-select'),trigger=$('category-trigger'),menu=$('category-menu');
 details.addEventListener('toggle',syncCategoryDropdown);
 trigger.addEventListener('keydown',event=>{
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
   event.preventDefault();details.open=true;syncCategoryDropdown();
   const selected=[...menu.querySelectorAll('.category-option')].find(option=>option.dataset.category===$('plan-category').value);
   (selected||menu.querySelector('.category-option'))?.focus();
  }else if(event.key==='Escape'&&details.open){
   event.preventDefault();details.open=false;trigger.focus();
  }
 });
 menu.addEventListener('click',event=>{
  const option=event.target.closest('.category-option');if(!option)return;
  $('plan-category').value=option.dataset.category;
  syncCategoryDropdown();details.open=false;trigger.focus();
  $('plan-category').dispatchEvent(new Event('input',{bubbles:true}));
 });
 menu.addEventListener('keydown',event=>{
  const current=event.target.closest('.category-option');if(!current)return;
  const options=[...menu.querySelectorAll('.category-option')],index=options.indexOf(current);
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
   event.preventDefault();options[(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length].focus();
  }else if(event.key==='Home'||event.key==='End'){
   event.preventDefault();options[event.key==='Home'?0:options.length-1].focus();
  }else if(event.key==='Escape'){
   event.preventDefault();details.open=false;trigger.focus();
  }
 });
 details.addEventListener('focusout',event=>{if(!details.contains(event.relatedTarget))details.open=false;});
 document.addEventListener('click',event=>{if(details.open&&!details.contains(event.target))details.open=false;});
}
const formatDuration = p => p.duration ? planText(p,'duration') : ar()? `${p.phases.length} مراحل`:`${p.phases.length} phases`;
const ask = message => window.confirm(tr(message));
const textSource=new WeakMap(), attrSource=new WeakMap();
function translateUI(root){
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
  while(n=walker.nextNode()){
    if(n.parentElement.closest('script,style,textarea,[data-content],#language,#status,#count,#progress-text,#storage-note,#form-error,#editor-title'))continue;
    if(!textSource.has(n))textSource.set(n,n.nodeValue);
    const original=textSource.get(n), trimmed=original.trim();
    if(trimmed && Object.hasOwn(window.PLAN_UI_AR,trimmed))n.nodeValue=original.replace(trimmed,tr(trimmed));
  }
  root.querySelectorAll('[placeholder],[aria-label]').forEach(el=>{
    if(el.closest('[data-content],#language'))return;
    if(!attrSource.has(el))attrSource.set(el,{});const source=attrSource.get(el);
    for(const a of ['placeholder','aria-label'])if(el.hasAttribute(a)){
      if(!(a in source))source[a]=el.getAttribute(a);el.setAttribute(a,tr(source[a]));
    }
  });
}
function applyLanguage(){document.documentElement.lang=lang;document.documentElement.dir=ar()?'rtl':'ltr';$('language').dataset.active=lang;$('language').setAttribute('aria-label',ar()?'اللغة':'Language');$('language').querySelectorAll('[data-language]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.language===lang)));translateUI(document.body);syncCategoryDropdown();}

const uid = () => globalThis.crypto?.randomUUID?.() || `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const icons = Object.freeze({
  ai:'<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="10" y="10" width="4" height="4" rx=".5"/><path d="M9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3"/>',
  Learning:'<path d="M12 7c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1V6c-3-1-6-1-9 1zm0 0v13"/>',
  Work:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',
  Personal:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  default:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>'
});
const planIcon=p=>p.id==='ai'?icons.ai:Object.hasOwn(icons,p.category)?icons[p.category]:icons.default;
let plans, editing=null, returnHash='', draftDirty=false;
let snapshot,storageOK=true,unsaved=false,returnFocus=null;
function notify(message){$('status').textContent=tr(message);}
function storageObject(){return window.PlansAccount.store;}
function renderStorage(){
 storageOK=snapshot.state==='ready';
 $('storage-warning').classList.toggle('hidden',storageOK);
 $('storage-message').textContent=tr(snapshot.state==='invalid'?'Saved data could not be read. The original data has not been overwritten.':snapshot.state==='conflict'?'Plans changed in another tab. Reload to use the latest saved data.':'Local storage is unavailable. Changes will not survive a reload.');
 $('storage-retry').textContent=tr('Retry saving');$('storage-retry').classList.toggle('hidden',snapshot.state!=='unavailable');
 $('storage-reload').textContent=tr('Reload saved plans');$('storage-reload').classList.toggle('hidden',snapshot.state==='unavailable');
}
function load(){snapshot=loadModel(storageObject(),window.PLAN_SEEDS);renderStorage();return snapshot.plans;}
function save(){snapshot=persist(storageObject(),plans,snapshot);unsaved=snapshot.state!=='ready';renderStorage();if(!unsaved)window.PlansDriveSync?.onLocalSave();return !unsaved;}
function savedNotice(message){notify(save()?message:'Changes are available for this session only.');}
$('storage-retry').onclick=()=>{savedNotice('Plan saved.');if(activeView==='detail'){const p=plans.find(x=>x.id===location.hash.slice(1));if(p)updateProgress(p);}};
$('storage-reload').onclick=()=>{if((unsaved||draftDirty)&&!ask('Discard unsaved changes?'))return;unsaved=false;draftDirty=false;location.reload();};
window.addEventListener('storage',event=>{
 if(!snapshot)return;
 if(event.key!==window.PlansAccount.key(KEY)&&event.key!==null)return;
 try{if(storageObject()?.getItem(KEY)===snapshot.raw)return;}catch{}
 snapshot={...snapshot,state:'conflict'};renderStorage();
 if(activeView==='detail'){const p=plans.find(x=>x.id===location.hash.slice(1));if(p)updateProgress(p);}
});
const taskCount=p=>p.phases.reduce((n,ph)=>n+ph.tasks.length,0);
const doneCount=p=>p.phases.reduce((n,ph)=>n+ph.tasks.filter(t=>t.done).length,0);
const pct=p=>Math.round(doneCount(p)/taskCount(p)*100);
let activeView='home';
function show(id){
  if(activeView===id)return;
  ['home','detail','editor'].forEach(k=>$(k).classList.toggle('hidden',k!==id));
  activeView=id;
}
function updateProgress(p){$('pct').textContent=pct(p)+'%';$('fill').style.transform='scaleX('+pct(p)/100+')';$('track').setAttribute('aria-valuenow',pct(p));$('progress-text').textContent=ar()?`تم إنجاز ${doneCount(p)} من ${taskCount(p)} ${tr(p.unit)}`:`${doneCount(p)} of ${taskCount(p)} ${p.unit} completed`;$('storage-note').textContent=tr(storageOK?'Progress is saved on this device.':'Changes are available for this session only.');}
function openEditor(p){returnFocus=p?{detail:p.id}:{control:'new-plan'};editing=p||null;returnHash=location.hash;draftDirty=false;$('editor-title').textContent=tr(p?'Edit plan':'New plan');$('plan-title').value=p?.title||'';$('plan-category').value=p?.category||'Learning';syncCategoryDropdown();$('plan-description').value=p?.description||'';$('plan-intro').value=p?.intro||'';$('plan-duration').value=p?.duration||'';$('plan-link').value=p?.link||'';$('phase-list').replaceChildren();$('form-error').textContent='';if(p)p.phases.forEach(addPhase);else addPhase();show('editor');$('editor-title').focus();window.scrollTo(0,0);}
function closeEditor(){if(draftDirty&&!ask('Discard unsaved changes?'))return;draftDirty=false;editing=null;if(location.hash!==returnHash){location.hash=returnHash;}else route();}
$('plan-form').oninput=()=>{draftDirty=true;};$('add-phase').onclick=()=>{addPhase();draftDirty=true;$('phase-list').lastElementChild.querySelector('input').focus();};$('cancel').onclick=closeEditor;$('cancel-top').onclick=closeEditor;
$('plan-form').onsubmit=e=>{e.preventDefault();const p={id:editing?.id||uid(),title:$('plan-title').value,category:categoryValue($('plan-category').value),description:$('plan-description').value,intro:$('plan-intro').value,duration:$('plan-duration').value,link:$('plan-link').value,unit:editing?.unit||'tasks',phases:[...$('phase-list').children].map(ph=>({id:ph.dataset.id,title:ph.querySelector('.phase-title').value,time:ph.querySelector('.phase-time').value,practice:ph.querySelector('.phase-practice').value,tasks:[...ph.querySelector('.task-list').children].map(t=>({id:t.dataset.id,title:t.querySelector('.task-title').value,description:t.querySelector('.task-description').value,resourceUrl:t.dataset.resourceUrl||'',done:t.dataset.done==='true'}))}))};try{const next=editing?plans.map(x=>x.id===p.id?p:x):[...plans,p];plans=validate(next);savedNotice('Plan saved.');draftDirty=false;editing=null;if(location.hash==='#'+p.id)route();else location.hash=p.id;}catch(err){$('form-error').textContent=tr(err.message);}};
function route({preserveFocus=false}={}){if(!plans)return;if(!$('editor').classList.contains('hidden')&&draftDirty){if(!ask('Discard unsaved changes?')){history.replaceState(null,'',returnHash||location.pathname+location.search);return;}draftDirty=false;}editing=null;const p=plans.find(x=>x.id===location.hash.slice(1));const previous=activeView;if(p){renderDetail(p);if(previous==='editor'&&returnFocus?.detail===p.id){$('edit-plan').focus({preventScroll:true});returnFocus=null;}}else{show('home');renderCards();if(previous!=='home'&&!preserveFocus){const target=returnFocus?.plan?Array.from($('cards').querySelectorAll('[data-plan]')).find(b=>b.dataset.plan===returnFocus.plan):returnFocus?.control?$(returnFocus.control):null;(target||$('home-title')).focus({preventScroll:true});returnFocus=null;}}if(!preserveFocus)window.scrollTo(0,0);}
// The brand always returns to home without reloading or losing a draft silently.
$('home-link').onclick=event=>{
  event.preventDefault();
  if(draftDirty&&!ask('Discard unsaved changes?'))return;
  draftDirty=false;
  returnFocus=null;
  if(location.hash)location.hash='';
  else route();
};
$('back').onclick=()=>{returnFocus={plan:location.hash.slice(1)};location.hash='';};$('new-plan').onclick=()=>openEditor();$('search').oninput=renderCards;$('category-filter').onchange=renderCards;
function chooseLanguage(next,{keyboard=false}={}){
  const button=$('language').querySelector('[data-language="'+next+'"]');
  if(!button||next===lang)return;
  lang=next;
  try{localStorage.setItem(LANG_KEY,lang);}catch{}
  applyLanguage();renderStorage();
  $('status').textContent=unsaved?tr('Changes are available for this session only.'):'';
  if(!$('editor').classList.contains('hidden')){
    $('editor-title').textContent=tr(editing?'Edit plan':'New plan');$('form-error').textContent='';
  }else{route({preserveFocus:true});}
  if(keyboard)button.focus({preventScroll:true});
  else if(document.activeElement===button)button.blur();
}
const languageSwitch=$('language');
let languageSwipe=null, lastLanguageSwipe=0;
languageSwitch.addEventListener('click',event=>{
  if(event.detail>0&&lastLanguageSwipe&&performance.now()-lastLanguageSwipe<450){event.preventDefault();return;}
  const choice=event.target.closest('[data-language]');
  if(!choice)return;
  const keyboard=event.detail===0;
  chooseLanguage(choice.dataset.language,{keyboard});
  if(!keyboard&&document.activeElement===choice)choice.blur();
});
languageSwitch.addEventListener('keydown',event=>{
  if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
  event.preventDefault();
  chooseLanguage(event.key==='ArrowLeft'?'en':'ar',{keyboard:true});
});
const languageThumb=languageSwitch.querySelector('.language-thumb');
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
function clearLanguageSwipe(){
  languageSwipe=null;
  languageSwitch.classList.remove('is-dragging');
  languageThumb.style.removeProperty('--language-drag-x');
}
languageSwitch.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0||languageSwipe)return;
  lastLanguageSwipe=0;
  languageSwipe={id:event.pointerId,x:event.clientX,y:event.clientY,t:event.timeStamp,lastX:event.clientX,lastT:event.timeStamp,velocity:0,axis:null};
});
languageSwitch.addEventListener('pointermove',event=>{
  const g=languageSwipe;
  if(g?.id!==event.pointerId)return;
  const dx=event.clientX-g.x,dy=event.clientY-g.y;
  if(!g.axis){
    if(Math.max(Math.abs(dx),Math.abs(dy))<6)return;
    if(Math.abs(dy)>Math.abs(dx)*1.25){g.axis='vertical';return;}
    if(Math.abs(dx)<=Math.abs(dy)*1.25)return;
    g.axis='horizontal';
    const transform=getComputedStyle(languageThumb).transform;
    g.start=transform==='none'?0:new DOMMatrixReadOnly(transform).m41;
    g.travel=languageSwitch.querySelector('[data-language=en]').offsetWidth;
    languageSwitch.setPointerCapture(event.pointerId);
    languageSwitch.classList.add('is-dragging');
  }
  if(g.axis!=='horizontal')return;
  const dt=event.timeStamp-g.lastT;
  if(dt>0&&event.clientX!==g.lastX){
    g.velocity=(event.clientX-g.lastX)/dt;
    g.lastT=event.timeStamp;
  }
  g.lastX=event.clientX;
  languageThumb.style.setProperty('--language-drag-x',clamp(g.start+dx,0,g.travel)+'px');
});
languageSwitch.addEventListener('pointerup',event=>{
  const g=languageSwipe;
  if(g?.id!==event.pointerId)return;
  if(g.axis)lastLanguageSwipe=performance.now();
  if(g.axis==='horizontal'){
    const dx=event.clientX-g.x;
    const position=clamp(g.start+dx,0,g.travel);
    const quick=event.timeStamp-g.t<220&&event.timeStamp-g.lastT<90
      &&Math.abs(dx)>=10&&Math.abs(g.velocity)>=.35&&Math.sign(dx)===Math.sign(g.velocity);
    const projected=position+(quick?clamp(g.velocity*70,-g.travel*.38,g.travel*.38):0);
    // Short/reversed movements settle back unless the thumb crossed halfway.
    chooseLanguage(projected>=g.travel/2?'ar':'en');
  }
  clearLanguageSwipe();
});
languageSwitch.addEventListener('pointercancel',event=>{if(languageSwipe?.id===event.pointerId)clearLanguageSwipe();});
languageSwitch.addEventListener('lostpointercapture',event=>{
  if(event.target===languageSwitch&&languageSwipe?.id===event.pointerId)clearLanguageSwipe();
});
window.addEventListener('blur',clearLanguageSwipe);
window.addEventListener('hashchange',route);window.addEventListener('beforeunload',e=>{if(draftDirty||unsaved){e.preventDefault();e.returnValue='';}});setupCategoryDropdown();applyLanguage();document.documentElement.removeAttribute('data-language-pending');document.documentElement.removeAttribute('data-initial-language');
window.PlansAccount.ready.then(ok=>{if(!ok)return;plans=load();if(snapshot.state==='ready')save();route();window.PlansAccount.reveal();});
window.PlansDriveView={
 translate:tr,
 confirm:ask,
 canApply(){return !draftDirty&&!unsaved&&snapshot.state==='ready'&&$('editor').classList.contains('hidden');},
 apply(){plans=load();route({preserveFocus:true});},
};
