import test from 'node:test';
import assert from 'node:assert/strict';
import {MarketingWorkspace,criteria} from '../src/marketing/x-criteria.mjs';
import {reviseX,normalizeInvitationToken} from '../src/marketing/x-editorial-revision.mjs';
import {fingerprint,editorialStatus} from '../vendor/emradar-v3-authoritative/clean/workspace.js';
const pass=Object.fromEntries(criteria.map(k=>[k,{status:'PASS',reason:'Checked against the supplied source.'}]));
function fixture(n=9){
 const records=Array.from({length:n},(_,i)=>({id:'r'+i,location:'Region '+i,status:'FORMING'}));
 const cards=records.map(r=>({...r,headline:'Old headline',actors:['Old actor']}));
 const old={kind:'X',destination_id:'x',formation_ids:records.map(r=>r.id),body:'Old body',visual_brief:{date:'2026-01-01',cards},visual_sha256:'old'};
 const fp=fingerprint(old),state={id:'fixture',phase:'PUBLICATION_REVIEW',scan:{snapshot_date:'2026-01-01'},assets:{x:{asset:old,fingerprint:fp}},preparation_input:{document:{records}},decisions:{},deliveries:{}};
 const rows=new Map([['fixture',{version:1,value:state}]]);
 const adapter={read:async key=>structuredClone(rows.get(key)),compareAndSwap:async(key,v,value)=>{if((rows.get(key)?.version??null)!==v)return false;rows.set(key,{version:(v??0)+1,value:structuredClone(value)});return true;}};
 const workspace=new MarketingWorkspace({adapter,checkGraphic:asset=>assert.ok(asset.visual_sha256),formatEmail:a=>a});
 const calls=[],read=[];
 const readEvidence=async r=>{read.push(r.id);return [{id:r.id+':0',url:'https://issuer.example/'+r.id,original_source_passages:['Issuer announced a planned project with up to 20 MW.']}]};
 const graphic=async brief=>({visual_sha256:fingerprint(brief)});
 const writer=()=>({intro:'Nine updates',stories:records.map(r=>({id:r.id,body:'Issuer announced a planned project with up to 20 MW.',headline:'Planned project: up to 20 MW',actors:['Issuer'],sources:[r.id+':0']}))});
 const reviewer=data=>({id:'x',status:'VERIFIED',reason:'Every story checked.',criteria:pass,claims:records.map(r=>({id:r.id+':0',quote:'Issuer announced a planned project with up to 20 MW.',claim:'Planned project with up to 20 MW'})),headline_checks:data.visual.cards.map(c=>({id:c.id,headline:c.headline,status:'VERIFIED',evidence_id:c.id+':0',quote:'Issuer announced a planned project with up to 20 MW.',reason:'Matches original passage.'}))});
 const options={workspace,campaignId:'fixture',expected:fp,readEvidence,graphic,ask:async(kind,prompt,data)=>{calls.push(kind);return kind==='owner-revision'?writer():reviewer(data);}};
 return {state,adapter,workspace,options,fp,calls,read,writer,reviewer};
}
test('nine stories: separate reviewer, paired graphic and text, exact readiness and owner approval required',async()=>{
 const f=fixture();const result=await reviseX(f.options);assert.equal(result.status,'READY');assert.equal(result.discoveries,9);
 assert.equal(f.read.length,9);assert.deepEqual(f.calls,['proposal-verification','owner-revision','proposal-verification']);
 const s=(await f.adapter.read('fixture')).value;assert.equal(editorialStatus(s,'x'),'READY');assert.equal(s.assets.x.asset.visual_brief.cards[8].headline,'Planned project: up to 20 MW');assert.notEqual(s.assets.x.asset.visual_sha256,'old');
 assert.equal(s.editorial_versions.x.length,1);assert.equal(s.owner_revisions.x.length,1);assert.equal(s.editorial_review.x.claims.length,9);
 assert.equal(s.decisions.x,undefined);await assert.rejects(f.workspace.claimDelivery('fixture','x',s.assets.x.fingerprint),/EXACT_APPROVAL_REQUIRED/);
 assert.equal((await f.adapter.read('editorial-intelligence-library')).value.lessons[0].channel,'X');
 const again=await reviseX({...f.options,expected:s.assets.x.fingerprint});assert.equal(again.status,'READY');assert.equal(f.calls.length,3);
});
test('false quotes are never accepted; bounded correction retains old package on failure',async()=>{
 const f=fixture(3);const result=await reviseX({...f.options,ask:async(kind,prompt,data)=>{f.calls.push(kind);if(kind==='owner-revision')return f.writer();const row=f.reviewer(data);row.claims[0].quote='invented source quotation';return row;}});
 assert.equal(result.status,'HOLD');assert.equal(f.calls.length,5);const s=(await f.adapter.read('fixture')).value;assert.equal(s.assets.x.fingerprint,f.fp);assert.equal(editorialStatus(s,'x'),'HOLD');assert.equal(s.decisions.x,undefined);
});
test('provider interruption remains held and no distribution occurs',async()=>{const f=fixture(2);const result=await reviseX({...f.options,ask:async()=>{throw Error('RESEARCH_BUDGET_USED');}});assert.equal(result.status,'HOLD');assert.equal((await f.adapter.read('fixture')).value.assets.x.fingerprint,f.fp);});
test('only mail-link escaped separator normalization, exact token otherwise unchanged',()=>{const t='a'.repeat(43);assert.equal(normalizeInvitationToken(t+'\\'),t);assert.equal(normalizeInvitationToken(t+'x'),t+'x');assert.equal(normalizeInvitationToken('short\\'),'short\\');});
