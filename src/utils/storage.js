const isWeb = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

export const Storage = {
  getItem: async (name) => {
    if (isWeb) {
      const str = window.localStorage.getItem(name);
      if (!str) return null;
      // Backward compatibility for previously double-encoded JSON strings
      if (str.startsWith('"')) {
        try {
          const unwrapped = JSON.parse(str);
          if (typeof unwrapped === 'string') return unwrapped;
        } catch (_) {
          // fall through to return raw string
        }
      }
      return str;
    }
    // Mobile placeholder: AsyncStorage.getItem(name)
    return null;
  },
  setItem: async (name, value) => {
    if (isWeb) {
      window.localStorage.setItem(name, value);
      return;
    }
    // Mobile placeholder: AsyncStorage.setItem(name, value)
  },
  removeItem: async (name) => {
    if (isWeb) {
      window.localStorage.removeItem(name);
      return;
    }
    // Mobile placeholder: AsyncStorage.removeItem(name)
  },
};
