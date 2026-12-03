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
  const id=parsed.messageId?digest(parsed.messageId):digest(msg.source);
  await db.query(`INSERT INTO public.v3_editorial_mail VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT DO NOTHING`,
    [id,parsed.messageId||null,peer,outgoing?'OUT':'IN',parsed.date||env.date||null,subject,body,outgoing?'OUTBOUND':signal(body),refs,folder,uid,validity]);
  for (const [index,a] of parsed.attachments.entries()) {
    if (a.contentDisposition==='inline' || a.related) continue;
    await db.query('INSERT INTO public.v3_editorial_attachment VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING',
      [id,index,a.filename||null,a.contentType,digest(a.content),a.content]);
  }
}
async function sync(pool,env) {
  const db=await pool.connect();
  let client;
  try {
    if (!(await db.query("SELECT pg_try_advisory_lock(hashtext('v3_editorial_mail_sync')) AS ok")).rows[0].ok) return;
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
            await capture(db,client,folder.path,uid,validity,known);
            await db.query(`INSERT INTO public.v3_editorial_cursor VALUES ($1,$2,$3) ON CONFLICT(folder)
              DO UPDATE SET validity=excluded.validity,last_uid=excluded.last_uid`,[folder.path,validity,uid]);
            await db.query('COMMIT');
          } catch(e) {await db.query('ROLLBACK');throw e;}
        }
      } finally {lock.release();}
    }
    console.info('V3_EDITORIAL_MAIL_SYNC_COMPLETE');
  } finally {
    if(client)try{await client.logout();}catch{}
    try{await db.query("SELECT pg_advisory_unlock(hashtext('v3_editorial_mail_sync'))");}finally{db.release();}
  }
}
export function startCorrespondence(pool,env) {
  if(env.RENDER_SERVICE_ID!=='srv-d79k9os50q8c73fkeqig'||env.EDITORIAL_SMTP_USER!==sender||env.EDITORIAL_IMAP_HOST!=='imap.purelymail.com')return ()=>{};
  let running;
  function tick(){ if(!running)running=sync(pool,env).catch(()=>console.warn('V3_EDITORIAL_MAIL_SYNC_INCOMPLETE')).finally(()=>{running=null;}); }
  tick();
  const timer=setInterval(tick,3600000);timer.unref();
  return async()=>{clearInterval(timer);await running;};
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
