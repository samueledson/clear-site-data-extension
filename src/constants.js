/**
 * Shared keys and defaults for the service worker and options page (single source of truth).
 */
globalThis.CLEAR_SITE_DATA = {
  STORAGE_KEY_OPTIONS: 'clearSiteDataOptions',
  DEFAULT_TOOLBAR_OPTIONS: {
    unregisterServiceWorkers: true,
    localAndSessionStorage: true,
    indexedDb: true,
    webSql: true,
    cookies: true,
    thirdPartyCookies: false,
    cacheStorage: true,
    appCache: true,
    refreshAfterClear: true,
    httpDiskCache: false,
  },
};
