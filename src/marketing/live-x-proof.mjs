import {prepare} from '../../vendor/emradar-v3-authoritative/clean/prepare.js';
import {reviewProposals} from './proposal-review.mjs';
import {campaignAsk} from './provider.mjs';
import {renderXGraphic} from './x-graphic.mjs';

// One bounded real-provider test on a saved, signed Scanner publication.
// A distinct non-campaign key is deliberately outside all owner/distribution routes.
export const liveXProofId='testing-room:live-x-writing-check:2026-12-19-v5';
export const sourceCampaignId='v3-a9f3c7708e0476a4f0d7dcbe746d1470';
const recordIds=[
  'singapore-sembcorp-micron-power-2026',
  'ecuador-energy-resilience-aiib-2026'
];
export function proofReport(state){
 const entry=state?.assets?.x;
 const asset=entry?.asset;
 const status=state?.editorial_review?.x?.status??'UNASSESSED';
 return {status,phase:state?.phase,cards:asset?.visual_brief?.cards?.map(({id,headline})=>({id,headline}))??[],
  visual_sha256:asset?.visual_sha256??null,
  editorial_reason:state?.editorial_review?.x?.reason??null,
  generations:Object.values(state?.research_calls??{}).filter(x=>x.kind==='x-editorial').length,
  verifications:Object.values(state?.research_calls??{}).filter(x=>x.kind==='proposal-verification').length,
  provider_usage:Object.values(state?.research_calls??{}).filter(x=>x.usage).map(x=>({kind:x.kind,usage:x.usage})),
  owner_decisions:Object.keys(state?.decisions??{}).length,
  deliveries:Object.keys(state?.deliveries??{}).length};
}
export async function runLiveXProof({adapter,workspace,openai}){
 const existing=await adapter.read(liveXProofId);
 if(['READY','HOLD'].includes(existing?.value?.editorial_review?.x?.status))
   return {result:'EXISTING_TEST',...proofReport(existing.value)};
 const original=(await adapter.read(sourceCampaignId))?.value;
 if(original?.phase!=='PUBLICATION_REVIEW'||original.scan?.snapshot_date!=='2026-12-19')
   throw Error('X_LIVE_PROOF_SIGNED_SOURCE_UNAVAILABLE');
 const records=original.preparation_input?.document?.records?.filter(r=>recordIds.includes(r.id));
 if(records?.length!==recordIds.length||records.some(r=>!r.evidence?.length))
   throw Error('X_LIVE_PROOF_EVIDENCE_MISSING');
 const scan={...original.scan,source_key:'isolated-live-x-test:'+original.scan.source_key};
 const publication={id:liveXProofId,scan,document:{snapshot_date:scan.snapshot_date,records}};
 const ask=campaignAsk({adapter,workspace,openai,campaignId:liveXProofId});
 let state=await prepare({publication,adapter,workspace,ask,
   findOutlet:async()=>({status:'NO_FIT',reason:'Isolated X test: no outreach',destinations:[]}),
   email:a=>a,graphic:renderXGraphic,lessonOptions:{catalog:[]}});
 if(state.phase!=='PUBLICATION_REVIEW'||!state.assets?.x)
   return {result:'X_WRITING_FAILED',...proofReport(state),warnings:state.preparation_warnings??[]};
 state=await reviewProposals({state,workspace,ask,correspondence:async()=>[],invite:async()=>{}});
 return {result:state.editorial_review?.x?.status==='READY'?'PASS':'FAIL',
   ...proofReport(state)};
}

import {xInstructions} from './x-criteria.mjs';
function featureFormat(kind,data){
 const revision=kind==='owner-revision';
 if(!revision&&kind!=='x-editorial')return null;
 const rows=revision?data.records:data;
 const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
 const phrase=n=>({type:'string',description:'One complete, standalone sentence. Use plain English. Target '+n+' characters. Never cut off a word or sentence.'});
 const items=Object.fromEntries(rows.map((r,i)=>{
  const sources=revision?data.evidence.filter(e=>e.record_id===r.id).map(e=>e.id):r.evidence.map(e=>e.evidence_id);
  return ['story_'+i,obj({id:{type:'string',enum:[r.id]},headline:phrase(96),
    [revision?'body':'commentary']:phrase(180),...(revision?{actors:{type:'array',items:phrase(70)}}:{}),
    sources:{type:'array',items:{type:'string',enum:[...new Set(sources)]},minItems:1,maxItems:2}})];
 }));
 return {type:'json_schema',name:'short_x_feature',strict:true,schema:obj({[revision?'intro':'lead']:{type:'string',description:'One short statement naming two different countries and a specific event in each, under 135 characters. Preserve the precise stage of each event. No common theme, filler or question.'},...items})};
}
const limitBrief='The entire public X post has a hard maximum of 400 words including all location labels and excluding URLs. Aim for 240–320 words total. Use a declarative opening of at most 18 words and 120 characters spanning separate scenes, one or two short sentences per discovery (at most 32 words per story), and at most 18 words for the closing if requested. Give each graphic headline at most 90 characters. Keep exact stages and bounds. Omit speculation, especially guessed identities. Write a flowing feature. Spend the words on what changes for people.';
const countWords=body=>body.replace(/https?:\/\/\S+/gu,' ').split(/\s+/u).filter(s=>/[\p{L}\p{N}]/u.test(s)).length;
const cap=prompt=>prompt.replaceAll('Stay within 400 words including location labels and excluding links. Write less when practical.',limitBrief).replace('Write concisely where practical; do not sacrifice evidence or clarity to meet a length target.','Cut lower priority detail to stay under 400 words while preserving factual qualifications.');
import {reviseX} from './x-editorial-revision.mjs';
// Use the production X brief, renderer, reviewer and budget. All drafts, learning
// and review changes stay under test keys. No distribution or invitation callbacks.
export async function runFeatureSamples({adapter,workspace,openai,brief,readEvidence,loadLessonOptions}){
 if(Date.now()>=Date.parse('2027-01-01T00:00:00+11:00'))return;
 await Promise.all([['v3-79f651ed8af7983c721f251c7bf2556e','2026-12-31'],[sourceCampaignId,'2026-12-19']].map(async ([source,day])=>{
  const id='testing-room:x-feature:'+day+':400-v5';
  if(await adapter.read(id))return;
  const original=(await adapter.read(source))?.value;
  const records=original?.preparation_input?.document?.records;
  if(original?.scan?.snapshot_date!==day||!records?.length||!original.scan.source_key)return;
  if(!await adapter.compareAndSwap(id+':once',null,{source,day}))return;
  const publication={id,scan:{...original.scan,source_key:'isolated-live-x-test:'+original.scan.source_key},document:{snapshot_date:day,records}};
  const raw=campaignAsk({adapter,workspace,openai,campaignId:id,socialInstructions:cap(xInstructions),sampleFormat:featureFormat}), apply=brief(publication);
  const lessonOptions=await loadLessonOptions();
  const ask=async(kind,instructions,data)=>{
   if(!['x-editorial','proposal-verification','owner-revision'].includes(kind))throw Error('X_SAMPLE_ONLY');
   if(kind==='x-editorial'){
    ({instructions,data}=await apply(kind,instructions,data,lessonOptions.catalog));
    await workspace.mutate(id,s=>{s.sample_inputs=data.map(r=>({id:r.id,provenance:r.evidence?.map(e=>e.provenance),earlier:r.earlier_coverage_context_only?.length||0}));});
   }
   if(kind==='proposal-verification'){
    const words=countWords(data.body);
    await workspace.mutate(id,s=>{(s.samples??=[]).push({body:data.body,words,visual:data.visual});});
    instructions+=' The assembled post has '+words+' words excluding URLs. Over 400 words fails professional quality. Assess the actual claim at its stated stage. A proposal needs evidence of the proposal, not a completed project.';
   }else{
    const before=data.previous?.body;
    instructions+=' '+limitBrief+(before?' Previous draft counted '+countWords(before)+' words. Rewrite tightly.':'');
   }
   if(kind!=='proposal-verification')instructions+=' Use the supplied response schema, one field per story in source order. Give each scene its own short paragraph. One or two local questions are welcome within the body. Put all necessary bounds and uncertainty in the FIRST sentence. Lead or intro introduces separate stories with contrasting concrete details from at least two locations. No question in the opening. Omit follow entirely. End inside the last item. Never speculate on an identity. Favour verified issuer evidence.';
   const answer=await raw(kind,cap(instructions),data);
   if(kind!=='proposal-verification'&&answer.story_0){
    const {lead,intro}=answer;
    const stories=Object.entries(structuredClone(answer)).filter(([key])=>key.startsWith('story_')).map(([,story])=>story);
    const field=intro?'body':'commentary';
    const segment=new Intl.Segmenter('en',{granularity:'sentence'});
    const first=s=>[...segment.segment(s)][0]?.segment.trim()||s;
    const post={...(intro?{intro:intro.trim()}:{lead:lead.trim(),follow:lead.trim()}),stories};
    const size=()=>countWords([post.lead,post.intro,...stories.map(s=>s[field])].filter(Boolean).join(' '));
    // Select existing complete sentences only and send the assembled text through normal review.
    for(const s of [...stories].sort((a,b)=>countWords(b[field])-countWords(a[field]))){
     if(size()<=345)break;
     s[field]=first(s[field]);
    }
    return post;
   }
   if(kind==='proposal-verification'&&countWords(data.body)>400){
    return {...answer,status:'HOLD',reason:'Over 400 words ('+countWords(data.body)+'). Shorten the entire post. '+answer.reason};
   }
   return answer;
  };
  try{
   const state=await prepare({publication,adapter,workspace,ask,readEvidence,lessonOptions,graphic:renderXGraphic,email:a=>a,
    findOutlet:async()=>({status:'NO_FIT',reason:'X sample only',destinations:[]})});
   if(!state.assets?.x)return;
   const isolated={mutate:workspace.mutate.bind(workspace),check:workspace.check.bind(workspace),adapter:{
    read:k=>adapter.read(k),compareAndSwap:async(k,v,value)=>{
     if(k!=='editorial-intelligence-library')throw Error('X_SAMPLE_ONLY');
     return adapter.compareAndSwap(id+':lesson',null,{lesson:value.lessons.at(-1)});
    }}};
   await reviseX({workspace:isolated,campaignId:id,expected:state.assets.x.fingerprint,ask,readEvidence,graphic:renderXGraphic});
  }catch(error){
   await adapter.compareAndSwap(id+':error',null,{reason:String(error.message).slice(0,140)});
  }
 }));
}
