export const clientEnv = Object.freeze({
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  appName: import.meta.env.VITE_APP_NAME || 'Aurea Nutrition',
  appUrl:
    import.meta.env.VITE_APP_URL ||
    (typeof window !== 'undefined' ? window.location.origin : ''),
});
