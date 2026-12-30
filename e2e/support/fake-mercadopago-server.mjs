import { createServer } from 'node:http';

const port = Number(process.env.FAKE_MP_PORT ?? 18792);
const preferences = new Map();

function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
  if (url.pathname === '/health') return json(res, 200, { ok: true });

  if (req.method === 'POST' && url.pathname === '/checkout/preferences') {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      const body = JSON.parse(raw);
      const id = `pref_${preferences.size + 1}`;
      preferences.set(id, {
        externalReference: body.external_reference,
        cents: Math.round(body.items[0].unit_price * 100),
      });
      json(res, 201, { id, init_point: `http://127.0.0.1:${port}/pay/${id}` });
    });
    return;
  }

  if (url.pathname.startsWith('/pay/')) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(
      '<title>Checkout do provedor</title><h1>Checkout do provedor (dublê de testes)</h1>',
    );
  }

  const payment = /^\/v1\/payments\/(.+)$/.exec(url.pathname);
  const pref = payment ? preferences.get(payment[1]) : undefined;
  if (pref) {
    return json(res, 200, {
      external_reference: pref.externalReference,
      status: 'approved',
      transaction_amount: pref.cents / 100,
    });
  }
  return json(res, 404, { error: 'not found' });
}).listen(port, '127.0.0.1');
