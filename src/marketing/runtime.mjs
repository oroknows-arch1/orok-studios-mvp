import {recover21} from './dec21-recovery.mjs';
import {recover22} from './dec22-recovery.mjs';
import {runReliabilityProbe} from './reliability-probe.mjs';
import pg from 'pg';
import {campaignCorrespondence,startCorrespondence,withPublisherHistory} from './correspondence.mjs';
import {articleServiceStatus,forwardArticleHandoff,makeArticleHandoff,processArticleReplies} from './article-handoff.mjs';
import {createHash,timingSafeEqual} from 'node:crypto';
import {PostgresAdapter} from '../../vendor/emradar-v3-authoritative/clean/postgres.js';
import {OwnerAccess} from '../../vendor/emradar-v3-authoritative/clean/access.js';
import {transferXFeature} from './x-feature-transfer.mjs';
import {MarketingWorkspace,featureBrief} from './x-criteria.mjs';
import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {createOwnerActions} from '../../vendor/emradar-v3-authoritative/clean/owner.js';
import {createReviewServer} from '../../vendor/emradar-v3-authoritative/clean/http.js';
import {prepare} from '../../vendor/emradar-v3-authoritative/clean/prepare.js';
import {fetchPublication} from './publication.mjs';
import wiring from '../emradar-v3-wiring.cjs';
import releaseModule from '../emradar-v3-release.cjs';
import recipient from '../emradar-v3-recipient.cjs';
import xModule from '../emradar-v3-x.cjs';
import brand from '../email-brand.cjs';
import {campaignAsk,createOutletMatcher,editorialPublisherProfile} from './provider.mjs';
import {renderGraphic} from './graphic.mjs';
import {renderXGraphic} from './x-graphic.mjs';
import {includeProposalIdentity} from '../../vendor/emradar-v3-authoritative/clean/proposal-presentation.js';
import {readSource,editorialSourceReader} from './source.mjs';
import {recoverCitations} from './dec08-corrections.mjs';
import {reviewProposals,retainedCampaign,proposalCore} from './proposal-review.mjs';
import {replayCampaign,replayPlans,replayTag} from './owner-review-replay-dec18-19.mjs';
import {returnReviewedX} from './dec17-19-x-return.mjs';
import {runLiveXProof,runFeatureSamples} from './live-x-proof.mjs';
import {holdDec17X} from './dec17-x-hold.mjs';
import {correctDec17X} from './dec17-x-correction.mjs';
import {makeDec17XImageOnly} from './dec17-x-media-only.mjs';
import {reviewDec18Dec19X} from './dec18-dec19-x-review.mjs';
import {createSandboxVerifier} from './sandbox-auth.mjs';
import {reconcileLearningEvidence} from './learning-reconciliation.mjs';
import {enrichEditorialInput,retainEditorialLearning,reconcileEditorialLearning,retainObservedProductionFailures} from './editorial-learning.mjs';
import {verifyRevisionLearning,verifyXPreparationLearning} from './revision-learning-proof.mjs';
import {applyDec16Corrections,commercialIntelligence} from './dec16-editorial-corrections.mjs';
import {correctDec23X} from './dec23-x-correction.mjs';
import {correctDec24X} from './dec24-x-correction.mjs';
import {applySeventeenOwnerCorrections} from './dec05-seventeen-owner-corrections.mjs';
import {applyDec23Corrections} from './dec23-editorial-corrections.mjs';
import {runDec22Regression} from './dec22-editorial-regression.mjs';
import {ensureProposalCourtesy,applyDec23Courtesy} from './proposal-courtesy.mjs';
import {reviseX,normalizeInvitationToken} from './x-editorial-revision.mjs';

import {recoveryCampaign,researchRecords,reconcileNov30Review} from './nov30-recovery.mjs';
const code=e=>/^[A-Z0-9_]{3,75}$/.test(e?.message)?e.message:'MARKETING_OPERATION_FAILED';
const clone=value=>structuredClone(value);
function productionCampaignSnapshot(state,{version,observedAt=new Date().toISOString()}={}){
  if(!state?.id||state.phase!=='PUBLICATION_REVIEW'||!state.scan?.source_key)throw Error('CAMPAIGN_NOT_REVIEW_READY');
  const assets=Object.entries(state.assets??{}).map(([id,entry])=>{
    if(entry?.asset?.destination_id!==id||fingerprint(entry.asset)!==entry.fingerprint)throw Error('CAMPAIGN_FINGERPRINT_MISMATCH');
    return {id,fingerprint:entry.fingerprint,asset:clone(entry.asset),owner_decision:clone(state.decisions?.[id]??null),delivered:Boolean(state.deliveries?.[id])};
  }).sort((a,b)=>a.id.localeCompare(b.id));
  const snapshot={schema:'emradar.production-campaign-snapshot.v1',campaign_id:state.id,production_version:version,observed_at:observedAt,
    scan:clone(state.scan),assets,records:clone(state.preparation_input?.document?.records??[])};
  return {...snapshot,snapshot_sha256:createHash('sha256').update(JSON.stringify(snapshot)).digest('hex')};
}
export function formatEmail(asset){
  const reviewed=brand.reviewBody(asset.body);
  const body=asset.kind==='EMAIL'?ensureProposalCourtesy(includeProposalIdentity(reviewed),{name:asset.publisher_name,language:asset.publisher_language}):reviewed;
  return {...asset,body,from:{name:brand.identity.name,address:brand.identity.address},reply_to:brand.identity.reply_to,
    brand_version:brand.version,banner_sha256:brand.banner_sha256,html:brand.render(body)};
}
export async function mountMarketing({app,openai,setReviewHandler,env=process.env,pool:provided,fetcher=fetch}){
  if(env.EMRADAR_V3_PREPARATION_ENABLED!=='true')return {};
  const token=env.EMRADAR_V3_API_TOKEN,origin=env.EMRADAR_V3_REVIEW_ORIGIN;
  const url=env.EMRADAR_V3_DATABASE_URL||env.DATABASE_URL;
  if(!url||!origin||!token||token.length<32)throw Error('MARKETING_CONFIGURATION_REQUIRED');
  const pool=provided??new pg.Pool({connectionString:url});
  const adapter=new PostgresAdapter(pool);
  const integration=wiring.createV3IsolatedWiring({pool,token,reviewOrigin:origin,env,fetcher});
  const workspace=new MarketingWorkspace({adapter,formatEmail,checkRecipient:recipient.assertRecipientAllowed,checkGraphic:xModule.graphic,updateGraphic:async(_body,_state,asset)=>{
    if(asset.visual_brief&&asset.visual_brand_version!=='emradar-single-feature-v1')return renderXGraphic(asset.visual_brief);
    const {visual_base64,visual_sha256,visual_mime}=asset;
    return {visual_base64,visual_sha256,visual_mime};
  }});
  const notify=async({campaignId,link,recipient:to})=>integration.handle({operation:'owner-notification',payload:{
    version:'EMRADAR_V3',kind:'OWNER_REVIEW',campaign_id:campaignId,to,private_review_url:link}});
  const access=new OwnerAccess({adapter,baseUrl:origin,notify});
  const exchange=access.exchange.bind(access);
  access.exchange=(id,token)=>exchange(id,normalizeInvitationToken(token));
  const requestAccess=access.requestAccess.bind(access);
  access.requestAccess=(id,options={})=>requestAccess(id,{...options,token:normalizeInvitationToken(options.token)});
  const release=releaseModule.createV3Release({pool,env,integration,service:{workflow:access,store:workspace}});
  const askFor=campaignId=>campaignAsk({adapter,workspace,openai,campaignId});
  const libraryKey='editorial-intelligence-library';
  async function retainLessons(input){
    if(!input||typeof input.campaign_id!=='string'||typeof input.snapshot_sha256!=='string'||!Array.isArray(input.lessons)||input.lessons.length>25)
      throw Error('INVALID_EDITORIAL_LESSONS');
    const accepted=input.lessons.flatMap(lesson=>{
      if(typeof lesson?.id!=='string'||!/^[a-z0-9][a-z0-9_-]{2,79}$/i.test(lesson.id)||
        (lesson.channel!=null&&!['EMAIL','X','SHARED'].includes(lesson.channel))||
        !['publisher_feedback','inferred_lesson'].includes(lesson.kind)||!Array.isArray(lesson.stages)||
        !lesson.stages.length||lesson.stages.some(stage=>!['intelligence','writing','visual'].includes(stage))||
        typeof lesson.guidance!=='string'||!lesson.guidance.trim()||lesson.guidance.length>1200||
        !Array.isArray(lesson.subjects)||!lesson.subjects.length||lesson.subjects.length>8||
        lesson.subjects.some(subject=>typeof subject!=='string'||!subject.trim()||subject.length>120)||
        !lesson.supporting_assets?.length)return [];
      const xOnly=Array.isArray(lesson.supporting_assets)&&lesson.supporting_assets.every(ref=>{
        const id=typeof ref==='string'?ref:ref?.asset_id??ref?.destination_id;
        return id==='x'||id===input.campaign_id+':x';
      });
      const channel=lesson.channel??(xOnly?'X':undefined);
      return [{...lesson,...(channel?{channel}:{}),case_id:input.campaign_id,observed_at:input.retained_at?.slice(0,10),
        source:'testing-room:'+input.snapshot_sha256}];
    });
    for(let attempt=0;attempt<8;attempt++){
      const row=await adapter.read(libraryKey);const value=row?.value??{schema:'emradar.editorial-intelligence-library.v1',lessons:[],receipts:[]};
      const duplicate=value.receipts?.find(receipt=>receipt.snapshot_sha256===input.snapshot_sha256);
      if(duplicate)return {retained:duplicate.count,total:value.lessons.length};
      const byId=new Map(value.lessons.map(lesson=>[lesson.id,lesson]));for(const lesson of accepted)byId.set(lesson.id,lesson);
      const next={...value,lessons:[...byId.values()],receipts:[...(value.receipts??[]),{campaign_id:input.campaign_id,
        snapshot_sha256:input.snapshot_sha256,retained_at:input.retained_at,count:accepted.length}]};
      if(await adapter.compareAndSwap(libraryKey,row?.version??null,next))return {retained:accepted.length,total:next.lessons.length};
    }
    throw Error('CONCURRENT_UPDATE');
  }
  async function transferEditorial(campaignId,{batchId,items}={}){
    if(typeof campaignId!=='string'||!/^v3-[a-f0-9]{32}$/.test(campaignId)||!Array.isArray(items)||items.length>31)
      throw Error('INVALID_EDITORIAL_BATCH');
    const prior=(await adapter.read(campaignId))?.value;
    if(prior?.phase!=='PUBLICATION_REVIEW')throw Error('REVIEW_NOT_OPEN');
    const graphics=Object.create(null);
    if(!prior.editorial_batches?.[batchId])for(const item of items){
      if(item?.visual===undefined)continue;
      if(!Object.hasOwn(prior.assets,item.id)||item.action!=='REVISE'||prior.assets[item.id].asset.kind!=='EMAIL')
        throw Error('INVALID_EDITORIAL_GRAPHIC');
      const {title,points}=item.visual??{};
      if(typeof title!=='string'||!title.trim()||title.length>75||!Array.isArray(points)||!points.length||points.length>4||
        !Array.isArray(item.sources)||!item.sources.length||points.some(point=>typeof point!=='string'||!point.trim()||point.length>190))
        throw Error('INVALID_EDITORIAL_GRAPHIC');
      graphics[item.id]=await renderGraphic([{location:title,actors:[],facts:[{statement:points.join(' · ')}]}],prior.scan);
    }
    const state=await workspace.transferEditorial(campaignId,{batchId,items},graphics);
    const results=items.map(({id})=>{
      const entry=state.editorial_history[id].find(review=>review.batchId===batchId);
      return {id,status:entry.status,fingerprint:entry.after};
    });
    return {campaignId,batchId,ready:workspace.readyEmailBatch(state).items.length,
      distributionEnabled:!releaseModule.distributionPaused(env),results};
  }
  const loadLessonOptions=async()=>({catalog:(await adapter.read(libraryKey))?.value?.lessons??[]});
  const standardAction=createOwnerActions({workspace,access,read:readSource,askFor,release,transferEditorial,loadLessonOptions});
  function socialBrief({client,publication,date,recovery,editorialRecords,readEditorialEvidence}){
    let priorHeadlines;
    return async(kind,instructions,data,applicable)=>{
          if(kind==='x-editorial'&&Array.isArray(data)){
            const guidance=(applicable??[]).filter(l=>l.channel==='X'&&l.source==='independently-assessed-x-revision'&&l.verified_example?.independently_verified).slice(-3).map(l=>l.guidance);
            if(!priorHeadlines){
              priorHeadlines=[];
              if(!provided&&!recovery)try{
                const {rows}=await client.query(`SELECT payload#>>'{scan,snapshot_date}' AS day,payload#>'{assets,x,asset,visual_brief,cards}' AS cards
                  FROM public.v3_campaign_state WHERE campaign_id<>$1 AND payload#>>'{deliveries,x,status}'='ACCEPTED'
                  AND payload#>>'{scan,snapshot_date}'<$2 ORDER BY day DESC LIMIT 10`,[publication.id,date]);
                priorHeadlines=rows.flatMap(({day,cards})=>Array.isArray(cards)?cards.filter(c=>typeof c?.headline==='string').map(c=>({day,headline:c.headline.slice(0,150)})):[]);
              }catch{ /* Historical context is optional. */ }
            }
            instructions=instructions.replace('grouping only in the shared lead.','in the order that best tells the story.').replace('Use a short informative lead and a natural closing line.',featureBrief+' Use lead for the opening. For multiple discoveries include two independent events in lead, keep all further details within each story, and repeat lead in the required follow field, which is discarded. Never recap the digest or add marketing language.')+
              ' Each commentary is a paragraph of the feature. Name its country naturally in prose, without a label. Prefer one primary citation unless distinct claims require more. Use the original excerpts for dates, counts and scope. Treat a summary as a summary. Do not infer a customer identity. Do not treat an annual count as a lifetime total.';
            data=await Promise.all(data.map(async row=>{
              const record=editorialRecords.find(r=>r.id===row.id);
              if(!record||!Array.isArray(row.evidence))return row;
              const sources=await readEditorialEvidence(record);
              const earlier=priorHeadlines.filter(h=>row.actors?.some?.(a=>typeof a==='string'&&a.length>=5&&h.headline.toLowerCase().includes(a.toLowerCase()))).slice(0,2);
                return {...row,...(earlier.length?{earlier_coverage_context_only:earlier}:{}),x_guidance:guidance,evidence:row.evidence.map(f=>{
                const source=sources.find(s=>s.url===f.url);
                const original=source?.original_source_passages?.filter(Boolean)??[];
                return {...f,provenance:original.length?'original_source':'summary',...(original.length?{passages:original.slice(0,12),statement:original.slice(0,12).join(' ').slice(0,5000)}:{})};
              })};
            }));
          }
      return {instructions,data};
    };
  }
  const activeX=new Map(),xReader=editorialSourceReader(provided?async()=>{throw Error('FIXTURE_SOURCE_UNAVAILABLE');}:readSource);
  const revisePackage=(campaignId,expected,options={})=>{
    if(activeX.has(campaignId)){if(options.kind)throw Error('X_REVISION_IN_PROGRESS');return activeX.get(campaignId);}
    const work=reviseX({workspace,campaignId,expected,ask:askFor(campaignId),readEvidence:xReader,graphic:renderXGraphic,...options}).finally(()=>activeX.delete(campaignId));
    activeX.set(campaignId,work);return work;
  };
  const ownerAction=async(path,input,session)=>{
    if(input.destinationId==='x'&&(path==='revision'||path==='action'&&input.action==='EDIT')){
      await access.authenticate(input.campaignId,session.id,session.secret);
      return revisePackage(input.campaignId,input.fingerprint,{kind:path==='revision'?input.kind:'REVISE',findings:path==='revision'?input.findings:JSON.stringify(input.changes),requestId:input.requestId});
    }
    // Literal owner edits use the existing authenticated, version-checked edit route.
    if(path==='revision'&&input.kind==='REVISE'&&typeof input.findings==='string'){
      const match=input.findings.trim().match(/^replace (subject|body) "([^"\n]+)" with "([^"\n]*)"\.?$/i);
      if(match){
        const field=match[1].toLowerCase(),id=input.campaignId;
        await access.authenticate(id,session.id,session.secret);
        const state=(await adapter.read(id))?.value,entry=state?.assets?.[input.destinationId];
        if(state?.phase!=='PUBLICATION_REVIEW'||entry?.fingerprint!==input.fingerprint||entry.asset.kind!=='EMAIL')throw Error('STALE_ASSET_REVISION');
        const text=field==='body'?proposalCore(entry.asset.body):entry.asset.subject;
        if(text.split(match[2]).length!==2||match[2]===match[3])throw Error('REVISION_SPAN_NOT_UNIQUE');
        const summary='Applied the specified '+field+' edit.';
        await workspace.apply(id,{destinationId:input.destinationId,fingerprint:entry.fingerprint,action:'EDIT',changes:{[field]:text.replace(match[2],()=>match[3])},record:{summary,kind:input.kind,findings:input.findings,request_id:input.requestId,sources:[],unknowns:[],unavailable:[],unexamined_links:[]}});
        return {summary};
      }
    }
    return standardAction(path,input,session);
  };
  const review=createReviewServer({workflow:access,ownerAction,xAuth:integration.xAuth,
    publishing:{email:{enabled:!releaseModule.distributionPaused(env)},x:{enabled:!releaseModule.distributionPaused(env)&&env.EMRADAR_V3_X_PUBLISH_ENABLED==='true'}}});
  try{
    await adapter.initialize();await integration.initialize();
    if(!provided){
      await retainEditorialLearning(adapter).catch(error=>console.warn('LEARNING_REFRESH',code(error)));
      void recover21({pool,workspace,access,integration,origin,ask:askFor('v3-67d987db8c18cf524b519337f851df34')})
        .catch(error=>console.error('DEC21_RECOVERY',code(error)));
      void recover22({workspace,access,integration,origin}).catch(error=>console.error('DEC22_RECOVERY',code(error)));
      void runReliabilityProbe({adapter,workspace,openai,formatEmail}).catch(error=>console.error('EDITORIAL_RELIABILITY_PROBE',code(error)));
    }
    if(!provided)await retainObservedProductionFailures(adapter).catch(error=>console.warn('MARKETING_LEARNING_FAILURE_HISTORY_PENDING',code(error)));
    if(!provided){
      const sampleReader=editorialSourceReader(readSource);
      void runFeatureSamples({adapter,workspace,openai,readEvidence:sampleReader,
        brief:(publication)=>socialBrief({client:pool,publication,date:publication.scan.snapshot_date,editorialRecords:publication.document.records,readEditorialEvidence:sampleReader}),
        loadLessonOptions}).catch(error=>console.warn('X_FEATURE_SAMPLE',code(error)));
      void runLiveXProof({adapter,workspace,openai})
        .then(result=>console.info('MARKETING_LIVE_X_PROOF',JSON.stringify(result)))
        .catch(error=>console.warn('MARKETING_LIVE_X_PROOF_FAILED',code(error)));
    }
    try{console.info('MARKETING_DEC17_X_REVIEW',await holdDec17X(workspace));}
    catch(error){console.warn('MARKETING_DEC17_X_HOLD_PENDING',code(error));}
    try{console.info('MARKETING_DEC17_X_CORRECTION',await correctDec17X(workspace));}
    catch(error){console.warn('MARKETING_DEC17_X_CORRECTION_PENDING',code(error));}
    try{console.info('MARKETING_DEC17_X_IMAGE_ONLY',await makeDec17XImageOnly(workspace));}
    catch(error){console.warn('MARKETING_DEC17_X_IMAGE_ONLY_PENDING',code(error));}
    try{console.info('MARKETING_DEC18_19_X_AUDIT',JSON.stringify(await reviewDec18Dec19X(workspace)));}
    catch(error){console.warn('MARKETING_DEC18_19_X_AUDIT_PENDING',code(error));}
    if(!provided)void returnReviewedX(workspace,access).catch(error=>console.warn('X_OWNER_REVIEW_RETURN',code(error)));
    setReviewHandler((req,res,next)=>{
      const path=req.url.split('?')[0];
      if(path==='/review/access'||path.startsWith('/api/review/'))return review.emit('request',req,res);
      return next();
    });
    app.post('/emradar/v3/owner-notification',(req,res)=>{req.params.operation='owner-notification';return integration.route(req,res)});
    const scheduledDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    async function runCampaign(date=scheduledDate(), recovery){
      if(recovery&&recovery.campaignId!==retainedCampaign)throw Error('INVALID_EDITORIAL_RECOVERY');
      const publication=recovery?{id:recovery.campaignId}:await fetchPublication(date,fetcher);
      const client=await pool.connect();
      try{
        const lock=await client.query('SELECT pg_try_advisory_lock(hashtext($1)) AS ok',[publication.id]);
        if(!lock.rows[0].ok)return {status:'IN_PROGRESS'};
        const prior=(await adapter.read(publication.id))?.value;
        if(prior && prior.marketing_generation!=='clean-20261126')return {campaignId:publication.id,status:'EXISTING_CAMPAIGN',phase:prior.phase};
        if(recovery&&prior?.phase!=='PUBLICATION_REVIEW')throw Error('REVIEW_NOT_OPEN');
        const ask=askFor(publication.id);
        if(!recovery&&prior?.id===recoveryCampaign)await reconcileNov30Review(workspace,prior,formatEmail);
        const library=(await adapter.read(libraryKey))?.value;
        const readEditorialEvidence=editorialSourceReader(provided?async()=>{throw Error('FIXTURE_SOURCE_UNAVAILABLE');}:readSource);
        const editorialRecords=publication.document?.records??prior?.preparation_input?.document?.records??[];
        const social=socialBrief({client,publication,date,recovery,editorialRecords,readEditorialEvidence});
        const editorialAsk=async(kind,instructions,data)=>{
          // Read the existing retained lessons at each relevant step, so today's corrections can improve the next proposal.
          let applicable=library?.lessons??[];
          if(['pitch','outlet-assessment','outlet-research','proposal-verification'].includes(kind)&&data.kind!=='X'){
            try{applicable=(await adapter.read(libraryKey))?.value?.lessons??applicable;}catch{}
          }
          if(['pitch','outlet-assessment','outlet-research'].includes(kind)){
            const rec=editorialRecords.find(r=>r.id===(data.record?.id??data.discovery?.id));
            if(rec)data={...data,source_evidence:await readEditorialEvidence(rec)};
          }
          if(kind==='pitch'){
            const current=(await adapter.read(publication.id))?.value;
            const dest=current?.destinations?.find(d=>d.record_id===data.record?.id&&d.name===data.outlet?.name);
            if(dest){const profile=editorialPublisherProfile(dest.id,dest);data={...data,outlet:{name:profile.name,readership:profile.readership,language:profile.language,coverage_url:profile.coverage_url,coverage_evidence:profile.coverage_evidence}};}
          }
          if(kind==='x-editorial')({instructions,data}=await social(kind,instructions,data,applicable));
          ({instructions,data}=enrichEditorialInput(kind,instructions,data,applicable));
          if(kind==='outlet-assessment' && data.directory?.length && !provided){
            let directory;
            try { directory=await withPublisherHistory(pool,data.directory); }
            catch { directory=data.directory; }
            return ask(kind,instructions+' Previous reply counts provide relationship context only. Assess current readership and evidence independently.',{...data,directory});
          }

          return ask(kind,instructions,data);
        };
        let state=prior;
        if(!recovery&&publication.id!==retainedCampaign){
          const matchOutlet=await createOutletMatcher({pool,ask:editorialAsk});
          const findOutlet=(formation,options)=>matchOutlet(formation,{
            ...options,researchOnly:publication.id===recoveryCampaign&&researchRecords.has(formation.record_id)
          });
          state=await prepare({publication,adapter,workspace,ask:editorialAsk,findOutlet,
            email:formatEmail,graphic:renderXGraphic,readEvidence:readEditorialEvidence,lessonOptions:{catalog:library?.lessons??[]}});
        }
        const ids=Object.keys(state.assets);
        const publisherIds=ids.filter(id=>state.assets[id].asset.kind==='EMAIL');
        if(state.id==="v3-3fd5915476be5c72a67b8ed1dc8a2e08"){
          // Reassess the three pre-doctrine holds against their retained primary sources.
          const corrections=[
  {
    "id": "web-0e6c0ed7885eef824b25",
    "fp": "3faa9ab70d5741dcff0b97485d62594386453857f124c63064801468d2b53f97",
    "review": "proposal-abaf67f9d766a023fd5454c55bd9e7d5917dd39f5d856bfdc616465edfb3800f",
    "story": "brazil-rural-connectivity-reverse-auction-2026",
    "claims": [
      {
        "id": "brazil-rural-connectivity-reverse-auction-2026:0",
        "quote": "Six companies, 151 locations, 16 states and R$23.4 million provisional bids; final result due 14 December.",
        "claim": "Six companies, 151 locations, 16 states and R$23.4 million provisional bids; final result due 14 December.",
        "url": "https://www.gov.br/mcom/pt-br/noticias/2026/dezembro/5o-leilao-do-gired-seleciona-seis-empresas-para-levar-internet-e-sinal-de-celular-a-151-localidades-rurais"
      },
      {
        "id": "brazil-rural-connectivity-reverse-auction-2026:0",
        "quote": "Brazil provisionally selected six providers using lowest-subsidy bids to extend mobile and internet coverage to rural and historically underserved communities.",
        "claim": "Brazil provisionally selected six providers using lowest-subsidy bids to extend mobile and internet coverage to rural and historically underserved communities.",
        "url": "https://www.gov.br/mcom/pt-br/noticias/2026/dezembro/5o-leilao-do-gired-seleciona-seis-empresas-para-levar-internet-e-sinal-de-celular-a-151-localidades-rurais"
      }
    ],
    "body": "Dear Southeast Asia Connect Editorial Team,\n\nBrazil’s Ministry of Communications reported provisional lowest-subsidy bids totalling R$23.4 million in the fifth Gired auction. Six providers were provisionally selected to extend connectivity to 151 rural localities across 16 states. The final result was due on 14 December.\n\nFor Southeast Asia Connect, I’d like to investigate what a low subsidy bid can tell policymakers about the cost of rural coverage. What does it leave open about backhaul, operating costs and the quality of service a community actually receives? The article would trace one auction from provisional selection to the obligations and coverage figures that regional infrastructure investors could look for when comparing similar programmes.\n\nPlease let me know if you’d be interested in a draft for review.\n\nBest regards,\n\nSean Walker\nEMRADAR | Research & Editorial\nTracking how world changes create market opportunities and real-world consequences.\nsean@emradar.net\nemradar.net\n\nThis email is from EMRADAR Research & Editorial. It contains independent analysis based on publicly available information. It is not financial advice. Please consider your own evaluation and due diligence."
  },
  {
    "id": "web-107b8dd203b4bc2aa8df",
    "fp": "fad57ecec46d43628b90ee3c8c8b3fa823047bec72259e879d07d3a3027a1bb8",
    "review": "proposal-b6dfde3e0a998fa5bdf788886982d59e9b6f34a295e265519ef77adc0244e7eb",
    "story": "brazil-br163-concession-transition-2026",
    "claims": [
      {
        "id": "brazil-br163-concession-transition-2026:0",
        "quote": "Confirms winner, absence of appeals and remaining board steps.",
        "claim": "Confirms winner, absence of appeals and remaining board steps.",
        "url": "https://anttlegis.antt.gov.br/action/ActionDatalegis.php?acao=abrirTextoAto&cod_menu=9230&cod_modulo=623&numeroAto=00000013&orgao=SUCON%2FANTT%2FMT&seqAto=002&tipo=COM&valorAno=2026"
      },
      {
        "id": "brazil-br163-concession-transition-2026:0",
        "quote": "The competition commission confirmed Conasa as winner and will send the result to ANTT's board for homologation, award and prior consent.",
        "claim": "The competition commission confirmed Conasa as winner and will send the result to ANTT's board for homologation, award and prior consent.",
        "url": "https://anttlegis.antt.gov.br/action/ActionDatalegis.php?acao=abrirTextoAto&cod_menu=9230&cod_modulo=623&numeroAto=00000013&orgao=SUCON%2FANTT%2FMT&seqAto=002&tipo=COM&valorAno=2026"
      }
    ],
    "body": "Prezado time do BM Advogados,\n\nA comissão do processo competitivo da BR-163 confirmou a Conasa Infraestrutura como vencedora. Segundo o Comunicado Relevante nº 13 da ANTT, não houve recursos. O resultado ainda seria encaminhado à diretoria da agência para homologação, adjudicação e anuência prévia.\n\nPara os leitores do BM Advogados, proponho examinar o que a escolha da vencedora resolve juridicamente e quais obrigações ainda dependem das próximas decisões. Como uma transferência competitiva pode preservar a continuidade do serviço? Quem assumiria o risco se o plano de investimentos ou o cronograma de transição mudasse? O artigo distinguiria os atos já praticados das condições que ainda precisariam ser verificadas.\n\nSe essa análise for de interesse, fico à disposição para encaminhar o artigo e contribuir para o debate jurídico informado no setor de concessões rodoviárias no Brasil.\n\nAtenciosamente,\n\nSean Walker\nEMRADAR | Research & Editorial\nTracking how world changes create market opportunities and real-world consequences.\nsean@emradar.net\nemradar.net\n\nThis email is from EMRADAR Research & Editorial. It contains independent analysis based on publicly available information. It is not financial advice. Please consider your own evaluation and due diligence."
  },
  {
    "id": "web-d240a02fbdd9b993a17c",
    "fp": "12a7647a0f0dc703b92a642b2ccb751a2423bb374103333e3c841dce995c3c63",
    "review": "proposal-b855dbbdf1dfab79b14aa7c6ea1f9e6f0c3476729dcd6b56d4a020358200efdf",
    "story": "africa-health-products-manufacturing-coordination-2026",
    "claims": [
      {
        "id": "africa-health-products-manufacturing-coordination-2026:0",
        "quote": "Confirms the 3–5 December summit and manufacturing focus.",
        "claim": "Confirms the 3–5 December summit and manufacturing focus.",
        "url": "https://www.au.int/en/newsevents/20261202/22nd-extraordinary-summit-african-manufacturing-health-products"
      },
      {
        "id": "africa-health-products-manufacturing-coordination-2026:0",
        "quote": "AU leaders convened in Nairobi to address continental manufacturing of health products.",
        "claim": "AU leaders convened in Nairobi to address continental manufacturing of health products.",
        "url": "https://www.au.int/en/newsevents/20261202/22nd-extraordinary-summit-african-manufacturing-health-products"
      },
      {
        "id": "africa-health-products-manufacturing-coordination-2026:1",
        "quote": "Identifies coordinated markets, finance, regulation and investment as the summit objective.",
        "claim": "Identifies coordinated markets, finance, regulation and investment as the summit objective.",
        "url": "https://eventsaccreditation.go.ke/event/55/overview"
      },
      {
        "id": "africa-health-products-manufacturing-coordination-2026:1",
        "quote": "The host overview says the summit aimed to translate political commitments into aligned investment and implementation involving procurement, regulators, manufacturers and financiers.",
        "claim": "The host overview says the summit aimed to translate political commitments into aligned investment and implementation involving procurement, regulators, manufacturers and financiers.",
        "url": "https://eventsaccreditation.go.ke/event/55/overview"
      }
    ],
    "body": "Dear Editor,\n\nI’m Sean Walker from EMRADAR. I’d like to offer The East African a sourced article on a practical question for the region’s health manufacturers. What would a pooled procurement commitment need to contain before a manufacturer or lender could rely on it to finance a production line?\n\nThe African Union’s Nairobi summit on 3–5 December focused on manufacturing health products. The host’s overview set out an ambition to coordinate procurement, regulation, manufacturers and financing. Those sources establish the purpose of the meeting. They leave open which decisions were adopted and whether any buyer committed to volumes, prices or funding.\n\nThe article would investigate what an East African manufacturer could establish from subsequent procurement notices, purchase agreements and financing decisions. That would give readers a way to judge when continental coordination translates into demand a factory can plan around.\n\nPlease let me know if The East African would be interested in this article tailored to your readership.\n\nBest regards,\n\nSean Walker\nEMRADAR | Research & Editorial\nTracking how world changes create market opportunities and real-world consequences.\nsean@emradar.net\nemradar.net\n\nThis email is from EMRADAR Research & Editorial. It contains independent analysis based on publicly available information. It is not financial advice. Please consider your own evaluation and due diligence."
  }
];
          for(const change of corrections){
            const {id,fp,body,claims,review,story}=change;
            const old=state.editorial_review?.[id];
            if(old?.status!=='HOLD'||old.batchId!==review||old.after!==fp||state.assets[id]?.fingerprint!==fp||state.decisions?.[id]||state.deliveries?.[id])continue;
            const evidence=state.preparation_input.document.records.find(r=>r.id===story)?.evidence??[];
            if(!claims.every(c=>evidence.some(e=>e.url===c.url&&[e.claim,e.english_summary].includes(c.quote))))continue;
            const item={id,fingerprint:fp,action:'REVISE',changes:{body},claims,sources:[...new Set(claims.map(c=>c.url))],reason:'Corrected the factual premises against retained sources and preserved the open investigative question.'};
            try{state=await workspace.transferEditorial(state.id,{batchId:'doctrine-'+fp,items:[item]},{},{verified:true});}
            catch{console.warn('MARKETING_DOCTRINE_CORRECTION_CONFLICT',id);}
          }
          const rows=Object.values(state.editorial_review??{});
          const summary={...state.campaign_editorial,verified:rows.filter(r=>r.status==='READY').length,held:rows.filter(r=>r.status==='HOLD').length,revised:rows.filter(r=>r.action==='REVISE').length};
          if(fingerprint(summary)!==fingerprint(state.campaign_editorial??{}))state=await workspace.mutate(state.id,s=>{s.campaign_editorial=summary;});
        }
        const invite=()=>access.issue(state.id);
        if(state.id===retainedCampaign)state=await recoverCitations(state,workspace,invite);
        if(state.phase==='PUBLICATION_REVIEW'&&ids.length)state=await reviewProposals({state,workspace,ask:editorialAsk,invite,readEvidence:readEditorialEvidence,learn:events=>retainEditorialLearning(adapter,events),
          correspondence:proposals=>campaignCorrespondence(pool,state,proposals),includeX:false});
        const result={campaignId:state.id,phase:state.phase,items:ids.length,publisherProposals:publisherIds.length,audit:state.campaign_editorial,
          preparationPending:state.preparation_pending===true};
        if(!ids.length)return result;
        if(state.assets?.x&&!state.decisions?.x&&!state.deliveries?.x){
          try{const x=await revisePackage(state.id,state.assets.x.fingerprint);console.info('MARKETING_X_EDITORIAL_CORRECTION',JSON.stringify({campaignId:state.id,...x}));state=(await adapter.read(state.id)).value;}
          catch(error){console.warn('MARKETING_X_EDITORIAL_CORRECTION_PENDING',code(error));}
        }
        const invitation=await invite();
        const response={...result,notification:invitation.status};
        if(state.id===retainedCampaign||state.id===recoveryCampaign){
          const key='review:'+state.id;
          const reviewState=(await adapter.read(key))?.value;
          if(reviewState?.notification_receipt?.provider_id){
            let proof=reviewState.mailbox_confirmation;
            if(proof?.status!=='PASS'){
              try{
                const input={provider_id:reviewState.notification_receipt.provider_id,
                  campaignId:state.id,reviewOrigin:origin,token_hash:reviewState.token_hash};
                proof=await integration.inspectOwnerInvitation(input);
                if(proof.status!=='PASS')proof=await integration.inspectOwnerMailbox(input);
              }catch(error){proof={status:'FAIL',reason:code(error)};}
              if(proof.status==='PASS')await access.update(key,current=>current?.notification_id===reviewState.notification_id
                ?{...current,mailbox_confirmation:proof}:current);
            }
            response.ownerMailbox=proof.status;
            if(proof.status!=='PASS')response.mailboxReason=proof.reason;
          }
        }
        return response;
      }finally{try{await client.query('SELECT pg_advisory_unlock(hashtext($1))',[publication.id]);}finally{client.release();}}
    }
    const isInternal=req=>{
      const a=Buffer.from(req.headers.authorization||''),b=Buffer.from('Bearer '+token);
      return a.length===b.length&&timingSafeEqual(a,b);
    };
    const isSandbox=createSandboxVerifier({publicKey:env.EMRADAR_V3_SANDBOX_PUBLIC_KEY,adapter});
    const sandboxBody=async req=>{const raw=JSON.stringify(req.body??{});if(Buffer.byteLength(raw)>2_000_000)throw Error('SANDBOX_REQUEST_TOO_LARGE');return {raw,input:req.body??{}};};
    const sandboxKey=key=>typeof key==='string'&&key.startsWith('testing-room:')&&key.length<=240;
    const internal=async(req,res)=>{
      if(!isInternal(req))return res.status(403).json({reason:'V3_API_AUTH_REQUIRED'});
      try{return res.json(await runCampaign(req.body?.snapshotDate))}
      catch(e){return res.status(409).json({reason:code(e)})}
    };
    app.post('/emradar/v3/release-email',async(req,res)=>{
      try{return res.json(await release(req.body));}catch(e){return res.status(409).json({reason:code(e)});}
    });
    app.post('/emradar/v3/prepare',internal);
    app.post('/emradar/v3/discover',internal);
    app.post('/emradar/v3/editorial-transfer',async(req,res)=>{
      if(!isInternal(req)&&!await isSandbox(req,JSON.stringify(req.body??{})))return res.status(403).json({reason:'V3_API_AUTH_REQUIRED'});
      try{if(req.body?.feature)return res.json(await transferXFeature(workspace,req.body));
        return res.json(await transferEditorial(req.body?.campaignId,req.body));}
      catch(error){return res.status(409).json({reason:code(error)});}
    });
    app.post('/emradar/v3/sandbox-state/read',async(req,res)=>{
      try{const {raw,input}=await sandboxBody(req);if(!await isSandbox(req,raw))return res.status(403).json({reason:'SANDBOX_AUTH_REQUIRED'});
        if(input.key===libraryKey){
          const row=await adapter.read(libraryKey);
          const lessons=(row?.value?.lessons??[]).map(({id,kind,channel,stages,subjects,guidance,publisher,case_id,observed_at})=>
            ({id,kind,channel,stages,subjects,guidance,publisher,case_id,observed_at}));
          return res.json({row:row?{version:row.version,value:{lessons}}:null});
        }
        if(!sandboxKey(input.key))return res.status(400).json({reason:'INVALID_SANDBOX_KEY'});return res.json({row:await adapter.read(input.key)});
      }catch(error){return res.status(400).json({reason:code(error)});}
    });
    app.post('/emradar/v3/sandbox-state/cas',async(req,res)=>{
      try{const {raw,input}=await sandboxBody(req);if(!await isSandbox(req,raw))return res.status(403).json({reason:'SANDBOX_AUTH_REQUIRED'});
        if(!sandboxKey(input.key)||!(input.version===null||Number.isInteger(input.version)))return res.status(400).json({reason:'INVALID_SANDBOX_WRITE'});
        return res.json({updated:await adapter.compareAndSwap(input.key,input.version,input.value)});
      }catch(error){return res.status(400).json({reason:code(error)});}
    });
    app.post('/emradar/v3/sandbox-campaign-snapshot',async(req,res)=>{
      try{const {raw,input}=await sandboxBody(req);if(!await isSandbox(req,raw))return res.status(403).json({reason:'SANDBOX_AUTH_REQUIRED'});
        if(!/^v3-[a-f0-9]{32}$/.test(input.campaignId??''))return res.status(400).json({reason:'INVALID_CAMPAIGN'});
        const row=await adapter.read(input.campaignId);if(!row)return res.status(404).json({reason:'CAMPAIGN_NOT_FOUND'});
        return res.json(productionCampaignSnapshot(row.value,{version:row.version}));
      }catch(error){return res.status(409).json({reason:code(error)});}
    });
    app.post('/emradar/v3/editorial-lessons',async(req,res)=>{
      try{const {raw,input}=await sandboxBody(req);if(!await isSandbox(req,raw))return res.status(403).json({reason:'SANDBOX_AUTH_REQUIRED'});
        return res.json(await retainLessons(input));
      }catch(error){return res.status(409).json({reason:code(error)});}
    });
    app.post('/emradar/v3/editorial-recovery',async(req,res)=>{
      if(!isInternal(req))return res.status(403).json({reason:'V3_API_AUTH_REQUIRED'});
      try{return res.json(await runCampaign(undefined,req.body));}
      catch(error){return res.status(409).json({reason:code(error)});}
    });
    // Daily production is independent of historical repair. A previous campaign can
    // only be resumed through the existing authenticated dated preparation route.
    const scheduledIntake=async()=>{
      const today=scheduledDate();
      let result=await runCampaign(today);
      // During a rolling deployment the retiring instance may still own the campaign lock.
      for(let attempt=0;!provided&&result.status==='IN_PROGRESS'&&attempt<3;attempt++){
        await new Promise(resolve=>setTimeout(resolve,20000));
        result=await runCampaign(today);
      }
      return result;
    };
    const mail=startCorrespondence(pool,provided?{}:env,{after:async()=>{
      if(!env.EMRADAR_ARTICLE_SERVICE_URL||!env.EMRADAR_ARTICLE_SERVICE_TOKEN)return;
      try{const result=await processArticleReplies(pool,env);console.info('V3_ARTICLE_HANDOFF_RESULT',JSON.stringify(result));}
      catch(error){console.warn('V3_ARTICLE_HANDOFF_PENDING',code(error));}
    }});
    if(!provided&&env.EMRADAR_ARTICLE_SERVICE_URL&&env.EMRADAR_ARTICLE_SERVICE_TOKEN)void articleServiceStatus(env).then(()=>{console.info('V3_ARTICLE_SERVICE_AUTHENTICATED');return mail.retrieve();}).catch(()=>console.warn('V3_ARTICLE_SERVICE_AUTH_FAILED'));
    let learningRun,replayActive=false;
    function reconcileLearning() {
      if(replayActive)return Promise.resolve();
      if(!learningRun)learningRun=(async()=>{
        const library=(await adapter.read(libraryKey))?.value;
        const cursor=library?.learning_reconcile_cursor??{time:'1970-01-01T00:00:00Z',id:''};
        const {rows}=await pool.query("SELECT campaign_id,updated_at::text AS cursor_time FROM public.v3_campaign_state WHERE campaign_id ~ '^v3-[a-f0-9]{32}$' AND (updated_at,campaign_id)>($1::timestamptz,$2::text) ORDER BY updated_at,campaign_id LIMIT 4",[cursor.time,cursor.id]);
        const changed=await reconcileLearningEvidence(pool,null);
        for(const row of rows){
          changed.push(...await reconcileLearningEvidence(pool,row.campaign_id));
          await reconcileEditorialLearning(pool,adapter,row.campaign_id);
          let saved=false;
          for(let attempt=0;attempt<8&&!saved;attempt++){
            const prior=await adapter.read(libraryKey);
            saved=await adapter.compareAndSwap(libraryKey,prior?.version??null,{...prior?.value,learning_reconcile_cursor:{time:row.cursor_time,id:row.campaign_id}});
          }
          if(!saved)throw Error('CONCURRENT_UPDATE');
        }
        if(changed.length)console.info('MARKETING_LEARNING_EVIDENCE_RECONCILED',JSON.stringify(changed));
      })().catch(error=>console.error('MARKETING_LEARNING_EVIDENCE_PENDING',code(error)))
        .finally(()=>{learningRun=null;});
      return learningRun;
    }
    const learningTimer=provided?null:setInterval(()=>void reconcileLearning(),300_000);
    learningTimer?.unref();
    if(!provided){
      // Resume only today's already-persisted review. Do not rerun scanner, publisher matching or old campaigns.
      void (async()=>{const {rows}=await pool.query("SELECT campaign_id FROM v3_campaign_state WHERE campaign_id ~ '^v3-[a-f0-9]{32}$' AND payload->>'phase'='PUBLICATION_REVIEW' AND payload->'scan'->>'snapshot_date'=$1 AND payload->'assets' ? 'x' AND NOT COALESCE(payload->'decisions' ? 'x',false) AND NOT COALESCE(payload->'deliveries' ? 'x',false) ORDER BY updated_at DESC LIMIT 1",[scheduledDate()]);
      for(const {campaign_id:id} of rows){const state=(await adapter.read(id))?.value;const outcome=await revisePackage(id,state.assets.x.fingerprint);console.info('MARKETING_X_EDITORIAL_RECOVERY',JSON.stringify({campaignId:id,...outcome}));}
      })().catch(error=>console.warn('MARKETING_X_EDITORIAL_RECOVERY_PENDING',code(error)));
      void correctDec23X(workspace).then(result=>console.info('MARKETING_DEC23_X_CORRECTION',JSON.stringify(result))).catch(error=>console.error('MARKETING_DEC23_X_CORRECTION_FAILED',code(error)));
      void correctDec24X(workspace).then(result=>console.info('MARKETING_DEC24_X_CORRECTION',JSON.stringify(result))).catch(error=>console.error('MARKETING_DEC24_X_CORRECTION_FAILED',code(error)));
      void applySeventeenOwnerCorrections({adapter,workspace,formatEmail,access}).then(result=>console.info('MARKETING_DEC05_SEVENTEEN_CORRECTIONS',JSON.stringify(result))).catch(error=>console.error('MARKETING_DEC05_SEVENTEEN_CORRECTIONS_FAILED',code(error)));
      void runDec22Regression({adapter,workspace,pool,openai,scope:true}).then(result=>console.info('MARKETING_DEC22_REGRESSION',JSON.stringify(result))).catch(error=>console.error('MARKETING_DEC22_REGRESSION_FAILED',code(error)));
      void applyDec23Corrections({adapter,workspace})
        .then(result=>{console.info('MARKETING_DEC23_EDITORIAL_CORRECTIONS',JSON.stringify(result));return applyDec23Courtesy({adapter,workspace});})
        .then(result=>console.info('MARKETING_DEC23_COURTESY',JSON.stringify(result)))
        .catch(error=>console.error('MARKETING_DEC23_EDITORIAL_CORRECTIONS_PENDING',code(error)));
      void adapter.compareAndSwap('commercial-intelligence-library',null,{schema:'emradar.commercial-intelligence-library.v1',records:commercialIntelligence})
        .then(()=>applyDec16Corrections({adapter,workspace}))
        .then(result=>console.info('MARKETING_DEC16_EDITORIAL_CORRECTIONS',JSON.stringify(result)))
        .catch(error=>console.error('MARKETING_DEC16_EDITORIAL_CORRECTIONS_PENDING',code(error)));
      replayActive=true;
      // Owner-approved bounded historical replay. Its durable receipts prevent any repeated run on restart.
      void (async()=>{const results=[];for(const plan of [replayPlans[1],replayPlans[0]]){try{results.push({status:'fulfilled',value:await replayCampaign({workspace,pool,plan,
        askFor:(campaignId,reviewReplayLimit)=>campaignAsk({adapter,workspace,openai,campaignId,reviewReplayLimit}),
        correspondence:(state,proposals)=>campaignCorrespondence(pool,state,proposals),
        onComplete:async(campaignId,outcome)=>{
          const revisionId=outcome.replay_tag??replayTag;
          let notification='NOTIFIED';try{await access.issue(campaignId,{revisionId});}catch(e){notification=code(e);}
          await workspace.mutate(campaignId,s=>{s.owner_review_replays[revisionId].notification=notification;});
          console.info('MARKETING_OWNER_REVIEW_REPLAY',JSON.stringify({campaignId,counts:outcome.counts,ready:outcome.ready_count,notification}));
        }})});}catch(reason){results.push({status:'rejected',reason});}}return results;})().then(results=>console.info('MARKETING_OWNER_REVIEW_REPLAY_COMPLETE',JSON.stringify(results.map(r=>r.status==='fulfilled'?r.value:{status:'FAILED',reason:code(r.reason)})))).finally(()=>{replayActive=false;void reconcileLearning();});
      void loadLessonOptions().then(lessonOptions=>verifyRevisionLearning({workspace,lessonOptions}))
        .catch(error=>console.error('MARKETING_REVISION_LEARNING_PROOF_PENDING',code(error)));
      void loadLessonOptions().then(lessonOptions=>verifyXPreparationLearning({workspace,lessonOptions,graphic:renderXGraphic}))
        .catch(error=>console.error('MARKETING_X_LEARNING_PROOF_PENDING',code(error)));
    }
    app.post('/emradar/v3/article-handoff',async(req,res)=>{
      if(!isInternal(req))return res.status(403).json({reason:'V3_API_AUTH_REQUIRED'});
      try{const {campaignId,proposalId,reply}=req.body??{};const state=(await adapter.read(campaignId))?.value;
        const handoff=makeArticleHandoff(state,proposalId,{text:reply,received_at:new Date().toISOString()},{ownerSupplied:true});
        return res.json(await forwardArticleHandoff(env,handoff));
      }catch(error){return res.status(409).json({reason:code(error)});}
    });
    app.post('/emradar/v3/correspondence/retrieve',async(req,res)=>{
      if(!isInternal(req))return res.status(403).json({reason:'V3_API_AUTH_REQUIRED'});
      const result=await mail.retrieve();
      return res.status({COMPLETE:200,BUSY:409,DISABLED:503,INCOMPLETE:503}[result.status]).json(result);
    });
    return {runCampaign:scheduledIntake,close:async()=>{clearInterval(learningTimer);await mail.close();await learningRun;await pool.end();}};
  }catch(e){if(!provided)await pool.end();throw e;}
}

