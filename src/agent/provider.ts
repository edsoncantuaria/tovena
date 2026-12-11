import type { Env } from '../env.js';

export interface LlmCompletionRequest {
  systemPrompt: string;
  userMessage: string;
  contextExcerpt: string;
  locale: string;
  maxTokens?: number;
}

export interface LlmCompletionResponse {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

export interface LlmProvider {
  readonly name: string;
  complete(req: LlmCompletionRequest): Promise<LlmCompletionResponse>;
}

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

export function createOpenRouterProvider(env: Env): LlmProvider | null {
  if (!env.OPENROUTER_API_KEY || env.AI_STUB === '1') return null;
  const apiKey = env.OPENROUTER_API_KEY;
  const primaryModel = env.OPENROUTER_MODEL || 'deepseek/deepseek-v4.1-flash-1017';
  const fallbackModel = env.OPENROUTER_FALLBACK_MODEL || 'inclusionai/ling-3.0-flash';
  const appUrl = env.APP_URL || 'https://pronto.edsondev.com.br';

  return {
    name: 'openrouter',
    async complete(req: LlmCompletionRequest): Promise<LlmCompletionResponse> {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12_000);
      try {
        const res = await fetch(OPENROUTER_URL, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            authorization: `Bearer ${apiKey}`,
            'content-type': 'application/json',
            'HTTP-Referer': appUrl,
            'X-OpenRouter-Title': 'Pronto',
          },
          body: JSON.stringify({
            model: primaryModel,
            models: [primaryModel, fallbackModel],
            max_tokens: req.maxTokens ?? 320,
            temperature: 0.2,
            messages: [
              { role: 'system', content: req.systemPrompt },
              {
                role: 'user',
                content: `Context:\n${req.contextExcerpt}\n\nCustomer message (${req.locale}):\n${req.userMessage}`,
              },
            ],
          }),
        });

        if (!res.ok) {
          throw new Error(`OpenRouter HTTP ${res.status}`);
        }
        const json = (await res.json()) as {
          model?: string;
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        const text = json.choices?.[0]?.message?.content?.trim() ?? '';
        if (!text) throw new Error('OpenRouter returned empty response');

        return {
          text,
          model: json.model ?? primaryModel,
          inputTokens: json.usage?.prompt_tokens ?? 0,
          outputTokens: json.usage?.completion_tokens ?? 0,
        };
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
