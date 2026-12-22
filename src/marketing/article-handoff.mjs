import {createHash} from 'node:crypto';
const hash=value=>createHash('sha256').update(value).digest('hex');
const fresh=text=>String(text??'').split(/\n\s*>|\nOn [^\n]+wrote:|\nFrom:\s/i)[0].trim();
export function requestedKind(text){
 const value=fresh(text);
 if(/\b(?:please\s+(?:send|share|provide)(?:\s+(?:us|me|over)){0,2}\s+(?:(?:a|an|the|your)\s+)?(?:brief\s+|short\s+)?outline|please\s+send\s+the\s+following:\s*(?:a\s+)?(?:brief\s+|short\s+)?outline)\b/i.test(value))return 'OUTLINE';
 if(/\bplease\s+(?:send|share|provide)(?:\s+(?:us|me|over)){0,2}\s+(?:(?:a|an|the|your)\s+)?(?:draft|article|manuscript)\b/i.test(value))return 'ARTICLE';
 return null;
}
export function makeArticleHandoff(state,proposalId,reply,{ownerSupplied=false}={}){
 const entry=state?.assets?.[proposalId],asset=entry?.asset,delivery=state?.deliveries?.[proposalId],receipt=delivery?.receipt;
 if(!asset||asset.kind!=='EMAIL'||delivery?.status!=='ACCEPTED'||!receipt?.accepted||!asset.body||!entry.fingerprint)throw Error('DISTRIBUTED_PROPOSAL_REQUIRED');
 const deliverable=requestedKind(reply?.text);
 if(!deliverable)throw Error('EXPLICIT_EDITORIAL_REQUEST_REQUIRED');
 const sent=reply?.sent_item,folder=receipt.sent_folder;
 const sentMatch=sent?.direction==='OUT'&&sent.peer===String(asset.to).toLowerCase()&&folder?.status==='APPENDED'&&String(sent.source_uid)===String(folder.uid)&&String(sent.uid_validity)===String(folder.uid_validity)&&sent.source_folder===folder.folder&&reply.refs?.includes(sent.message_id);
 if(!ownerSupplied&&(!reply.message_id||String(reply.from).toLowerCase()!==String(asset.to).toLowerCase()||!(reply.refs?.includes(receipt.receipt_id)||sentMatch)))throw Error('MATCHED_PUBLISHER_REPLY_REQUIRED');
 const evidence=(asset.formation_ids??[]).flatMap(id=>state.research?.[id]?.scanner_record?.evidence??[]).filter(item=>item?.url&&item?.fact);
 if(!evidence.length)throw Error('RETAINED_EVIDENCE_REQUIRED');
 const text=fresh(reply.text),received_at=reply.received_at;
 if(!Number.isFinite(Date.parse(received_at)))throw Error('REPLY_DATE_REQUIRED');
 const handoff_id=hash(JSON.stringify([state.id,proposalId,entry.fingerprint,deliverable,text]));
 return {handoff_id,campaign_id:state.id,proposal_id:proposalId,proposal_version:state.editorial_versions?.[proposalId]?.length||1,source_engine:'emradar-marketing-engine-v3',proposal:{subject:asset.subject,body:asset.body,publisher:asset.to,fingerprint:entry.fingerprint},publisher_reply:{text,received_at,...(ownerSupplied?{provenance:'OWNER_PASTED_REPLY'}:{from:reply.from,message_id:reply.message_id})},evidence,publication_requirements:{deliverable,source:'publisher_editorial_request',raw:text}};
}
function endpoint(env,path){
 const url=new URL(env.EMRADAR_ARTICLE_SERVICE_URL);const token=env.EMRADAR_ARTICLE_SERVICE_TOKEN;
 if(url.protocol!=='https:'||url.username||url.password||!token)throw Error('ARTICLE_HANDOFF_CONFIGURATION_REQUIRED');
 return {url:new URL(path,url),headers:{authorization:'Bearer '+token,'content-type':'application/json'}};
}
export async function articleServiceStatus(env,fetcher=fetch){
 const {url,headers}=endpoint(env,'/auth/status');const response=await fetcher(url,{headers,redirect:'error',signal:AbortSignal.timeout(30000)});
 const data=await response.json().catch(()=>({}));if(!response.ok||data.authenticated!==true)throw Error('ARTICLE_SERVICE_AUTH_FAILED');
 return {authenticated:true};
}
export async function forwardArticleHandoff(env,payload,fetcher=fetch){
 // Read before sending to prevent duplicate generation after an interrupted response.
 const check=endpoint(env,'/api/articles/article-'+payload.handoff_id);
 const prior=await fetcher(check.url,{headers:check.headers,redirect:'error',signal:AbortSignal.timeout(30000)});
 const previous=await prior.json().catch(()=>({}));
 if(prior.ok&&previous.state?.id)return {article_id:previous.state.id,status:previous.state.status};
 if(prior.status!==400||previous.error!=='ARTICLE_NOT_FOUND')throw Error('ARTICLE_SERVICE_LOOKUP_FAILED');
 const {url,headers}=endpoint(env,'/api/accepted-requests');
 const response=await fetcher(url,{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(600000),body:JSON.stringify(payload)});
 const result=await response.json().catch(()=>({}));
 if(!response.ok||!result.id)throw Error('ARTICLE_HANDOFF_REJECTED');
 return {article_id:result.id,status:result.status};
}
export async function processArticleReplies(pool,env,{forward=forwardArticleHandoff}={}){
 const db=await pool.connect();
 try{
  if(!(await db.query("SELECT pg_try_advisory_lock(hashtext('v3_article_handoff')) AS ok")).rows[0].ok)return {status:'BUSY'};
  await db.query("CREATE TABLE IF NOT EXISTS public.v3_article_handoff (handoff_id text PRIMARY KEY, campaign_id text NOT NULL, proposal_id text NOT NULL, mail_id text NOT NULL, status text NOT NULL, article_id text, updated_at timestamptz NOT NULL DEFAULT now())");
  const {rows}=await db.query(`WITH incoming AS MATERIALIZED (
  SELECT id,message_id,peer,body,refs,sent_at FROM public.v3_editorial_mail
  WHERE direction='IN' AND sent_at>=now()-interval '3 days' AND message_id IS NOT NULL
    AND body ~* 'please' AND body ~* '(outline|draft|article|manuscript)'
), linked AS MATERIALIZED (
  SELECT m.*, o.id AS sent_id, o.message_id AS sent_message_id,o.source_uid,o.uid_validity,o.source_folder
  FROM incoming m LEFT JOIN public.v3_editorial_mail o ON o.direction='OUT' AND o.peer=m.peer AND o.message_id=ANY(m.refs)
), receipts AS MATERIALIZED (
  SELECT c.campaign_id,d.key AS proposal_id,d.value->'receipt' AS receipt,
    lower(c.payload::jsonb->'assets'->d.key->'asset'->>'to') AS peer
  FROM public.v3_campaign_state c CROSS JOIN LATERAL jsonb_each(COALESCE(c.payload::jsonb->'deliveries','{}'::jsonb)) d
  WHERE c.campaign_id ~ '^v3-[a-f0-9]{32}`);
  const results=[];
  for(const row of rows){
   if(!requestedKind(row.body))continue;
   let payload;
   try{payload=makeArticleHandoff(row.payload,row.proposal_id,{text:row.body,received_at:row.sent_at,from:row.peer,message_id:row.message_id,refs:row.refs,sent_item:row.sent_item});}
   catch{continue;}
   await db.query("INSERT INTO public.v3_article_handoff(handoff_id,campaign_id,proposal_id,mail_id,status) VALUES($1,$2,$3,$4,'PENDING') ON CONFLICT DO NOTHING",[payload.handoff_id,row.campaign_id,row.proposal_id,row.id]);
   try{
    const result=await forward(env,payload);
    await db.query("UPDATE public.v3_article_handoff SET status=$2,article_id=$3,updated_at=now() WHERE handoff_id=$1",[payload.handoff_id,result.status,result.article_id]);
    results.push({handoff_id:payload.handoff_id,...result});
   }catch{
    await db.query("UPDATE public.v3_article_handoff SET status='RETRY_REQUIRED',updated_at=now() WHERE handoff_id=$1",[payload.handoff_id]);
    results.push({handoff_id:payload.handoff_id,status:'RETRY_REQUIRED'});
   }
  }
  return {status:'COMPLETE',results};
 }finally{try{await db.query("SELECT pg_advisory_unlock(hashtext('v3_article_handoff'))");}finally{db.release();}}
}
 AND d.value->>'status'='ACCEPTED'
), matched AS (
  SELECT DISTINCT ON (m.id,r.campaign_id,r.proposal_id) m.id,m.message_id,m.peer,m.body,m.refs,m.sent_at,r.campaign_id,r.proposal_id,
   CASE WHEN m.sent_id IS NOT NULL AND m.source_uid::text=r.receipt->'sent_folder'->>'uid' AND m.uid_validity=r.receipt->'sent_folder'->>'uid_validity' AND m.source_folder=r.receipt->'sent_folder'->>'folder'
   THEN jsonb_build_object('direction','OUT','peer',m.peer,'message_id',m.sent_message_id,'source_uid',m.source_uid,'uid_validity',m.uid_validity,'source_folder',m.source_folder) ELSE NULL END AS sent_item
  FROM linked m JOIN receipts r ON r.peer=m.peer
  WHERE (r.receipt->>'receipt_id'=ANY(m.refs) OR (m.sent_id IS NOT NULL AND m.source_uid::text=r.receipt->'sent_folder'->>'uid' AND m.uid_validity=r.receipt->'sent_folder'->>'uid_validity' AND m.source_folder=r.receipt->'sent_folder'->>'folder'))
   AND NOT EXISTS (SELECT 1 FROM public.v3_article_handoff h WHERE h.campaign_id=r.campaign_id AND h.proposal_id=r.proposal_id AND h.mail_id=m.id AND (h.status NOT IN ('PENDING','RETRY_REQUIRED') OR h.updated_at>now()-interval '10 minutes'))
  ORDER BY m.id,r.campaign_id,r.proposal_id
)
SELECT m.*, c.payload FROM (SELECT * FROM matched ORDER BY sent_at LIMIT 8) m JOIN public.v3_campaign_state c USING(campaign_id)`);
  const results=[];
  for(const row of rows){
   if(!requestedKind(row.body))continue;
   let payload;
   try{payload=makeArticleHandoff(row.payload,row.proposal_id,{text:row.body,received_at:row.sent_at,from:row.peer,message_id:row.message_id,refs:row.refs,sent_item:row.sent_item});}
   catch{continue;}
   await db.query("INSERT INTO public.v3_article_handoff(handoff_id,campaign_id,proposal_id,mail_id,status) VALUES($1,$2,$3,$4,'PENDING') ON CONFLICT DO NOTHING",[payload.handoff_id,row.campaign_id,row.proposal_id,row.id]);
   try{
    const result=await forward(env,payload);
    await db.query("UPDATE public.v3_article_handoff SET status=$2,article_id=$3,updated_at=now() WHERE handoff_id=$1",[payload.handoff_id,result.status,result.article_id]);
    results.push({handoff_id:payload.handoff_id,...result});
   }catch{
    await db.query("UPDATE public.v3_article_handoff SET status='RETRY_REQUIRED',updated_at=now() WHERE handoff_id=$1",[payload.handoff_id]);
    results.push({handoff_id:payload.handoff_id,status:'RETRY_REQUIRED'});
   }
  }
  return {status:'COMPLETE',results};
 }finally{try{await db.query("SELECT pg_advisory_unlock(hashtext('v3_article_handoff'))");}finally{db.release();}}
}
