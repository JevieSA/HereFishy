import { getProviderMeta, resolveModelForPlan } from '../services/aiService';

const SCAN_SYSTEM_PROMPT = [
  'You are a fishing tackle label reader.',
  'Extract every fishing dip, floatie, or bait bottle/tub visible in the photo.',
  'Respond ONLY with valid JSON in this exact shape (no markdown fences):',
  '{"items":[{"category":"dip|floatie|bait","name":"...","brand":"...","color":"...","notes":"..."}]}',
].join(' ');

function parseVisionJson(rawText) {
  const cleaned = (rawText || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned);
  return Array.isArray(parsed?.items) ? parsed.items : [];
}

function splitDataUrl(dataUrl) {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl || '');
  if (!match) return { mimeType: 'image/jpeg', base64: '' };
  return { mimeType: match[1], base64: match[2] };
}

async function fetchWithRetry(url, options) {
  try {
    return await fetch(url, options);
  } catch (err) {
    // Mobile browsers sometimes briefly drop network right after returning from the native camera app
    await new Promise((r) => setTimeout(r, 800));
    return await fetch(url, options);
  }
}

async function scanWithGemini({ apiKey, model, imageDataUrl, prompt }) {
  const { mimeType, base64 } = splitDataUrl(imageDataUrl);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetchWithRetry(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SCAN_SYSTEM_PROMPT }] },
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt || 'Read the label(s) on this fishing tackle/bait.' },
            { inlineData: { mimeType, data: base64 } },
          ],
        },
      ],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini returned HTTP ${res.status}`);
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  return parseVisionJson(text);
}

async function scanWithOpenAiCompatible({ url, apiKey, model, imageDataUrl, prompt }) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: SCAN_SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt || 'Read the label(s) on this fishing tackle/bait.' },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ],
        },
      ],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Provider returned HTTP ${res.status}`);
  }
  const text = data?.choices?.[0]?.message?.content || '';
  return parseVisionJson(text);
}

export async function scanTackleImage(imageDataUrl, { prompt = '', aiConfig = null } = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      items: [],
      status: 'offline',
      message: 'You are offline — enter the item details below to save it to your tacklebox.',
    };
  }

  const provider = aiConfig?.provider || 'gemini';
  const apiKey = (aiConfig?.apiKey || '').trim();
  const baseUrl = (aiConfig?.baseUrl || '').trim();
  const hasByok = provider === 'custom' ? Boolean(baseUrl) : Boolean(apiKey);

  if (hasByok) {
    const meta = getProviderMeta(provider);
    const model = resolveModelForPlan(provider, aiConfig?.planTier || 'free', aiConfig?.modelOverrides);
    try {
      let items = [];
      if (provider === 'gemini') {
        items = await scanWithGemini({ apiKey, model, imageDataUrl, prompt });
      } else if (provider === 'openai') {
        items = await scanWithOpenAiCompatible({
          url: 'https://api.openai.com/v1/chat/completions',
          apiKey,
          model,
          imageDataUrl,
          prompt,
        });
      } else if (provider === 'openrouter') {
        items = await scanWithOpenAiCompatible({
          url: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey,
          model,
          imageDataUrl,
          prompt,
        });
      } else if (provider === 'custom') {
        items = await scanWithOpenAiCompatible({
          url: baseUrl,
          apiKey,
          model,
          imageDataUrl,
          prompt,
        });
      } else {
        throw new Error(`${meta.name} vision scanning is not supported directly in browser.`);
      }

      return {
        items,
        status: 'ok',
        message: items.length
          ? `Detected ${items.length} item${items.length === 1 ? '' : 's'} via ${meta.name}. Review and confirm below.`
          : `${meta.name} could not read any label text. Enter the details below to save.`,
      };
    } catch (err) {
      return {
        items: [],
        status: 'error',
        message: `${meta.name} scan failed: ${err?.message || 'Unknown error'}. You can still enter details manually below.`,
      };
    }
  }

  try {
    const res = await fetch('/api/scan-tackle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: imageDataUrl, prompt: prompt || undefined }),
    });

    if (res.status === 404 || res.status === 405 || res.status === 501) {
      return {
        items: [],
        status: 'unconfigured',
        message:
          'Add an AI key in Settings → Preferences to auto-read labels, or fill in the details below to save manually.',
      };
    }

    if (!res.ok) {
      return {
        items: [],
        status: 'error',
        message: `Scan service returned ${res.status}. You can still enter details manually below.`,
      };
    }

    const data = await res.json();
    const rawItems = Array.isArray(data?.items) ? data.items : [];
    return {
      items: rawItems,
      status: 'ok',
      message: rawItems.length
        ? `Detected ${rawItems.length} item${rawItems.length === 1 ? '' : 's'}. Review and confirm below.`
        : 'No label text detected. Enter the details below to save.',
    };
  } catch (_) {
    return {
      items: [],
      status: 'unconfigured',
      message:
        'Add an AI key in Settings → Preferences to auto-read labels, or fill in the details below to save manually.',
    };
  }
}
