import test from 'node:test';import assert from 'node:assert/strict';
import {createHash,createPrivateKey,createPublicKey,randomUUID,sign} from 'node:crypto';
import {createSandboxVerifier} from '../src/marketing/sandbox-auth.mjs';
const machineIdentity=secret=>{const seed=createHash('sha256').update('emradar-testing-room-production-bridge:v1\0'+secret).digest();
 const privateKey=createPrivateKey({key:Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),seed]),format:'der',type:'pkcs8'});
 return {publicKey:createPublicKey(privateKey).export({format:'der',type:'spki'}).toString('base64'),signRequest(path,body,now){const timestamp=String(Math.floor(now/1000)),nonce=randomUUID();const canonical=[timestamp,nonce,path,createHash('sha256').update(body).digest('hex')].join('\n');return {'x-emradar-timestamp':timestamp,'x-emradar-nonce':nonce,'x-emradar-signature':sign(null,Buffer.from(canonical),privateKey).toString('base64')};}};};
test('accepts one fresh signed request and rejects replay or changed bytes',async()=>{
 const identity=machineIdentity('fixture-password-at-least-24-characters'),rows=new Set();
 const verify=createSandboxVerifier({publicKey:identity.publicKey,adapter:{compareAndSwap:async key=>!rows.has(key)&&(rows.add(key),true)},now:()=>1_800_000_000_000});
 const path='/emradar/v3/sandbox-state/read',body=JSON.stringify({key:'testing-room:test'}),headers=identity.signRequest(path,body,1_800_000_000_000);
 const req={url:path,headers};assert.equal(await verify(req,body),true);assert.equal(await verify(req,body),false);
 const changed={url:path,headers:identity.signRequest(path,body,1_800_000_000_000)};assert.equal(await verify(changed,body+' '),false);
});
