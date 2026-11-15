(() => {
  'use strict';

  const labels = {
    ja: ['更新', '更新完了'],
    en: ['Refresh', 'Refresh complete'],
    zh: ['刷新', '刷新完成'],
    'zh-TW': ['重新整理', '更新完成'],
    ko: ['새로고침', '새로고침 완료'],
    ru: ['Обновить', 'Обновление завершено']
  };
  const text = () => labels[document.documentElement.lang] || labels.en;
  const buttons = new Set();
  const icon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <g class="refresh-arrows">
      <path d="M20 7v5h-5M4 17v-5h5"/>
      <path d="M6.1 8a7 7 0 0 1 11.55-1.45L20 9M4 15l2.35 2.45A7 7 0 0 0 17.9 16"/>
    </g>
    <path class="refresh-check" pathLength="1" d="M4.7 12.8Q6.9 14.1 9.1 17.5Q13.6 10.7 19.3 6.7"/>
  </svg>`;

  function translate(button) {
    const [label] = text();
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  function bind(button, refresh) {
    if (!button || buttons.has(button)) return;

    const announcement = document.createElement('span');
    announcement.className = 'refresh-announcement';
    announcement.setAttribute('role', 'status');
    button.after(announcement);
    button.innerHTML = icon;
    buttons.add(button);
    translate(button);

    let reset;
    button.addEventListener('click', async () => {
      if (button.dataset.refreshState === 'loading') return;
      clearTimeout(reset);
      announcement.textContent = '';
      button.dataset.refreshState = 'loading';
      button.setAttribute('aria-busy', 'true');
      button.setAttribute('aria-disabled', 'true');
      let completed;
      try {
        completed = await refresh();
      } catch (error) {
        console.error('Refresh failed:', error);
      } finally {
        button.removeAttribute('aria-busy');
        button.removeAttribute('aria-disabled');
        button.dataset.refreshState = completed === true ? 'complete' : 'idle';
      }
      if (completed === true) {
        announcement.textContent = text()[1];
        reset = setTimeout(() => {
          button.dataset.refreshState = 'idle';
          announcement.textContent = '';
        }, 1800);
      }
    });
  }

  new MutationObserver(() => buttons.forEach(translate))
    .observe(document.documentElement, { attributeFilter: ['lang'] });
  window.ContentRefresh = Object.freeze({ bind });
})();
