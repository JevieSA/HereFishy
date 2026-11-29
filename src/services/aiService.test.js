import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  resolveModelForPlan,
  resolveFallbackModelForPlan,
  askAiProvider,
} from './aiService';

describe('aiService model resolution & fallback', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('resolves primary and fallback models from AI_TIER_MODELS and respects overrides', () => {
    expect(resolveModelForPlan('gemini', 'free')).toBe('gemini-3.5-flash-lite');
    expect(resolveModelForPlan('gemini', 'paid')).toBe('gemini-4-hydrogen');
    expect(resolveFallbackModelForPlan('gemini', 'free')).toBe('gemini-3.5-flash');

    expect(
      resolveModelForPlan('gemini', 'free', { gemini: { free: 'custom-gemini-test' } })
    ).toBe('custom-gemini-test');
  });

  it('retries once with fallback model on 404 model-not-found error', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        headers: { get: () => null },
        json: async () => ({ error: { message: 'Model not found' } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'Fallback succeeded' }] } }],
        }),
      });

    const reply = await askAiProvider({
      aiConfig: { provider: 'gemini', planTier: 'free', apiKey: 'test-key' },
      question: 'Best dip?',
    });

    expect(reply).toBe('Fallback succeeded');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toContain('gemini-3.5-flash-lite');
    expect(fetchMock.mock.calls[1][0]).toContain('gemini-3.5-flash');
  });
});
