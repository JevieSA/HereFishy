export const AI_TIER_MODELS = {
  gemini: {
    free: { primary: 'gemini-3.5-flash-lite', fallback: 'gemini-3.5-flash' },
    paid: { primary: 'gemini-4-hydrogen', fallback: 'gemini-3.5-pro' },
  },
  openai: {
    free: { primary: 'gpt-4.1-mini', fallback: 'gpt-4.1-nano' },
    paid: { primary: 'gpt-4.1', fallback: 'o4-mini' },
  },
  openrouter: {
    free: { primary: 'openrouter/free', fallback: 'google/gemini-3.5-flash-lite' },
    paid: { primary: 'anthropic/claude-sonnet-4', fallback: 'openai/gpt-4.1' },
  },
  groq: {
    free: { primary: 'llama-3.3-70b-versatile', fallback: 'gemma2-9b-it' },
    paid: { primary: 'llama-3.3-70b-versatile', fallback: 'deepseek-r1-distill-llama-70b' },
  },
  anthropic: {
    free: { primary: 'claude-3-7-sonnet-latest', fallback: 'claude-3-5-haiku-latest' },
    paid: { primary: 'claude-sonnet-4-0', fallback: 'claude-3-7-sonnet-latest' },
  },
  custom: {
    free: { primary: 'llama3.2', fallback: 'llama3.2' },
    paid: { primary: 'llama3.2', fallback: 'llama3.2' },
  },
};

const REMOTE_CACHE_KEY = 'herefishy-ai-models-cache';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export function getActiveModelCatalog() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return AI_TIER_MODELS;
  }
  try {
    const raw = window.localStorage.getItem(REMOTE_CACHE_KEY);
    if (!raw) return AI_TIER_MODELS;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.fetchedAt === 'number' &&
      Date.now() - parsed.fetchedAt < CACHE_TTL_MS &&
      parsed.catalog &&
      typeof parsed.catalog === 'object'
    ) {
      return { ...AI_TIER_MODELS, ...parsed.catalog };
    }
  } catch (_) {
    /* ignore malformed cache */
  }
  return AI_TIER_MODELS;
}

export async function refreshRemoteModelCatalog(url = '/api/ai-models') {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return getActiveModelCatalog();
  }
  try {
    const res = await fetch(url);
    if (!res.ok) return getActiveModelCatalog();
    const data = await res.json();
    const catalog = data?.models || data;
    if (catalog && typeof catalog === 'object') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(
          REMOTE_CACHE_KEY,
          JSON.stringify({ fetchedAt: Date.now(), catalog })
        );
      }
      return { ...AI_TIER_MODELS, ...catalog };
    }
  } catch (_) {
    /* fall back to bundled catalog */
  }
  return getActiveModelCatalog();
}
