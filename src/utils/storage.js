const isWeb = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

export const Storage = {
  getItem: async (name) => {
    if (isWeb) {
      const str = window.localStorage.getItem(name);
      return str ? JSON.parse(str) : null;
    }
    // Mobile placeholder: AsyncStorage.getItem(name).then(JSON.parse)
    return null;
  },
  setItem: async (name, value) => {
    if (isWeb) {
      window.localStorage.setItem(name, JSON.stringify(value));
      return;
    }
    // Mobile placeholder: AsyncStorage.setItem(name, JSON.stringify(value))
  },
  removeItem: async (name) => {
    if (isWeb) {
      window.localStorage.removeItem(name);
      return;
    }
    // Mobile placeholder: AsyncStorage.removeItem(name)
  },
};
