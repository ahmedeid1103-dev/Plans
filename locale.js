'use strict';
(function(root){
function lookup(dict,key){return typeof key==='string'&&Object.hasOwn(dict,key)&&typeof dict[key]==='string'?dict[key]:key;}
function translator(lang,ui,seedDict,originals){
 const tr=value=>lang==='ar'?lookup(ui,value):value;
 const text=(value,original)=>lang==='ar'&&typeof original==='string'&&value===original?lookup(seedDict,value):value;
 const originalPlan=p=>originals.find(x=>x.id===p.id);
 const originalPhase=(p,ph)=>originalPlan(p)?.phases.find(x=>x.id===ph.id);
 return {tr,plan:(p,k)=>text(p[k],originalPlan(p)?.[k]),phase:(p,ph,k)=>text(ph[k],originalPhase(p,ph)?.[k]),task:(p,ph,t,k)=>text(t[k],originalPhase(p,ph)?.tasks.find(x=>x.id===t.id)?.[k])};
}
const api={lookup,translator};if(typeof module==='object'&&module.exports)module.exports=api;else root.PlansLocale=api;
})(globalThis);
