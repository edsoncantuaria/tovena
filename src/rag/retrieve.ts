import { tokenize } from '../lib/text.js';

export interface IndexedChunk {
  id: string;
  docId: string;
  docTitle: string;
  isPriceSource: boolean;
  anchor: string;
  content: string;
}

export interface RetrievedChunk extends IndexedChunk {
  score: number;
  citation: string;
}

export function retrieveTopK(query: string, chunks: IndexedChunk[], topK = 3): RetrievedChunk[] {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0 || chunks.length === 0) return [];

  const uniqueQuery = Array.from(new Set(queryTokens));
  const scored: RetrievedChunk[] = [];

  for (const chunk of chunks) {
    const docTokens = tokenize(`${chunk.docTitle} ${chunk.anchor} ${chunk.content}`);
    if (docTokens.length === 0) continue;

    const freq = new Map<string, number>();
    for (const token of docTokens) {
      freq.set(token, (freq.get(token) ?? 0) + 1);
    }

    let matched = 0;
    let tfSum = 0;
    for (const qt of uniqueQuery) {
      const count = freq.get(qt) ?? prefixMatchCount(freq, qt);
      if (count > 0) {
        matched += 1;
        tfSum += Math.min(count, 3) / Math.sqrt(docTokens.length);
      }
    }

    if (matched === 0) continue;
    const coverage = matched / uniqueQuery.length;
    const priceBoost = chunk.isPriceSource && isPriceQuestion(uniqueQuery) ? 0.18 : 0;
    const score = Number(Math.min(1, coverage * 0.72 + tfSum * 0.45 + priceBoost).toFixed(4));

    scored.push({
      ...chunk,
      score,
      citation: `${chunk.docTitle} · #${chunk.anchor}`,
    });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}

function prefixMatchCount(freq: Map<string, number>, queryToken: string): number {
  if (queryToken.length < 4) return 0;
  let total = 0;
  for (const [token, count] of freq.entries()) {
    if (token.startsWith(queryToken) || queryToken.startsWith(token)) {
      total += count;
    }
  }
  return total;
}

function isPriceQuestion(tokens: string[]): boolean {
  const priceTerms = [
    'preco',
    'valor',
    'quanto',
    'custa',
    'mensal',
    'plano',
    'aulas',
    'price',
    'cost',
    'plan',
    'cuanto',
  ];
  return tokens.some((t) => priceTerms.some((p) => t.startsWith(p)));
}
