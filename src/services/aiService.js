import { getActiveModelCatalog } from '../config/aiModels';

export const AI_PROVIDERS = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    requiresKey: true,
    note: 'Works directly from the browser (CORS-enabled). Free personal API keys available in Google AI Studio.',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    requiresKey: true,
    note: 'Uses your OpenAI API key directly from this browser.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    requiresKey: true,
    note: 'Single API key for Claude, GPT, Gemini, DeepSeek, and Llama models.',
  },
  {
    id: 'groq',
    name: 'Groq',
    requiresKey: true,
    note: 'Very fast OpenAI-compatible inference with a free tier.',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    requiresKey: true,
    note: 'Direct browser BYOK mode (sends anthropic-dangerous-direct-browser-access header).',
  },
  {
    id: 'custom',
    name: 'Custom (OpenAI-Compatible / Ollama)',
    requiresKey: false,
    note: 'Point to any OpenAI-compatible chat/completions URL (e.g. local Ollama or your own proxy).',
  },
];

export function getProviderMeta(providerId) {
  return AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
}

export function resolveModelForPlan(providerId, planTier = 'free', modelOverrides = {}) {
  const tier = planTier === 'paid' ? 'paid' : 'free';
  const override = modelOverrides?.[providerId]?.[tier];
  if (typeof override === 'string' && override.trim()) {
    return override.trim();
  }
  const catalog = getActiveModelCatalog();
  const entry = catalog[providerId]?.[tier] || catalog.gemini.free;
  return typeof entry === 'string' ? entry : entry.primary;
}

export function resolveFallbackModelForPlan(providerId, planTier = 'free') {
  const tier = planTier === 'paid' ? 'paid' : 'free';
  const catalog = getActiveModelCatalog();
  const entry = catalog[providerId]?.[tier];
  if (!entry || typeof entry === 'string') return null;
  return entry.fallback || null;
}

function isModelDeprecatedOrNotFoundError(err) {
  if (!(err instanceof AiProviderError)) return false;
  if (err.status === 404) return true;
  if (err.status === 400) {
    const msg = (err.message || '').toLowerCase();
    return (
      msg.includes('model') &&
      (msg.includes('not found') ||
        msg.includes('deprecated') ||
        msg.includes('retired') ||
        msg.includes('invalid') ||
        msg.includes('does not exist') ||
        msg.includes('unsupported'))
    );
  }
  return false;
}

export class AiProviderError extends Error {
  constructor({ message, status = null, code = null, retryAfter = null, providerName = 'AI Provider', planTier = 'free' }) {
    super(message);
    this.name = 'AiProviderError';
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
    this.providerName = providerName;
    this.planTier = planTier;
  }
}

async function parseProviderError(res, providerName, planTier) {
  const retryAfter = res.headers?.get?.('Retry-After') || null;
  const data = await res.json().catch(() => ({}));
  const rawMessage =
    data?.error?.message || data?.message || `Provider returned HTTP ${res.status}.`;
  const code = data?.error?.code || data?.error?.status || null;
  return new AiProviderError({
    message: rawMessage,
    status: res.status,
    code,
    retryAfter,
    providerName,
    planTier,
  });
}

function summarizeSessionStats(logs = []) {
  if (!logs.length) return 'No completed casts logged yet.';
  const catches = logs.filter((l) => l.type === 'catch').length;
  const blanks = logs.length - catches;
  return `${logs.length} completed casts (${catches} catches, ${blanks} no-action).`;
}

export function buildFishingSystemPrompt({ weather, settings, casts = [], logs = [] }) {
  const weatherLine = weather
    ? `${weather.locationName}: ${weather.tempC}°C (${weather.conditionLabel}), Wind ${weather.windKmh} km/h ${weather.windDir}, Pressure ${weather.pressureHpa} hPa (${weather.pressureTrend}).`
    : 'Weather not loaded yet.';

  const baits = (settings?.baits || []).map((b) => b.name).join(', ') || 'None';
  const dips = (settings?.dips || []).map((d) => d.name).join(', ') || 'None';
  const floaties = (settings?.floatieTypes || []).map((f) => f.name).join(', ') || 'None';
  const styles = (settings?.presentationStyles || []).join(', ') || 'Specimen, Papgooi';

  const activeSummary =
    casts.length > 0
      ? casts
          .filter((c) => c.isActive)
          .map((c) => {
            const mins = c.castTime
              ? Math.max(0, Math.round((Date.now() - new Date(c.castTime).getTime()) / 60000))
              : 0;
            return `${c.label} (${mins}m in water)`;
          })
          .join('; ')
      : 'None in the water.';

  return [
    'You are an experienced fishing guide embedded inside the HereFishy app.',
    'Keep answers concise and practical for someone sitting at the water (bullet points, max ~120 words).',
    'Prioritize baits, dips, and floaties the angler actually owns in their tackle box below.',
    '',
    `Current conditions: ${weatherLine}`,
    `Angler styles: ${styles}`,
    `Angler baits: ${baits}`,
    `Angler dips: ${dips}`,
    `Angler floaties: ${floaties}`,
    `Active casts: ${activeSummary}`,
    `Session log summary: ${summarizeSessionStats(logs)}`,
  ].join('\n');
}

async function callGemini({ apiKey, model, planTier, systemPrompt, messages }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
    }),
  });
  if (!res.ok) {
    throw await parseProviderError(res, 'Google Gemini', planTier);
  }
  const data = await res.json().catch(() => ({}));
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  if (!text) throw new Error('Gemini returned an empty response.');
  return text.trim();
}

async function callAnthropic({ apiKey, model, planTier, systemPrompt, messages }) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model,
      max_tokens: 500,
      system: systemPrompt,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    }),
  });
  if (!res.ok) {
    throw await parseProviderError(res, 'Anthropic Claude', planTier);
  }
  const data = await res.json().catch(() => ({}));
  const text = data?.content?.map((c) => c.text).join('') || '';
  if (!text) throw new Error('Claude returned an empty response.');
  return text.trim();
}

async function callOpenAiCompatible({ url, apiKey, model, planTier, providerName, systemPrompt, messages, extraHeaders = {} }) {
  const headers = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
      temperature: 0.7,
    }),
  });
  if (!res.ok) {
    throw await parseProviderError(res, providerName, planTier);
  }
  const data = await res.json().catch(() => ({}));
  const text = data?.choices?.[0]?.message?.content || '';
  if (!text) throw new Error(`${providerName} returned an empty response.`);
  return text.trim();
}

export async function askAiProvider({ aiConfig, question, history = [], context = {} }) {
  const provider = aiConfig?.provider || 'gemini';
  const planTier = aiConfig?.planTier === 'paid' ? 'paid' : 'free';
  const meta = getProviderMeta(provider);
  const primaryModel = resolveModelForPlan(provider, planTier, aiConfig?.modelOverrides);
  const fallbackModel = resolveFallbackModelForPlan(provider, planTier);
  const apiKey = (aiConfig?.apiKey || '').trim();
  const customUrl = (aiConfig?.baseUrl || '').trim();

  if (meta.requiresKey && !apiKey) {
    throw new AiProviderError({
      message: `No API key set for ${meta.name}. Configure it in Settings → AI Provider.`,
      status: 401,
      providerName: meta.name,
      planTier,
    });
  }
  if (provider === 'custom' && !customUrl) {
    throw new AiProviderError({
      message: 'Please enter a Custom Endpoint URL in Settings → AI Provider.',
      status: 400,
      providerName: meta.name,
      planTier,
    });
  }

  const systemPrompt = buildFishingSystemPrompt(context);
  const recentHistory = history.slice(-6).map((m) => ({ role: m.role, content: m.content }));
  const messages = [...recentHistory, { role: 'user', content: question.trim() }];

  const invokeWithModel = async (model) => {
    if (provider === 'gemini') {
      return callGemini({ apiKey, model, planTier, systemPrompt, messages });
    }
    if (provider === 'anthropic') {
      return callAnthropic({ apiKey, model, planTier, systemPrompt, messages });
    }
    if (provider === 'openai') {
      return callOpenAiCompatible({
        url: 'https://api.openai.com/v1/chat/completions',
        apiKey,
        model,
        planTier,
        providerName: meta.name,
        systemPrompt,
        messages,
      });
    }
    if (provider === 'openrouter') {
      return callOpenAiCompatible({
        url: 'https://openrouter.ai/api/v1/chat/completions',
        apiKey,
        model,
        planTier,
        providerName: meta.name,
        systemPrompt,
        messages,
        extraHeaders: { 'X-Title': 'HereFishy' },
      });
    }
    if (provider === 'groq') {
      return callOpenAiCompatible({
        url: 'https://api.groq.com/openai/v1/chat/completions',
        apiKey,
        model,
        planTier,
        providerName: meta.name,
        systemPrompt,
        messages,
      });
    }
    return callOpenAiCompatible({
      url: customUrl,
      apiKey,
      model,
      planTier,
      providerName: meta.name,
      systemPrompt,
      messages,
    });
  };

  try {
    return await invokeWithModel(primaryModel);
  } catch (err) {
    if (fallbackModel && fallbackModel !== primaryModel && isModelDeprecatedOrNotFoundError(err)) {
      return await invokeWithModel(fallbackModel);
    }
    throw err;
  }
}

export async function testAiConnection(aiConfig) {
  return askAiProvider({
    aiConfig,
    question: 'Reply with "Connected to HereFishy" and nothing else.',
    history: [],
    context: {},
  });
}
