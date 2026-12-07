import {applyFindings} from '../../vendor/emradar-v3-authoritative/clean/research.js';
import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';

export async function verifyRevisionLearning({workspace, lessonOptions}) {
  const lessonId = 'benpro-financing-scope';
  const oldBody = 'The entire BENPRO programme is financed through the US$116 million package.';
  const newBody = 'The US$116 million package combines AfDB and Mattei Plan financing. The US$206 million programme also includes separate OPEC Fund co-financing.';
  const controls = [
    {id:'relevant', theme:'BENPRO Benguela electrification', body:oldBody},
    {id:'unrelated', theme:'Commercial olive oil packaging', body:'This packaging change is provisional.'}
  ];
  for (const control of controls) {
    const campaignId = 'testing-room:learning:production:revision-proof-v1:' + control.id;
    const asset = workspace.formatEmail({kind:'EMAIL',destination_id:'fixture',subject:control.theme,body:control.body,
      review_status:'READY',formation_ids:['fixture-record']});
    const expected = fingerprint(asset);
    const initial = {kind:'controlled_revision_proof',id:campaignId,phase:'PUBLICATION_REVIEW',
      assets:{fixture:{asset,fingerprint:expected}},decisions:{},deliveries:{},
      editorial_review:{fixture:{status:'HOLD'}},
      preparation_input:{document:{records:[{id:'fixture-record',theme:control.theme,evidence:[]}]}}};
    await workspace.adapter.compareAndSwap(campaignId,null,initial);
    const prior = await workspace.adapter.read(campaignId);
    if (!prior?.value.owner_revisions?.fixture?.length) {
      await applyFindings({workspace,campaignId,id:'fixture',expected,kind:'REVISE',requestId:campaignId,
        findings:'Compare the scope of financing with the total programme in this controlled example.',
        lessonOptions,read:async()=>{throw Error('UNEXPECTED_PROOF_NETWORK_READ');},
        ask:async (_kind,_instruction,input)=>{
          const matched=input.editorial_lessons?.some(lesson=>lesson.id===lessonId);
          if (matched !== true && control.id==='relevant') throw Error('PROOF_RELEVANT_GUIDANCE_MISSING');
          if (matched && control.id==='unrelated') throw Error('PROOF_IRRELEVANT_GUIDANCE_SELECTED');
          return {body:matched?newBody:control.body,summary:'Deterministic revision fixture',facts:[],
            ...(matched?{lesson_applications:[{lesson_id:lessonId,field:'body',before:oldBody,after:newBody}]}:{})};
        }});
    }
    const saved = await workspace.adapter.read(campaignId);
    const {value} = saved;
    const revision = value.owner_revisions?.fixture?.at(-1);
    const relevant = control.id==='relevant';
    const final = value.assets.fixture;
    const endorsed = revision?.editorial_learning?.applications.some(item=>item.lesson_id===lessonId);
    if (!revision || revision.before!==expected || revision.after!==final.fingerprint ||
      final.fingerprint!==fingerprint(final.asset) || endorsed!==relevant ||
      final.asset.body!==workspace.formatEmail({...asset,body:relevant?newBody:control.body}).body ||
      (revision.before!==revision.after)!==relevant || value.editorial_review.fixture.status!=='HOLD' ||
      Object.keys(value.decisions).length || Object.keys(value.deliveries).length) throw Error('PROOF_READBACK_MISMATCH');
    console.info('MARKETING_REVISION_LEARNING_PROOF',JSON.stringify({campaignId,version:saved.version,
      lesson_id:lessonId,applied:endorsed,before:revision.before,after:revision.after,provider_calls:0}));
  }
}
