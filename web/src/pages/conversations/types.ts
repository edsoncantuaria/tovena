export interface MessageItem {
  id: string;
  sender: string;
  channel: string;
  content: string;
  sourceAnchor: string | null;
  sourceExcerpt: string | null;
  latencyMs: number | null;
  trajectoryJson: string | null;
  createdAt: string;
}

export interface ExtractionItem {
  id: string;
  docType: string;
  extractedJson: string;
  confidence: number;
  needsReview: number;
  reviewedBy: string | null;
}

export interface Trajectory {
  confidence?: number;
  steps?: Array<{ tool: string; resultSummary: string }>;
}
