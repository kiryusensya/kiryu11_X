/* Select the home layout from the account details header. */
(() => {
  'use strict';
  const labels = {
    ja: { group: '表示形式', dashboard: 'ダッシュボード型', cards: 'カード型', error: '表示形式を保存できませんでした。' },
    en: { group: 'Layout', dashboard: 'Dashboard', cards: 'Cards', error: 'Could not save your layout preference.' },
    zh: { group: '布局', dashboard: '仪表板型', cards: '卡片型', error: '无法保存布局设置。' },
    'zh-TW': { group: '版面配置', dashboard: '儀表板型', cards: '卡片型', error: '無法儲存版面配置。' },
    ko: { group: '레이아웃', dashboard: '대시보드형', cards: '카드형', error: '레이아웃 설정을 저장하지 못했습니다.' },
    ru: { group: 'Вид страницы', dashboard: 'Панель', cards: 'Карточки', error: 'Не удалось сохранить вид страницы.' }
  };

  function bindLayoutToggle() {
    const group = document.getElementById('accountLayoutToggle');
    const status = document.getElementById('accountLayoutStatus');
    const release = window.KiryuUIRelease;
    if (!group || !status || !release) return;
    const buttons = group.querySelectorAll('[data-layout]');
    const copy = () => labels[document.documentElement.lang] || labels.en;
    const displayedLayout = () => document.documentElement.classList.contains('upgrade8-page') ? 'cards' : 'dashboard';

    function render() {
      const selected = displayedLayout();
      group.setAttribute('aria-label', copy().group);
      for (const button of buttons) {
        button.textContent = copy()[button.dataset.layout];
        button.setAttribute('aria-pressed', String(button.dataset.layout === selected));
      }
      if (!status.hidden) status.textContent = copy().error;
    }

    for (const button of buttons) {
      button.addEventListener('click', () => {
        const layout = button.dataset.layout;
        if (layout === displayedLayout()) return;
        try {
          release.setLayout(layout);
        } catch {
          status.textContent = copy().error;
          status.hidden = false;
          return;
        }
        // Keep account details open without replaying a redemption link.
        const current = new URL(location.href);
        if (current.pathname.endsWith('/redeem') || current.searchParams.has('code') || current.searchParams.get('redeem') === '1') {
          const account = new URL('./index.html', current);
          current.searchParams.delete('code');
          current.searchParams.delete('redeem');
          account.search = current.search;
          account.hash = 'account';
          location.replace(account.href);
          return;
        }

        // Reload so each layout can initialize its own header and store.
        location.reload();
      });
    }

    render();
    new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindLayoutToggle, { once: true });
  } else {
    bindLayoutToggle();
  }
})();
