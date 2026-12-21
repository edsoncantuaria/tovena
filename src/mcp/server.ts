import { and, eq, isNull } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { appointments, leads, mcpTokens } from '../db/schema.js';
import { newId, randomToken, sha256Hex } from '../lib/crypto.js';
import { searchTenantKnowledge } from '../rag/ingest.js';

export const ALLOWED_MCP_TOOLS = ['list_leads', 'get_agenda', 'search_knowledge'] as const;
export type McpToolName = (typeof ALLOWED_MCP_TOOLS)[number];

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string };
}

export async function issueMcpToken(
  db: Database,
  tenantId: string,
  name: string,
  allowedTools: McpToolName[] = [...ALLOWED_MCP_TOOLS],
): Promise<{ id: string; rawToken: string; allowedTools: McpToolName[] }> {
  const id = newId('mcp');
  const rawToken = `tovena_mcp_${randomToken(24)}`;
  const tokenHash = await sha256Hex(rawToken);
  await db.insert(mcpTokens).values({
    id,
    tenantId,
    name: name.trim() || 'Cliente MCP',
    tokenHash,
    allowedToolsJson: JSON.stringify(allowedTools),
    createdAt: new Date().toISOString(),
  });
  return { id, rawToken, allowedTools };
}

export async function handleMcpRpc(
  db: Database,
  bearerToken: string,
  req: JsonRpcRequest,
): Promise<{ status: number; body: JsonRpcResponse }> {
  const tokenHash = await sha256Hex(bearerToken);
  const tokenRow = await db
    .select()
    .from(mcpTokens)
    .where(and(eq(mcpTokens.tokenHash, tokenHash), isNull(mcpTokens.revokedAt)))
    .get();

  if (!tokenRow) {
    return {
      status: 401,
      body: {
        jsonrpc: '2.0',
        id: req.id,
        error: { code: -32001, message: 'Unauthorized MCP token.' },
      },
    };
  }

  const allowed = JSON.parse(tokenRow.allowedToolsJson) as string[];

  if (req.method === 'tools/list') {
    return {
      status: 200,
      body: {
        jsonrpc: '2.0',
        id: req.id,
        result: {
          tools: ALLOWED_MCP_TOOLS.filter((t) => allowed.includes(t)).map((name) => ({
            name,
            description: describeMcpTool(name),
          })),
        },
      },
    };
  }

  if (req.method !== 'tools/call') {
    return {
      status: 400,
      body: {
        jsonrpc: '2.0',
        id: req.id,
        error: { code: -32601, message: `Method not found: ${req.method}` },
      },
    };
  }

  const toolName = typeof req.params?.name === 'string' ? req.params.name : '';
  const args = (req.params?.arguments as Record<string, unknown> | undefined) ?? {};

  if (!ALLOWED_MCP_TOOLS.includes(toolName as McpToolName) || !allowed.includes(toolName)) {
    return {
      status: 403,
      body: {
        jsonrpc: '2.0',
        id: req.id,
        error: { code: -32003, message: `Tool not allowed by token allowlist: ${toolName}` },
      },
    };
  }

  if (toolName === 'list_leads') {
    const rows = await db.select().from(leads).where(eq(leads.tenantId, tokenRow.tenantId));
    const stageFilter = typeof args.stage === 'string' ? args.stage : null;
    const items = stageFilter ? rows.filter((r) => r.stage === stageFilter) : rows;
    return { status: 200, body: { jsonrpc: '2.0', id: req.id, result: { leads: items } } };
  }

  if (toolName === 'get_agenda') {
    const rows = await db
      .select()
      .from(appointments)
      .where(
        and(eq(appointments.tenantId, tokenRow.tenantId), eq(appointments.status, 'confirmed')),
      );
    return { status: 200, body: { jsonrpc: '2.0', id: req.id, result: { appointments: rows } } };
  }

  const query = typeof args.query === 'string' ? args.query : '';
  const hits = await searchTenantKnowledge(db, tokenRow.tenantId, query, 3);
  return { status: 200, body: { jsonrpc: '2.0', id: req.id, result: { hits } } };
}

function describeMcpTool(name: McpToolName): string {
  if (name === 'list_leads') return 'List leads in the authenticated business funnel.';
  if (name === 'get_agenda') return 'List confirmed appointments for the authenticated business.';
  return 'Search the authenticated business knowledge base with citations.';
}
