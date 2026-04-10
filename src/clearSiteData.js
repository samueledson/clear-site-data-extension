/**
 * Clear site data for the top-level tab URL using chrome.browsingData and optional third-party cookies.
 * Loaded via importScripts from the service worker (no ES modules).
 */

const { STORAGE_KEY_OPTIONS, DEFAULT_TOOLBAR_OPTIONS } = globalThis.CLEAR_SITE_DATA;

const CLEAR_SITE_DATA_PRESET = {
  CLEAR_FULL: 'clear_full',
  CLEAR_FULL_3P: 'clear_full_3p',
  STORAGE_ONLY: 'storage_only',
  CACHE_ONLY: 'cache_only',
  LOCAL_STORAGE_ONLY: 'local_storage_only',
};

function normalizeCookieDomain(domain) {
  if (!domain) return '';
  return domain.startsWith('.') ? domain.slice(1) : domain;
}

function hostnameFromPageUrl(pageUrl) {
  try {
    return new URL(pageUrl).hostname;
  } catch {
    return null;
  }
}

function isFirstPartyCookie(cookie, pageUrl) {
  const host = hostnameFromPageUrl(pageUrl);
  if (!host) return true;
  const cd = normalizeCookieDomain(cookie?.domain);
  if (!cd) return true;
  return host === cd || host.endsWith(`.${cd}`);
}

function cookieRemovalUrl(cookie) {
  if (!cookie) return '';
  const protocol = cookie.secure ? 'https:' : 'http:';
  const domain = normalizeCookieDomain(cookie?.domain);
  const path = cookie.path?.length ? cookie.path : '/';
  return `${protocol}//${domain}${path}`;
}

function emptyDataTypeSet() {
  return {
    appcache: false,
    cache: false,
    cacheStorage: false,
    cookies: false,
    fileSystems: false,
    indexedDB: false,
    localStorage: false,
    serviceWorkers: false,
    webSQL: false,
  };
}

function hasAnyDataType(dataTypes) {
  return Object.values(dataTypes).some(Boolean);
}

/** Types that tend to complete quickly (not Chrome’s heavy HTTP disk cache bucket). */
const BROWSING_DATA_FAST_KEYS = [
  'serviceWorkers',
  'localStorage',
  'indexedDB',
  'webSQL',
  'cookies',
  'fileSystems',
];

/** Cache API + legacy appcache for the origin. */
const BROWSING_DATA_SITE_CACHE_KEYS = ['cacheStorage', 'appcache'];

/** HTTP disk cache bucket (`cache` in browsingData); optional toolbar-only, often slow. */
const BROWSING_DATA_HTTP_DISK_KEYS = ['cache'];

function applyFullSiteDataTypes(target) {
  target.serviceWorkers = true;
  target.localStorage = true;
  target.indexedDB = true;
  target.webSQL = true;
  target.cookies = true;
  target.cacheStorage = true;
  target.appcache = true;
  target.fileSystems = true;
}

function presetToDataTypes(preset) {
  const d = emptyDataTypeSet();
  let removeThirdParty = false;

  switch (preset) {
    case CLEAR_SITE_DATA_PRESET.CLEAR_FULL:
      applyFullSiteDataTypes(d);
      break;
    case CLEAR_SITE_DATA_PRESET.CLEAR_FULL_3P: {
      applyFullSiteDataTypes(d);
      removeThirdParty = true;
      break;
    }
    case CLEAR_SITE_DATA_PRESET.STORAGE_ONLY:
      d.localStorage = true;
      d.indexedDB = true;
      d.webSQL = true;
      d.cookies = true;
      break;
    case CLEAR_SITE_DATA_PRESET.CACHE_ONLY:
      d.cacheStorage = true;
      d.appcache = true;
      break;
    case CLEAR_SITE_DATA_PRESET.LOCAL_STORAGE_ONLY:
      d.localStorage = true;
      break;
    default:
      // Unknown preset: leave all flags false
      break;
  }

  return { dataTypes: d, removeThirdParty };
}

function buildDataTypeSetFromToolbarOptions(opts) {
  const o = { ...DEFAULT_TOOLBAR_OPTIONS, ...opts };
  const d = emptyDataTypeSet();

  if (o.unregisterServiceWorkers) d.serviceWorkers = true;
  if (o.localAndSessionStorage) d.localStorage = true;
  if (o.indexedDb) d.indexedDB = true;
  if (o.webSql) d.webSQL = true;
  if (o.cookies) d.cookies = true;
  if (o.cacheStorage) {
    d.cacheStorage = true;
  }
  if (o.appCache) d.appcache = true;
  if (o.httpDiskCache) d.cache = true;

  return {
    dataTypes: d,
    removeThirdParty: Boolean(o.thirdPartyCookies),
  };
}

function getOriginFromUrl(pageUrl) {
  const u = new URL(pageUrl);
  return u.origin;
}

function isSupportedPageUrl(pageUrl) {
  try {
    const u = new URL(pageUrl);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

async function removeThirdPartyCookiesForUrl(pageUrl) {
  const list = await chrome.cookies.getAll({ url: pageUrl });
  const thirdParty = list.filter((c) => !isFirstPartyCookie(c, pageUrl));
  await Promise.all(
    thirdParty.map((c) =>
      chrome.cookies.remove({
        url: cookieRemovalUrl(c),
        name: c.name,
        storeId: c.storeId,
      }),
    ),
  );
}

function partitionDataTypesForRemove(dataTypes) {
  const fast = emptyDataTypeSet();
  const siteCache = emptyDataTypeSet();
  const httpDisk = emptyDataTypeSet();
  for (const key of BROWSING_DATA_FAST_KEYS) {
    if (dataTypes[key]) fast[key] = true;
  }
  for (const key of BROWSING_DATA_SITE_CACHE_KEYS) {
    if (dataTypes[key]) siteCache[key] = true;
  }
  for (const key of BROWSING_DATA_HTTP_DISK_KEYS) {
    if (dataTypes[key]) httpDisk[key] = true;
  }
  return { fast, siteCache, httpDisk };
}

/**
 * @param {string} pageUrl
 * @param {chrome.browsingData.DataTypeSet} dataTypes
 * @returns {Promise<void>}
 */
async function browsingDataRemoveForOrigin(pageUrl, dataTypes) {
  if (!hasAnyDataType(dataTypes)) return;
  const origin = getOriginFromUrl(pageUrl);
  const removalOptions = { origins: [origin] };
  const { fast, siteCache, httpDisk } = partitionDataTypesForRemove(dataTypes);

  const tasks = [];
  if (hasAnyDataType(fast)) {
    tasks.push(chrome.browsingData.remove(removalOptions, fast));
  }
  if (hasAnyDataType(siteCache)) {
    tasks.push(chrome.browsingData.remove(removalOptions, siteCache));
  }
  if (hasAnyDataType(httpDisk)) {
    tasks.push(chrome.browsingData.remove(removalOptions, httpDisk));
  }

  if (tasks.length === 0) {
    return;
  }
  await Promise.all(tasks);
}

/**
 * @param {string} pageUrl
 * @param {chrome.browsingData.DataTypeSet} dataTypes
 * @param {boolean} removeThirdParty
 * @returns {Promise<{ ok: boolean, reason?: string }>}
 */
async function runClearOperations(pageUrl, dataTypes, removeThirdParty) {
  if (!hasAnyDataType(dataTypes) && !removeThirdParty) {
    return { ok: false, reason: 'nothing' };
  }

  if (hasAnyDataType(dataTypes)) {
    await browsingDataRemoveForOrigin(pageUrl, dataTypes);
  }

  if (removeThirdParty) {
    await removeThirdPartyCookiesForUrl(pageUrl);
  }

  return { ok: true };
}

/**
 * @param {chrome.tabs.Tab} tab
 * @param {{ preset?: string, toolbarOptions?: object }} spec
 * @returns {Promise<{ ok: boolean, reason?: string }>}
 */
async function clearForTab(tab, spec) {
  const pageUrl = tab?.url;
  if (!pageUrl || !isSupportedPageUrl(pageUrl)) {
    return { ok: false, reason: 'unsupported' };
  }

  const preset = spec?.preset;
  const toolbarOptions = spec?.toolbarOptions;

  let dataTypes;
  let removeThirdParty = false;

  if (preset) {
    const built = presetToDataTypes(preset);
    dataTypes = built.dataTypes;
    removeThirdParty = built.removeThirdParty;
  } else if (toolbarOptions) {
    const built = buildDataTypeSetFromToolbarOptions(toolbarOptions);
    dataTypes = built.dataTypes;
    removeThirdParty = built.removeThirdParty;
  } else {
    return { ok: false, reason: 'invalid' };
  }

  try {
    return await runClearOperations(pageUrl, dataTypes, removeThirdParty);
  } catch (error) {
    console.error('clearForTab', error);
    return { ok: false, reason: 'error' };
  }
}

// Expose for service worker
globalThis.CLEAR_SITE_DATA_PRESET = CLEAR_SITE_DATA_PRESET;
globalThis.DEFAULT_TOOLBAR_OPTIONS = DEFAULT_TOOLBAR_OPTIONS;
globalThis.STORAGE_KEY_OPTIONS = STORAGE_KEY_OPTIONS;
globalThis.clearForTab = clearForTab;
globalThis.buildDataTypeSetFromToolbarOptions = buildDataTypeSetFromToolbarOptions;
globalThis.presetToDataTypes = presetToDataTypes;
