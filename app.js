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
const categoryText = value => tr(value);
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
function applyLanguage(){document.documentElement.lang=lang;document.documentElement.dir=ar()?'rtl':'ltr';$('language-label').textContent=ar()?'English':'العربية';$('language').lang=ar()?'en':'ar';$('language').setAttribute('aria-label',ar()?'التبديل إلى الإنجليزية':'Switch to Arabic');translateUI(document.body);document.querySelectorAll('#categories option').forEach(o=>o.label=tr(o.value));}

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
function storageObject(){try{return window.localStorage;}catch{return null;}}
function renderStorage(){
 storageOK=snapshot.state==='ready';
 $('storage-warning').classList.toggle('hidden',storageOK);
 $('storage-message').textContent=tr(snapshot.state==='invalid'?'Saved data could not be read. The original data has not been overwritten.':snapshot.state==='conflict'?'Plans changed in another tab. Reload to use the latest saved data.':'Local storage is unavailable. Changes will not survive a reload.');
 $('storage-retry').textContent=tr('Retry saving');$('storage-retry').classList.toggle('hidden',snapshot.state!=='unavailable');
 $('storage-reload').textContent=tr('Reload saved plans');$('storage-reload').classList.toggle('hidden',snapshot.state==='unavailable');
}
function load(){snapshot=loadModel(storageObject(),window.PLAN_SEEDS);renderStorage();return snapshot.plans;}
function save(){snapshot=persist(storageObject(),plans,snapshot);unsaved=snapshot.state!=='ready';renderStorage();return !unsaved;}
function savedNotice(message){notify(save()?message:'Changes are available for this session only.');}
$('storage-retry').onclick=()=>{savedNotice('Plan saved.');if(activeView==='detail'){const p=plans.find(x=>x.id===location.hash.slice(1));if(p)updateProgress(p);}};
$('storage-reload').onclick=()=>{if((unsaved||draftDirty)&&!ask('Discard unsaved changes?'))return;unsaved=false;draftDirty=false;location.reload();};
window.addEventListener('storage',event=>{
 if(event.key!==KEY&&event.key!==null)return;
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
function renderCards(){
  const filter=$('category-filter'), category=filter.value;
  const categories=[...new Set(plans.map(p=>p.category))].sort();
  filter.innerHTML=`<option value="">${tr('All categories')}</option>`+categories.map(c=>`<option value="${E(c)}">${E(categoryText(c))}</option>`).join('');
  filter.value=categories.includes(category)?category:'';
  filter.classList.toggle('hidden',categories.length<=1);if(categories.length<=1)filter.value='';
  const q=$('search').value.trim().toLowerCase(), c=filter.value;
  const list=plans.filter(p=>(!c||p.category===c)&&`${p.title} ${planText(p,'title')} ${p.description} ${planText(p,'description')} ${p.category} ${categoryText(p.category)} ${p.phases.flatMap(ph=>[ph.title,phaseText(p,ph,'title'),...ph.tasks.flatMap(t=>[t.title,taskText(p,ph,t,'title')])]).join(' ')}`.toLowerCase().includes(q));
  $('count').textContent=ar()?(list.length===plans.length?(list.length===1?'خطة واحدة':`${list.length} خطة`):`${list.length} من ${plans.length} خطة`):(list.length===plans.length?`${list.length} ${list.length===1?'plan':'plans'}`:`${list.length} of ${plans.length} plans`);
  $('cards').innerHTML=list.length?list.map(p=>`<button type="button" class="plan" data-plan="${E(p.id)}" data-category="${E(p.category)}" aria-label="${ar()?'فتح':'Open'} ${E(planText(p,'title'))}, ${E(formatDuration(p))}, ${doneCount(p)}/${taskCount(p)} ${E(tr(p.unit))}, ${pct(p)}%">
    <div class="card-top"><span class="symbol"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${planIcon(p)}</svg></span><span class="tag">${E(categoryText(p.category))}</span></div>
    <div class="card-copy"><h3 data-content dir="auto">${E(planText(p,'title'))}</h3><p data-content dir="auto">${E(planText(p,'description'))}</p></div>
    <div class="card-meta"><span><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>${E(formatDuration(p))}</span></span><span><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5" y="4" width="14" height="16" rx="2"/><path d="m8 10 2 2 4-4M8 16h8"/></svg><span>${doneCount(p)}/${taskCount(p)} ${E(tr(p.unit))}</span></span></div>
    <div class="card-footer"><div class="card-progress-group"><div class="card-progress" aria-hidden="true"><span style="width:${pct(p)}%"></span></div><span class="card-percent" aria-label="${E(tr('Plan completion'))}">${pct(p)}%</span></div><span class="arrow" aria-hidden="true"><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m9 18 6-6-6-6"/></svg></span></div>
  </button>`).join(''):`<div class="empty">${tr(plans.length?'No plans match your search.':'No plans yet. Create your first plan.')}</div>`;
  $('cards').querySelectorAll('[data-plan]').forEach(b=>b.onclick=()=>{returnFocus={plan:b.dataset.plan};location.hash=b.dataset.plan;});
}
function updateProgress(p){$('pct').textContent=pct(p)+'%';$('fill').style.transform='scaleX('+pct(p)/100+')';$('track').setAttribute('aria-valuenow',pct(p));$('progress-text').textContent=ar()?`تم إنجاز ${doneCount(p)} من ${taskCount(p)} ${tr(p.unit)}`:`${doneCount(p)} of ${taskCount(p)} ${p.unit} completed`;$('storage-note').textContent=tr(storageOK?'Progress is saved on this device.':'Changes are available for this session only.');}
function renderDetail(p){show('detail');$('detail-content').innerHTML=`<div class="detail-head"><div><p class="eyebrow">${E(categoryText(p.category))} · ${E(formatDuration(p))}</p><h1 class="detail-title" id="detail-title" tabindex="-1" data-content dir="auto">${E(planText(p,'title'))}</h1><p class="intro" data-content dir="auto">${E(p.intro?planText(p,'intro'):planText(p,'description'))}</p></div><div class="actions"><button class="btn" id="edit-plan">Edit</button><details class="more-actions" id="more-actions"><summary class="btn"><span>More</span><span aria-hidden="true">···</span></summary><div class="action-menu"><button class="btn" id="duplicate-plan">Duplicate</button><button class="btn danger" id="delete-plan">Delete</button></div></details></div></div><div class="detail-layout"><div>${p.phases.map((ph,i)=>`<article class="panel"><span class="phase-number">${tr('Phase')} ${String(i+1).padStart(2,'0')}</span><h2 data-content dir="auto">${E(phaseText(p,ph,'title'))}</h2><p class="phase-desc" data-content dir="auto">${E(phaseText(p,ph,'time'))}</p>${ph.tasks.map(t=>`<label class="task"><input type="checkbox" data-task="${E(t.id)}" ${t.done?'checked':''}><span><strong data-content dir="auto">${E(taskText(p,ph,t,'title'))}</strong>${ar()&&p.unit==='courses'&&taskText(p,ph,t,'title')!==t.title?`<small data-content dir="ltr" class="course-original">${E(t.title)}</small>`:''}<small data-content dir="auto">${E(taskText(p,ph,t,'description'))}</small></span></label>`).join('')}${ph.practice?`<div class="practice"><strong>Practice:</strong> <span data-content dir="auto">${E(phaseText(p,ph,'practice'))}</span></div>`:''}</article>`).join('')}</div><aside class="side"><div class="panel progress-panel"><p class="eyebrow">Your progress</p><div class="progress-number" id="pct"></div><div class="progress-track" id="track" role="progressbar" aria-label="Plan completion" aria-valuemin="0" aria-valuemax="100"><div class="progress-fill" id="fill"></div></div><p class="meta" id="progress-text" aria-live="polite"></p><p class="note" id="storage-note"></p><button class="reset" id="reset">Reset progress</button></div>${p.id==='ai'?`<div class="panel secondary-panel"><p class="eyebrow">Daily routine</p><h2>90 minutes</h2><div class="routine"><span>Study</span><strong>30 min</strong></div><div class="routine"><span>Practice</span><strong>45 min</strong></div><div class="routine"><span>Review</span><strong>15 min</strong></div><p class="note">Suggested learning sequence, not an official five-week program. Check the Academy for current course availability.</p></div>`:''}${safeURL(p.link)?`<div class="panel secondary-panel"><p class="eyebrow">Resource</p><a class="link" href="${E(safeURL(p.link))}" target="_blank" rel="noopener noreferrer">${p.id==='ai'?'OpenAI Academy':tr('Open resource')} ↗</a></div>`:''}</aside></div>`;updateProgress(p);$('detail-content').querySelectorAll('[data-task]').forEach(input=>input.onchange=()=>{const task=p.phases.flatMap(ph=>ph.tasks).find(t=>t.id===input.dataset.task);task.done=input.checked;if(!save())notify('Changes are available for this session only.');updateProgress(p);});$('reset').onclick=()=>{if(ask('Reset all progress for this plan?')){p.phases.forEach(ph=>ph.tasks.forEach(t=>t.done=false));savedNotice('Progress reset.');renderDetail(p);}};$('edit-plan').onclick=()=>openEditor(p);$('duplicate-plan').onclick=()=>{$('more-actions').open=false;try{const copy=copyPlan(p,uid);plans=validate([...plans,copy]);savedNotice('Plan duplicated.');location.hash=copy.id;}catch(err){notify(err.message);}};$('delete-plan').onclick=()=>{$('more-actions').open=false;$('more-actions').querySelector('summary').focus();if(confirm(ar()?`هل تريد حذف «${planText(p,'title')}» وتقدمها؟`:`Delete “${p.title}” and its progress?`)){plans=plans.filter(x=>x.id!==p.id);savedNotice('Plan deleted.');location.hash='';}};$('more-actions').onkeydown=e=>{if(e.key==='Escape'){$('more-actions').open=false;$('more-actions').querySelector('summary').focus();}};translateUI($('detail-content'));$('detail-title').focus({preventScroll:true});}
function taskRow(t={id:uid(),title:'',description:'',done:false}){const row=document.createElement('div');row.className='task-editor';row.dataset.id=t.id;row.dataset.done=String(t.done);row.innerHTML=`<input class="field task-title" aria-label="Task title" placeholder="Task title" required maxlength="240" value="${E(t.title)}"><input class="field task-description" aria-label="Task description" placeholder="Description (optional)" maxlength="500" value="${E(t.description)}"><button type="button" class="btn danger remove-task" aria-label="Remove task">×</button>`;row.querySelector('button').onclick=()=>{if(row.parentElement.children.length>1){row.remove();draftDirty=true;}else $('form-error').textContent=tr('Each phase needs at least one task.');};translateUI(row);return row;}
function addPhase(ph={id:uid(),title:'',time:'',practice:'',tasks:[{id:uid(),title:'',description:'',done:false}]}){const el=document.createElement('div');el.className='editor-phase';el.dataset.id=ph.id;el.innerHTML=`<div class="phase-head"><h3>Phase</h3><button class="btn danger remove-phase" type="button">Remove phase</button></div><div class="form-grid"><label class="form-field">Phase title<input class="field phase-title" required maxlength="120" value="${E(ph.title)}"></label><label class="form-field">Timing<input class="field phase-time" maxlength="100" value="${E(ph.time)}" placeholder="Week 1"></label><label class="form-field wide">Practice (optional)<textarea class="phase-practice" maxlength="1000" rows="2">${E(ph.practice)}</textarea></label></div><div class="task-list"></div><button type="button" class="btn add-task">+ Add task</button>`;const list=el.querySelector('.task-list');ph.tasks.forEach(t=>list.append(taskRow(t)));el.querySelector('.add-task').onclick=()=>{list.append(taskRow());draftDirty=true;list.lastElementChild.querySelector('input').focus();};el.querySelector('.remove-phase').onclick=()=>{if($('phase-list').children.length>1){el.remove();draftDirty=true;}else $('form-error').textContent=tr('A plan needs at least one phase.');};$('phase-list').append(el);translateUI(el);}
function openEditor(p){returnFocus=p?{detail:p.id}:{control:'new-plan'};editing=p||null;returnHash=location.hash;draftDirty=false;$('editor-title').textContent=tr(p?'Edit plan':'New plan');$('plan-title').value=p?.title||'';$('plan-category').value=p?.category||'Learning';$('plan-description').value=p?.description||'';$('plan-intro').value=p?.intro||'';$('plan-duration').value=p?.duration||'';$('plan-link').value=p?.link||'';$('phase-list').replaceChildren();$('form-error').textContent='';if(p)p.phases.forEach(addPhase);else addPhase();show('editor');$('editor-title').focus();window.scrollTo(0,0);}
function closeEditor(){if(draftDirty&&!ask('Discard unsaved changes?'))return;draftDirty=false;editing=null;if(location.hash!==returnHash){location.hash=returnHash;}else route();}
$('plan-form').oninput=()=>{draftDirty=true;};$('add-phase').onclick=()=>{addPhase();draftDirty=true;$('phase-list').lastElementChild.querySelector('input').focus();};$('cancel').onclick=closeEditor;$('cancel-top').onclick=closeEditor;
$('plan-form').onsubmit=e=>{e.preventDefault();const p={id:editing?.id||uid(),title:$('plan-title').value,category:$('plan-category').value,description:$('plan-description').value,intro:$('plan-intro').value,duration:$('plan-duration').value,link:$('plan-link').value,unit:editing?.unit||'tasks',phases:[...$('phase-list').children].map(ph=>({id:ph.dataset.id,title:ph.querySelector('.phase-title').value,time:ph.querySelector('.phase-time').value,practice:ph.querySelector('.phase-practice').value,tasks:[...ph.querySelector('.task-list').children].map(t=>({id:t.dataset.id,title:t.querySelector('.task-title').value,description:t.querySelector('.task-description').value,done:t.dataset.done==='true'}))}))};try{const next=editing?plans.map(x=>x.id===p.id?p:x):[...plans,p];plans=validate(next);savedNotice('Plan saved.');draftDirty=false;editing=null;if(location.hash==='#'+p.id)route();else location.hash=p.id;}catch(err){$('form-error').textContent=tr(err.message);}};
function route({preserveFocus=false}={}){if(!$('editor').classList.contains('hidden')&&draftDirty){if(!ask('Discard unsaved changes?')){history.replaceState(null,'',returnHash||location.pathname+location.search);return;}draftDirty=false;}editing=null;const p=plans.find(x=>x.id===location.hash.slice(1));const previous=activeView;if(p){renderDetail(p);if(previous==='editor'&&returnFocus?.detail===p.id){$('edit-plan').focus({preventScroll:true});returnFocus=null;}}else{show('home');renderCards();if(previous!=='home'&&!preserveFocus){const target=returnFocus?.plan?Array.from($('cards').querySelectorAll('[data-plan]')).find(b=>b.dataset.plan===returnFocus.plan):returnFocus?.control?$(returnFocus.control):null;(target||$('home-title')).focus({preventScroll:true});returnFocus=null;}}if(!preserveFocus)window.scrollTo(0,0);}
$('back').onclick=()=>{returnFocus={plan:location.hash.slice(1)};location.hash='';};$('new-plan').onclick=()=>openEditor();$('search').oninput=renderCards;$('category-filter').onchange=renderCards;
$('language').onclick=()=>{lang=ar()?'en':'ar';try{localStorage.setItem(LANG_KEY,lang);}catch{}applyLanguage();renderStorage();$('status').textContent=unsaved?tr('Changes are available for this session only.'):'';if(!$('editor').classList.contains('hidden')){$('editor-title').textContent=tr(editing?'Edit plan':'New plan');$('form-error').textContent='';}else{route({preserveFocus:true});$('language').focus({preventScroll:true});}};
window.addEventListener('hashchange',route);window.addEventListener('beforeunload',e=>{if(draftDirty||unsaved){e.preventDefault();e.returnValue='';}});applyLanguage();plans=load();if(snapshot.state==='ready')save();route();