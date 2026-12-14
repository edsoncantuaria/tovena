import { extractedDocumentSchema, type ExtractionResult } from './schema.js';

const REVIEW_CONFIDENCE_THRESHOLD = 0.8;

export function extractDocumentFromText(
  rawText: string,
  hintType?: 'receipt' | 'quote' | 'order',
): ExtractionResult {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  const docType = hintType ?? detectDocType(lower);
  const amountCents = extractAmountCents(text);
  const dateIso = extractDateIso(text);
  const referenceCode = extractReference(text);
  const payerOrClient = extractPayer(text);
  const paymentMethod = detectPaymentMethod(lower);
  const items = extractItems(text);

  const reviewReasons: string[] = [];
  let confidence = 0.94;

  if (amountCents === null) {
    confidence -= 0.35;
    reviewReasons.push('Valor total não identificado com segurança.');
  }
  if (!dateIso) {
    confidence -= 0.15;
    reviewReasons.push('Data do documento ausente ou ambígua.');
  }
  if (!payerOrClient) {
    confidence -= 0.15;
    reviewReasons.push('Nome do pagador ou cliente não identificado.');
  }
  if (text.length < 25) {
    confidence -= 0.25;
    reviewReasons.push('Texto muito curto para extração confiável.');
  }

  confidence = Number(Math.max(0.1, Math.min(0.99, confidence)).toFixed(2));
  const data = extractedDocumentSchema.parse({
    docType,
    payerOrClient,
    amountCents,
    currency:
      lower.includes('usd') || (lower.includes('$') && !lower.includes('r$')) ? 'USD' : 'BRL',
    dateIso,
    referenceCode,
    paymentMethod,
    items,
  });

  return {
    data,
    confidence,
    needsReview: confidence < REVIEW_CONFIDENCE_THRESHOLD || reviewReasons.length > 0,
    reviewReasons,
  };
}

function detectDocType(lower: string): 'receipt' | 'quote' | 'order' {
  if (lower.includes('orcamento') || lower.includes('orçamento') || lower.includes('quote'))
    return 'quote';
  if (lower.includes('pedido') || lower.includes('order')) return 'order';
  return 'receipt';
}

function extractAmountCents(text: string): number | null {
  const match = /(?:R\$|BRL|USD|\$)\s*(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})|\d+(?:[.,]\d{2})?)/i.exec(
    text,
  );
  if (!match || !match[1]) return null;
  const raw = match[1];
  const normalized = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}

function extractDateIso(text: string): string | null {
  const iso = /\b(20\d{2}-\d{2}-\d{2})\b/.exec(text);
  if (iso && iso[1]) return iso[1];
  const br = /\b(\d{2})\/(\d{2})\/(20\d{2})\b/.exec(text);
  if (br && br[1] && br[2] && br[3]) return `${br[3]}-${br[2]}-${br[1]}`;
  return null;
}

function extractReference(text: string): string | null {
  const match = /(?:id|ref|protocolo|comprovante|e2e|n[ºo°]?)\s*[:#-]?\s*([A-Z0-9-]{6,32})/i.exec(
    text,
  );
  return match && match[1] ? match[1].trim() : null;
}

function extractPayer(text: string): string | null {
  const match = /(?:pagador|cliente|de|nome|payer|from)\s*:\s*([^\n,;]{3,80})/i.exec(text);
  return match && match[1] ? match[1].trim() : null;
}

function detectPaymentMethod(lower: string): 'pix' | 'card' | 'boleto' | 'transfer' | 'unknown' {
  if (lower.includes('pix')) return 'pix';
  if (
    lower.includes('cart') ||
    lower.includes('card') ||
    lower.includes('visa') ||
    lower.includes('master')
  )
    return 'card';
  if (lower.includes('boleto')) return 'boleto';
  if (lower.includes('ted') || lower.includes('doc') || lower.includes('transfer'))
    return 'transfer';
  return 'unknown';
}

function extractItems(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^[-*•]\s+/.test(l))
    .map((l) => l.replace(/^[-*•]\s+/, '').trim())
    .slice(0, 10);
}
