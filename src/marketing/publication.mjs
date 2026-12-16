import {createHash} from 'node:crypto';
import {fetchPublication as fetchPinned,scannerOrigin,publicationRecordValid,releaseAttestationValid} from '../../vendor/emradar-v3-authoritative/clean/intake.js';

const date='2026-12-16';
const archiveUrl=scannerOrigin+'/data/checkpoints/discovery-'+date+'.json';
const publicationUrl=scannerOrigin+'/verification/publication-'+date+'.json';
const releaseUrl=scannerOrigin+'/verification/downstream-release-attestation-'+date+'.json';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

// Only this release attests SHA-256 over a line-terminated export and Git identity
// over the raw file. Bind all three exact hosted files, never trim or rewrite JSON.
export async function fetchPublication(day,fetcher=fetch){
  if(day!==date)return fetchPinned(day,fetcher);
  const files=new Map();
  try{
    return await fetchPinned(day,async(url,options)=>{
      const response=await fetcher(url,options);
      if(!response.ok)return response;
      return {ok:true,arrayBuffer:async()=>{
        const bytes=await response.arrayBuffer();
        files.set(url,Buffer.from(bytes));
        return bytes;
      }};
    });
  }catch(error){
    if(error.message!=='SIGNED_PUBLICATION_MISMATCH'||files.size!==3)throw error;
    const raw=files.get(archiveUrl),pub=files.get(publicationUrl),att=files.get(releaseUrl);
    const hash=sha(raw);
    if(hash!=='b8f641d4d5274f02a6ad9bd0a433a8dc8a2748d309b6073148daab18e47bf51e'||
       sha(pub)!=='68469d27ec9c613f1571e1a78bc6811275fcd3c8eb482b7809307ac781142808'||
       sha(att)!=='8840d8f1ed97d13845c087fef97aecdeac04f608b5889367af052a65c3a16cd2')throw error;
    const publication=JSON.parse(pub),release=JSON.parse(att);
    const exportHash=bytes=>createHash('sha256').update(bytes).update('\n').digest('hex');
    const identity={snapshotDate:date,expectedSha256:exportHash(raw),archiveUrl,releaseAttestation:release,modern:true};
    const blob=createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
    if(!releaseAttestationValid(release,identity)||!publicationRecordValid(publication,identity)||
       release.campaign_authority.resume_allowed!==true||blob!==publication.source_blob_sha||
       blob!==release.source_blob_sha||!release.gate_basis.publication.includes('SHA-256 '+exportHash(pub)+'.'))throw error;
    const document=JSON.parse(raw);
    if(document.snapshot_date!==date||document.publication_state!=='PUBLISHED'||!Array.isArray(document.records))throw error;
    const source_key=date+':'+hash;
    return {id:'v3-'+sha(source_key).slice(0,32),document,scan:{snapshot_date:date,source_key,
      artifact_sha256:hash,archiveUrl,publication_verified:true,source_blob_sha:blob,
      attested_export_sha256:identity.expectedSha256,publication_sha256:sha(pub),release_sha256:sha(att),
      release_campaign_id:release.campaign_authority.campaign_id}};
  }
}
