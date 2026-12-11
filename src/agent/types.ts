import type { ChannelKind, LeadStage } from '../lib/validation.js';

export interface TrajectoryStep {
  tool: string;
  args: Record<string, unknown>;
  resultSummary: string;
  durationMs: number;
}

export interface AgentCitation {
  docId: string;
  docTitle: string;
  anchor: string;
  excerpt: string;
}

export interface AgentTurnInput {
  tenantId: string;
  leadId: string;
  leadName: string;
  channel: ChannelKind;
  message: string;
  locale: string;
  agentName: string;
  agentTone: string;
  minConfidence: number;
  openingHours: string;
}

export interface AgentTurnResult {
  reply: string;
  confidence: number;
  citation: AgentCitation | null;
  needsHuman: boolean;
  handoffReason: string | null;
  suggestedStage: LeadStage | null;
  bookedSlot: string | null;
  trajectory: TrajectoryStep[];
  latencyMs: number;
  modelUsed: string;
}
