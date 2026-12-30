import { and, eq } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { knowledgeChunks, knowledgeDocs } from '../db/schema.js';
import { newId } from '../lib/crypto.js';
import { chunkDocument } from './chunk.js';
import { retrieveTopK, type IndexedChunk, type RetrievedChunk } from './retrieve.js';

export async function ingestDocument(
  db: Database,
  tenantId: string,
  input: { title: string; kind: string; content: string; isPriceSource: boolean },
): Promise<{ docId: string; chunkCount: number }> {
  const now = new Date().toISOString();
  const docId = newId('doc');

  await db.insert(knowledgeDocs).values({
    id: docId,
    tenantId,
    title: input.title,
    kind: input.kind,
    content: input.content,
    isPriceSource: input.isPriceSource ? 1 : 0,
    usageCount: 0,
    updatedAt: now,
    createdAt: now,
  });

  const chunkCount = await indexChunks(db, tenantId, docId, input, now);
  return { docId, chunkCount };
}

async function indexChunks(
  db: Database,
  tenantId: string,
  docId: string,
  input: { title: string; content: string },
  now: string,
): Promise<number> {
  const chunks = chunkDocument(input.title, input.content);
  for (const chunk of chunks) {
    await db.insert(knowledgeChunks).values({
      id: newId('chk'),
      tenantId,
      docId,
      anchor: chunk.anchor,
      content: chunk.content,
      tokenCount: chunk.tokenCount,
      createdAt: now,
    });
  }
  return chunks.length;
}

/** Atualiza o documento e refaz o índice; devolve false se não for do negócio. */
export async function updateTenantDocument(
  db: Database,
  tenantId: string,
  docId: string,
  input: { title: string; kind: string; content: string; isPriceSource: boolean },
): Promise<boolean> {
  const own = and(eq(knowledgeDocs.id, docId), eq(knowledgeDocs.tenantId, tenantId));
  const existing = await db.select({ id: knowledgeDocs.id }).from(knowledgeDocs).where(own).get();
  if (!existing) return false;
  const now = new Date().toISOString();
  await db
    .update(knowledgeDocs)
    .set({
      title: input.title,
      kind: input.kind,
      content: input.content,
      isPriceSource: input.isPriceSource ? 1 : 0,
      updatedAt: now,
    })
    .where(own);
  await db
    .delete(knowledgeChunks)
    .where(and(eq(knowledgeChunks.docId, docId), eq(knowledgeChunks.tenantId, tenantId)));
  await indexChunks(db, tenantId, docId, input, now);
  return true;
}

export async function searchTenantKnowledge(
  db: Database,
  tenantId: string,
  query: string,
  topK = 3,
): Promise<RetrievedChunk[]> {
  const docs = await db.select().from(knowledgeDocs).where(eq(knowledgeDocs.tenantId, tenantId));
  const chunks = await db
    .select()
    .from(knowledgeChunks)
    .where(eq(knowledgeChunks.tenantId, tenantId));

  const docMap = new Map(docs.map((d) => [d.id, d]));
  const indexed: IndexedChunk[] = [];

  for (const chunk of chunks) {
    const doc = docMap.get(chunk.docId);
    if (!doc) continue;
    indexed.push({
      id: chunk.id,
      docId: doc.id,
      docTitle: doc.title,
      isPriceSource: doc.isPriceSource === 1,
      anchor: chunk.anchor,
      content: chunk.content,
    });
  }

  return retrieveTopK(query, indexed, topK);
}

export async function deleteTenantDocument(
  db: Database,
  tenantId: string,
  docId: string,
): Promise<boolean> {
  const existing = await db
    .select({ id: knowledgeDocs.id })
    .from(knowledgeDocs)
    .where(and(eq(knowledgeDocs.id, docId), eq(knowledgeDocs.tenantId, tenantId)))
    .get();
  if (!existing) return false;
  await db
    .delete(knowledgeChunks)
    .where(and(eq(knowledgeChunks.docId, docId), eq(knowledgeChunks.tenantId, tenantId)));
  await db
    .delete(knowledgeDocs)
    .where(and(eq(knowledgeDocs.id, docId), eq(knowledgeDocs.tenantId, tenantId)));
  return true;
}
