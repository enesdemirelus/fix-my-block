import Anthropic from '@anthropic-ai/sdk';

let client: Anthropic | null = null;
let warned = false;

/** Returns the shared Anthropic client, or null if no API key is configured. */
export function getAiClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) {
    if (!warned) {
      console.warn('AI checks disabled: no ANTHROPIC_API_KEY');
      warned = true;
    }
    return null;
  }
  client ??= new Anthropic();
  return client;
}

/** Claude rejects base64 images above 5 MB; skip AI for anything near that. */
export const MAX_AI_IMAGE_BYTES = 3_700_000;

/** One-line log for AI failures. Never includes user data. */
export function logAiError(label: string, err: unknown): void {
  if (err instanceof Anthropic.APIConnectionTimeoutError) {
    console.warn(`[ai:${label}] timed out`);
  } else if (err instanceof Anthropic.APIError) {
    console.warn(`[ai:${label}] API error ${err.status ?? ''} ${err.name}`.trim());
  } else {
    console.warn(`[ai:${label}] failed: ${(err as Error)?.name ?? 'unknown error'}`);
  }
}

/** Resolves to fallback if the promise takes longer than ms. Never rejects. */
export function withCap<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(fallback), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      () => {
        clearTimeout(t);
        resolve(fallback);
      },
    );
  });
}
