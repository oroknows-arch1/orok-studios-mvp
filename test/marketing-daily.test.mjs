import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fetchPublication} from '../src/marketing/publication.mjs';
import {openPublication} from '../vendor/emradar-v3-authoritative/clean/intake.js';
const files=dir=>url=>readFileSync(dir+'/'+url.split('/').pop());
const dir=process.env.EMRADAR_DEC16_FIXTURES;
test('exact December 16 release only, rejects changes in every input',{skip:!dir},async()=>{
 const get=files(dir),day='2026-12-16';
 const run=change=>fetchPublication(day,async url=>new Response(change(url,get(url))));
 const result=await run((_,b)=>b);
 assert.equal(result.id,'v3-028a7806c97ee2076db6bd7a6d1c9a86');
 assert.equal(result.document.records.length,9);
 for(const part of ['discovery-','publication-','attestation-']){
   await assert.rejects(run((url,b)=>url.includes(part)?Buffer.concat([b,Buffer.from(' ')]):b),/SIGNED_PUBLICATION_MISMATCH/);
 }
});
test('next Sydney day accepts exact signed data only and retries a missing file on next tick',async()=>{
 const day='2026-12-17',bytes=Buffer.from(JSON.stringify({snapshot_date:day,publication_state:'PUBLISHED',records:[]}));
 const source={snapshot_date:day,source_path:'data/checkpoints/discovery-'+day+'.json',publication_state:'PUBLISHED',
  downstream_release_allowed:true,source_sha256:createHash('sha256').update(bytes).digest('hex'),
  source_blob_sha:createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')};
 const p={...source,public_reader:'https://emerging-markets-radar.onrender.com/',source_commit:'a'.repeat(40),
  render:{deployment_status:'LIVE',commit_sha:'a'.repeat(40),deployment_id:'test',service_id:'srv-damqhauk1f9s738iteh0',workspace_id:'tea-d79k6muuk2gs73eesr2g'},
  gates:Object.fromEntries('discovery artifact archive deployment public_bytes dashboard'.split(' ').map(k=>[k,{result:'PASS'}]))};
 const r={...source,native_gates:{publication:'PASS',evidence:'PASS',risk:'PASS',brand:'PASS',editorial:'PASS'},attested_by:'AUTHORIZED_SOURCE_RELEASE_REVIEW',
  campaign_authority:{campaign_id:'EMRADAR_2026_12_17_LAUNCH',external_publication_allowed:false,required_stop:'PUBLICATION_REVIEW'}};
 const run=()=>fetchPublication(day,async url=>new Response(url.includes('discovery-')?bytes:JSON.stringify(url.includes('attestation-')?r:p)));
 await assert.rejects(fetchPublication(day,async()=>new Response(null,{status:404})),/SCAN_HTTP_404/);
 assert.deepEqual(await run(),openPublication(bytes,p,r));
 r.campaign_authority.external_publication_allowed=true;
 await assert.rejects(run(),/SIGNED_PUBLICATION_MISMATCH/);
 r.campaign_authority.external_publication_allowed=false;
 p.source_sha256=r.source_sha256=createHash('sha256').update(bytes).update('\n').digest('hex');
 await assert.rejects(run(),/SIGNED_PUBLICATION_MISMATCH/);
});
test('startup and scheduled production do not recover older campaigns',()=>{
 const code=readFileSync(new URL('../src/marketing/runtime.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(code,/repairDec|recoverRetainedX|MARKETING_MISSED_PUBLICATION/);
 const scheduled=code.slice(code.indexOf('const scheduledIntake='),code.indexOf('const mail=startCorrespondence'));
 assert.match(scheduled,/runCampaign\(today\)/);
 assert.doesNotMatch(scheduled,/pool.query|recovery|offset|yesterday/);
});
