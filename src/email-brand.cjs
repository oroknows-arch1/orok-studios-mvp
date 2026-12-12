'use strict';
const fs=require('node:fs');
const path=require('node:path');
// Canonical presentation: one reviewed text body, deterministic HTML.
const identity=Object.freeze({name:'Sean Walker',address:'sean@emradar.net',reply_to:'sean@emradar.net',website:'emradar.net',role:'EMRADAR | Research & Editorial'});
const version='connected-earth-inline-v2';
const banner_sha256='143e054aa465b49a130ac9723a58b847069933c251d978069c6090e1291acebe';
const banner_cid='emradar-connected-earth@emradar.net';
const banner_path=path.join(__dirname,'..','assets','emradar-connected-earth.png');
const banner_content=fs.readFileSync(banner_path).toString('base64');
const banner='cid:'+banner_cid;
const priorTagline='Tracking how world changes create market opportunities and real-world consequences.';
const signature=[identity.name,identity.role,'See the change. Live your pattern.',identity.address,identity.website].join('\n');
const priorSignature=[identity.name,identity.role,priorTagline,identity.address,identity.website].join('\n');
const disclaimer='This email is from EMRADAR Research & Editorial. It contains independent analysis based on publicly available information. It is not financial advice. Please consider your own evaluation and due diligence.';
const tail=signature+'\n\n'+disclaimer;
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function correspondence(body){if(!body.endsWith(tail))throw Error('EMAIL_BRAND_TEXT_REQUIRED');return body.slice(0,-tail.length)+identity.name+'\nEMRADAR';}
function render(body){
 correspondence(body);
 const intro=body.slice(0,-tail.length);
 const paragraphs=intro.split('\n\n').map(p=>'<p style="margin:0 0 16px;line-height:1.6">'+esc(p).replace(/\n/g,'<br>')+'</p>').join('');
 return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f4f7f9;color:#142038;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;background:#f4f7f9"><tr><td align="center" style="padding:16px 8px"><table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#fff"><tr><td style="padding:24px 20px 8px">'+paragraphs+'<p style="line-height:1.6;margin:24px 0 20px"><strong style="font-size:18px">'+esc(identity.name)+'</strong><br><span style="color:#0862f7">'+esc(identity.role)+'</span><br>'+esc(signature.split('\n')[2])+'<br><a href="mailto:'+identity.address+'" style="color:#0862f7">'+identity.address+'</a><br><a href="https://'+identity.website+'" style="color:#0862f7">'+identity.website+'</a></p></td></tr><tr><td style="background:#031728;color:#fff;padding:16px 20px"><strong style="font-size:28px;letter-spacing:.5px">EMRADAR</strong><br><span style="font-size:11px;letter-spacing:1px">EMERGING MARKET INTELLIGENCE</span></td></tr><tr><td><img src="'+banner+'" width="600" height="180" alt="EMRADAR connected-globe network linking emerging markets" style="display:block;width:100%;max-width:600px;height:auto;border:0"></td></tr><tr><td style="border-top:1px solid #d9e2e7;padding:16px 20px 20px"><p style="font-size:11px;color:#5c6980;line-height:1.5;margin:0">'+esc(disclaimer)+'</p></td></tr></table></td></tr></table></body></html>';
}
function attachments(){return [{filename:'emradar-connected-earth.png',content:banner_content,encoding:'base64',contentType:'image/png',contentDisposition:'inline',cid:banner_cid}];}
function brand(email){
 const ending='Sean Walker\nEMRADAR';
 if(!email.body.endsWith(ending))throw Error('EMAIL_CORRESPONDENCE_REQUIRED');
 email.body=email.body.slice(0,-ending.length)+tail;
 email.from={name:identity.name,address:identity.address};email.reply_to=identity.reply_to;
 email.brand_version=version;email.banner_sha256=banner_sha256;email.html=render(email.body);email.visual='CONNECTED_EARTH';
 if(email.features)email.features.email_length_words=email.body.trim().split(/\s+/).length;
 return email;
}
// Owner revisions may replace the whole email, including a pasted signature.
// Reapply the fixed presentation before hashing; rendering and delivery stay strict.
function reviewBody(body){
 let lines=body.trimEnd().split('\n');
 if(lines.at(-1)?.trim()===disclaimer){lines.pop();while(lines.at(-1)?.trim()==='')lines.pop();}
 for(const suffix of [signature.split('\n'),priorSignature.split('\n'),['Sean Walker','EMRADAR']]){
  if(lines.length>=suffix.length&&suffix.every((line,index)=>lines[lines.length-suffix.length+index].trim()===line)){
   lines=lines.slice(0,-suffix.length);break;
  }
 }
 return lines.join('\n').trimEnd()+'\n\n'+tail;
}
function envelope(email){
 if(email.brand_version!==version||email.banner_sha256!==banner_sha256||email.from?.name!==identity.name||email.from?.address!==identity.address||email.reply_to!==identity.reply_to||email.html!==render(email.body))throw Error('EXACT_REVIEWED_BRAND_REQUIRED');
 return {from:email.from,to:email.to,subject:email.subject,text:email.body,replyTo:identity.reply_to,html:email.html,attachments:attachments()};
}
module.exports={identity,version,banner,banner_cid,banner_sha256,signature,disclaimer,brand,render,reviewBody,correspondence,envelope};
