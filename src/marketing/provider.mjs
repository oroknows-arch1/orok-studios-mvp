import {criteria,xInstructions} from './x-criteria.mjs';
import {ruleIds,routeReason} from './editorial-learning.mjs';
import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {editorialBrief} from '../../vendor/emradar-v3-authoritative/clean/research.js';
import {readSource} from './source.mjs';
import {spending} from './budget.mjs';
import recipient from '../emradar-v3-recipient.cjs';
import {mismatchedRoutes} from './nov30-recovery.mjs';

export function verificationFormat(data){
  const string={type:'string'};
  const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
  const referencedX=data.kind==='X'&&/^x-editorial-correction-v[234]$/.test(data.x_revision_workflow);
  const quote=referencedX?{type:'string',enum:data.evidence.flatMap(e=>e.passage_refs.map(p=>p.ref)),description:'Exact supporting passage reference; do not reproduce the passage text.'}:{type:'string',description:'Copy an exact substring of evidence[].passages only. Never quote unknowns, the draft, an explanation or generated source text. No quotation marks or ellipses.'};
  const claim=object({id:{type:'string',enum:data.evidence.map(e=>e.id)},
    quote,
    claim:{type:'string',description:'The factual assertion in the draft supported by this passage.'}});
  const props={
    id:{type:'string',enum:[data.id]},status:{type:'string',enum:['VERIFIED','HOLD']},
    reason:string,claims:{type:'array',items:claim}
  };
  if(data.kind==='EMAIL'){
    props.criteria=object(Object.fromEntries(criteria.map(key=>[key,object({status:{type:'string',enum:['PASS','HOLD']},reason:string})])));
    props.revised_subject=string; props.revised_body=string;
    props.deficiencies={type:'array',items:object({rule_id:{type:'string',enum:ruleIds},field:{type:'string',enum:['subject','body']},before:string,after:string,reason:string})};
  }
  if(data.kind==='X'){
    const cards=data.visual?.cards??[];
    if(!Array.isArray(cards)||!cards.length||cards.some(c=>!c.id||!c.headline))throw Error('X_VERIFICATION_CARDS_REQUIRED');
    const one=object({
      id:{type:'string',enum:cards.map(c=>c.id)},
      headline:{type:'string',enum:cards.map(c=>c.headline)},
      status:{type:'string',enum:['VERIFIED','HOLD']},
      evidence_id:{type:'string',enum:data.evidence.map(e=>e.id)},
      quote,reason:string
    });
    props.criteria=object(Object.fromEntries(criteria.map(key=>[key,object({status:{type:'string',enum:['PASS','HOLD']},reason:string})])));
    props.headline_checks={type:'array',items:one};
  }
  return {type:'json_schema',name:'proposal_verification',strict:true,schema:object(props)};
}

// Make the writer's existing response contract unambiguous. Internal applications are not publication conditions.
export function pitchFormat(data){
 const ids=[...new Set([...(data.required_editorial_rules??[]),...(data.retained_editorial_lessons??[])].map(l=>l.id))];
 const string={type:'string'},object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
 return {type:'json_schema',name:'publisher_pitch',strict:true,schema:object({skip:{type:'boolean'},subject:string,body:string,
   lesson_applications:{type:'array',items:object({lesson_id:ids.length?{type:'string',enum:ids}:string,field:{type:'string',enum:['subject','body']},excerpt:string,reason:string})}})};
}
function resultFromResponse(response){
  const output=response.output??[];
  const content=response.output_text||output.flatMap(x=>x.content??[]).map(x=>x.text??'').join('\n');
  let value;
  for(let start=content.indexOf('{');start>=0&&!value;start=content.indexOf('{',start+1)){
    let depth=0,quoted=false,escaped=false;
    for(let i=start;i<content.length;i++){
      const char=content[i];
      if(quoted){if(escaped)escaped=false;else if(char==='\\')escaped=true;else if(char==='"')quoted=false;continue;}
      if(char==='"'){quoted=true;continue;}
      if(char==='{')depth++;
      if(char==='}'&&--depth===0){try{value=JSON.parse(content.slice(start,i+1));}catch{}break;}
    }
  }
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('RESEARCH_RESPONSE_UNREADABLE');
  return value;
}

// Reserve each call before crossing the provider boundary. A crashed or ambiguous request
// consumes its slot. An identical completed call reuses its original response.
export function campaignAsk({adapter,workspace,openai,campaignId,budget=spending(adapter),reviewReplayLimit,socialInstructions=xInstructions,sampleFormat}) {
  return async function ask(kind,instructions,data) {
    if(kind==='pitch')instructions+=' Professional correspondence (fourth editorial rule): open the email with a polite greeting to the actual publication editorial team (use a verified editor name only if supplied), and finish with a polite farewell such as Best regards, in the publisher’s language. Never omit either, and do not invent a contact name. The presentation layer supplies the standard identity and signature.';
    if(kind==='x-editorial')instructions+=' '+socialInstructions+' Apply all four to the image headlines and copy before returning.';
    const limits={...(campaignId==='v3-67d987db8c18cf524b519337f851df34'?{'acceptance-sample':9}:{}),pitch:30,'proposal-verification':61,'owner-revision':8,'outlet-assessment':30,'outlet-research':8,'x-editorial':2};
    // Only the two owner-authorized historical replay campaigns receive a bounded extra review allowance. Financial caps remain unchanged.
    if((campaignId==='v3-2a51316985e44d207504a381508185ac'&&reviewReplayLimit===37)||(campaignId==='v3-a9f3c7708e0476a4f0d7dcbe746d1470'&&reviewReplayLimit===38))limits['proposal-verification']=reviewReplayLimit;
    if(['v3-2a51316985e44d207504a381508185ac','v3-a9f3c7708e0476a4f0d7dcbe746d1470'].includes(campaignId)&&[53,55,58].includes(reviewReplayLimit)){limits['proposal-verification']=reviewReplayLimit;limits.pitch=reviewReplayLimit===58?39:37;}
    const publisherReasoning=(kind==='pitch'&&data.required_editorial_rules?.length>0)||(kind==='proposal-verification'&&data.kind==='EMAIL');
    const model=publisherReasoning?'gpt-6-luna':'gpt-4.1-mini';
    const outputLimit=publisherReasoning?6000:kind==='acceptance-sample'?1200:kind==='proposal-verification'?(data.kind==='X'?3600:2600):4000;
    const search=kind==='outlet-research';
    const matching=search||kind==='outlet-assessment';
    if(!Object.hasOwn(limits,kind)) throw Error('UNKNOWN_RESEARCH_OPERATION');
    // Preserve successful response reuse only for the same governing instructions AND actual task inputs.
    // Include the retained lessons, readership and evidence rather than the discovery id alone.
    // A missing mailbox history and an empty one convey the same information.
    const keyData=kind==='proposal-verification'&&Array.isArray(data.correspondence)&&!data.correspondence.length
      ?{...data,correspondence:undefined}:data;
    const requestKey=fingerprint(publisherReasoning?[kind,model,instructions,keyData]:[kind,instructions,keyData]);
    const current=(await adapter.read(campaignId))?.value;
    const old=current?.research_calls?.[requestKey];
    if(old?.status==='COMPLETE') return old.result;
    const retryRejected=old?.status==='REJECTED' && (
      (old.reason==='RESEARCH_PROVIDER_HTTP_429'&&Date.now()-Date.parse(old.at)>3600000) ||
      (old.reason==='RESEARCH_PROVIDER_HTTP_400'&&!old.wire_version));
    if(old && !retryRejected)throw Error(old.reason||'RESEARCH_REQUEST_ALREADY_RESERVED');
    await workspace.mutate(campaignId,s=>{
      const calls=s.research_calls??={};
      if(Object.hasOwn(calls,requestKey)&&!(old?.status==='REJECTED'&&calls[requestKey].status==='REJECTED'&&calls[requestKey].at===old.at)) throw Error('RESEARCH_REQUEST_ALREADY_RESERVED');
      if(Object.values(calls).filter(c=>c.kind===kind&&c.status!=='REJECTED').length>=limits[kind]) throw Error('RESEARCH_BUDGET_USED');
      const channel=kind==='x-editorial'||data.kind==='X'||data.draft?.kind==='X'?'X':'EMAIL';
      const selected=Array.isArray(data)?data.flatMap(r=>Object.values(r.editorial_lessons??{}).flat()):data.editorial_lessons??[];
      const learningIds=[...new Set([...(data.required_editorial_rules??[]),...(data.retained_editorial_lessons??[]),...selected].map(l=>l.id))];
      calls[requestKey]={kind,channel,model,status:'RESERVED',wire_version:'json-input-v2',at:new Date().toISOString(),
        ...(learningIds.length?{learning_plan:{retrieved_ids:learningIds,stage:matching?'intelligence':kind==='proposal-verification'?'editorial':'writing'}}:{}),
        ...(old?{prior_attempts:[...(old.prior_attempts??[]),{status:old.status,reason:old.reason,at:old.at}]}:{})};
    });
    let reservation;
    try {
      reservation=await budget.reserve(campaignId,requestKey,instructions+JSON.stringify(data),Number(search),kind,current?.scan?.snapshot_date,outputLimit,model);
    } catch(error){
      await workspace.mutate(campaignId,s=>{delete s.research_calls[requestKey];});
      throw error;
    }
    try {
      const response=await openai.responses.create({model,...(publisherReasoning?{reasoning:{effort:'medium'}}:{}),instructions,input:'Return a JSON object.\n'+JSON.stringify(data),
        ...(search?{tools:[{type:'web_search'}],tool_choice:{type:'web_search'},max_tool_calls:1,
          include:['web_search_call.action.sources']}:{text:{format:sampleFormat?.(kind,data)??(kind==='proposal-verification'?verificationFormat(data):kind==='pitch'&&data.required_editorial_rules?.length?pitchFormat(data):{type:'json_object'})}}),
        max_output_tokens:outputLimit,store:false},{maxRetries:0,timeout:90000});
      const searches=(response.output??[]).filter(item=>item.type==='web_search_call');
      await budget.settle(reservation,response.usage,searches.length);
      let result;
      try {
        if(response.status&&response.status!=='completed')throw Error('RESEARCH_RESPONSE_UNREADABLE');
        result=resultFromResponse(response);
      }finally{
        await workspace.mutate(campaignId,s=>Object.assign(s.research_calls[requestKey],{
          response_id:response.id,usage:response.usage,search_calls:searches.length
        }));
      }
      if(search)result.search_completed=searches.some(item=>item.status==='completed');
      await workspace.mutate(campaignId,s=>{
        const call=s.research_calls[requestKey];
        const allowed=call.learning_plan?.retrieved_ids??[];
        const applications=kind==='pitch'&&Array.isArray(result.lesson_applications)?result.lesson_applications.filter(a=>
          allowed.includes(a?.lesson_id)&&['subject','body'].includes(a.field)&&typeof a.excerpt==='string'&&a.excerpt.trim().length>=12&&
          typeof a.reason==='string'&&a.reason.trim()&&typeof result[a.field]==='string'&&result[a.field].includes(a.excerpt)).slice(0,12).map(a=>({...a,outcome:'SELF_REPORTED_UNVERIFIED'})):[];
        Object.assign(call,{status:'COMPLETE',result,...(allowed.length?{learning_plan:{...call.learning_plan,applications}}:{})});
      });
      return result;
    } catch(error){
      const definite=[400,401,403,404,422,429].includes(error.status);
      const reason=definite?'RESEARCH_PROVIDER_HTTP_'+error.status:error.message==='RESEARCH_RESPONSE_UNREADABLE'?'RESEARCH_RESPONSE_UNREADABLE':'RESEARCH_PROVIDER_UNAVAILABLE';
      if(definite)await budget.rejected?.(campaignId,requestKey);
      await workspace.mutate(campaignId,s=>{Object.assign(s.research_calls[requestKey],{
        status:definite?'REJECTED':'UNCONFIRMED',reason,at:new Date().toISOString()});});
      throw Error(reason);
    }
  };
}

const short=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
const words=value=>new Set((JSON.stringify(value??'').toLowerCase().match(/[\p{L}\p{N}]+/gu)??[])
  .filter(word=>word.length>3).map(word=>word.replace(/s$/,'')));
const sameHost=(a,b)=>a.hostname.replace(/^www\./i,'')===b.hostname.replace(/^www\./i,'');
const overlap=(a,b)=>[...a].filter(word=>b.has(word)).length;
function verifiedDirectoryEntry(record){
  const contact=record.contact;
  return !routeReason({to:contact?.email},record)&&record.active===true&&record.destination_class==='EDITORIAL_PUBLICATION'&&record.publication_verified===true&&
    record.contact_verified===true&&contact?.eligible!==false&&recipient.validRecipient(contact?.email)&&
    /^https:\/\//i.test(contact.source_url??'')&&/^[a-f0-9]{64}$/i.test(contact.page_sha256??'');
}

// Authoritative publisher self-descriptions/coverage recovered during the approved December investigation.
 // Legacy directory relationships are generated descriptions, not proof of remit.
 const observedPublisherCoverage={
  ...{
  "web-13d05e6302aa9746dc21": {
    "readership": "Global clean-energy, renewable-energy and industrial-decarbonisation research readers.",
    "language": "English",
    "coverage_url": "https://www.greenfueljournal.com/editorial-standards"
  },
  "web-9532986bdfe06dcb3fc1": {
    "readership": "Malaysian business readers; published direct coverage of Micron and Sembcorp power investment in Singapore.",
    "language": "English",
    "coverage_url": "https://www.thestar.com.my/business/business-news/2023/08/11/micron-to-install-36000-solar-panels-at-singapore-facility"
  },
  "web-4bf259895d687767fdfb": {
    "readership": "International business and UAE business readers, including food-security and rice-processing economics.",
    "language": "English",
    "coverage_url": "https://www.thenationalnews.com/business/abu-dhabis-al-dahra-to-boost-food-security-with-dh140-million-rice-plant-in-kizad-1.201197"
  },
  "web-14c466ae38a7286ea7d5": {
    "readership": "Electric utility professionals involved in transmission and distribution planning, design, construction and operations.",
    "language": "English",
    "coverage_url": "https://www.tdworld.com/about-us"
  },
  "web-fa58a91d82bad969d2a8": {
    "readership": "Egyptian energy industry professionals and investors; directly covered Energy Valley solar and storage.",
    "language": "English",
    "coverage_url": "https://egyptoil-gas.com/news/egypt-seals-1-8bn-solar-power-battery-storage-projects-with-scatec-sungrow/"
  }
},
  ...{
  "web-1b78d40b9e4c4d277398": {
    "readership": "African banking and public finance",
    "language": "English",
    "coverage_url": "https://africanfinancemag.com/contact-us/"
  },
  "web-1888b6794397f06ce1ae": {
    "readership": "African business and markets",
    "language": "English",
    "coverage_url": "https://lbnntv.com/contact"
  },
  "web-c294820f9b7ff30e27f7": {
    "readership": "African economic reporting",
    "language": "English",
    "coverage_url": "https://www.alamareport.com/press/"
  },
  "web-7a2077bacc781e773557": {
    "readership": "Water systems and utility planning in the Middle East",
    "language": "English",
    "coverage_url": "https://menawaterreview.com/about"
  },
  "web-54df0e52a72da747b02b": {
    "readership": "Electric utility operators and power engineers",
    "language": "English",
    "coverage_url": "https://www.energycentral.com/energy-biz/post/an-introduction-from-the-new-energy-central-editor-WI617j2Yao55BZk?utm_source=openai"
  },
  "web-e9511b3b0f657f236deb": {
    "readership": "Power generation and utility investment",
    "language": "English",
    "coverage_url": "https://asian-power.com/contact-us?utm_source=openai"
  },
  "web-5aadbe0583794b663eee": {
    "readership": "Indian business and industrial policy",
    "language": "English",
    "coverage_url": "https://www.livemint.com/contact-us?utm_source=openai"
  },
  "web-1f569097750a34c5d968": {
    "readership": "Electronic component design and procurement",
    "language": "English",
    "coverage_url": "https://www.electronicsweekly.com/contact-us/"
  },
  "web-5364c1ccdb6347efba68": {
    "readership": "Automotive suppliers and vehicle manufacturers",
    "language": "English",
    "coverage_url": "https://www.autocarpro.in/contactus"
  },
  "web-bde94c58ea73370633c7": {
    "readership": "Minería y proveedores en Chile",
    "language": "Spanish",
    "coverage_url": "https://territoriominero.cl/contacto/"
  },
  "web-d90f7905b7b92e1df791": {
    "readership": "International trade and supply chains",
    "language": "English",
    "coverage_url": "https://www.globaltrademag.com/contact-us/"
  },
  "web-69e59f390329542efee8": {
    "readership": "Industrial manufacturing and plant management",
    "language": "English",
    "coverage_url": "https://themanufacturingworld.com/contact-us/"
  },
  "web-08579c3e3202b85c1aef": {
    "readership": "Process engineering and plant operations",
    "language": "English",
    "coverage_url": "https://www.processingmagazine.com/authors/contact/21115221/jesse-osborne"
  },
  "web-33fd3c48f350928bd188": {
    "readership": "Water infrastructure and treatment",
    "language": "English",
    "coverage_url": "https://www.waterworld.com/home/contact/14310753/alex-cossin"
  },
  "web-f125bb26e9827e1f30ce": {
    "readership": "Water treatment and utility operations",
    "language": "English",
    "coverage_url": "https://www.wateronline.com/"
  },
  "web-f3de0a205085ed8b6bb0": {
    "readership": "Asian and international capital markets",
    "language": "English",
    "coverage_url": "https://stories.theasset.com/about-us"
  },
  "web-d618165781d2b2a4fd44": {
    "readership": "Climate finance research",
    "language": "English",
    "coverage_url": "https://www.climatepolicyinitiative.org/about-cpi/offices/"
  },
  "web-22d0e7c6d1342a479126": {
    "readership": "Banking and financial services",
    "language": "English",
    "coverage_url": "https://www.globalbankingandfinance.com/editorial-code-of-ethics/?utm_source=openai"
  }
},
  'web-34517b6897d0567d1c65':{readership:'Sub-Saharan African entrepreneurs, SMEs, founders, investors and ecosystem operators.',coverage_url:'https://dailyentrepreneur.co.za/contact/'},
  'web-4fe1ea184afb54885d7c':{readership:'Pipeline and gas transport professionals; midstream and distribution infrastructure.',coverage_url:'https://www.pgjonline.com/pages/about-pipeline-gas-journal'},
  'web-bf1b645045279be22a45':{readership:'US solar contractors, installers, EPCs and developers; explicitly US market focused.',coverage_url:'https://www.solarpowerworldonline.com/contact-us/'},
  'web-7eff5ce400e738f895eb':{readership:'Bioenergy and associated renewable fuel, feedstock and energy transition markets.',coverage_url:'https://bioenergybusiness.com/about-us/'},
  'web-5ed63727d43549481001':{readership:'Asia-Pacific development policy and practical transferable solutions; explicitly welcomes contributors from other regions.',coverage_url:'https://development.asia/about'},
  'web-a69cde3f3ba0ba9e111c':{readership:'Ecuador domestic general news and economy readers.',language:'Spanish',coverage_url:'https://www.primicias.ec/quienes-somos/'},

  'web-678ac37567d5b50cd3ae':{readership:'International mining professionals, from executives to equipment operators. The publisher is an institute of mining, metallurgy and petroleum; the magazine identifies its readership as mining professionals.',coverage_url:'https://magazine.cim.org/en/about-the-magazine/'},
  'web-067e3c1d6114b1670444':{readership:'Mining industry professionals and investors; published direct coverage of Chilean mining permits.',coverage_url:'https://www.northernminer.com/news/chile-targets-faster-permits-to-unlock-100b-pipeline/1003890176/'}
 };
 function inferLanguage(text=''){
  if(/consultas editoriales|redacción|envío de comunicados|contáctenos/i.test(text))return 'Spanish';
  if(/redação|fale conosco|envie sua|imprensa brasileira/i.test(text))return 'Portuguese';
  if(/editor|contact us|press release|submissions|enquiries|write to/i.test(text))return 'English';
  return '';
 }
 export function editorialPublisherProfile(id,r){
  const {relationship,angle,fit,readership,language,directory_readership,story_match,discovery_status,editorial_fit_verified,...identity}=r;
  return {...identity,readership:r.publisher_profile?.readership??'',language:r.publisher_profile?.language||inferLanguage(r.contact?.published_excerpt??r.contact?.source_context),coverage_url:r.publisher_profile?.coverage_url??r.coverage_url,coverage_evidence:r.publisher_profile?.coverage_evidence,...observedPublisherCoverage[id]};
 }
 export function compactOutlet(id,r){
  r=editorialPublisherProfile(id,r);

  return {id,name:short(r.name,120),website:short(r.website,180),type:short(r.publication_type,64),
    editorial_contact_role:short(r.contact?.role,160),
    readership:short(r.readership,200),language:short(r.language,32),
    coverage_url:short(r.coverage_url,350),contact_source_context:short(r.contact?.source_context,350)};
}
function shortlist(rows,record){
  const location=words(record.location);
  const topics=words([record.theme,record.causal_chain?.industries,record.causal_chain?.bottleneck_or_scarcity]);
  return rows.map(({outlet_id:id,record:r})=>{
    const outlet=compactOutlet(id,r);
    // Prior topic tags are retrieval hints only and never leave the directory search.
    const coverage=words([outlet.name,outlet.website,outlet.readership]);
    const score=6*overlap(location,coverage)+3*overlap(topics,coverage)+Math.min(2,overlap(topics,words([r.category,r.relationship?.industries])));
    return {outlet,score};
  }).filter(entry=>entry.score>0).sort((a,b)=>b.score-a.score).slice(0,12).map(entry=>entry.outlet);
}
export function matchingRecord(f){
  const r=f.scanner_record,c=r.causal_chain??{};
  return {id:f.record_id,theme:short(r.theme,300),location:short(r.location,120),status:r.status,
    change:short(c.world_change,300),pressure:short(c.pressure,280),constraint:short(c.bottleneck_or_scarcity,280),
    formation:short(c.formation,350),industries:(c.industries??[]).slice(0,8).map(x=>short(x,65)),
    consequences:short(Array.isArray(c.consequences)?c.consequences.join(' '):c.consequences,300),
    evidence:f.facts.slice(0,10).map(fact=>short(fact.statement,600)),
    source_evidence:(r.evidence??[]).slice(0,10).map(e=>({source:e.source??e.publisher,date:e.date??e.source_date,url:e.url??e.source_url,fact:e.fact??e.english_summary??e.claim})),
    analytical_note:'change, pressure, constraint, formation and consequences are research hypotheses/context; only source_evidence supports factual premises.'};
}
export const matchBrief=editorialBrief+` Develop an angle for this one discovery. Match only genuine publications with a concrete
readership and subject/geographic fit. A general interest in infrastructure or business alone is insufficient. Prefer a
specialist with demonstrable coverage or a relevant geographic editorial desk. Never treat a project participant as a
publisher. Offer up to three strong options if warranted, without filling a quota.`;
export const directoryAssessmentInstructions=matchBrief+` Treat directory entries as leads and use only supplied IDs.
Read the saved contact role and reject corporate communications, press relations and contacts for a different title.
Choose NEEDS_RESEARCH if no directory lead is strong. Return JSON {status:"MATCHED"|"NEEDS_RESEARCH",
matches:[{directory_id,angle,language,readership,fit}]}. The fit must explain the angle's concrete value for the audience.`;
const usable=m=>m&&short(m.angle,500)&&short(m.readership,350)&&short(m.fit,350);
const assessment=(status,reason,method,destinations=[])=>({status,reason,method,destinations});

export async function createOutletMatcher({pool,ask,read=readSource}){
  const optedOut=`(record @> '{"opted_out":true}' OR record @> '{"do_not_contact":true}'
    OR record->'contact' @> '{"opted_out":true}' OR record->'contact' @> '{"do_not_contact":true}')`;
  let directory;
  const coverageCache=new Map();
  async function actualCoverage(outlet,record){
    const url=outlet.coverage_url||outlet.website;
    if(!url)return outlet;
    try{
      if(!sameHost(new URL(outlet.website),new URL(url)))return outlet;
      if(!coverageCache.has(url))coverageCache.set(url,read(url,{samePublisher:true}).catch(()=>'')); 
      const page=await coverageCache.get(url);
      const terms=new Set(words([record.theme,record.location,record.source_evidence]));
      const excerpts=String(page).split(/\n+/).map(line=>line.trim()).filter(line=>line.length>=45&&line.length<=900)
        .map(line=>({line,score:overlap(terms,words(line))})).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score).slice(0,4).map(x=>x.line);
      return excerpts.length?{...outlet,actual_coverage:excerpts}:outlet;
    }catch{return outlet;}
  }
  async function loadDirectory(){
    const {rows}=await pool.query(`SELECT outlet_id,record FROM v3_outlet_directory
      WHERE record @> '{"active":true}' OR ${optedOut} ORDER BY outlet_id`);
    const blocked=new Set(rows.filter(({record})=>[record,record.contact].some(r=>r?.opted_out===true||r?.do_not_contact===true))
      .map(({record})=>record.contact?.email?.toLowerCase()).filter(Boolean));
    return {rows:rows.filter(({outlet_id,record})=>!mismatchedRoutes.has(outlet_id)&&verifiedDirectoryEntry(record)&&!blocked.has(record.contact.email.toLowerCase())),
      known:rows,blocked};
  }
  async function allowed(row){
    if(routeReason({to:row.contact?.email},row))return false;
    try{recipient.assertRecipientAllowed({to:row.contact.email},row);}catch{return false;}
    const {rows}=await pool.query(`SELECT 1 FROM v3_outlet_directory WHERE
      (outlet_id=$2 OR lower(record->'contact'->>'email')=lower($1)) AND ${optedOut} LIMIT 1`,[row.contact.email,row.id]);
    return !rows.length;
  }
  function destination(row,m,f,coverageEvidence){
    row=editorialPublisherProfile(row.id,row);
    const publisher_profile={name:row.name,website:row.website,readership:row.readership||'',language:row.language||inferLanguage(row.contact?.published_excerpt??row.contact?.source_context),coverage_url:row.coverage_url,...(coverageEvidence?.length?{coverage_evidence:coverageEvidence}:row.coverage_evidence?{coverage_evidence:row.coverage_evidence}:{})};
    return {...row,...publisher_profile,publisher_profile,record_id:f.record_id,directory_readership:publisher_profile.readership,
      story_match:{record_id:f.record_id,fit:short(m.fit,350),angle:short(m.angle,500)}};
  }
  return async function matchOutlet(f,{claimed,researchOnly=false}){
    directory??=await loadDirectory();
    const available=directory.rows.filter(({record})=>!claimed.has(record.contact.email.toLowerCase()));
    const record=matchingRecord(f),outlets=shortlist(available,f.scanner_record);
    if(outlets.length&&!researchOnly){
      const checked=await Promise.all(outlets.map((outlet,index)=>index<3?actualCoverage(outlet,record):outlet));
      const result=await ask('outlet-assessment',directoryAssessmentInstructions,
      {discovery:record,directory:checked});
      const destinations=[];
      if(result.status==='MATCHED'&&Array.isArray(result.matches)){
        for(const m of result.matches.slice(0,3)){
          if(!usable(m)||!outlets.some(o=>o.id===m.directory_id))continue;
          const saved=available.find(r=>r.outlet_id===m.directory_id);
          const row={...saved.record,id:saved.outlet_id};
          if(await allowed(row))destinations.push(destination(row,m,f,checked.find(o=>o.id===m.directory_id)?.actual_coverage));
        }
      }
      if(destinations.length)return assessment('MATCHED','VERIFIED_DIRECTORY_MATCH','directory',destinations);
    }

    const result=await ask('outlet-research',matchBrief+` Search for independent editorial publications with relevant coverage.
Give an official coverage URL and an official page that explicitly publishes a relevant editorial email for each option.
Do not guess an email or use a corporate media relations, advertising, support, press release distribution or personal contact. If investigated and
none fits, state NO_FIT with a concrete reason. If outlets fit but no official editorial contact was located, state
NO_VERIFIED_RECIPIENT with a reason. Return only JSON {status:"MATCHED"|"NO_FIT"|"NO_VERIFIED_RECIPIENT",
reason,matches:[{name,website,coverage_url,contact_url,email,editorial_contact_role,language,readership,angle,fit}]}. No citation markup inside JSON.`,
    {discovery:record,unmatched_directory_leads:outlets.map(({name,website})=>({name,website}))});
    if(!result.search_completed)return assessment('INCOMPLETE','PUBLISHER_SEARCH_NOT_COMPLETED','web');
    if(!Array.isArray(result.matches))return assessment('INCOMPLETE','PUBLISHER_SEARCH_RESULT_INVALID','web');
    if(['NO_FIT','NO_VERIFIED_RECIPIENT'].includes(result.status)&&!result.matches.length&&short(result.reason,400))
      return assessment(result.status,short(result.reason,400),'web');
    if(result.status!=='MATCHED'||!result.matches.length)
      return assessment('INCOMPLETE','PUBLISHER_SEARCH_RESULT_INVALID','web');

    const destinations=[];
    let inaccessible=false;
    for(const m of result.matches.slice(0,3)){
      if(!usable(m)||!short(m.name,120)||!recipient.validRecipient(m.email))continue;
      const address=m.email.toLowerCase();
      if(routeReason({to:address},null)||claimed.has(address)||directory.blocked.has(address))continue;
      const saved=available.find(({record:r})=>r.contact.email.toLowerCase()===address);
      let website,contact,coverage;
      try{
        website=new URL(m.website);contact=new URL(m.contact_url);coverage=new URL(m.coverage_url);
        if([website,contact,coverage].some(url=>url.protocol!=='https:'||url.username||url.password||url.port)||
          !sameHost(website,contact)||!sameHost(website,coverage))continue;
        if(saved){
          if(!sameHost(website,new URL(saved.record.website)))continue;
          const row={...saved.record,id:saved.outlet_id};
          if(await allowed(row))destinations.push(destination(row,m,f));
          continue;
        }
      }catch{continue;}
      // An existing directory address must retain its original identity and eligibility.
      if(directory.known.some(({record:r})=>r.contact?.email?.toLowerCase()===address))continue;
      let page,coveragePage;
      try{
        const pages=await Promise.all([read(contact.href,{samePublisher:true}),read(coverage.href,{samePublisher:true})]);
        page=pages[0];coveragePage=pages[1];
        if(!pages[1]?.trim())continue;
      }catch{inaccessible=true;continue;}
      const emailPattern=/[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi;
      const found=[...page.matchAll(emailPattern)].find(entry=>entry[0].toLowerCase()===address&&
        /editor|newsroom|pitch|submission|reporter|rédaction|редакц|редактор/i.test(page.slice(Math.max(0,entry.index-140),entry.index+140)));
      if(!found)continue;
      const row={id:'web-'+fingerprint([website.origin.replace('://www.','://'),address]).slice(0,20),
        name:short(m.name,120),website:website.href,
        destination_class:'EDITORIAL_PUBLICATION',publication_verified:true,
        contact_verified:true,editorial_fit_verified:true,publication_type:'editorial',active:true,
        coverage_url:coverage.href,publisher_profile:{coverage_url:coverage.href,coverage_evidence:String(coveragePage).split(/\n+/).map(l=>l.trim()).filter(l=>l.length>=45&&l.length<=900).map(l=>({l,score:overlap(words([record.theme,record.location,record.source_evidence]),words(l))})).sort((a,b)=>b.score-a.score).slice(0,4).map(x=>x.l)},contact:{email:m.email,eligible:true,source_url:contact.href,page_sha256:fingerprint(page),role:typeof m.editorial_contact_role==='string'&&page.slice(Math.max(0,found.index-140),found.index+140).toLowerCase().includes(m.editorial_contact_role.toLowerCase())?short(m.editorial_contact_role,120):'',source_context:page.slice(Math.max(0,found.index-110),found.index+110)}};
      if(!await allowed(row))continue;
      await pool.query('INSERT INTO v3_outlet_directory(outlet_id,record) VALUES($1,$2::jsonb) ON CONFLICT DO NOTHING',[row.id,JSON.stringify(row)]);
      if(await allowed(row))destinations.push(destination(row,m,f));
    }
    if(destinations.length)return assessment('MATCHED','VERIFIED_PUBLISHER_RESEARCH','web',destinations);
    return inaccessible?assessment('INCOMPLETE','PUBLISHER_SOURCE_UNAVAILABLE','web'):
      assessment('NO_VERIFIED_RECIPIENT','NO_ELIGIBLE_PUBLISHER_CONTACT_VERIFIED','web');
  };
}

export async function correctCopy(state,ask,email){
  const entries=Object.entries(state.assets).filter(([,entry])=>entry.asset.kind==='EMAIL'),changes=[],warnings=[];
  if(!entries.length)return {changes,warnings};
  const emailIds=new Set(entries.map(([id])=>id));
  const drafts=entries.map(([id,{asset}])=>({id,kind:asset.kind,subject:asset.subject,body:asset.body,
    readership:state.destinations.find(d=>d.id===id)?.readership,formation_ids:asset.formation_ids}));
  const result=await ask('editorial-batch',editorialBrief+` Perform one internal copy edit. Check the final wording,
readership, stage of finance, attribution and original causal reasoning. Correct a mistaken premise in place. Where evidence
ends, state the uncertainty or frame the question. Do not decide release, grade recipients, add capability claims or invent
a requirement.
Correct claims of exclusivity or binding commitments unless supported by the evidence or the fixed offer.
Each correction's body must be the complete, ready-to-send replacement draft. Put commentary about the edit in reason.
Return JSON {corrections:[{id,subject,body,reason}],notes:[string]}. Omit already sound drafts.`,{drafts,research:Object.fromEntries([...new Set(drafts.flatMap(d=>d.formation_ids))]
    .map(id=>[id,state.research[id]?.scanner_record]))});
  if(!Array.isArray(result?.corrections)||result.notes!==undefined&&!Array.isArray(result.notes))throw Error('EDITORIAL_RESULT_UNREADABLE');
  for(const item of (Array.isArray(result.corrections)?result.corrections:[])){
    if(!emailIds.has(item.id)||!item.body?.trim()||!item.reason)continue;
    const entry=state.assets[item.id];let asset={...entry.asset,body:item.body};
    if(/^(?:corrected|clarified|revised|rewritten|reworded|qualified|maintained)\b/i.test(item.body.trim())){
      warnings.push({destination_id:item.id,reason:'Copy check returned an editing note. The original draft was retained for owner review.'});
      continue;
    }
    asset=email({...asset,subject:item.subject?.trim()||asset.subject});
    changes.push({id:item.id,asset,before:entry.fingerprint,reason:item.reason});
  }
  for(const note of (result.notes??[]))if(typeof note==='string')warnings.push({stage:'internal copy review',reason:note});
  return {changes,warnings};
}

