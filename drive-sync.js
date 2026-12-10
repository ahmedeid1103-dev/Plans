(()=>{'use strict';
const CLIENT_ID='482594093372-s9q9dsnodioqvt1qi2fav1pq7jk1ke2j.apps.googleusercontent.com';
const SCOPE='https://www.googleapis.com/auth/drive.appdata';
const FILE_NAME='plans-sync-v1.json', KEY='plans-app-v1', CONNECTED='plans-drive-connected-v1', VERSION='plans-drive-remote-version-v1';
const $=id=>document.getElementById(id);
let tokenClient=null, accessToken=null, fileId=null, busy=false, connected=false;
const status=(message,state='')=>{const el=$('drive-status');if(el){el.textContent=message;el.dataset.state=state;}};
const setBusy=value=>{busy=value;const b=$('drive-sync-now');if(b)b.disabled=value;};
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
async function sync({force=false}={}){
 if(!accessToken)throw new Error('Connect Google Drive first.');
 const found=await findFile();fileId=found?.id||null;
 if(!found){const created=await writeFile(null,currentData());fileId=created.id;fileVersion=String(created.version||'');localStorage.setItem(VERSION,fileVersion);status('Synced to Google Drive','ok');return;}
 fileVersion=String(found.version||'');
 const seen=localStorage.getItem(VERSION);
 if(!force&&seen&&String(found.version)!==seen){status('A newer cloud copy exists. Choose which copy to keep.','conflict');$('drive-conflict-actions')?.classList.remove('hidden');return;}
 if(!seen){
  const cloud=await readFile(found.id);
  const local=currentData();
  const useCloud=confirm('A Plans backup already exists in Google Drive. Choose OK to restore it on this device, or Cancel to keep this device’s plans and upload them to Drive.');
  if(useCloud){storeRemote(cloud);return;}
  const updated=await writeFile(found.id,local);fileVersion=String(updated.version||found.version);localStorage.setItem(VERSION,fileVersion);status('This device is now synced','ok');return;
 }
 const updated=await writeFile(found.id,currentData());fileVersion=String(updated.version||found.version);localStorage.setItem(VERSION,fileVersion);status('Synced to Google Drive','ok');$('drive-conflict-actions')?.classList.add('hidden');
}
function requestToken(promptValue=''){
 return new Promise((resolve,reject)=>{
  if(!window.google?.accounts?.oauth2){reject(new Error('Google authorization could not load. Check your connection and reload.'));return;}
  if(!tokenClient)tokenClient=google.accounts.oauth2.initTokenClient({client_id:CLIENT_ID,scope:SCOPE,include_granted_scopes:true,callback:response=>{if(response.error){reject(new Error(response.error_description||response.error));return;}accessToken=response.access_token;resolve(accessToken);}});
  tokenClient.requestAccessToken({prompt:promptValue});
 });
}
async function connect(interactive=true){
 setBusy(true);status('Connecting to Google Drive…');
 try{await requestToken(interactive?'consent':'');connected=true;localStorage.setItem(CONNECTED,'1');await sync();$('drive-connect').textContent='Google Drive connected';}
 catch(e){status(e.message,'error');if(interactive){connected=false;localStorage.removeItem(CONNECTED);}}
 finally{setBusy(false);}
}
async function withToken(action){if(!accessToken)await requestToken('');return action();}
function init(){
 const button=$('drive-menu-button'),menu=$('drive-menu');if(!button||!menu)return;
 button.addEventListener('click',()=>{const open=menu.classList.toggle('hidden')===false;button.setAttribute('aria-expanded',String(open));});
 document.addEventListener('click',e=>{if(!menu.contains(e.target)&&!button.contains(e.target)){menu.classList.add('hidden');button.setAttribute('aria-expanded','false');}});
 $('drive-connect').addEventListener('click',()=>connect(true));
 $('drive-sync-now').addEventListener('click',async()=>{setBusy(true);try{await withToken(()=>sync());}catch(e){status(e.message,'error');}finally{setBusy(false);}});
 $('drive-use-cloud')?.addEventListener('click',async()=>{setBusy(true);try{await withToken(async()=>{const f=await findFile();if(!f)throw new Error('Cloud copy not found.');const cloud=await readFile(f.id);fileVersion=String(f.version||'');storeRemote(cloud);});}catch(e){status(e.message,'error');}finally{setBusy(false);}});
 $('drive-overwrite-cloud')?.addEventListener('click',async()=>{setBusy(true);try{await withToken(async()=>{const f=await findFile();if(!f)throw new Error('Cloud copy not found.');const updated=await writeFile(f.id,currentData());fileVersion=String(updated.version||f.version);localStorage.setItem(VERSION,fileVersion);$('drive-conflict-actions').classList.add('hidden');status('Cloud copy replaced with this device’s plans','ok');});}catch(e){status(e.message,'error');}finally{setBusy(false);}});
 $('drive-disconnect')?.addEventListener('click',()=>{connected=false;accessToken=null;localStorage.removeItem(CONNECTED);localStorage.removeItem(VERSION);$('drive-connect').textContent='Connect Google Drive';status('Drive disconnected');});
 if(localStorage.getItem(CONNECTED)==='1'){connected=true;$('drive-connect').textContent='Google Drive connected';connect(false);}
}
window.PlansDriveSync={init,onLocalSave(){if(!connected||busy)return;withToken(()=>sync()).catch(e=>status(e.message,'error'));}};
document.addEventListener('DOMContentLoaded',init);
})();