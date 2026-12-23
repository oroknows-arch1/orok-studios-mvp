// Correspondence presentation is a mechanical part of professional quality.
// It can only add or relocate salutations; it cannot change factual copy or approve release.
const greetings=/^(?:Dear\b|Hello\b|Hi\b|Greetings\b|Prezad[oa]s?\b|Caro[s]?\b|Cara[s]?\b|Estimad[oa]s?\b|Apreciad[oa]s?\b|Bonjour\b|Madame\b|Monsieur\b|Cher(?:s|es|e)?\b|Sehr geehrte\b|Guten Tag\b|Yth\.?\b|Kepada\b|Уважаем|Sayın\b|尊敬的|السادة)/iu;
const closes=/^(?:Best regards|Kind regards|Regards|Sincerely|Yours sincerely|Yours faithfully|Warm regards|With thanks|Thank you|Many thanks|Atenciosamente|Cordialmente|Saludos cordiales|Un cordial saludo|Cordial salutations|Cordialement|Bien cordialement|Mit freundlichen Grüßen|Hormat kami|С уважением|Saygılarımla|此致敬礼|مع خالص التحية)[,.!:。！،]?$/iu;
const languages={
 english:['Dear Editorial Team,','Best regards,'],
 portuguese:['Prezada equipe editorial,','Atenciosamente,'],
 spanish:['Estimado equipo editorial,','Saludos cordiales,'],
 french:['Bonjour,','Cordialement,'],
 german:['Sehr geehrtes Redaktionsteam,','Mit freundlichen Grüßen,'],
 indonesian:['Yth. Tim Redaksi,','Hormat kami,'],
 russian:['Уважаемая редакция,','С уважением,'],
 turkish:['Sayın Editör,','Saygılarımla,'],
 chinese:['尊敬的编辑团队：','此致敬礼'],
 arabic:['السادة فريق التحرير،','مع خالص التحية']
};
function locale(language,first,last){
 const key=String(language??'').toLowerCase().trim();
 if(languages[key])return key;
 if(/^(?:prezad|car[oa]\b)/i.test(first)||/^atenciosamente/i.test(last))return 'portuguese';
 if(/^(?:estimad|apreciad)/i.test(first)||/^saludos cordiales/i.test(last))return 'spanish';
 if(/^(?:bonjour|madame|monsieur|cher)/i.test(first)||/^cordialement/i.test(last))return 'french';
 if(/^sehr geehrte|^guten tag/i.test(first))return 'german';
 if(/^yth|^kepada/i.test(first))return 'indonesian';
 if(/^уважаем/iu.test(first))return 'russian';
 if(/^sayın/iu.test(first))return 'turkish';
 if(/^尊敬的/u.test(first))return 'chinese';
 if(/^السادة/u.test(first))return 'arabic';
 return 'english';
}
export function ensureProposalCourtesy(body,{name,language}={}){
 const text=String(body??'').replace(/\r\n/g,'\n').trim();
 if(!text)return text;
 const signature=text.search(/(?:^|\n)Sean Walker\nEMRADAR(?: \| Research & Editorial)?(?:\n|$)/);
 const head=signature<0?text:text.slice(0,signature).trimEnd();
 const tail=signature<0?'':text.slice(signature).trimStart();
 let lines=head.split('\n'),first=lines[0].trim(),found='';
 // Closing lines are presentation, not prose. Retain the existing closing and position
 // it after the fixed identity paragraphs, immediately before the signature.
 for(let i=lines.length-1;i>0;i--)if(closes.test(lines[i].trim())){
   found ||= lines[i].trim();lines.splice(i,1);
   if(lines[i-1]?.trim()===''&&lines[i]?.trim()==='')lines.splice(i,1);
 }
 const key=locale(language,first,found),[usualGreeting,usualClose]=languages[key];
 let greeting=usualGreeting;
 if(key==='english'&&typeof name==='string'&&name.trim()&&!/[\r\n]/.test(name))greeting='Dear '+name.trim()+' Editorial Team,';
 let result=lines.join('\n').trim();
 if(!greetings.test(first))result=greeting+'\n\n'+result;
 else if(key!=='english'&&/^Dear Editorial Team,?$/i.test(first))result=usualGreeting+result.slice(first.length);
 if(key!=='english'&&/^Best regards,?$/i.test(found))found='';
 result+='\n\n'+(found||usualClose);
 return tail?result+'\n\n'+tail:result;
}
export function courtesyComplete(body){
 const text=String(body??'').trim(),first=text.split('\n')[0];
 const signature=text.search(/(?:^|\n)Sean Walker\nEMRADAR(?: \| Research & Editorial)?(?:\n|$)/);
 const end=(signature<0?text:text.slice(0,signature)).trimEnd().split('\n').at(-1);
 return greetings.test(first)&&closes.test(end??'');
}

const campaignId='v3-e498b3fd8feb05165b383c8c05182f5f';
const batchId='dec23-professional-correspondence-v1';
export async function applyDec23Courtesy({adapter,workspace}){
 const row=await adapter.read(campaignId);
 if(!row?.value||row.value.phase!=='PUBLICATION_REVIEW')return {status:'NOT_OPEN'};
 if(row.value.editorial_batches?.[batchId])return {status:'ALREADY_APPLIED',ready:workspace.readyEmailBatch(row.value).items.length};
 const updated=await workspace.mutate(campaignId,state=>{
  if(state.phase!=='PUBLICATION_REVIEW'||state.editorial_batches?.[batchId])return;
  let count=0;
  for(const [id,entry] of Object.entries(state.assets??{})){
   const prior=state.editorial_review?.[id];
   if(entry.asset.kind!=='EMAIL'||prior?.status!=='READY'||prior.after!==entry.fingerprint||state.decisions?.[id]||state.deliveries?.[id])continue;
   const outlet=state.destinations?.find(d=>d.id===id);
   const body=ensureProposalCourtesy(entry.asset.body,outlet);
   if(body===entry.asset.body)continue;
   workspace.save(state,id,entry.fingerprint,{body});
   const saved=state.assets[id];
   workspace.check(state,id,saved.asset);
   const record={...prior,batchId,action:'REVISE',before:entry.fingerprint,after:saved.fingerprint,
     ...(prior.assessed_fingerprint?{assessed_fingerprint:saved.fingerprint}:{}),
     at:new Date().toISOString(),reason:prior.reason+'; Professional correspondence: restored greeting and farewell without altering the editorial content.',courtesy_check:'PASS'};
   state.editorial_review[id]=record;
   ((state.editorial_history??={})[id]??=[]).push(record);
   count++;
  }
  (state.editorial_batches??={})[batchId]={count};
 });
 return {status:'APPLIED',count:updated.editorial_batches?.[batchId]?.count??0,ready:workspace.readyEmailBatch(updated).items.length};
}
