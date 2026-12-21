(() => {
 'use strict';
 const marker=document.querySelector('script[data-ocf-smart-play]');
 const worker=marker?.dataset.serviceWorker ? new URL(marker.dataset.serviceWorker,location.origin) : null;
 const scope=new URL('./',worker||location.origin);
 const manifest=new URL('assets/data/smart-play/registry.json',scope);
 const readRegistry=async()=>{
  const r=await fetch(manifest,{cache:'no-cache',redirect:'error',credentials:'omit'});
  if(!r.ok)throw Error('Smart Play is not configured');
  return r.json();
 };
 window.ocfPublicSmartRegistry=readRegistry().catch(()=>null);
 // Edition and function identity are checked before any audio source is changed.
 window.ocfPublicSmartEligible=new Set(["OCF-AUT-001", "OCF-BOD-001", "OCF-BOD-002", "OCF-BOD-003", "OCF-BOD-004", "OCF-BOD-005", "OCF-BOD-006", "OCF-BOD-007", "OCF-BOD-008", "OCF-BOD-009", "OCF-BOD-010", "OCF-BOD-011", "OCF-BOD-012", "OCF-BOD-013", "OCF-BOD-014", "OCF-BOD-015", "OCF-COG-001", "OCF-COG-002", "OCF-COG-003", "OCF-COG-004", "OCF-COG-005", "OCF-COG-006", "OCF-COG-007", "OCF-COM-001", "OCF-EMG-001", "OCF-EMG-002", "OCF-EMO-001", "OCF-EMO-002", "OCF-EMO-003", "OCF-EXP-001", "OCF-EXP-002", "OCF-EXP-003", "OCF-EXP-005", "OCF-EXP-006", "OCF-EXP-007", "OCF-FND-001", "OCF-FND-002", "OCF-FND-003", "OCF-FND-004", "OCF-FND-005", "OCF-FND-006", "OCF-LIF-001", "OCF-PRF-001", "OCF-PRF-002", "OCF-PRF-003", "OCF-PRF-004", "OCF-PRF-005", "OCF-PRF-006", "OCF-SEN-001", "OCF-SEN-002", "OCF-SEN-003", "OCF-SEN-004", "OCF-SEN-005", "OCF-SLP-001", "OCF-SLP-002", "OCF-SLP-003", "OCF-SLP-004", "OCF-SLP-005", "OCF-SLP-006"]);
 const manager=navigator.serviceWorker;
 window.ocfPublicSmartAudio=(async()=>{
  if(!manager||!worker||worker.origin!==location.origin)return null;
  const reg=await window.ocfPublicSmartRegistry;
  if(!reg)return null;
  const expected=worker.href;
  const isCurrent=()=>manager.controller?.scriptURL===expected;
  try{
   await manager.register(expected,{type:'module',scope:scope.pathname,updateViaCache:'none'});
   if(!isCurrent())await new Promise((resolve,reject)=>{
    const updated=()=>{if(isCurrent()){clearTimeout(timer);manager.removeEventListener('controllerchange',updated);resolve();}};
    const timer=setTimeout(()=>{manager.removeEventListener('controllerchange',updated);reject();},7000);
    manager.addEventListener('controllerchange',updated);updated();
   });
   return new URL('__ocf-smart/',scope).pathname;
  }catch{return null;}
 })();
})();
