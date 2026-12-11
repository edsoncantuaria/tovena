import { z } from 'zod';

export const extractedDocumentSchema = z.object({
  docType: z.enum(['receipt', 'quote', 'order']),
  payerOrClient: z.string().nullable(),
  amountCents: z.number().int().min(0).nullable(),
  currency: z.enum(['BRL', 'USD', 'EUR']).default('BRL'),
  dateIso: z.string().nullable(),
  referenceCode: z.string().nullable(),
  paymentMethod: z.enum(['pix', 'card', 'boleto', 'transfer', 'unknown']).default('unknown'),
  items: z.array(z.string()).default([]),
});

export type ExtractedDocumentData = z.infer<typeof extractedDocumentSchema>;

export interface ExtractionResult {
  data: ExtractedDocumentData;
  confidence: number;
  needsReview: boolean;
  reviewReasons: string[];
}
