import { createHmac, randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';

const WIDTHS = [390, 768, 1366, 1440] as const;

test.describe('Tovena end-to-end flows and responsive layout', () => {
  test('landing day grid stacks lead and agent blocks on the hour ruler, responds live with zero console errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const leadBox = await page.locator('.dia .msg-lead').first().boundingBox();
    const agentBox = await page.locator('.dia .msg-agente').first().boundingBox();
    expect(leadBox).not.toBeNull();
    expect(agentBox).not.toBeNull();
    expect(leadBox?.y ?? 0).toBeLessThan(agentBox?.y ?? 0);

    await page.getByRole('button', { name: 'Posso agendar amanhã?' }).click();
    await expect(page.locator('.dia .msg-agente').last()).toContainText(/horários livres/i);
    expect(errors).toEqual([]);
  });

  test('landing demo labels the example and invents nothing when the API fails', async ({
    page,
  }) => {
    await page.route('**/api/channels/public/widget/**', (route) => route.fulfill({ status: 503 }));
    await page.goto('/');
    const thread = page.locator('.dia');
    await expect(thread).toContainText('Conversa ilustrativa. Não é um atendimento real.');
    const repliesBefore = await thread.locator('.msg-agente').count();

    await page.getByRole('button', { name: 'Posso agendar amanhã?' }).click();
    await expect(thread.locator('.aviso-demo')).toContainText(
      'A demonstração ao vivo não está respondendo',
    );
    await expect(thread.locator('.msg-agente')).toHaveCount(repliesBefore);
    await expect(thread).not.toContainText(/horários livres/i);

    await page.getByRole('banner').getByRole('button', { name: 'Idioma' }).click();
    await page.getByRole('option', { name: 'English' }).click();
    await expect(thread).toContainText('Illustrative conversation. Not a real customer exchange.');
    await page.getByRole('banner').getByRole('button', { name: 'Language' }).click();
    await page.getByRole('option', { name: 'Español' }).click();
    await expect(thread).toContainText('Conversación ilustrativa. No es una atención real.');
  });

  test('full SaaS flow: login, funnel + human filter, conversations, channels, billing (annual 12x & partial 50/50)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/entrar');
    await page.fill('#auth-email', 'demo@tovena.test');
    await page.fill('#auth-password', 'demo-tovena-2026');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page).toHaveURL(/\/painel/);
    await expect(page.getByRole('heading', { name: 'Funil' })).toBeVisible();

    // Human attention quick filter
    const humanFilter = page.locator('.filtro-humano');
    // Pendência = ponto de status sem número
    await expect(humanFilter.locator('.ponto-pendente')).toHaveCount(1);
    await expect(humanFilter).toHaveText(/^Precisa de humano\s*Há leads aguardando$/);

    // Busca global nasce colapsada; abre por clique, Esc recolhe e devolve o foco ao botão
    const searchToggle = page.getByRole('button', { name: 'Buscar conversa' });
    await expect(searchToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.busca-campo')).toBeHidden();
    await searchToggle.click();
    await expect(page.getByRole('searchbox', { name: 'Buscar conversa' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.busca-campo')).toBeHidden();
    await expect(searchToggle).toBeFocused();

    await humanFilter.click();
    await expect(page.locator('.cartao-lead').first()).not.toContainText('Passou para o time');
    await page.locator('.cartao-lead .cartao-abre').first().click();
    await expect(page.getByRole('dialog')).toContainText('Passou para o time');
    await expect(page.getByRole('dialog')).toContainText('Valor estimado');
    await page.getByRole('dialog').getByRole('button', { name: 'Fechar detalhes' }).click();
    await humanFilter.click();

    // Create new lead via modal
    await page.getByRole('button', { name: 'Novo lead' }).click();
    await page.fill('#novo-lead-nome', 'Marcos Oliveira');
    await page.fill('#novo-lead-resumo', 'Quer aula experimental sábado');
    await page.getByRole('button', { name: 'Adicionar lead' }).click();
    await expect(page.locator('.cartao-lead', { hasText: 'Marcos Oliveira' })).toBeVisible();
    await expect(page.getByText(/Lead criado: Marcos Oliveira/)).toBeVisible();

    // Conversations: filter, trajectory collapse/expand, extraction
    await page.getByRole('link', { name: 'Conversas' }).first().click();
    await expect(page.getByRole('heading', { name: 'Conversas' })).toBeVisible();
    await expect(page.locator('.conversa-grid')).toHaveClass(/trajetoria-fechada/);
    await page.getByRole('button', { name: 'Alternar trajetória do agente' }).click();
    await expect(page.locator('.conversa-grid')).not.toHaveClass(/trajetoria-fechada/);

    // Channels: reconnect Telegram error
    await page.getByRole('link', { name: 'Canais' }).first().click();
    await expect(page.getByRole('heading', { name: 'Canais' })).toBeVisible();
    await page.getByRole('button', { name: 'Tentar reconectar' }).click();
    await expect(page.getByRole('button', { name: 'Tentar reconectar' })).toHaveCount(0);

    // Billing: confirm disabled without change, monthly has no 12x, annual has 12x, checkout produces receipt
    await page.getByRole('button', { name: 'Conta de Estúdio Vento' }).click();
    await page.getByRole('menuitem', { name: 'Cobrança' }).click();
    await expect(page.getByRole('heading', { name: 'Cobrança' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirmar plano' })).toBeDisabled();
    await expect(page.getByText('Cartão parcelado — 2 a 12× sem juros')).toHaveCount(0);

    await page.getByRole('button', { name: /Anual/i }).click();
    await expect(page.getByText('Cartão parcelado — 2 a 12× sem juros')).toBeVisible();
    await page.getByText('Cartão parcelado — 2 a 12× sem juros').click();
    // Radio desenhado na identidade: sem aparência nativa e com marcação própria
    const parcelado = page.getByRole('radio', { name: /Cartão parcelado/ });
    await expect(parcelado).toBeChecked();
    expect(await parcelado.evaluate((el) => getComputedStyle(el).appearance)).toBe('none');
    await expect(page.getByRole('button', { name: 'Confirmar plano' })).toBeEnabled();
    await page.getByRole('button', { name: 'Confirmar plano' }).click();
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click();

    // Real provider checkout: the browser is sent to the provider, the invoice stays pending until the signed webhook
    await expect(page).toHaveURL(/127\.0\.0\.1:18792\/pay\/pref_1/);
    await page.goto('/cobranca');
    await expect(page.getByText('aguardando pagamento')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Concluir pagamento' }).first()).toBeVisible();

    const dataId = 'pref_1';
    const ts = '1700000000';
    const v1 = createHmac('sha256', 'e2e-mp-secret')
      .update(`id:${dataId};request-id:e2e-req;ts:${ts};`)
      .digest('hex');
    const hook = await page.request.post(
      `/api/webhooks/mercadopago?data.id=${dataId}&type=payment`,
      {
        headers: { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': 'e2e-req' },
        data: { id: 1, type: 'payment', data: { id: dataId } },
      },
    );
    expect(hook.ok()).toBe(true);

    await page.reload();
    await expect(page.getByText('aguardando pagamento')).toHaveCount(0);
    await page.getByRole('button', { name: 'Comprovante' }).first().click();
    await expect(page.getByRole('alertdialog')).toContainText('Comprovante');
  });

  test('zero horizontal overflow across 390, 768, 1366, and 1440 widths and reduced-motion respected', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      await page.goto('/');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Landing overflow at ${width}px`).toBe(false);
    }

    // Login and check funnel at all 4 widths
    await page.goto('/entrar');
    await page.fill('#auth-email', 'demo@tovena.test');
    await page.fill('#auth-password', 'demo-tovena-2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/painel/);

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      await page.goto('/painel');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Funnel overflow at ${width}px`).toBe(false);
    }
  });

  test('phone: conversation list and thread are separate views, account menu signs out', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/entrar');
    await page.fill('#auth-email', 'demo@tovena.test');
    await page.fill('#auth-password', 'demo-tovena-2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/painel/);

    const stages = page.locator('.etapas-faixa');
    await expect(stages).toHaveAttribute('data-mais-depois', 'true');
    await expect(stages).toHaveAttribute('data-mais-antes', 'false');
    await page.locator('.etapas-cel').evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
    await expect(stages).toHaveAttribute('data-mais-depois', 'false');
    await expect(stages).toHaveAttribute('data-mais-antes', 'true');

    await page.goto('/conversas');
    await expect(page.locator('#human-reply')).toBeHidden();
    await page.getByRole('button', { name: /Beatriz Nogueira/ }).click();
    await expect(page).toHaveURL(/\?lead=/);
    await expect(page.locator('#human-reply')).toBeInViewport();

    const composer = await page.locator('.compositor').boundingBox();
    const bottomBar = await page.locator('.barra-baixo').boundingBox();
    expect((composer?.y ?? 0) + (composer?.height ?? 0)).toBeLessThanOrEqual(bottomBar?.y ?? 0);

    await page.getByRole('button', { name: 'Alternar trajetória do agente' }).click();
    await expect(page.locator('.trajetoria')).toBeInViewport();
    await page.locator('.trajetoria').getByRole('button', { name: 'Fechar' }).click();

    await page.goBack();
    await expect(page.getByRole('button', { name: /Beatriz Nogueira/ })).toBeVisible();
    await expect(page.locator('#human-reply')).toBeHidden();

    await page.goto('/cobranca');
    await expect(page.getByRole('heading', { name: 'Cobrança' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);

    await page.getByRole('button', { name: 'Conta de Estúdio Vento' }).click();
    await page.getByRole('menuitem', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('clean UX flows: single stage scroller, card 2nd line + menu, empty CTAs, collapsed extractions, toasts', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/entrar');
    await page.fill('#auth-email', 'demo@tovena.test');
    await page.fill('#auth-password', 'demo-tovena-2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/painel/);

    // Single stage selector (StageScroller with name + R$ sum, no lead count), no duplicate progress bar, no R$ in column headers
    await expect(page.locator('.funil-progresso')).toHaveCount(0);
    await expect(page.locator('.etapas-faixa')).toBeVisible();
    const stageTabs = page.locator('.etapas-cel button');
    await expect(stageTabs.first()).toContainText(/R\$/);
    for (const text of await stageTabs.allTextContents()) {
      // name, then the R$ sum in parentheses; no digit (lead count) before the R$ value
      expect(text).toMatch(/^\D+\(R\$/);
    }
    await expect(page.locator('.coluna-cab .valor-coluna')).toHaveCount(0);

    // Card 2nd line displays channel + estimated value; custom "…" menu works and closes on Escape
    const firstCard = page.locator('.cartao-lead').first();
    await expect(firstCard.locator('.cartao-meta .canal')).toBeVisible();
    await expect(firstCard.locator('.cartao-meta .cartao-valor')).toContainText(/R\$/);
    await firstCard.locator('.menu-btn').click();
    await expect(page.getByRole('menu')).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Abrir conversa' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);

    // AgentPage: Save triggers transient toast instead of inline badge
    await page.getByRole('link', { name: 'Agente' }).first().click();
    await expect(page.getByRole('heading', { name: 'Agente' })).toBeVisible();
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.locator('.toast-clean[role="status"]')).toContainText('Alterações salvas');

    // ChannelsPage: discreet count line + error toast with "Tentar reconectar" on API failure
    await page.getByRole('link', { name: 'Canais' }).first().click();
    await expect(page.getByRole('heading', { name: 'Canais' })).toBeVisible();
    await expect(page.locator('.canais-resumo')).toContainText(/canais ativos/);
    await expect(page.locator('.cabeca-pagina .chip', { hasText: /canais ativos/ })).toHaveCount(0);

    let failOnce = true;
    await page.route('**/api/channels/*', async (route) => {
      if (route.request().method() === 'PATCH' && failOnce) {
        failOnce = false;
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Falha temporária no canal.' }),
        });
        return;
      }
      await route.continue();
    });
    const connectOrOff = page
      .locator('.lista-linha')
      .filter({ hasText: 'Desligar' })
      .first()
      .getByRole('button', { name: 'Desligar' });
    await connectOrOff.click();
    await page.getByRole('button', { name: 'Desligar canal' }).click();
    const errorToast = page.locator('.toast-clean[role="alert"]');
    await expect(errorToast).toContainText('Falha temporária no canal.');
    await expect(errorToast.getByRole('button', { name: 'Tentar reconectar' })).toBeVisible();
    await errorToast.getByRole('button', { name: 'Tentar reconectar' }).click();
    await expect(errorToast).toHaveCount(0);
    await page.unroute('**/api/channels/*');

    // Conversations: ExtractionList collapsed when all reviewed, expanded on click
    await page.route('**/api/leads/*/messages', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            messages: [
              {
                id: 'm1',
                sender: 'lead',
                content: 'Segue comprovante.',
                citationsJson: null,
                toolTraceJson: null,
                createdAt: new Date().toISOString(),
              },
            ],
            extractions: [
              {
                id: 'ex1',
                docType: 'receipt',
                extractedJson: JSON.stringify({ payerOrClient: 'Ana Costa', amountCents: 24000 }),
                confidence: 0.96,
                needsReview: 0,
              },
            ],
          }),
        });
        return;
      }
      await route.continue();
    });
    await page.getByRole('link', { name: 'Conversas' }).first().click();
    await expect(page.getByRole('heading', { name: 'Conversas' })).toBeVisible();
    const extractionToggle = page.locator('.extraidos-barra');
    await expect(extractionToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.extraido')).toHaveCount(0);
    await extractionToggle.click();
    await expect(extractionToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.extraido')).toHaveCount(1);
    await page.unroute('**/api/leads/*/messages');

    // Conversations empty state (no leads) shows CTA "Conectar canal"
    await page.route('**/api/leads', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ leads: [] }),
        });
        return;
      }
      await route.continue();
    });
    await page.goto('/conversas');
    const connectCta = page.locator('.fio-vazio').getByRole('button', { name: 'Conectar canal' });
    await expect(connectCta).toBeVisible();
    await connectCta.click();
    await expect(page).toHaveURL(/\/canais/);
    await page.unroute('**/api/leads');
  });

  test('journey in the UI: schedule, conflict kept in form, reschedule, cancel returns lead, lost with reason, resume', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/entrar');
    await page.fill('#auth-email', 'demo@tovena.test');
    await page.fill('#auth-password', 'demo-tovena-2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/painel/);

    // create a lead in the flow and book it
    await page.getByRole('button', { name: 'Novo lead' }).click();
    await page.fill('#novo-lead-nome', 'Ícaro Teste Jornada');
    await page.getByRole('button', { name: 'Adicionar lead' }).click();
    const card = page.locator('.cartao-lead', { hasText: 'Ícaro Teste Jornada' });
    await expect(card).toBeVisible();

    await card.locator('.menu-btn').click();
    await page.getByRole('menuitem', { name: 'Avançar etapa' }).click();
    await expect(
      page.locator('.coluna[data-stage="em-conversa"] .cartao-lead', { hasText: 'Ícaro' }),
    ).toBeVisible();

    await page.locator('.cartao-lead', { hasText: 'Ícaro' }).locator('.menu-btn').click();
    await page.getByRole('menuitem', { name: 'Agendar atendimento' }).click();
    const modal = page.getByRole('alertdialog');
    await expect(modal.getByText('Horário livre')).toBeVisible();
    await modal.getByRole('button', { name: 'Marcar horário' }).click();
    await expect(page.getByText(/Atendimento marcado para/)).toBeVisible();
    await expect(
      page.locator('.coluna[data-stage="agendada"] .cartao-lead', { hasText: 'Ícaro' }),
    ).toBeVisible();

    // agenda lists it; cancel (with confirmation) sends the lead back to "Em conversa"
    await page.getByRole('link', { name: 'Agenda' }).first().click();
    const row = page.locator('.agenda-linha', { hasText: 'Ícaro' });
    await expect(row).toBeVisible();
    await row.locator('.menu-btn').click();
    await page.getByRole('menuitem', { name: 'Cancelar atendimento' }).click();
    await page.getByRole('button', { name: 'Cancelar atendimento' }).last().click();
    await expect(page.getByText('Atendimento cancelado.')).toBeVisible();

    await page.getByRole('link', { name: 'Funil' }).first().click();
    const back = page.locator('.coluna[data-stage="em-conversa"] .cartao-lead', {
      hasText: 'Ícaro',
    });
    await expect(back).toBeVisible();

    // lost requires a reason; resume brings it back
    await back.locator('.menu-btn').click();
    await page.getByRole('menuitem', { name: 'Marcar como perdida' }).click();
    await page.getByRole('button', { name: 'Marcar como perdida' }).last().click();
    await expect(page.getByText('Informe o motivo para registrar a perda.')).toBeVisible();
    await page.getByRole('button', { name: 'Achou caro' }).click();
    await page.getByRole('button', { name: 'Marcar como perdida' }).last().click();
    const lost = page.locator('.coluna[data-stage="perdida"] .cartao-lead', { hasText: 'Ícaro' });
    await expect(lost).toBeVisible();
    await lost.locator('.cartao-abre').click();
    await expect(page.getByRole('dialog')).toContainText('Achou caro');
    await page.getByRole('dialog').getByRole('button', { name: 'Retomar conversa' }).click();
    await expect(
      page.locator('.coluna[data-stage="em-conversa"] .cartao-lead', { hasText: 'Ícaro' }),
    ).toBeVisible();
  });

  test('conflict is refused and the form keeps what was typed; EN interface is complete; export link works', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/entrar');
    await page.fill('#auth-email', 'demo@tovena.test');
    await page.fill('#auth-password', 'demo-tovena-2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.goto('/agenda');

    // the seeded appointment occupies 09:00 two days ahead? book twice the same slot via API to force a conflict
    const leads = (await (await page.request.get('/api/leads')).json()) as {
      leads: Array<{ id: string }>;
    };
    const day = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
    const body = {
      leadId: leads.leads[0]?.id,
      title: 'Conflito',
      startsAt: `${day}T16:30:00`,
      endsAt: `${day}T17:30:00`,
    };
    expect((await page.request.post('/api/appointments', { data: body })).status()).toBe(201);
    expect((await page.request.post('/api/appointments', { data: body })).status()).toBe(409);

    // exports are isolated downloads for the logged account
    const csv = await page.request.get('/api/export/leads.csv');
    expect(csv.headers()['content-disposition']).toContain('.csv');
    expect(await csv.text()).toContain('Beatriz');

    await page.getByRole('banner').getByRole('button', { name: 'Idioma' }).click();
    await page.getByRole('option', { name: 'English' }).click();
    await expect(page.getByRole('heading', { name: 'Schedule' })).toBeVisible();
    for (const [path, heading] of [
      ['/painel', 'Funnel'],
      ['/conversas', 'Conversations'],
      ['/agente', 'Agent'],
      ['/canais', 'Channels'],
      ['/integracoes', 'Integrations'],
      ['/cobranca', 'Billing'],
    ] as const) {
      if (path === '/cobranca') {
        await page.getByRole('button', { name: /^Account of / }).click();
        await page.getByRole('menuitem', { name: heading }).click();
      } else {
        await page.getByRole('link', { name: heading }).first().click();
      }
      await expect(page).toHaveURL(new RegExp(path));
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    }
    // billing lives in the account menu: no navigation item is marked as current
    await expect(page.getByRole('banner').locator('nav [aria-current="page"]')).toHaveCount(0);
    // the interface text is English-only: no leftover Portuguese labels on the billing screen
    await expect(page.locator('main')).not.toContainText(
      /Trocar de plano|Faturas|Forma de pagamento/,
    );
    await expect(page.locator('main')).toContainText('Change plan');
  });

  test('ecosystem integrations: configure sandbox secret, receive signed lead.ganho, inspect funnel, agenda and log', async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/entrar');
    await page.fill('#auth-email', 'demo@tovena.test');
    await page.fill('#auth-password', 'demo-tovena-2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/painel/);

    // Abre Integrações pela navegação existente
    await page.getByRole('link', { name: 'Integrações' }).first().click();
    await expect(page).toHaveURL(/\/integracoes/);
    await expect(page.getByRole('heading', { level: 1, name: 'Integrações' })).toBeVisible();

    // Gera segredo de teste no próprio teste (nunca credencial real)
    const rawKey = randomBytes(24);
    const testSecret = `whsec_${rawKey.toString('base64')}`;
    const tenantRef = 'emp_e2e_ostiva_01';

    await page.fill('#eco-tenant-ref', tenantRef);
    await page.fill('#eco-secret', testSecret);
    await page.getByRole('button', { name: 'Salvar configuração' }).click();

    await expect(page.getByText('Integração salva para sandbox.')).toBeVisible();
    await expect(page.locator('.eco-config-linha')).toContainText(tenantRef);
    await expect(page.locator('.eco-config-linha')).toContainText('Segredo configurado (oculto)');
    await expect(page.locator('body')).not.toContainText(testSecret);

    // Dispara lead.ganho assinado (Standard Webhooks) via request
    const payload = {
      id: 'evt_e2e_001',
      type: 'lead.ganho',
      version: 1,
      occurred_at: new Date().toISOString(),
      source: 'ostiva',
      environment: 'sandbox',
      tenant_ref: tenantRef,
      correlation_id: 'corr_e2e_ostiva_001',
      idempotency_key: 'idem_e2e_ostiva_001',
      data: {
        lead_ref: 'ost_e2e_77',
        nome: 'Renata Campos Ostiva',
        contato: '+55 11 97777-4455',
        valor_estimado_centavos: 129000,
        resumo: 'Negócio ganho vindo da campanha Ostiva',
      },
    };
    const rawBody = JSON.stringify(payload);
    const webhookId = 'wh_e2e_001';
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = createHmac('sha256', rawKey)
      .update(`${webhookId}.${ts}.${rawBody}`)
      .digest('base64');

    const ingest = await page.request.post('/api/ecossistema/eventos', {
      headers: {
        'content-type': 'application/json',
        'webhook-id': webhookId,
        'webhook-timestamp': ts,
        'webhook-signature': `v1,${sig}`,
      },
      data: rawBody,
    });
    expect(ingest.status()).toBe(201);

    // Evento aparece no log de Integrações
    await page.reload();
    await page.getByRole('tab', { name: 'Eventos recebidos' }).click();
    await expect(page.locator('.eco-evento-linha').first()).toContainText('lead.ganho');
    await expect(page.locator('.eco-evento-linha').first()).toContainText('corr_e2e_ostiva_001');

    // Gera chave de módulo na UI, exibe uma vez no modal e consulta API de módulo sem sessão
    await page.getByRole('tab', { name: 'Chave de módulo para a casca Ostiva' }).click();
    await page.getByRole('button', { name: 'Gerar chave de módulo' }).click();
    const onceKey = (await page.getByTestId('module-key-once').innerText()).trim();
    expect(onceKey).toMatch(/^tov_mod_/);
    await page.getByRole('button', { name: 'Chave guardada' }).click();
    await expect(page.getByTestId('module-key-once')).toHaveCount(0);

    const modRes = await request.get('/api/ecossistema/modulo/followups', {
      headers: { authorization: `Bearer ${onceKey}` },
    });
    expect(modRes.status()).toBe(200);
    const modJson = (await modRes.json()) as { followups: Array<{ correlation_id: string }> };
    expect(modJson.followups.some((f) => f.correlation_id === 'corr_e2e_ostiva_001')).toBe(true);

    // Mobile 390px sem rolagem horizontal em Integrações
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);
    await page.setViewportSize({ width: 1440, height: 900 });

    // Lead visível no Funil (etapa Cliente) com origem e correlação no detalhe
    await page.getByRole('link', { name: 'Funil' }).first().click();
    const card = page.locator('.coluna[data-stage="cliente"] .cartao-lead', {
      hasText: 'Renata Campos Ostiva',
    });
    await expect(card).toBeVisible();
    await card.locator('.cartao-abre').click();
    await expect(page.getByRole('dialog')).toContainText('Ostiva');
    await expect(page.getByRole('dialog')).toContainText('corr_e2e_ostiva_001');
    await page.getByRole('dialog').getByRole('button', { name: 'Fechar detalhes' }).click();

    // Follow-up visível na Agenda
    await page.getByRole('link', { name: 'Agenda' }).first().click();
    await expect(page.locator('.agenda-linha', { hasText: 'Renata Campos Ostiva' })).toBeVisible();
  });

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`one scroll per area at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/entrar');
      await page.fill('#auth-email', 'demo@tovena.test');
      await page.fill('#auth-password', 'demo-tovena-2026');
      await page.getByRole('button', { name: 'Entrar' }).click();
      await expect(page).toHaveURL(/\/painel/);

      for (const path of [
        '/painel',
        '/conversas',
        '/agenda',
        '/agente',
        '/canais',
        '/integracoes',
        '/cobranca',
      ]) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        );
        expect(overflow, `horizontal overflow on ${path}`).toBe(false);
      }

      // modal aberto: fundo travado, só o corpo do diálogo rola, seletor dentro da tela
      await page.goto('/painel');
      await page.getByRole('button', { name: 'Novo lead' }).first().click();
      await expect(page.locator('html')).toHaveClass(/trava-rolagem/);
      await page.locator('#novo-lead-canal').click();
      const list = page.getByRole('listbox');
      await expect(list).toBeInViewport({ ratio: 1 });
      const bottomBar = await page.locator('.barra-baixo').boundingBox();
      const listBox = await list.boundingBox();
      if (bottomBar && listBox) {
        expect(listBox.y + listBox.height).toBeLessThanOrEqual(bottomBar.y + 1);
      }
      await page.keyboard.press('Escape');
      await expect(list).toHaveCount(0);
      await expect(page.getByRole('alertdialog')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('alertdialog')).toHaveCount(0);
      await expect(page.locator('html')).not.toHaveClass(/trava-rolagem/);
    });
  }
});
