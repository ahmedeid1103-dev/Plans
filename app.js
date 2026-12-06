'use strict';
const KEY = 'plans-app-v1';
const $ = id => document.getElementById(id);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const E = escapeHTML;
const LANG_KEY = 'plans-language-v1';
let lang='en'; try{if(localStorage.getItem(LANG_KEY)==='ar')lang='ar';}catch{}
const tr = value => lang==='ar'?(window.PLAN_UI_AR[value]??value):value;
const seedText = value => lang==='ar'?(window.PLAN_SEED_AR[value]??tr(value)):value;
const ar = () => lang==='ar';
const categoryText = value => tr(value);
const formatDuration = p => p.duration ? seedText(p.duration) : ar()? `${p.phases.length} مراحل`:`${p.phases.length} phases`;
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
function applyLanguage(){document.documentElement.lang=lang;document.documentElement.dir=ar()?'rtl':'ltr';$('language-label').textContent=ar()?'English':'العربية';$('language').lang=ar()?'en':'ar';$('language').setAttribute('aria-label',ar()?'التبديل إلى الإنجليزية':'Switch to Arabic');translateUI(document.body);}

const uid = () => globalThis.crypto?.randomUUID?.() || `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const icons = Object.freeze({
  ai:'<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="10" y="10" width="4" height="4" rx=".5"/><path d="M9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3"/>',
  Learning:'<path d="M12 7c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1V6c-3-1-6-1-9 1zm0 0v13"/>',
  Work:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',
  Personal:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  default:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>'
});
const planIcon=p=>p.id==='ai'?icons.ai:Object.hasOwn(icons,p.category)?icons[p.category]:icons.default;
const safeURL = value => {if(!value)return '';try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)?u.href:'';}catch{return '';}};
const seed = () => window.PLAN_SEEDS.map(p=>({...p,phases:p.phases.map((ph,i)=>({...ph,id:`${p.id}-phase-${i}`,tasks:ph.tasks.map((t,j)=>({id:`${p.id}-task-${i}-${j}`,title:t[0],description:t[1],done:false}))}))}));
let plans, storageOK=true, editing=null, returnHash='', draftDirty=false;
function validate(data){
  if(!Array.isArray(data)||data.length>500)throw Error('Invalid plans list.');
  const ids=new Set();const str=(v,max,required=false)=>{if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('Invalid text field.');return v.trim();};
  const id=v=>{const k=str(v,160,true);if(!/^[a-zA-Z0-9_-]+$/.test(k)||ids.has(k))throw Error('Invalid or duplicate identifier.');ids.add(k);return k;};
  return data.map(p=>{if(!p||!Array.isArray(p.phases)||p.phases.length<1||p.phases.length>100)throw Error('Invalid phases.');const link=str(p.link??'',1000);if(link&&!safeURL(link))throw Error('Only HTTP or HTTPS resource links are supported.');return {id:id(p.id),title:str(p.title,120,true),category:str(p.category,40,true),description:str(p.description,280,true),intro:str(p.intro??'',1500),duration:str(p.duration??'',60),link:safeURL(link),unit:p.unit==='courses'?'courses':'tasks',phases:p.phases.map(ph=>{if(!ph||!Array.isArray(ph.tasks)||!ph.tasks.length||ph.tasks.length>200)throw Error('Invalid tasks.');return {id:id(ph.id),title:str(ph.title,120,true),time:str(ph.time??'',100),practice:str(ph.practice??'',1000),tasks:ph.tasks.map(t=>({id:id(t.id),title:str(t.title,240,true),description:str(t.description??'',500),done:t.done===true}))};})};});
}
function notify(message){$('status').textContent=tr(message);}
function load(){try{const raw=localStorage.getItem(KEY);if(raw){try{const data=JSON.parse(raw);if(data.version!==1)throw Error('Unsupported version');return validate(data.plans).filter(p=>p.id!=='work'&&p.id!=='personal');}catch{storageOK=false;notify('Saved data could not be read. The original data has not been overwritten.');return seed();}}const list=seed();try{const old=JSON.parse(localStorage.getItem('plans-preview-v1')||'{}');list.forEach(p=>p.phases.forEach((ph,i)=>ph.tasks.forEach((t,j)=>t.done=old[`${p.id}-${i}-${j}`]===true)));}catch{}return validate(list);}catch{storageOK=false;return seed();}}
function save(){if(storageOK){try{localStorage.setItem(KEY,JSON.stringify({version:1,plans}));}catch{storageOK=false;}}$('storage-warning').classList.toggle('hidden',storageOK);}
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
  filter.classList.toggle('hidden',categories.length<=1);
  const q=$('search').value.trim().toLowerCase(), c=filter.value;
  const list=plans.filter(p=>(!c||p.category===c)&&`${p.title} ${seedText(p.title)} ${p.description} ${seedText(p.description)} ${p.category} ${categoryText(p.category)} ${p.phases.flatMap(ph=>[ph.title,seedText(ph.title),...ph.tasks.flatMap(t=>[t.title,seedText(t.title)])]).join(' ')}`.toLowerCase().includes(q));
  $('count').textContent=ar()?(list.length===plans.length?(list.length===1?'خطة واحدة':`${list.length} خطة`):`${list.length} من ${plans.length} خطة`):(list.length===plans.length?`${list.length} ${list.length===1?'plan':'plans'}`:`${list.length} of ${plans.length} plans`);
  $('cards').innerHTML=list.length?list.map(p=>`<button type="button" class="plan" data-plan="${E(p.id)}" data-category="${E(p.category)}" aria-label="${ar()?'فتح':'Open'} ${E(seedText(p.title))}">
    <div class="card-top"><span class="symbol"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${planIcon(p)}</svg></span><span class="tag">${E(categoryText(p.category))}</span></div>
    <div class="card-copy"><h3 data-content dir="auto">${E(seedText(p.title))}</h3><p data-content dir="auto">${E(seedText(p.description))}</p></div>
    <div class="card-meta"><span><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>${E(formatDuration(p))}</span></span><span><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5" y="4" width="14" height="16" rx="2"/><path d="m8 10 2 2 4-4M8 16h8"/></svg><span>${doneCount(p)}/${taskCount(p)} ${E(tr(p.unit))}</span></span></div>
    <div class="card-footer"><div class="card-progress-group"><div class="card-progress" aria-hidden="true"><span style="width:${pct(p)}%"></span></div><span class="card-percent" aria-label="${E(tr('Plan completion'))}">${pct(p)}%</span></div><span class="arrow" aria-hidden="true"><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m9 18 6-6-6-6"/></svg></span></div>
  </button>`).join(''):`<div class="empty">${tr(plans.length?'No plans match your search.':'No plans yet. Create your first plan.')}</div>`;
  $('cards').querySelectorAll('[data-plan]').forEach(b=>b.onclick=()=>{location.hash=b.dataset.plan;});
}
function updateProgress(p){$('pct').textContent=pct(p)+'%';$('fill').style.transform='scaleX('+pct(p)/100+')';$('track').setAttribute('aria-valuenow',pct(p));$('progress-text').textContent=ar()?`تم إنجاز ${doneCount(p)} من ${taskCount(p)} ${tr(p.unit)}`:`${doneCount(p)} of ${taskCount(p)} ${p.unit} completed`;$('storage-note').textContent=tr(storageOK?'Progress is saved on this device.':'Changes are available for this session only.');}
function renderDetail(p){show('detail');$('detail-content').innerHTML=`<div class="detail-head"><div><p class="eyebrow">${E(categoryText(p.category))} · ${E(formatDuration(p))}</p><h1 class="detail-title" id="detail-title" tabindex="-1" data-content dir="auto">${E(seedText(p.title))}</h1><p class="intro" data-content dir="auto">${E(seedText(p.intro||p.description))}</p></div><div class="actions"><button class="btn" id="edit-plan">Edit</button><button class="btn" id="duplicate-plan">Duplicate</button><button class="btn danger" id="delete-plan">Delete</button></div></div><div class="detail-layout"><div>${p.phases.map((ph,i)=>`<article class="panel"><span class="phase-number">${tr('Phase')} ${String(i+1).padStart(2,'0')}</span><h2 data-content dir="auto">${E(seedText(ph.title))}</h2><p class="phase-desc" data-content dir="auto">${E(seedText(ph.time))}</p>${ph.tasks.map(t=>`<label class="task"><input type="checkbox" data-task="${E(t.id)}" ${t.done?'checked':''}><span><strong data-content dir="auto">${E(seedText(t.title))}</strong>${ar()&&p.unit==='courses'&&seedText(t.title)!==t.title?`<small data-content dir="ltr" class="course-original">${E(t.title)}</small>`:''}<small data-content dir="auto">${E(seedText(t.description))}</small></span></label>`).join('')}${ph.practice?`<div class="practice"><strong>Practice:</strong> <span data-content dir="auto">${E(seedText(ph.practice))}</span></div>`:''}</article>`).join('')}</div><aside class="side"><div class="panel"><p class="eyebrow">Your progress</p><div class="progress-number" id="pct"></div><div class="progress-track" id="track" role="progressbar" aria-label="Plan completion" aria-valuemin="0" aria-valuemax="100"><div class="progress-fill" id="fill"></div></div><p class="meta" id="progress-text" aria-live="polite"></p><p class="note" id="storage-note"></p><button class="reset" id="reset">Reset progress</button></div>${p.id==='ai'?`<div class="panel"><p class="eyebrow">Daily routine</p><h2>90 minutes</h2><div class="routine"><span>Study</span><strong>30 min</strong></div><div class="routine"><span>Practice</span><strong>45 min</strong></div><div class="routine"><span>Review</span><strong>15 min</strong></div><p class="note">Suggested learning sequence, not an official five-week program. Check the Academy for current course availability.</p></div>`:''}${safeURL(p.link)?`<div class="panel"><p class="eyebrow">Resource</p><a class="link" href="${E(safeURL(p.link))}" target="_blank" rel="noopener noreferrer">${p.id==='ai'?'OpenAI Academy':tr('Open resource')} ↗</a></div>`:''}</aside></div>`;updateProgress(p);$('detail-content').querySelectorAll('[data-task]').forEach(input=>input.onchange=()=>{const task=p.phases.flatMap(ph=>ph.tasks).find(t=>t.id===input.dataset.task);task.done=input.checked;save();updateProgress(p);});$('reset').onclick=()=>{if(ask('Reset all progress for this plan?')){p.phases.forEach(ph=>ph.tasks.forEach(t=>t.done=false));save();renderDetail(p);notify('Progress reset.');}};$('edit-plan').onclick=()=>openEditor(p);$('duplicate-plan').onclick=()=>{const copy=JSON.parse(JSON.stringify(p));copy.id=uid();copy.title=(p.title.slice(0,112)+(ar()?' (نسخة)':' (copy)'));copy.phases.forEach(ph=>{ph.id=uid();ph.tasks.forEach(t=>{t.id=uid();t.done=false;});});plans.push(copy);save();location.hash=copy.id;notify('Plan duplicated.');};$('delete-plan').onclick=()=>{if(confirm(ar()?`هل تريد حذف «${seedText(p.title)}» وتقدمها؟`:`Delete “${p.title}” and its progress?`)){plans=plans.filter(x=>x.id!==p.id);save();location.hash='';notify('Plan deleted.');}};translateUI($('detail-content'));$('detail-title').focus({preventScroll:true});}
function taskRow(t={id:uid(),title:'',description:'',done:false}){const row=document.createElement('div');row.className='task-editor';row.dataset.id=t.id;row.dataset.done=String(t.done);row.innerHTML=`<input class="field task-title" aria-label="Task title" placeholder="Task title" required maxlength="240" value="${E(t.title)}"><input class="field task-description" aria-label="Task description" placeholder="Description (optional)" maxlength="500" value="${E(t.description)}"><button type="button" class="btn danger remove-task" aria-label="Remove task">×</button>`;row.querySelector('button').onclick=()=>{if(row.parentElement.children.length>1){row.remove();draftDirty=true;}else notify('Each phase needs at least one task.');};translateUI(row);return row;}
function addPhase(ph={id:uid(),title:'',time:'',practice:'',tasks:[{id:uid(),title:'',description:'',done:false}]}){const el=document.createElement('div');el.className='editor-phase';el.dataset.id=ph.id;el.innerHTML=`<div class="phase-head"><h3>Phase</h3><button class="btn danger remove-phase" type="button">Remove phase</button></div><div class="form-grid"><label class="form-field">Phase title<input class="field phase-title" required maxlength="120" value="${E(ph.title)}"></label><label class="form-field">Timing<input class="field phase-time" maxlength="100" value="${E(ph.time)}" placeholder="Week 1"></label><label class="form-field wide">Practice (optional)<textarea class="phase-practice" maxlength="1000" rows="2">${E(ph.practice)}</textarea></label></div><div class="task-list"></div><button type="button" class="btn add-task">+ Add task</button>`;const list=el.querySelector('.task-list');ph.tasks.forEach(t=>list.append(taskRow(t)));el.querySelector('.add-task').onclick=()=>{list.append(taskRow());draftDirty=true;list.lastElementChild.querySelector('input').focus();};el.querySelector('.remove-phase').onclick=()=>{if($('phase-list').children.length>1){el.remove();draftDirty=true;}else notify('A plan needs at least one phase.');};$('phase-list').append(el);translateUI(el);}
function openEditor(p){editing=p||null;returnHash=location.hash;draftDirty=false;$('editor-title').textContent=tr(p?'Edit plan':'New plan');$('plan-title').value=p?.title||'';$('plan-category').value=p?.category||'Learning';$('plan-description').value=p?.description||'';$('plan-intro').value=p?.intro||'';$('plan-duration').value=p?.duration||'';$('plan-link').value=p?.link||'';$('phase-list').replaceChildren();$('form-error').textContent='';if(p)p.phases.forEach(addPhase);else addPhase();show('editor');$('editor-title').focus();window.scrollTo(0,0);}
function closeEditor(){if(draftDirty&&!ask('Discard unsaved changes?'))return;draftDirty=false;editing=null;if(location.hash!==returnHash)location.hash=returnHash;route();}
$('plan-form').oninput=()=>{draftDirty=true;};$('add-phase').onclick=()=>{addPhase();draftDirty=true;$('phase-list').lastElementChild.querySelector('input').focus();};$('cancel').onclick=closeEditor;$('cancel-top').onclick=closeEditor;
$('plan-form').onsubmit=e=>{e.preventDefault();const p={id:editing?.id||uid(),title:$('plan-title').value,category:$('plan-category').value,description:$('plan-description').value,intro:$('plan-intro').value,duration:$('plan-duration').value,link:$('plan-link').value,unit:editing?.unit||'tasks',phases:[...$('phase-list').children].map(ph=>({id:ph.dataset.id,title:ph.querySelector('.phase-title').value,time:ph.querySelector('.phase-time').value,practice:ph.querySelector('.phase-practice').value,tasks:[...ph.querySelector('.task-list').children].map(t=>({id:t.dataset.id,title:t.querySelector('.task-title').value,description:t.querySelector('.task-description').value,done:t.dataset.done==='true'}))}))};try{const next=editing?plans.map(x=>x.id===p.id?p:x):[...plans,p];plans=validate(next);save();draftDirty=false;editing=null;notify('Plan saved.');if(location.hash==='#'+p.id)route();else location.hash=p.id;}catch(err){$('form-error').textContent=tr(err.message);}};
function route(){if(!$('editor').classList.contains('hidden')&&draftDirty){if(!ask('Discard unsaved changes?')){history.replaceState(null,'',returnHash||location.pathname+location.search);return;}draftDirty=false;}editing=null;const p=plans.find(x=>x.id===location.hash.slice(1));if(p)renderDetail(p);else{show('home');renderCards();}window.scrollTo(0,0);}
$('back').onclick=()=>{location.hash='';};$('new-plan').onclick=()=>openEditor();$('search').oninput=renderCards;$('category-filter').onchange=renderCards;
$('language').onclick=()=>{lang=ar()?'en':'ar';try{localStorage.setItem(LANG_KEY,lang);}catch{}applyLanguage();$('status').textContent='';if(!$('editor').classList.contains('hidden')){$('editor-title').textContent=tr(editing?'Edit plan':'New plan');$('form-error').textContent='';}else route();};
window.addEventListener('hashchange',route);window.addEventListener('beforeunload',e=>{if(draftDirty){e.preventDefault();e.returnValue='';}});applyLanguage();plans=load();save();route();