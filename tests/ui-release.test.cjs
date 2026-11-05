'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname,'..');
const source = fs.readFileSync(path.join(root,'js/ui-release.js'),'utf8');
function make({ saved = new Map(), denySave = false, home = true } = {}) {
  const classes = new Set(), events = {};
  const sandbox = {
    document: { documentElement: {
      dataset: {},
      classList: { toggle(name, on) { on ? classes.add(name) : classes.delete(name); }, contains: name => classes.has(name) },
      hasAttribute: name => name === 'data-ui-home' && home
    } },
    localStorage: {
      getItem: key => saved.get(key) || null,
      setItem(key, value) {
        if (denySave) throw new Error('Quota');
        saved.set(key, value);
      }
    },
    location: { reload() { sandbox.reloads++; } },
    reloads: 0,
    window: { addEventListener(name, fn) { events[name] = fn; } }
  };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  return { api: sandbox.window.KiryuUIRelease, sandbox, saved, classes, events };
}

(() => {
  const key = 'kiryu11_ui_release';
  const first = make();
  assert.equal(first.api.getLayout(), 'dashboard');
  assert.equal(first.classes.has('upgrade8-page'), false);

  first.api.setLayout('cards');
  assert.equal(first.saved.get(key), '8.0.0');
  assert.equal(first.classes.has('upgrade8-page'), false, 'The new layout must initialize on reload');
  const cards = make({ saved: first.saved });
  assert.equal(cards.api.getLayout(), 'cards');
  assert.equal(cards.classes.has('upgrade8-page'), true, 'Honor the former upgrade selection');

  cards.api.setLayout('dashboard');
  assert.equal(make({ saved: cards.saved }).api.getLayout(), 'dashboard');
  cards.events.pageshow();
  assert.equal(cards.sandbox.reloads, 1, 'Reload a cached cards view after switching back');

  const otherTab = make();
  otherTab.events.storage({ key });
  assert.equal(otherTab.sandbox.reloads, 0, 'Do not reload for an unchanged selection');
  otherTab.saved.set(key, '8.0.0');
  otherTab.events.storage({ key });
  assert.equal(otherTab.sandbox.reloads, 1, 'Other tabs adopt the cards layout');
  const secondCardTab = make({ saved: otherTab.saved });
  otherTab.saved.clear();
  secondCardTab.events.storage({ key: null });
  assert.equal(secondCardTab.sandbox.reloads, 1, 'Clearing the preference restores the dashboard');
  const nonHome = make({ home: false, saved: otherTab.saved });
  otherTab.saved.set(key, '8.0.0');
  nonHome.events.storage({ key });
  assert.equal(nonHome.sandbox.reloads, 0);
  assert.throws(() => first.api.setLayout('unknown'), /Unknown home layout/);
  const denied = make({ denySave: true });
  assert.throws(() => denied.api.setLayout('cards'), /Quota/);
  assert.equal(denied.api.getLayout(), 'dashboard');

  const alias=fs.readFileSync(path.join(root,'index-upgrade.html'),'utf8');
  const redirect={URL,location:{href:'https://example.test/site/index-upgrade.html?code=ABC#account',search:'?code=ABC',hash:'#account',replace(url){this.redirect=url;}}};
  vm.runInNewContext(alias.match(/<script>([\s\S]*?)<\/script>/)[1],redirect);
  assert.equal(redirect.location.redirect,'https://example.test/site/index.html?code=ABC#account');
  assert.doesNotMatch(alias,/main\.js|account-page\.js/,'Legacy entry must not maintain a second application');
  const canonical=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.ok(canonical.indexOf('js/ui-release.js')<canonical.indexOf('<body>'));
  for(const id of ['purchaseProcessingDialog','heroEditionButtons','mobileStoreView','upgrade8SupportModal'])assert.ok(canonical.includes('id="'+id+'"'),'Preserve '+id);
  assert.match(canonical,/js\/edition-store\.js/);
  assert.match(canonical,/js\/error-messages\.js/);
  assert.match(canonical, /id="accountLayoutToggle"/);
  assert.match(canonical, /data-layout="dashboard"/);
  assert.match(canonical, /data-layout="cards"/);

  const middleware=fs.readFileSync(path.join(root,'middleware.js'),'utf8')
    .replace('export const config','const config').replace('export default function middleware','function middleware');
  const mw={URL,Response};vm.createContext(mw);vm.runInContext(middleware,mw);
  for(const route of ['/','/index','/index.html','/index-upgrade','/index-upgrade.html']){
    const request={url:'https://example.test'+route+'?code=ABC',cookies:{has:()=>false}};
    const response=mw.middleware(request);
    assert.equal(response.status,307);
    const login=new URL(response.headers.get('location'));
    assert.equal(login.pathname,'/Access.html');
    assert.equal(login.searchParams.get('redirect'),route+'?code=ABC');
    request.cookies.has=()=>true;
    assert.equal(mw.middleware(request),undefined);
  }
  console.log('PASS: layout persistence in both directions, cached and cross-tab navigation, canonical alias, and protected home routes.');
})();
