'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');

test('realtime auth overlaps SDK loading, registers once, and reconciles once per actual reconnect',async()=>{
 const status={textContent:'',dataset:{},classList:{add(){},remove(){}}};
 let getAuth,sdk,observe,receive,resolveAttach,pulls=0;
 const window={PlansDriveSync:{onRemoteUpdate(){pulls++;}}};
 const document={getElementById:()=>status,createElement:()=>({remove(){}}),head:{appendChild(s){sdk=s;}}};
 const globals={window,document,setTimeout,clearTimeout,AbortSignal,fetch(){
  return new Promise(resolve=>getAuth=()=>resolve({ok:true,json:async()=>({token:'fixture',channel:'plans:'+'a'.repeat(64)})}));
 }};
 const path=join(__dirname,'..','ably-sync.js');
 vm.runInNewContext(readFileSync(path,'utf8'),globals);
 window.PlansAblySync.connect();
 assert.ok(sdk,'SDK loaded asynchronously');
 assert.equal(typeof getAuth,'function','auth begins without waiting for the SDK');
 window.AblyPubSub={createClient(){
  return {
   connection:{state:'connected',on(cb){observe=cb;}},
   channels:{get(){return {subscribe(cb){receive=cb;return new Promise(resolve=>resolveAttach=resolve);}};}},
   close(){}
  };
 }};
 const loaded=sdk.onload;
 loaded();getAuth();
 await new Promise(setImmediate);
 observe({current:'connected'});
 assert.equal(pulls,0,'socket connected is not yet a channel subscription');
 assert.notEqual(status.dataset.state,'ok');
 resolveAttach();
 await new Promise(setImmediate);
 assert.equal(pulls,1,'initial subscription reconciles once');
 observe({current:'connected'});
 assert.equal(pulls,1);
 observe({current:'disconnected'});
 observe({current:'connecting'});
 observe({current:'connected'});
 assert.equal(pulls,2,'after a gap reconcile once');
 receive({name:'progress-changed'});
 assert.equal(pulls,3,'a real signal triggers a pull directly');
 window.PlansAblySync.disconnect();
 receive({name:'progress-changed'});
 assert.equal(pulls,3);
});
