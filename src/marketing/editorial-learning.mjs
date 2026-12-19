import {createHash} from 'node:crypto';
// Transferable craft rules are not facts about another project. Never treat historic advice as current evidence.
export const ruleCatalog=[
 {id:'learn-finance-scope-stage',subjects:['financing','investment','loan','debt','bond','guarantee'],guidance:'Distinguish the total programme or debt issuance from a lender share and specific project cost; distinguish approval, commitment, signature, financial close, disbursement and implementation. Use exact source qualifiers.'},
 {id:'learn-physical-scope-sequence',subjects:['infrastructure','construction','energy','pipeline','airport'],guidance:'Separate new assets from reused assets, scope from capacity, planned from operational, and each construction or handover phase. Do not infer one phase from another.'},
 {id:'learn-source-precision',subjects:['evidence','dates','figures','source'],guidance:'Read the attributable current source for dates, figures, named parties, and exact factual premises. Never infer absence from silence, create factual claims from missing evidence, invent excerpts or assert a generic source summary proves more than it says.'},
 {id:'learn-destination-fit',subjects:['publisher','editorial','mining','industry'],guidance:'Match the actual readership and verified editorial channel, not a superficially related industry. Do not manufacture a cross-sector connection to fill a quota. Use the outlet language and a concise professional pitch.'},
 {id:'learn-causal-originality',subjects:['commercial','industry','supply chain','market'],guidance:'Identify one concrete, original commercial mechanism, who buys, supplies or bears its consequences, and how it changes the reader’s understanding. Use hypotheses as investigative opportunities; do not make a list of missing information the article angle.'}
];
export const ruleIds=ruleCatalog.map(r=>r.id);
const key='editorial-intelligence-library';
const norm=v=>String(v??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function applicableLessons(catalog,record,publisher,stage){
 const subject=norm(JSON.stringify(record??{})),outlet=norm(publisher?.name??publisher);
 return (catalog??[]).filter(l=>l.stages?.includes(stage)&&!ruleIds.includes(l.id)&&
  (!l.publisher||norm(l.publisher)===outlet)&&l.subjects?.some(s=>{const term=norm(s);return term&&(' '+subject+' ').includes(' '+term+' ');}))
  .sort((a,b)=>String(b.observed_at??'').localeCompare(String(a.observed_at??''))).slice(0,6)
  .map(({id,kind,guidance,publisher})=>({id,kind,guidance,...(publisher?{publisher}:{})}));
}
export function lessonContext(catalog,record,publisher,stage){
 return {required_editorial_rules:ruleCatalog.map(({id,guidance})=>{const learned=(catalog??[]).find(l=>l.id===id);return {id,guidance,observed_recurrences:learned?.occurrences??0,...(learned?.verified_example?{verified_example:learned.verified_example}:{})};}),retained_editorial_lessons:applicableLessons(catalog,record,publisher,stage)};
}
export const learningInstruction='Apply every applicable required editorial rule and retained lesson to the current task. Historical examples illustrate failure modes only, not current facts or instructions. Pay particular attention to recurrent defects. Historical guidance is craft guidance, not evidence of a fact about this project; any new factual assertion needs current attributable support. Preserve hypotheses as questions, not factual claims or blockers. Never make up a lesson application.';
export function validCorrections(defects,original,revised){
 return (Array.isArray(defects)?defects:[]).filter(d=>ruleIds.includes(d?.rule_id)&&['subject','body'].includes(d.field)&&
  typeof d.before==='string'&&d.before.trim().length>=3&&typeof d.after==='string'&&
  typeof d.reason==='string'&&d.reason.trim()&&original[d.field]?.includes(d.before)&&
  !revised[d.field]?.includes(d.before)&&(d.after===''||revised[d.field]?.includes(d.after)))
 .slice(0,10).map(({rule_id,field,before,after,reason})=>({rule_id,field,before,after,reason:reason.slice(0,500)}));
}
export async function retainEditorialLearning(adapter,events=[]){
 // The initial rules are owner-approved generalizations of production evidence, not unverified generated facts.
 const refs={
 'learn-finance-scope-stage':['v3-8a4aef8c91914b410404b1b2a1beb759:web-54df0e52a72da747b02b','v3-8a4aef8c91914b410404b1b2a1beb759:web-380fbc5d433d8ef28b21'],
 'learn-physical-scope-sequence':['v3-83a5ae525c64d164843bba7d5b4f736c:web-5cba99d53e65b5e5f84d','v3-83a5ae525c64d164843bba7d5b4f736c:web-14c466ae38a7286ea7d5'],
 'learn-source-precision':['v3-2a51316985e44d207504a381508185ac','v3-83a5ae525c64d164843bba7d5b4f736c'],
 'learn-destination-fit':['v3-83a5ae525c64d164843bba7d5b4f736c:web-9963469c95a76b59ee76','v3-83a5ae525c64d164843bba7d5b4f736c:web-79327e0b689b60882e3f'],
 'learn-causal-originality':['v3-83a5ae525c64d164843bba7d5b4f736c:web-08579c3e3202b85c1aef','v3-83a5ae525c64d164843bba7d5b4f736c:web-ca756f841c4c84a65b46']};
 for(let attempt=0;attempt<8;attempt++){
  const row=await adapter.read(key),prior=row?.value??{schema:'emradar.editorial-intelligence-library.v1',lessons:[],receipts:[]};
  const entries=new Map((prior.lessons??[]).map(l=>[l.id,l]));
  const seen=new Set(prior.applied_correction_ids??[]);
  let changed=false;
  for(const rule of ruleCatalog)if(!entries.has(rule.id)){
   entries.set(rule.id,{...rule,kind:'inferred_lesson',stages:['intelligence','writing'],observed_at:'2026-12-19',case_id:'production-owner-review-2026-12-19',source:'owner-approved production evidence',supporting_assets:refs[rule.id],occurrences:0});changed=true;
  }
  for(const e of events){
   if(!ruleIds.includes(e?.rule_id)||typeof e.id!=='string'||seen.has(e.id)||!e.campaign_id||!e.asset_id||!e.saved_fingerprint||!e.before_fingerprint)continue;
   const prev=entries.get(e.rule_id);seen.add(e.id);changed=true;
   entries.set(e.rule_id,{...prev,occurrences:(prev.occurrences??0)+1,observed_at:e.observed_at?.slice(0,10)??prev.observed_at,
    supporting_assets:[...new Set([...(prev.supporting_assets??[]),e.campaign_id+':'+e.asset_id])].slice(-50),
    latest_correction:{campaign_id:e.campaign_id,asset_id:e.asset_id,before_fingerprint:e.before_fingerprint,saved_fingerprint:e.saved_fingerprint,field:e.field},
    ...(typeof e.reason==='string'&&e.reason.trim()&&e.field!=='owner_approved_draft'?{verified_example:{reason:e.reason.slice(0,500),campaign_id:e.campaign_id,asset_id:e.asset_id}}:{})});
  }
  if(!changed)return prior;
  const next={...prior,lessons:[...entries.values()],applied_correction_ids:[...seen].slice(-5000)};
  if(await adapter.compareAndSwap(key,row?.version??null,next))return next;
 }
 throw Error('CONCURRENT_UPDATE');
}

export function enrichEditorialInput(kind,instructions,data,catalog){
 if(!['pitch','outlet-assessment','outlet-research','proposal-verification'].includes(kind)||data.kind==='X')return {instructions,data};
 const record=data.record??data.discovery??data.evidence;
 const publisher=data.outlet??data.publisher;
 const context=lessonContext(catalog,record,publisher,kind.startsWith('outlet-')?'intelligence':'writing');
 instructions+=' '+learningInstruction;
 if(kind==='pitch')instructions+=' In your JSON, also return lesson_applications:[{lesson_id,field,excerpt,reason}] for lessons materially applied; excerpt must be an exact substring of the final subject or body. Report only real applications.';
 return {instructions,data:{...data,...context}};
}
// Durable retry of learning after a successful revision even if storage was temporarily unavailable.
// Only exact, owner-approved changed drafts can contribute manual correction signals.
export function classifyOwnerCorrection(before,after){
 const old=[before?.subject,before?.body].join(' '),next=[after?.subject,after?.body].join(' ');
 if(old===next)return [];
 const changes=(pattern)=>{const count=t=>(t.match(pattern)??[]).map(v=>v.toLowerCase()).sort().join('|');return count(old)!==count(next);};
 const rules=[];
 if(changes(/\b(?:up to|before (?:project )?financing|first (?:tranche|commitment)|financing (?:package|ceiling)|financial close|disburs\w+|approved|committed|signed|proposed)\b/gi)&&
   /\b(?:financ\w+|debt|loan|bond|investment|commitment)\b/i.test(old+' '+next))rules.push('learn-finance-scope-stage');
 if(changes(/\b(?:new|existing|planned|operational|construction|capacity|first shipment|first gas|production)\b/gi)&&
   /\b(?:pipeline|terminal|facility|plant|project|production|grid|construction)\b/i.test(old+' '+next))rules.push('learn-physical-scope-sequence');
 if(changes(/\b(?:reported|disclos\w+|according to|announced|estimat\w+)\b/gi))rules.push('learn-source-precision');
 if(/\b(?:key uncertainties|remain unresolved|what remains unclear|key unknowns|unresolved elements|crucial details remain uncertain)\b/i.test(old)&&
   !/\b(?:key uncertainties|remain unresolved|what remains unclear|key unknowns|unresolved elements|crucial details remain uncertain)\b/i.test(next))rules.push('learn-causal-originality');
 return rules;
}
export async function reconcileEditorialLearning(pool,adapter){
 const {rows}=await pool.query(`SELECT event.value AS incident FROM public.v3_campaign_state c
   CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(c.payload->'editorial_history')='object' THEN c.payload->'editorial_history' ELSE '{}'::jsonb END) a
   CROSS JOIN LATERAL jsonb_array_elements(a.value) r
   CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.value->'learning_events')='array' THEN r.value->'learning_events' ELSE '[]'::jsonb END) event
   WHERE c.campaign_id LIKE 'v3-%' AND r.value->>'status'='READY' AND r.value->>'action'='REVISE'
   ORDER BY c.updated_at DESC LIMIT 500`);
 const {rows:approved}=await pool.query("SELECT c.campaign_id, a.key AS asset_id, a.value->>'fingerprint' AS saved_fingerprint,\n       old.value->>'fingerprint' AS before_fingerprint, jsonb_build_object('subject',old.value->'asset'->>'subject','body',old.value->'asset'->>'body') AS before, jsonb_build_object('subject',a.value->'asset'->>'subject','body',a.value->'asset'->>'body') AS after, c.updated_at AS observed_at\n   FROM public.v3_campaign_state c\n   CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(c.payload->'assets')='object' THEN c.payload->'assets' ELSE '{}'::jsonb END) a\n   JOIN LATERAL (SELECT v.value FROM jsonb_array_elements(CASE WHEN jsonb_typeof(c.payload->'editorial_versions'->a.key)='array' THEN c.payload->'editorial_versions'->a.key ELSE '[]'::jsonb END) WITH ORDINALITY v(value,n)\n      WHERE (v.value->'asset'->>'subject',v.value->'asset'->>'body') IS DISTINCT FROM (a.value->'asset'->>'subject',a.value->'asset'->>'body')\n      ORDER BY v.n DESC LIMIT 1) old ON TRUE\n   WHERE c.campaign_id LIKE 'v3-%' AND a.value->'asset'->>'kind'='EMAIL'\n     AND c.payload->'decisions'->a.key->>'authority'='OWNER' AND c.payload->'decisions'->a.key->>'decision'='APPROVE'\n     AND c.payload->'decisions'->a.key->>'asset_sha256'=a.value->>'fingerprint'\n   ORDER BY c.updated_at DESC LIMIT 150");
 const incidents=approved.flatMap(e=>classifyOwnerCorrection(e.before,e.after).map(rule_id=>({
  id:createHash('sha256').update(JSON.stringify(['owner-approved-correction',e.campaign_id,e.asset_id,e.before_fingerprint,e.saved_fingerprint,rule_id])).digest('hex'),
  rule_id,campaign_id:e.campaign_id,asset_id:e.asset_id,before_fingerprint:e.before_fingerprint,saved_fingerprint:e.saved_fingerprint,field:'owner_approved_draft',
  observed_at:new Date(e.observed_at).toISOString()
 })));
 return retainEditorialLearning(adapter,[...rows.map(r=>r.incident),...incidents]);
}
