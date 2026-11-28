export const AI_PROVIDERS = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    requiresKey: true,
    note: 'Works directly from the browser (CORS-enabled). Free personal API keys available in Google AI Studio.',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    requiresKey: true,
    note: 'Uses your OpenAI API key directly from this browser.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    defaultModel: 'google/gemini-2.0-flash-001',
    requiresKey: true,
    note: 'Single API key for Claude, GPT, Gemini, DeepSeek, and Llama models.',
  },
  {
    id: 'groq',
    name: 'Groq',
    defaultModel: 'llama-3.3-70b-versatile',
    requiresKey: true,
    note: 'Very fast OpenAI-compatible inference with a free tier.',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    defaultModel: 'claude-3-5-haiku-latest',
    requiresKey: true,
    note: 'Direct browser BYOK mode (sends anthropic-dangerous-direct-browser-access header).',
  },
  {
    id: 'custom',
    name: 'Custom (OpenAI-Compatible / Ollama)',
    defaultModel: 'llama3.2',
    requiresKey: false,
    note: 'Point to any OpenAI-compatible chat/completions URL (e.g. local Ollama or your own proxy).',
  },
];

export function getProviderMeta(providerId) {
  return AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
}

function summarizeSessionStats(logs = []) {
  if (!logs.length) return 'No completed casts logged yet.';
  const catches = logs.filter((l) => l.type === 'catch').length;
  const blanks = logs.length - catches;

  const dipCounts = new Map();
  logs.forEach((l) => {
    const isCatch = l.type === 'catch';
    const dips = Array.isArray(l.feedBait?.dips)
      ? l.feedBait.dips.map((d) => d.name).filter(Boolean)
      : l.feedBait?.dipName
      ? [l.feedBait.dipName]
      : [];
    dips.forEach((name) => {
      const cur = dipCounts.get(name) || { catches: 0, casts: 0 };
      cur.casts += 1;
      if (isCatch) cur.catches += 1;
      dipCounts.set(name, cur);
    });
  });

  const dipSummary = Array.from(dipCounts.entries())
    .map(([name, c]) => `${name}: ${c.catches}/${c.casts} catches`)
    .join('; ');

  return `${logs.length} completed casts (${catches} catches, ${blanks} no-action).${
    dipSummary ? ` Dip performance: ${dipSummary}.` : ''
  }`;
}

export function buildFishingSystemPrompt({ weather, settings, casts = [], logs = [] }) {
  const weatherLine = weather
    ? `${weather.locationName}: ${weather.tempC}°C (${weather.conditionLabel}), Wind ${weather.windKmh} km/h ${weather.windDir}, Pressure ${weather.pressureHpa} hPa (${weather.pressureTrend}, ${weather.pressureDelta >= 0 ? '+' : ''}${weather.pressureDelta} hPa), Cloud ${weather.cloudCover}%, Moon: ${weather.moon?.name} (${weather.moon?.illumination}%).`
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
            const dipNames = (c.feedBait?.dips || []).map((d) => d.name).join('+');
            const rig = [c.feedBait?.baitName, dipNames].filter(Boolean).join(' / ') || 'no bait logged';
            return `${c.label} (${mins}m in water, ${rig})`;
          })
          .join('; ')
      : 'None in the water.';

  return [
    'You are an experienced South African fishing guide embedded inside the HereFishy app.',
    'You specialize in SA freshwater (Papgooi, Specimen carp, bass, barbel, yellowfish) and SA coastal angling.',
    'Keep answers concise, practical for someone sitting at the swim (bullet points, max ~120 words unless asked for detail).',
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

async function callGemini({ apiKey, model, systemPrompt, messages }) {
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
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini API error (${res.status})`);
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  if (!text) throw new Error('Gemini returned an empty response.');
  return text.trim();
}

async function callAnthropic({ apiKey, model, systemPrompt, messages }) {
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
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Anthropic API error (${res.status})`);
  }
  const text = data?.content?.map((c) => c.text).join('') || '';
  if (!text) throw new Error('Claude returned an empty response.');
  return text.trim();
}

async function callOpenAiCompatible({ url, apiKey, model, systemPrompt, messages, extraHeaders = {} }) {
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
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || data?.message || `AI API error (${res.status})`);
  }
  const text = data?.choices?.[0]?.message?.content || '';
  if (!text) throw new Error('Provider returned an empty response.');
  return text.trim();
}

export async function askAiProvider({ aiConfig, question, history = [], context = {} }) {
  const provider = aiConfig?.provider || 'gemini';
  const meta = getProviderMeta(provider);
  const model = (aiConfig?.model || '').trim() || meta.defaultModel;
  const apiKey = (aiConfig?.apiKey || '').trim();
  const customUrl = (aiConfig?.baseUrl || '').trim();

  if (meta.requiresKey && !apiKey) {
    throw new Error(`No API key set for ${meta.name}. Configure it in Settings → AI Provider.`);
  }
  if (provider === 'custom' && !customUrl) {
    throw new Error('Please enter a Custom Endpoint URL in Settings → AI Provider.');
  }

  const systemPrompt = buildFishingSystemPrompt(context);
  const recentHistory = history.slice(-6).map((m) => ({ role: m.role, content: m.content }));
  const messages = [...recentHistory, { role: 'user', content: question.trim() }];

  if (provider === 'gemini') {
    return callGemini({ apiKey, model, systemPrompt, messages });
  }
  if (provider === 'anthropic') {
    return callAnthropic({ apiKey, model, systemPrompt, messages });
  }
  if (provider === 'openai') {
    return callOpenAiCompatible({
      url: 'https://api.openai.com/v1/chat/completions',
      apiKey,
      model,
      systemPrompt,
      messages,
    });
  }
  if (provider === 'openrouter') {
    return callOpenAiCompatible({
      url: 'https://openrouter.ai/api/v1/chat/completions',
      apiKey,
      model,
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
      systemPrompt,
      messages,
    });
  }
  return callOpenAiCompatible({
    url: customUrl,
    apiKey,
    model,
    systemPrompt,
    messages,
  });
}

export async function testAiConnection(aiConfig) {
  return askAiProvider({
    aiConfig,
    question: 'Reply with "Connected to HereFishy" and nothing else.',
    history: [],
    context: {},
  });
}
