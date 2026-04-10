const { STORAGE_KEY_OPTIONS, DEFAULT_TOOLBAR_OPTIONS } = globalThis.CLEAR_SITE_DATA;

const OPTION_KEYS = [
  'unregisterServiceWorkers',
  'localAndSessionStorage',
  'indexedDb',
  'webSql',
  'cookies',
  'thirdPartyCookies',
  'cacheStorage',
  'appCache',
  'refreshAfterClear',
  'httpDiskCache',
];

function t(key) {
  return chrome.i18n.getMessage(key) || key;
}

function applyI18n() {
  document.title = t('optionsPageTitle');
  document.getElementById('heading').textContent = t('optionsPageTitle');
  document.getElementById('heading2').textContent = t('optionsHeading2');
  document.getElementById('intro').textContent = t('optionsIntro');
  document.getElementById('legendApp').textContent = t('sectionApp');
  document.getElementById('legendStorage').textContent = t('sectionStorage');
  document.getElementById('legendCache').textContent = t('sectionCache');
  document.getElementById('legendBehavior').textContent = t('sectionBehavior');
  document.getElementById('legendAdvanced').textContent = t('sectionAdvanced');
  document.getElementById('lblUnregisterSw').textContent = t('optUnregisterSw');
  const localLbl = document.getElementById('lblLocalSession');
  localLbl.textContent = t('optLocalSession');
  localLbl.title = t('optLocalSessionHelp');
  document.getElementById('lblIndexedDb').textContent = t('optIndexedDb');
  document.getElementById('lblWebSql').textContent = t('optWebSql');
  document.getElementById('lblCookies').textContent = t('optCookies');
  document.getElementById('lblThirdPartyCookies').textContent = t('optThirdPartyCookies');
  document.getElementById('lblCacheStorage').textContent = t('optCacheStorage');
  document.getElementById('lblAppCache').textContent = t('optAppCache');
  const refreshLbl = document.getElementById('lblRefreshAfterClear');
  refreshLbl.textContent = t('optRefreshAfterClear');
  refreshLbl.title = t('optRefreshAfterClearHelp');
  document.getElementById('lblHttpDiskCache').textContent = t('optHttpDiskCache');
  document.getElementById('descHttpDiskCache').textContent = t('optHttpDiskCacheDesc');
  document.getElementById('btnSave').textContent = t('optionsSave');
  document.getElementById('btnReset').textContent = t('optionsReset');
  document.getElementById('footerAuthorLine').textContent = t('optionsFooterAuthor');
  document.getElementById('footerGithubLabel').textContent = t('optionsFooterGithubLabel');
}

function readForm() {
  const form = document.getElementById('form');
  const out = {};
  for (const key of OPTION_KEYS) {
    const el = form.elements.namedItem(key);
    out[key] = Boolean(el?.checked);
  }
  return out;
}

function writeForm(opts) {
  const merged = { ...DEFAULT_TOOLBAR_OPTIONS, ...opts };
  const form = document.getElementById('form');
  for (const key of OPTION_KEYS) {
    const el = form.elements.namedItem(key);
    if (el) {
      el.checked = Boolean(merged[key]);
    }
  }
}

async function loadOptions() {
  const data = await chrome.storage.sync.get(STORAGE_KEY_OPTIONS);
  writeForm(data[STORAGE_KEY_OPTIONS] ?? {});
}

function notifySaved() {
  const iconUrl = chrome.runtime.getURL('icons/icon128.png');
  chrome.notifications.create(`csd-opt-${Date.now()}`, {
    type: 'basic',
    iconUrl,
    title: t('notifyOptionsSavedTitle'),
    message: t('notifyOptionsSavedBody'),
  });
}

document.addEventListener('DOMContentLoaded', () => {
  applyI18n();
  loadOptions();

  document.getElementById('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const opts = readForm();
    await chrome.storage.sync.set({ [STORAGE_KEY_OPTIONS]: opts });
    notifySaved();
  });

  document.getElementById('btnReset').addEventListener('click', () => {
    writeForm(DEFAULT_TOOLBAR_OPTIONS);
  });
});
