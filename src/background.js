importScripts('constants.js', 'clearSiteData.js');

const MENU = {
  PARENT: 'csd_parent',
  CLEAR_AND_REFRESH: 'csd_clear_refresh',
  SEP_AFTER_REFRESH: 'csd_sep_after_refresh',
  CLEAR: 'csd_clear',
  CLEAR_3P: 'csd_clear_3p',
  STORAGE_ONLY: 'csd_storage_only',
  CACHE_ONLY: 'csd_cache_only',
  LOCAL_ONLY: 'csd_local_only',
};

const MENU_ACTION = {
  [MENU.CLEAR_AND_REFRESH]: {
    preset: CLEAR_SITE_DATA_PRESET.CLEAR_FULL,
    reload: true,
  },
  [MENU.CLEAR]: {
    preset: CLEAR_SITE_DATA_PRESET.CLEAR_FULL,
    reload: false,
  },
  [MENU.CLEAR_3P]: {
    preset: CLEAR_SITE_DATA_PRESET.CLEAR_FULL_3P,
    reload: false,
  },
  [MENU.STORAGE_ONLY]: {
    preset: CLEAR_SITE_DATA_PRESET.STORAGE_ONLY,
    reload: false,
  },
  [MENU.CACHE_ONLY]: {
    preset: CLEAR_SITE_DATA_PRESET.CACHE_ONLY,
    reload: false,
  },
  [MENU.LOCAL_ONLY]: {
    preset: CLEAR_SITE_DATA_PRESET.LOCAL_STORAGE_ONLY,
    reload: false,
  },
};

function t(key) {
  return chrome.i18n.getMessage(key) || key;
}

function notifyBasic(title, message) {
  const iconUrl = chrome.runtime.getURL('icons/icon128.png');
  chrome.notifications.create(`csd-${Date.now()}`, {
    type: 'basic',
    iconUrl,
    title,
    message,
  });
}

function notifyResult(result) {
  if (result.ok) {
    notifyBasic(t('notifyClearedTitle'), t('notifyClearedBody'));
    return;
  }

  const errorTitle = t('notifyErrorTitle');
  if (result.reason === 'unsupported') {
    notifyBasic(errorTitle, t('notifyErrorUnsupportedBody'));
    return;
  }
  if (result.reason === 'nothing') {
    notifyBasic(errorTitle, t('notifyNothingToClearBody'));
    return;
  }
  notifyBasic(errorTitle, t('notifyErrorGenericBody'));
}

function tabLikeFromContext(info, tab) {
  const url = tab?.url ?? info?.pageUrl;
  return { url };
}

async function getToolbarOptions() {
  const data = await chrome.storage.sync.get(STORAGE_KEY_OPTIONS);
  const raw = data[STORAGE_KEY_OPTIONS] ?? {};
  return { ...DEFAULT_TOOLBAR_OPTIONS, ...raw };
}

function createContextMenuEntry(id, title, parentId) {
  chrome.contextMenus.create({
    id,
    parentId,
    title,
    contexts: ['page'],
  });
}

function registerContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU.PARENT,
      title: t('menuParent'),
      contexts: ['page'],
    });
    createContextMenuEntry(MENU.CLEAR_AND_REFRESH, t('menuClearAndRefresh'), MENU.PARENT);
    chrome.contextMenus.create({
      id: MENU.SEP_AFTER_REFRESH,
      parentId: MENU.PARENT,
      type: 'separator',
      contexts: ['page'],
    });
    createContextMenuEntry(MENU.CLEAR, t('menuClear'), MENU.PARENT);
    createContextMenuEntry(MENU.CLEAR_3P, t('menuClear3p'), MENU.PARENT);
    createContextMenuEntry(MENU.STORAGE_ONLY, t('menuStorageOnly'), MENU.PARENT);
    createContextMenuEntry(MENU.CACHE_ONLY, t('menuCacheOnly'), MENU.PARENT);
    createContextMenuEntry(MENU.LOCAL_ONLY, t('menuLocalStorageOnly'), MENU.PARENT);
  });
}

async function maybeReloadTab(tabId, shouldReload) {
  if (shouldReload && tabId != null) {
    await chrome.tabs.reload(tabId);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  registerContextMenus();
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const action = MENU_ACTION[info.menuItemId];
  if (!action) {
    return;
  }
  const tabLike = tabLikeFromContext(info, tab);
  const result = await clearForTab(tabLike, { preset: action.preset });
  notifyResult(result);
  if (result.ok) {
    await maybeReloadTab(tab?.id, action.reload);
  }
});

chrome.action.onClicked.addListener(async (tab) => {
  const toolbarOptions = await getToolbarOptions();
  const result = await clearForTab(tab, { toolbarOptions });
  notifyResult(result);
  if (result.ok && toolbarOptions.refreshAfterClear && tab?.id != null) {
    await chrome.tabs.reload(tab.id);
  }
});

registerContextMenus();
