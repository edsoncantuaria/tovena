import { describe, expect, it } from 'vitest';
import { chunkDocument } from '../src/rag/chunk.js';
import { retrieveTopK } from '../src/rag/retrieve.js';
import { extractDocumentFromText } from '../src/extraction/extract.js';

describe('RAG chunking and retrieval', () => {
  it('splits markdown by headings and preserves anchors', () => {
    const chunks = chunkDocument(
      'Catálogo',
      '# Planos\nPlano Ritmo 8 aulas R$ 420/mês.\n\n# Políticas\nRemarcação com 4 horas.',
    );
    expect(chunks.length).toBe(2);
    expect(chunks[0]?.anchor).toBe('planos');
    expect(chunks[1]?.anchor).toBe('politicas');
  });

  it('retrieves the price chunk with citation for price queries', () => {
    const hits = retrieveTopK('Quanto custa o plano de 8 aulas?', [
      {
        id: 'c1',
        docId: 'd1',
        docTitle: 'Catálogo de aulas',
        isPriceSource: true,
        anchor: 'planos',
        content: 'Plano Ritmo — 8 aulas/mês — R$ 420/mês.',
      },
      {
        id: 'c2',
        docId: 'd2',
        docTitle: 'FAQ',
        isPriceSource: false,
        anchor: 'acesso',
        content: 'Temos estacionamento conveniado.',
      },
    ]);
    expect(hits[0]?.docId).toBe('d1');
    expect(hits[0]?.citation).toBe('Catálogo de aulas · #planos');
  });
});

describe('Document extraction with needs_review', () => {
  it('extracts complete receipt with high confidence and no review required', () => {
    const res = extractDocumentFromText(
      'Comprovante Pix\nPagador: Beatriz Fernandes\nValor: R$ 420,00\nData: 11/12/2026\nRef: E2E99887766',
    );
    expect(res.data.docType).toBe('receipt');
    expect(res.data.amountCents).toBe(42000);
    expect(res.data.dateIso).toBe('2026-12-11');
    expect(res.data.payerOrClient).toBe('Beatriz Fernandes');
    expect(res.data.paymentMethod).toBe('pix');
    expect(res.needsReview).toBe(false);
  });

  it('flags needs_review when amount or date is missing', () => {
    const res = extractDocumentFromText('Comprovante enviado sem valor legível');
    expect(res.data.amountCents).toBeNull();
    expect(res.needsReview).toBe(true);
    expect(res.reviewReasons.length).toBeGreaterThan(0);
  });
});
