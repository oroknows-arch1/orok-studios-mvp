import pg from 'pg';
import {timingSafeEqual} from 'node:crypto';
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
import {readSource} from './source.mjs';

import {recoveryCampaign,researchRecords,reconcileNov30Review} from './nov30-recovery.mjs';
const code=e=>/^[A-Z0-9_]{3,75}$/.test(e?.message)?e.message:'MARKETING_OPERATION_FAILED';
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
  const workspace=new Workspace({adapter,formatEmail,checkRecipient:recipient.assertRecipientAllowed,checkGraphic:xModule.graphic,updateGraphic:async(body,state)=>{
    return renderGraphic([{location:state.scan.snapshot_date,actors:[],facts:[{statement:body}]}],state.scan);
  }});
  const notify=async({campaignId,link,recipient:to})=>integration.handle({operation:'owner-notification',payload:{
    version:'EMRADAR_V3',kind:'OWNER_REVIEW',campaign_id:campaignId,to,private_review_url:link}});
  const access=new OwnerAccess({adapter,baseUrl:origin,notify});
  const release=releaseModule.createV3Release({pool,env,integration,service:{workflow:access,store:workspace}});
  const askFor=campaignId=>campaignAsk({adapter,workspace,openai,campaignId});
  const ownerAction=createOwnerActions({workspace,access,read:readSource,askFor,release});
  const review=createReviewServer({workflow:access,ownerAction,xAuth:integration.xAuth,
    publishing:{email:{enabled:!releaseModule.distributionPaused(env)},x:{enabled:!releaseModule.distributionPaused(env)&&env.EMRADAR_V3_X_PUBLISH_ENABLED==='true'}}});
  try{
    await adapter.initialize();await integration.initialize();
    setReviewHandler((req,res,next)=>{
      const path=req.url.split('?')[0];
      if(path==='/review/access'||path.startsWith('/api/review/'))return review.emit('request',req,res);
      return next();
    });
    app.post('/emradar/v3/owner-notification',(req,res)=>{req.params.operation='owner-notification';return integration.route(req,res)});
    const scheduledDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    async function runCampaign(date=scheduledDate()){
      const publication=await fetchPublication(date,fetcher);
      const client=await pool.connect();
      try{
        const lock=await client.query('SELECT pg_try_advisory_lock(hashtext($1)) AS ok',[publication.id]);
        if(!lock.rows[0].ok)return {status:'IN_PROGRESS'};
        const prior=(await adapter.read(publication.id))?.value;
        if(prior && prior.marketing_generation!=='clean-20261126')return {campaignId:publication.id,status:'EXISTING_CAMPAIGN',phase:prior.phase};
        const ask=askFor(publication.id);
        if(prior?.id===recoveryCampaign)await reconcileNov30Review(workspace,prior,formatEmail);
        const matchOutlet=await createOutletMatcher({pool,ask});
        const findOutlet=(formation,options)=>matchOutlet(formation,{
          ...options,researchOnly:publication.id===recoveryCampaign&&researchRecords.has(formation.record_id)
        });
        const state=await prepare({publication,adapter,workspace,ask,findOutlet,
          email:formatEmail,graphic:renderGraphic,correct:s=>correctCopy(s,ask,formatEmail,renderGraphic)});
        const ids=Object.keys(state.assets);
        const publisherIds=ids.filter(id=>state.assets[id].asset.kind==='EMAIL');
        const result={campaignId:state.id,phase:state.phase,items:ids.length,publisherProposals:publisherIds.length,
          preparationPending:state.preparation_pending===true};
        if(!ids.length)return result;
        // New publisher drafts warrant one corrected notification. Derive the revision from
        // preparation receipts so owner edits or retrying a completed run do not trigger mail.
        const reviewed=publisherIds.filter(id=>state.asset_editorial_checks?.[id]).sort();
        const options=reviewed.length?{revisionId:'publisher-review-'+fingerprint(reviewed)}:{};
        const invitation=await access.issue(state.id,options);
        const response={...result,notification:invitation.status};
        if(state.id===recoveryCampaign&&options.revisionId){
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
    const internal=async(req,res)=>{
      const a=Buffer.from(req.headers.authorization||''),b=Buffer.from('Bearer '+token);
      if(a.length!==b.length||!timingSafeEqual(a,b))return res.status(403).json({reason:'V3_API_AUTH_REQUIRED'});
      try{return res.json(await runCampaign(req.body?.snapshotDate))}
      catch(e){return res.status(409).json({reason:code(e)})}
    };
    app.post('/emradar/v3/release-email',async(req,res)=>{
      try{return res.json(await release(req.body));}catch(e){return res.status(409).json({reason:code(e)});}
    });
    app.post('/emradar/v3/prepare',internal);
    app.post('/emradar/v3/discover',internal);
    const scheduledIntake=async()=>{
      const today=scheduledDate();
      try{return await runCampaign(today);}
      finally{
        const {rows}=await pool.query(`SELECT payload->'scan'->>'snapshot_date' AS date
          FROM v3_campaign_state WHERE payload->>'marketing_generation'='clean-20261126'
          AND (payload->>'phase' IN ('SCAN_VERIFIED','PREPARATION_PENDING') OR payload->>'preparation_pending'='true'
            OR (campaign_id=$2 AND NOT (payload ? 'publisher_assessments')))
          AND payload->'scan'->>'snapshot_date'<$1 ORDER BY updated_at LIMIT 1`,[today,recoveryCampaign]);
        if(rows.length)try{await runCampaign(rows[0].date);}catch(error){console.error('MARKETING_RECOVERY',code(error));}
      }
    };
    if (!provided && env.RENDER_SERVICE_ID === 'srv-d79k9os50q8c73fkeqig') {
      void checkEditorialMailbox(env).catch(()=>console.warn('EDITORIAL_MAILBOX_CHECK','UNAVAILABLE'));
    }
    return {runCampaign:scheduledIntake,close:()=>pool.end()};
  }catch(e){if(!provided)await pool.end();throw e;}
}

async function checkEditorialMailbox(env) {
  const {ImapFlow} = await import('imapflow');
  if (env.EDITORIAL_SMTP_USER !== 'sean@emradar.net' || env.EDITORIAL_IMAP_HOST !== 'imap.purelymail.com') {
    console.info('EDITORIAL_MAILBOX_CHECK', JSON.stringify({status:'CONFIGURATION_MISMATCH'}));
    return;
  }
  const client = new ImapFlow({
    host:env.EDITORIAL_IMAP_HOST, port:993, secure:true,
    auth:{user:env.EDITORIAL_SMTP_USER,pass:env.EDITORIAL_SMTP_PASSWORD},
    logger:false, disableAutoIdle:true, connectionTimeout:15000, socketTimeout:45000
  });
  const result = {authenticated:false, folders:{}, attachmentReadable:false};
  try {
    await client.connect();
    result.authenticated = true;
    const folders = await client.list();
    for (const name of ['Inbox','Sent','Archive']) {
      const folder = folders.find(item => item.specialUse === '\\\\'+name || item.path.toLowerCase() === name.toLowerCase());
      if (!folder) { result.folders[name] = 'MISSING'; continue; }
      const lock = await client.getMailboxLock(folder.path,{readOnly:true});
      try {
        result.folders[name] = {messages:client.mailbox.exists, readOnly:client.mailbox.readOnly};
        if (result.attachmentReadable || !client.mailbox.exists) continue;
        const start = Math.max(1,client.mailbox.exists-149);
        let sample;
        function attachment(part) {
          if (part.disposition?.toLowerCase() === 'attachment' && part.part && part.size > 0) return part.part;
          for (const child of part.childNodes || []) { const found = attachment(child); if (found) return found; }
        }
        for await (const msg of client.fetch(start+':*',{uid:true,bodyStructure:true})) {
          const part = msg.bodyStructure && attachment(msg.bodyStructure);
          if (part && !sample) sample = {uid:msg.uid,part};
        }
        if (sample) {
          const download = await client.download(sample.uid,sample.part,{uid:true,maxBytes:1024});
          for await (const chunk of download.content) if (chunk.length) result.attachmentReadable = true;
        }
      } finally { lock.release(); }
    }
  } catch { result.status = 'CHECK_INCOMPLETE'; }
  finally {
    try { await client.logout(); } catch {}
    console.info('EDITORIAL_MAILBOX_CHECK',JSON.stringify(result));
  }
}
