(()=>{'use strict';
const FILE_NAME='plans-sync-v1.json', KEY='plans-app-v1', VERSION='plans-drive-remote-version-v1';
const $=id=>document.getElementById(id);
let accessToken=null, tokenUntil=0, pendingToken=null, fileId=null, busy=false, connected=false;
const status=(message,state='')=>{const el=$('drive-status');if(el){el.textContent=message;el.dataset.state=state;}};
const setBusy=value=>{busy=value;for(const id of ['drive-sync-now','drive-connect','drive-disconnect','drive-use-cloud','drive-overwrite-cloud']){const b=$(id);if(b)b.disabled=value;}};
function setConnection(value){
 connected=value;
 $('drive-connect').textContent=value?'Google Drive connected':'Connect Google Drive';
 if(!value){accessToken=null;tokenUntil=0;$('drive-conflict-actions')?.classList.add('hidden');}
}
const headers=()=>({Authorization:'Bearer '+accessToken});
async function api(url,options={}){const r=await fetch('https://www.googleapis.com/drive/v3/'+url,{...options,headers:{...headers(),...(options.headers||{})}});if(!r.ok)throw new Error('Google Drive request failed ('+r.status+').');return r.status===204?null:r.json();}
async function findFile(){const q=encodeURIComponent("name='"+FILE_NAME+"' and 'appDataFolder' in parents and trashed=false");const data=await api('files?q='+q+'&spaces=appDataFolder&fields=files(id,name,modifiedTime,version)');return data.files?.[0]||null;}
async function readFile(id){const r=await fetch('https://www.googleapis.com/drive/v3/files/'+id+'?alt=media',{headers:headers()});if(!r.ok)throw new Error('Could not download your cloud copy.');return r.json();}
async function writeFile(id,payload){
 const boundary='plans_sync_boundary_'+Math.random().toString(36).slice(2);
 const metadata=JSON.stringify({name:FILE_NAME,mimeType:'application/json',...(id?{}:{parents:['appDataFolder']})});
 const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+metadata+'\r\n--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(payload)+'\r\n--'+boundary+'--';
 const url=id?'https://www.googleapis.com/upload/drive/v3/files/'+id+'?uploadType=multipart&fields=id,version,modifiedTime':'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,version,modifiedTime';
 const r=await fetch(url,{method:id?'PATCH':'POST',headers:{...headers(),'Content-Type':'multipart/related; boundary='+boundary},body});
 if(!r.ok)throw new Error('Could not save to Google Drive ('+r.status+').');return r.json();
}
function currentData(){const raw=localStorage.getItem(KEY);if(!raw)throw new Error('There is no saved plan data on this device yet.');const parsed=JSON.parse(raw);if(parsed.version!==3||!Array.isArray(parsed.plans))throw new Error('Your local plan data could not be validated.');return parsed;}
function storeRemote(payload){if(payload?.version!==3||!Array.isArray(payload.plans))throw new Error('The cloud copy has an unsupported format.');localStorage.setItem(KEY,JSON.stringify(payload));localStorage.setItem(VERSION,String(fileVersion));location.reload();}
let fileVersion=null;
const versionKey=file=>file.id+':'+String(file.version||'');
async function sync({force=false}={}){
 if(!accessToken)throw new Error('Connect Google Drive first.');
 const found=await findFile();fileId=found?.id||null;
 if(!found){const created=await writeFile(null,currentData());fileId=created.id;fileVersion=versionKey(created);localStorage.setItem(VERSION,fileVersion);status('Synced to Google Drive','ok');return;}
 fileVersion=versionKey(found);
 const seen=localStorage.getItem(VERSION);
 if(!force&&seen&&fileVersion!==seen){status('A newer cloud copy exists. Choose which copy to keep.','conflict');$('drive-conflict-actions')?.classList.remove('hidden');return;}
 if(!seen){
  const cloud=await readFile(found.id);
  const local=currentData();
  const useCloud=confirm('A Plans backup already exists in Google Drive. Choose OK to restore it on this device, or Cancel to keep this device’s plans and upload them to Drive.');
  if(useCloud){storeRemote(cloud);return;}
  const updated=await writeFile(found.id,local);fileVersion=versionKey({...updated,id:found.id,version:updated.version||found.version});localStorage.setItem(VERSION,fileVersion);status('This device is now synced','ok');return;
 }
 const updated=await writeFile(found.id,currentData());fileVersion=versionKey({...updated,id:found.id,version:updated.version||found.version});localStorage.setItem(VERSION,fileVersion);status('Synced to Google Drive','ok');$('drive-conflict-actions')?.classList.add('hidden');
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
  if(outcome==='connected'&&active)await sync();
  else if(outcome==='not-connected')status('Google Drive connection was not completed.','error');
  else if(outcome==='unavailable')status('Google Drive sync is temporarily unavailable.','error');
  else if(active)status('Google Drive connected','ok');
  else if(legacy)status('Reconnect Google Drive once to keep sync on after refresh.');
 }catch(e){status(e.message,'error');}
 finally{setBusy(false);}
}
function init(){
 const button=$('drive-menu-button'),menu=$('drive-menu');if(!button||!menu)return;
 button.addEventListener('click',()=>{const open=menu.classList.toggle('hidden')===false;button.setAttribute('aria-expanded',String(open));});
 document.addEventListener('click',e=>{if(!menu.contains(e.target)&&!button.contains(e.target)){menu.classList.add('hidden');button.setAttribute('aria-expanded','false');}});
 $('drive-connect').addEventListener('click',()=>connect(true));
 $('drive-sync-now').addEventListener('click',async()=>{setBusy(true);try{await withToken(()=>sync());}catch(e){status(e.message,'error');}finally{setBusy(false);}});
 $('drive-use-cloud')?.addEventListener('click',async()=>{setBusy(true);try{await withToken(async()=>{const f=await findFile();if(!f)throw new Error('Cloud copy not found.');const cloud=await readFile(f.id);fileVersion=versionKey(f);storeRemote(cloud);});}catch(e){status(e.message,'error');}finally{setBusy(false);}});
 $('drive-overwrite-cloud')?.addEventListener('click',async()=>{setBusy(true);try{await withToken(async()=>{const f=await findFile();if(!f)throw new Error('Cloud copy not found.');const updated=await writeFile(f.id,currentData());fileVersion=versionKey({...updated,id:f.id,version:updated.version||f.version});localStorage.setItem(VERSION,fileVersion);$('drive-conflict-actions').classList.add('hidden');status('Cloud copy replaced with this device’s plans','ok');});}catch(e){status(e.message,'error');}finally{setBusy(false);}});
 $('drive-disconnect')?.addEventListener('click',async()=>{
  if(busy)return;
  setBusy(true);
  try{
   await callAuth('disconnect');setConnection(false);localStorage.removeItem(VERSION);status('Drive disconnected');
  }catch(e){status(e.message,'error');}finally{setBusy(false);}
 });
 restore();
}
window.PlansDriveSync={init,onLocalSave(){if(!connected||busy)return;withToken(()=>sync()).catch(e=>status(e.message,'error'));}};
document.addEventListener('DOMContentLoaded',init);
})();