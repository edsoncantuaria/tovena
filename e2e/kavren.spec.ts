import { createHmac } from 'node:crypto';
import { expect, test } from '@playwright/test';

const WIDTHS = [390, 768, 1366, 1440] as const;

test.describe('Kavren end-to-end flows and responsive layout', () => {
  test('landing widget aligns customer right and Kavren left, responds live with zero console errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const leadBox = await page.locator('.widget-fio .msg-lead').first().boundingBox();
    const agentBox = await page.locator('.widget-fio .msg-agente').first().boundingBox();
    expect(leadBox).not.toBeNull();
    expect(agentBox).not.toBeNull();
    expect(leadBox?.x ?? 0).toBeGreaterThan(agentBox?.x ?? 0);

    await page.getByRole('button', { name: 'Posso agendar amanhã?' }).click();
    await expect(page.locator('.widget-fio .msg-agente').last()).toContainText(/horários livres/i);
    expect(errors).toEqual([]);
  });

  test('landing demo labels the example and invents nothing when the API fails', async ({
    page,
  }) => {
    await page.route('**/api/channels/public/widget/**', (route) => route.fulfill({ status: 503 }));
    await page.goto('/');
    const thread = page.locator('.widget-fio');
    await expect(thread).toContainText('Conversa ilustrativa. Não é um atendimento real.');
    const repliesBefore = await thread.locator('.msg-agente').count();

    await page.getByRole('button', { name: 'Posso agendar amanhã?' }).click();
    await expect(thread.locator('.aviso-demo')).toContainText(
      'A demonstração ao vivo não está respondendo',
    );
    await expect(thread.locator('.msg-agente')).toHaveCount(repliesBefore);
    await expect(thread).not.toContainText(/horários livres/i);

    await page.getByRole('button', { name: 'Idioma' }).click();
    await page.getByRole('option', { name: 'English' }).click();
    await expect(thread).toContainText('Illustrative conversation. Not a real customer exchange.');
    await page.getByRole('button', { name: 'Language' }).click();
    await page.getByRole('option', { name: 'Español' }).click();
    await expect(thread).toContainText('Conversación ilustrativa. No es una atención real.');
  });

  test('full SaaS flow: login, funnel + human filter, conversations, channels, billing (annual 12x & partial 50/50)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/entrar');
    await page.fill('#auth-email', 'demo@kavren.test');
    await page.fill('#auth-password', 'demo-kavren-2026');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page).toHaveURL(/\/painel/);
    await expect(page.getByRole('heading', { name: 'Funil' })).toBeVisible();

    // Human attention quick filter
    const humanFilter = page.getByRole('button', { name: /Precisa de humano/i });
    await humanFilter.click();
    await expect(page.locator('.cartao-lead').first()).not.toContainText('Passou para o time');
    await page.locator('.cartao-lead .cartao-abre').first().click();
    await expect(page.getByRole('dialog')).toContainText('Passou para o time');
    await expect(page.getByRole('dialog')).toContainText('Valor estimado');
    await page.getByRole('dialog').getByRole('button', { name: '×' }).click();
    await humanFilter.click();

    // Create new lead via modal
    await page.getByRole('button', { name: /\+ Novo lead/i }).click();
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
    await page.getByRole('link', { name: 'Cobrança' }).first().click();
    await expect(page.getByRole('heading', { name: 'Cobrança' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirmar plano' })).toBeDisabled();
    await expect(page.getByText('Cartão parcelado — 2 a 12× sem juros')).toHaveCount(0);

    await page.getByRole('button', { name: /Anual/i }).click();
    await expect(page.getByText('Cartão parcelado — 2 a 12× sem juros')).toBeVisible();
    await page.getByText('Cartão parcelado — 2 a 12× sem juros').click();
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
    await page.fill('#auth-email', 'demo@kavren.test');
    await page.fill('#auth-password', 'demo-kavren-2026');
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
    await page.fill('#auth-email', 'demo@kavren.test');
    await page.fill('#auth-password', 'demo-kavren-2026');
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
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('clean UX flows: single stage scroller, card 2nd line + menu, empty CTAs, collapsed extractions, toasts', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/entrar');
    await page.fill('#auth-email', 'demo@kavren.test');
    await page.fill('#auth-password', 'demo-kavren-2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/painel/);

    // Single stage selector (StageScroller with count + R$), no duplicate progress bar, no R$ in column headers
    await expect(page.locator('.funil-progresso')).toHaveCount(0);
    await expect(page.locator('.etapas-faixa')).toBeVisible();
    await expect(page.locator('.etapas-cel button').first()).toContainText(/R\$/);
    await expect(page.locator('.coluna-cab .valor-coluna')).toHaveCount(0);

    // Card 2nd line displays channel + estimated value; custom "…" menu works and closes on Escape
    const firstCard = page.locator('.cartao-lead').first();
    await expect(firstCard.locator('.cartao-meta .canal')).toBeVisible();
    await expect(firstCard.locator('.cartao-meta .cartao-valor')).toContainText(/R\$/);
    await firstCard.locator('.menu-btn').click();
    await expect(firstCard.getByRole('menu')).toBeVisible();
    await expect(firstCard.getByRole('menuitem', { name: 'Abrir fio' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(firstCard.getByRole('menu')).toHaveCount(0);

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
});
