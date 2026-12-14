(()=>{'use strict';
const FILE_NAME='plans-sync-v1.json', KEY='plans-app-v1', VERSION='plans-drive-remote-version-v1', BASE='plans-drive-snapshot-v1';
const CHECK_INTERVAL_MS=15000;
const scoped=window.PlansAccount.store;
const $=id=>document.getElementById(id);
let startupToken=window.PlansAccount.takeInitialToken();
let accessToken=null, tokenUntil=0, pendingToken=null, busy=false, connected=false, queuedSave=false, queuedPull=false, lastSync=0;
const status=(message,state='')=>{const el=$('drive-status');if(el){el.textContent=window.PlansDriveView?.translate(message)||message;el.dataset.state=state;}};
const setBusy=value=>{busy=value;for(const id of ['drive-sync-now','drive-disconnect','drive-use-cloud','drive-overwrite-cloud']){const b=$(id);if(b)b.disabled=value;}};
function setConnection(value){
 connected=value;

 for(const id of ['drive-auto-note','drive-sync-now','drive-disconnect'])$(id)?.classList.toggle('hidden',!value);
 if(value)window.PlansAblySync?.connect();
 else{window.PlansAblySync?.disconnect();accessToken=null;tokenUntil=0;$('drive-conflict-actions')?.classList.add('hidden');}
}
const headers=()=>({Authorization:'Bearer '+accessToken});
async function api(url,options={}){const r=await fetch('https://www.googleapis.com/drive/v3/'+url,{...options,headers:{...headers(),...(options.headers||{})}});if(!r.ok)throw new Error('Google Drive request failed ('+r.status+').');return r.status===204?null:r.json();}
async function findFile(){const q=encodeURIComponent("name='"+FILE_NAME+"' and 'appDataFolder' in parents and trashed=false");const data=await api('files?q='+q+'&spaces=appDataFolder&fields=files(id,name,modifiedTime,version)');if(data.files?.length>1)throw new Error('More than one cloud copy exists. No plans were changed.');return data.files?.[0]||null;}
// An open device already knows the file ID. Consult the file itself when Ably
// signals a save rather than waiting for Drive's filename search to reflect it.
async function findSignaledFile(previous){
 if(previous?.id){
  const r=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(previous.id)+'?fields=id,name,trashed,version,modifiedTime',{headers:headers(),cache:'no-store'});
  if(r.ok){
   const file=await r.json();
   if(file.id===previous.id&&file.name===FILE_NAME&&file.trashed===false&&typeof file.version==='string')return file;
  }else if(r.status!==404&&r.status!==410)throw new Error('Google Drive request failed ('+r.status+').');
 }
 return findFile();
}
async function readFile(id,{allowMissing=false}={}){const r=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?alt=media',{headers:headers(),cache:'no-store'});if(allowMissing&&(r.status===404||r.status===410))return null;if(!r.ok)throw new Error('Could not download your cloud copy.');return {payload:normalize(await r.json()),etag:r.headers.get('etag')};}
async function writeFile(id,payload,etag){
 if(id&&(!etag||!etag.trim()))throw new Error('Google Drive did not provide a concurrency token. No changes were written. Try again.');
 const boundary='plans_sync_boundary_'+Math.random().toString(36).slice(2);
 const metadata=JSON.stringify({name:FILE_NAME,mimeType:'application/json',...(id?{}:{parents:['appDataFolder']})});
 const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+metadata+'\r\n--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(payload)+'\r\n--'+boundary+'--';
 const url=id?'https://www.googleapis.com/upload/drive/v3/files/'+id+'?uploadType=multipart&fields=id,version,modifiedTime':'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,version,modifiedTime';
 const r=await fetch(url,{method:id?'PATCH':'POST',headers:{...headers(),...(etag?{'If-Match':etag}:{}),'Content-Type':'multipart/related; boundary='+boundary},body});
 if(r.status===412)throw new Error('Drive changed during sync. Try again to compare the copies.');
 if(!r.ok)throw new Error('Could not save to Google Drive ('+r.status+').');return r.json();
}
const SCHEMA_VERSION=9;
function normalize(value){
 if(![3,4,5,6,7,8,SCHEMA_VERSION].includes(value?.version))throw new Error('This plan copy has an unsupported format.');
 const plans=window.PlansModel.migrate({version:value.version,plans:value.plans},window.PLAN_SEEDS);
 return {version:SCHEMA_VERSION,plans:window.PlansModel.validate(plans)};
}
const canonical=value=>JSON.stringify(value);
const defaultCopy=()=>({version:SCHEMA_VERSION,plans:window.PlansModel.seedPlans(window.PLAN_SEEDS)});
const versionKey=file=>file.id+':'+String(file.version||'');
async function hash(value){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(value)));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
function currentData(){
 const raw=scoped.getItem(KEY);
 return {raw,payload:raw===null?defaultCopy():normalize(JSON.parse(raw))};
}
function baseline(){
 try{return JSON.parse(scoped.getItem(BASE)||'null');}catch{return null;}
}
function remember(file,digest){
 const version=file.version==null?null:versionKey(file);
 scoped.setItem(BASE,JSON.stringify({id:file.id,version,digest}));
 if(version===null)scoped.removeItem(VERSION);else scoped.setItem(VERSION,version);
}
function setConflict(message){
 status(message||'Your device and Google Drive have different progress. Neither copy was replaced.','conflict');
 $('drive-conflict-actions')?.classList.remove('hidden');
}
function synced(message){
 $('drive-conflict-actions')?.classList.add('hidden');
 status(message||'All changes synced','ok');
}
async function notifyRealtime(){
 if(!connected)return;
 try{
  const response=await fetch('/api/ably-publish',{method:'POST',credentials:'same-origin',cache:'no-store'});
  if(!response.ok)window.PlansAblySync?.notifyFailed();
  else window.PlansAblySync?.notifyPublished();
 }catch{window.PlansAblySync?.notifyFailed();}
}
function flushQueue(){
 if(queuedSave){queuedSave=false;void runSync({allowUpload:true,allowCreate:true});return;}
 if(queuedPull){queuedPull=false;void runSync({allowUpload:false,livePull:true});}
}
function useRemote(file,remote,expected,digest){
 if(!window.PlansDriveView?.canApply()||scoped.getItem(KEY)!==expected){
  setConflict('Finish or save your current edit before loading Google Drive progress.');return;
 }
 scoped.setItem(KEY,canonical(remote));
 window.PlansDriveView.apply();
 remember(file,digest);synced('Latest progress loaded from Google Drive.');
}
async function sync({allowUpload=false,allowCreate=false,livePull=false,warmRestore=false}={}){
 const local=currentData();
 const base=baseline();
 const localDigest=hash(local.payload);
 let localHash;
 if((livePull||warmRestore)&&base?.id&&window.PlansDriveView?.canApply()){
  localHash=await localDigest;
  // Only known-clean data can take the one-request path. Edits and uploads
  // still use the full version and conflict checks.
  if(base.digest===localHash){
   const current=await readFile(base.id,{allowMissing:true});
   if(current){
    const digest=await hash(current.payload);
    if(scoped.getItem(KEY)!==local.raw){queuedSave=true;return;}
    if(digest!==localHash)useRemote({id:base.id},current.payload,local.raw,digest);
    else synced();
    return;
   }
  }
 }
 const [found,verifiedHash]=await Promise.all([livePull?findSignaledFile(base):findFile(),localDigest]);
 localHash=verifiedHash;
 if(!found){
  if(!allowCreate){status('Google Drive connected','ok');return;}
  if(baseline()?.id){setConflict('The previous Drive copy is missing. Your device copy is unchanged.');return;}
  const created=await writeFile(null,local.payload);
  remember(created,localHash);synced();notifyRealtime();return;
 }
 if(base?.version===versionKey(found)&&base.digest===localHash&&scoped.getItem(KEY)===local.raw){synced();return;}
 const remote=await readFile(found.id);
 const remoteHash=await hash(remote.payload);
 if(scoped.getItem(KEY)!==local.raw){queuedSave=true;return;}
 if(localHash===remoteHash){remember(found,remoteHash);synced();return;}
 const clean=base?.id===found.id&&base.digest===localHash;
 const remoteUnchanged=base?.id===found.id&&base.digest===remoteHash;
 const pristine=!base&&canonical(local.payload)===canonical(defaultCopy());
 if(clean||pristine){useRemote(found,remote.payload,local.raw,remoteHash);return;}
 if(remoteUnchanged){
  if(!allowUpload){status('Local progress is waiting to sync.','');return;}
  const latest=await findFile();
  if(!latest||versionKey(latest)!==versionKey(found)){setConflict();return;}
  if(scoped.getItem(KEY)!==local.raw){queuedSave=true;return;}
  const updated=await writeFile(found.id,local.payload,remote.etag);
  remember({...updated,id:found.id},localHash);synced();notifyRealtime();return;
 }
 setConflict();
}
async function runSync(options={}){
 if(busy){if(options.allowUpload)queuedSave=true;else queuedPull=true;return;}
 setBusy(true);lastSync=Date.now();
 try{await withToken(()=>sync(options));}
 catch(e){status(e.message,'error');}
 finally{
  setBusy(false);
  flushQueue();
 }
}
async function callAuth(action){
 const initial=action==='token'?startupToken:null;
 if(initial)startupToken=null;
 const response=(initial?await initial:null)||await fetch('/api/drive-auth?action='+action,{method:'POST',credentials:'same-origin',cache:'no-store'});
 const payload=await response.json().catch(()=>({}));
 if(response.status===401){setConnection(false);window.PlansAccount.lock();return null;}
 if(response.status===503)throw new Error('Google Drive sync is not configured.');
 if(!response.ok)throw new Error('Google Drive sync is temporarily unavailable.');
 return payload;
}
async function getToken(){
 if(accessToken&&Date.now()<tokenUntil)return true;
 if(!pendingToken)pendingToken=(async()=>{
  const result=await callAuth('token');
  if(!result)return false;
  if(!window.PlansAccount.matches(result.accountKey)){setConnection(false);window.PlansAccount.lock();return false;}
  if(!result.accessToken||!Number.isFinite(result.expiresIn))throw new Error('Google Drive sync is temporarily unavailable.');
  accessToken=result.accessToken;tokenUntil=Date.now()+Math.max(0,result.expiresIn-60)*1000;
  setConnection(true);return true;
 })().finally(()=>{pendingToken=null;});
 return pendingToken;
}
async function withToken(action){
 if(!await getToken())throw new Error('Connect Google Drive first.');
 return action();
}
async function restore(){
 const url=new URL(location.href);
 const outcome=url.searchParams.get('drive');
 if(outcome){url.searchParams.delete('drive');history.replaceState(history.state,'',url);}
 
 setBusy(true);
 try{
  const active=await getToken();
  if(outcome==='connected'&&active)await sync({allowUpload:true,allowCreate:true});
  else if(outcome==='not-connected')status('Google Drive connection was not completed.','error');
  else if(outcome==='unavailable')status('Google Drive sync is temporarily unavailable.','error');
  else if(active)await sync({allowUpload:true,warmRestore:true});

 }catch(e){status(e.message,'error');}
 finally{setBusy(false);lastSync=Date.now();flushQueue();}
}
function init(){
 const button=$('drive-menu-button'),menu=$('drive-menu');if(!button||!menu)return;
 button.addEventListener('click',()=>{const open=menu.classList.toggle('hidden')===false;button.setAttribute('aria-expanded',String(open));});
 document.addEventListener('click',e=>{if(!menu.contains(e.target)&&!button.contains(e.target)){menu.classList.add('hidden');button.setAttribute('aria-expanded','false');}});

 $('drive-sync-now').addEventListener('click',()=>runSync({allowUpload:true,allowCreate:true}));
 $('drive-use-cloud')?.addEventListener('click',async()=>{
  if(busy)return;
  if(!window.PlansDriveView.confirm('Load the Google Drive copy on this device? This replaces the progress currently on this device.'))return;
  setBusy(true);
  try{await withToken(async()=>{
   const local=currentData();const f=await findFile();if(!f)throw new Error('Cloud copy not found.');
   const {payload}=await readFile(f.id);useRemote(f,payload,local.raw,await hash(payload));
  });}catch(e){status(e.message,'error');}finally{setBusy(false);flushQueue();}
 });
 $('drive-overwrite-cloud')?.addEventListener('click',async()=>{
  if(busy)return;
  if(!window.PlansDriveView.confirm('Replace the Google Drive copy with this device’s progress? Other devices may have changes you will lose.'))return;
  setBusy(true);
  try{await withToken(async()=>{
   const local=currentData();const f=await findFile();if(!f)throw new Error('Cloud copy not found.');
   const {etag}=await readFile(f.id);const digest=await hash(local.payload);
   if(scoped.getItem(KEY)!==local.raw){setConflict();return;}
   const updated=await writeFile(f.id,local.payload,etag);
   remember({...updated,id:f.id},digest);synced('Cloud copy replaced with this device’s plans');notifyRealtime();
  });}catch(e){status(e.message,'error');}finally{setBusy(false);flushQueue();}
 });
 $('drive-disconnect')?.addEventListener('click',async()=>{
  if(busy)return;
  setBusy(true);
  try{
   await callAuth('disconnect');setConnection(false);queuedSave=false;queuedPull=false;window.PlansAccount.announce();location.replace('/');
  }catch(e){status(e.message,'error');}finally{setBusy(false);}
 });
 const checkOnReturn=()=>{if(connected&&!busy&&!document.hidden&&navigator.onLine&&Date.now()-lastSync>2000)void runSync({allowUpload:true});};
 window.addEventListener('focus',checkOnReturn);
 document.addEventListener('visibilitychange',checkOnReturn);
 window.addEventListener('online',()=>{if(connected)void runSync({allowUpload:true,allowCreate:true});});
 window.setInterval(checkOnReturn,CHECK_INTERVAL_MS);
 restore();
}
window.PlansDriveSync={
 onLocalSave(){if(connected)void runSync({allowUpload:true,allowCreate:true});},
 onRemoteUpdate(){if(connected)void runSync({allowUpload:false,livePull:true});}
};
window.PlansAccount.ready.then(ok=>{if(ok)init();});
})();