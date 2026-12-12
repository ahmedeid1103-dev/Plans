(()=>{'use strict';
const login=document.getElementById('plans-login');
const button=document.getElementById('plans-google-login');
const error=document.getElementById('plans-login-error');
const shell=document.getElementById('plans-shell');
const ar=document.documentElement.lang==='ar';
const endpoint='/api/drive-auth?action=';
let account=null;
const signalKey='plans-google-session-changed-v1';
function announce(){try{localStorage.setItem(signalKey,crypto.randomUUID());}catch{}}
window.addEventListener('storage',event=>{
 if(event.key===signalKey&&account){window.PlansAblySync?.disconnect();window.PlansAccount.lock();}
});
button.textContent=ar?'المتابعة باستخدام Google':'Continue with Google';

function fail(message){
 login.hidden=false;
 shell.hidden=true;
 error.textContent=message;
}
const unavailable=ar?'تسجيل الدخول غير متاح حاليًا. جرّب تاني.':'Sign-in is temporarily unavailable. Please try again.';
async function request(action){
 return fetch(endpoint+action,{method:'POST',credentials:'same-origin',cache:'no-store'});
}
button.addEventListener('click',async()=>{
 button.disabled=true;error.textContent='';
 try {
  const res=await request('connect');
  if(!res.ok)throw new Error();
  const target=new URL((await res.json()).url);
  if(target.origin!=='https://accounts.google.com')throw new Error();
  location.assign(target.href);
 }catch{fail(unavailable);button.disabled=false;}
});
// Start Drive's token exchange while the browser verifies its local account.
let initialToken=request('token').catch(()=>null);
const ready=(async()=>{
 try{
  const response=await request('session');
  if(response.status===401){
   const url=new URL(location.href);
   const canceled=url.searchParams.has('drive');
   url.searchParams.delete('drive');
   if(canceled)history.replaceState(history.state,'',url);
   fail(canceled?(ar?'تسجيل الدخول ما اكتملش.':'Google sign-in wasn’t completed.'):'');
   return false;
  }
  if(!response.ok)throw new Error();
  const {accountKey}=await response.json();
  if(!/^[a-f0-9]{64}$/.test(accountKey))throw new Error();
  account=accountKey;
  if(new URL(location.href).searchParams.get('drive')==='connected')announce();
  login.hidden=true;
  return true;
 }catch{fail(unavailable);return false;}
})();
const key=name=>{
 if(!account)throw new Error('No signed-in Plans account.');
 return 'plans-account:'+account+':'+name;
};
window.PlansAccount={
 ready,key,announce, takeInitialToken(){const response=initialToken;initialToken=null;return response;},matches:value=>value===account&&account!==null,
 store:{getItem:name=>localStorage.getItem(key(name)),setItem:(name,value)=>localStorage.setItem(key(name),value),removeItem:name=>localStorage.removeItem(key(name))},
 reveal(){if(account)shell.hidden=false;},
 lock(){account=null;fail(ar?'سجّل دخولك مرة تانية.':'Please sign in again.');}
};
})();
