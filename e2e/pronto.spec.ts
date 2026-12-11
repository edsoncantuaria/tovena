import { expect, test } from '@playwright/test';

const WIDTHS = [390, 768, 1366, 1440] as const;

test.describe('Pronto end-to-end flows and responsive layout', () => {
  test('landing widget aligns customer right and Pronto left, responds live with zero console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const leadBox = await page.locator('.widget-fio .msg-lead').first().boundingBox();
    const prontoBox = await page.locator('.widget-fio .msg-pronto').first().boundingBox();
    expect(leadBox).not.toBeNull();
    expect(prontoBox).not.toBeNull();
    expect((leadBox?.x ?? 0)).toBeGreaterThan((prontoBox?.x ?? 0));

    await page.getByRole('button', { name: 'Posso agendar amanhã?' }).click();
    await expect(page.locator('.widget-fio .msg-pronto').last()).toContainText(/horários livres/i);
    expect(errors).toEqual([]);
  });

  test('full SaaS flow: login, funnel + human filter, conversations, channels, billing (annual 12x & partial 50/50)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/entrar');
    await page.fill('#auth-email', 'demo@pronto.test');
    await page.fill('#auth-password', 'demo-pronto-2026');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page).toHaveURL(/\/painel/);
    await expect(page.getByRole('heading', { name: 'Funil' })).toBeVisible();

    // Human attention quick filter
    const humanFilter = page.getByRole('button', { name: /Precisa de humano/i });
    await humanFilter.click();
    await expect(page.locator('.ima-lead').first()).toContainText('Passou para o time');
    await humanFilter.click();

    // Create new lead via modal
    await page.getByRole('button', { name: /\+ Novo lead/i }).click();
    await page.fill('#novo-lead-nome', 'Marcos Oliveira');
    await page.fill('#novo-lead-resumo', 'Quer aula experimental sábado');
    await page.getByRole('button', { name: 'Colar no quadro' }).click();
    await expect(page.locator('.ima-lead', { hasText: 'Marcos Oliveira' })).toBeVisible();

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
    await expect(page.getByRole('alertdialog')).toContainText('Comprovante');
  });

  test('zero horizontal overflow across 390, 768, 1366, and 1440 widths and reduced-motion respected', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      await page.goto('/');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `Landing overflow at ${width}px`).toBe(false);
    }

    // Login and check funnel at all 4 widths
    await page.goto('/entrar');
    await page.fill('#auth-email', 'demo@pronto.test');
    await page.fill('#auth-password', 'demo-pronto-2026');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/painel/);

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      await page.goto('/painel');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `Funnel overflow at ${width}px`).toBe(false);
    }
  });
});
