interface FakePayment {
  invoiceId: string;
  status: string;
  cents: number;
}

/** Dublê do Mercado Pago para os testes: guarda as preferências criadas e responde consultas de pagamento. */
export function fakeMercadoPago() {
  const preferences: Array<{ invoiceId: string; cents: number; installments: number }> = [];
  const payments = new Map<string, FakePayment>();

  const fetchDouble = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    );
    if (url.pathname === '/checkout/preferences' && init?.method === 'POST') {
      const body = JSON.parse(String(init.body)) as {
        external_reference: string;
        items: Array<{ unit_price: number }>;
        payment_methods: { installments: number };
      };
      preferences.push({
        invoiceId: body.external_reference,
        cents: Math.round((body.items[0]?.unit_price ?? 0) * 100),
        installments: body.payment_methods.installments,
      });
      const id = `pref_${preferences.length}`;
      return Response.json({ id, init_point: `https://mp.test/checkout/${id}` });
    }
    const match = /^\/v1\/payments\/(.+)$/.exec(url.pathname);
    const payment = match?.[1] ? payments.get(match[1]) : undefined;
    if (payment) {
      return Response.json({
        external_reference: payment.invoiceId,
        status: payment.status,
        transaction_amount: payment.cents / 100,
      });
    }
    return new Response('not found', { status: 404 });
  };

  return { fetch: fetchDouble, preferences, payments };
}
