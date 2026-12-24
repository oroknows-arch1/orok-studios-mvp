import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {renderXGraphic} from './x-graphic.mjs';
import {passedXCriteria} from './x-criteria.mjs';
export const plan={
  "campaign_id": "v3-767372c286cb3d28ed7e0016319bbd10",
  "before": "96ced557d2244b8df7bad882d213c6941e7bd72d0de8423057be166ac14be4f4",
  "date": "2026-12-24",
  "intro": "Eight developments across Australia, Europe, Latin America, North America, Africa and Southeast Asia: LNG shipments, medicines regulation, nuclear financing, logistics studies, solar financing, battery-storage incentives, budget support and regional grid planning.",
  "cards": [
    {
      "id": "scarborough-japan-lng-first-cargo",
      "body": "Western Australia; Japan — On 23 December, Woodside reported that Scarborough’s first LNG cargo left the Pluto facility aboard Kool Glacier, bound for Japan. The project is designed for up to 8 million tonnes a year: about 5 million through Pluto Train 2 and up to 3 million through Train 1 after modifications expected in the first half of 2027. JOGMEC supports Japanese participation through equity financing and loan guarantees. First shipment is confirmed; arrival and full-rate production are not.",
      "headline": "Scarborough ships first LNG cargo bound for Japan; up to 8 Mtpa design capacity",
      "sources": [
        "https://www.sec.gov/Archives/edgar/data/844551/000119312526507305/d198756dex991.htm",
        "https://www.jogmec.go.jp/english/news/release/release_00471.html"
      ],
      "actors": [
        "Woodside",
        "JERA",
        "LNG Japan",
        "JOGMEC"
      ],
      "retained_summary": "Woodside’s 23 Dec filing confirms cargo departure for Japan, up to 8 Mtpa design output, approximately 5 Mtpa from Train 2 and up to 3 Mtpa after Train 1 changes expected H1 2027. JOGMEC confirms its equity/guarantee support."
    },
    {
      "id": "eu-pharma-supply-rule-transition",
      "body": "European Union — New EU pharmaceutical legislation entered into force on 23 December 2026; most provisions apply from December 2028. EMA says the reform will reduce scientific assessment times from 210 to 180 days and streamline committee structures. Certain provisions apply immediately, including regulatory sandboxes, new antimicrobial incentives and stronger medicine-shortage measures.",
      "headline": "EU medicines reform enters force; most provisions apply from December 2028",
      "sources": [
        "https://health.ec.europa.eu/medicinal-products/new-eu-pharmaceutical-legislation-2026_en",
        "https://www.ema.europa.eu/en/news/ema-welcomes-publication-new-eu-pharmaceutical-legislation"
      ],
      "actors": [
        "European Commission",
        "EMA",
        "national regulators"
      ],
      "retained_summary": "Commission dates entry into force 23 Dec 2026 and general application Dec 2028; EMA confirms 210 to 180 day scientific assessment and immediate provisions."
    },
    {
      "id": "dukovany-two-unit-financing-mechanism",
      "body": "Czechia; South Korea — The European Commission cleared Czech state aid for two planned 976 MW Dukovany nuclear units on 22 December. The package comprises a low-interest state loan, a 40-year two-way electricity price support mechanism and conditional risk sharing. Czechia says the clearance enables activation of the state loan and the project has a turnkey contract with KHNP. The decision is financing-framework approval, not confirmation of construction or disbursement.",
      "headline": "EU clears Czech aid for two planned 976 MW Dukovany reactors; 40-year price mechanism",
      "sources": [
        "https://ec.europa.eu/commission/presscorner/detail/en/ip_26_2891",
        "https://mpo.gov.cz/cz/rozcestnik/pro-media/tiskove-zpravy/cesko-uspelo-v-bruselu--evropska-komise-schvalila-podporu-vystavby-dvou-novych-jadernych-bloku-v-dukovanech--295729/"
      ],
      "actors": [
        "European Commission",
        "Czech state",
        "EDU II",
        "ČEZ",
        "KHNP"
      ],
      "retained_summary": "Commission indexed official release confirms two 976 MW units, low-interest loan, two-way 40-year CfD and conditional risk sharing. Czech ministry confirms loan can now be activated, and turnkey contract with KHNP."
    },
    {
      "id": "galapagos-ppp-biosecurity-logistics",
      "body": "Ecuador; Galápagos — Ecuador and CAF are structuring a public-private partnership to improve mainland-to-island supply chains and biosecurity. The ALG–Durán & Osorio consortium signed a contract on 26 November for 18 months of feasibility and transaction studies. Ecuador’s ministry gives US$315 million as the reference investment estimate; a competition for the private partner would follow structuring, not precede it.",
      "headline": "Ecuador starts Galápagos logistics PPP studies; US$315m reference estimate",
      "sources": [
        "https://www.caf.com/es/actualidad/noticias/caf-y-el-gobierno-de-ecuador-impulsan-la-modernizacion-del-sistema-logistico-y-de-abastecimiento-de-las-galapagos/",
        "https://www.mit.gob.ec/galapagos-tendra-un-nuevo-sistema-de-abastecimiento-arrancan-los-estudios-del-proyecto-de-usd-315-millones/"
      ],
      "actors": [
        "Ecuador Ministry of Infrastructure and Technology",
        "CAF",
        "MCDF",
        "ALG–Durán & Osorio"
      ],
      "retained_summary": "CAF indexed announcement confirms signed 26 Nov contract and 18-month consultancy; ministry confirms US$315m reference estimate, feasibility then private-partner tender."
    },
    {
      "id": "east-java-hijaunesia-solar-storage-close",
      "body": "Indonesia — Vena Energy and PLN Indonesia Power announced financial close and groundbreaking for the Hijaunesia Pasuruan project on 17 December. Vena describes 129 MWp of solar PV plus battery storage, backed by approximately US$80 million in debt from ADB and AIIB with Mizuho Bank and Société Générale participating. The earlier AIIB project record describes 100 MW of solar capacity; Vena’s 129 MWp figure is explicitly peak PV capacity, not battery capacity. Vena estimates annual generation equivalent to about 120,000 households’ electricity needs once operational.",
      "headline": "East Java solar project reaches financial close: 129 MWp PV plus storage; ~US$80m debt",
      "sources": [
        "https://venagroup.com/vena-group-advances-indonesias-green-energy-transition-with-129-mwp-solar-project/",
        "https://aiib.org/en/projects/details/2025/approved/indonesia-proyek-hijaunesia-staple-financing-pasuruan-100-mw-solar-pv-project.html"
      ],
      "actors": [
        "Vena Energy",
        "PLN Indonesia Power",
        "ADB",
        "AIIB",
        "Mizuho Bank",
        "Société Générale"
      ],
      "retained_summary": "Vena 17 Dec announcement confirms 129 MWp PV plus storage, approximately US$80m facility and groundbreaking; AIIB's earlier 100 MW record uses a different capacity description. No battery capacity or actual generation claimed."
    },
    {
      "id": "new-jersey-storage-incentive-price-signal",
      "body": "United States; New Jersey — NJBPU approved incentives for five proposed battery projects totalling 810 MW on 16 December, bringing cumulative awards to 1,165 MW toward the state’s 2,000 MW goal for 2030. NJBPU estimates US$471.3–572.8 million in gross lifetime capacity savings for ratepayers. The incentive payments are to come from existing funds once projects are completed; no new rate increase is needed to fund those incentives. The awards are not operating capacity.",
      "headline": "New Jersey awards incentives for 810 MW of storage; 1,165 MW awarded to date",
      "sources": [
        "https://nj.gov/bpu/newsroom/2026/approved/20261216.html"
      ],
      "actors": [
        "New Jersey Board of Public Utilities",
        "PJM"
      ],
      "retained_summary": "NJBPU confirms five projects, 810 MW second-round incentives, 1,165 MW total awards, 2,000 MW by 2030, gross capacity savings $471.3–572.8m; incentives funded from existing charge after completion."
    },
    {
      "id": "guinea-fertiliser-electricity-budget-support",
      "body": "Guinea — The African Development Bank Group announced US$40.23 million in emergency budget support on 22 December, approved by its board on 16 December. The programme supports subsidised fertiliser distribution, agricultural input supply, electricity-sector governance and financial viability, and the national electronic public procurement platform TELEMO. These are programme objectives, not completed reforms.",
      "headline": "AfDB approves US$40.23m Guinea budget support for energy and agriculture",
      "sources": [
        "https://www.afdb.org/fr/news-and-events/guinee-groupe-banque-africaine-developpement-99594"
      ],
      "actors": [
        "Guinea government",
        "African Development Bank Group",
        "African Development Fund",
        "Transition Support Facility"
      ],
      "retained_summary": "AfDB French original indexed announcement confirms US$40.23m approved 16 Dec, 22 Dec announcement, fertiliser distribution, electricity-sector governance and financial viability, and TELEMO."
    },
    {
      "id": "asean-power-grid-bankability-gap",
      "body": "Southeast Asia — On 23 December the ASEAN Centre for Energy published updated ASEAN Power Grid interconnection profiles, prepared with HAPUA Working Group 2. The report records priority cross-border projects and emerging initiatives at different preparation, feasibility, financing and implementation stages. Publication of the profiles is confirmed; it does not establish new commitments or construction for individual links.",
      "headline": "ASEAN publishes updated cross-border power interconnection project profiles",
      "sources": [
        "https://aseanenergy.org/publications/asean-power-grid-apg-interconnections-project-profiles-update-2026"
      ],
      "actors": [
        "ASEAN Centre for Energy",
        "HAPUA Working Group 2"
      ],
      "retained_summary": "ACE 23 Dec publication explicitly identifies priority cross-border projects and regional initiatives across preparation, feasibility, financing and implementation; prepared with HAPUA Working Group 2."
    }
  ],
  "criteria": {
    "accuracy": {
      "status": "PASS",
      "reason": "All eight claims checked against original issuer disclosures; shipment vs arrival, regulatory transition, financing vs construction, reference estimates, MWp, gross estimated savings, and planning vs delivery distinguished."
    },
    "substantiation": {
      "status": "PASS",
      "reason": "All eight findings trace to retained issuer links and source text. Commission, CAF and AfDB official indexed originals read in search; Czech ministry and Ecuador ministry corroborate the first two. AfDB full indexed original supports budget support, date and measures."
    },
    "originality": {
      "status": "PASS",
      "reason": "Original concise fact-led summaries, no synthetic commercial claims or unsupported consequences."
    },
    "professional_publication_quality": {
      "status": "PASS",
      "reason": "Eight accurate aligned headlines and source-linked paragraphs, readable opening covering all regions, no repeated closing, British/Australian spelling and explicit units."
    }
  }
};
const batchId='dec24-x-original-source-correction-v1';
export function transformDec24X(asset){
 if(asset.kind!=='X'||asset.visual_brief?.date!==plan.date||asset.visual_brief.cards.length!==8||
  JSON.stringify(asset.formation_ids)!==JSON.stringify(plan.cards.map(x=>x.id))||
  !passedXCriteria(plan.criteria))throw Error('DEC24_X_PLAN_MISMATCH');
 const cards=asset.visual_brief.cards.map((card,i)=>{
  const checked=plan.cards[i];
  if(card.id!==checked.id||!checked.sources.length||checked.sources.some(url=>!url.startsWith('https://')))throw Error('DEC24_X_CARD_IDENTITY_CHANGED');
  return {...card,headline:checked.headline,actors:checked.actors};
 });
 const body=[plan.intro,...plan.cards.map(card=>[card.body,...card.sources].join('\n'))].join('\n\n');
 return {...asset,body,visual_brief:{...asset.visual_brief,cards}};
}
export async function correctDec24X(workspace){
 const row=await workspace.adapter.read(plan.campaign_id),state=row?.value;
 if(state?.editorial_batches?.[batchId])return {status:'ALREADY_CORRECTED'};
 const old=state?.assets?.x;
 if(state?.phase!=='PUBLICATION_REVIEW'||state.scan?.snapshot_date!==plan.date||old?.fingerprint!==plan.before||
  fingerprint(old.asset)!==plan.before||state.decisions?.x||state.deliveries?.x)return {status:'NOT_ELIGIBLE'};
 const revised=transformDec24X(old.asset);
 const graphic=await renderXGraphic(revised.visual_brief);
 if(!graphic.visual_sha256||graphic.visual_sha256===old.asset.visual_sha256)throw Error('DEC24_X_GRAPHIC_UNCHANGED');
 const asset={...revised,...graphic};
 workspace.check(state,'x',asset);
 const after=fingerprint(asset);
 await workspace.mutate(plan.campaign_id,s=>{
  if(s.editorial_batches?.[batchId])return;
  if(s.phase!=='PUBLICATION_REVIEW'||s.assets?.x?.fingerprint!==plan.before||
   fingerprint(s.assets.x.asset)!==plan.before||s.decisions?.x||s.deliveries?.x)throw Error('DEC24_X_STALE_ASSET');
  const at=new Date().toISOString();
  const claims=plan.cards.map(c=>({id:c.id+':0',quote:c.retained_summary,claim:c.body,url:c.sources[0],evidence_kind:'retained_summary_crosschecked_against_original_source'}));
  const headline_checks=plan.cards.map(c=>({id:c.id,headline:c.headline,evidence_id:c.id+':0',quote:c.retained_summary,status:'VERIFIED',reason:'Retained evidence cross-checked against the source links; figures, qualifiers and stage preserved.'}));
  const record={batchId,before:plan.before,after,assessed_fingerprint:after,action:'REVISE',status:'READY',at,criteria:plan.criteria,claims,headline_checks,
   reason:'Eight X discoveries independently checked and revised against original announcements and retained evidence; corrected copy and graphic are matched. Owner posting approval outstanding.',
   sources:[...new Set(plan.cards.flatMap(c=>c.sources))],card_findings:plan.cards.map(({id,headline,body,sources})=>({id,headline,finding:body,sources}))};
  ((s.editorial_versions??={}).x??=[]).push(structuredClone(s.assets.x));
  s.assets.x={asset,fingerprint:after};s.editorial_review.x=record;
  ((s.editorial_history??={}).x??=[]).push(record);
  (s.editorial_batches??={})[batchId]={digest:fingerprint(plan),count:1};
  (s.events??=[]).push({type:'X_EDITORIAL_CORRECTION',destination_id:'x',before:plan.before,after,at,authority:'EDITORIAL_NOT_OWNER'});
 });
 return {status:'CORRECTED',cards:8,fingerprint:after,visual_sha256:graphic.visual_sha256};
}
