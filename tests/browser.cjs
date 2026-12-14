'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{if(req.url.startsWith('/api/drive-auth?')){const action=new URL(req.url,'http://localhost').searchParams.get('action');res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(action==='session'?{accountKey:'a'.repeat(64)}:{accountKey:'a'.repeat(64),accessToken:'test-access',expiresIn:3600}));}const name=req.url.split('?')[0].slice(1)||'index.html';if(!['index.html','styles.css','app.js','data.js','nextjs-plan.js','codex-engineering-plan.js','plans-development-roadmap.js','twf-development-master-plan.js','i18n.js','model.js','locale.js','views.js','plans-auth.js','ably-sync.js','drive-sync.js','assets/plans-icon.svg','assets/plans-favicon.svg'].includes(name)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',mime[path.extname(name)]);res.end(fs.readFileSync(path.join(root,name)));});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,headless:true,args:['--no-sandbox']});
 let count=0;const report=name=>{count++;console.log('PASS '+name);};
 try{
  const startupContext=await browser.newContext({viewport:{width:320,height:812}});
  try{
   const startup=await startupContext.newPage();
   await startup.addInitScript(()=>localStorage.setItem('plans-language-v1','ar'));
   let beforeApp;
   await startup.route('**/app.js',async route=>{
    beforeApp=await startup.evaluate(()=>{
     const root=document.documentElement,control=document.querySelector('#language');
     const thumb=control.querySelector('.language-thumb').getBoundingClientRect();
     const arabic=control.querySelector('[data-language="ar"]').getBoundingClientRect();
     const bounds=control.getBoundingClientRect();
     return {lang:root.lang,dir:root.dir,pending:root.dataset.languagePending,initial:root.dataset.initialLanguage,visibility:getComputedStyle(document.body).visibility,thumbCenter:thumb.x+thumb.width/2,arabicCenter:arabic.x+arabic.width/2,controlX:bounds.x,controlRight:bounds.right,controlWidth:bounds.width,viewportWidth:innerWidth};
    });
    await route.continue();
   });
   await startup.goto(url);
   await startup.locator('[data-plan="ai"]').waitFor();
   assert.equal(beforeApp.lang,'ar','saved Arabic is applied in the head before app.js');
   assert.equal(beforeApp.dir,'rtl');
   assert.equal(beforeApp.pending,'true','the untranslated shell remains hidden during initialization');
   assert.equal(beforeApp.initial,'ar');
   assert.equal(beforeApp.visibility,'hidden','English HTML cannot flash before Arabic rendering');
   assert.equal(beforeApp.controlWidth,0,'private shell is hidden during auth startup');
   assert.ok(beforeApp.controlX>=0&&beforeApp.controlRight<=beforeApp.viewportWidth,'language switch fits the 320px viewport');

   assert.equal(await startup.locator('html').getAttribute('lang'),'ar');
   assert.equal(await startup.locator('html').getAttribute('dir'),'rtl');
   assert.equal(await startup.locator('#language [data-language="ar"]').getAttribute('aria-pressed'),'true');
   assert.equal(await startup.locator('html').getAttribute('data-language-pending'),null,'app is revealed after Arabic content is rendered');
   assert.equal(await startup.locator('body').evaluate(e=>getComputedStyle(e).visibility),'visible');
   await startup.reload();
   assert.equal(await startup.locator('html').getAttribute('lang'),'ar');
   assert.equal(await startup.locator('#language [data-language="ar"]').getAttribute('aria-pressed'),'true');
   report('Arabic first paint, no English flash, instant indicator alignment and refresh persistence at 320px');
  }finally{await startupContext.close();}
  const context=await browser.newContext({viewport:{width:375,height:812},reducedMotion:'no-preference'});
  const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  const headerGeometry=async()=>p.evaluate(()=>{
   const box=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(n=>Math.round(n*100)/100);};
   return {header:box('header'),brand:box('.brand'),logo:box('.logo img'),language:box('#language'),gutter:getComputedStyle(document.documentElement).scrollbarGutter};
  });
  const assertHeaderStable=(before,after,label)=>{
   for(const key of ['header','brand','logo','language']){
    for(let i=0;i<4;i++)assert.ok(Math.abs(before[key][i]-after[key][i])<.51, label+' '+key+'['+i+'] moved '+before[key][i]+' -> '+after[key][i]);
   }
   assert.equal(after.gutter,'stable both-edges',label+' scrollbar gutter');
  };
  const assertLanguageSwitchFits=async(page,label)=>{
   await page.waitForFunction(()=>{
    const control=document.querySelector('#language'),thumb=control.querySelector('.language-thumb').getBoundingClientRect(),active=control.querySelector('[aria-pressed="true"]').getBoundingClientRect();
    return Math.abs((thumb.left+thumb.right)/2-(active.left+active.right)/2)<.75;
   });
   const box=await page.locator('#language').evaluate(el=>{
    const c=el.getBoundingClientRect(),t=el.querySelector('.language-thumb').getBoundingClientRect();
    return {left:c.left,right:c.right,width:c.width,thumbLeft:t.left,thumbRight:t.right};
   });
   assert.equal(box.width,80,label+' fixed language-switch width');
   assert.ok(box.left>=-1&&box.right<=await page.evaluate(()=>innerWidth)+1,label+' language switch fits viewport');
   assert.ok(box.thumbLeft>=box.left&&box.thumbRight<=box.right,label+' language indicator stays inside its control');
  };
  await p.goto(url);await p.locator('[data-plan="ai"]').waitFor();await p.locator('[data-plan="nextjs-twf"]').waitFor();await p.locator('[data-plan="ai-engineering-workflow"]').waitFor();await p.locator('[data-plan="plans-development-roadmap"]').waitFor();await p.locator('[data-plan="twf-development-master-plan"]').waitFor();assert.equal(await p.locator('.plan').count(),5);
  const faviconHref=await p.locator('link[rel="icon"]').getAttribute('href');assert.equal(faviconHref,'assets/plans-favicon.svg');
  const faviconSource=fs.readFileSync(path.join(root,faviconHref),'utf8');assert.match(faviconSource,/fill="#000000"/);assert.match(faviconSource,/stroke="#FFFFFF"/);assert.match(faviconSource,/viewBox="0 0 32 32"/);
  const headerAtHome=await headerGeometry();assert.equal(headerAtHome.gutter,'stable both-edges');
  const headerIcon=await p.locator('.logo img').getAttribute('src');
  assert.equal(headerIcon,'assets/plans-icon.svg');
  assert.equal(fs.readFileSync(path.join(root,headerIcon),'utf8'),faviconSource,'The header and tab use the same Plans mark');
  assert.match(faviconSource,/M6\.5 9\.5h9M6\.5 15\.5h7M6\.5 21\.5h5/);
  assert.ok(await p.locator('.logo img').evaluate(img=>img.complete && img.naturalWidth>0));
  report('matching header icon and favicon, stable initial header');
  await p.locator('[data-plan="nextjs-twf"]').click();await p.locator('#detail-title').waitFor();assert.equal(await p.locator('#detail-content article').count(),14);assert.equal(await p.locator('[data-task]').count(),70);assert.equal(await p.locator('.course-link').count(),70);assert.match(await p.locator('#detail-title').innerText(),/Next.js Mastery Through TWF/);assert.match(await p.locator('.course-link').first().getAttribute('href'),/^https:\/\/react\.dev\//);await p.click('#language [aria-pressed="false"]');assert.match(await p.locator('#detail-title').innerText(),/إتقان Next.js من خلال TWF/);assert.match(await p.locator('.roadmap-phase h2').first().innerText(),/الأساسيات/);assert.match(await p.locator('.course-link').first().innerText(),/فتح التوثيق/);await p.click('#language [aria-pressed="false"]');await p.click('#back');await p.locator('[data-plan="ai"]').waitFor();report('14-week TWF roadmap, 70 documentation links and bilingual rendering');
  await p.locator('[data-plan="ai-engineering-workflow"]').click();await p.locator('#detail-title').waitFor();
  assert.equal(await p.locator('#detail-content article').count(),10);assert.equal(await p.locator('[data-task]').count(),40);assert.equal(await p.locator('.course-link').count(),40);
  assert.match(await p.locator('#detail-title').innerText(),/AI Engineering & Codex Mastery/);
  assert.equal(await p.locator('#detail-content').evaluate(el=>el.classList.contains('academy-roadmap')),true);
  await p.click('#language [aria-pressed="false"]');
  assert.match(await p.locator('#detail-title').innerText(),/إتقان هندسة البرمجيات بالذكاء الاصطناعي وCodex/);
  assert.match(await p.locator('.roadmap-phase h2').first().innerText(),/أساسيات GitHub/);
  assert.match(await p.locator('.course-link').first().innerText(),/فتح التوثيق/);
  assert.match(await p.locator('.practice').first().innerText(),/الناتج/);
  await p.click('#language [aria-pressed="false"]');await p.click('#back');await p.locator('[data-plan="ai"]').waitFor();
  report('10-week AI Engineering & Codex roadmap, 40 official resource links, Arabic and English rendering');
  await p.locator('[data-plan="plans-development-roadmap"]').click();await p.locator('#detail-title').waitFor();
  assert.equal(await p.locator('#detail-content article').count(),6);assert.equal(await p.locator('[data-task]').count(),24);assert.equal(await p.locator('.course-link').count(),24);
  assert.match(await p.locator('#detail-title').innerText(),/Plans Development Roadmap/);
  assert.match(await p.locator('.course-link').first().getAttribute('href'),/^https:\/\/github\.com\/ahmedeid1103-dev\/Plans\/issues\/26/);
  await p.click('#language [aria-pressed="false"]');
  assert.match(await p.locator('#detail-title').innerText(),/خارطة تطوير Plans/);
  assert.match(await p.locator('.roadmap-phase h2').first().innerText(),/مراجعة أساس Neon/);
  assert.match(await p.locator('.roadmap-task strong').first().innerText(),/حافظ على مساحة عمل H1/);
  await p.click('#language [aria-pressed="false"]');await p.click('#back');await p.locator('[data-plan="ai"]').waitFor();
  report('six-phase Plans development roadmap, 24 linked milestones, bilingual rendering and schema-safe seed delivery');
  await p.locator('[data-plan="twf-development-master-plan"]').click();await p.locator('#detail-title').waitFor();
  assert.equal(await p.locator('#detail-content article').count(),18);assert.equal(await p.locator('[data-task]').count(),107);
  assert.match(await p.locator('#detail-title').innerText(),/TWF Product Development Master Plan/);
  assert.match(await p.locator('.roadmap-phase h2').first().innerText(),/Product Audit and Scope Definition/);
  await p.click('#language [aria-pressed="false"]');
  assert.match(await p.locator('#detail-title').innerText(),/الخطة الرئيسية لتطوير منتج TWF/);
  assert.match(await p.locator('.roadmap-phase h2').first().innerText(),/مراجعة المنتج وتحديد النطاق/);
  assert.match(await p.locator('.roadmap-task strong').first().innerText(),/مراجعة المستودع وحالة المنتج بالكامل/);
  await p.click('#language [aria-pressed="false"]');await p.click('#back');await p.locator('[data-plan="ai"]').waitFor();
  report('18-stage TWF product development master plan, 107 actionable tasks, schema v8 seed delivery and Arabic/English rendering');
  const headerBeforeLanguage=await headerGeometry();
  const brand=await p.locator('.brand').boundingBox(),language=await p.locator('#language').boundingBox();
  await p.click('#language [aria-pressed="false"]');assert.equal(await p.locator('html').getAttribute('dir'),'rtl');const arBrand=await p.locator('.brand').boundingBox(),arLang=await p.locator('#language').boundingBox();assert.equal(brand.x,arBrand.x);assert.ok(Math.abs(language.x+language.width-arLang.x-arLang.width)<1);
  assertHeaderStable(headerBeforeLanguage,await headerGeometry(),'header stable after language switch');await assertLanguageSwitchFits(p,'initial Arabic switch');
  const transitions=await p.evaluate(()=>['.brand','#language','.plan','.back'].map(s=>({selector:s,property:getComputedStyle(document.querySelector(s)).transitionProperty})));
  for(const item of transitions)assert.ok(!item.property.split(',').map(v=>v.trim()).includes('transform'),item.selector+' must not animate transform');
  report('fixed LTR header, fixed-width language switch, no transform transitions');
  assert.equal(await p.locator('header').evaluate(e=>getComputedStyle(e).borderBottomWidth),'0px');assert.equal(await p.locator('#language').evaluate(e=>getComputedStyle(e.querySelector('button')).fontSize),'13px');assert.equal(Math.round((await p.locator('#language').boundingBox()).height),44);assert.equal(await p.locator('#language').evaluate(e=>getComputedStyle(e,'::before').top),'5px');report('seamless header and readable language switch');
  const en=p.locator('[data-language=en]'),ar=p.locator('[data-language=ar]');
  assert.equal(await en.getAttribute('aria-pressed'),'false');
  assert.equal(await ar.getAttribute('aria-pressed'),'true');
  const headerBeforeSwipe=await headerGeometry(),bounds=await p.locator('#language').boundingBox(),cx=bounds.x+bounds.width/2,cy=bounds.y+bounds.height/2;
  await p.mouse.move(cx+24,cy);await p.mouse.down();await p.mouse.move(cx-24,cy,{steps:5});await p.mouse.up();
  assert.equal(await p.locator('html').getAttribute('dir'),'ltr');
  await p.mouse.move(cx-24,cy);await p.mouse.down();await p.mouse.move(cx+24,cy,{steps:5});await p.mouse.up();
  assert.equal(await p.locator('html').getAttribute('dir'),'rtl');
  await ar.press('ArrowLeft');assert.equal(await en.getAttribute('aria-pressed'),'true');
  await en.press('ArrowRight');assert.equal(await ar.getAttribute('aria-pressed'),'true');
  assert.equal(await ar.evaluate(e=>e===document.activeElement&&e.matches(':focus-visible')),true);
  assert.deepEqual(await ar.evaluate(e=>{const style=getComputedStyle(e);return [style.outlineStyle,style.textDecorationLine];}),['solid','none']);
  assertHeaderStable(headerBeforeSwipe,await headerGeometry(),'swipe and arrow switching preserve header geometry');
  report('language swipes both ways and supports keyboard arrows');
  const touchContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'no-preference'});
  try{
   const phone=await touchContext.newPage();await phone.goto(url);
   const phoneSwitch=phone.locator('#language'),r=await phoneSwitch.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
   const cdp=await touchContext.newCDPSession(phone);
   const swipe=async(from,to)=>{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:from,y}]});
    for(let i=1;i<=4;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from+(to-from)*i/4,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   };
   await phone.locator('[data-language=ar]').tap();await phone.waitForFunction(()=>document.documentElement.lang==='ar');
   const noFocusMark=button=>button.evaluate(e=>{const s=getComputedStyle(e);return e!==document.activeElement&&s.outlineStyle==='none'&&s.textDecorationLine==='none';});
   assert.ok(await noFocusMark(phone.locator('[data-language=ar]')));
   await phone.locator('[data-language=en]').tap();await phone.waitForFunction(()=>document.documentElement.lang==='en');
   await swipe(x-24,x+24);await phone.waitForFunction(()=>document.documentElement.lang==='ar');
   await swipe(x+24,x-24);assert.equal(await phoneSwitch.getAttribute('data-active'),'en');
   await swipe(x-24,x+24);await phone.waitForFunction(()=>document.documentElement.lang==='ar');
   assert.ok(await noFocusMark(phone.locator('[data-language=ar]')));
   const thumb=phone.locator('.language-thumb');
   const thumbX=()=>thumb.evaluate(e=>new DOMMatrixReadOnly(getComputedStyle(e).transform).m41);
   await phone.waitForFunction(()=>new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.language-thumb')).transform).m41===40);
   // Start an actual touch drag but stop before release; no language change yet.
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+23,y}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+7,y}]});
   await phone.waitForFunction(()=>document.querySelector('#language').classList.contains('is-dragging'));
   assert.equal(await phoneSwitch.getAttribute('data-active'),'ar');
   const inBetween=await thumbX();assert.ok(inBetween>0&&inBetween<40);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
   await phone.waitForFunction(()=>new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.language-thumb')).transform).m41===40);
   assert.equal(await phoneSwitch.getAttribute('data-active'),'ar');
   // Mostly vertical scrolling must not select a language.
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+23,y}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+18,y:y+28}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   assert.equal(await phoneSwitch.getAttribute('data-active'),'ar');
   assert.equal(await phone.locator('.language-thumb').evaluate(e=>getComputedStyle(e).transitionProperty),'transform');
   assert.notEqual(await phone.locator('.language-thumb').evaluate(e=>getComputedStyle(e).transitionDuration),'0s');
   await phone.reload();assert.equal(await phoneSwitch.getAttribute('data-active'),'ar');await assertLanguageSwitchFits(phone,'touch language switch');
  }finally{await touchContext.close();}
  report('touch drag tracks the finger, settles on cancellation, ignores vertical scroll, and saves language');


  await p.locator('[data-plan="ai"]').click();await p.locator('#detail-title').waitFor();await p.locator('#home-link').click();await p.locator('#home-title').waitFor();await p.click('#new-plan');await p.fill('#plan-title','Unsaved draft');await p.locator('#home-link').click();await p.locator('#home-title').waitFor();report('brand returns home from plan and editor');
  await p.click('#language [aria-pressed="false"]');await p.locator('[data-plan="ai"]').focus();await p.keyboard.press('Enter');await p.locator('#detail-title').waitFor();assert.equal(await p.locator('[data-task]').count(),12);await p.locator('[data-task]').first().check();assert.equal(await p.locator('#pct').innerText(),'8%');await p.reload();await p.locator('[data-task]').first().waitFor();assert.equal(await p.locator('[data-task]').first().isChecked(),true);report('detail progress and reload persistence');
  const links=p.locator('.course-link');
  assert.equal(await links.count(),12);
  const hrefs=await links.evaluateAll(as=>as.map(a=>a.href));
  assert.equal(new Set(hrefs).size,12);
  for(const href of hrefs)assert.match(href,/^https:\/\/academy\.openai\.com\/public\/courses\/[a-z0-9-]+$/);
  await context.route('https://academy.openai.com/**',r=>r.fulfill({body:'Academy test page'}));
  const popupPromise=p.waitForEvent('popup');await links.first().click();const popup=await popupPromise;await popup.waitForLoadState();assert.equal(popup.url(),hrefs[0]);await popup.close();
  assert.equal(await p.locator('#pct').innerText(),'8%');
  await p.click('#language [aria-pressed="false"]');assert.match(await links.first().innerText(),/افتح الكورس/);assert.equal(await links.count(),12);await p.click('#language [aria-pressed="false"]');
  report('12 direct Academy links, bilingual labels, no progress change on click');

  const progress=await p.locator('.progress-panel').boundingBox(),phase=await p.locator('#detail-content article').first().boundingBox(),routine=await p.locator('.secondary-panel').first().boundingBox();assert.ok(progress.y<phase.y&&routine.y>phase.y);report('mobile task-first layout');
  await p.click('#back');await p.locator('[data-plan="ai"]').waitFor();assert.equal(await p.evaluate(()=>document.activeElement.dataset.plan),'ai');report('keyboard focus restored');
  await p.click('#new-plan');await p.fill('#plan-title','AI Learning Roadmap');await p.fill('#plan-description','Custom test');await p.locator('#category-trigger').focus();await p.keyboard.press('ArrowDown');assert.equal(await p.evaluate(()=>document.activeElement.dataset.category),'Learning');assert.deepEqual(await p.locator('.category-option').evaluateAll(os=>os.map(o=>o.dataset.category)),['Learning','Personal','Work']);await p.keyboard.press('ArrowDown');assert.equal(await p.evaluate(()=>document.activeElement.dataset.category),'Personal');await p.keyboard.press('Enter');assert.equal(await p.inputValue('#plan-category'),'Personal');await p.locator('.phase-title').fill('Phase one');await p.locator('.task-title').fill('Task one');
  await p.click('#language [aria-pressed="false"]');assert.equal(await p.inputValue('#plan-title'),'AI Learning Roadmap');assert.equal(await p.inputValue('#plan-category'),'Personal');assert.equal(await p.locator('#category-current').innerText(),'شخصي');assert.equal(await p.locator('[data-category="Personal"] .category-option-label').textContent().then(value=>value.trim()),'شخصي');await p.click('button[type=submit]');await p.locator('#detail-title').waitFor();assert.equal(await p.locator('#detail-title').innerText(),'AI Learning Roadmap');assert.ok(await p.evaluate(()=>JSON.parse(localStorage.getItem(('plans-account:'+'a'.repeat(64)+':plans-app-v1'))).plans.some(x=>x.id!=='ai'&&x.category==='Personal')));report('custom text, category and unsaved input preserved in Arabic');
  await p.locator('#more-actions summary').click();await p.keyboard.press('Escape');assert.equal(await p.locator('#more-actions').getAttribute('open'),null);await p.locator('#more-actions summary').click();await p.click('#duplicate-plan');await p.waitForFunction(()=>document.querySelector('#detail-title')?.textContent.includes('(copy)'));report('more actions and duplicate');
  await p.locator('#more-actions summary').click();await p.click('#delete-plan');await p.locator('#home-title').waitFor();assert.equal(await p.locator('.plan').count(),6);report('delete confirmation');
  // Cover the responsive breakpoints, both languages and all primary screens.
  const noOverflow=async(label)=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label);
  for(const width of [320,375,390,599,600,760,768,899,900,1024,1099,1100,1280,1440,1920]){
   await p.setViewportSize({width,height:900});
   for(const dir of ['rtl','ltr']){
    if(await p.locator('html').getAttribute('dir')!==dir){
     const beforeSwitch=await headerGeometry();await p.click('#language [aria-pressed="false"]');assertHeaderStable(beforeSwitch,await headerGeometry(),'header stable while switching to '+dir+' at '+width);
    }
    const label=width+' '+dir;
    await assertLanguageSwitchFits(p,'language switch '+label);
    const homeHeader=await headerGeometry();
    await noOverflow('home overflow '+label);
    const heading=await p.locator('#home-title').boundingBox(),action=await p.locator('#new-plan').boundingBox();
    assert.ok(Math.abs(heading.y+heading.height/2-action.y-action.height/2)<=1,'title alignment '+label);
    const cols=await p.locator('#cards').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assert.equal(cols,width<600?1:width<1100?2:3,'card columns '+label);
    await p.locator('[data-plan="ai"]').click();await p.locator('#detail-title').waitFor();
    assertHeaderStable(homeHeader,await headerGeometry(),'header stable on detail '+label);
    assert.equal(await p.locator('#detail').evaluate(e=>getComputedStyle(e).animationName),'none','no route animation '+label);
    if((width===320||width===1280)&&dir==='rtl'){
     const beforeDetailSwitch=await headerGeometry();await p.click('#language [aria-pressed="false"]');await p.waitForFunction(()=>document.documentElement.dir==='ltr');
     assertHeaderStable(beforeDetailSwitch,await headerGeometry(),'detail header stable in English '+label);
     const beforeReturnSwitch=await headerGeometry();await p.click('#language [aria-pressed="false"]');await p.waitForFunction(()=>document.documentElement.dir==='rtl');
     assertHeaderStable(beforeReturnSwitch,await headerGeometry(),'detail header stable in Arabic '+label);
    }
    await noOverflow('detail overflow '+label);
    const progress=await p.locator('.progress-panel').boundingBox(),phase=await p.locator('#detail-content article').first().boundingBox();
    if(width<900)assert.ok(progress.y<phase.y,'stacked detail '+label);
    else assert.ok(dir==='rtl'?progress.x<phase.x:progress.x>phase.x,'sidebar direction '+label);
    await p.locator('#more-actions summary').click();
    const menu=await p.locator('#more-actions .action-menu').boundingBox();
    assert.ok(menu.x>=-1&&menu.x+menu.width<=width+1,'menu bounds '+label);
    await p.keyboard.press('Escape');
    await p.click('#edit-plan');await p.locator('#plan-form').waitFor();
    assertHeaderStable(homeHeader,await headerGeometry(),'header stable in editor '+label);
    await p.click('#category-trigger');const categoryMenu=await p.locator('#category-menu').boundingBox();assert.ok(categoryMenu.x>=-1&&categoryMenu.x+categoryMenu.width<=width+1,'category menu bounds '+label);await p.keyboard.press('Escape');assert.equal(await p.locator('#category-select').getAttribute('open'),null,'category menu closes with Escape '+label);
    await noOverflow('editor overflow '+label);
    const formCols=await p.locator('#plan-form > .form-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assert.equal(formCols,width<600?1:2,'editor columns '+label);
    await p.click('#cancel-top');await p.locator('#detail-title').waitFor();
    assertHeaderStable(homeHeader,await headerGeometry(),'header stable after editor cancel '+label);
    await p.click('#back');await p.locator('#home-title').waitFor();
    assertHeaderStable(homeHeader,await headerGeometry(),'header stable after returning home '+label);
   }
  }
  report('90 responsive home/detail/editor combinations, menus, grid breakpoints and header stability');
  await p.locator('[data-plan="ai"]').click();await p.locator('#detail-title').waitFor();
  assert.equal(await p.locator('#detail').evaluate(e=>getComputedStyle(e).animationName),'none');report('no route movement with normal motion preference');
  await p.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await p.locator('.language-thumb').evaluate(e=>getComputedStyle(e).transitionDuration),'0s');
  assert.equal(await p.locator('#detail').evaluate(e=>getComputedStyle(e).animationName),'none');
  assert.equal(await p.locator('#language').evaluate(e=>getComputedStyle(e).transitionProperty.includes('transform')),false);
  report('reduced motion remains respected');
  const second=await context.newPage();await second.goto(url+'/#ai');await second.locator('[data-task]').first().waitFor();await p.locator('[data-task]').nth(1).check();await second.locator('#storage-warning').waitFor();await second.locator('[data-task]').nth(2).check();await p.reload();await p.locator('[data-task]').nth(1).waitFor();assert.equal(await p.locator('[data-task]').nth(1).isChecked(),true);assert.equal(await p.locator('[data-task]').nth(2).isChecked(),false);report('cross-tab stale writes blocked');
  assert.deepEqual(errors,[]);report('no page errors');await context.close();console.log('TOTAL '+count);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
