import {lessonApplies} from '../../vendor/emradar-v3-authoritative/clean/editorial-lessons.js';
import {createHash} from 'node:crypto';
// Transferable craft rules are not facts about another project. Never treat historic advice as current evidence.
export const ruleCatalog=[
 {id:'learn-finance-scope-stage',subjects:['financing','investment','loan','debt','bond','guarantee'],guidance:'Distinguish the total programme or debt issuance from a lender share and specific project cost; distinguish approval, commitment, signature, financial close, disbursement and implementation. Use exact source qualifiers in both subject and body; a quantity with a maximum is not an exact contracted or delivered amount.'},
 {id:'learn-physical-scope-sequence',subjects:['infrastructure','construction','energy','pipeline','airport'],guidance:'Separate new assets from reused assets, scope from capacity, planned from operational, and each construction or handover phase. Do not infer one phase from another.'},
 {id:'learn-source-precision',subjects:['evidence','dates','figures','source'],guidance:'Read the attributable current source for dates, figures, named parties, and exact factual premises. Never infer absence from silence, create factual claims from missing evidence, invent excerpts or assert a generic source summary proves more than it says.'},
 {id:'learn-destination-fit',subjects:['publisher','editorial','mining','industry'],guidance:'Match the actual readership and use the verified editorial recipient, not a superficially related industry. Whether an editorial publication accepts or commissions external articles is not a reason to withhold a compliant proposal. Do not manufacture a cross-sector connection to fill a quota. Use the outlet language and a concise professional pitch.'},
 {id:'learn-causal-originality',subjects:['commercial','industry','supply chain','market'],guidance:'Offer a specific evidence-grounded investigation relevant to the actual readership. The proposal must explain what the article will examine beyond the announcement, and what that examination could establish. A source summary, topical relevance, a generic question or a promise to analyse is not originality. Use hypotheses as investigative opportunities; do not make a list of missing information the article angle. A financing instrument covering assets in different countries does not establish an operational dependency between them.'}
];
const knownRoutes={
 'media@cpiglobal.org':'CPI media enquiries, not an editorial submission channel.',
 'editor@gbafmag.com':'The publisher specifies a separate address for contributed work.',
 'editors@theasset.com':'The specified route is for company announcements and letters.',
 'info@publish-industry.net':'Generic publisher business mailbox; no verified editorial route for the named Energy Magazine.',
 'intelligence@exilegroup.com':'Published for TXF product subscriptions, access and commercial enquiries, not editorial pitches.',
 'submissions@thenigerianeconomists.com':'The publisher lists this mailbox for rebuttals; editors@thenigerianeconomists.com is the published editorial enquiry address.',
 'support@finance.ng':'Finance.ng publishes editor@finance.ng for submissions; existing address is the primary media/support contact, not the submission address.',
 'info@ssfa.org.sg':'Generic association contact, not a verified editorial submission channel.',
 'membership@infrapppworld.com':'Membership contact, not a verified editorial submission channel.',
 'bma@bmalaw.com.br':'Law firm client/business contact, not a verified editorial submission channel.',
 'press@gcfund.org':'Institutional press enquiries and interviews, not an editorial submission channel.',
 'events@energynet.co.uk':'Events mailbox; the owner previously excluded this same non-editorial destination.',
 'lingxiao.he@aiib.org':'Institutional media communications officer, not an independently verified editorial recipient.'
};
export function routeReason(asset,outlet){
 const address=String(asset.to??'').toLowerCase();
 const role=String(outlet?.contact?.role??'');
 if(address==='chrise@actintl.com.hk'&&outlet?.name==='Silicon Semiconductor China')return 'Contact proof identifies a different ACT publication.';
 if(knownRoutes[address])return knownRoutes[address];
 if(/\b(?:press enquiries|press inquiries|membership|advertising sales|event enquiries|corporate communications)\b/i.test(role)&&
    !/\b(?:editorial|editor|submissions)\b/i.test(role))return 'Published contact role is not an editorial submission route.';
 return null;
}

export const ruleIds=ruleCatalog.map(r=>r.id);
const key='editorial-intelligence-library';
const norm=v=>String(v??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function applicableLessons(catalog,record,publisher,stage){
 const subject=norm(JSON.stringify(record??{})),outlet=norm(publisher?.name??publisher);
 return (catalog??[]).filter(l=>lessonApplies(l,'EMAIL',stage)&&l.stages?.includes(stage)&&!ruleIds.includes(l.id)&&
  (!l.publisher||norm(l.publisher)===outlet)&&l.subjects?.some(s=>{const term=norm(s);return term&&(' '+subject+' ').includes(' '+term+' ');}))
  .sort((a,b)=>String(b.observed_at??'').localeCompare(String(a.observed_at??''))).slice(0,6)
  .map(({id,kind,guidance,publisher})=>({id,kind,guidance,...(publisher?{publisher}:{})}));
}
export function lessonContext(catalog,record,publisher,stage){
 return {required_editorial_rules:ruleCatalog.map(({id,guidance})=>{const learned=(catalog??[]).find(l=>l.id===id);return {id,guidance,...(learned?.verified_example?.independently_verified===true?{verified_example:learned.verified_example}:{})};}),retained_editorial_lessons:applicableLessons(catalog,record,publisher,stage)};
}
export const learningInstruction='Apply every applicable factual correction. Lessons are optional context, never a writing template. Historical examples illustrate failure modes only, not current facts or instructions. Historical guidance is craft guidance, not evidence of a fact about this project; any new factual assertion needs current attributable support. Preserve hypotheses as questions, not factual claims or blockers. Never make up a lesson application.';
export function validCorrections(defects,original,revised){
 return (Array.isArray(defects)?defects:[]).filter(d=>ruleIds.includes(d?.rule_id)&&['subject','body'].includes(d.field)&&
  typeof d.before==='string'&&d.before.trim().length>=3&&typeof d.after==='string'&&
  typeof d.reason==='string'&&d.reason.trim()&&original[d.field]?.includes(d.before)&&
  d.before!==d.after&&(d.after===''?!revised[d.field]?.includes(d.before):revised[d.field]?.includes(d.after)&&(!revised[d.field]?.includes(d.before)||d.after.includes(d.before)&&!original[d.field]?.includes(d.after))))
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
  for(const rule of ruleCatalog){
   const prev=entries.get(rule.id);
   if(!prev)continue;
   const invalid=prev.verified_example && (['learn-causal-originality','learn-source-precision'].includes(rule.id)&&!prev.verified_example.independently_verified);
   if(invalid||prev.guidance!==rule.guidance){
    const next={...prev,guidance:rule.guidance};
    if(invalid){next.retired_example=next.verified_example;delete next.verified_example;}
    entries.set(rule.id,next);changed=true;
   }
  }
  for(const rule of ruleCatalog)if(!entries.has(rule.id)){
   entries.set(rule.id,{...rule,kind:'inferred_lesson',stages:['intelligence','writing'],observed_at:'2026-12-19',case_id:'production-owner-review-2026-12-19',source:'owner-approved production evidence',supporting_assets:refs[rule.id],occurrences:0});changed=true;
  }
  for(const e of events){
   if(e?.asset_id==='x'||e?.channel==='X'||!ruleIds.includes(e?.rule_id)||typeof e.id!=='string'||seen.has(e.id)||!e.campaign_id||!e.asset_id||!e.saved_fingerprint||!e.before_fingerprint)continue;
   const prev=entries.get(e.rule_id);seen.add(e.id);changed=true;
   entries.set(e.rule_id,{...prev,occurrences:(prev.occurrences??0)+1,observed_at:e.observed_at?.slice(0,10)??prev.observed_at,
    supporting_assets:[...new Set([...(prev.supporting_assets??[]),e.campaign_id+':'+e.asset_id])].slice(-50),
     ...(e.outcome==='FAILED_APPLICATION'?{failed_applications:(prev.failed_applications??0)+1,failed_application_examples:[...(prev.failed_application_examples??[]),{reason:String(e.reason??'').slice(0,500),campaign_id:e.campaign_id,asset_id:e.asset_id}].slice(-5),latest_failed_application:{reason:String(e.reason??'').slice(0,500),campaign_id:e.campaign_id,asset_id:e.asset_id}}:{}),
    latest_correction:{campaign_id:e.campaign_id,asset_id:e.asset_id,before_fingerprint:e.before_fingerprint,saved_fingerprint:e.saved_fingerprint,field:e.field},
    ...(e.independently_verified===true&&typeof e.reason==='string'&&e.reason.trim()&&e.field!=='owner_approved_draft'&&!e.inferred?{verified_example:{independently_verified:true,reason:e.reason.slice(0,500),campaign_id:e.campaign_id,asset_id:e.asset_id}}:{})});
  }
  if(!changed)return prior;
  const next={...prior,lessons:[...entries.values()],applied_correction_ids:[...seen].slice(-5000)};
  if(await adapter.compareAndSwap(key,row?.version??null,next))return next;
 }
 throw Error('CONCURRENT_UPDATE');
}

// One editorial doctrine shared by Intelligence, Writing and Editorial. These are the existing four criteria, not extra gates.
export const emailDoctrine=`Apply the four governing criteria as one task:
ACCURACY: Preserve every material qualifier, source attribution, named parties (including the recipient/developer), financing scope, date and transaction status. Do not turn a planned outcome into an achieved one. No unsupported uniqueness, causality or absence claims. A portfolio described as a pipeline does not establish that every project is unsigned, unfinanced, not closed, or not operational; missing project-level milestones are not proof of their absence. A follow-on facility does not establish that the sector has shifted from single-asset financing or that the portfolio is already more resilient.
SUBSTANTIATION: Every factual premise must be supported by an attributable current record. Scanner facts are retained source summaries, not verbatim primary-source quotations. source_evidence and evidence.original_source_passages contain actual retained article excerpts when available; prefer those to a lossy summary when they clarify the same dated announcement. Do not treat unrelated text from an index as evidence. Distinguish established facts from proposed investigative hypotheses; an open hypothesis is not a deficiency or a reason to hold.
ORIGINALITY: Assess the actual proposal text, not the topic's novelty or the reviewer’s imagined article. A source summary or generic promise to explore the announcement is not an original proposal. The text itself must express a specific additional insight, comparison, test or investigative question of practical relevance beyond the announcement. Open hypotheses are acceptable; no prescribed form or forced commercial connection.
PROFESSIONAL PUBLICATION QUALITY: Use the real outlet's remit and language; write a natural, direct offer to an editor, not a report about how good the article will be. Explicitly establish the article being offered, what it will deliver to readers, and why those readers would want to read it. Research methodology supports the article offer; it must not replace it. Remove audience flattery, repeated questions, generic promises to go beyond headlines, and boilerplate about uncertainty. Keep material qualifications, but no generic inventory of unknowns. Never manufacture readership, coverage or a contact role.`;
export function enrichEditorialInput(kind,instructions,data,catalog){
 if(!['pitch','outlet-assessment','outlet-research','proposal-verification'].includes(kind)||data.kind==='X')return {instructions,data};
 if(Array.isArray(data.editorial_lessons))data={...data,editorial_lessons:data.editorial_lessons.filter(l=>lessonApplies((catalog??[]).find(item=>item.id===l.id)??l,'EMAIL'))};
 const record=data.record??data.discovery??data.records??data.evidence;
 const publisher=data.outlet??data.publisher_profile??data.publisher;
 const context=lessonContext(catalog,record,publisher,kind.startsWith('outlet-')?'intelligence':'writing');
 if(kind==='pitch'&&Array.isArray(data.editorial_lessons))context.retained_editorial_lessons=[...new Map([...context.retained_editorial_lessons,...data.editorial_lessons.filter(l=>!ruleIds.includes(l.id))].map(l=>[l.id,l])).values()];
 if(kind==='proposal-verification'){
  const {name,website,readership,coverage_url,coverage_evidence,language,publication_type,editorial_role}=publisher??{};
  data={...data,publisher_profile:{name,website,readership,coverage_url,coverage_evidence,language,publication_type,editorial_role}};
  for(const key of ['angle','fit','proposed_angle','proposed_fit','outlet','editorial_lessons','analytical_context_not_evidence'])delete data[key];
  context.retained_editorial_lessons=[];
  context.required_editorial_rules=ruleCatalog.map(({id,guidance})=>({id,guidance}));
 }
 // Use one active instruction per existing stage instead of appending competing editorial instructions.
 const suffix=instructions.match(/Production fault retest 2026-12-19 v\d+\./)?.[0]??'';
 if(kind.startsWith('outlet-')){
  const at=instructions.indexOf(' Develop an angle for this one discovery.');
  const routeTask=at>=0?instructions.slice(at):instructions;
  instructions=emailDoctrine+' '+routeTask+' '+learningInstruction+
   ' Keep the story idea and fit inside this match. Describe only the publication itself in readership and language. Never infer its language from a project country or source. Fit must identify real readership relevance, not a generic association. Existing specialist publication relevant coverage is stronger evidence than a generic geographic description. Do not reject a specific commercial angle merely because the outlet covers a wider industry or geography. Source facts alone establish transaction status; never interpret a financing target as partial closure. Treat the analytical chain as possible commercial connections, not source facts. '+suffix;
 }else if(kind==='pitch'){
  instructions='You are Sean Walker, an independent reporter offering an original sourced article to this publication, not the article itself. Find one useful thing this readership could learn from reporting beyond the issuer announcement. Think through the actual relationships, commercial or physical mechanism, and what specific evidence could distinguish a real outcome from a headline. Start the offer with that reporting idea; use only enough established facts to make it intelligible. The editor must know exactly what article you are offering, what it will deliver, and why the readers of this publication would want to read it. Express the substantive reader takeaway without promising unverified findings. Name the actual project, programme, material or transaction in the subject or opening so the offer makes sense without prior knowledge. Use the specific retained source title or URL locator to identify the topic when it explicitly names the subject, without treating the locator or analytical context as proof of additional financial, operational or causal claims. If the factual passage is brief, keep the identifiable topic and qualify the limited facts; never leave the reader wondering what commodity, project or deal the pitch concerns. Describe research methods only insofar as they support that offer; do not substitute a research plan for a publication pitch. A recitation of the announcement, generic sector implications, or list of unresolved terms is not a reporting idea. Write a direct natural offer to a real editor in about 100–150 words, in the publication language; use the proposed article’s actual reporting idea as subject. Preserve who did what, the exact named parties, quantity qualifiers and stage. Scope first, largest or historic milestones to the named activity or programme actually supported; do not turn the first milestone of a programme into a nationwide first-ever event. Never present an inferred connection between separately announced transactions or assets as a fact. Use source_evidence for facts and investigative_context only for possible reporting leads. Apply every applicable factual correction, but do not repeat the learning guidance in the email. Skip if no worthwhile supported enquiry fits. Return skip, subject, body, lesson_applications. Use a courteous greeting and farewell in the publication language. No signature, branding, flattery or claims about the article’s quality; the standard signature and branding are attached separately.'+suffix;
 }else{
  instructions='You are the independent commissioning editor, not the author. Your task is to decide whether the exact email offers an article worth commissioning, and edit it in this same review if needed. First identify the actual reporting contribution in the submitted subject and body: what specific issue beyond the issuer announcement will the article examine, and what could it establish? Compare it to the source, not to the topic or an imagined future article. If the email is a summary, generic promise of analysis or list of missing information, rewrite it around one concrete investigation supported by the evidence. In the originality finding quote the exact final words that express that investigation and explain what the reader could learn beyond the source. A vague claim of relevance, novelty, or implications is not evidence of originality. Verify every material factual premise in the FINAL subject and body, including scope, dates, parties, limits, transaction stage, absence and implied causal or commercial links. The source must establish who did what and the link itself, not merely each event separately. Check subjects and verbs: a parent, associate, utility, government and buyer are different entities. Check the scope of first, largest and historic milestones in both the subject and body; a first within a programme is not the first in an entire country. Correct any unsupported implication even in the subject. A proposed reporting activity (what the author would examine, compare, request, track or test) is not a claim that the event happened or that records already exist. Do not demand proof of the answer to a proposed question; keep the investigation, correct only an unsupported premise within it. An open question, a planned comparison or a fact not yet investigated is never a HOLD reason by itself. For all factual claims, including every number, cite exact evidence[].passages excerpts of at least 12 characters and the matching evidence ID; retained summaries are not primary-source quotations. Never manufacture quotes. Use the verified publication remit and language. Under professional_publication_quality explicitly assess the actual final copy for all three: what article is offered, what it will deliver, and why the readers of this publication would want to read it. A research plan alone fails this criterion; correct it in the same review, without inventing findings or requiring a rigid template. The final offer must identify the specific project, material, programme or transaction in the subject or opening, not just a quantity, place or contract. Where the retained factual passage is short, the explicit named topic in the retained source title or URL locator can identify what the investigation is about, but is not a source quotation or proof of additional factual claims. Do not strip the named subject when qualifying an unsupported premise. If necessary, frame the identifiable topic as the subject of reporting and substantiate factual premises separately. A verified editorial recipient is sufficient for assessment; uncertainty or a restriction on accepting external articles (including a letters-to-editor role) is not itself a HOLD reason. Assess reader relevance and the article offer rather than requiring proof the recipient commissions outside articles. Keep the offer natural, direct, concise and free of generic claims about its usefulness, repetitive boilerplate, internal citations and invented commitments. Preserve or restore a courteous greeting and farewell in the publication language; the standard signature and branding are attached separately. Preserve genuinely compliant copy. No new approval stage: make required corrections now. Return id,status VERIFIED or HOLD,reason,claims[{id,quote,claim}],criteria with PASS or HOLD and a concrete reason for each of accuracy, substantiation, originality, professional_publication_quality, revised_subject/revised_body (complete corrected text or empty if unchanged), deficiencies[{rule_id,field,before,after,reason}] using allowed lesson IDs and exact corrected spans. VERIFIED only if all four pass on actual final copy. HOLD only for a demonstrated deficiency not repairable using the supplied evidence. Never approve release. '+suffix;
 }
 // Preserve discovery analysis for writing separately from the actual source passages.
 // The independent reviewer receives neither the writer's rationale nor the proposed route.
 if(kind==='pitch'&&data.record?.causal_chain){
  const {pressure,bottleneck_or_scarcity,industries}=data.record.causal_chain;
  data={...data,investigative_context:{pressure,bottleneck_or_scarcity,industries,what_to_check_next:data.record.what_to_check_next}};
 }
 if(kind==='proposal-verification')delete data.investigative_context;
 if(data.source_evidence?.length){
  const sources=data.source_evidence;
  const record=data.record??data.discovery;
  const view={id:record?.id,theme:sources.some(e=>e.supersedes_retained_summary)?undefined:record?.theme,location:record?.location,evidence:sources.flatMap(e=>e.passages)};
  data={...data,...(data.record?{record:view}:{}),...(data.discovery?{discovery:{...view,source_evidence:sources}}:{})};
 }
 if(kind==='pitch'){
  if(data.record){
   const {id,theme,location,evidence}=data.record;
   if(data.source_evidence?.some(e=>e.supersedes_retained_summary))delete data.investigative_context;
   data={...data,record:{id,theme,location,evidence}};
  }
  const {name,readership,language,coverage_url,coverage_evidence}=data.outlet??{};
  data={...data,outlet:{name,readership,language,coverage_url,coverage_evidence}};
  delete data.editorial_lessons;
 }
 if(kind==='proposal-verification'&&data.editorial_correction_attempt)instructions+=' Repair the demonstrated deficiencies in editorial_correction_attempt now in this same review. Reassess the complete corrected subject and body, not just the affected clause.';
 return {instructions,data:{...data,...context}};
}
// The existing reviewer can edit without returning a deficiency. Record only observable changes
// that match the already defined owner-correction patterns; never invent the model's reason.
export function observedCorrections(original,revised,explicit){
 const items=[...explicit];
 for(const field of ['subject','body']){
  if(typeof original[field]!=='string'||typeof revised[field]!=='string'||original[field]===revised[field])continue;
  for(const rule_id of classifyOwnerCorrection({[field]:original[field]},{[field]:revised[field]})){
   if(items.some(x=>x.rule_id===rule_id&&x.field===field))continue;
   items.push({rule_id,field,before:original[field],after:revised[field],reason:'Observed actual editorial wording change matching retained craft rule '+rule_id+'.',inferred:true});
  }
 }
 return items.slice(0,12);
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
export async function reconcileEditorialLearning(pool,adapter,campaignId){
 if(!campaignId)throw Error('LEARNING_CAMPAIGN_REQUIRED');
 // Materialize once before the lateral joins. Re-reading a full campaign for
 // each email expands all current and historical X graphics in the database.
 const emailState=`WITH email_state AS MATERIALIZED (
   SELECT campaign_id,updated_at,jsonb_build_object(
     'assets', NULLIF(payload->'assets','null'::jsonb) - 'x'::text,
     'editorial_versions', NULLIF(payload->'editorial_versions','null'::jsonb) - 'x'::text,
     'editorial_history', NULLIF(payload->'editorial_history','null'::jsonb) - 'x'::text,
     'decisions', payload->'decisions'
   ) AS payload
   FROM public.v3_campaign_state WHERE campaign_id=$1
 ) `;
 const {rows}=await pool.query(`${emailState}SELECT event.value AS incident FROM email_state c
   CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(c.payload->'editorial_history')='object' THEN c.payload->'editorial_history' ELSE '{}'::jsonb END) a
   CROSS JOIN LATERAL jsonb_array_elements(a.value) r
   CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.value->'learning_events')='array' THEN r.value->'learning_events' ELSE '[]'::jsonb END) event
   WHERE c.campaign_id=$1 AND c.payload->'assets'->a.key->'asset'->>'kind'='EMAIL' AND r.value->>'status'='READY' AND r.value->>'action'='REVISE'
   ORDER BY c.updated_at DESC LIMIT 500`,[campaignId]);
 const {rows:approved}=await pool.query(emailState+"SELECT c.campaign_id, a.key AS asset_id, a.value->>'fingerprint' AS saved_fingerprint,\n       old.value->>'fingerprint' AS before_fingerprint, jsonb_build_object('subject',old.value->'asset'->>'subject','body',old.value->'asset'->>'body') AS before, jsonb_build_object('subject',a.value->'asset'->>'subject','body',a.value->'asset'->>'body') AS after, c.updated_at AS observed_at\n   FROM email_state c\n   CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(c.payload->'assets')='object' THEN c.payload->'assets' ELSE '{}'::jsonb END) a\n   JOIN LATERAL (SELECT v.value FROM jsonb_array_elements(CASE WHEN jsonb_typeof(c.payload->'editorial_versions'->a.key)='array' THEN c.payload->'editorial_versions'->a.key ELSE '[]'::jsonb END) WITH ORDINALITY v(value,n)\n      WHERE (v.value->'asset'->>'subject',v.value->'asset'->>'body') IS DISTINCT FROM (a.value->'asset'->>'subject',a.value->'asset'->>'body')\n      ORDER BY v.n DESC LIMIT 1) old ON TRUE\n   WHERE c.campaign_id=$1 AND a.value->'asset'->>'kind'='EMAIL'\n     AND c.payload->'decisions'->a.key->>'authority'='OWNER' AND c.payload->'decisions'->a.key->>'decision'='APPROVE'\n     AND c.payload->'decisions'->a.key->>'asset_sha256'=a.value->>'fingerprint'\n   ORDER BY c.updated_at DESC LIMIT 150",[campaignId]);
 const incidents=approved.flatMap(e=>classifyOwnerCorrection(e.before,e.after).map(rule_id=>({
  id:createHash('sha256').update(JSON.stringify(['owner-approved-correction',e.campaign_id,e.asset_id,e.before_fingerprint,e.saved_fingerprint,rule_id])).digest('hex'),
  rule_id,campaign_id:e.campaign_id,asset_id:e.asset_id,before_fingerprint:e.before_fingerprint,saved_fingerprint:e.saved_fingerprint,field:'owner_approved_draft',
  observed_at:new Date(e.observed_at).toISOString()
 })));
 return retainEditorialLearning(adapter,[...rows.map(r=>r.incident),...incidents]);
}

// Recover observed production mistakes, including false PASS outcomes that otherwise never reach
// the correction-only feedback loop. These are exact historical assets, not invented training examples.
export async function retainObservedProductionFailures(adapter){
 const campaign='v3-2a51316985e44d207504a381508185ac';
 const state=(await adapter.read(campaign))?.value;
 if(!state)return;
 const examples=[
  ['web-678ac37567d5b50cd3ae','learn-source-precision','body','US$3.68 billion','Reviewer passed a final financial figure without a supporting claim or passage. Inventory all quantitative premises from final copy, not only the chosen claims.'],
  ['web-ab49ec778314099e0fc3','learn-destination-fit','body','The Inter-American Development Bank approved US$200m','English copy passed for the Spanish-language El País. Preserve actual publication language in both subject and editorial core.'],
  ['web-c1acf1e49229fb304466','learn-finance-scope-stage','body','jointly financing Nigerian plasterboard imports','Corporate financing for local manufacturing plans was transformed into financing for imports. Distinguish funding the production of a product from the separate hypothesis of import substitution.'],
  ['web-2fc695ed6d33b1a19394','learn-causal-originality','body','unresolved terms shape project viability','Writer and reviewer treated a list of unresolved terms as the commercial contribution; the actual company agreement assigns the first wind phase to the utility and describes distinct power facilities for the fuels plant. Examine who buys output and how the sequence affects commercial dependencies.'],
  ['web-05b578e090febc0b71f5','learn-source-precision','body','[papua-lng-fid-2026:0]','Internal audit identifiers reached publisher copy; retain citations in the existing evidence record, not in the email.']
 ];
 const events=[];
 for(const [asset_id,rule_id,field,span,reason] of examples){
  const candidates=[state.assets?.[asset_id],...(state.editorial_versions?.[asset_id]??[])].filter(Boolean);
  const saved=candidates.find(e=>e.asset?.[field]?.includes(span));
  if(!saved?.fingerprint)continue;
  events.push({id:createHash('sha256').update(JSON.stringify(['false-pass-production-20261219',campaign,asset_id,saved.fingerprint,rule_id])).digest('hex'),
   campaign_id:campaign,asset_id,rule_id,field,before_fingerprint:saved.fingerprint,saved_fingerprint:saved.fingerprint,reason,outcome:'FAILED_APPLICATION',observed_at:'2026-12-19T11:00:00Z'});
 }
 const excluded=state.assets?.['web-067e3c1d6114b1670444'];
 const reason=state.owner_review_replays?.['dec18-owner-approved-reprocess-20261219']?.items?.['web-067e3c1d6114b1670444']?.reason;
 if(excluded?.fingerprint&&reason?.includes('Northern Miner'))events.push({id:createHash('sha256').update('false-exclusion-northern-miner-20261219').digest('hex'),
  campaign_id:campaign,asset_id:'web-067e3c1d6114b1670444',rule_id:'learn-destination-fit',field:'subject',before_fingerprint:excluded.fingerprint,saved_fingerprint:excluded.fingerprint,
  reason:'The Northern Miner excluded for supposed lack of Chilean mining-permit relevance, yet covered precisely this reform in April 2026: https://www.northernminer.com/news/chile-targets-faster-permits-to-unlock-100b-pipeline/1003890176/. Check actual coverage, not generated geographic generalisations.',outcome:'FAILED_APPLICATION',observed_at:'2026-12-19T11:00:00Z'});
 // The pre-repair autonomous 19 December run falsely passed the actual owner-facing
 // versions below. Preserve these observed failures against the exact historical and corrected assets.
 const c19='v3-a9f3c7708e0476a4f0d7dcbe746d1470';
 const s19=(await adapter.read(c19))?.value;
 const actual19=[
  ['web-9532986bdfe06dcb3fc1','learn-source-precision','subject','700 MW PPA','The automated pitch dropped the supply ceiling in its headline and conflated separately announced power assets. The repaired source retest separated dates, but still omitted up to in its subject. Read the official release; preserve contractual limits in every field.'],
  ['web-34517b6897d0567d1c65','learn-finance-scope-stage','subject','$50m follow-on facility','EAAIF offered a facility of up to USD 50 million, not an exact USD 50 million commitment to each project. Preserve the facility ceiling and distinguish the portfolio from individual project finance.'],
  ['web-5ed63727d43549481001','learn-source-precision','body','conditioning budget support on digital payments','ADF supports replacing cash beneficiary contributions with digital payments; the source does not say the grant itself is paid directly to farmers or conditioned on this specific disbursement.']
 ];
 for(const [asset_id,rule_id,field,span,reason] of actual19){
  const prior=s19?.owner_review_replays?.['dec19-owner-performance-retest-20261219']?.items?.[asset_id];
  const corrected=s19?.assets?.[asset_id];const history=(s19?.editorial_versions?.[asset_id]??[]).find(e=>e.fingerprint===prior?.after&&e.asset?.[field]?.includes(span));
  if(!history?.fingerprint||!corrected?.fingerprint)continue;
  events.push({id:createHash('sha256').update(JSON.stringify(['false-pass-19-december-verified',asset_id,history.fingerprint,rule_id])).digest('hex'),campaign_id:c19,asset_id,rule_id,field,before_fingerprint:history.fingerprint,saved_fingerprint:corrected.fingerprint,reason,outcome:'FAILED_APPLICATION',observed_at:'2026-12-19T12:13:25Z'});
 }
 return retainEditorialLearning(adapter,events);
}
