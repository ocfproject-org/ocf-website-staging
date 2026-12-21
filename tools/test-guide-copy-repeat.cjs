const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('es/practice-assets/js/docs-es.js','utf8');
const block=code.slice(code.indexOf("  for (const button of document.querySelectorAll('[data-copy]'))"),code.indexOf('  const technicalNotes'));
let read='', click;
const timers=new Set();
const button={textContent:'Copiar el nombre sugerido',dataset:{copy:'Exact English FLAC.flac'},addEventListener:(_name,f)=>{click=f}};
vm.runInNewContext(block,{document:{querySelectorAll:()=>[button]},navigator:{clipboard:{writeText:async v=>{read=v}}},window:{clearTimeout:t=>timers.delete(t),setTimeout:f=>(timers.add(f),f)}});
(async()=>{
 await click();
 await click();
 assert.equal(read,'Exact English FLAC.flac');
 assert.equal(button.textContent,'Copiado');
 assert.equal(timers.size,1);
 for(const callback of timers)callback();
 assert.equal(button.textContent,'Copiar el nombre sugerido');
 console.log('Rapid repeat copy restores Spanish label and retains exact filename');
})().catch(e=>{console.error(e);process.exit(1);});
