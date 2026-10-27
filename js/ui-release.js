/* Shared UI release state. Loaded in the head before either home layout paints. */
(() => {
  'use strict';
  const VERSION = '8.0.0';
  const KEY = 'kiryu11_ui_release';
  const ASSET_TAG = '20261027-next-unified-1';
  const base = new URL('../', document.currentScript.src);
  const assets = [
    { path:'css/index-upgrade8.css', marker:'.upgrade8-page' },
    { path:'js/index-upgrade8.js', marker:'.upgrade8-page' }
  ];
  const isUpgraded = () => {
    try { return localStorage.getItem(KEY) === VERSION; } catch { return false; }
  };
  function apply() {
    const upgraded = isUpgraded();
    document.documentElement.classList.toggle('upgrade8-page', upgraded);
    document.documentElement.dataset.uiVersion = upgraded ? VERSION : '7.1.0.3';
    return upgraded;
  }
  function activate() {
    try {
      localStorage.setItem(KEY, VERSION);
      if (!isUpgraded()) throw new Error('not persisted');
    } catch {
      throw new Error('更新状態を保存できません。ブラウザーのサイトデータ保存を許可して再試行してください。');
    }
    apply();
    window.dispatchEvent(new CustomEvent('kiryu-ui-upgraded'));
  }
  let installing = null;
  function install(onProgress = () => {}) {
    if (installing) return installing;
    installing = (async () => {
      onProgress(0, '更新ファイルを確認しています');
      for (let i = 0; i < assets.length; i++) {
        const asset = assets[i];
        const url = new URL(asset.path, base);
        url.searchParams.set('v', ASSET_TAG);
        const response = await fetch(url.href, { credentials:'same-origin', cache:'reload' });
        if (!response.ok || !(await response.text()).includes(asset.marker)) {
          throw new Error('更新ファイルを取得できませんでした。接続を確認して再試行してください。');
        }
        onProgress(Math.round((i + 1) / assets.length * 90), '更新ファイルを準備しています');
      }
      activate();
      onProgress(100, 'アップデートが完了しました');
      return VERSION;
    })().finally(() => { installing = null; });
    return installing;
  }
  function homeURL(returnPath) {
    const home = new URL('index.html', base);
    if (returnPath) {
      try {
        const requested = new URL(returnPath, base);
        const paths = [home.pathname, home.pathname.replace(/\.html$/, ''), base.pathname];
        if (requested.origin === home.origin && paths.includes(requested.pathname)) {
          home.search = requested.search;
          home.hash = requested.hash;
        }
      } catch { /* Use the canonical home for invalid return values. */ }
    }
    return home.href;
  }
  window.KiryuUIRelease = Object.freeze({ version:VERSION, key:KEY, isUpgraded, apply, install, homeURL });
  apply();
  window.addEventListener('pageshow', () => {
    if (isUpgraded() && document.documentElement.hasAttribute('data-ui-home') && !document.documentElement.classList.contains('upgrade8-page')) location.reload();
    else apply();
  });
  window.addEventListener('storage', event => {
    if (event.key !== KEY || event.newValue !== VERSION) return;
    const wasUpgraded = document.documentElement.classList.contains('upgrade8-page');
    apply();
    if (document.documentElement.hasAttribute('data-ui-home') && !wasUpgraded) location.reload();
    else window.dispatchEvent(new CustomEvent('kiryu-ui-upgraded'));
  });
})();
