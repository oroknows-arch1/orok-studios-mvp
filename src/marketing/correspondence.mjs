import {createHash} from 'node:crypto';
import {ImapFlow} from 'imapflow';
import {simpleParser} from 'mailparser';

const sender='sean@emradar.net';
const digest=value=>createHash('sha256').update(value).digest('hex');
const editorial=/\b(article|pitch|editorial|submission|op.ed|outline|publish(?:er|ed|ing)?|contribut(?:e|ion)|feature proposal)\b/i;
const internal=/owner review|private campaign review|verification code|reset your password|delivery status notification|undeliverable|automatic reply/i;
function signal(text) {
  const fresh=text.split(/\n\s*>|\nOn [^\n]+wrote:|\nFrom:\s/i)[0];
  if (/\b(?:we (?:have |just )?published|article (?:is (?:now )?live|has been published)|please see the published link)\b/i.test(fresh)) return 'PUBLICATION_REPORTED';
  if (/\b(?:please (?:send|share|provide)(?: us| me| over)? (?:your |an? |the )?outline)\b/i.test(fresh)) return 'OUTLINE_REQUESTED';
  if (/\b(?:please (?:send|share)(?: us| me| over)? (?:your |an? |the )?(?:draft|article|manuscript))\b/i.test(fresh)) return 'DRAFT_REQUESTED';
  if (/\b(?:please revise|please make (?:the|these) changes)\b/i.test(fresh)) return 'REVISION_REQUESTED';
  if (/\b(?:we (?:must|have to) decline|we (?:do not|don't) accept unsolicited)\b/i.test(fresh)) return 'DECLINED';
  return 'REPLY_RECEIVED';
}
async function schema(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS public.v3_editorial_mail (
    id text PRIMARY KEY, message_id text, peer text NOT NULL, direction text NOT NULL,
    sent_at timestamptz, subject text NOT NULL, body text NOT NULL, signal text NOT NULL,
    refs text[] NOT NULL, source_folder text NOT NULL, source_uid bigint NOT NULL, uid_validity text NOT NULL);
    CREATE INDEX IF NOT EXISTS v3_editorial_mail_peer ON public.v3_editorial_mail(peer);
    CREATE TABLE IF NOT EXISTS public.v3_editorial_attachment (
    mail_id text REFERENCES public.v3_editorial_mail(id), part_number integer, filename text,
    media_type text, sha256 text NOT NULL, content bytea NOT NULL, PRIMARY KEY(mail_id,part_number));
    CREATE TABLE IF NOT EXISTS public.v3_editorial_cursor (
    folder text PRIMARY KEY, validity text NOT NULL, last_uid bigint NOT NULL)`);
}
async function capture(db, client, folder, uid, validity, known) {
  const meta=await client.fetchOne(uid,{envelope:true},{uid:true});
  if (!meta) return;
  const env=meta.envelope;
  const from=env.from?.[0]?.address?.toLowerCase();
  const outgoing=from===sender;
  const peer=outgoing?env.to?.[0]?.address?.toLowerCase():from;
  const subject=env.subject||'';
  if (!peer || /@(?:[^@]+\.)?emradar\.net$/i.test(peer) || /^(?:no-?reply|mailer-daemon|postmaster)@/i.test(peer) || internal.test(subject)) return;
  const msg=await client.fetchOne(uid,{source:true},{uid:true});
  if (!msg?.source) return;
  const parsed=await simpleParser(msg.source);
  if (parsed.headers.has('list-unsubscribe') || (parsed.headers.has('auto-submitted') && parsed.headers.get('auto-submitted')!=='no')) return;
  const body=parsed.text||'';
  const refs=[parsed.inReplyTo,...[parsed.references||[]].flat()].filter(Boolean);
  const linked=refs.length && (await db.query('SELECT 1 FROM public.v3_editorial_mail WHERE message_id=ANY($1::text[]) LIMIT 1',[refs])).rowCount;
  if (!linked && !(editorial.test(subject+' '+body.slice(0,2200)) && (known.has(peer) || /\bEMRADAR\b/i.test(body+' '+subject)))) return;
  const id=digest(parsed.messageId||msg.source);
  const attachments=parsed.attachments.flatMap((a,index)=>a.contentDisposition==='inline'||a.related ? [] :
    [{index,filename:a.filename||null,mediaType:a.contentType,sha256:digest(a.content),content:a.content}]);
  const previous=(await db.query('SELECT subject,body,signal FROM public.v3_editorial_mail WHERE id=$1',[id])).rows[0];
  const sameText=previous?.subject===subject&&previous.body===body;
  const savedSignal=outgoing?'OUTBOUND':sameText?previous.signal:signal(body);
  const saved=await db.query(`INSERT INTO public.v3_editorial_mail VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
    ON CONFLICT(id) DO UPDATE SET subject=excluded.subject,body=excluded.body,signal=excluded.signal,refs=excluded.refs
    WHERE (v3_editorial_mail.subject,v3_editorial_mail.body,v3_editorial_mail.refs)
      IS DISTINCT FROM (excluded.subject,excluded.body,excluded.refs) RETURNING id`,
    [id,parsed.messageId||null,peer,outgoing?'OUT':'IN',parsed.date||env.date||null,subject,body,savedSignal,refs,folder,uid,validity]);
  let changed=saved.rowCount>0;
  for (const a of attachments) {
    const result=await db.query(`INSERT INTO public.v3_editorial_attachment VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT(mail_id,part_number) DO UPDATE SET filename=excluded.filename,media_type=excluded.media_type,
        sha256=excluded.sha256,content=excluded.content
      WHERE (v3_editorial_attachment.filename,v3_editorial_attachment.media_type,v3_editorial_attachment.sha256)
        IS DISTINCT FROM (excluded.filename,excluded.media_type,excluded.sha256)`,
      [id,a.index,a.filename,a.mediaType,a.sha256,a.content]);
    changed ||= result.rowCount>0;
  }
  return changed;
}
async function sync(pool,env) {
  const db=await pool.connect();
  let client;
  try {
    if (!(await db.query("SELECT pg_try_advisory_lock(hashtext('v3_editorial_mail_sync')) AS ok")).rows[0].ok)
      return {status:'BUSY',model_api_calls:0};
    const result={status:'COMPLETE',uids_checked:0,correspondence_changed:0,model_api_calls:0};
    await schema(db);
    const known=new Set((await db.query("SELECT lower(record->'contact'->>'email') AS email FROM public.v3_outlet_directory")).rows.map(r=>r.email));
    client=new ImapFlow({host:'imap.purelymail.com',port:993,secure:true,logger:false,disableAutoIdle:true,
      auth:{user:sender,pass:env.EDITORIAL_SMTP_PASSWORD},connectionTimeout:15000,socketTimeout:60000});
    await client.connect();
    const folders=await client.list();
    for (const name of ['Sent','Inbox','Archive']) {
      const folder=folders.find(f=>f.specialUse==='\\'+name||f.path.toLowerCase()===name.toLowerCase());
      if (!folder) throw Error('FOLDER_UNAVAILABLE');
      const lock=await client.getMailboxLock(folder.path,{readOnly:true});
      try {
        const validity=String(client.mailbox.uidValidity);
        const cursor=(await db.query('SELECT last_uid FROM public.v3_editorial_cursor WHERE folder=$1 AND validity=$2',[folder.path,validity])).rows[0];
        const start=Number(cursor?.last_uid||0)+1;
        const last=client.mailbox.uidNext-1;
        if (last<start) continue;
        const uids=await client.search({uid:start+':'+last},{uid:true});
        if (!Array.isArray(uids)) throw Error('SEARCH_FAILED');
        for (const uid of uids.sort((a,b)=>a-b)) {
          await db.query('BEGIN');
          try {
            const changed=await capture(db,client,folder.path,uid,validity,known);
            result.uids_checked++;
            if(changed)result.correspondence_changed++;
            await db.query(`INSERT INTO public.v3_editorial_cursor VALUES ($1,$2,$3) ON CONFLICT(folder)
              DO UPDATE SET validity=excluded.validity,last_uid=excluded.last_uid`,[folder.path,validity,uid]);
            await db.query('COMMIT');
          } catch(e) {await db.query('ROLLBACK');throw e;}
        }
      } finally {lock.release();}
    }
    console.info('V3_EDITORIAL_MAIL_SYNC_COMPLETE',JSON.stringify(result));
    return result;
  } finally {
    if(client)try{await client.logout();}catch{}
    try{await db.query("SELECT pg_advisory_unlock(hashtext('v3_editorial_mail_sync'))");}finally{db.release();}
  }
}
const sydneyClock=new Intl.DateTimeFormat('en-AU',{
  timeZone:'Australia/Sydney',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',
  minute:'2-digit',second:'2-digit',hourCycle:'h23'
});
function sydneyTimeAsUTC(time) {
  const parts=Object.fromEntries(sydneyClock.formatToParts(time).map(part=>[part.type,Number(part.value)]));
  return Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute,parts.second);
}
export function nextCorrespondenceCheck(now=Date.now()) {
  const day=86_400_000;
  const local=sydneyTimeAsUTC(now);
  let target=Math.floor(local/day)*day+8*3_600_000;
  if(target<=local)target+=day;
  // Convert the target wall time using the offset at the target, which can differ from today's offset.
  const guess=target-(local-Math.floor(now/1000)*1000);
  return guess+target-sydneyTimeAsUTC(guess);
}
export function startCorrespondence(pool,env,{now=Date.now,schedule=setTimeout,cancel=clearTimeout,run=sync,after=async()=>{}}={}) {
  if(env.RENDER_SERVICE_ID!=='srv-d79k9os50q8c73fkeqig'||env.EDITORIAL_SMTP_USER!==sender||env.EDITORIAL_IMAP_HOST!=='imap.purelymail.com')
    return {retrieve:async()=>({status:'DISABLED',model_api_calls:0}),close:async()=>{}};
  let running,timer,closed=false;
  function retrieve() {
    if(closed)return Promise.resolve({status:'DISABLED',model_api_calls:0});
    if(!running)running=run(pool,env).then(result=>{if(result.status==='COMPLETE')void Promise.resolve().then(after).catch(()=>console.warn('V3_ARTICLE_HANDOFF_PENDING'));return result;}).catch(()=>{
      console.warn('V3_EDITORIAL_MAIL_SYNC_INCOMPLETE');
      return {status:'INCOMPLETE',model_api_calls:0};
    }).finally(()=>{running=null;});
    return running;
  }
  function arm() {
    const time=now();
    timer=schedule(()=>{
      if(closed)return;
      arm();
      void retrieve();
    },nextCorrespondenceCheck(time)-time);
    timer.unref?.();
  }
  arm();
  console.info('V3_EDITORIAL_MAIL_SCHEDULE',JSON.stringify({
    time_zone:'Australia/Sydney',local_time:'08:00',next_check:new Date(nextCorrespondenceCheck(now())).toISOString()
  }));
  return {retrieve,close:async()=>{closed=true;cancel(timer);await running;}};
}
export async function withPublisherHistory(pool,outlets) {
  if(!outlets?.length)return outlets;
  const {rows}=await pool.query(`SELECT d.outlet_id,m.signal,count(*)::integer AS total FROM public.v3_outlet_directory d
    JOIN public.v3_editorial_mail m ON m.peer=lower(d.record->'contact'->>'email')
    WHERE d.outlet_id=ANY($1::text[]) AND m.direction='IN' GROUP BY d.outlet_id,m.signal`,[outlets.map(o=>o.id)]);
  return outlets.map(o=>{
    const signals=rows.filter(r=>r.outlet_id===o.id);
    return signals.length?{...o,observed_editorial_replies:Object.fromEntries(signals.map(r=>[r.signal,r.total]))}:o;
  });
}

export async function campaignCorrespondence(pool, state, proposals) {
  const targets=proposals.flatMap(({id})=>{
    const address=state.assets[id]?.asset.to;
    return typeof address==='string'?[{id,peer:address.toLowerCase()}]:[];
  });
  if(!targets.length)return [];
  const {rows}=await pool.query(`SELECT target.id, mail.direction, mail.signal, mail.sent_at, left(mail.subject,200) subject,
    EXISTS(SELECT 1 FROM public.v3_editorial_attachment a WHERE a.mail_id=mail.id) AS has_attachment
    FROM jsonb_to_recordset($1::jsonb) AS target(id text, peer text)
    CROSS JOIN LATERAL (SELECT * FROM public.v3_editorial_mail WHERE peer=target.peer
      ORDER BY sent_at DESC NULLS LAST,id LIMIT 6) mail`,[JSON.stringify(targets)]);
  return rows;
}
