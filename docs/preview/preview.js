// Documentation-only storyboard. All plan data lives in this page's memory.
const root = document.documentElement
const screenArea = document.querySelector('#screen')
const slider = document.querySelector('#switch')
const theme = document.querySelector('#theme')
const syncLabel = document.querySelector('#sync')
const params = new URLSearchParams(location.search)
function preference(key, fallback) {
  try { return localStorage.getItem('plans-preview-' + key) || fallback }
  catch { return fallback }
}
function remember(key, value) {
  try { localStorage.setItem('plans-preview-' + key, value) } catch {}
}
let lang = params.get('lang') || preference('language', 'en')
let dark = (params.get('theme') || preference('theme', 'light')) === 'dark'
const t = (en, ar) => lang === 'ar' ? ar : en
const label = value => Array.isArray(value) ? t(...value) : value
const num = value => value.toLocaleString(t('en', 'ar-EG'))
const percent = value => new Intl.NumberFormat(t('en', 'ar-EG'), {style:'percent'}).format(value)
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icon = (name, size = 18) => `<svg aria-hidden="true" class="icon i-${name}" width="${size}" height="${size}" viewBox="0 0 24 24"><use href="#i-${name}"/></svg>`
const task = (title, ar, done = false, href = '') => ({title:[title,ar],done,href})
const course = (title, ar, done, slug) => task(title, ar, done, 'https://academy.openai.com/public/courses/' + slug)
const ai = {
  id:'ai', link:'https://academy.openai.com/pages/courses', icon:'brain-circuit', category:'learning',
  title:['AI Learning Roadmap','خطة تعلّم الذكاء الاصطناعي'],
  description:['Build practical AI skills, from the basics to designing intelligent applications.','اكتسب مهارات عملية في الذكاء الاصطناعي، من الأساسيات إلى تصميم تطبيقات ذكية.'],
  duration:['5 weeks','٥ أسابيع'],
  phases:[
    {title:['AI Foundations','أساسيات الذكاء الاصطناعي'], time:['Week 1','الأسبوع الأول'], tasks:[
      course('AI Foundations','أساسيات الذكاء الاصطناعي',true,'ai-foundations-dnq5w'),
      course('Applied AI Foundations','تطبيقات الذكاء الاصطناعي',true,'applied-ai-foundations-szsmv'),
      course('Agents and Workflows','الوكلاء وسير العمل',true,'agents-and-workflows-y0qoc')]},
    {title:['AI Software Development','تطوير البرمجيات بالذكاء الاصطناعي'], time:['Week 2','الأسبوع الثاني'],
     practice:['Use Codex to review a small change, then write a test for one issue it finds.','استخدم Codex لمراجعة تعديل صغير، ثم اكتب اختبارًا لإحدى المشكلات التي يكتشفها.'],
     tasks:[
      course('Get Started with Codex','ابدأ مع Codex',true,'get-started-with-codex-jkhsq'),
      course('Extend Codex Workflows','وسّع نطاق عملك باستخدام Codex',false,'extend-codex-workflows-4e61p'),
      course('Scale Codex Across Governed Teams and Systems','استخدام Codex على نطاق واسع ضمن فرق وأنظمة تخضع للحوكمة',false,'scale-codex-across-teams-and-systems-jr83a')]},
    {title:['AI Application Engineering','هندسة تطبيقات الذكاء الاصطناعي'],time:['Weeks 3–4','الأسبوعان الثالث والرابع'],tasks:[
      course('Scope AI Solutions','حدّد نطاق الحلول الذكية',false,'scope-ai-solutions-kjplw'),
      course('Evaluate AI Applications','تقييم تطبيقات الذكاء الاصطناعي',false,'evaluate-ai-applications-pxds7'),
      course('Design and Build Agentic Systems','تصميم أنظمة الوكلاء وبناؤها',false,'design-and-build-agentic-systems-k5uke'),
      course('Build with Retrieval-Augmented Generation','البناء باستخدام التوليد المعزّز بالاسترجاع',false,'build-with-retrieval-augmented-generation-2v6xg'),
      course('Optimize AI Application Performance','تحسين أداء التطبيقات الذكية',false,'optimize-ai-application-performance-1k50h')]},
    {title:['AI Leadership','القيادة في الذكاء الاصطناعي'],time:['Week 5','الأسبوع الخامس'],tasks:[
      course('AI Leadership','القيادة في الذكاء الاصطناعي',false,'ai-leadership-kaf7k')]}
  ]
}
const plans = [ai, {
  id:'twf',icon:'layers',category:'learning',
  title:['Next.js Mastery Through TWF','إتقان Next.js من خلال TWF'],
  description:['Learn Next.js by tracing real routes, data flows and rendering patterns in TWF.','تعلّم Next.js من خلال تتبّع المسارات وتدفّق البيانات وطرق العرض في مشروع TWF.'],
  duration:['14 weeks','١٤ أسبوعًا'],
  phases:[['Routing','المسارات'],['Server Components','مكوّنات الخادم'],['Loading UI','واجهات التحميل'],['Data fetching','جلب البيانات'],['Mutations','تعديل البيانات'],['Caching','التخزين المؤقت'],['Errors','الأخطاء'],['Authentication','المصادقة'],['Metadata','البيانات الوصفية'],['Images','الصور'],['Forms','النماذج'],['Testing','الاختبارات'],['Performance','الأداء'],['Deployment','النشر']].map((title,i)=>({
    title, time:['Week '+(i+1),'الأسبوع '+(i+1).toLocaleString('ar-EG')],
    tasks:[['Read the documentation','اقرأ التوثيق'],['Trace the implementation in TWF','تتبّع التنفيذ في TWF'],['Build an example','أنشئ مثالًا'],['Test an edge case','اختبر حالة استثنائية'],['Record what you learned','دوّن ما تعلّمته']].map(([en,ar],j)=>task(en,ar,i*5+j<14))
  }))
}, {
  id:'design', icon:'pen-tool', category:'work',
  title:['Product Design Sprint','ورشة تصميم المنتج'],
  description:['Turn research into a clickable prototype and test it with real users.','حوّل نتائج البحث إلى نموذج تفاعلي واختبره مع مستخدمين فعليين.'],
  duration:['1 week','أسبوع واحد'],
  phases:[{title:['Research','البحث'],tasks:[task('Interview users','قابل المستخدمين',true),task('Map the journey','ارسم رحلة المستخدم',true)]},
    {title:['Prototype','النموذج الأولي'],tasks:[task('Sketch flows','ارسم مسارات الاستخدام',true),task('Build prototype','أنشئ النموذج',true)]},
    {title:['Review','المراجعة'],tasks:[task('Test with users','اختبر مع المستخدمين',true),task('Share results','شارك النتائج',true)]}]
}]
const categories = {learning:['Learning','تعلّم'],work:['Work','عمل'],personal:['Personal','شخصي']}
let selected = ai
let draft
let filter = 'all'
let category = ''
let query = ''
let editSection = -1
let collapsed = new Set()
const stats = plan => {
  const tasks = plan.phases.flatMap(p=>p.tasks)
  const done = tasks.filter(row=>row.done).length
  return {done,total:tasks.length,ratio:done/tasks.length,next:tasks.find(row=>!row.done)}
}
function countText(plan) {
  const {done,total} = stats(plan)
  const unit = plan.id==='ai' ? t('courses','دورة') : t('tasks','مهمة')
  return t(`${done} of ${total} ${unit}`,`${num(done)} من ${num(total)} ${unit}`)
}
function progress(plan) {
  const {ratio} = stats(plan)
  return `<div class="meter" role="progressbar" aria-label="${t('Progress','التقدّم')}" aria-valuenow="${Math.round(ratio*100)}"><span style="width:${ratio*100}%"></span></div>`
}
function badge(plan) {
  return `<span class="badge ${plan.icon}">${icon(plan.icon,23)}</span>`
}
function home() {
  const active = plans.find(p=>stats(p).next && stats(p).done)
  return `<div class="heading">
    <h1>${t('My plans','خططي')}</h1>
    <a href="#new" class="btn primary">${icon('plus')}${t('New plan','خطة جديدة')}</a>
  </div>
  ${active ? `<section class="feature">
    <img src="ascent.svg" alt="">
    <div class="resume">
      <div class="eyebrow">${icon('book-open',17)}${t('Continue learning','تابع التعلّم')}</div>
      <h2>${esc(label(active.title))}</h2>
      <p>${t('Up next','التالي')} · <bdi>${esc(label(stats(active).next.title))}</bdi></p>
      <a href="#roadmap/${active.id}" class="btn primary">${t('Resume','متابعة')}${icon('arrow-right')}</a>
    </div>
  </section>` : ''}
  <div class="library">
    <div class="tabs" role="group" aria-label="${t('Status','الحالة')}">
      ${[['all','All plans','كل الخطط'],['active','In progress','قيد التنفيذ'],['done','Completed','مكتملة']].map(([id,en,ar])=>
        `<button data-filter="${id}" aria-pressed="${filter===id}">${t(en,ar)}${id==='all'?` <span>${num(plans.length)}</span>`:''}</button>`).join('')}
    </div>
    <div class="tools">
      <label class="search">${icon('search',17)}<input type="search" id="search" value="${esc(query)}" aria-label="${t('Search plans','البحث في الخطط')}" placeholder="${t('Search plans','ابحث في الخطط')}"></label>
      <label class="filter ${category?'filtered':''}">${icon('list-filter',20)}
        <select id="category" aria-label="${t('Filter by category','تصفية حسب الفئة')}"><option value="">${t('All categories','كل الفئات')}</option>${options(category)}</select>
      </label>
    </div>
  </div>
  <div id="cards">${cards()}</div>`
}
function options(current) {
  return Object.entries(categories).map(([key,name])=>`<option value="${key}" ${key===current?'selected':''}>${label(name)}</option>`).join('')
}
function cards() {
  return plans.filter(plan=>{
    const {ratio} = stats(plan)
    if (filter==='done' && ratio<1 || filter==='active' && (!ratio || ratio===1)) return false
    return (!category || plan.category===category) && [plan.title,plan.description].flat().join(' ').toLowerCase().includes(query.trim().toLowerCase())
  }).map(plan=>{
    const {ratio} = stats(plan)
    return `<a class="card" href="#roadmap/${plan.id}">
      <div class="card-top">${badge(plan)}<span>${esc(label(categories[plan.category]))}</span>${icon('arrow-right',19)}</div>
      <h2 dir="auto">${esc(label(plan.title))}</h2>
      <p dir="auto">${esc(label(plan.description))}</p>
      <div class="meta">${icon('clock',15)}${esc(label(plan.duration))}<i></i>${icon('layers',16)}${t(plan.phases.length+' phases',num(plan.phases.length)+' '+(plan.phases.length>10?'مرحلة':'مراحل'))}</div>
      <div class="numbers"><span>${countText(plan)}</span><strong class="${ratio===1?'success':''}">${ratio===1?icon('circle-check',16):''}<bdi>${percent(ratio)}</bdi></strong></div>
      ${progress(plan)}
    </a>`
  }).join('') || `<div class="empty">${t('No matching plans','لا توجد خطط مطابقة')} <button class="quiet" data-action="clear">${t('Clear filters','مسح الفلاتر')}</button></div>`
}
function back(href, title) {
  return `<a class="back" href="#${href}">${icon('arrow-left',17)}${title}</a>`
}
function roadmap() {
  const {ratio} = stats(selected)
  return `${back('home',t('My plans','خططي'))}
  <div class="heading detail">
    <div class="identity">${badge(selected)}<h1 dir="auto">${esc(label(selected.title))}</h1></div>
    <a class="btn" href="#editor/${selected.id}">${icon('pencil',16)}${t('Edit plan','تعديل الخطة')}</a>
  </div>
  <div class="columns">
    <aside>
      <div class="summary">
        <div class="numbers"><strong>${t('Your progress','تقدّمك')}</strong><bdi>${percent(ratio)}</bdi></div>
        ${progress(selected)}
        <p>${countText(selected)}</p>
      </div>
      <nav aria-label="${t('Plan outline','مراحل الخطة')}">
        <h2 class="eyebrow">${t('Phases','المراحل')}</h2>
        ${selected.phases.map((phase,i)=>`<button data-jump="${i}" class="${collapsed.has(i)?'':'chosen'}">
          ${step(phase,i)}<bdi>${esc(label(phase.title))}</bdi></button>`).join('')}
      </nav>
    </aside>
    <div class="phases">
      ${selected.phases.map((phase,i)=>{
        const open = !collapsed.has(i)
        return `<section class="phase" id="phase-${i}">
          <h2><button data-phase="${i}" aria-expanded="${open}" aria-controls="rows-${i}">
            ${step(phase,i)}
            <span><small>${t('Phase','المرحلة')} ${num(i+1)}${phase.time?' · '+esc(label(phase.time)):''}</small>
            <bdi>${esc(label(phase.title))}</bdi></span>
            <bdi class="fraction">${num(phase.tasks.filter(task=>task.done).length)}/${num(phase.tasks.length)}</bdi>${icon('chevron-down')}
          </button></h2>
          <div id="rows-${i}" ${open?'':'hidden'}>
          ${phase.tasks.map((task,j)=>`<div class="task">
            <label><input type="checkbox" data-row="${i}-${j}" ${task.done?'checked':''}>
              <span><bdi>${esc(label(task.title))}</bdi>${lang==='ar' && task.href && Array.isArray(task.title)?`<small><bdi>${esc(task.title[0])}</bdi></small>`:''}</span>
            </label>
            ${task.href?`<a class="resource" href="${esc(task.href)}" target="_blank" rel="noreferrer" aria-label="${t('Open course','افتح الدورة')} ${esc(label(task.title))}">${icon('arrow-up-right',19)}</a>`:''}
          </div>`).join('')}
          ${phase.practice?`<div class="practice">${icon('target',20)}<div><strong>${t('Practice','تطبيق عملي')}</strong><p>${esc(label(phase.practice))}</p></div></div>`:''}
          </div>
        </section>`
      }).join('')}
    </div>
  </div>`
}
function step(phase,i) {
  return phase.tasks.every(row=>row.done) ? `<span class="step completed">${icon('check',16)}</span>` : `<span class="step">${num(i+1)}</span>`
}
function field(key, title, value, rows=0) {
  if(key==='title' || key.startsWith('task'))rows=1
  const attrs = `data-field="${key}" dir="auto" ${key==='title' || key==='description' || key.startsWith('task')?'required':''}`
  const content = esc(label(value))
  return `<label class="field"><span>${title}</span>${rows?`<textarea ${attrs} rows="${rows}">${content}</textarea>`:`<input ${attrs} value="${content}">`}</label>`
}
function editor() {
  const phase = draft.phases[editSection]
  const dest = draft.id ? 'roadmap/'+draft.id : 'home'
  const details = t('Plan details','تفاصيل الخطة')
  const sections = [details,...draft.phases.map(p=>label(p.title))]
  return `${back(dest,draft.id?t('Back to roadmap','العودة إلى المسار'):t('My plans','خططي'))}
    <div class="heading detail">
      <h1>${draft.id?t('Edit plan','تعديل الخطة'):t('New plan','خطة جديدة')}</h1>
      <div class="actions">
        <a class="btn cancel" href="#${dest}">${t('Cancel','إلغاء')}</a>
        <button type="submit" class="btn primary" form="plan-form">${icon('check')}${t('Save plan','حفظ الخطة')}</button>
      </div>
    </div>
    <div class="columns edit">
      <aside>
        <nav aria-label="${t('Plan outline','أقسام الخطة')}">
          ${sections.map((name,i)=>`${i===1?`<h2 class="eyebrow">${t('Phases','المراحل')}</h2>`:''}
            <button class="${editSection===i-1?'chosen':''}" data-edit="${i-1}">
              ${i?`<span class="step">${num(i)}</span>`:icon('notebook-pen',20)}<bdi>${esc(name)}</bdi>
            </button>`).join('')}
          <button class="add" data-action="addPhase">${icon('plus')}${t('Add phase','إضافة مرحلة')}</button>
        </nav>
        <select id="sections" aria-label="${t('Plan section','قسم الخطة')}">
          ${sections.map((name,i)=>`<option value="${i-1}" ${i-1===editSection?'selected':''}>${i?num(i)+' · ':''}${esc(name)}</option>`).join('')}
          <option value="add">${t('Add phase','إضافة مرحلة')}</option>
        </select>
      </aside>
      <form id="plan-form">
        <h2>${phase?t('Phase ','المرحلة ')+num(editSection+1):details}</h2>
        ${phase?`
          ${field('title',t('Phase title','عنوان المرحلة'),phase.title)}
          ${field('time',t('Timing','التوقيت'),phase.time||'')}
          <div class="tasks-heading"><h3>${t('Tasks','المهام')}</h3>
          <button type="button" class="quiet" data-action="addTask">${icon('plus')}${t('Add task','إضافة مهمة')}</button></div>
          ${phase.tasks.map((task,i)=>field('task'+i,t('Task ','المهمة ')+num(i+1),task.title)).join('')}
          ${field('practice',t('Practice','تطبيق عملي'),phase.practice||'',2)}`:`
          ${field('title',t('Plan title','عنوان الخطة'),draft.title)}
          ${field('description',t('Description','الوصف'),draft.description,3)}
          <div class="pair">
            <label class="field"><span>${t('Category','الفئة')}</span><select data-field="category">${options(draft.category)}</select></label>
            ${field('duration',t('Duration','المدة'),draft.duration)}
          </div>
          ${field('link',t('Resource URL','رابط المصدر'),draft.link||'',1)}
        `}
        <div class="form-end">
          <button type="button" class="quiet" data-edit="${editSection+1}" ${editSection===draft.phases.length-1?'hidden':''}>
            ${t('Next phase','المرحلة التالية')}${icon('arrow-right',17)}
          </button>
        </div>
      </form>
    </div>`
}
function render() {
  root.lang = lang
  root.dir = t('ltr','rtl')
  root.dataset.theme = dark?'dark':'light'
  slider.setAttribute('aria-label',t('Language','اللغة'))
  slider.querySelectorAll('button').forEach(button=>{
    button.setAttribute('aria-pressed',String(button.dataset.lang===lang))
  })
  theme.innerHTML = icon(dark?'sun':'moon',19)
  theme.setAttribute('aria-label',dark?t('Light theme','المظهر الفاتح'):t('Dark theme','المظهر الداكن'))
  syncLabel.innerHTML = icon('cloud-check',18)+`<span>${t('Synced','تمت المزامنة')}</span>`
  const view = location.hash.slice(1).split('/')[0]
  screenArea.innerHTML = view==='editor' || view==='new'?editor():view==='roadmap'?roadmap():home()
  screenArea.className = view==='home' || !view?'wrap home':'wrap inner'
}
function navigate() {
  const [view,id] = location.hash.slice(1).split('/')
  selected = plans.find(plan=>plan.id===id) || ai
  const current = selected.phases.findIndex(phase=>phase.tasks.some(task=>!task.done))
  collapsed = new Set(selected.phases.map((_,i)=>i).filter(i=>i!==Math.max(0,current)))
  if (view==='editor' || view==='new') {
    editSection = -1
    draft = view==='new'?{title:'',description:'',duration:'',link:'',category:'learning',phases:[newPhase()]}:structuredClone(selected)
  }
  render()
  window.scrollTo(0,0)
  const heading = screenArea.querySelector('h1')
  heading.tabIndex = -1
  heading.focus({preventScroll:true})
}
function newPhase() {
  return {title:['New phase','مرحلة جديدة'],time:'',tasks:[task('New task','مهمة جديدة')]}
}
function selectSection(index) {
  editSection = index
  render()
  screenArea.querySelector('[data-field]').focus({preventScroll:true})
}
function addPhase() {
  draft.phases.push(newPhase())
  selectSection(draft.phases.length-1)
}
screenArea.addEventListener('input',({target})=>{
  if(target.id==='search') {
    query=target.value
    document.querySelector('#cards').innerHTML=cards()
  }
  const key=target.dataset.field
  if(!key)return
  const record = draft.phases[editSection] || draft
  if(key.startsWith('task')) record.tasks[Number(key.slice(4))].title=target.value
  else record[key]=target.value
})
screenArea.addEventListener('change',({target})=>{
  if(target.id==='category') {
    category=target.value
    render()
    document.querySelector('#category').focus()
  }
  if(target.id==='sections') target.value==='add'?addPhase():selectSection(Number(target.value))
  if(target.dataset.row) {
    const [i,j]=target.dataset.row.split('-')
    selected.phases[i].tasks[j].done=target.checked
    render()
    document.querySelector(`[data-row="${i}-${j}"]`).focus({preventScroll:true})
  }
})
screenArea.addEventListener('submit',event=>{
  event.preventDefault()
  if(!label(draft.title).trim() || !label(draft.description).trim())return selectSection(-1)
  const invalid=draft.phases.findIndex(phase=>!label(phase.title).trim() || phase.tasks.some(task=>!label(task.title).trim()))
  if(invalid>=0)return selectSection(invalid)
  if(!draft.id){
    draft.id='preview-'+plans.length
    draft.icon='book-open'
    plans.push(draft)
  }else Object.assign(selected,draft)
  location.hash='roadmap/'+draft.id
})
screenArea.addEventListener('click',event=>{
  const btn=event.target.closest('button')
  if(!btn)return
  const {filter:status,phase,jump,edit,action}=btn.dataset
  if(status || action==='clear') {
    filter=status||'all'
    if(!status)query=category=''
    render()
    document.querySelector(`[data-filter="${filter}"]`).focus({preventScroll:true})
  }
  if(phase!==undefined || jump!==undefined) {
    const i=Number(phase??jump)
    if(phase!==undefined && !collapsed.has(i)) collapsed.add(i)
    else collapsed.delete(i)
    render()
    const control=document.querySelector(`[data-phase="${i}"]`)
    control.focus({preventScroll:true})
    if(jump!==undefined)control.scrollIntoView({block:'nearest'})
  }
  if(edit!==undefined)selectSection(Number(edit))
  if(action==='addPhase')addPhase()
  if(action==='addTask'){
    draft.phases[editSection].tasks.push(task('New task','مهمة جديدة'))
    render()
    const inputs=screenArea.querySelectorAll('[data-field^="task"]')
    inputs[inputs.length-1].select()
  }
})
function choose(next,keyboard=false) {
  if(next!==lang) {
    slider.classList.add('interactive')
    lang=next
    remember('language',lang)
    clearOverride('lang')
    render()
  }
  if(keyboard)slider.querySelector('[data-lang="'+next+'"]').focus()
}
slider.addEventListener('keydown',event=>{
  if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {
    event.preventDefault()
    choose(['ArrowLeft','Home'].includes(event.key)?'en':'ar',true)
  }
})
let drag=null
let lastDrag=-Infinity
slider.addEventListener('click',event=>{
  if(event.detail && performance.now()-lastDrag<400)return
  const button=event.target.closest('button')
  if(button)choose(button.dataset.lang,!event.detail)
})
slider.addEventListener('pointerdown',event=>{
  if(event.isPrimary && event.button===0)drag={id:event.pointerId,x:event.clientX,y:event.clientY}
})
slider.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId)return
  const dx=event.clientX-drag.x
  if(!drag.active) {
    if(Math.abs(event.clientY-drag.y)>Math.abs(dx))return cancelDrag()
    if(Math.abs(dx)<5)return
    drag.active=true
    slider.setPointerCapture(drag.id)
  }
  const travel=slider.querySelector('button').offsetWidth
  drag.offset=Math.max(0,Math.min(travel,(lang==='ar'?travel:0)+dx))
  slider.style.setProperty('--drag',drag.offset+'px')
})
function cancelDrag() {
  slider.style.removeProperty('--drag')
  drag=null
}
slider.addEventListener('pointerup',event=>{
  if(drag?.id!==event.pointerId)return
  if(drag.active) {
    lastDrag=performance.now()
    choose(drag.offset>=slider.querySelector('button').offsetWidth/2?'ar':'en')
  }
  cancelDrag()
})
slider.addEventListener('pointercancel',cancelDrag)
slider.addEventListener('lostpointercapture',event=>{if(event.target===slider)cancelDrag()})
function clearOverride(name) {
  if(!params.has(name))return
  const url=new URL(location.href)
  url.searchParams.delete(name)
  history.replaceState(null,'',url)
}
theme.onclick=()=>{
  dark=!dark
  remember('theme',dark?'dark':'light')
  clearOverride('theme')
  render()
}
window.addEventListener('hashchange',navigate)
navigate()
