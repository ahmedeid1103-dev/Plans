(()=>{'use strict';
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
async function requestRealtimeAuth(){
 const response=await fetch('/api/ably-token',{
  method:'POST',credentials:'same-origin',cache:'no-store'
 });
 if(!response.ok)throw new Error('Ably authentication failed ('+response.status+').');
 const result=await response.json();
 if(typeof result.token!=='string'||!/^plans:[a-f0-9]{64}$/.test(result.channel||''))throw new Error('Invalid realtime authorization response.');
 return result;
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
  const initialAuth=await requestRealtimeAuth();
  if(!enabled||attempt!==generation)return;
  const channelName=initialAuth.channel;
  let initialToken=initialAuth.token;
  instance=window.AblyPubSub.createClient({
   authCallback:async(_tokenParams,callback)=>{
    try{
     let auth;
     if(initialToken){auth={token:initialToken,channel:channelName};initialToken=null;}
     else auth=await requestRealtimeAuth();
     if(auth.channel!==channelName)throw new Error('The connected Google Drive account changed.');
     callback(null,auth.token);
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
  const nextChannel=instance.channels.get(channelName);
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