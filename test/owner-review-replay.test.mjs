import test from 'node:test';
import assert from 'node:assert/strict';
import {Workspace,fingerprint} from '../vendor/emradar-v3-authoritative/clean/workspace.js';
import {replayCampaign,replayTag,routeReason} from '../src/marketing/owner-review-replay-dec18-19.mjs';
function memory(initial){const rows=new Map(Object.entries(initial).map(([k,v])=>[k,{version:1,value:v}]));return {read:async id=>structuredClone(rows.get(id)??null),compareAndSwap:async(id,v,value)=>{if((rows.get(id)?.version??null)!==v)return false;rows.set(id,{version:(v??0)+1,value:structuredClone(value)});return true;}};}
test('scoped replay reviews original drafts, excludes known non-editorial addresses, retains owner decisions and X, and is idempotent',async()=>{
 const id='example',record={id:'r',theme:'Etex debt',location:'Nigeria',status:'FORMING',evidence:[{fact:'EBRD participation of EUR 50 million.',claim:'EBRD participation of EUR 50 million.',url:'https://www.ebrd.com/home/work-with-us/projects/psd/57930.html'}],causal_chain:{connected_companies_and_tickers:[]}};
 const entry=(destination_id,to,kind='EMAIL')=>{const asset={kind,to,campaign_id:id,destination_id,subject:'EUR 700 million from EBRD',body:'EBRD invests EUR 700 million.',formation_ids:['r'],review_status:'READY'};return {asset,fingerprint:fingerprint(asset)};};
 const assets={a:entry('a','editor@example.com'),b:entry('b','events@energynet.co.uk'),c:entry('c','editor2@example.com'),x:entry('x','x','X')};
 const state={id,phase:'PUBLICATION_REVIEW',scan:{snapshot_date:'2026-12-18'},assets,destinations:['a','b','c'].map(k=>({id:k,name:k,record_id:'r',destination_class:'EDITORIAL_PUBLICATION',publication_verified:true,contact_verified:true,contact:{email:assets[k].asset.to,eligible:true}})),preparation_input:{document:{records:[record]}},decisions:{c:{authority:'OWNER',decision:'APPROVE',asset_sha256:assets.c.fingerprint}},deliveries:{},events:[],editorial_review:{a:{status:'READY',after:assets.a.fingerprint},b:{status:'READY',after:assets.b.fingerprint},c:{status:'READY',after:assets.c.fingerprint},x:{status:'READY',after:assets.x.fingerprint}}};
 const adapter=memory({[id]:state,'editorial-intelligence-library':{lessons:[],receipts:[]}});
 const workspace=new Workspace({adapter,formatEmail:a=>a,checkRecipient:()=>{},checkGraphic:()=>{}});
 const pool={connect:async()=>({query:async()=>({rows:[{ok:true}]}),release(){}})};
 let calls=0,notifications=0;
 const criteria=Object.fromEntries(['accuracy','substantiation','originality','professional_publication_quality'].map(k=>[k,{status:'PASS',reason:'Corrected and supported'}]));
 const askFor=()=>async(kind,instruction,data)=>{calls++;assert.ok(data.required_editorial_rules.some(x=>x.id==='learn-finance-scope-stage'));if(kind==='pitch')return {subject:'EUR 50m from EBRD',body:'EBRD participation of EUR 50 million.',lesson_applications:[{lesson_id:'learn-finance-scope-stage',field:'body',excerpt:'EBRD participation of EUR 50 million.',reason:'Lender share distinguished'}]};
 return {id:data.id,status:'VERIFIED',reason:'Corrected',criteria,revised_subject:'EUR 50m from EBRD',revised_body:'EBRD participation of EUR 50 million.',claims:[{id:'r:0',quote:'EBRD participation of EUR 50 million.',claim:'EUR 50 million participation'}],deficiencies:[{rule_id:'learn-finance-scope-stage',field:'body',before:'EBRD invests EUR 700 million.',after:'EBRD participation of EUR 50 million.',reason:'Lender share corrected'}]};};
 const args={workspace,pool,plan:{id,date:'2026-12-18',sample:'a',limit:36},askFor,correspondence:async()=>[],onComplete:async()=>{notifications++}};
 const result=await replayCampaign(args);assert.equal(result.status,'COMPLETE');assert.deepEqual(result.counts,{EXCLUDED_ROUTE:1,SKIPPED_CHANGED_OR_DECIDED:1,REVISED:1});assert.equal(calls,2);assert.equal(notifications,1);
 const saved=(await adapter.read(id)).value;assert.equal(saved.assets.a.asset.body,'Dear a Editorial Team,\n\nEBRD participation of EUR 50 million.\n\nBest regards,');assert.equal(saved.assets.x.fingerprint,assets.x.fingerprint);assert.deepEqual(saved.decisions,state.decisions);assert.equal(saved.editorial_review.b.status,'EXCLUDED');assert.equal(saved.owner_review_replays[replayTag].writer_proof.applications.length,1);assert.equal(saved.owner_review_replays[replayTag].ready_count,2);
 assert.equal((await replayCampaign(args)).status,'ALREADY_COMPLETE');assert.equal(calls,2);assert.equal(notifications,1);
});
test('no inference from a generic publisher contact alone unless exact bad address or clearly non-editorial role',()=>{
 assert.ok(routeReason({to:'events@energynet.co.uk'},{}));assert.equal(routeReason({to:'editor@example.com'},{contact:{role:'Editorial team'}}),null);
});

import {enrichEditorialInput,validCorrections,ruleIds} from '../src/marketing/editorial-learning.mjs';
import {campaignAsk,pitchFormat} from '../src/marketing/provider.mjs';
import {scannerFormation,draftPitch} from '../vendor/emradar-v3-authoritative/clean/research.js';

test('production writer receives one unambiguous four-rule instruction and structured receipt',async()=>{
 const record={id:'r',theme:'Renewable investment',location:'Africa',status:'FORMING',evidence:[],causal_chain:{}};
 const catalog=[{id:'sample-lesson',stages:['writing'],subjects:['renewable'],guidance:'Clarify source finance scope.'}];
 await draftPitch(scannerFormation(record),{name:'Trade journal'},async(kind,instructions,data)=>{
  const enriched=enrichEditorialInput(kind,instructions,data,catalog);
  assert.match(enriched.instructions,/Preserve who did what, the exact named parties, quantity qualifiers and stage/); assert.match(enriched.instructions,/Use source_evidence for facts/);
  assert.match(enriched.instructions,/reporting beyond the issuer announcement/); assert.match(enriched.instructions,/direct natural offer to a real editor.*in the publication language/);
  assert.doesNotMatch(enriched.instructions,/Assess the actual proposal text/); // writer receives a writing task, not the reviewer's task
  assert.doesNotMatch(enriched.instructions,/Return JSON \{subject,body\}|optional craft guidance|Preserve material unknowns and contradictions/);
  const schema=pitchFormat(enriched.data);assert.deepEqual(schema.schema.required,['skip','subject','body','lesson_applications']);
  assert.ok(schema.schema.properties.lesson_applications.items.properties.lesson_id.enum.includes('sample-lesson'));
  return {skip:false,subject:'A specific mechanism',body:'A specific supported article angle',lesson_applications:[]};
 },{catalog});
});

test('changed retained intelligence changes cached assessment input; identical call reuses the response',async()=>{
 const id='campaign',adapter=memory({[id]:{id,scan:{snapshot_date:'2026-12-19'}}}),workspace=new Workspace({adapter});
 let requests=0;
 const openai={responses:{create:async request=>{requests++;return {id:'r'+requests,status:'completed',output_text:'{"status":"NEEDS_RESEARCH","matches":[]}',usage:{},output:[]};}}};
 const ask=campaignAsk({adapter,workspace,openai,campaignId:id,budget:{reserve:async()=>({}),settle:async()=>{}}});
 const data={discovery:{id:'same'},directory:[{id:'one'}],required_editorial_rules:[{id:ruleIds[0],guidance:'old'}]};
 await ask('outlet-assessment','instructions',data);await ask('outlet-assessment','instructions',data);
 assert.equal(requests,1);
 await ask('outlet-assessment','instructions',{...data,required_editorial_rules:[{id:ruleIds[0],guidance:'corrected'}]});
 assert.equal(requests,2);
});

test('qualifier insertion is a genuine retained correction, not discarded as unchanged',()=>{
 const changes=[{rule_id:'learn-finance-scope-stage',field:'body',before:'700 MW',after:'up to 700 MW',reason:'Scope ceiling'}];
 assert.equal(validCorrections(changes,{body:'PPA for 700 MW'},{body:'PPA for up to 700 MW'}).length,1);
});

test('analytical contradictions never travel as evidence to the writer',()=>{
 const data={record:{id:'r',theme:'LNG financing',evidence:[{fact:'Project financing targets at least 60% of cost.'}],contradictions:['Financing is advanced but not closed.'],missing_evidence:['financial close'],what_to_check_next:'Track financing close.',causal_chain:{formation:'An LNG development'}}};
 const result=enrichEditorialInput('pitch','Earlier conflicting instructions',data,[]);
 assert.equal(result.data.record.contradictions,undefined);
 assert.equal(result.data.record.missing_evidence,undefined);
 assert.deepEqual(result.data.record.evidence,data.record.evidence);
 assert.equal(result.data.analytical_context_not_evidence,undefined);
 assert.doesNotMatch(result.instructions,/Earlier conflicting instructions/);
});

import {proposalCore} from '../src/marketing/proposal-review.mjs';
import {proposalIdentity} from '../vendor/emradar-v3-authoritative/clean/proposal-presentation.js';
test('fixed proposal identity does not enter an editorial rewrite or become a duplicated offer',()=>{
 const text='Dear Editor,\n\nAn original evidence-based proposal.';
 const full=text+'\n\n'+proposalIdentity+'\n\nBest regards,\n\nSean Walker\nEMRADAR | Research & Editorial\nsean@emradar.net\nemradar.net';
 assert.equal(proposalCore(full),text+'\n\nBest regards,');
 assert.equal(proposalCore(text),text);
});

import {observedCorrections} from '../src/marketing/editorial-learning.mjs';
test('actual source attribution added by editorial is learned even when the model omits the deficiency receipt',()=>{
 const before={body:'EAAIF announced a facility.'},after={body:'EAAIF announced a facility, as reported by its issuer on 17 December.'};
 const corrections=observedCorrections(before,after,[]);
 assert.ok(corrections.some(x=>x.rule_id==='learn-source-precision'&&x.inferred&&x.before===before.body&&x.after===after.body));
 assert.equal(observedCorrections(before,before,[]).length,0);
});

import {reprocessDec18,reprocessTag} from '../src/marketing/owner-review-replay-dec18-19.mjs';
test('fresh reprocessing rematches, rewrites and reviews exact existing assets; excludes only unsuitable items and preserves decisions/X',async()=>{
 const id='reprocess-fixture',record={id:'r',theme:'Etex debt',location:'Nigeria',status:'FORMING',evidence:[{fact:'EBRD participation of EUR 50 million.',url:'https://www.ebrd.com/home/work-with-us/projects/psd/57930.html'}],causal_chain:{}};
 const entry=(destination_id,to,kind='EMAIL')=>{const asset={kind,to,campaign_id:id,destination_id,subject:'EUR 700 million from EBRD',body:'EBRD invests EUR 700 million.',formation_ids:['r'],review_status:'READY'};return {asset,fingerprint:fingerprint(asset)};};
 const assets={a:entry('a','editor@example.com'),b:entry('b','support@finance.ng'),c:entry('c','editor2@example.com'),d:entry('d','editor3@example.com'),x:entry('x','x','X')};
 const state={id,phase:'PUBLICATION_REVIEW',scan:{snapshot_date:'2026-12-18'},assets,destinations:['a','b','c','d'].map(k=>({id:k,name:k,record_id:'r',destination_class:'EDITORIAL_PUBLICATION',publication_verified:true,contact_verified:true,contact:{email:assets[k].asset.to,eligible:true}})),preparation_input:{document:{records:[record]}},decisions:{c:{authority:'OWNER',decision:'APPROVE',asset_sha256:assets.c.fingerprint}},deliveries:{},events:[],editorial_review:Object.fromEntries(Object.keys(assets).map(k=>[k,{status:'READY',after:assets[k].fingerprint}]))};
 const adapter=memory({[id]:state,'editorial-intelligence-library':{lessons:[],receipts:[]}});
 const workspace=new Workspace({adapter,formatEmail:a=>a,checkRecipient:()=>{},checkGraphic:()=>{}});
 let calls=[],notifications=0;
 const criteria=Object.fromEntries(['accuracy','substantiation','originality','professional_publication_quality'].map(k=>[k,{status:'PASS',reason:'Corrected and supported'}]));
 const askFor=()=>async(kind,instructions,data)=>{calls.push(kind);assert.ok(data.required_editorial_rules.some(x=>x.id==='learn-finance-scope-stage'));assert.equal(data.reprocess_scope,reprocessTag);
  if(kind==='outlet-assessment')return {status:'MATCHED',matches:[{directory_id:'a',angle:'How can this participation fund production?',fit:'Relevant',readership:'Manufacturers'},{directory_id:'d',angle:'Relevant',fit:'Relevant',readership:'Manufacturers'}]};
  if(kind==='pitch'){if(data.outlet.name==='d')throw Error('RESEARCH_PROVIDER_UNAVAILABLE');return {skip:false,subject:'EUR 50m participation',body:'EBRD participation of EUR 50 million.',lesson_applications:[{lesson_id:'learn-finance-scope-stage',field:'body',excerpt:'EBRD participation of EUR 50 million.',reason:'Lender share distinguished'}]};}
  return {id:data.id,status:'VERIFIED',reason:'Verified',criteria,revised_subject:'',revised_body:'',claims:[{id:'r:0',quote:'EBRD participation of EUR 50 million.',claim:'EUR 50 million participation'}],deficiencies:[]};
 };
 const args={workspace,pool:{query:async()=>({rows:[]})},plan:{id,date:'2026-12-18'},askFor,correspondence:async()=>[],onComplete:async(_,outcome)=>{notifications++;assert.equal(outcome.replay_tag,reprocessTag);},initial:state};
 const result=await reprocessDec18(args);assert.equal(result.status,'REPROCESSED');assert.deepEqual(result.counts,{REVISED:1,EXCLUDED_ROUTE:1,SKIPPED_CHANGED_OR_DECIDED:1,REPLAY_UNVERIFIED:1});
 const saved=(await adapter.read(id)).value;assert.deepEqual(saved.decisions,state.decisions);assert.equal(saved.assets.x.fingerprint,assets.x.fingerprint);
 assert.equal(saved.assets.a.asset.subject,'EUR 50m participation');assert.equal(saved.editorial_review.a.assessed_fingerprint,saved.assets.a.fingerprint);
 assert.equal(saved.editorial_review.d.status,'HOLD');assert.equal(saved.assets.d.fingerprint,assets.d.fingerprint);
 assert.equal(saved.editorial_review.b.status,'EXCLUDED');assert.equal(saved.owner_review_replays[reprocessTag].items.a.writing_applications.length,1);
 assert.equal(saved.editorial_versions.a[0].fingerprint,assets.a.fingerprint);
 assert.deepEqual(calls,['outlet-assessment','pitch','proposal-verification','pitch']);assert.equal(notifications,1);
 assert.equal((await reprocessDec18({...args,initial:saved})).status,'ALREADY_REPROCESSED');assert.equal(notifications,1);
});

import {reconcileEditorialLearning} from '../src/marketing/editorial-learning.mjs';
import {reconcileLearningEvidence} from '../src/marketing/learning-reconciliation.mjs';
test('learning reconciliation scopes every campaign expansion to one campaign',async()=>{
 const adapter=memory({}),id='v3-fixture',calls=[];
 const pool={query:async(sql,args)=>{calls.push({sql,args});return {rows:[]};}};
 await reconcileEditorialLearning(pool,adapter,id);
 await reconcileLearningEvidence(pool,id);
 await reconcileLearningEvidence(pool,null);
 assert.equal(calls.length,4);
 for(const call of calls.slice(0,3)){assert.deepEqual(call.args,[id]);assert.match(call.sql,/c\.campaign_id=\$1/);}
 assert.deepEqual(calls[3].args,[null]);assert.match(calls[3].sql,/m\.direction='IN' AND \$1::text IS NULL/);
 await assert.rejects(reconcileEditorialLearning(pool,adapter),/LEARNING_CAMPAIGN_REQUIRED/);
});

import {emailJudgementIssues,cleanEditorialCopy,reviewProposals} from '../src/marketing/proposal-review.mjs';
import {editorialSourceReader} from '../src/marketing/source.mjs';
import {retainEditorialLearning,retainObservedProductionFailures} from '../src/marketing/editorial-learning.mjs';
test('observed omitted Masela figure, English Spanish pitch, and Etex import premise are not accepted as successful editorial judgement',()=>{
 const claims=[{claim:'The ministry seeks a decision by January 2027.',quote:'The ministry pressed for FID by January 2027 and discussed local versus specialised foreign subcontractors.'}];
 assert.ok(emailJudgementIssues({subject:'Masela',body:'The ministry seeks a decision by January 2027. This US$3.68 billion project is poised to open 12,000 jobs.'},claims,'English').some(x=>x.before==='US$3.68 billion'));
 assert.ok(emailJudgementIssues({subject:'Chile permissions',body:'The plan is to reduce the time that the agencies need for approvals, and this would improve the situation.'},[],'Spanish').some(x=>x.rule_id==='learn-destination-fit'));
 assert.ok(emailJudgementIssues({subject:'Etex',body:'This instrument jointly financing Nigerian plasterboard imports.'},[],'English').some(x=>x.rule_id==='learn-finance-scope-stage'));
 assert.equal(cleanEditorialCopy('The partners approved the project [papua-lng-fid-2026:0][papua-lng-fid-2026:1].'),'The partners approved the project.');
 assert.equal(emailJudgementIssues({subject:'EUR 50m',body:'EBRD participation of EUR 50 million.'},[{claim:'EUR 50 million participation',quote:'EBRD participation of EUR 50 million.'}],'English').length,0);
});
test('existing editorial reviewer corrects the skipped numerical claim and retains failed application without a second gate',async()=>{
 const id='masela-fixture',record={id:'masela',theme:'Masela LNG project',evidence:[{fact:'The ministry pressed for FID by January 2027.',url:'https://example.com/masela'}]};
 const asset={kind:'EMAIL',destination_id:'a',campaign_id:id,to:'editor@example.com',subject:'Masela LNG decision',body:'The ministry pressed for FID by January 2027. A US$3.68 billion project is proposed. I would examine contractor opportunities.',formation_ids:['masela'],review_status:'READY'};
 const state={id,phase:'PUBLICATION_REVIEW',scan:{snapshot_date:'2026-12-18'},assets:{a:{asset,fingerprint:fingerprint(asset)}},destinations:[{id:'a',name:'Trade journal',language:'English',contact:{email:asset.to,eligible:true}}],preparation_input:{document:{records:[record]}},decisions:{},deliveries:{},events:[]};
 const adapter=memory({[id]:state,'editorial-intelligence-library':{lessons:[]}});
 const workspace=new Workspace({adapter,formatEmail:a=>a,checkRecipient:()=>{},checkGraphic:()=>{}});
 const criteria=Object.fromEntries(['accuracy','substantiation','originality','professional_publication_quality'].map(k=>[k,{status:'PASS',reason:'Supported'}]));
 const claims=[{id:'masela:0',quote:'The ministry pressed for FID by January 2027.',claim:'The ministry pressed for FID by January 2027.'}];let calls=0;
 const saved=await reviewProposals({state,workspace,correspondence:async()=>[],invite:async()=>{},learn:events=>retainEditorialLearning(adapter,events),ask:async(kind,instructions,data)=>{
   calls++;if(calls===2)assert.ok(data.editorial_correction_attempt.deficiencies.some(d=>d.before==='US$3.68 billion'));
   return {id:'a',status:'VERIFIED',reason:'Verified',criteria,claims,revised_subject:'',revised_body:calls===1?'':'The ministry pressed for FID by January 2027. I would examine contractor opportunities.',deficiencies:[]};
 }});
 assert.equal(calls,2);assert.equal(saved.editorial_review.a.status,'READY');assert.doesNotMatch(saved.assets.a.asset.body,/3\.68/);
 assert.equal(saved.editorial_review.a.learning_outcome,'CORRECTED_DEFICIENCIES');
 assert.ok(saved.editorial_review.a.learning_events.some(e=>e.outcome==='FAILED_APPLICATION'));
 assert.ok((await adapter.read('editorial-intelligence-library')).value.lessons.find(l=>l.id==='learn-source-precision').failed_applications>=1);
 assert.deepEqual(saved.decisions,{});assert.deepEqual(saved.deliveries,{});
});
test('original source excerpts shared once, absent pages fall back to retained evidence',async()=>{
 const rec={id:'r',theme:'Uruguay HIF wind energy project',location:'Uruguay',evidence:[{fact:'HIF signed wind agreement.',url:'https://example.com/hif'},{fact:'Retained second summary.',url:'https://example.com/other'}]};
 let reads=0;const source=editorialSourceReader(async url=>{reads++;if(url.endsWith('other'))throw Error('unavailable');return 'HIF Uruguay wind generation of 250 MW will supply the state utility under a separate long-term agreement.\nPrivacy policy';});
 const first=await source(rec),second=await source(rec);
 assert.equal(reads,2);assert.deepEqual(first,second);assert.match(first[0].original_source_passages[0],/250 MW/);assert.deepEqual(first[1].passages,['Retained second summary.']);
});
test('false pass is learned even when no correction exists, with idempotent historical receipt',async()=>{
 const campaign='v3-2a51316985e44d207504a381508185ac',asset={body:'US$3.68 billion'};
 const adapter=memory({[campaign]:{assets:{'web-678ac37567d5b50cd3ae':{asset,fingerprint:fingerprint(asset)}}}});
 await retainObservedProductionFailures(adapter);await retainObservedProductionFailures(adapter);
 const lib=(await adapter.read('editorial-intelligence-library')).value;
 assert.equal(lib.lessons.find(l=>l.id==='learn-source-precision').failed_applications,1);
 assert.match(lib.lessons.find(l=>l.id==='learn-source-precision').latest_failed_application.reason,/financial figure/);
 assert.doesNotMatch(JSON.stringify(enrichEditorialInput('pitch','old',{record:{theme:'Investment'}},lib.lessons).data),/financial figure/);
});

import {editorialPublisherProfile} from '../src/marketing/provider.mjs';
test('actual live multilingual ministry receipt supports the corrected amount and forecast rather than false hold',()=>{
 const final={subject:'Masela LNG decision',body:'Total estimated investment of USD 20.9 billion, and projected to create up to 12,000 jobs at peak construction.'};
 const claims=[{claim:'The Masela LNG project total estimated investment is USD 20.9 billion.',quote:'Masela merupakan salah satu investasi energi terbesar di Indonesia, dengan total investasi diperkirakan mencapai USD20,9 miliar atau sekitar Rp385 triliun.'},{claim:'Masela LNG is projected to create up to 12,000 jobs at peak construction.',quote:'Masela juga diproyeksikan menyerap hingga 12.000 pekerja pada puncak konstruksi, dengan fasilitas LNG di Pulau Yamdena, Kepulauan Tanimbar, Maluku.'}];
 assert.deepEqual(emailJudgementIssues(final,claims,'English'),[]);
 assert.ok(emailJudgementIssues({subject:'Masela',body:'Government-backed financing will support LNG.'},[],'English').some(x=>x.rule_id==='learn-finance-scope-stage'));
 assert.match(editorialPublisherProfile('web-678ac37567d5b50cd3ae',{readership:'LNG financiers'}).readership,/mining professionals/);
});
