(()=>{'use strict';
const CHANNEL='plans:sync';
const CLIENT_ID_KEY='plans-ably-client-id-v1';
function createUuid(){
 if(window.crypto?.randomUUID)return window.crypto.randomUUID();
 const bytes=window.crypto.getRandomValues(new Uint8Array(16));
 bytes[6]=(bytes[6]&0x0f)|0x40;
 bytes[8]=(bytes[8]&0x3f)|0x80;
 const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
}
function getClientId(){
 try{
  const stored=localStorage.getItem(CLIENT_ID_KEY);
  if(stored&&/^plans-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(stored))return stored;
  const value='plans-'+createUuid();
  localStorage.setItem(CLIENT_ID_KEY,value);
  return value;
 }catch{return 'plans-'+createUuid();}
}
const CLIENT_ID=getClientId();
const $=id=>document.getElementById(id);
let client=null,channel=null,connecting=false,enabled=false,generation=0,retryTimer=null,sdkPromise=null;
const translate=message=>window.PlansDriveView?.translate(message)||message;
function show(message,state=''){
 const el=$('drive-realtime-status');
 if(!el)return;
 el.textContent=translate(message);
 el.dataset.state=state;
 el.classList.remove('hidden');
}
function hide(){
 const el=$('drive-realtime-status');
 if(!el)return;
 el.classList.add('hidden');
 el.textContent='';
 delete el.dataset.state;
}
function loadSdk(){
 if(window.AblyPubSub?.createClient)return Promise.resolve(true);
 if(sdkPromise)return sdkPromise;
 sdkPromise=new Promise(resolve=>{
  const script=document.createElement('script');
  script.src='https://cdn.ably.com/lib/ably.min-3.js';
  script.async=true;
  script.onload=()=>resolve(!!window.AblyPubSub?.createClient);
  script.onerror=()=>resolve(false);
  document.head.appendChild(script);
 }).finally(()=>{sdkPromise=null;});
 return sdkPromise;
}
function scheduleRetry(){
 clearTimeout(retryTimer);
 retryTimer=setTimeout(()=>{retryTimer=null;void connect();},30000);
}
function connectionChanged(change,attempt){
 if(attempt!==generation)return;
 const state=change?.current||client?.connection?.state;
 if(state==='connected'){
  show('Realtime sync connected','ok');
  window.PlansDriveSync?.onRemoteUpdate?.();
 }else if(state==='connecting'||state==='disconnected'||state==='suspended'){
  show('Realtime sync reconnecting…','');
 }else if(state==='failed'){
  show('Realtime sync unavailable — automatic Drive checks remain active.','error');
  const failed=client;
  client=null;
  channel=null;
  try{failed?.close();}catch{}
  if(enabled)scheduleRetry();
 }
}
async function connect(){
 if(!enabled||client||connecting)return;
 connecting=true;
 const attempt=++generation;
 show('Connecting realtime sync…');
 let instance=null;
 try{
  if(!await loadSdk())throw new Error('Ably browser SDK could not be loaded.');
  if(!enabled||attempt!==generation)return;
  instance=window.AblyPubSub.createClient({
   clientId:CLIENT_ID,
   authCallback:async(_tokenParams,callback)=>{
    try{
     const response=await fetch('/api/ably-token?clientId='+encodeURIComponent(CLIENT_ID),{
      method:'POST',credentials:'same-origin',cache:'no-store'
     });
     if(!response.ok)throw new Error('Ably authentication failed ('+response.status+').');
     callback(null,await response.text());
    }catch(error){callback(error,null);}
   },
   autoConnect:true,
   disconnectedRetryTimeout:15000,
   suspendedRetryTimeout:30000,
   closeOnUnload:true,
   logLevel:0
  });
  client=instance;
  instance.connection.on(change=>connectionChanged(change,attempt));
  const nextChannel=instance.channels.get(CHANNEL);
  channel=nextChannel;
  await nextChannel.subscribe(message=>{
   if(attempt!==generation||!enabled)return;
   if(message?.name==='progress-changed')window.PlansDriveSync?.onRemoteUpdate?.();
  });
  if(attempt===generation&&enabled&&client===instance){
   show('Realtime sync connected','ok');
   window.PlansDriveSync?.onRemoteUpdate?.();
  }
 }catch(error){
  if(attempt===generation){
   if(client===instance)client=null;
   channel=null;
   try{instance?.close();}catch{}
   show('Realtime sync unavailable — automatic Drive checks remain active.','error');
   if(enabled)scheduleRetry();
  }
 }finally{
  if(attempt===generation)connecting=false;
 }
}
function disconnect(){
 enabled=false;
 generation++;
 clearTimeout(retryTimer);
 retryTimer=null;
 const current=client;
 client=null;
 channel=null;
 connecting=false;
 try{current?.close();}catch{}
 hide();
}
function notifyFailed(){
 show('Realtime sync unavailable — automatic Drive checks remain active.','error');
}
function notifyPublished(){
 if(client?.connection?.state==='connected')show('Realtime sync connected','ok');
}
window.PlansAblySync={connect(){enabled=true;void connect();},disconnect,notifyFailed,notifyPublished};
})();