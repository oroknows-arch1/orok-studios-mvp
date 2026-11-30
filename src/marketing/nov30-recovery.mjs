import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';

export const recoveryCampaign='v3-74ea7b42b562454da28fba92b6eee5d0';
export const researchRecords=new Set([
  'malawi-south-weather-radar-infrastructure-2026',
  'togo-local-climate-indicators-directory-2026'
]);
export const mismatchedRoutes=new Map([
  ['web-9e5fe4376ffbfe47cd1c',{
    fingerprint:'be720aa965d68bede5571e9b4c82d8aaa4fcd9d1b9328718b934369409ea8d8f',
    reason:'Frontiers listed this contact for corporate communications and media inquiries. The saved source does not verify an editorial recipient for Frontiers in Public Health.'
  }],
  ['web-9986b7061806fcfb72f7',{
    fingerprint:'a42a65c8394bf7dbf3c67d859825a3e3dc4de7d0250e106a4c480506cae9ff94',
    reason:'The saved contact is the editor of the Journal of Aeronautical History. The proposed outlet was The Aeronautical Journal.'
  }],
  ['web-af41997b9652c10af274',{
    fingerprint:'ba6e6bc186ef734a3d56328b9b23b0428987f927fb41b46500973c5018e9569a',
    reason:'FAO lists this contact for media relations with journalists. The saved source does not verify an outlet accepting article pitches.'
  }],
  ['web-f04bc17ae77480f7f049',{
    fingerprint:'2acefe7bfff3ab904e0f923e64cb26efbd1024fa4eea757a115f5e951ee321c9',
    reason:'The saved source is a financial advisory firm’s general contact page. It does not establish an editorial outlet or recipient.'
  }],
  ['web-4d314a0ef05cf11401b3',{
    fingerprint:'679c67db5dde380dc9cdee53fe44c7552e0c5b7aac144c5dcc0f3ccd2f8175d4',
    reason:'The saved contact belongs to MESMER-EAST LLC, an engineering contractor. It does not verify the proposed trade publication.'
  }],
  ['web-a0e032af490e432d96f2',{
    fingerprint:'c1d9dae2614086c7bc4a70810307e75d3e970e48c5dda23356d1f7f79d353a2b',
    reason:'The saved contact is for an event’s media partnerships. It does not verify a publisher receiving article proposals.'
  }],
]);

const powerSource='https://www.pib.gov.in/PressReleasePage.aspx?PRID=2343436&lang=1&reg=3';
const reviewedCopy=new Map([
  ['web-273168d7fd89b74709fa',{
    fingerprint:'38fce71253cb024da20e4a3b73ca6794a7a2ba1de7181c5bef3394bce7818217',
    reason:'Replace an internal editing note with the complete email, preserving the announced stage.',
    subject:'Article offer: How India’s state power plans could shape storage demand',
    body:`Dear Renewable Watch editorial team,

I’m Sean Walker from EMRADAR. May I send a complimentary, sourced article on how India’s states could translate their new power-planning commitments into decisions about storage?

The Ministry of Power reported that states and union territories agreed to revise their resource adequacy plans within a month and track progress quarterly. The announcements also addressed storage, transmission and overdue payments. The article would trace how those plans might reveal when and where utilities need flexible capacity, and which subsequent filings or procurements would indicate that the commitments are changing investment decisions.

The story would distinguish the conference commitments from filed plans and procurement awards. Would this suit your readers?

Source: ${powerSource}`
  }],
  ['web-14c466ae38a7286ea7d5',{
    fingerprint:'d32e2856f93fddd021b7bbd37bad226b91605608213ee9a70e7602bddbd31254',
    reason:'Remove the unsupported claim of enforceability and the unapproved offer of exclusivity.',
    subject:'Article offer: India’s state power plans and the transmission constraints they could expose',
    body:`Dear Transmission & Distribution World editorial team,

I’m Sean Walker from EMRADAR. May I send a complimentary, sourced article on what India’s new state planning deadlines could reveal about grid capacity?

The Ministry of Power reported that states and union territories agreed to update their resource adequacy plans within a month and track progress quarterly. The proposed article would follow the planning questions for grid operators: where grid reinforcement might be needed, where storage could ease a constraint, and which subsequent filings and investment decisions would show progress. These are announced commitments. The proposals, approvals and implementation that follow remain open questions.

Would that angle fit your readers?

Source: ${powerSource}`
  }]
]);

// Reconcile only the saved versions inspected in this recovery. The workspace
// keeps every previous draft and any owner-authored changes or decisions.
export async function reconcileNov30Review(workspace,prior,email){
  if(prior?.id!==recoveryCampaign||!prior.publisher_assessments||prior.nov30_contact_review)return;
  await workspace.mutate(prior.id,state=>{
    if(state.nov30_contact_review)return;
    const archive={};
    const preserved=[];
    const affectedRecords=new Set();
    const priorAssessments={};
    for(const [id,route] of mismatchedRoutes){
      const outlet=state.destinations.find(item=>item.id===id);
      if(!outlet)continue;
      const entry=state.assets[id];
      if(state.decisions[id]||state.deliveries[id]||(entry&&entry.fingerprint!==route.fingerprint)){
        preserved.push(id);
        continue;
      }
      archive[id]={outlet,entry,draft:state.preparation_drafts?.[id],check:state.asset_editorial_checks?.[id],reason:route.reason};
      delete state.assets[id];
      delete state.preparation_drafts?.[id];
      delete state.asset_editorial_checks?.[id];
      affectedRecords.add(outlet.record_id);
    }
    state.destinations=state.destinations.filter(outlet=>!archive[outlet.id]);
    if(state.editorial_batch?.some(id=>archive[id])){
      state.editorial_batch=state.editorial_batch.filter(id=>!archive[id]);
      if(!state.editorial_batch.length)delete state.editorial_batch;
    }
    for(const recordId of affectedRecords){
      const destination_ids=state.destinations.filter(outlet=>outlet.record_id===recordId).map(outlet=>outlet.id);
      const previous=state.publisher_assessments[recordId];
      priorAssessments[recordId]=previous;
      state.publisher_assessments[recordId]={
        status:destination_ids.length?'MATCHED':'INCOMPLETE',reason:'DIRECTORY_CONTACT_PROOF_CORRECTED',
        method:previous?.method,destination_ids
      };
    }
    const reviewed=[];
    for(const [id,copy] of reviewedCopy){
      const entry=state.assets[id];
      if(!entry||state.decisions[id]||state.deliveries[id]||entry.fingerprint!==copy.fingerprint){
        if(entry)preserved.push(id);
        continue;
      }
      const asset=email({...entry.asset,subject:copy.subject,body:copy.body});
      ((state.editorial_versions??={})[id]??=[]).push(entry);
      state.assets[id]={asset,fingerprint:fingerprint(asset)};
      state.asset_editorial_checks[id]={...state.asset_editorial_checks[id],
        reviewed_fingerprint:state.assets[id].fingerprint,manual_review:true,reason:copy.reason};
      reviewed.push(id);
    }
    const warnings=state.preparation_warnings??=[];
    for(const [destination_id,route] of Object.entries(archive))
      warnings.push({stage:'publisher contact review',destination_id,reason:route.reason});
    for(const destination_id of preserved)
      warnings.push({stage:'publisher contact review',destination_id,reason:'Prior owner activity or a new saved version preserved. This route or wording needs owner review.'});
    state.nov30_contact_review={archive,preserved,reviewed,priorAssessments,at:new Date().toISOString()};
    if(affectedRecords.size)state.preparation_pending=true;
  });
}
