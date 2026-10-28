/* Expandable NEXT surface; installs the website UI, never the device OS. */
(() => {
  'use strict';
  const release = window.KiryuUIRelease;
  const get = id => document.getElementById(id);
  const panel = get('next-update-panel');
  const install = get('install-next');
  let closeTimer, openFrame, secondFrame, navigationTimer;
  let busy = false, closing = false, opener = null, bodyOverflow = '';
  const destination = () => release.homeURL(new URLSearchParams(location.search).get('return'));
  const render = () => {
    const upgraded = release.isUpgraded();
    get('overview-status').textContent = upgraded ? 'このブラウザーは最新のUIです。' : 'kiryu11 NEXT 8.0.0 が利用できます。';
    get('next-release-state').textContent = upgraded ? '最新のバージョンです' : '新しいアップデートが利用できます';
    if (!busy) install.textContent = upgraded ? 'アップグレード版を開く' : 'アップデートする';
    get('next-device-name').textContent = get('device-name').textContent;
  };
  function openPanel(event) {
    if (panel.open || closing) return;
    opener = event.currentTarget;
    const rect = opener.getBoundingClientRect();
    panel.style.setProperty('--reveal-x',Math.round(rect.left + rect.width / 2) + 'px');
    panel.style.setProperty('--reveal-y',Math.round(rect.top + rect.height / 2) + 'px');
    bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    render();
    panel.showModal();
    openFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => panel.classList.add('is-open'));
    });
    install.focus({preventScroll:true});
  }
  function closePanel(afterClose) {
    if (!panel.open || closing) return;
    closing = true;
    cancelAnimationFrame(openFrame); cancelAnimationFrame(secondFrame);
    panel.classList.remove('is-open');
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      panel.close();
      closing = false;
      document.body.style.overflow = bodyOverflow;
      opener?.focus({preventScroll:true});
      afterClose?.();
    },window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550);
  }
  get('expand-next').addEventListener('click',openPanel);
  get('open-updater').addEventListener('click',openPanel);
  get('open-updater').hidden = false;
  get('close-next-panel').addEventListener('click',() => closePanel());
  panel.addEventListener('cancel',event => { event.preventDefault(); closePanel(); });
  get('next-device-info').addEventListener('click',() => closePanel(() => {
    get('device').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',block:'start'});
    get('device-heading').setAttribute('tabindex','-1');
    get('device-heading').focus({preventScroll:true});
  }));
  // Once an update is started, leaving the full-screen surface does not cancel it.
  install.addEventListener('click',async () => {
    if (busy) return;
    if (release.isUpgraded()) { location.assign(destination()); return; }
    busy = true;
    install.disabled = true;
    install.textContent = 'アップデート中…';
    get('next-action-status').classList.remove('is-error');
    get('next-action-status').textContent = '新しいホームの表示ファイルを準備しています。';
    get('next-progress-area').hidden = false;
    try {
      await release.install((percent,step) => {
        get('next-progress').value = percent;
        get('next-progress-number').textContent = percent + '%';
        get('next-progress-step').textContent = step;
      });
      get('next-action-status').textContent = '更新が完了しました。アップグレード版を開きます。';
      navigationTimer = setTimeout(() => location.assign(destination()),1000);
    } catch (error) {
      get('next-action-status').textContent = error.message || '更新できませんでした。再試行してください。';
      get('next-action-status').classList.add('is-error');
      get('next-progress-area').hidden = true;
    } finally {
      busy = false;
      install.disabled = false;
      render();
    }
  });
  window.addEventListener('kiryu-ui-upgraded',render);
  window.addEventListener('pageshow',render);
  window.addEventListener('pagehide',() => clearTimeout(navigationTimer));
  render();
  // Account details link directly to this existing full-screen update surface.
  if (location.hash === '#next') openPanel({currentTarget:get('expand-next')});
})();
