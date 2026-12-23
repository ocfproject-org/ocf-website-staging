import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {project, BASE, AUDIO} from './historical-morning-reading-overlay.mjs';

const [website,audio]=process.argv.slice(2);
assert(website&&audio,'Provide exact Website and Audio Git object stores');
const blob = (repo,ref,path)=>execFileSync('git',['-C',repo,'show',ref+':'+path],{encoding:'utf8'});
const pack=JSON.parse(blob(audio,AUDIO,'docs/localization/historical-human-plus-cues.json'));
const originals=JSON.parse(blob(audio,AUDIO,'scripts/morning_originals.json'));
for(const locale of ['es','pt-BR']){
  const tag=locale.toLowerCase();
  const original=blob(website,BASE,tag+'/practice-assets/js/morning-'+tag+'.js');
  const html=blob(website,BASE,tag+'/my-morning/index.html');
  const result=project(original,html,pack,originals,locale);
  new Function(result.script);
  assert(result.script.includes("kind:'hplus',command,text:entry.text"));
  assert(result.script.includes('historyAccepted'));
  assert(result.script.includes(pack.conventions[locale].originalLabel));
  assert(result.script.includes(pack.rows['hplus-attention-booklet'][locale].cue));
  assert.equal(result.html.replace('v=historical-reading-1','v='+html.match(new RegExp('morning-'+tag+'\\.js\\?v=([\\w-]+)'))[1]),html);
  const missing=structuredClone(pack);
  delete missing.rows['hplus-attention-booklet'];
  assert.throws(()=>project(original,html,missing,originals,locale),/historical identities/);
  assert.throws(()=>project(original.replace('const guideTitle=','const shiftedGuideTitle='),html,pack,originals,locale),/anchor differs/);
}
console.log('Two exact locale projections and rejection checks passed; browser acceptance is separate.');
