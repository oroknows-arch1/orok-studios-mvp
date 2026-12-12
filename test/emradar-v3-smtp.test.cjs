'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createV3Smtp}=require('../src/emradar-v3-smtp.cjs');
const brand=require('../src/email-brand.cjs');
const {simpleParser}=require('mailparser');

test('V3 SMTP adapter preserves canonical identity and returns simulated receipts',async()=>{
 const mails=[];let closed=0;
 const adapter=createV3Smtp({env:{EDITORIAL_SMTP_HOST:'smtp.example.org',EDITORIAL_SMTP_USER:'sean@emradar.net',EDITORIAL_SMTP_PASSWORD:'test-only'},
 createTransport:()=>({sendMail:async mail=>{mails.push(mail);return {messageId:'mock-'+mails.length,accepted:[mail.to??mail.envelope.to]};},close:()=>{closed++;}})});
 const owner=await adapter.sendOwnerReview({to:'sean@emradar.net',private_review_url:'https://example.org/review/access#token=example'});
 assert.equal(owner.provider_id,'mock-1');
 const receipt=await adapter.sendApprovedEmail({asset:{kind:'EMAIL',from:'sean@emradar.net',to:'editor@example.org',subject:'Research',body:'Evidence'},idempotency_key:'a'.repeat(64)});
 assert.equal(receipt.delivery_status,'UNCONFIRMED');assert.ok(Date.parse(receipt.accepted_at));
 assert.equal(receipt.receipt_id,'mock-2');
 assert.equal(mails[1].envelope.from,'sean@emradar.net');
 assert.match(mails[1].raw.toString().replace(/\r\n[ \t]+/g,' '),new RegExp('X-EMRADAR-Idempotency-Key: '+ 'a'.repeat(64),'i'));
 assert.equal(closed,2);
 await assert.rejects(adapter.sendApprovedEmail({asset:{kind:'EMAIL',from:'wrong@example.org',to:'editor@example.org',subject:'Research',body:'Evidence'}}),/V3_EMAIL_ASSET_INVALID/);
 assert.equal(mails.length,2);
});
test('V3 approved SMTP submission composes the approved inline footer and preserves the plaintext',async()=>{
 const mails=[];
 const adapter=createV3Smtp({env:{EDITORIAL_SMTP_HOST:'smtp.example.org',EDITORIAL_SMTP_USER:'sean@emradar.net',EDITORIAL_SMTP_PASSWORD:'test-only'},
 createTransport:()=>({sendMail:async mail=>{mails.push(mail);return {messageId:'mock-footer',accepted:[mail.envelope.to]};},close(){}})});
 const asset=brand.brand({kind:'EMAIL',to:'editor@example.org',subject:'Research',body:'Dear Editor,\n\nExact proposal.\n\nBest regards,\nSean Walker\nEMRADAR'});
 await adapter.sendApprovedEmail({asset,idempotency_key:'b'.repeat(64)});
 const parsed=await simpleParser(mails[0].raw);
 assert.equal(parsed.attachments.length,1);assert.equal(parsed.attachments[0].cid,brand.banner_cid);assert.equal(parsed.attachments[0].contentDisposition,'inline');
 assert.equal(parsed.text.trim(),asset.body.trim());
 assert.ok(parsed.html.indexOf('Sean Walker')<parsed.html.indexOf('EMERGING MARKET INTELLIGENCE'));
 assert.ok(parsed.html.indexOf('EMERGING MARKET INTELLIGENCE')<parsed.html.indexOf('This email is from EMRADAR Research'));
 assert.equal(mails.length,1);
});
