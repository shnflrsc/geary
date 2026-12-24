import { and, eq, or, sql } from 'drizzle-orm';
import { collectHrefsFromJson, collectInternalHrefs } from '#lib/acre-detect';
import { contextualTarget } from '#lib/resource-links';
import { getDb, type DbEnv, type GearyDb } from '#lib/server/db';
import {
  acreIndexState,
  acreUnresolvedReferences,
  articles,
  calendarEvents,
  directoryEntities,
  directoryRecords,
  directoryRelationships,
  documents,
  mapBuildings,
  mapLocations,
} from '#lib/server/db/schema';
import { resourceEntityId } from './sync-references';

type WriteDb = Pick<GearyDb, 'select' | 'insert' | 'delete' | 'update'>;

const ACRE_ID_PREFIX = 'acre:';

function isDerivedReferenceId(id: string) {
  return id.startsWith(ACRE_ID_PREFIX) || id.startsWith('guide-card:');
}

function acreRelationshipId(sourceId: string, targetId: string, section: string) {
  return `${ACRE_ID_PREFIX}${sourceId}:${targetId}:${section}`;
}

async function resolveDirectoryRecord(db: WriteDb, collection: string, record: string) {
  const [identity] = await db.select().from(directoryEntities).where(and(
    eq(directoryEntities.collectionSlug, collection),
    or(eq(directoryEntities.recordId, record), eq(directoryEntities.id, record), eq(directoryEntities.id, `record:${collection}:${record}`)),
  )).limit(1);
  return identity?.id;
}

async function resolveLegacyDirectory(db: WriteDb, id: string) {
  if (id === 'university-documents' || id.startsWith('university-documents:')) {
    const record = id.slice('university-documents:'.length);
    return record ? `document:${record}` : undefined;
  }
  if (id === 'campus-map-directory' || id.startsWith('campus-map-directory:')) {
    const record = id.slice('campus-map-directory:'.length);
    if (!record) return;
    return record.startsWith('park:') || record.startsWith('gate:') || record.startsWith('walkway:')
      ? record
      : (record.includes('::') ? 'location:' : 'building:') + record;
  }
  if (id === 'academic-calendar-ay-2026-2027' || id.startsWith('academic-calendar-ay-2026-2027:')) {
    const record = id.slice('academic-calendar-ay-2026-2027:'.length);
    return record ? `event:${record}` : undefined;
  }
  if (id.includes(':')) {
    const separator = id.indexOf(':');
    return resolveDirectoryRecord(db, id.slice(0, separator), id.slice(separator + 1));
  }
}

export async function resolveReferenceTarget(db: WriteDb, href: string): Promise<{ targetId?: string; section: string; reason?: string }> {
  const ref = contextualTarget(href);
  if (!ref) return { section: '', reason: href.startsWith('/') || /geary\.bulsu\.tools/i.test(href) ? 'unresolvable' : 'external' };
  let targetId = resourceEntityId(href) ?? undefined;
  if (ref.domain === 'directory') {
    targetId = (await resolveLegacyDirectory(db, ref.id)) ?? targetId;
  }
  if (ref.legacy || ref.domain === 'guide') {
    const slug = ref.id;
    const [guide] = await db.select({ id: directoryEntities.id }).from(directoryEntities).where(eq(directoryEntities.id, 'guide:' + slug)).limit(1);
    if (guide) targetId = guide.id;
    else {
      const [document] = await db.select({ slug: documents.slug }).from(documents).where(eq(documents.legacyArticleSlug, slug)).limit(1);
      if (document) targetId = 'document:' + document.slug;
    }
  }
  if (ref.domain === 'directory' && !ref.id.includes(':')) return { section: ref.section, reason: 'skip' };
  if (!targetId || targetId.startsWith('collection:')) return { section: ref.section, reason: 'unresolvable' };
  const [target] = await db.select({ id: directoryEntities.id }).from(directoryEntities).where(eq(directoryEntities.id, targetId)).limit(1);
  if (!target) return { section: ref.section, reason: 'missing-target' };
  return { targetId, section: ref.section };
}

async function loadSourceHrefs(db: WriteDb, entityId: string): Promise<string[] | undefined> {
  const [entity] = await db.select().from(directoryEntities).where(eq(directoryEntities.id, entityId)).limit(1);
  if (!entity) return;
  const hrefs = new Set<string>();
  const add = (values: string[]) => { for (const href of values) hrefs.add(href); };

  if (entity.kind === 'guide') {
    const [guide] = await db.select({ body: articles.body, html: articles.html, sourceUrl: articles.sourceUrl, sourcesJson: articles.sourcesJson })
      .from(articles).where(eq(articles.slug, entity.recordId)).limit(1);
    if (!guide) return;
    add(collectInternalHrefs(guide.body));
    add(collectInternalHrefs(guide.html));
    if (guide.sourceUrl) add(collectInternalHrefs(guide.sourceUrl));
    if (guide.sourcesJson) {
      try { add(collectHrefsFromJson(JSON.parse(guide.sourcesJson))); } catch { /* skip malformed sources */ }
    }
    return [...hrefs];
  }

  if (entity.kind === 'document') {
    const [document] = await db.select().from(documents).where(eq(documents.slug, entity.recordId)).limit(1);
    if (!document) return;
    const parse = (raw: string | null) => { try { return raw ? JSON.parse(raw) : null; } catch { return raw; } };
    add(collectHrefsFromJson({
      resources: parse(document.resourcesJson),
      steps: parse(document.stepsJson),
      faqs: parse(document.faqsJson),
      notices: parse(document.noticesJson),
      issuingOffice: parse(document.issuingOfficeJson),
      sources: parse(document.sourcesJson),
      additionalNotes: document.additionalNotesMarkdown,
    }));
    return [...hrefs];
  }

  if (entity.kind === 'record') {
    const [record] = await db.select({ dataJson: directoryRecords.dataJson }).from(directoryRecords).where(eq(directoryRecords.id, entity.recordId)).limit(1);
    if (!record) return;
    try { add(collectHrefsFromJson(JSON.parse(record.dataJson))); } catch { add(collectInternalHrefs(record.dataJson)); }
    return [...hrefs];
  }

  if (entity.kind === 'location') {
    const [location] = await db.select().from(mapLocations).where(eq(mapLocations.id, entity.recordId)).limit(1);
    if (!location) return;
    let links: unknown = location.linksJson;
    try { links = JSON.parse(location.linksJson); } catch { /* keep raw */ }
    add(collectHrefsFromJson({ notes: location.notes, links }));
    if (location.articleSlug) hrefs.add('/guides/' + location.articleSlug);
    return [...hrefs];
  }

  if (entity.kind === 'building') {
    const [building] = await db.select({ summary: mapBuildings.summary }).from(mapBuildings).where(eq(mapBuildings.id, entity.recordId)).limit(1);
    if (!building) return;
    add(collectInternalHrefs(building.summary));
    return [...hrefs];
  }

  if (entity.kind === 'event') {
    const [event] = await db.select({ id: calendarEvents.id }).from(calendarEvents).where(eq(calendarEvents.id, entity.recordId)).limit(1);
    return event ? [] : undefined;
  }

  return [];
}

async function markState(db: WriteDb, entityId: string, status: 'ok' | 'failed', error?: string) {
  const indexedAt = new Date().toISOString();
  await db.insert(acreIndexState).values({ entityId, status, error: error ?? null, indexedAt })
    .onConflictDoUpdate({ target: acreIndexState.entityId, set: { status, error: error ?? null, indexedAt } });
}

export async function clearAcreState(db: WriteDb, entityId: string) {
  await db.delete(acreUnresolvedReferences).where(eq(acreUnresolvedReferences.sourceId, entityId));
  await db.delete(acreIndexState).where(eq(acreIndexState.entityId, entityId));
}

/** Reconcile derived `references` edges for one resource from its authoritative content. */
export async function indexResource(db: WriteDb, entityId: string) {
  try {
    const hrefs = await loadSourceHrefs(db, entityId);
    if (!hrefs) {
      await clearAcreState(db, entityId);
      return;
    }

    const resolved = new Map<string, { targetId: string; section: string; label: string }>();
    const unresolved: Array<{ href: string; reason: string }> = [];
    for (const href of hrefs) {
      const result = await resolveReferenceTarget(db, href);
      if (result.reason === 'external' || result.reason === 'skip') continue;
      if (!result.targetId) {
        unresolved.push({ href, reason: result.reason ?? 'unresolvable' });
        continue;
      }
      if (result.targetId === entityId) continue;
      const key = result.targetId + '\0' + result.section;
      if (!resolved.has(key)) resolved.set(key, { targetId: result.targetId, section: result.section, label: '' });
    }

    const existing = await db.select().from(directoryRelationships).where(and(
      eq(directoryRelationships.sourceId, entityId),
      eq(directoryRelationships.kind, 'references'),
    ));
    for (const row of existing) {
      if (isDerivedReferenceId(row.id)) await db.delete(directoryRelationships).where(eq(directoryRelationships.id, row.id));
    }
    await db.delete(acreUnresolvedReferences).where(eq(acreUnresolvedReferences.sourceId, entityId));

    for (const item of resolved.values()) {
      await db.insert(directoryRelationships).values({
        id: acreRelationshipId(entityId, item.targetId, item.section),
        kind: 'references',
        sourceId: entityId,
        targetId: item.targetId,
        section: item.section,
        label: item.label,
      }).onConflictDoNothing();
    }
    const indexedAt = new Date().toISOString();
    for (const item of unresolved) {
      await db.insert(acreUnresolvedReferences).values({
        id: crypto.randomUUID(),
        sourceId: entityId,
        href: item.href,
        reason: item.reason,
        indexedAt,
      }).onConflictDoNothing();
    }
    await markState(db, entityId, 'ok');
  } catch (err) {
    await markState(db, entityId, 'failed', err instanceof Error ? err.message : 'Indexing failed');
    throw err;
  }
}

export async function reindexResource(entityId: string, env?: DbEnv) {
  const db = await getDb(env);
  await indexResource(db, entityId);
}

export async function rebuildAcreIndex(env?: DbEnv, existingDb?: GearyDb) {
  const db = existingDb ?? (await getDb(env));
  const entities = await db.select({ id: directoryEntities.id }).from(directoryEntities);
  const seen = new Set(entities.map((entity) => entity.id));
  const failures: Array<{ entityId: string; error: string }> = [];
  for (const entity of entities) {
    try {
      await indexResource(db, entity.id);
    } catch (err) {
      failures.push({ entityId: entity.id, error: err instanceof Error ? err.message : 'Indexing failed' });
    }
  }
  const stale = await db.select({ entityId: acreIndexState.entityId }).from(acreIndexState);
  for (const row of stale) {
    if (!seen.has(row.entityId)) await clearAcreState(db, row.entityId);
  }
  const staleUnresolved = await db.select({ sourceId: acreUnresolvedReferences.sourceId }).from(acreUnresolvedReferences);
  for (const row of staleUnresolved) {
    if (!seen.has(row.sourceId)) await db.delete(acreUnresolvedReferences).where(eq(acreUnresolvedReferences.sourceId, row.sourceId));
  }
  return { indexed: entities.length, failures };
}

export async function loadAcreMonitoring(env?: DbEnv) {
  const db = await getDb(env);
  const [unresolved, failures, unreferenced, counts] = await Promise.all([
    db.select().from(acreUnresolvedReferences).orderBy(acreUnresolvedReferences.sourceId, acreUnresolvedReferences.href),
    db.select().from(acreIndexState).where(eq(acreIndexState.status, 'failed')),
    db.all<{ id: string; kind: string; name: string }>(sql`
      select e.id, e.kind,
        coalesce(a.title, d.name, ce.title, b.name, ml.name, mc.name, mp.name, mg.name, json_extract(dr.data_json,'$.name'), e.id) as name
      from directory_entities e
      left join articles a on e.kind='guide' and a.slug=e.record_id
      left join documents d on e.kind='document' and d.slug=e.record_id
      left join calendar_events ce on e.kind='event' and ce.id=e.record_id
      left join map_buildings b on e.kind='building' and b.id=e.record_id
      left join map_locations ml on e.kind='location' and ml.id=e.record_id
      left join map_colleges mc on e.kind='college' and mc.id=e.record_id
      left join map_parks mp on e.kind='park' and mp.id=cast(e.record_id as integer)
      left join map_gates mg on e.kind='gate' and mg.id=cast(e.record_id as integer)
      left join directory_records dr on e.kind='record' and dr.id=e.record_id
      where not exists (select 1 from directory_relationships r where r.target_id=e.id)
      order by e.kind, name
    `),
    db.get<{ relationships: number; derived: number; unresolved: number; failed: number; unreferenced: number }>(sql`
      select
        (select count(*) from directory_relationships) as relationships,
        (select count(*) from directory_relationships where id like 'acre:%' or id like 'guide-card:%') as derived,
        (select count(*) from acre_unresolved_references) as unresolved,
        (select count(*) from acre_index_state where status='failed') as failed,
        (select count(*) from directory_entities e where not exists (select 1 from directory_relationships r where r.target_id=e.id)) as unreferenced
    `),
  ]);
  return { unresolved, failures, unreferenced, counts };
}

export async function inspectAcreEntity(entityId: string, env?: DbEnv) {
  const db = await getDb(env);
  const relationships = await db.select().from(directoryRelationships).where(or(
    eq(directoryRelationships.sourceId, entityId),
    eq(directoryRelationships.targetId, entityId),
  ));
  const unresolved = await db.select().from(acreUnresolvedReferences).where(eq(acreUnresolvedReferences.sourceId, entityId));
  const [state] = await db.select().from(acreIndexState).where(eq(acreIndexState.entityId, entityId)).limit(1);
  return {
    outgoing: relationships.filter((row) => row.sourceId === entityId),
    incoming: relationships.filter((row) => row.targetId === entityId),
    unresolved,
    state,
  };
}

export function isAcreDerivedRelationship(id: string) {
  return isDerivedReferenceId(id);
}
