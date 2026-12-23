// Owner-authorised, version-bound corrections to the 23 December review only.
const campaignId='v3-e498b3fd8feb05165b383c8c05182f5f';
const batchId='dec23-owner-audit-two-proposals-v1';
const items=[
  {
    "id": "web-7eff5ce400e738f895eb",
    "fingerprint": "e1ec31760aee28371cce195bc45638e0169800bbfe0cfe35505584909a3c06f9",
    "action": "REVISE",
    "changes": {
      "subject": "Brazil’s R$5.5bn renewable-ammonia proposal: from approval to production",
      "body": "Dear Bioenergy Business Editorial Team,\n\nBrazil’s Ministry of Development, Industry, Trade and Services reports that the CZPE approved a R$5.5bn renewable-ammonia proposal. For your readers, I’d investigate what must happen between this approval and commercial production: the project’s renewable-power arrangements, financing, buyer commitments and construction milestones. The article would show how those commitments could make a proposed ammonia plant a viable fuel or feedstock supplier, distinguishing documented progress from expected output.\n\nIf this investigation would be useful to your readers, I would be pleased to provide a sourced article for review.\n\nEMRADAR is an independent research and editorial initiative exploring how changes across emerging markets create new commercial opportunities and real-world consequences.\n\nWe provide original, independently sourced articles free of charge as we build our readership and establish relationships with industry publications. If accepted for publication, we would simply appreciate attribution to EMRADAR and a link to https://emradar.net.\n\nSean Walker\nEMRADAR | Research & Editorial\nSee the change. Live your pattern.\nsean@emradar.net\nemradar.net\n\nThis email is from EMRADAR Research & Editorial. It contains independent analysis based on publicly available information. It is not financial advice. Please consider your own evaluation and due diligence."
    },
    "reason": "Owner-authorised correction: focus on the substantiated R$5.5bn renewable-ammonia proposal; remove speculative classification of other projects.",
    "sources": [
      "https://www.gov.br/mdic/pt-br/assuntos/noticias/2026/dezembro/czpe-aprova-r-5-5-bilhoes-em-novos-investimentos-e-autoriza-instalacao-de-projetos-de-r-202-bilhoes"
    ]
  },
  {
    "id": "web-9532986bdfe06dcb3fc1",
    "fingerprint": "602d304671f352beff8a89f9e03b64ef9ba1384d03d9bf67d3c673049a14bdf2",
    "action": "REVISE",
    "changes": {
      "subject": "Can digitising government procedures cut real business delays?",
      "body": "Dear The Star Editorial Team,\n\nThe Inter-American Development Bank approved US$40m to digitalise at least 200 procedures in 18 municipalities in El Salvador that represent 78% of national investment. I'd examine how this initiative addresses a question relevant to businesses internationally: does moving government procedures online actually shorten the wait for a decision? The article would compare application-to-decision times as procedures become operational, looking at the implications for businesses planning investment, opening facilities or expanding operations. It would distinguish the financing approval from demonstrated reductions in processing time.\n\nIf this investigation would be useful to your readers, I would be pleased to provide a sourced article for review.\n\nEMRADAR is an independent research and editorial initiative exploring how changes across emerging markets create new commercial opportunities and real-world consequences.\n\nWe provide original, independently sourced articles free of charge as we build our readership and establish relationships with industry publications. If accepted for publication, we would simply appreciate attribution to EMRADAR and a link to https://emradar.net.\n\nSean Walker\nEMRADAR | Research & Editorial\nSee the change. Live your pattern.\nsean@emradar.net\nemradar.net\n\nThis email is from EMRADAR Research & Editorial. It contains independent analysis based on publicly available information. It is not financial advice. Please consider your own evaluation and due diligence."
    },
    "reason": "Owner-authorised correction: international business processing relevance, no manufactured Malaysian link.",
    "sources": [
      "https://www.iadb.org/en/news/idb-support-el-salvador-40-million-facilitate-investment-improving-process-efficiency"
    ]
  }
];
export async function applyDec23Corrections({adapter,workspace}){
 const row=await adapter.read(campaignId);
 const state=row?.value;
 if(!state||state.phase!=='PUBLICATION_REVIEW')return {status:'NOT_OPEN'};
 if(state.editorial_batches?.[batchId])return {status:'ALREADY_APPLIED',ready:workspace.readyEmailBatch(state).items.length};
 // Atomic transfer verifies the exact original fingerprints, refuses existing owner
 // decisions or deliveries, preserves version history and rebuilds branded email.
 const updated=await workspace.transferEditorial(campaignId,{batchId,items});
 return {status:'APPLIED',count:items.length,ready:workspace.readyEmailBatch(updated).items.length};
}
