import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Storage } from '../utils/storage';

function makeId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return String(Date.now()) + Math.random().toString(36).slice(2);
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
      { id: 'eq-rod-1', name: 'BAT Capr Hunter' },
      { id: 'eq-rod-2', name: 'BAT Capr Hunter' },
    ],
    reels: [
      { id: 'eq-reel-1', name: 'BAT Siren 5000' },
      { id: 'eq-reel-2', name: 'React 8000 Surf' },
    ],
    setups: [],
  },
};

export const useAppStore = create(
  persist(
    (set, get) => ({
      rods: [],
      logs: [],
      settings: defaultSettings,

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

      addBait: (name, category) =>
        set((state) => ({
          settings: {
            ...state.settings,
            baits: [...state.settings.baits, { id: makeId(), name: name.trim(), category }],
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
            dips: [...state.settings.dips, { id: makeId(), name: name.trim() }],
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
            floatieTypes: [...state.settings.floatieTypes, { id: makeId(), name: name.trim() }],
          },
        })),
      removeFloatieType: (id) =>
        set((state) => ({
          settings: {
            ...state.settings,
            floatieTypes: state.settings.floatieTypes.filter((f) => f.id !== id),
          },
        })),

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

      addSetup: (setup) =>
        set((state) => ({
          settings: {
            ...state.settings,
            equipment: {
              ...state.settings.equipment,
              setups: [...(state.settings.equipment.setups || []), { ...setup, id: makeId() }],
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

      // ---- Rods ----
      addRod: (rod) =>
        set((state) => ({
          rods: [
            ...state.rods,
            {
              ...rod,
              id: makeId(),
              isActive: true,
              castTime: new Date().toISOString(),
            },
          ],
        })),

      updateRod: (id, updates) =>
        set((state) => ({
          rods: state.rods.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        })),

      removeRod: (id) =>
        set((state) => ({
          rods: state.rods.filter((r) => r.id !== id),
        })),

      toggleRodActive: (id) =>
        set((state) => ({
          rods: state.rods.map((r) => {
            if (r.id !== id) return r;
            const nextActive = !r.isActive;
            return {
              ...r,
              isActive: nextActive,
              castTime: nextActive ? new Date().toISOString() : null,
            };
          }),
        })),

      setRodAlarm: (id, minutes) =>
        set((state) => ({
          rods: state.rods.map((r) =>
            r.id === id ? { ...r, alarmMinutes: minutes } : r
          ),
        })),

      // ---- Logging ----
      catchFish: (rodId, species, weight) => {
        const rod = get().rods.find((r) => r.id === rodId);
        if (!rod) return;
        set((state) => ({
          rods: state.rods.map((r) =>
            r.id === rodId ? { ...r, isActive: false, castTime: null } : r
          ),
          logs: [
            ...state.logs,
            {
              id: makeId(),
              rodId,
              rodName: rod.name,
              type: 'catch',
              presentations: rod.presentations || [],
              hooks: rod.hooks || [],
              feedBait: rod.feedBait || null,
              species: species || null,
              weight: weight || null,
              castTime: rod.castTime,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
      },

      reBait: (rodId) => {
        const rod = get().rods.find((r) => r.id === rodId);
        if (!rod) return;
        set((state) => ({
          rods: state.rods.map((r) =>
            r.id === rodId ? { ...r, castTime: new Date().toISOString() } : r
          ),
          logs: [
            ...state.logs,
            {
              id: makeId(),
              rodId,
              rodName: rod.name,
              type: 're-bait',
              presentations: rod.presentations || [],
              hooks: rod.hooks || [],
              feedBait: rod.feedBait || null,
              species: null,
              weight: null,
              castTime: rod.castTime,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
      },

      removeLog: (logId) =>
        set((state) => ({
          logs: state.logs.filter((l) => l.id !== logId),
        })),
    }),
    {
      name: 'herefishy-storage',
      storage: createJSONStorage(() => Storage),
    }
  )
);

