(() => {
  const frame = document.getElementById('storeFrame');
  const root = document.documentElement;
  const settle = () => root.classList.add('ready');
  frame.addEventListener('load', () => {
    try {
      const doc = frame.contentDocument;
      if (!doc) throw new Error('The source page could not be accessed.');
      const header = doc.querySelector('.rgl-header');
      const actions = doc.getElementById('brandHeaderActions');
      const language = doc.getElementById('langTrigger');
      const languageMenu = doc.getElementById('langMenu');
      if (header && actions) header.appendChild(actions);
      if (header && language && languageMenu) {
        const languageControl = doc.createElement('div');
        languageControl.className = 'upgrade-language-control';
        languageControl.append(language, languageMenu);
        header.appendChild(languageControl);
      }
      const css = doc.createElement('link');
      css.rel = 'stylesheet';
      css.href = new URL('css/index-upgrade.css', document.baseURI).href;
      css.dataset.upgradeStyles = 'true';
      doc.head.appendChild(css);
      doc.documentElement.classList.add('liquid-upgrade');
      frame.contentWindow.addEventListener('load', settle, { once: true });
      setTimeout(settle, 550);
    } catch (error) {
      console.error('Upgrade skin could not be applied:', error);
      settle();
    }
  }, { once: true });
  frame.addEventListener('error', settle, { once: true });
})();

