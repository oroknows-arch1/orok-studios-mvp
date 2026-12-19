import {applyFindings} from '../../vendor/emradar-v3-authoritative/clean/research.js';
import {fingerprint,Workspace} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {prepare} from '../../vendor/emradar-v3-authoritative/clean/prepare.js';

// Negative controls stay in the isolated proof inputs, never the live lesson library.
function channelFixture(options){
 const controls=['EMAIL','X'].map(channel=>({id:'proof-'+channel,channel,kind:'inferred_lesson',
   subjects:['BENPRO'],stages:['writing'],guidance:'Channel selection control',observed_at:'2026-12-20'}));
 return {...options,catalog:[...controls,...(options?.catalog??[])]};
}
export async function verifyRevisionLearning({workspace, lessonOptions}) {
  const lessonId = 'benpro-financing-scope';
  const oldBody = 'The entire BENPRO programme is financed through the US$116 million package.';
  const newBody = 'The US$116 million package combines AfDB and Mattei Plan financing. The US$206 million programme also includes separate OPEC Fund co-financing.';
  const controls = [
    {id:'relevant', theme:'BENPRO Benguela electrification', body:oldBody},
    {id:'unrelated', theme:'Commercial olive oil packaging', body:'This packaging change is provisional.'}
  ];
  for (const control of controls) {
    const campaignId = 'testing-room:learning:production:revision-proof-channels-v2:' + control.id;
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
        lessonOptions:channelFixture(lessonOptions),read:async()=>{throw Error('UNEXPECTED_PROOF_NETWORK_READ');},
        ask:async (_kind,_instruction,input)=>{
          const ids=(input.editorial_lessons??[]).map(l=>l.id);
          if(ids.includes('proof-X')||ids.includes('proof-EMAIL')!==(control.id==='relevant'))throw Error('PROPOSAL_LESSON_ISOLATION_FAILED');
          const matched=ids.includes(lessonId);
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
      channel:'EMAIL',lesson_id:lessonId,applied:endorsed,before:revision.before,after:revision.after,provider_calls:0}));
  }
}

export async function verifyXPreparationLearning({workspace,lessonOptions,graphic}) {
  const id='testing-room:learning:production:x-graphic-proof-channels-v2';
  const lessonId='benpro-financing-scope';
  const adapter={
    async read(key){
      const row=await workspace.adapter.read(key);
      return row?{version:row.version,value:row.value.outcome}:null;
    },
    compareAndSwap:(key,version,outcome)=>workspace.adapter.compareAndSwap(key,version,{kind:'controlled_x_preparation_proof',outcome})
  };
  const isolated=new Workspace({...workspace,adapter});
  const headline='Benguela finance comes in layers';
  const commentary='Watch how AfDB and Mattei Plan financing fits within a larger programme with separate OPEC Fund co-financing.';
  const record={id:'benguela-proof',theme:'BENPRO electricity',location:'Benguela, Angola',status:'APPROVED',
    evidence:[{id:'proof-source',fact:'US$116 million forms part of a US$206 million programme.',
      url:'https://www.afdb.org/en/news-and-events/press-releases/afdb-approves-us116-million-loan-bring-electricity-99099'}],
    causal_chain:{connected_companies_and_tickers:['AfDB','OPEC Fund']}};
  const unrelated={...record,id:'unrelated-proof',theme:'Commercial olive oil packaging',location:'Portugal'};
  const scan={snapshot_date:'2026-12-07',source_key:'controlled-x-learning-proof'};
  await prepare({publication:{id,scan,document:{records:[record,unrelated]}},adapter,workspace:isolated,
    email:asset=>asset,graphic,lessonOptions:channelFixture(lessonOptions),
    findOutlet:async()=>({status:'NO_FIT',reason:'Isolated X proof',destinations:[]}),
    ask:async (kind,_instruction,inputs)=>{
      const ids=(inputs[0].editorial_lessons?.writing??[]).map(l=>l.id);
      if(ids.includes('proof-EMAIL')||!ids.includes('proof-X')||_instruction.includes('Investigate the event'))throw Error('X_LESSON_ISOLATION_FAILED');
      if(kind!=='x-editorial'||!inputs[0].editorial_lessons?.writing.some(item=>item.id===lessonId)||
        inputs[1].editorial_lessons?.writing.some(item=>item.id===lessonId))throw Error('X_PROOF_RETRIEVAL_MISMATCH');
      return {lead:'Financing packages can cover different parts of a programme.',follow:'Follow EMRADAR for implementation updates.',
        stories:[{id:record.id,headline,commentary,sources:['proof-source']}],
        lesson_applications:[{record_id:record.id,lesson_id:lessonId,field:'headline',text:headline},
          {record_id:record.id,lesson_id:lessonId,field:'commentary',text:commentary}]};
    }});
  const {version,value}=await adapter.read(id);
  const {asset,fingerprint:savedFingerprint}=value.assets.x??{};
  const learning=value.asset_editorial_checks?.x?.editorial_learning;
  if(!asset||savedFingerprint!==fingerprint(asset)||learning?.saved_fingerprint!==savedFingerprint||
    !learning.applications.some(item=>item.lesson_id===lessonId&&item.verification==='EXACT_SAVED_TEXT')||
    !learning.applications.some(item=>item.lesson_id===lessonId&&item.graphic_sha256===asset.visual_sha256)||
    Object.keys(value.decisions).length||Object.keys(value.deliveries).length)throw Error('X_PROOF_READBACK_MISMATCH');
  console.info('MARKETING_X_LEARNING_PROOF',JSON.stringify({id,version,channel:'X',lessonId,savedFingerprint,
    graphicSha256:asset.visual_sha256,provider_calls:0}));
}
