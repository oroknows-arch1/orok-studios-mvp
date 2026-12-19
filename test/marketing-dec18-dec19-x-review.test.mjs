import test from 'node:test';
import assert from 'node:assert/strict';
import {transformDecX} from '../src/marketing/dec18-dec19-x-review.mjs';

const date18=[
 ['papua-lng-fid-2026','Papua LNG original'],
 ['bangladesh-hsia-terminal3-operations-2026','Bangladesh original'],
 ['chile-unified-sectoral-permits-2026','Chile original'],
 ['honduras-gracias-a-dios-minigrids-2026','Honduras original'],
 ['uruguay-hif-paysandu-efuels-2026','Uruguay original'],
 ['etex-nigeria-ukraine-schuldschein-2026','ETEX original'],
 ['ukraine-agroprosperis-risk-sharing-2026','Ukraine original'],
 ['indonesia-masela-fid-window-2026','Masela original']
];
const date19=[
 ['singapore-sembcorp-micron-power-2026','Singapore original'],
 ['brazil-rota-2-julho-concession-2026','Brazil original'],
 ['africa-axian-eaaif-renewables-2026','AXIAN original'],
 ['malawi-agriculture-shock-grant-2026','Malawi original'],
 ['egypt-resilience-reform-loan-2026','Egypt original'],
 ['ecuador-energy-resilience-aiib-2026','Ecuador original'],
 ['bolivia-four-financing-laws-2026','Bolivia original'],
 ['uzbekistan-karakalpak-sement-ebrd-2026','Uzbekistan original']
];
const snippets18=[
 'Despite the active phase of terminal operations commencing on 17 December,',
 'The Inter-American Development Bank has approved funding of $200 million',
 'https://www.iadb.org/en/news-search',
 'https://www.iadb.org/es/noticias',
 'Thanks to Inter-American Development Bank approval of $81.8 million,',
 'https://www.iadb.org/en/news-search',
 'The Agroprosperis Bank facility features a €6.25 million exposure',
 'Indonesia’s energy ministry is pushing for a Final Investment Decision on the Masela gas project by January 2027.'
];
const snippets19=[
 "and Sub-Saharan Africa's solar pipeline financing,",
 "Brazil's ANTT regulatory agency has confirmed Warehouse Infra Rodovias S.A. as the successful bidder for the 306 km-road duplication-inclusive Rota 2 de Julho corridor in Bahia state, with an investment plan of R$14.33 billion over the concession and a bid tariff discount of 19.45%.",
 'https://www.sembcorp.com/sg/news-and-insights/news/2026/sembcorp-to-develop-new-1gw-power-plant-and-supply-micron-with-up-to-700mw-of-electricity/',
 'The Asian Infrastructure Investment Bank approved a US$100 million financing tranche',
 'The European Bank for Reconstruction and Development disclosed a proposed US$27 million secured loan',
 'https://www.ebrd.com/home/work-with-us/projects/psd/57982.html'
];
test('Dec 18 corrects every exact existing card and preserves source archive',()=>{
 const asset={body:snippets18.join(' '),visual_brief:{cards:date18.map(([id,headline])=>({id,headline,status:'FORMING'}))},formation_ids:date18.map(([id])=>id),evidence_ids:date18.map(([id])=>id+':0')};
 const next=transformDecX(asset,'2026-12-18');
 assert.equal(next.visual_brief.cards.length,8);
 assert.equal(next.x_media_only,true);
 assert.match(next.body,/first commercial departure on 16 December/);
 assert.match(next.body,/policy-based loan/);
 assert.match(next.body,/still unsigned/);
 assert.match(next.visual_brief.cards[2].headline,/Approves US\$200m/);
 assert.match(next.visual_brief.cards[6].headline,/Approves Up to €6\.25m/);
 assert.deepEqual(asset.visual_brief.cards[0].headline,'Papua LNG original');
});
test('Dec 19 removes unverified X card, retains all 7 other discoveries, and exposes discrepancy',()=>{
 const asset={body:'Lead '+snippets19.join(' ')+ '\n\nSub-Saharan Africa — Unverified AXIAN details.\n\nOther seven verified stories.',visual_brief:{cards:date19.map(([id,headline])=>({id,headline,status:'FORMING'}))},formation_ids:date19.map(([id])=>id),evidence_ids:date19.map(([id])=>id+':0')};
 const next=transformDecX(asset,'2026-12-19');
 assert.equal(next.visual_brief.cards.length,7);
 assert.equal(next.x_media_only,true);
 assert.ok(!next.formation_ids.includes('africa-axian-eaaif-renewables-2026'));
 assert.ok(!next.evidence_ids.includes('africa-axian-eaaif-renewables-2026:0'));
 assert.doesNotMatch(next.body,/Unverified AXIAN/);
 assert.match(next.body,/R\$14\.33 billion.*R\$23\.4 billion/);
 assert.match(next.body,/Exploratory stage/);
 assert.match(next.visual_brief.cards.at(-1).headline,/Exploratory/);
 assert.equal(asset.visual_brief.cards.length,8);
});
test('mismatched story identities and unknown drafts are not silently rewritten',()=>{
 const asset={body:'Unknown text',visual_brief:{cards:date18.map(([id,headline])=>({id,headline}))}};
 assert.throws(()=>transformDecX(asset,'2026-12-18'),/X_REVIEW_BODY_CONFLICT/);
 assert.throws(()=>transformDecX(asset,'2026-12-17'),/X_REVIEW_DATE_INVALID/);
 assert.throws(()=>transformDecX({...asset,visual_brief:{cards:[]}},'2026-12-18'),/X_REVIEW_CARD_IDENTITY_CHANGED/);
});
