import {Workspace} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';

export const criteria=['accuracy','substantiation','originality','professional_publication_quality'];
export const xInstructions='Assess accuracy (exact facts and transaction stages), substantiation (attributable support for each claim), originality (an independent EMRADAR comparison, implication or question visible in the output), and professional publication quality (clear, readable, finished standalone image and clean accompanying copy). Preserve supported content. Keep speculation clearly labelled. For image-only publication the reader sees only the graphic.';
export function passedXCriteria(findings){
  return criteria.every(key=>findings?.[key]?.status==='PASS'&&typeof findings[key].reason==='string'&&findings[key].reason.trim().length>0);
}

// All production workspace writes, including dated revision scripts and editorial transfers.
export class MarketingWorkspace extends Workspace {
  mutate(id,change){
    return super.mutate(id,state=>{
      const previous=state.editorial_review?.x;
      const before=state.assets?.x?.fingerprint;
      const oldRecord=JSON.stringify(previous);
      change(state);
      const record=state.editorial_review?.x;
      const after=state.assets?.x?.fingerprint;
      if(record?.status==='READY'&&before!==after&&JSON.stringify(record)===oldRecord){
        state.editorial_review.x={status:'HOLD',pending:true,after,reason:'Revised X package awaits editorial assessment.'};
        return;
      }
      if(record?.status==='READY'&&(before!==after||JSON.stringify(record)!==oldRecord)
        &&(record.after!==after||record.assessed_fingerprint!==after||!passedXCriteria(record.criteria))){
        throw Error('X_FOUR_CRITERIA_REQUIRED');
      }
    });
  }
}
