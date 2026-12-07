import pg from 'pg';
import {campaignCorrespondence,startCorrespondence,withPublisherHistory} from './correspondence.mjs';
import {createHash,timingSafeEqual} from 'node:crypto';
import {PostgresAdapter} from '../../vendor/emradar-v3-authoritative/clean/postgres.js';
import {OwnerAccess} from '../../vendor/emradar-v3-authoritative/clean/access.js';
import {Workspace,fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {createOwnerActions} from '../../vendor/emradar-v3-authoritative/clean/owner.js';
import {createReviewServer} from '../../vendor/emradar-v3-authoritative/clean/http.js';
import {prepare} from '../../vendor/emradar-v3-authoritative/clean/prepare.js';
import {fetchPublication} from '../../vendor/emradar-v3-authoritative/clean/intake.js';
import wiring from '../emradar-v3-wiring.cjs';
import releaseModule from '../emradar-v3-release.cjs';
import recipient from '../emradar-v3-recipient.cjs';
import xModule from '../emradar-v3-x.cjs';
import brand from '../email-brand.cjs';
import {campaignAsk,createOutletMatcher,correctCopy} from './provider.mjs';
import {renderGraphic} from './graphic.mjs';
import {renderXGraphic} from './x-graphic.mjs';
import {repairDec06X} from './dec06-x-repair.mjs';
import {readSource} from './source.mjs';
import {editorialReviewInput,runDailyEditorialReview} from '../../vendor/emradar-v3-authoritative/testing-room/daily-editorial-review.mjs';
import {geminiClient} from '../../vendor/emradar-v3-authoritative/testing-room/gemini.mjs';
import {december07,december07Audits} from '../../vendor/emradar-v3-authoritative/testing-room/recover-december-07.mjs';
import {closeDecember07Review,december07FollowupBatch} from '../../vendor/emradar-v3-authoritative/testing-room/close-december-07-review.mjs';
import {editorialLessons} from '../../vendor/emradar-v3-authoritative/clean/editorial-lessons.js';
import {createSandboxVerifier} from './sandbox-auth.mjs';
import {reconcileLearningEvidence} from './learning-reconciliation.mjs';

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
  const body=brand.reviewBody(asset.body);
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
  const workspace=new Workspace({adapter,formatEmail,checkRecipient:recipient.assertRecipientAllowed,checkGraphic:xModule.graphic,updateGraphic:async(_body,_state,asset)=>{
    if(asset.visual_brief)return renderXGraphic(asset.visual_brief);
    const {visual_base64,visual_sha256,visual_mime}=asset;
    return {visual_base64,visual_sha256,visual_mime};
  }});
  const notify=async({campaignId,link,recipient:to})=>integration.handle({operation:'owner-notification',payload:{
    version:'EMRADAR_V3',kind:'OWNER_REVIEW',campaign_id:campaignId,to,private_review_url:link}});
  const access=new OwnerAccess({adapter,baseUrl:origin,notify});
  const release=releaseModule.createV3Release({pool,env,integration,service:{workflow:access,store:workspace}});
  const askFor=campaignId=>campaignAsk({adapter,workspace,openai,campaignId});
  // Use the existing production Constitution Bot connection. Campaign review does not enable grounded/paid search.
  const google=geminiClient({key:env.GEMINI_API_KEY,freeTierVerified:env.EMRADAR_V3_GOOGLE_PAID_SEARCH==='false'});
  const libraryKey='editorial-intelligence-library';
  const runtimeStartedAt=new Date().toISOString();
  async function retainLessons(input){
    if(!input||typeof input.campaign_id!=='string'||typeof input.snapshot_sha256!=='string'||!Array.isArray(input.lessons)||input.lessons.length>25)
      throw Error('INVALID_EDITORIAL_LESSONS');
    const accepted=input.lessons.flatMap(lesson=>{
      if(typeof lesson?.id!=='string'||!/^[a-z0-9][a-z0-9_-]{2,79}$/i.test(lesson.id)||
        !['publisher_feedback','inferred_lesson'].includes(lesson.kind)||!Array.isArray(lesson.stages)||
        !lesson.stages.length||lesson.stages.some(stage=>!['intelligence','writing','visual'].includes(stage))||
        typeof lesson.guidance!=='string'||!lesson.guidance.trim()||lesson.guidance.length>1200||
        !Array.isArray(lesson.subjects)||!lesson.subjects.length||lesson.subjects.length>8||
        lesson.subjects.some(subject=>typeof subject!=='string'||!subject.trim()||subject.length>120)||
        !lesson.supporting_assets?.length)return [];
      return [{...lesson,case_id:input.campaign_id,observed_at:input.retained_at?.slice(0,10),
        source:'testing-room:'+input.snapshot_sha256}];
    });
    for(let attempt=0;attempt<8;attempt++){
      const row=await adapter.read(libraryKey);const value=row?.value??{schema:'emradar.editorial-intelligence-library.v1',lessons:[],receipts:[]};
      const duplicate=value.receipts?.find(receipt=>receipt.snapshot_sha256===input.snapshot_sha256);
      if(duplicate)return {retained:duplicate.count,total:value.lessons.length};
      const byId=new Map(value.lessons.map(lesson=>[lesson.id,lesson]));for(const lesson of accepted)if(!byId.has(lesson.id))byId.set(lesson.id,lesson);
      const next={...value,lessons:[...byId.values()],receipts:[...(value.receipts??[]),{campaign_id:input.campaign_id,
        snapshot_sha256:input.snapshot_sha256,retained_at:input.retained_at,count:accepted.length}]};
      if(await adapter.compareAndSwap(libraryKey,row?.version??null,next))return {retained:accepted.length,total:next.lessons.length};
    }
    throw Error('CONCURRENT_UPDATE');
  }
  async function retainLessonApplications(state, passId){
    const row=await adapter.read(libraryKey),library=row?.value;
    if(!library?.lessons?.length||library.applications?.some(receipt=>receipt.campaign_id===state.id&&receipt.pass_id===passId))return;
    const records=state.preparation_input?.document?.records??[];
    const selected=records.flatMap(record=>['intelligence','writing'].flatMap(stage=>
      editorialLessons(stage,{record,catalog:library.lessons,excludeCases:[]}).map(lesson=>({lesson_id:lesson.id,stage,record_id:record.id}))));
    const applications=[...new Map(selected.map(item=>[item.lesson_id+':'+item.stage+':'+item.record_id,item])).values()];
    if(!applications.length)return;
    const next={...library,applications:[...(library.applications??[]),{campaign_id:state.id,pass_id:passId,
      runtime_started_at:runtimeStartedAt,applied_at:new Date().toISOString(),campaign_version:(await adapter.read(state.id))?.version,
      applications}]};
    if(!await adapter.compareAndSwap(libraryKey,row.version,next))throw Error('CONCURRENT_UPDATE');
  }
  async function reviewPreparedCampaign(state, audits, retained=false){
    const input=editorialReviewInput(state);
    const retain=async(digest,lessons)=>{
      if(!lessons?.length)return;
      try{await retainLessons({campaign_id:state.id,snapshot_sha256:digest,lessons,retained_at:new Date().toISOString()});}
      catch(error){console.error('MARKETING_LESSON_RETENTION_FAILED',code(error));}
    };
    const followup=retained?closeDecember07Review(state):null;
    if(followup){
      const ready=new Set(Object.keys(state.assets).filter(id=>state.editorial_review?.[id]?.status==='READY'));
      for(const item of followup.items){
        if(item.action==='HOLD')ready.delete(item.id);
        else ready.add(item.id);
      }
      const summary={...state.campaign_editorial,batchId:december07FollowupBatch,verified:ready.size,
        held:Object.keys(state.assets).length-ready.size,revised:followup.items.filter(item=>item.action==='REVISE').length};
      state=await workspace.transferEditorial(state.id,{batchId:december07FollowupBatch,items:followup.items},{},{verified:true,summary});
      await retain(fingerprint([state.id,december07FollowupBatch]),followup.lessons);
      return state;
    }
    if(!input.proposals.length){
      const digest=state.campaign_editorial?.input_sha256;
      if(digest){
        const saved=(await adapter.read('testing-room:daily-review:'+state.id+':'+digest))?.value;
        await retain(digest,saved?.result?.lessons);
      }
      await retainLessonApplications(state,'post-restart-editorial-readiness-v1');
      return state;
    }
    const digest=fingerprint(input);
    if(retained&&!audits)audits=december07Audits(input);
    const batchId='daily-review-'+digest.slice(0,24);
    const key='testing-room:daily-review:'+state.id+':'+digest;
    let row=await adapter.read(key);
    const save=async value=>{
      if(!await adapter.compareAndSwap(key,row?.version??null,value))throw Error('CAMPAIGN_REVIEW_CONCURRENT');
      row=await adapter.read(key);
    };
    const result=row?.value?.result??await runDailyEditorialReview({input,prior:row?.value,save,inspect:askFor(state.id),
      assess:google.assess,readSource,audits,loadCorrespondence:async()=>{
        try{return await campaignCorrespondence(pool,state,input.proposals);}
        catch(error){console.error('MARKETING_CAMPAIGN_CORRESPONDENCE_UNAVAILABLE',code(error));return [{status:'UNAVAILABLE'}];}
      }});
    if(!row?.value?.result){
      for(const item of result.items){
        if(item.action==='HOLD')continue;
        const current=state.assets[item.id].asset;
        const candidate={...current,...item.changes,...(item.changes?.body?{review_status:'READY'}:{})};
        try{workspace.check(state,item.id,candidate);}
        catch(error){
          item.action='HOLD';item.reason='Existing destination or asset checks need attention: '+code(error);
          delete item.changes;delete item.claims;
        }
      }
      const corrected=new Set(result.items.filter(item=>item.action==='REVISE').map(item=>item.id));
      for(const lesson of result.lessons)lesson.supporting_assets=lesson.supporting_assets.filter(asset=>corrected.has(asset.id));
      result.lessons=result.lessons.filter(lesson=>lesson.supporting_assets.length);
    }
    // The stored candidate and exact asset fingerprints make retries safe. A concurrent owner action wins.
    const summary={batchId,input_sha256:digest,google:result.google,google_reason:result.google_reason??null,
      revised:result.items.filter(item=>item.action==='REVISE').length,
      held:result.items.filter(item=>item.action==='HOLD').length,verified:result.items.filter(item=>item.action!=='HOLD').length};
    if(!row?.value?.result)await save({...row.value,status:'VERIFIED',result});
    state=await workspace.transferEditorial(state.id,{batchId,items:result.items},{},{verified:true,summary});
    await save({...row.value,status:'COMPLETE',...summary});
    await retain(digest,result.lessons);
    return state;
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
  const ownerAction=createOwnerActions({workspace,access,read:readSource,askFor,release,transferEditorial});
  const review=createReviewServer({workflow:access,ownerAction,xAuth:integration.xAuth,
    publishing:{email:{enabled:!releaseModule.distributionPaused(env)},x:{enabled:!releaseModule.distributionPaused(env)&&env.EMRADAR_V3_X_PUBLISH_ENABLED==='true'}}});
  try{
    await adapter.initialize();await integration.initialize();
    if(!provided)try{console.info('MARKETING_DEC06_X_REPAIR',await repairDec06X(workspace));}
    catch(error){console.error('MARKETING_DEC06_X_REPAIR_FAILED',code(error));}
    setReviewHandler((req,res,next)=>{
      const path=req.url.split('?')[0];
      if(path==='/review/access'||path.startsWith('/api/review/'))return review.emit('request',req,res);
      return next();
    });
    app.post('/emradar/v3/owner-notification',(req,res)=>{req.params.operation='owner-notification';return integration.route(req,res)});
    const scheduledDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    async function runCampaign(date=scheduledDate(), recovery){
      if(!recovery&&date===december07.date)recovery={campaignId:december07.campaignId,retained:true};
      if(recovery&&(!/^v3-[a-f0-9]{32}$/.test(recovery.campaignId)||!recovery.audits&&
        !(recovery.retained===true&&recovery.campaignId===december07.campaignId)))throw Error('INVALID_EDITORIAL_RECOVERY');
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
        const editorialAsk=async(kind,instructions,data)=>{
          if(kind==='outlet-assessment' && data.directory?.length && !provided){
            let directory;
            try { directory=await withPublisherHistory(pool,data.directory); }
            catch { directory=data.directory; }
            return ask(kind,instructions+' Previous reply counts provide relationship context only. Assess current readership and evidence independently.',{...data,directory});
          }
          return ask(kind,instructions,data);
        };
        let state=prior;
        if(!recovery){
          const matchOutlet=await createOutletMatcher({pool,ask:editorialAsk});
          const findOutlet=(formation,options)=>matchOutlet(formation,{
            ...options,researchOnly:publication.id===recoveryCampaign&&researchRecords.has(formation.record_id)
          });
          const library=(await adapter.read(libraryKey))?.value;
          state=await prepare({publication,adapter,workspace,ask,findOutlet,
            email:formatEmail,graphic:renderXGraphic,correct:s=>correctCopy(s,ask,formatEmail),lessonOptions:{catalog:library?.lessons??[]}});
        }
        const ids=Object.keys(state.assets);
        const publisherIds=ids.filter(id=>state.assets[id].asset.kind==='EMAIL');
        if(state.phase==='PUBLICATION_REVIEW'&&ids.length)state=await reviewPreparedCampaign(state,recovery?.audits,recovery?.retained);
        const result={campaignId:state.id,phase:state.phase,items:ids.length,publisherProposals:publisherIds.length,audit:state.campaign_editorial,
          preparationPending:state.preparation_pending===true};
        if(!ids.length)return result;
        // New publisher drafts warrant one corrected notification. Derive the revision from
        // preparation receipts so owner edits or retrying a completed run do not trigger mail.
        const reviewed=publisherIds.filter(id=>state.asset_editorial_checks?.[id]).sort();
        const options=state.campaign_editorial?.batchId?{revisionId:state.campaign_editorial.batchId}:
          reviewed.length?{revisionId:'publisher-review-'+fingerprint(reviewed)}:{};
        const invitation=await access.issue(state.id,options);
        const response={...result,notification:invitation.status};
        if((state.id===recoveryCampaign||state.id===december07.campaignId)&&options.revisionId){
          const key='review:'+state.id;
          const reviewState=(await adapter.read(key))?.value;
          if(reviewState?.revision_id===options.revisionId&&reviewState.notification_receipt?.provider_id){
            let proof=reviewState.mailbox_confirmation;
            if(proof?.status!=='PASS'){
              try{
                const input={provider_id:reviewState.notification_receipt.provider_id,
                  campaignId:state.id,reviewOrigin:origin,token_hash:reviewState.token_hash};
                proof=await integration.inspectOwnerInvitation(input);
                if(proof.status!=='PASS')proof=await integration.inspectOwnerMailbox(input);
              }catch(error){proof={status:'FAIL',reason:code(error)};}
              if(proof.status==='PASS')await access.update(key,current=>current?.revision_id===options.revisionId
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
      try{return res.json(await transferEditorial(req.body?.campaignId,req.body));}
      catch(error){return res.status(409).json({reason:code(error)});}
    });
    app.post('/emradar/v3/sandbox-state/read',async(req,res)=>{
      try{const {raw,input}=await sandboxBody(req);if(!await isSandbox(req,raw))return res.status(403).json({reason:'SANDBOX_AUTH_REQUIRED'});
        if(input.key===libraryKey){
          const row=await adapter.read(libraryKey);
          const lessons=(row?.value?.lessons??[]).map(({id,kind,stages,subjects,guidance,publisher,case_id,observed_at})=>
            ({id,kind,stages,subjects,guidance,publisher,case_id,observed_at}));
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
    app.post('/emradar/v3/sandbox-campaign-assess',async(req,res)=>{
      try{const {raw,input}=await sandboxBody(req);if(!await isSandbox(req,raw))return res.status(403).json({reason:'SANDBOX_AUTH_REQUIRED'});
        if(!/^v3-[a-f0-9]{32}$/.test(input.campaignId??''))return res.status(400).json({reason:'INVALID_CAMPAIGN'});
        const row=await adapter.read(input.campaignId);if(!row)return res.status(404).json({reason:'CAMPAIGN_NOT_FOUND'});
        const full=productionCampaignSnapshot(row.value,{version:row.version});const snapshot={campaign_id:full.campaign_id,observed_at:full.observed_at,
          assets:full.assets.map(item=>({id:item.id,fingerprint:item.fingerprint,owner_decision:item.owner_decision,delivered:item.delivered,asset:{kind:item.asset.kind,destination_id:item.asset.destination_id,subject:item.asset.subject,body:String(item.asset.body??'').slice(0,2500),formation_ids:item.asset.formation_ids,evidence_ids:item.asset.evidence_ids}})),
          records:full.records.map(record=>({id:record.id,status:record.status,theme:record.theme,evidence:(record.evidence??[]).map(({id,url,date,source,fact})=>({id,url,date,source,fact})),contradictions:record.contradictions,missing_evidence:record.missing_evidence}))};let receipt;
        const output=await google.assess('Independently audit this exact campaign against its supplied evidence. Identify material factual, temporal, status, qualification, originality and exclusivity problems. Findings are advisory and cannot approve, reject or distribute assets.',snapshot,value=>{receipt=value;});
        return res.json({output,receipt});
      }catch(error){return res.status(409).json({reason:code(error)});}
    });
    app.post('/emradar/v3/editorial-recovery',async(req,res)=>{
      if(!isInternal(req))return res.status(403).json({reason:'V3_API_AUTH_REQUIRED'});
      try{return res.json(await runCampaign(undefined,req.body));}
      catch(error){return res.status(409).json({reason:code(error)});}
    });
    const scheduledIntake=async()=>{
      const today=scheduledDate();
      if(!provided&&today!==december07.date){
        const recovered=(await adapter.read(december07.campaignId))?.value;
        if(recovered&&(!recovered.campaign_editorial||closeDecember07Review(recovered)))try{await runCampaign(december07.date);}
        catch(error){console.error('MARKETING_DEC07_EDITORIAL_RECOVERY',code(error));}
      }
      try{return await runCampaign(today);}
      finally{
        const {rows}=await pool.query(`SELECT payload->'scan'->>'snapshot_date' AS date
          FROM v3_campaign_state WHERE payload->>'marketing_generation'='clean-20261126'
          AND (payload->>'phase' IN ('SCAN_VERIFIED','PREPARATION_PENDING') OR payload->>'preparation_pending'='true'
            OR (campaign_id=$2 AND NOT (payload ? 'publisher_assessments')))
          AND payload->'scan'->>'snapshot_date'<$1 ORDER BY updated_at LIMIT 1`,[today,recoveryCampaign]);
        if(rows.length)try{await runCampaign(rows[0].date);}catch(error){console.error('MARKETING_RECOVERY',code(error));}
        // Fill a recently missed signed publication even when its first intake never
        // created a campaign. runCampaign verifies the release and derives its fixed ID.
        for(let offset=1;offset<=2;offset++){
          const date=new Date(Date.parse(today+'T00:00:00Z')-offset*86400000).toISOString().slice(0,10);
          const existing=await pool.query("SELECT 1 FROM v3_campaign_state WHERE payload->'scan'->>'snapshot_date'=$1 LIMIT 1",[date]);
          if(existing.rows.length)continue;
          try{await runCampaign(date);}catch(error){
            if(code(error)!=='SCAN_HTTP_404')console.error('MARKETING_MISSED_PUBLICATION',date,code(error));
          }
        }
      }
    };
    const mail=startCorrespondence(pool,provided?{}:env);
    let learningRun;
    function reconcileLearning() {
      if(!learningRun)learningRun=reconcileLearningEvidence(pool).then(changed=>{
        if(changed.length)console.info('MARKETING_LEARNING_EVIDENCE_RECONCILED',JSON.stringify(changed));
      }).catch(error=>console.error('MARKETING_LEARNING_EVIDENCE_PENDING',code(error)))
        .finally(()=>{learningRun=null;});
      return learningRun;
    }
    const learningTimer=provided?null:setInterval(()=>void reconcileLearning(),300_000);
    learningTimer?.unref();
    if(!provided)void reconcileLearning();
    app.post('/emradar/v3/correspondence/retrieve',async(req,res)=>{
      if(!isInternal(req))return res.status(403).json({reason:'V3_API_AUTH_REQUIRED'});
      const result=await mail.retrieve();
      return res.status({COMPLETE:200,BUSY:409,DISABLED:503,INCOMPLETE:503}[result.status]).json(result);
    });
    return {runCampaign:scheduledIntake,close:async()=>{clearInterval(learningTimer);await mail.close();await learningRun;await pool.end();}};
  }catch(e){if(!provided)await pool.end();throw e;}
}
