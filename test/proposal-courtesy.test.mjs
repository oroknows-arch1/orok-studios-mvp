import test from 'node:test';
import assert from 'node:assert/strict';
import {ensureProposalCourtesy,courtesyComplete,applyDec23Courtesy} from '../src/marketing/proposal-courtesy.mjs';
import {Workspace,fingerprint} from '../vendor/emradar-v3-authoritative/clean/workspace.js';
import {includeProposalIdentity,proposalIdentity} from '../vendor/emradar-v3-authoritative/clean/proposal-presentation.js';
const tail='Sean Walker\nEMRADAR | Research & Editorial\nsean@emradar.net\nemradar.net';
const original='Evidence-backed pitch.\n\n'+proposalIdentity+'\n\n'+tail;
test('professional greeting and farewell on complete proposal; unchanged on repeat',()=>{
 const full=ensureProposalCourtesy(original,{name:'Example Journal',language:'English'});
 assert.equal(full,'Dear Example Journal Editorial Team,\n\nEvidence-backed pitch.\n\n'+proposalIdentity+'\n\nBest regards,\n\n'+tail);
 assert.equal(ensureProposalCourtesy(full),full);assert.ok(courtesyComplete(full));assert.ok(!courtesyComplete(original));
});
test('existing greeting and farewell preserved, identity and signature remain intact',()=>{
 const full=ensureProposalCourtesy(includeProposalIdentity('Dear Editor,\n\nEvidence-backed pitch.\n\nKind regards,\n\n'+tail));
 assert.equal(full,'Dear Editor,\n\nEvidence-backed pitch.\n\n'+proposalIdentity+'\n\nKind regards,\n\n'+tail);
 assert.equal(ensureProposalCourtesy(full),full);assert.ok(courtesyComplete(full));
});
test('local-language correspondence repaired without English insertion or changing content',()=>{
 for(const [language,greeting,closing] of [['Portuguese','Prezada equipe editorial,','Atenciosamente,'],['Spanish','Estimado equipo editorial,','Saludos cordiales,'],['French','Bonjour,','Cordialement,']]){
  const full=ensureProposalCourtesy('Texto editorial.\n\n'+tail,{language});
  assert.equal(full,greeting+'\n\nTexto editorial.\n\n'+closing+'\n\n'+tail);
  assert.ok(courtesyComplete(full));assert.equal(ensureProposalCourtesy(full,{language}),full);
 }
});
test('today-only repair preserves evidence, recipients, prior editorial review, X and approval authority',async()=>{
 const id='v3-e498b3fd8feb05165b383c8c05182f5f';
 let value={id,phase:'PUBLICATION_REVIEW',assets:{},destinations:[],editorial_review:{},decisions:{},deliveries:{},events:[],research:{retained:'evidence'}},version=1;
 for(let i=0;i<11;i++){const k='p'+i,asset={kind:'EMAIL',subject:'Original subject',body:original,to:k+'@example.com',review_status:'READY',evidence_ids:['source:0']};const fp=fingerprint(asset);
 value.assets[k]={asset,fingerprint:fp};value.editorial_review[k]={status:'READY',after:fp,assessed_fingerprint:fp,reason:'Passed four rules',claims:[{id:'source:0'}],criteria:{quality:{status:'PASS'}}};value.destinations.push({id:k,name:'Journal '+i,language:'English',destination_class:'EDITORIAL_PUBLICATION',publication_verified:true,contact_verified:true,contact:{email:asset.to,eligible:true}});}
 value.assets.x={asset:{kind:'X',body:'unchanged'},fingerprint:'x'};const before=structuredClone(value);
 const adapter={read:async()=>({value:structuredClone(value),version}),compareAndSwap:async(_id,v,next)=>{assert.equal(v,version);value=next;version++;return true}};
 const workspace=new Workspace({adapter,formatEmail:a=>({...a,body:ensureProposalCourtesy(a.body),html:'formatted'}),checkRecipient:(a,d)=>assert.equal(a.to,d.contact.email)});
 assert.deepEqual(await applyDec23Courtesy({adapter,workspace}),{status:'APPLIED',count:11,ready:11});
 for(let i=0;i<11;i++){const k='p'+i,a=value.assets[k].asset,b=before.assets[k].asset;
 assert.ok(courtesyComplete(a.body));assert.equal(a.body,'Dear Journal '+i+' Editorial Team,\n\n'+b.body.replace('\n\n'+tail,'\n\nBest regards,\n\n'+tail));assert.equal(a.subject,b.subject);assert.equal(a.to,b.to);assert.deepEqual(a.evidence_ids,b.evidence_ids);assert.deepEqual(value.editorial_review[k].claims,before.editorial_review[k].claims);assert.deepEqual(value.editorial_review[k].criteria,before.editorial_review[k].criteria);assert.equal(value.editorial_versions[k][0].fingerprint,before.assets[k].fingerprint);}
 assert.deepEqual(value.assets.x,before.assets.x);assert.deepEqual(value.decisions,{});assert.deepEqual(value.deliveries,{});assert.deepEqual(value.research,before.research);
 assert.deepEqual(await applyDec23Courtesy({adapter,workspace}),{status:'ALREADY_APPLIED',ready:11});assert.equal(version,2);
 value=structuredClone(before);value.decisions.p0={decision:'APPROVE'};assert.equal((await applyDec23Courtesy({adapter,workspace})).count,10);assert.deepEqual(value.assets.p0,before.assets.p0);
});
