// Source-only overlay for the admitted ES/PT-BR My Morning presentation.
import {execFileSync} from 'node:child_process';
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {pathToFileURL} from 'node:url';

export const BASE = '9f8b49b5f4956c7c29074784d00100f50dbc7719';
export const AUDIO = '5ff8ad42432fc34e6e66a46e217310b8638b7843';
const PACK = 'docs/localization/historical-human-plus-cues.json';
const ORIGINAL = 'scripts/morning_originals.json';
const PINS = {[PACK]:'27f81235a73649e7430287ab0e4054d4399922f6', [ORIGINAL]:'fe0d99859c3e6a43e4fee85a28d7ef2e4ad2eac5'};
function require(ok, message) { if (!ok) throw new Error(message); }
function exact(source, old, append, count=1) {
  require(source.split(old).length-1 === count, 'Reviewed overlay anchor differs: '+old);
  return source.replaceAll(old,()=>append);
}
export function project(script, html, pack, originals, locale) {
  require(locale === 'es' || locale === 'pt-BR','unsupported historical presentation locale');
  require(pack.status === 'provisional-reading-translation','not provisional historical evidence');
  const ids = originals.rows.map(row=>row.id);
  require(new Set(ids).size === ids.length && ids.length === Object.keys(pack.rows).length,'historical identities differ');
  const rows = Object.fromEntries(originals.rows.map(row=>{
    const x = pack.rows[row.id]?.[locale];
    require(x && typeof x.cue === 'string' && x.cue && typeof x.title === 'string' && x.title,'missing pinned historical reading');
    return [row.id,{cue:x.cue,title:x.title,original:row.text}];
  }));
  const {label,originalLabel}=pack.conventions[locale];
  const json=JSON.stringify({rows,label,originalLabel});
  const guide=' const guideTitle=subject=>guideTitles[subject]||store.subjects[subject].title;';
  script=exact(script,guide,guide+[
    '',
    ' const historicalReadings='+json+';',
    ' const historicalKeys=Object.keys(model.historical);',
    ' const historyAccepted=historicalKeys.length===Object.keys(historicalReadings.rows).length && historicalKeys.every(id=>model.historical[id].text===historicalReadings.rows[id]?.original);',
    " const reading=row=>historyAccepted&&row.kind==='hplus'&&row.text===historicalReadings.rows[row.command]?.original?historicalReadings.rows[row.command]:null;",
    ' const visibleCue=row=>reading(row)?.cue??model.cue(row);',
    " const historicalDetail=(row,text)=>(reading(row)?reading(row).title+' — '+reading(row).cue+'. '+historicalReadings.label+'. '+historicalReadings.originalLabel+': '+row.text+'. ':text);",
  ].join('\n'));
  script=exact(script,"details.className='routine-provenance';node('summary',\`Human Plus original ·", "details.className='routine-provenance';const localized=reading(row);node('summary',\`Human Plus original ·");
  script=exact(script,"${display(entry.roleLabel)}`,details);node('p',`${entry.notation}", "${display(entry.roleLabel)}`,details);if(localized){node('p',historicalReadings.label,details);node('p',historicalReadings.originalLabel+': '+row.text,details);}node('p',`${entry.notation}");
  script=exact(script,"model.eligible(row,store.subjects)?model.cue(row):","model.eligible(row,store.subjects)?visibleCue(row):",2);
  script=exact(script,"${model.historical[row.command].title} — ${row.text}.", "${historicalDetail(row,model.historical[row.command].title+' — '+row.text+'. ')}");
  script=exact(script,"const terms=normalize(`${title} ${c.text}","const translated=hp?reading(row):null;\n    const terms=normalize(`${translated?.title||''} ${translated?.cue||''} ${title} ${c.text}");
  script=exact(script,"node('option',`${title} — ${c.text} (${provenance})`,parent)", "node('option',translated?`${translated.title} — ${translated.cue} (${historicalReadings.label})`:`${title} — ${c.text} (${provenance})`,parent)");
  const lang=locale.toLowerCase();
  const file='morning-'+lang+'.js';
  const pattern=new RegExp('('+file.replace('.','\\.')+')\\?v=[A-Za-z0-9_-]+','g');
  require([...html.matchAll(pattern)].length===1,'Reviewed localized HTML script URL differs');
  html=html.replace(pattern,'$1?v=historical-reading-1');
  return {script,html};
}
function git(repo,...args){return execFileSync('git',['-C',repo,...args],{encoding:'utf8',maxBuffer:8*1024*1024}).trimEnd();}
function blob(repo,ref,path){return execFileSync('git',['-C',repo,'show',ref+':'+path],{encoding:'utf8',maxBuffer:8*1024*1024});}
export function stage(website,audio,out) {
  for(const [path,sha] of Object.entries(PINS))
    require(git(audio,'rev-parse',AUDIO+':'+path)===sha,'Unexpected historical Git blob');
  const pack=JSON.parse(blob(audio,AUDIO,PACK));
  const originals=JSON.parse(blob(audio,AUDIO,ORIGINAL));
  const changes=[];
  for(const locale of ['es','pt-BR']){
    const lang=locale.toLowerCase();
    const js=lang+'/practice-assets/js/morning-'+lang+'.js';
    const page=lang+'/my-morning/index.html';
    const result=project(blob(website,BASE,js),blob(website,BASE,page),pack,originals,locale);
    changes.push([js,result.script],[page,result.html]);
  }
  mkdirSync(out);
  for(const [path,text] of changes){const file=join(out,path);mkdirSync(dirname(file),{recursive:true});writeFileSync(file,text,{flag:'wx'});}
  return changes.map(([path])=>path);
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  require(process.argv.length===5,'Usage: node historical-morning-reading-overlay.mjs STAGING_GIT AUDIO_GIT NEW_OVERLAY_DIR');
  console.log(JSON.stringify(stage(...process.argv.slice(2))));
}
