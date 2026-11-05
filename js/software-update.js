/* Old update links now lead to the layout selector in account details. */
(() => {
  'use strict';
  const home = new URL('./index.html', location.href);
  const returnPath = new URLSearchParams(location.search).get('return');
  if (returnPath) {
    try {
      const target = new URL(returnPath, home);
      const homePaths = [home.pathname, home.pathname.replace(/\.html$/, ''), new URL('./', home).pathname];
      if (target.origin === home.origin && homePaths.includes(target.pathname)) {
        home.search = target.search;
      }
    } catch {
      // Invalid legacy return paths fall back to account details.
    }
  }
  home.hash = 'account';
  location.replace(home.href);
})();
