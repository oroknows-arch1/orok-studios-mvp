import {createHash,createPublicKey,verify} from 'node:crypto';

const sha=value=>createHash('sha256').update(value).digest('hex');
export function createSandboxVerifier({publicKey,adapter,now=()=>Date.now()}){
  if(!publicKey)return async()=>false;
  const key=createPublicKey({key:Buffer.from(publicKey,'base64'),format:'der',type:'spki'});
  return async(req,body)=>{
    const timestamp=req.headers['x-emradar-timestamp'],nonce=req.headers['x-emradar-nonce'],signature=req.headers['x-emradar-signature'];
    if(!/^\d{10}$/.test(timestamp??'')||!/^[0-9a-f-]{36}$/i.test(nonce??'')||typeof signature!=='string'||
      Math.abs(now()/1000-Number(timestamp))>300)return false;
    const path=req.url.split('?')[0],canonical=[timestamp,nonce,path,sha(body)].join('\n');
    if(!verify(null,Buffer.from(canonical),key,Buffer.from(signature,'base64')))return false;
    const replayKey='testing-room:machine-nonce:'+nonce;
    return adapter.compareAndSwap(replayKey,null,{used_at:new Date(now()).toISOString(),path});
  };
}
