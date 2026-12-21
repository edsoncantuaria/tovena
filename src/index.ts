import { Hono } from 'hono';
import type { Env } from './env.js';
import { createDb } from './db/client.js';
import { authRoutes } from './routes/auth.js';
import { leadsRoutes } from './routes/leads.js';
import { agentRoutes } from './routes/agent.js';
import { channelRoutes } from './routes/channels.js';
import { webhookRoutes } from './routes/webhooks.js';
import { billingRoutes } from './routes/billing.js';
import { appointmentRoutes } from './routes/appointments.js';
import { exportRoutes } from './routes/exports.js';
import { reportRoutes } from './routes/reports.js';
import { ecosystemRoutes } from './routes/ecosystem.js';
import { ECOSYSTEM_DISCOVERY } from './ecosystem/service.js';
import { handleMcpRpc, type JsonRpcRequest } from './mcp/server.js';
import type { AppVariables } from './auth/middleware.js';

export const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'SAMEORIGIN');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
});

app.get('/health', (c) => c.json({ status: 'ok', service: 'tovena' }));
app.get('/.well-known/ecossistema.json', (c) => c.json(ECOSYSTEM_DISCOVERY));

app.route('/api/auth', authRoutes);
app.route('/api/leads', leadsRoutes);
app.route('/api/agent', agentRoutes);
app.route('/api/channels', channelRoutes);
app.route('/api/webhooks', webhookRoutes);
app.route('/api/billing', billingRoutes);
app.route('/api/appointments', appointmentRoutes);
app.route('/api/export', exportRoutes);
app.route('/api/reports', reportRoutes);
app.route('/api/ecossistema', ecosystemRoutes);

app.post('/mcp', async (c) => {
  const auth = c.req.header('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) {
    return c.json(
      { jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Missing Bearer token.' } },
      401,
    );
  }
  const reqBody = (await c.req.json().catch(() => null)) as JsonRpcRequest | null;
  if (!reqBody || reqBody.jsonrpc !== '2.0' || !reqBody.method) {
    return c.json(
      { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid JSON-RPC request.' } },
      400,
    );
  }
  const db = createDb(c.env.DB);
  const res = await handleMcpRpc(db, token, reqBody);
  return c.json(res.body, res.status as 200 | 400 | 401 | 403);
});

app.get('/widget/:slug.js', (c) => {
  const slug = (c.req.param('slug') ?? '').replace(/[^a-z0-9-]/gi, '');
  const appUrl = (c.env.APP_URL ?? 'https://tovena.edsondev.com.br').replace(/\/$/, '');
  const script = `(() => {
  const endpoint = "${appUrl}/api/channels/public/widget/${slug}/message";
  window.TovenaWidget = { slug: "${slug}", endpoint };
})();`;
  return c.body(script, 200, { 'content-type': 'application/javascript; charset=utf-8' });
});

app.all('/api/*', (c) => c.json({ error: 'Rota não encontrada.' }, 404));

app.get('*', async (c) => {
  if (c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.text('Tovena API', 200);
});

export default app;
