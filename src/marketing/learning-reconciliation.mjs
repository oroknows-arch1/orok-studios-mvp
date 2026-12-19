// These receipts point to the governed source. They record what happened,
// without converting a mail classification or an edit into transferable advice.
export const learningSources = `
  SELECT 'publisher_reply' AS kind, m.id AS source_id, jsonb_build_object(
    'source_table','v3_editorial_mail','source_id',m.id,'observed_at',m.sent_at,
    'signal',m.signal,'classification','candidate','submission_ids',links.ids,
    'assessment',CASE WHEN cardinality(links.ids)=0 THEN 'submission_link_unresolved'
                     ELSE 'linked_by_message_reference' END,
    'follow_up','Reconcile the exact request, submission and later disposition before acting.',
    'content_sha256',encode(sha256(convert_to(jsonb_build_array(m.subject,m.body)::text,'UTF8')),'hex')
  ) AS evidence
  FROM public.v3_editorial_mail m
  CROSS JOIN LATERAL (
    SELECT ARRAY(SELECT o.id FROM public.v3_editorial_mail o
      WHERE o.direction='OUT' AND o.peer=m.peer AND o.message_id=ANY(m.refs)
        AND o.sent_at<=m.sent_at ORDER BY o.sent_at,o.id) AS ids
  ) links
  WHERE m.direction='IN' AND $1::text IS NULL
  UNION ALL
  SELECT events.kind, c.campaign_id||':'||asset.key||':'||encode(sha256(convert_to(entry.value::text,'UTF8')),'hex'),
    jsonb_build_object('source_table','v3_campaign_state','campaign_id',c.campaign_id,
      'asset_id',asset.key,'source_field',events.field,'classification',
      CASE WHEN entry.value->>'status'='HOLD' THEN 'unresolved_action' ELSE 'recorded_outcome' END,
      'outcome',entry.value)
  FROM public.v3_campaign_state c
  CROSS JOIN (VALUES ('editorial_history','editorial_revision'),('owner_revisions','owner_correction')) events(field,kind)
  CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(c.payload->events.field)='object'
    THEN c.payload->events.field ELSE '{}'::jsonb END) asset
  CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(asset.value)='array'
    THEN asset.value ELSE '[]'::jsonb END) entry
  WHERE c.campaign_id=$1 AND c.campaign_id ~ '^v3-[a-f0-9]{32}$'
  UNION ALL
  SELECT CASE WHEN event.value->>'type'='ASSET_REVISED' THEN 'asset_revision' ELSE 'owner_feedback' END,
    c.campaign_id||':'||coalesce(event.value->>'id',encode(sha256(convert_to(event.value::text,'UTF8')),'hex')),
    jsonb_build_object('source_table','v3_campaign_state','campaign_id',c.campaign_id,'source_field','events',
      'classification',CASE WHEN event.value->>'type'='ASSET_REVISED' THEN 'recorded_outcome' ELSE 'candidate' END,
      'outcome',event.value-'previous_decision')
  FROM public.v3_campaign_state c
  CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(c.payload->'events')='array'
    THEN c.payload->'events' ELSE '[]'::jsonb END) event
  WHERE c.campaign_id=$1 AND c.campaign_id ~ '^v3-[a-f0-9]{32}$'
    AND (event.value->>'type'='ASSET_REVISED' OR (event.value->>'type'='OWNER_ASSET_DECISION'
      AND coalesce(btrim(event.value->>'feedback'),'')<>''))
`;

export async function reconcileLearningEvidence(pool,campaignId=null) {
  const {rows} = await pool.query(`
    WITH sources AS (${learningSources}), saved AS (
      INSERT INTO public.v3_campaign_state (campaign_id, version, payload, updated_at)
      SELECT DISTINCT 'testing-room:learning:production:'||kind||':'||source_id, 1,
        jsonb_build_object('kind',kind,'source_id',source_id,'evidence',evidence),now()
      FROM sources
      ON CONFLICT (campaign_id) DO UPDATE SET payload=excluded.payload,
        version=v3_campaign_state.version+1,updated_at=excluded.updated_at
      WHERE v3_campaign_state.payload IS DISTINCT FROM excluded.payload
      RETURNING payload->>'kind' AS kind
    )
    SELECT kind,count(*)::integer AS changed FROM saved GROUP BY kind ORDER BY kind
  `,[campaignId]);
  return rows;
}
