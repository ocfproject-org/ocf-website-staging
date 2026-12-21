import hashlib
import json
import sys
from pathlib import Path
from ocf_tools.learning_session import TEMPLATE,plan
from ocf_tools.session import load_template,compose
from ocf_tools.locale import iter_events,LocaleCatalog
from ocf_tools.shared_state_cues import load
from ocf_tools.cue_templates import scan, reject_unexpanded
locale='es'
t=load_template(TEMPLATE)
doc=compose(t,{},title=t['name'],locale=locale,enabled_stages=[])
rev=doc['narration_revision']
print('revision', rev)
cat=LocaleCatalog().with_revision(rev, locale)
registry=load()
cues=[]
rows={}
spoken=0
for event in iter_events(doc):
 if not (key:=event.get('narration_key')):
  assert not event.get('text')
  continue
 assert not event.get('variables')
 entry,res=cat.raw_resource(key,locale,domain='narration',fallback=False)
 assert res.origin_locale==locale and entry.text.strip() and not entry.variables
 text=entry.text
 if entry.cue_template:
  assert entry.cue_template.get('shared_state')==registry['id']
  pieces=scan(text)
  assert {row['symbol'] for row in pieces if 'symbol' in row}==set(entry.cue_template['allowed'])
  def resolve_symbol(symbol):
   info=registry['cues'][symbol]
   assert key in info['authorized_resources']
   literal,origin=cat.raw_resource(info['spoken_key'],locale,domain='narration',fallback=False)
   assert origin.origin_locale==locale and not literal.cue_template and not literal.variables
   reject_unexpanded(literal.text)
   cues.append(symbol)
   return literal.text
  text=''.join(row['text'] if 'text' in row else resolve_symbol(row['symbol']) for row in pieces)
 reject_unexpanded(text)
 assert event['id'] not in rows
 rows[event['id']]=text
 spoken+=1
baseline = [e['id'] for e in iter_events(plan(locale='en-US')['document']) if e.get('text')]
assert list(rows)==baseline and spoken==52
assert cues.count('state.access.open')>=3 and cues.count('state.access.close')>=3
payload='\n\n'.join(rows.values())+'\n'
print('Complete provisional text only',spoken,'events;',cues.count('state.access.open'),'open and',cues.count('state.access.close'),'close refs;',hashlib.sha256(payload.encode()).hexdigest())
try: plan(locale=locale)
except Exception as error:
 assert 'invalid shared-state narration contract' in str(error)
 print('Official renderer stays gated; no review status or published media modified')
else: raise AssertionError('Expected official draft speech guard')
assert hashlib.sha256(payload.encode()).hexdigest()=='9bb005252ea4d4cfb17bc733727c8f7e16451d9712909f075cec47048daa5431'
Path(sys.argv[1]).write_text(payload, encoding='utf-8')
Path(sys.argv[2]).write_text(json.dumps(list(rows.values()), ensure_ascii=False), encoding="utf-8")
