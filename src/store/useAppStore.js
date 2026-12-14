import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Storage } from '../utils/storage';

function makeId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return String(Date.now()) + Math.random().toString(36).slice(2);
}

export function normalizeTackleItem(item, defaultCategory = 'bait') {
  if (typeof item === 'string') {
    return {
      id: makeId(),
      name: item.trim() || 'Unnamed',
      brand: '',
      category: defaultCategory,
      color: '',
      notes: '',
      imageId: null,
      inStock: true,
      createdAt: new Date().toISOString(),
    };
  }
  const obj = item && typeof item === 'object' ? item : {};
  const category =
    obj.category === 'dip' || obj.category === 'floatie' || obj.category === 'bait'
      ? obj.category
      : defaultCategory;
  return {
    id: obj.id || makeId(),
    name: (obj.name || '').trim() || 'Unnamed',
    brand: (obj.brand || '').trim(),
    category,
    color: (obj.color || '').trim(),
    floatieType: (obj.floatieType || '').trim(),
    notes: (obj.notes || '').trim(),
    imageId: obj.imageId || null,
    inStock: obj.inStock !== false,
    createdAt: obj.createdAt || new Date().toISOString(),
  };
}

export function normalizeTackleList(list, defaultCategory) {
  if (!Array.isArray(list)) return [];
  return list.map((item) => normalizeTackleItem(item, defaultCategory));
}

export function isAiConfigured(settings) {
  const ai = settings?.ai;
  if (!ai) return false;
  if (ai.provider === 'custom') {
    return Boolean((ai.baseUrl || '').trim());
  }
  return Boolean((ai.apiKey || '').trim());
}

function getSettingsKeyForCategory(category) {
  if (category === 'dip') return 'dips';
  if (category === 'floatie') return 'floatieTypes';
  return 'baits';
}

function normalizeFeedBait(feedBait) {
  if (!feedBait) return null;
  let dips = Array.isArray(feedBait.dips) ? feedBait.dips.filter((d) => d && (d.id || d.name)) : [];
  if (dips.length === 0 && (feedBait.dipId || feedBait.dipName)) {
    dips = [{ id: feedBait.dipId || makeId(), name: feedBait.dipName || 'Dip' }];
  }
  if (!feedBait.baitId && !feedBait.baitName && dips.length === 0) {
    return null;
  }
  return {
    baitId: feedBait.baitId || null,
    baitName: feedBait.baitName || null,
    dips,
  };
}

function resolveGearSnapshot(cast, settings) {
  const setups = settings?.equipment?.setups || [];
  const eqRods = settings?.equipment?.rods || [];
  const eqReels = settings?.equipment?.reels || [];

  const setup = cast.setupId ? setups.find((s) => s.id === cast.setupId) : null;
  const rodId = cast.rodId || setup?.rodId || cast.equipment?.rod || null;
  const reelId = cast.reelId || setup?.reelId || cast.equipment?.reel || null;

  const rodObj = rodId ? eqRods.find((r) => r.id === rodId) : null;
  const reelObj = reelId ? eqReels.find((r) => r.id === reelId) : null;

  return {
    setupId: setup?.id || cast.setupId || null,
    setupName: setup?.name || cast.setupName || null,
    rodId,
    rodName: rodObj?.name || cast.rodName || null,
    reelId,
    reelName: reelObj?.name || cast.reelName || null,
  };
}

const defaultSettings = {
  presentationStyles: ['Specimen', 'Papgooi'],
  baits: [
    { id: 'bait-1', name: 'Mieliebom', category: 'bait' },
    { id: 'bait-2', name: 'Sweetcorn', category: 'bait' },
    { id: 'bait-3', name: 'Rietvlei Trace', category: 'trace' },
    { id: 'bait-4', name: 'Boilie', category: 'bait' },
    { id: 'bait-5', name: 'Worm', category: 'bait' },
  ],
  dips: [
    { id: 'dip-1', name: 'Sweetcorn Dip' },
    { id: 'dip-2', name: 'Spicy Dip' },
  ],
  floatieTypes: [
    { id: 'float-1', name: 'Yellow Floatie' },
    { id: 'float-2', name: 'Red Floatie' },
    { id: 'float-3', name: 'Standard Floatie' },
  ],
  equipment: {
    rods: [
      { id: 'eq-rod-1', name: 'BAT Carp Hunter #1' },
      { id: 'eq-rod-2', name: 'BAT Carp Hunter #2' },
    ],
    reels: [
      { id: 'eq-reel-1', name: 'BAT Siren 5000' },
      { id: 'eq-reel-2', name: 'React 8000 Surf' },
    ],
    setups: [],
  },
  ai: {
    provider: 'gemini',
    planTier: 'free',
    apiKey: '',
    baseUrl: '',
    modelOverrides: {},
  },
  aiPromptsSilenced: false,
  blocks: {
    weather: true,
    'ai-assistant': true,
  },
};

export const useAppStore = create(
  persist(
    (set, get) => ({
      casts: [],
      logs: [],
      settings: defaultSettings,
      weather: null,
      weatherVenueId: 'vaal-dam',
      stagedTacklePhoto: null,

      setStagedTacklePhoto: (photo) => set({ stagedTacklePhoto: photo || null }),
      clearStagedTacklePhoto: () => set({ stagedTacklePhoto: null }),

      setWeather: (weather) => set({ weather }),
      setWeatherVenueId: (weatherVenueId) => set({ weatherVenueId }),

      updateAiSettings: (updates) =>
        set((state) => ({
          settings: {
            ...state.settings,
            ai: {
              ...(state.settings.ai || defaultSettings.ai),
              ...updates,
            },
          },
        })),

      setAiPlanTier: (planTier) =>
        set((state) => ({
          settings: {
            ...state.settings,
            ai: {
              ...(state.settings.ai || defaultSettings.ai),
              planTier: planTier === 'paid' ? 'paid' : 'free',
            },
          },
        })),

      setAiModelOverride: (providerId, planTier, modelId) =>
        set((state) => {
          const prevAi = state.settings.ai || defaultSettings.ai;
          const prevOverrides = prevAi.modelOverrides || {};
          const prevProvider = prevOverrides[providerId] || {};
          return {
            settings: {
              ...state.settings,
              ai: {
                ...prevAi,
                modelOverrides: {
                  ...prevOverrides,
                  [providerId]: {
                    ...prevProvider,
                    [planTier]: modelId,
                  },
                },
              },
            },
          };
        }),

      setAiPromptsSilenced: (silenced) =>
        set((state) => ({
          settings: {
            ...state.settings,
            aiPromptsSilenced: Boolean(silenced),
          },
        })),

      toggleBlock: (blockId) =>
        set((state) => {
          const current = state.settings.blocks || defaultSettings.blocks;
          return {
            settings: {
              ...state.settings,
              blocks: {
                ...current,
                [blockId]: current[blockId] === false ? true : false,
              },
            },
          };
        }),

      // ---- Settings ----
      addPresentationStyle: (name) =>
        set((state) => ({
          settings: {
            ...state.settings,
            presentationStyles: [...state.settings.presentationStyles, name.trim()],
          },
        })),
      removePresentationStyle: (name) =>
        set((state) => ({
          settings: {
            ...state.settings,
            presentationStyles: state.settings.presentationStyles.filter((s) => s !== name),
          },
        })),

      addBait: (name, category = 'bait') =>
        set((state) => ({
          settings: {
            ...state.settings,
            baits: [
              ...state.settings.baits,
              normalizeTackleItem({ name, category: category === 'trace' ? 'bait' : category }, 'bait'),
            ],
          },
        })),
      removeBait: (id) =>
        set((state) => ({
          settings: {
            ...state.settings,
            baits: state.settings.baits.filter((b) => b.id !== id),
          },
        })),

      addDip: (name) =>
        set((state) => ({
          settings: {
            ...state.settings,
            dips: [...state.settings.dips, normalizeTackleItem({ name }, 'dip')],
          },
        })),
      removeDip: (id) =>
        set((state) => ({
          settings: {
            ...state.settings,
            dips: state.settings.dips.filter((d) => d.id !== id),
          },
        })),

      addFloatieType: (name) =>
        set((state) => ({
          settings: {
            ...state.settings,
            floatieTypes: [
              ...state.settings.floatieTypes,
              normalizeTackleItem({ name }, 'floatie'),
            ],
          },
        })),
      removeFloatieType: (id) =>
        set((state) => ({
          settings: {
            ...state.settings,
            floatieTypes: state.settings.floatieTypes.filter((f) => f.id !== id),
          },
        })),

      addTackleItem: (item) => {
        const normalized = normalizeTackleItem(item, item?.category || 'bait');
        const key = getSettingsKeyForCategory(normalized.category);
        set((state) => ({
          settings: {
            ...state.settings,
            [key]: [...(state.settings[key] || []), normalized],
          },
        }));
        return normalized;
      },

      updateTackleItem: (category, id, updates) => {
        const key = getSettingsKeyForCategory(category);
        set((state) => ({
          settings: {
            ...state.settings,
            [key]: (state.settings[key] || []).map((item) =>
              item.id === id ? normalizeTackleItem({ ...item, ...updates, id }, category) : item
            ),
          },
        }));
      },

      toggleTackleInStock: (category, id) => {
        const key = getSettingsKeyForCategory(category);
        set((state) => ({
          settings: {
            ...state.settings,
            [key]: (state.settings[key] || []).map((item) =>
              item.id === id ? { ...item, inStock: item.inStock === false } : item
            ),
          },
        }));
      },

      removeTackleItem: (category, id) => {
        const key = getSettingsKeyForCategory(category);
        set((state) => ({
          settings: {
            ...state.settings,
            [key]: (state.settings[key] || []).filter((item) => item.id !== id),
          },
        }));
      },

      addEquipment: (type, name) =>
        set((state) => ({
          settings: {
            ...state.settings,
            equipment: {
              ...state.settings.equipment,
              [type]: [...(state.settings.equipment[type] || []), { id: makeId(), name: name.trim() }],
            },
          },
        })),
      removeEquipment: (type, id) =>
        set((state) => ({
          settings: {
            ...state.settings,
            equipment: {
              ...state.settings.equipment,
              [type]: (state.settings.equipment[type] || []).filter((e) => e.id !== id),
            },
          },
        })),

      addSetup: (setup) => {
        const id = makeId();
        set((state) => ({
          settings: {
            ...state.settings,
            equipment: {
              ...state.settings.equipment,
              setups: [...(state.settings.equipment.setups || []), { ...setup, id }],
            },
          },
        }));
        return id;
      },
      updateSetup: (id, updates) =>
        set((state) => ({
          settings: {
            ...state.settings,
            equipment: {
              ...state.settings.equipment,
              setups: (state.settings.equipment.setups || []).map((s) =>
                s.id === id ? { ...s, ...updates, id } : s
              ),
            },
          },
        })),
      removeSetup: (id) =>
        set((state) => ({
          settings: {
            ...state.settings,
            equipment: {
              ...state.settings.equipment,
              setups: (state.settings.equipment.setups || []).filter((s) => s.id !== id),
            },
          },
        })),

      // ---- Active Casts ----
      startCast: (cast) => {
        const id = makeId();
        const feedBait = normalizeFeedBait(cast.feedBait);
        set((state) => ({
          casts: [
            ...state.casts,
            {
              label: cast.label || 'Cast',
              setupId: cast.setupId || null,
              rodId: cast.rodId || null,
              reelId: cast.reelId || null,
              presentations: cast.presentations || [],
              hooks: cast.hooks || [],
              feedBait,
              alarmMinutes: cast.alarmMinutes || null,
              id,
              isActive: true,
              castTime: cast.castTime || new Date().toISOString(),
            },
          ],
        }));
        return id;
      },

      stageCast: (cast) => {
        const id = makeId();
        const feedBait = normalizeFeedBait(cast.feedBait);
        set((state) => ({
          casts: [
            ...state.casts,
            {
              label: cast.label || 'Staged Cast',
              setupId: cast.setupId || null,
              rodId: cast.rodId || null,
              reelId: cast.reelId || null,
              presentations: cast.presentations || [],
              hooks: cast.hooks || [],
              feedBait,
              alarmMinutes: cast.alarmMinutes || null,
              id,
              isActive: false,
              castTime: null,
            },
          ],
        }));
        return id;
      },

      launchStagedCast: (id) =>
        set((state) => ({
          casts: state.casts.map((c) =>
            c.id === id ? { ...c, isActive: true, castTime: new Date().toISOString() } : c
          ),
        })),

      updateCast: (id, updates) =>
        set((state) => ({
          casts: state.casts.map((c) => {
            if (c.id !== id) return c;
            const next = { ...c, ...updates };
            if ('feedBait' in updates) {
              next.feedBait = normalizeFeedBait(updates.feedBait);
            }
            if (version < 4) {
              next = {
                ...next,
                settings: {
                  ...defaultSettings,
                  ...(next.settings || {}),
                  baits: normalizeTackleList(next.settings?.baits || defaultSettings.baits, 'bait'),
                  dips: normalizeTackleList(next.settings?.dips || defaultSettings.dips, 'dip'),
                  floatieTypes: normalizeTackleList(
                    next.settings?.floatieTypes || defaultSettings.floatieTypes,
                    'floatie'
                  ),
                },
              };
            }
            return next;
          }),
        })),

      cancelCast: (id) =>
        set((state) => ({
          casts: state.casts.filter((c) => c.id !== id),
        })),

      setCastAlarm: (id, minutes) =>
        set((state) => ({
          casts: state.casts.map((c) =>
            c.id === id ? { ...c, alarmMinutes: minutes } : c
          ),
        })),

      // ---- Cast Outcomes & Logging ----
      logCatch: (castId, species, weight, length) => {
        const state = get();
        const cast = state.casts.find((c) => c.id === castId);
        if (!cast) return;
        const gear = resolveGearSnapshot(cast, state.settings);
        set((st) => ({
          casts: st.casts.filter((c) => c.id !== castId),
          logs: [
            ...st.logs,
            {
              id: makeId(),
              castId,
              castLabel: cast.label,
              ...gear,
              type: 'catch',
              presentations: cast.presentations || [],
              hooks: cast.hooks || [],
              feedBait: normalizeFeedBait(cast.feedBait),
              species: species || null,
              weight: weight || null,
              length: length || null,
              castTime: cast.castTime,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
      },

      stopCast: (castId) => {
        const state = get();
        const cast = state.casts.find((c) => c.id === castId);
        if (!cast) return;
        const gear = resolveGearSnapshot(cast, state.settings);
        set((st) => ({
          casts: st.casts.filter((c) => c.id !== castId),
          logs: [
            ...st.logs,
            {
              id: makeId(),
              castId,
              castLabel: cast.label,
              ...gear,
              type: 'no-action',
              presentations: cast.presentations || [],
              hooks: cast.hooks || [],
              feedBait: normalizeFeedBait(cast.feedBait),
              species: null,
              weight: null,
              castTime: cast.castTime,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
      },

      recast: (castId) => {
        const state = get();
        const cast = state.casts.find((c) => c.id === castId);
        if (!cast) return;
        const gear = resolveGearSnapshot(cast, state.settings);
        set((st) => ({
          casts: st.casts.map((c) =>
            c.id === castId ? { ...c, isActive: true, castTime: new Date().toISOString() } : c
          ),
          logs: [
            ...st.logs,
            {
              id: makeId(),
              castId,
              castLabel: cast.label,
              ...gear,
              type: 'no-action',
              presentations: cast.presentations || [],
              hooks: cast.hooks || [],
              feedBait: normalizeFeedBait(cast.feedBait),
              species: null,
              weight: null,
              castTime: cast.castTime,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
      },

      updateLog: (logId, updates) =>
        set((state) => ({
          logs: state.logs.map((l) => {
            if (l.id !== logId) return l;
            const merged = { ...l, ...updates };
            const gear = resolveGearSnapshot(
              {
                setupId: merged.setupId,
                setupName: updates.setupId !== undefined ? null : l.setupName,
                rodId: merged.rodId,
                rodName: updates.rodId !== undefined ? null : l.rodName,
                reelId: merged.reelId,
                reelName: updates.reelId !== undefined ? null : l.reelName,
              },
              state.settings
            );
            return {
              ...merged,
              ...gear,
              feedBait:
                'feedBait' in updates ? normalizeFeedBait(updates.feedBait) : l.feedBait,
            };
          }),
        })),

      removeLog: (logId) =>
        set((state) => ({
          logs: state.logs.filter((l) => l.id !== logId),
        })),
    }),
    {
      name: 'herefishy-storage',
      version: 4,
      storage: createJSONStorage(() => Storage),
      migrate: (persistedState, version) => {
        if (!persistedState || typeof persistedState !== 'object') return persistedState;
        let next = persistedState;
        if (version < 2) {
          const oldRods = Array.isArray(next.rods) ? next.rods : [];
          const migratedCasts = oldRods
            .filter((r) => r.isActive)
            .map((r, idx) => ({
              id: r.id || makeId(),
              label: r.name || `Cast ${idx + 1}`,
              setupId: r.setupId || null,
              rodId: r.equipment?.rod || null,
              reelId: r.equipment?.reel || null,
              presentations: r.presentations || [],
              hooks: r.hooks || [],
              feedBait: normalizeFeedBait(r.feedBait),
              alarmMinutes: r.alarmMinutes || null,
              isActive: true,
              castTime: r.castTime || new Date().toISOString(),
            }));

          const oldLogs = Array.isArray(next.logs) ? next.logs : [];
          const migratedLogs = oldLogs.map((l) => ({
            ...l,
            castId: l.castId || l.rodId || null,
            castLabel: l.castLabel || l.rodName || 'Cast',
            setupId: l.setupId || null,
            setupName: l.setupName || null,
            rodId: l.equipment?.rod || null,
            rodName: l.rodName || null,
            type: l.type === 're-bait' ? 'no-action' : l.type,
            feedBait: normalizeFeedBait(l.feedBait),
          }));

          const { rods: _removed, ...rest } = next;
          next = {
            ...rest,
            casts: Array.isArray(next.casts) ? next.casts : migratedCasts,
            logs: migratedLogs,
          };
        }
        if (version < 3) {
          next = {
            ...next,
            weather: next.weather || null,
            weatherVenueId: next.weatherVenueId || 'vaal-dam',
            settings: {
              ...defaultSettings,
              ...(next.settings || {}),
              ai: {
                ...defaultSettings.ai,
                ...(next.settings?.ai || {}),
              },
              blocks: {
                ...defaultSettings.blocks,
                ...(next.settings?.blocks || {}),
              },
            },
          };
        }
        if (version < 4) {
          next = {
            ...next,
            settings: {
              ...defaultSettings,
              ...(next.settings || {}),
              baits: normalizeTackleList(next.settings?.baits || defaultSettings.baits, 'bait'),
              dips: normalizeTackleList(next.settings?.dips || defaultSettings.dips, 'dip'),
              floatieTypes: normalizeTackleList(
                next.settings?.floatieTypes || defaultSettings.floatieTypes,
                'floatie'
              ),
            },
          };
        }
        return next;
      },
    }
  )
);
