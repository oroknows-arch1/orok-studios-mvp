import test from 'node:test';
import assert from 'node:assert/strict';
import {emailJudgementIssues,routineCopy} from '../src/marketing/proposal-review.mjs';
import {editorialPublisherProfile,compactOutlet} from '../src/marketing/provider.mjs';
import {enrichEditorialInput} from '../src/marketing/editorial-learning.mjs';
import {editorialSourceReader} from '../src/marketing/source.mjs';
import plan from '../src/marketing/dec21-review.json' with {type:'json'};
import {social} from '../src/marketing/dec21-recovery.mjs';
import x from '../src/emradar-v3-x.cjs';
test('retained issuer text supersedes interpretations without fetching',async()=>{
 let count=0;
 const read=editorialSourceReader(async()=>{count++;throw Error('offline')});
 const row={id:'r',evidence:[{url:'https://example.org/release',fact:'Debt secured',original_source_passages:['A proposed loan of up to US$125 million.']}]};
 const evidence=await read(row);
 assert.equal(count,0);
 const d=enrichEditorialInput('pitch','',{source_evidence:evidence,record:row,outlet:{fit:'Manufacture a link'}},[]).data;
 assert.doesNotMatch(JSON.stringify(d),/Debt secured|Manufacture/);
 assert.match(JSON.stringify(d),/up to/);
 assert.equal(routineCopy({publisher_profile:{language:'English'},subject:'Loan of US$125 million',body:'Brief.'},evidence).subject,'Loan of up to US$125 million');
});
test('past story and language do not become publisher facts or reviewer rationale',()=>{
 const id=plan.emails[13].id,dirty={name:'Processing Magazine',language:'Portuguese',relationship:{reason:'CONTAMINATED_FIT'},angle:'CONTAMINATED_FIT',fit:'CONTAMINATED_FIT',readership:'CONTAMINATED_FIT'};
 assert.equal(editorialPublisherProfile(id,dirty).language,'English');
 assert.doesNotMatch(JSON.stringify(compactOutlet(id,dirty)),/CONTAMINATED_FIT|Portuguese/);
 const v=enrichEditorialInput('proposal-verification','',{publisher_profile:{proposed_angle:'CONTAMINATED_FIT',proposed_fit:'CONTAMINATED_FIT'},angle:'CONTAMINATED_FIT',fit:'CONTAMINATED_FIT'},[]);assert.doesNotMatch(JSON.stringify(v),/CONTAMINATED_FIT/);
});
test('actual false passes and wrong-language copy require correction',()=>{
 for(const text of ['common sovereign finance framework','fabrication rail','desalination gigawatts','underpin long-duration private debt with future carbon-credit revenues','O governo brasileiro anunciou para criar uma estrutura para empresas e para o setor privado'])
  assert.ok(emailJudgementIssues({body:text,subject:''},[],'English').length,text);
});
for(const item of plan.emails)test(item.publisher+' final copy and four editorial findings',()=>{
 const entries=plan.sources.find(s=>s.id===item.record).entries;
 const claims=item.indices.map(i=>({claim:item.body,quote:entries[i].passages.join(' ')}));
 assert.deepEqual(emailJudgementIssues(item,claims,item.publisher==='Territorio Minero'?'Spanish':'English'),[]);
 assert.equal(item.findings.length,4);
 assert.ok(item.findings.every(x=>x.trim().length>15));
 assert.doesNotMatch(item.subject+' '+item.body,/commercial mechanism|fabrication rail|desalination gigawatts|financing umbrella|underpin long-duration/i);
});
test('separate X copy and graphic retain all discoveries',async()=>{
 const asset=await social({kind:'X',destination_id:'x',visual_brief:{"cards":[{"actors":["African Development Bank Group","Government of Côte d’Ivoire","Government of Burkina Faso","Government of Malawi"],"headline":"AfDB Board approves €182m for Côte d’Ivoire, US$107m for Burkina Faso, and US$30m grant for Malawi fertilizer and agricultural support","id":"africa-fertilizer-crisis-response-2026","location":"Côte d’Ivoire / Burkina Faso / Malawi","status":"CONFIRMED"},{"actors":["Asian Infrastructure Investment Bank","Etihad Development Company","Sharikat Al Khanasri Lil Taqa PSC","National Electric Power Company"],"headline":"AIIB approves US$325m for Mafraq 698.9MW combined-cycle gas power plant with 25-year Jordan PPA","id":"jordan-mafraq-dispatchable-power-2026","location":"Mafraq, Jordan","status":"CONFIRMED"},{"actors":["Midwest Energy Limited","Midwest Advanced Materials","NFTDC","Ministry of Heavy Industries"],"headline":"India’s first commercial NdFeB rare earth magnet plant in Telangana begins trial runs; 500-tpa capacity expands to 5,000 tpa by 2029","id":"india-ndfeb-magnet-manufacturing-2026","location":"Telangana, India","status":"CONFIRMED"},{"actors":["Antofagasta Minerals","Minera Centinela","Government of Chile","Antofagasta plc (LSE:ANTO)"],"headline":"Minera Centinela begins testing with over 90% complete on US$4.4bn Nueva Centinela expansion in Chile","id":"chile-nueva-centinela-commissioning-2026","location":"Antofagasta Region, Chile","status":"CONFIRMED"},{"actors":["Japan Bank for International Cooperation","Japan Invest 6 LLC","GlobalFoundries","JPMorgan Chase","Bank of America","GlobalFoundries (NASDAQ:GFS)","JPMorgan Chase (NYSE:JPM)","Bank of America (NYSE:BAC)"],"headline":"JBIC signs up to US$137m loan with US$412m total co-financing for GlobalFoundries mature-node fab in New York","id":"us-japan-globalfoundries-financing-2026","location":"New York, United States / Japan","status":"FORMING"},{"actors":["MCTI","Embrapii","Casa Civil","prospective research institutions"],"headline":"Brazil announces up to R$120m funding for two Embrapii competence centres in industrial AI and critical minerals through 2030","id":"brazil-industrial-ai-critical-minerals-centres-2026","location":"Brazil","status":"FORMING"},{"actors":["IFC","ACWA Power","Societe de Dessalement Grande Cote","SONES","ACWA Power Company (Tadawul:2082)"],"headline":"IFC proposes up to €200m Sharia-compliant EBL for ACWA’s Senegal Grande Côte desalination; pending approval","id":"senegal-grande-cote-desalination-2026","location":"Grande Côte, Senegal","status":"INVESTIGATE"},{"actors":["IFC","Sustainable Forestry and Restoration LP","BTG Pactual Timberland Investment Group","Banco BTG Pactual (B3:BPAC11)"],"headline":"IFC proposes US$125m loan package for Sustainable Forestry and Restoration LP in Latin America; pending approval","id":"latam-sustainable-forestry-restoration-finance-2026","location":"Brazil / Uruguay","status":"INVESTIGATE"}],"date":"2026-12-21"}});
 x.graphic(asset);
 assert.equal(new Set(asset.visual_brief.cards.map(c=>c.id)).size,8);
 assert.match(asset.body,/equity bridge loan of up to €200m/);
 assert.doesNotMatch(asset.body,/export buyer|received US|expands to 5,000/i);
 assert.match(asset.body,/up to US\$125m/);
 assert.equal(x.tweetPayload(asset,'media').text,asset.body);
});
import {recover21,reviewedCards,revisionId} from '../src/marketing/dec21-recovery.mjs';
import {fingerprint} from '../vendor/emradar-v3-authoritative/clean/workspace.js';
test('read-only receiving mailbox recheck cannot reissue an invitation or attach evidence to changed X',async()=>{
 const state={phase:'PUBLICATION_REVIEW',assets:{x:{fingerprint:'changed'}},editorial_batches:{[revisionId]:{digest:fingerprint(plan),notified:true}}};
 assert.equal(reviewedCards(state),null);
 let checks=0;
 const review={revision_id:revisionId,status:'NOTIFIED',notification_receipt:{provider_id:'example'}};
 const adapter={read:async key=>({value:key===plan.id?state:review})};
 await recover21({workspace:{adapter},access:{issue:()=>assert.fail('duplicate'),update:async(k,f)=>Object.assign(review,f(review))},integration:{inspectOwnerInvitation:async()=>{checks++;return {status:'PASS'};}}});
 assert.equal(checks,1);assert.equal(review.mailbox_confirmation.status,'PASS');
});
