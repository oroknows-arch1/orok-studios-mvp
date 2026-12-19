import plans from './dec17-19-x-assessments.json' with {type:'json'};
import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {passedXCriteria} from './x-criteria.mjs';
import {renderXGraphic} from './x-graphic.mjs';

export function reviewedCopy(plan,old){
  const brief=old.visual_brief;
  if(brief.date!==plan.date||brief.cards.length!==plan.cards.length||!passedXCriteria(plan.criteria))throw Error('X_REVIEW_PLAN_MISMATCH');
  const cards=brief.cards.map((card,i)=>{
    const checked=plan.cards[i];
    if(card.id!==checked.id||!checked.sources.length||checked.sources.some(url=>!url.startsWith('https://')))throw Error('X_REVIEW_SOURCE_MISMATCH');
    return {...card,headline:checked.headline,actors:checked.actors??card.actors};
  });
  const body=plan.cards.map((card,i)=>[cards[i].location+' — '+card.body,...card.sources].join('\n')).join('\n\n');
  return {...old,body,x_media_only:true,visual_brief:{...brief,cards}};
}

export async function returnReviewedX(workspace,access){
  for(const plan of plans){
    try{
      const batchId='x-four-rules-'+plan.date;
      const current=(await workspace.adapter.read(plan.id))?.value;
      if(current?.phase!=='PUBLICATION_REVIEW'||current.decisions?.x||current.deliveries?.x)continue;
      if(!current.editorial_batches?.[batchId]){
        const old=current.assets?.x;
        if(old?.fingerprint!==plan.before||fingerprint(old.asset)!==plan.before)throw Error('X_REVIEW_STALE');
        const revised=reviewedCopy(plan,old.asset);
        const asset={...revised,...await renderXGraphic(revised.visual_brief)};
        workspace.check(current,'x',asset);
        const after=fingerprint(asset);
        await workspace.mutate(plan.id,s=>{
          if(s.editorial_batches?.[batchId])return;
          if(s.phase!=='PUBLICATION_REVIEW'||s.decisions?.x||s.deliveries?.x||s.assets.x.fingerprint!==plan.before)throw Error('X_REVIEW_STALE');
          const at=new Date().toISOString();
          const record={batchId,before:plan.before,after,assessed_fingerprint:after,action:'REVISE',status:'READY',at,
            criteria:plan.criteria,reason:'Image and private copy assessed against all four editorial criteria.',
            sources:[...new Set(plan.cards.flatMap(c=>c.sources))],card_findings:plan.cards.map(({id,headline,body,sources})=>({id,headline,finding:body,sources}))};
          ((s.editorial_versions??={}).x??=[]).push(s.assets.x);
          s.assets.x={asset,fingerprint:after};
          s.editorial_review.x=record;
          ((s.editorial_history??={}).x??=[]).push(record);
          (s.editorial_batches??={})[batchId]={digest:fingerprint(plan),count:1};
          (s.events??=[]).push({type:'X_EDITORIAL_CORRECTION',destination_id:'x',before:plan.before,after,at});
        });
      }
      const live=(await workspace.adapter.read(plan.id)).value;
      if(live.editorial_review?.x?.batchId===batchId&&live.editorial_review.x.after===live.assets.x.fingerprint&&!live.decisions?.x&&!live.deliveries?.x)
        await access.issue(plan.id,{revisionId:batchId});
    }catch(error){console.warn('X_OWNER_REVIEW_RETURN',plan.date,error.message);}
  }
}
