import { Hono } from 'hono';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { createDb } from '../db/client.js';
import { knowledgeDocs, mcpTokens, tenants } from '../db/schema.js';
import type { Env } from '../env.js';
import { requireAuth, type AppVariables } from '../auth/middleware.js';
import { agentConfigSchema, knowledgeDocSchema } from '../lib/validation.js';
import { deleteTenantDocument, ingestDocument, updateTenantDocument } from '../rag/ingest.js';
import { ALLOWED_MCP_TOOLS, issueMcpToken, type McpToolName } from '../mcp/server.js';

export const agentRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

agentRoutes.use('*', requireAuth);

agentRoutes.get('/config', async (c) => {
  const session = c.get('session');
  const db = createDb(c.env.DB);
  const tenant = await db.select().from(tenants).where(eq(tenants.id, session.tenantId)).get();
  if (!tenant) return c.json({ error: 'Negócio não encontrado.' }, 404);

  const docs = await db
    .select()
    .from(knowledgeDocs)
    .where(eq(knowledgeDocs.tenantId, session.tenantId))
    .orderBy(desc(knowledgeDocs.updatedAt));

  const tokens = await db
    .select({
      id: mcpTokens.id,
      name: mcpTokens.name,
      allowedToolsJson: mcpTokens.allowedToolsJson,
      createdAt: mcpTokens.createdAt,
    })
    .from(mcpTokens)
    .where(and(eq(mcpTokens.tenantId, session.tenantId), isNull(mcpTokens.revokedAt)))
    .orderBy(desc(mcpTokens.createdAt));

  return c.json({
    config: {
      agentName: tenant.agentName,
      locale: tenant.locale,
      agentTone: tenant.agentTone,
      openingHours: tenant.openingHours,
      followupHours: tenant.followupHours,
      minConfidence: tenant.minConfidence,
      collectAfterHours: tenant.collectAfterHours === 1,
    },
    documents: docs,
    mcpTokens: tokens.map((t) => ({
      id: t.id,
      name: t.name,
      allowedTools: JSON.parse(t.allowedToolsJson) as string[],
      createdAt: t.createdAt,
    })),
  });
});

agentRoutes.put('/config', async (c) => {
  const session = c.get('session');
  const body = await c.req.json().catch(() => null);
  const parsed = agentConfigSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Configuração inválida.' }, 400);
  }

  const db = createDb(c.env.DB);
  await db
    .update(tenants)
    .set({
      agentName: parsed.data.agentName,
      locale: parsed.data.locale,
      agentTone: parsed.data.agentTone,
      openingHours: parsed.data.openingHours,
      followupHours: parsed.data.followupHours,
      minConfidence: parsed.data.minConfidence,
      collectAfterHours: parsed.data.collectAfterHours ? 1 : 0,
    })
    .where(eq(tenants.id, session.tenantId));

  return c.json({ ok: true, config: parsed.data });
});

agentRoutes.post('/knowledge', async (c) => {
  const session = c.get('session');
  const body = await c.req.json().catch(() => null);
  const parsed = knowledgeDocSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Documento inválido.' }, 400);
  }

  const db = createDb(c.env.DB);
  const result = await ingestDocument(db, session.tenantId, parsed.data);
  const doc = await db.select().from(knowledgeDocs).where(eq(knowledgeDocs.id, result.docId)).get();
  return c.json({ document: doc, chunkCount: result.chunkCount }, 201);
});

agentRoutes.put('/knowledge/:docId', async (c) => {
  const session = c.get('session');
  const docId = c.req.param('docId');
  const body = await c.req.json().catch(() => null);
  const parsed = knowledgeDocSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Documento inválido.' }, 400);
  }
  const db = createDb(c.env.DB);
  const ok = await updateTenantDocument(db, session.tenantId, docId, parsed.data);
  if (!ok) return c.json({ error: 'Documento não encontrado.' }, 404);
  const doc = await db.select().from(knowledgeDocs).where(eq(knowledgeDocs.id, docId)).get();
  return c.json({ document: doc });
});

agentRoutes.delete('/knowledge/:docId', async (c) => {
  const session = c.get('session');
  const docId = c.req.param('docId');
  const db = createDb(c.env.DB);
  const ok = await deleteTenantDocument(db, session.tenantId, docId);
  if (!ok) return c.json({ error: 'Documento não encontrado.' }, 404);
  return c.json({ ok: true });
});

const createTokenSchema = z.object({
  name: z.string().trim().min(2).max(80),
  allowedTools: z.array(z.enum(ALLOWED_MCP_TOOLS)).min(1).optional(),
});

agentRoutes.post('/mcp-tokens', async (c) => {
  const session = c.get('session');
  const body = await c.req.json().catch(() => null);
  const parsed = createTokenSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }, 400);
  }

  const db = createDb(c.env.DB);
  const issued = await issueMcpToken(
    db,
    session.tenantId,
    parsed.data.name,
    parsed.data.allowedTools as McpToolName[] | undefined,
  );
  return c.json(issued, 201);
});

agentRoutes.delete('/mcp-tokens/:id', async (c) => {
  const session = c.get('session');
  const id = c.req.param('id');
  const db = createDb(c.env.DB);
  await db
    .update(mcpTokens)
    .set({ revokedAt: new Date().toISOString() })
    .where(and(eq(mcpTokens.id, id), eq(mcpTokens.tenantId, session.tenantId)));
  return c.json({ ok: true });
});
