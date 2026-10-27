/* One-way UI update entry in the shared account panel. */
(() => {
  'use strict';
  const labels = {
    ja:'ソフトウェア更新 · NEXT', en:'Software update · NEXT',
    zh:'软件更新 · NEXT', 'zh-TW':'軟體更新 · NEXT',
    ko:'소프트웨어 업데이트 · NEXT', ru:'Обновление · NEXT'
  };
  function install() {
    const actions = document.querySelector(".account-page-view [data-ai='security']")?.closest('.account-card')?.querySelector('.account-actions');
    if (!actions || document.getElementById('themeUiSwitch')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'themeUiSwitch';
    button.className = 'account-btn primary theme-ui-switch';
    const updateLabel = () => {
      button.textContent = labels[document.documentElement.lang] || labels.en;
    };
    updateLabel();
    button.addEventListener('click', () => {
      const updater = new URL('software-update.html', location.href);
      updater.searchParams.set('return', location.pathname + location.search + location.hash);
      location.assign(updater.href);
    });
    actions.appendChild(button);
    new MutationObserver(updateLabel).observe(document.documentElement, {attributes:true,attributeFilter:['lang']});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',install,{once:true});
  else install();
})();
