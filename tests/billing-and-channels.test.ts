import { describe, expect, it } from 'vitest';
import { calculateCheckoutAmounts } from '../src/billing/plans.js';
import { classifyInstagramDm, isWithinMetaWindow } from '../src/channels/instagram.js';
import {
  verifyHeaderSecret,
  verifyMetaSignature,
  verifyStripeSignature,
} from '../src/channels/verify.js';
import { evaluateFollowupEligibility } from '../src/agent/followup.js';
import { hmacSha256Hex } from '../src/lib/crypto.js';
import { MemoryRateLimiter } from '../src/lib/rate-limit.js';

describe('Billing calculations', () => {
  it('rejects 2-12x installments on monthly billing cycle', () => {
    expect(() =>
      calculateCheckoutAmounts({
        planId: 'estudio',
        billingCycle: 'monthly',
        paymentMethod: 'card_installments',
        installments: 12,
      }),
    ).toThrow('INSTALLMENTS_REQUIRE_ANNUAL');
  });

  it('calculates 12x installments on annual plan', () => {
    const res = calculateCheckoutAmounts({
      planId: 'estudio',
      billingCycle: 'annual',
      paymentMethod: 'card_installments',
      installments: 12,
    });
    expect(res.totalCents).toBe(197000);
    expect(res.installments).toBe(12);
    expect(res.remainingCents).toBe(0);
  });

  it('splits 50/50 partial payment with second due date in 15 days', () => {
    const res = calculateCheckoutAmounts({
      planId: 'base',
      billingCycle: 'monthly',
      paymentMethod: 'partial_50',
      installments: 1,
    });
    expect(res.paidNowCents).toBe(4850);
    expect(res.remainingCents).toBe(4850);
    expect(res.secondDueIso).not.toBeNull();
  });
});

describe('Channels and security verification', () => {
  it('classifies Instagram DMs and enforces 24h Meta window', () => {
    expect(classifyInstagramDm('Ganhe dinheiro com cripto bit.ly/xyz')).toBe('spam');
    expect(classifyInstagramDm('Quero reclamação e estorno')).toBe('complaint');
    expect(classifyInstagramDm('Quero fechar o plano mensal')).toBe('order');
    expect(classifyInstagramDm('Qual o horário de sábado?')).toBe('question');

    const now = Date.now();
    expect(isWithinMetaWindow(new Date(now - 2 * 3_600_000).toISOString(), now)).toBe(true);
    expect(isWithinMetaWindow(new Date(now - 30 * 3_600_000).toISOString(), now)).toBe(false);
  });

  it('verifies Meta, Stripe, and header webhook signatures', async () => {
    const body = '{"id":"evt_1"}';
    const metaSig = `sha256=${await hmacSha256Hex('secret-meta', body)}`;
    expect(await verifyMetaSignature(body, metaSig, 'secret-meta')).toBe(true);
    expect(await verifyMetaSignature(body, 'sha256=deadbeef', 'secret-meta')).toBe(false);

    const ts = '1700000000';
    const stripeSig = `t=${ts},v1=${await hmacSha256Hex('whsec_test', `${ts}.${body}`)}`;
    expect(await verifyStripeSignature(body, stripeSig, 'whsec_test')).toBe(true);
    expect(await verifyStripeSignature(body, 't=1,v1=bad', 'whsec_test')).toBe(false);

    expect(verifyHeaderSecret('tok-123', 'tok-123')).toBe(true);
    expect(verifyHeaderSecret('tok-wrong', 'tok-123')).toBe(false);
  });

  it('enforces rate limiting and follow-up eligibility', () => {
    const limiter = new MemoryRateLimiter();
    expect(limiter.check('k', { maxRequests: 2, windowMs: 60_000 }, 1000).allowed).toBe(true);
    expect(limiter.check('k', { maxRequests: 2, windowMs: 60_000 }, 1001).allowed).toBe(true);
    expect(limiter.check('k', { maxRequests: 2, windowMs: 60_000 }, 1002).allowed).toBe(false);

    const now = Date.now();
    const eligible = evaluateFollowupEligibility(
      {
        id: '1',
        name: 'Ana',
        channel: 'whatsapp',
        stage: 'em-conversa',
        needsHuman: 0,
        lastMessageAt: new Date(now - 5 * 3_600_000).toISOString(),
      },
      4,
      now,
    );
    expect(eligible.eligible).toBe(true);

    const blockedIg = evaluateFollowupEligibility(
      {
        id: '2',
        name: 'Bia',
        channel: 'instagram',
        stage: 'em-conversa',
        needsHuman: 0,
        lastMessageAt: new Date(now - 26 * 3_600_000).toISOString(),
      },
      4,
      now,
    );
    expect(blockedIg.eligible).toBe(false);
  });
});
