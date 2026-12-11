(()=>{'use strict';
const FILE_NAME='plans-sync-v1.json', KEY='plans-app-v1', VERSION='plans-drive-remote-version-v1', BASE='plans-drive-snapshot-v1';
const CHECK_INTERVAL_MS=15000;
const $=id=>document.getElementById(id);
let accessToken=null, tokenUntil=0, pendingToken=null, busy=false, connected=false, queuedSave=false, lastSync=0, pendingLivePull=false;
let liveStream=null, liveTimer=null, livePending=false, liveGeneration=0;
const status=(message,state='')=>{const el=$('drive-status');if(el){el.textContent=window.PlansDriveView?.translate(message)||message;el.dataset.state=state;}};
const setBusy=value=>{busy=value;for(const id of ['drive-sync-now','drive-connect','drive-disconnect','drive-use-cloud','drive-overwrite-cloud']){const b=$(id);if(b)b.disabled=value;}};
function setConnection(value){
 connected=value;
 $('drive-connect')?.classList.toggle('hidden',value);
 for(const id of ['drive-auto-note','drive-sync-now','drive-disconnect'])$(id)?.classList.toggle('hidden',!value);
 if(!value){stopLive();accessToken=null;tokenUntil=0;$('drive-conflict-actions')?.classList.add('hidden');}
}
const headers=()=>({Authorization:'Bearer '+accessToken});
async function api(url,options={}){const r=await fetch('https://www.googleapis.com/drive/v3/'+url,{...options,headers:{...headers(),...(options.headers||{})}});if(!r.ok)throw new Error('Google Drive request failed ('+r.status+').');return r.status===204?null:r.json();}
async function findFile(){const q=encodeURIComponent("name='"+FILE_NAME+"' and 'appDataFolder' in parents and trashed=false");const data=await api('files?q='+q+'&spaces=appDataFolder&fields=files(id,name,modifiedTime,version)');if(data.files?.length>1)throw new Error('More than one cloud copy exists. No plans were changed.');return data.files?.[0]||null;}
async function readFile(id){const r=await fetch('https://www.googleapis.com/drive/v3/files/'+id+'?alt=media',{headers:headers()});if(!r.ok)throw new Error('Could not download your cloud copy.');return {payload:normalize(await r.json()),etag:r.headers.get('etag')};}
async function writeFile(id,payload,etag){
 const boundary='plans_sync_boundary_'+Math.random().toString(36).slice(2);
 const metadata=JSON.stringify({name:FILE_NAME,mimeType:'application/json',...(id?{}:{parents:['appDataFolder']})});
 const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+metadata+'\r\n--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(payload)+'\r\n--'+boundary+'--';
 const url=id?'https://www.googleapis.com/upload/drive/v3/files/'+id+'?uploadType=multipart&fields=id,version,modifiedTime':'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,version,modifiedTime';
 const r=await fetch(url,{method:id?'PATCH':'POST',headers:{...headers(),...(etag?{'If-Match':etag}:{}),'Content-Type':'multipart/related; boundary='+boundary},body});
 if(r.status===412)throw new Error('Drive changed during sync. Try again to compare the copies.');
 if(!r.ok)throw new Error('Could not save to Google Drive ('+r.status+').');return r.json();
}
function normalize(value){
 if(value?.version!==3)throw new Error('This plan copy has an unsupported format.');
 return {version:3,plans:window.PlansModel.validate(value.plans)};
}
const canonical=value=>JSON.stringify(value);
const defaultCopy=()=>({version:3,plans:window.PlansModel.seedPlans(window.PLAN_SEEDS)});
const versionKey=file=>file.id+':'+String(file.version||'');
async function hash(value){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(value)));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
function currentData(){
 const raw=localStorage.getItem(KEY);
 return {raw,payload:raw===null?defaultCopy():normalize(JSON.parse(raw))};
}
function baseline(){
 try{return JSON.parse(localStorage.getItem(BASE)||'null');}catch{return null;}
}
function remember(file,digest){
 localStorage.setItem(BASE,JSON.stringify({id:file.id,version:versionKey(file),digest}));
 localStorage.setItem(VERSION,versionKey(file));
}
function setConflict(message){
 status(message||'Your device and Google Drive have different progress. Neither copy was replaced.','conflict');
 $('drive-conflict-actions')?.classList.remove('hidden');
}
function synced(message){
 $('drive-conflict-actions')?.classList.add('hidden');
 status(message||'All changes synced','ok');
}
function useRemote(file,remote,expected,digest){
 if(!window.PlansDriveView?.canApply()||localStorage.getItem(KEY)!==expected){
  setConflict('Finish or save your current edit before loading Google Drive progress.');return;
 }
 localStorage.setItem(KEY,canonical(remote));
 window.PlansDriveView.apply();
 remember(file,digest);synced('Latest progress loaded from Google Drive.');
}
function flushQueue(){
 if(queuedSave){queuedSave=false;pendingLivePull=false;void runSync({allowUpload:true,allowCreate:true});}
 else if(pendingLivePull){pendingLivePull=false;pullFromSignal();}
}
function pullFromSignal(){
 if(!connected||document.hidden)return;
 if(busy){pendingLivePull=true;return;}
 void runSync({allowUpload:true});
}
async function liveRequest(action){
 const res=await fetch('/api/drive-auth?action='+action,{method:'POST',credentials:'same-origin',cache:'no-store'});
 return res.ok?res.json():null;
}
function signalSaved(){
 void liveRequest('live-publish').catch(()=>{}); // Drive already saved; timer remains as fallback.
}
function stopLive(){
 liveGeneration++;
 clearTimeout(liveTimer);liveTimer=null;
 liveStream?.close();liveStream=null;
}
function retryLive(ms){
 clearTimeout(liveTimer);
 liveTimer=setTimeout(()=>{liveTimer=null;void startLive(true);},ms);
}
async function startLive(renew=false){
 if(!connected||typeof EventSource!=='function'||livePending||(!renew&&(liveStream||liveTimer)))return;
 const generation=liveGeneration;
 livePending=true;
 try{
  const lease=await liveRequest('live-subscribe');
  if(generation!==liveGeneration||!connected)return;
  if(!lease||!/^plans:[a-f0-9]{64}$/.test(lease.channel)||typeof lease.token!=='string'||!Number.isFinite(lease.expiresAt)){retryLive(60000);return;}
  const url=new URL('https://main.realtime.ably.net/event-stream');
  url.search=new URLSearchParams({v:'1.2',channels:lease.channel,accessToken:lease.token});
  const previous=liveStream;
  const next=new EventSource(url);
  next.onopen=()=>{if(next===liveStream)pullFromSignal();};
  next.onmessage=event=>{
   if(next!==liveStream)return;
   try{if(JSON.parse(event.data).name==='progress-changed')pullFromSignal();}catch{}
  };
  next.onerror=()=>{if(next===liveStream&&next.readyState===EventSource.CLOSED){liveStream=null;retryLive(5000);}};
  liveStream=next;
  previous?.close();
  retryLive(Math.max(5000,lease.expiresAt-Date.now()-45000));
 }catch{if(generation===liveGeneration&&connected)retryLive(15000);}
 finally{livePending=false;}
}
async function sync({allowUpload=false,allowCreate=false}={}){
 const local=currentData();
 const found=await findFile();
 if(!found){
  if(!allowCreate){status('Google Drive connected','ok');return;}
  if(baseline()?.id){setConflict('The previous Drive copy is missing. Your device copy is unchanged.');return;}
  const digest=await hash(local.payload);
  const created=await writeFile(null,local.payload);
  remember(created,digest);synced();signalSaved();return;
 }
 const base=baseline();
 const localHash=await hash(local.payload);
 if(base?.version===versionKey(found)&&base.digest===localHash&&localStorage.getItem(KEY)===local.raw){synced();return;}
 const remote=await readFile(found.id);
 const remoteHash=await hash(remote.payload);
 if(localStorage.getItem(KEY)!==local.raw){queuedSave=true;return;}
 if(localHash===remoteHash){remember(found,remoteHash);synced();return;}
 const clean=base?.id===found.id&&base.digest===localHash;
 const remoteUnchanged=base?.id===found.id&&base.digest===remoteHash;
 const pristine=!base&&canonical(local.payload)===canonical(defaultCopy());
 if(clean||pristine){useRemote(found,remote.payload,local.raw,remoteHash);return;}
 if(remoteUnchanged){
  if(!allowUpload){status('Local progress is waiting to sync.','');return;}
  const latest=await findFile();
  if(!latest||versionKey(latest)!==versionKey(found)){setConflict();return;}
  if(localStorage.getItem(KEY)!==local.raw){queuedSave=true;return;}
  const updated=await writeFile(found.id,local.payload,remote.etag);
  remember({...updated,id:found.id},localHash);synced();signalSaved();return;
 }
 setConflict();
}
async function runSync(options={}){
 if(busy){if(options.allowUpload)queuedSave=true;return;}
 setBusy(true);lastSync=Date.now();
 try{await withToken(()=>sync(options));}
 catch(e){status(e.message,'error');}
 finally{
  setBusy(false);
  flushQueue();
 }
}
async function callAuth(action){
 const response=await fetch('/api/drive-auth?action='+action,{method:'POST',credentials:'same-origin',cache:'no-store'});
 const payload=await response.json().catch(()=>({}));
 if(response.status===401){setConnection(false);return null;}
 if(response.status===503)throw new Error('Google Drive sync is not configured.');
 if(!response.ok)throw new Error('Google Drive sync is temporarily unavailable.');
 return payload;
}
async function getToken(){
 if(accessToken&&Date.now()<tokenUntil)return true;
 if(!pendingToken)pendingToken=(async()=>{
  const result=await callAuth('token');
  if(!result)return false;
  if(!result.accessToken||!Number.isFinite(result.expiresIn))throw new Error('Google Drive sync is temporarily unavailable.');
  accessToken=result.accessToken;tokenUntil=Date.now()+Math.max(0,result.expiresIn-60)*1000;
  setConnection(true);return true;
 })().finally(()=>{pendingToken=null;});
 return pendingToken;
}
async function connect(){
 if(busy||connected)return;
 setBusy(true);status('Connecting to Google Drive…');
 try{const result=await callAuth('connect');location.assign(result.url);}
 catch(e){status(e.message,'error');setBusy(false);}
}
async function withToken(action){
 if(!await getToken())throw new Error('Connect Google Drive first.');
 return action();
}
async function restore(){
 const url=new URL(location.href);
 const outcome=url.searchParams.get('drive');
 if(outcome){url.searchParams.delete('drive');history.replaceState(history.state,'',url);}
 const legacy=localStorage.getItem('plans-drive-connected-v1')==='1';
 localStorage.removeItem('plans-drive-connected-v1');
 setBusy(true);
 try{
  const active=await getToken();
  if(outcome==='connected'&&active)await sync({allowUpload:true,allowCreate:true});
  else if(outcome==='not-connected')status('Google Drive connection was not completed.','error');
  else if(outcome==='unavailable')status('Google Drive sync is temporarily unavailable.','error');
  else if(active)await sync({allowUpload:true});
  else if(legacy)status('Reconnect Google Drive once to keep sync on after refresh.');
 }catch(e){status(e.message,'error');}
 finally{setBusy(false);lastSync=Date.now();if(connected)void startLive();flushQueue();}
}
function init(){
 const button=$('drive-menu-button'),menu=$('drive-menu');if(!button||!menu)return;
 button.addEventListener('click',()=>{const open=menu.classList.toggle('hidden')===false;button.setAttribute('aria-expanded',String(open));});
 document.addEventListener('click',e=>{if(!menu.contains(e.target)&&!button.contains(e.target)){menu.classList.add('hidden');button.setAttribute('aria-expanded','false');}});
 $('drive-connect').addEventListener('click',()=>connect(true));
 $('drive-sync-now').addEventListener('click',()=>runSync({allowUpload:true,allowCreate:true}));
 $('drive-use-cloud')?.addEventListener('click',async()=>{
  if(busy)return;
  if(!window.PlansDriveView.confirm('Load the Google Drive copy on this device? This replaces the progress currently on this device.'))return;
  setBusy(true);
  try{await withToken(async()=>{
   const local=currentData();const f=await findFile();if(!f)throw new Error('Cloud copy not found.');
   const {payload}=await readFile(f.id);useRemote(f,payload,local.raw,await hash(payload));
  });}catch(e){status(e.message,'error');}finally{setBusy(false);}
 });
 $('drive-overwrite-cloud')?.addEventListener('click',async()=>{
  if(busy)return;
  if(!window.PlansDriveView.confirm('Replace the Google Drive copy with this device’s progress? Other devices may have changes you will lose.'))return;
  setBusy(true);
  try{await withToken(async()=>{
   const local=currentData();const f=await findFile();if(!f)throw new Error('Cloud copy not found.');
   const {etag}=await readFile(f.id);const digest=await hash(local.payload);
   if(localStorage.getItem(KEY)!==local.raw){setConflict();return;}
   const updated=await writeFile(f.id,local.payload,etag);
   remember({...updated,id:f.id},digest);synced('Cloud copy replaced with this device’s plans');signalSaved();
  });}catch(e){status(e.message,'error');}finally{setBusy(false);}
 });
 $('drive-disconnect')?.addEventListener('click',async()=>{
  if(busy)return;
  setBusy(true);
  try{
   await callAuth('disconnect');setConnection(false);localStorage.removeItem(VERSION);localStorage.removeItem(BASE);queuedSave=false;status('Drive disconnected');
  }catch(e){status(e.message,'error');}finally{setBusy(false);}
 });
 const checkOnReturn=()=>{if(connected&&!busy&&!document.hidden&&navigator.onLine&&Date.now()-lastSync>2000){void startLive();void runSync({allowUpload:true});}};
 window.addEventListener('focus',checkOnReturn);
 document.addEventListener('visibilitychange',checkOnReturn);
 window.addEventListener('online',()=>{if(connected){void startLive();void runSync({allowUpload:true,allowCreate:true});}});
 window.addEventListener('pagehide',stopLive);
 window.addEventListener('pageshow',()=>{if(connected){void startLive();pullFromSignal();}});
 window.setInterval(checkOnReturn,CHECK_INTERVAL_MS);
 restore();
}
window.PlansDriveSync={onLocalSave(){if(connected)void runSync({allowUpload:true,allowCreate:true});}};
document.addEventListener('DOMContentLoaded',init);
})();