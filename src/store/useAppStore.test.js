import { describe, it, expect, beforeEach } from 'vitest';
import {
  useAppStore,
  normalizeTackleItem,
  normalizeTackleList,
  isAiConfigured,
} from './useAppStore';
import { resolveModelForPlan } from '../services/aiService';
import { saveTackleImage, getTackleImage, deleteTackleImage } from '../services/tackleboxMedia';

describe('Tacklebox schema & normalization', () => {
  beforeEach(() => {
    useAppStore.setState({
      casts: [],
      logs: [],
      settings: {
        ...useAppStore.getState().settings,
        baits: [],
        dips: [],
        floatieTypes: [],
      },
    });
  });

  it('normalizes legacy string entries into structured tacklebox items', () => {
    const item = normalizeTackleItem('  Bunspice  ', 'dip');
    expect(item.name).toBe('Bunspice');
    expect(item.category).toBe('dip');
    expect(item.inStock).toBe(true);
    expect(item.imageId).toBeNull();
    expect(typeof item.id).toBe('string');
  });

  it('normalizes mixed arrays of strings and partial objects', () => {
    const list = normalizeTackleList(
      ['Mieliebom', { id: 'b-1', name: 'Sweetcorn', brand: 'Supercast', inStock: false }],
      'bait'
    );
    expect(list).toHaveLength(2);
    expect(list[0].category).toBe('bait');
    expect(list[1].brand).toBe('Supercast');
    expect(list[1].inStock).toBe(false);
  });

  it('supports adding, updating, toggling inStock, and removing tacklebox items', () => {
    const store = useAppStore.getState();
    const created = store.addTackleItem({
      name: 'Garlic Hard Floats',
      brand: 'Supercast',
      category: 'floatie',
      color: 'Yellow',
      notes: 'Great for murky water',
      imageId: 'img-123',
    });

    expect(useAppStore.getState().settings.floatieTypes).toHaveLength(1);
    expect(created.inStock).toBe(true);

    store.toggleTackleInStock('floatie', created.id);
    expect(useAppStore.getState().settings.floatieTypes[0].inStock).toBe(false);

    store.updateTackleItem('floatie', created.id, { color: 'White' });
    expect(useAppStore.getState().settings.floatieTypes[0].color).toBe('White');

    store.removeTackleItem('floatie', created.id);
    expect(useAppStore.getState().settings.floatieTypes).toHaveLength(0);
  });
});

describe('tackleboxMedia fallback storage', () => {
  it('saves, reads, and deletes image data URLs when IndexedDB is unavailable', async () => {
    await saveTackleImage('img-test', 'data:image/jpeg;base64,abc123');
    expect(await getTackleImage('img-test')).toBe('data:image/jpeg;base64,abc123');
    await deleteTackleImage('img-test');
    expect(await getTackleImage('img-test')).toBeNull();
  });
});

describe('AI configuration, plan-based model mapping, and silence state', () => {
  it('maps Gemini Free Tier to gemini-3.5-flash-lite and Paid Tier to gemini-4-hydrogen', () => {
    expect(resolveModelForPlan('gemini', 'free')).toBe('gemini-3.5-flash-lite');
    expect(resolveModelForPlan('gemini', 'paid')).toBe('gemini-4-hydrogen');
  });

  it('detects unconfigured vs configured AI state and persists aiPromptsSilenced', () => {
    const store = useAppStore.getState();
    store.updateAiSettings({ provider: 'gemini', apiKey: '' });
    expect(isAiConfigured(useAppStore.getState().settings)).toBe(false);

    store.updateAiSettings({ provider: 'gemini', apiKey: 'test-key-123' });
    expect(isAiConfigured(useAppStore.getState().settings)).toBe(true);

    store.setAiPromptsSilenced(true);
    expect(useAppStore.getState().settings.aiPromptsSilenced).toBe(true);
    store.setAiPromptsSilenced(false);
    expect(useAppStore.getState().settings.aiPromptsSilenced).toBe(false);
  });
});
