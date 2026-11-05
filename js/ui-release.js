/* Apply the saved layout before rendering the shared home page. */
(() => {
  'use strict';
  const KEY = 'kiryu11_ui_release';
  // Keep recognizing the value saved by the former software update.
  const CARDS_VALUE = '8.0.0';
  const root = document.documentElement;

  function getLayout() {
    try {
      return localStorage.getItem(KEY) === CARDS_VALUE ? 'cards' : 'dashboard';
    } catch {
      return 'dashboard';
    }
  }

  function setLayout(layout) {
    if (layout !== 'cards' && layout !== 'dashboard') {
      throw new TypeError('Unknown home layout');
    }
    const value = layout === 'cards' ? CARDS_VALUE : 'dashboard';
    localStorage.setItem(KEY, value);
    if (localStorage.getItem(KEY) !== value) throw new Error('Layout preference was not saved');
  }

  function refreshIfChanged() {
    if (root.hasAttribute('data-ui-home') && root.classList.contains('upgrade8-page') !== (getLayout() === 'cards')) {
      location.reload();
    }
  }

  const cards = getLayout() === 'cards';
  root.classList.toggle('upgrade8-page', cards);
  root.dataset.uiVersion = cards ? CARDS_VALUE : '7.1.0.3';

  window.KiryuUIRelease = Object.freeze({ getLayout, setLayout });
  window.addEventListener('pageshow', refreshIfChanged);
  window.addEventListener('storage', event => {
    if (event.key === KEY || event.key === null) refreshIfChanged();
  });
})();
