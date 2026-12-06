'use strict';
const {KEY,safeURL,validate,seedPlans,load:loadModel,persist,copyPlan}=window.PlansModel;
const $ = id => document.getElementById(id);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const E = escapeHTML;
const LANG_KEY = 'plans-language-v1';
let lang='en'; try{if(localStorage.getItem(LANG_KEY)==='ar')lang='ar';}catch{}
// Opt-in visual QA fixture. Never mix sample plans with normal saved plans.
const demoMode=new URLSearchParams(location.search).get('demo')==='1';
const demoPrefix='plans-demo-grid-v1:';
const demoProgress=new Map();
const demoSeeds=[];
if(demoMode){
 const localize=(en,ar)=>{window.PLAN_SEED_AR[en]=ar;return en;};
 const samples=[
  ['demo-web','Learning',['Frontend Development','تطوير واجهات الويب'],['Learn HTML, CSS and JavaScript through practical projects.','تعلم HTML وCSS وJavaScript من خلال مشاريع عملية.'],['6 weeks','٦ أسابيع'],0,[['Learn layout basics','تعلم أساسيات التخطيط'],['Build a responsive page','أنشئ صفحة متجاوبة'],['Add interactive features','أضف خصائص تفاعلية'],['Publish a portfolio','انشر معرض أعمال']]],
  ['demo-launch','Work',['Product Launch','إطلاق المنتج'],['Plan the release, coordinate tasks and collect early feedback.','خطط للإطلاق ونسق المهام واجمع الملاحظات المبكرة.'],['3 weeks','٣ أسابيع'],1,[['Define release scope','حدد نطاق الإصدار'],['Prepare launch checklist','جهز قائمة الإطلاق'],['Run acceptance tests','نفذ اختبارات القبول'],['Review feedback','راجع الملاحظات']]],
  ['demo-fitness','Personal',['Fitness & Wellness','اللياقة والعافية'],['Build a realistic weekly movement and recovery routine.','ابنِ روتينًا أسبوعيًا واقعيًا للحركة والتعافي.'],['4 weeks','٤ أسابيع'],2,[['Set a weekly goal','حدد هدفًا أسبوعيًا'],['Schedule walks','حدد مواعيد المشي'],['Track consistency','تابع الاستمرارية'],['Review the routine','راجع الروتين']]],
  ['demo-design','Learning',['UI/UX Design Fundamentals','أساسيات تصميم تجربة وواجهة المستخدم'],['Practice visual hierarchy, accessibility and responsive design.','تدرب على التسلسل البصري وإمكانية الوصول والتصميم المتجاوب.'],['5 weeks','٥ أسابيع'],3,[['Study layout principles','ادرس مبادئ التخطيط'],['Review accessible controls','راجع عناصر التحكم الميسرة'],['Prototype key screens','صمم نموذج الشاشات الأساسية'],['Review the design','راجع التصميم']]],
  ['demo-reading','Personal',['Reading Challenge','تحدي القراءة'],['Create a reading habit and record key ideas from every book.','كوّن عادة القراءة وسجل الأفكار الأساسية من كل كتاب.'],['2 weeks','أسبوعان'],4,[['Choose a book','اختر كتابًا'],['Set reading sessions','حدد جلسات القراءة'],['Write notes','اكتب الملاحظات'],['Summarize takeaways','لخص أهم الأفكار']]]
 ];
 for(const [id,category,title,description,duration,completed,tasks] of samples){
  demoProgress.set(id,completed);
  demoSeeds.push({id,category,title:localize(...title),description:localize(...description),duration:localize(...duration),unit:'tasks',phases:[
   {title:localize('Getting started','البداية'),time:localize('Phase 1','المرحلة الأولى'),tasks:tasks.slice(0,2).map(t=>[localize(...t),''])},
   {title:localize('Follow through','التنفيذ والمتابعة'),time:localize('Phase 2','المرحلة الثانية'),tasks:tasks.slice(2).map(t=>[localize(...t),''])}
  ]});
 }
}
const activeSeeds=demoMode?[...window.PLAN_SEEDS,...demoSeeds]:window.PLAN_SEEDS;
const originals=seedPlans(activeSeeds);
const locale=()=>window.PlansLocale.translator(lang,window.PLAN_UI_AR,window.PLAN_SEED_AR,originals);
const tr=value=>locale().tr(value);
const planText=(p,k)=>locale().plan(p,k);
const phaseText=(p,ph,k)=>locale().phase(p,ph,k);
const taskText=(p,ph,t,k)=>locale().task(p,ph,t,k);
const ar = () => lang==='ar';
const categoryText = value => ['Learning','Work','Personal'].includes(value)?tr(value):value;
const categoryValue = value => ['Learning','Work','Personal'].find(c=>value.trim().toLowerCase()===c.toLowerCase()||value.trim()===window.PLAN_UI_AR[c])||value.trim();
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
function applyLanguage(){document.documentElement.lang=lang;document.documentElement.dir=ar()?'rtl':'ltr';$('language-label').textContent=ar()?'English':'العربية';$('language').lang=ar()?'en':'ar';$('language').setAttribute('aria-label',ar()?'التبديل إلى الإنجليزية':'Switch to Arabic');translateUI(document.body);document.querySelectorAll('#categories option').forEach(o=>o.label=categoryText(o.value));}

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
function storageObject(){try{const storage=window.localStorage;if(!demoMode)return storage;return {getItem:key=>storage.getItem(demoPrefix+key),setItem:(key,value)=>storage.setItem(demoPrefix+key,value)};}catch{return null;}}
function renderStorage(){
 storageOK=snapshot.state==='ready';
 $('storage-warning').classList.toggle('hidden',storageOK);
 $('storage-message').textContent=tr(snapshot.state==='invalid'?'Saved data could not be read. The original data has not been overwritten.':snapshot.state==='conflict'?'Plans changed in another tab. Reload to use the latest saved data.':'Local storage is unavailable. Changes will not survive a reload.');
 $('storage-retry').textContent=tr('Retry saving');$('storage-retry').classList.toggle('hidden',snapshot.state!=='unavailable');
 $('storage-reload').textContent=tr('Reload saved plans');$('storage-reload').classList.toggle('hidden',snapshot.state==='unavailable');
}
function load(){snapshot=loadModel(storageObject(),activeSeeds);if(demoMode&&snapshot.raw===null){for(const p of snapshot.plans){if(!demoProgress.has(p.id))continue;p.phases.flatMap(ph=>ph.tasks).forEach((t,i)=>{t.done=i<demoProgress.get(p.id);});}}renderStorage();return snapshot.plans;}
function save(){snapshot=persist(storageObject(),plans,snapshot);unsaved=snapshot.state!=='ready';renderStorage();return !unsaved;}
function savedNotice(message){notify(save()?message:'Changes are available for this session only.');}
$('storage-retry').onclick=()=>{savedNotice('Plan saved.');if(activeView==='detail'){const p=plans.find(x=>x.id===location.hash.slice(1));if(p)updateProgress(p);}};
$('storage-reload').onclick=()=>{if((unsaved||draftDirty)&&!ask('Discard unsaved changes?'))return;unsaved=false;draftDirty=false;location.reload();};
window.addEventListener('storage',event=>{
 if(event.key!==(demoMode?demoPrefix+KEY:KEY)&&event.key!==null)return;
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
  const previous=activeView;
  ['home','detail','editor'].forEach(k=>{
    const section=$(k);
    section.classList.remove('view-enter','view-return');
    section.classList.toggle('hidden',k!==id);
  });
  activeView=id;
  $(id).classList.add(id==='home'||previous==='editor'?'view-return':'view-enter');
}
function updateProgress(p){$('pct').textContent=pct(p)+'%';$('fill').style.transform='scaleX('+pct(p)/100+')';$('track').setAttribute('aria-valuenow',pct(p));$('progress-text').textContent=ar()?`تم إنجاز ${doneCount(p)} من ${taskCount(p)} ${tr(p.unit)}`:`${doneCount(p)} of ${taskCount(p)} ${p.unit} completed`;$('storage-note').textContent=tr(storageOK?'Progress is saved on this device.':'Changes are available for this session only.');}
function openEditor(p){returnFocus=p?{detail:p.id}:{control:'new-plan'};editing=p||null;returnHash=location.hash;draftDirty=false;$('editor-title').textContent=tr(p?'Edit plan':'New plan');$('plan-title').value=p?.title||'';$('plan-category').value=p?.category||'Learning';$('plan-description').value=p?.description||'';$('plan-intro').value=p?.intro||'';$('plan-duration').value=p?.duration||'';$('plan-link').value=p?.link||'';$('phase-list').replaceChildren();$('form-error').textContent='';if(p)p.phases.forEach(addPhase);else addPhase();show('editor');$('editor-title').focus();window.scrollTo(0,0);}
function closeEditor(){if(draftDirty&&!ask('Discard unsaved changes?'))return;draftDirty=false;editing=null;if(location.hash!==returnHash){location.hash=returnHash;}else route();}
$('plan-form').oninput=()=>{draftDirty=true;};$('add-phase').onclick=()=>{addPhase();draftDirty=true;$('phase-list').lastElementChild.querySelector('input').focus();};$('cancel').onclick=closeEditor;$('cancel-top').onclick=closeEditor;
$('plan-form').onsubmit=e=>{e.preventDefault();const p={id:editing?.id||uid(),title:$('plan-title').value,category:categoryValue($('plan-category').value),description:$('plan-description').value,intro:$('plan-intro').value,duration:$('plan-duration').value,link:$('plan-link').value,unit:editing?.unit||'tasks',phases:[...$('phase-list').children].map(ph=>({id:ph.dataset.id,title:ph.querySelector('.phase-title').value,time:ph.querySelector('.phase-time').value,practice:ph.querySelector('.phase-practice').value,tasks:[...ph.querySelector('.task-list').children].map(t=>({id:t.dataset.id,title:t.querySelector('.task-title').value,description:t.querySelector('.task-description').value,done:t.dataset.done==='true'}))}))};try{const next=editing?plans.map(x=>x.id===p.id?p:x):[...plans,p];plans=validate(next);savedNotice('Plan saved.');draftDirty=false;editing=null;if(location.hash==='#'+p.id)route();else location.hash=p.id;}catch(err){$('form-error').textContent=tr(err.message);}};
function route({preserveFocus=false}={}){if(!$('editor').classList.contains('hidden')&&draftDirty){if(!ask('Discard unsaved changes?')){history.replaceState(null,'',returnHash||location.pathname+location.search);return;}draftDirty=false;}editing=null;const p=plans.find(x=>x.id===location.hash.slice(1));const previous=activeView;if(p){renderDetail(p);if(previous==='editor'&&returnFocus?.detail===p.id){$('edit-plan').focus({preventScroll:true});returnFocus=null;}}else{show('home');renderCards();if(previous!=='home'&&!preserveFocus){const target=returnFocus?.plan?Array.from($('cards').querySelectorAll('[data-plan]')).find(b=>b.dataset.plan===returnFocus.plan):returnFocus?.control?$(returnFocus.control):null;(target||$('home-title')).focus({preventScroll:true});returnFocus=null;}}if(!preserveFocus)window.scrollTo(0,0);}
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
$('language').onclick=()=>{lang=ar()?'en':'ar';try{localStorage.setItem(LANG_KEY,lang);}catch{}applyLanguage();renderStorage();$('status').textContent=unsaved?tr('Changes are available for this session only.'):'';if(!$('editor').classList.contains('hidden')){$('editor-title').textContent=tr(editing?'Edit plan':'New plan');$('form-error').textContent='';}else{route({preserveFocus:true});$('language').focus({preventScroll:true});}};
window.addEventListener('hashchange',route);window.addEventListener('beforeunload',e=>{if(draftDirty||unsaved){e.preventDefault();e.returnValue='';}});applyLanguage();plans=load();if(snapshot.state==='ready')save();route();