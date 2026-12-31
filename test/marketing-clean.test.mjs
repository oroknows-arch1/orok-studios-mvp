import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {fingerprint,Workspace} from '../vendor/emradar-v3-authoritative/clean/workspace.js';
import {formatEmail} from '../src/marketing/runtime.mjs';
import {campaignAsk,createOutletMatcher,correctCopy} from '../src/marketing/provider.mjs';
import {renderGraphic} from '../src/marketing/graphic.mjs';
import x from '../src/emradar-v3-x.cjs';
import brand from '../src/email-brand.cjs';
import recipient from '../src/emradar-v3-recipient.cjs';
import {createV3Release} from '../src/emradar-v3-release.cjs';

test('real PNG bytes and brand envelope match the saved rendered versions',async()=>{
 const row={record_id:'case',location:'Mato Grosso, Brazil',facts:[{statement:'AIIB and FS announced financing.'}],actors:['FS','AIIB','prospective regional suppliers']};
 const visual=await renderGraphic([row],{snapshot_date:'2026-11-25'});
 assert.equal(x.graphic({kind:'X',destination_id:'x',body:'Brazil · FS + AIIB',...visual}).mime,'image/png');
 const asset=formatEmail({kind:'EMAIL',to:'editor@example.org',subject:'A financing question',body:'Who supplies the fourth facility?'});
 assert.equal(brand.envelope(asset).text,asset.body);
 assert.equal(brand.envelope(formatEmail({...asset,body:'Edited text'})).html.includes('Edited text'),true);
});
test('editorial requests reuse a completed response and reserve a concurrent attempt only once',async()=>{
 let campaign={research_calls:{}},calls=0;
 const adapter={read:async()=>({value:structuredClone(campaign)})};
 const workspace={mutate:async(id,fn)=>{fn(campaign);return campaign}};
 const openai={responses:{create:async()=>{calls++;return {id:'test',output_text:'{"facts":[]}',usage:{total_tokens:10},output:[]}}}};
 const ask=campaignAsk({adapter,workspace,openai,campaignId:'c',budget:{reserve:async()=>({}),settle:async()=>{}}});
 await Promise.allSettled([ask('pitch','test',{}),ask('pitch','test',{})]);await ask('pitch','test',{});
 assert.equal(calls,1);assert.equal(Object.values(campaign.research_calls)[0].usage.total_tokens,10);
});
test('30 November publisher matching bounds each discovery and searches only when needed',async()=>{
 const {scannerFormation}=await import('../vendor/emradar-v3-authoritative/clean/research.js');
 const doc=JSON.parse(readFileSync(new URL('../vendor/emradar-v3-authoritative/clean/tests/fixtures/discovery-2026-11-30.json',import.meta.url)));
 const entries=Array.from({length:372},(_,i)=>({outlet_id:'power-'+i,record:{
   name:'India power and storage desk '+i,website:'https://example.org',active:true,
   destination_class:'EDITORIAL_PUBLICATION',publication_verified:true,contact_verified:true,
   contact:{email:'editor'+i+'@example.org',source_url:'https://example.org/contact',page_sha256:'a'.repeat(64)},
   relationship:{reason:'India power and storage readership.',industries:['power','storage'],formation_ids:Array(40).fill('irrelevant historical record')}
 }}));
 const calls=[],pool={query:async sql=>({rows:sql.startsWith('SELECT outlet_id')?entries:[]})};
 const asks=async(kind,brief,data)=>{
   calls.push({kind,id:data.discovery.id});
   assert.ok(Buffer.byteLength(JSON.stringify(data))<9000);
   if(kind==='outlet-assessment'){
     assert.ok(data.directory.length<=12);
     assert.ok(!JSON.stringify(data).includes('irrelevant historical record'));
     if(data.discovery.id===doc.records[0].id)return {status:'MATCHED',matches:[{directory_id:'power-0',
       angle:'State transmission planning',readership:'Electricity producers in India',fit:'Planning and grid capacity'}]};
     return {matches:[]};
   }
   assert.equal(kind,'outlet-research');
   return {status:'NO_FIT',reason:'No publication fit this reporting angle.',matches:[],search_completed:data.discovery.id!==doc.records.at(-1).id};
 };
 const match=await createOutletMatcher({pool,ask:asks,read:async()=>assert.fail('directory contacts already have proof')});
 const outcomes=[];
 for(const raw of doc.records)outcomes.push(await match(scannerFormation(raw),{claimed:new Set()}));
 assert.equal(outcomes[0].destinations[0].id,'power-0');
 assert.equal(outcomes[0].method,'directory');
 assert.deepEqual(outcomes.slice(1,-1).map(o=>o.status),Array(6).fill('NO_FIT'));
 assert.equal(outcomes.at(-1).status,'INCOMPLETE');
 assert.deepEqual(calls.filter(c=>c.kind==='outlet-research').map(c=>c.id),doc.records.slice(1).map(r=>r.id));
});
test('publisher research requires official coverage and a published editorial address, honouring opt-outs',async()=>{
 const row={name:'Water Review',website:'https://water.example.org',coverage_url:'https://water.example.org/water',
   contact_url:'https://water.example.org/contact',email:'editor@water.example.org',language:'English',
   readership:'Water utility operators',angle:'Municipal pump reliability',fit:'Water services engineering'};
 const candidates=[row,{...row,email:'blocked@water.example.org'},{...row,email:'guessed@water.example.org'}];
 let saved=0,reads=0;
 const pool={query:async(sql,params)=>{
   if(sql.startsWith('SELECT outlet_id'))return {rows:[{outlet_id:'blocked',record:{opted_out:true,contact:{email:candidates[1].email}}}]};
   if(sql.startsWith('INSERT')){saved++;assert.equal(JSON.parse(params[1]).contact_verified,true);}
   return {rows:[]};
 }};
 const match=await createOutletMatcher({pool,ask:async kind=>{
   assert.equal(kind,'outlet-research');return {status:'MATCHED',matches:candidates,search_completed:true};
 },read:async(url,options)=>{reads++;assert.equal(options.samePublisher,true);
   return url.endsWith('/contact')?'Editorial desk: editor@water.example.org and blocked@water.example.org':'Water utility coverage';
 }});
 const result=await match({record_id:'f',facts:[],scanner_record:{theme:'Water pumping'}},{claimed:new Set()});
 assert.equal(result.status,'MATCHED');assert.equal(result.destinations.length,1);
 assert.equal(result.destinations[0].contact.email,row.email);assert.equal(saved,1);assert.equal(reads,4);
});
test('publisher search reserves and records the actual tool usage',async()=>{
 const calls={},campaign={research_calls:calls};
 const budget={reserve:async(_id,_key,_input,searches)=>{assert.equal(searches,1);return {}},
   settle:async(_r,_usage,searches)=>assert.equal(searches,1)};
 const openai={responses:{create:async request=>{
   assert.equal(request.max_tool_calls,1);assert.deepEqual(request.tools,[{type:'web_search'}]);
   return {status:'completed',id:'test',output:[{type:'web_search_call',status:'completed'}],
     output_text:'{"status":"NO_FIT","matches":[]}',usage:{input_tokens:120,output_tokens:12}};
 }}};
 const ask=campaignAsk({adapter:{read:async()=>({value:structuredClone(campaign)})},
   workspace:{mutate:async(_id,fn)=>fn(campaign)},campaignId:'test',budget,openai});
 const input={discovery:{id:'f'}};
 assert.equal((await ask('outlet-research','Research publisher',input)).search_completed,true);
 await ask('outlet-research','Research publisher',input);
 assert.equal(Object.values(calls)[0].search_calls,1);
});
test('real release claim and stored receipt survive per-recipient transport failures',async()=>{
 const id='campaign',a=key=>({kind:'EMAIL',campaign_id:id,destination_id:key,subject:'Subject',body:'Pitch',to:key+'@example.org'});
 let state={id,phase:'PUBLICATION_REVIEW',destinations:[],assets:{},decisions:{},deliveries:{}},version=1;
 for(const key of ['accepted','uncertain','optout']){const asset=a(key);state.assets[key]={asset,fingerprint:fingerprint(asset)};
 state.decisions[key]={authority:'OWNER',decision:'APPROVE',campaign_id:id,destination_id:key,asset_sha256:fingerprint(asset)}}
 const adapter={read:async()=>({value:structuredClone(state),version}),compareAndSwap:async(_,v,next)=>{if(v!==version)return false;state=structuredClone(next);version++;return true}};
 const store=new Workspace({adapter,formatEmail,checkRecipient:recipient.assertRecipientAllowed,checkGraphic:x.graphic});
 const pool={query:async(sql,args)=>({rows:args[0]==='optout'?[{record:{opted_out:true}}]:[]})};
 let sends=0;const integration={handle:async({payload})=>{sends++;if(payload.destination_id==='uncertain')throw Error('NETWORK_TIMEOUT');return {accepted:true,receipt_id:'mock-provider-1'}}};
 const release=createV3Release({pool,env:{EMRADAR_V3_DISTRIBUTION_PAUSED:'false'},integration,service:{store,workflow:{authenticate:async()=>true}}});
 const send=key=>release({campaignId:id,destinationId:key,fingerprint:state.assets[key].fingerprint,sessionId:'owner',sessionSecret:'mock'});
 await assert.rejects(send('uncertain'),/AMBIGUOUS/);await assert.rejects(send('optout'),/OPTED_OUT/);await send('accepted');
 assert.equal(state.deliveries.accepted.receipt.provider_id,'mock-provider-1');assert.equal(state.deliveries.uncertain.status,'AMBIGUOUS');
 await assert.rejects(send('uncertain'));await assert.rejects(send('accepted'));assert.equal(sends,2);
});
test('public entry loads the replacement and the review document contains valid browser JavaScript',()=>{
 const server=readFileSync(new URL('../server.js',import.meta.url),'utf8');
 assert.match(server,/import\('\.\/src\/marketing\/runtime.mjs'\)/);assert.doesNotMatch(server,/emradar-v3-runtime|createHarnessRelay|runEditorialRecovery/);
 const page=readFileSync(new URL('../vendor/emradar-v3-authoritative/clean/review.html',import.meta.url),'utf8');
 new vm.Script(page.match(/<script>([\s\S]*?)<\/script>/)[1]);
 assert.match(page,/Approve & Send All Ready Proposals/);
 assert.match(page,/Import editorial batch/);
});
test('build authority is scoped to one sealed campaign and ordinary campaign budgets span Sydney months',async()=>{
 const {spending}=await import('../src/marketing/budget.mjs');
 const records=new Map(),adapter={read:async k=>structuredClone(records.get(k)),compareAndSwap:async(k,v,value)=>{
   if((records.get(k)?.version??null)!==v)return false;records.set(k,{version:(v??0)+1,value:structuredClone(value)});return true;}};
 let date=new Date('2026-11-26T09:00:00Z');
 const budget=spending(adapter,{exchange:async()=>0.66,now:()=>date});
 const build='v3-8f3ca7840b5c0f7394896419f3f8ab27';
 await budget.reserve(build,'one','source',0,'formation');
 await budget.reserve(build,'two','draft',0,'owner-revision');
 await budget.reserve('first-scheduled','next','formation',0,'formation','2026-11-27');
 await assert.rejects(budget.reserve('normal','three','draft',0,'formation'),/NOVEMBER_BALANCE/);
 date=new Date('2026-12-01T01:00:00Z');
 await budget.reserve('normal','four','a'.repeat(5000000),0,'formation');
 date=new Date('2027-01-01T01:00:00Z');
 await assert.rejects(budget.reserve('normal','five','a'.repeat(5000000),0,'formation'),/RESEARCH_BUDGET_USED/);
});

test('retired source search and formation verification cannot reserve a provider call',async()=>{
 const ask=campaignAsk({adapter:{read:async()=>assert.fail('retired operation read state')},
   campaignId:'c',budget:{reserve:async()=>assert.fail('retired operation reserved spend')}});
 for(const kind of ['source-search','formation'])await assert.rejects(ask(kind,'JSON',{}),/UNKNOWN_RESEARCH_OPERATION/);
});
test('a definitively rejected JSON-mode call can recover once using an explicit user-input instruction',async()=>{
 const data={record:1},kind='pitch',instructions='Return JSON';
 const state={research_calls:{}};let calls=0;
 const ask=campaignAsk({adapter:{read:async()=>({value:structuredClone(state)})},workspace:{mutate:async(_,fn)=>fn(state)},
  campaignId:'c',budget:{reserve:async()=>({}),settle:async()=>{}},openai:{responses:{create:async args=>{
   assert.match(args.input,/JSON/);assert.match(args.instructions,/polite greeting/);
   if(++calls===1)throw Object.assign(Error('rejected'),{status:400});
   return {output_text:'{"facts":[]}',id:'mock'};
  }}}});
 // Derive the real key after pitch instructions have been applied. A current-wire 400 must not retry.
 await assert.rejects(ask(kind,instructions,data),/RESEARCH_PROVIDER_HTTP_400/);
 const [key]=Object.keys(state.research_calls);
 assert.equal(state.research_calls[key].status,'REJECTED');
 await assert.rejects(ask(kind,instructions,data),/RESEARCH_PROVIDER_HTTP_400/);
 assert.equal(calls,1);
 // Model a pre-JSON-wire rejection on that exact request.
 delete state.research_calls[key].wire_version;
 assert.deepEqual(await ask(kind,instructions,data),{facts:[]});
 assert.deepEqual(state.research_calls[key].prior_attempts.map(a=>a.status),['REJECTED']);
 assert.deepEqual(await ask(kind,instructions,data),{facts:[]});
 assert.equal(calls,2);assert.deepEqual(Object.keys(state.research_calls),[key]);
});

test('live contact reconciliation archives only the unapproved exact versions and reopens the affected discovery',async()=>{
 const {recoveryCampaign,researchRecords,mismatchedRoutes,reconcileNov30Review}=await import('../src/marketing/nov30-recovery.mjs');
 const [malawiRecord]=researchRecords;
 const suspect=[...mismatchedRoutes.keys()].slice(1,3);
 const original=Object.fromEntries(suspect.map(id=>[id,{asset:{kind:'EMAIL',body:'Original'},fingerprint:mismatchedRoutes.get(id).fingerprint}]));
 const reviewed='web-273168d7fd89b74709fa';
 original[reviewed]={asset:{kind:'EMAIL',subject:'Original subject',body:'Corrected to clarify meaning.'},
   fingerprint:'38fce71253cb024da20e4a3b73ca6794a7a2ba1de7181c5bef3394bce7818217'};
 const prior={id:recoveryCampaign,publisher_assessments:{[malawiRecord]:{status:'MATCHED',method:'directory'}},
   destinations:suspect.map(id=>({id,record_id:malawiRecord})),assets:{...original,x:{fingerprint:'original-x'}},
   decisions:{},deliveries:{},asset_editorial_checks:{}};
 const workspace={mutate:async(id,fn)=>{assert.equal(id,recoveryCampaign);fn(prior);}};
 await reconcileNov30Review(workspace,prior,asset=>asset);
 assert.deepEqual(prior.nov30_contact_review.archive[suspect[0]].entry,original[suspect[0]]);
 assert.equal(prior.assets[suspect[0]],undefined);
 assert.equal(prior.publisher_assessments[malawiRecord].status,'INCOMPLETE');
 assert.equal(prior.nov30_contact_review.priorAssessments[malawiRecord].status,'MATCHED');
 assert.equal(prior.preparation_pending,true);
 assert.equal(prior.assets.x.fingerprint,'original-x');
 assert.match(prior.assets[reviewed].asset.body,/^Dear Renewable Watch/);
 assert.equal(prior.editorial_versions[reviewed][0].asset.body,'Corrected to clarify meaning.');
 const settled=structuredClone(prior);
 await reconcileNov30Review(workspace,prior,()=>assert.fail('manual check repeated'));
 assert.deepEqual(prior,settled);

 const protectedState={...structuredClone(settled),nov30_contact_review:null,
   assets:{...original},destinations:suspect.map(id=>({id,record_id:malawiRecord})),
   decisions:{[suspect[0]]:{decision:'APPROVE'}},deliveries:{[suspect[1]]:{status:'ACCEPTED'}}};
 const protectedWorkspace={mutate:async(_id,fn)=>fn(protectedState)};
 await reconcileNov30Review(protectedWorkspace,protectedState,asset=>asset);
 assert.deepEqual(protectedState.assets[suspect[0]],original[suspect[0]]);
 assert.deepEqual(protectedState.assets[suspect[1]],original[suspect[1]]);
 assert.equal(protectedState.decisions[suspect[0]].decision,'APPROVE');
 assert.equal(protectedState.deliveries[suspect[1]].status,'ACCEPTED');
 assert.deepEqual(protectedState.nov30_contact_review.preserved,suspect);
});
test('an editing note cannot become an owner-facing email body',async()=>{
 const asset={kind:'EMAIL',subject:'Article proposal',body:'Dear editor, here is a proposal.',formation_ids:['record']};
 const review=await correctCopy({assets:{outlet:{asset,fingerprint:'before'}},destinations:[],research:{record:{}}},async()=>({
   notes:[],corrections:[{id:'outlet',reason:'Preserve the open timing.',body:'Corrected to clarify the timing.'}]
 }),()=>assert.fail('an internal note was formatted for sending'));
 assert.deepEqual(review.changes,[]);assert.match(review.warnings[0].reason,/editing note/);
});
