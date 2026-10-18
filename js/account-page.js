const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test, after } = require('node:test');
const vm = require('node:vm');

const source = readFileSync(require('node:path').join(__dirname, '../js/account-page.js'), 'utf8');
const originalTZ = process.env.TZ;
after(() => { if (originalTZ === undefined) delete process.env.TZ; else process.env.TZ = originalTZ; });

function classList() {
  const values = new Set();
  return {
    contains: value => values.has(value),
    add: value => values.add(value),
    remove: value => values.delete(value),
    toggle(value, on = !values.has(value)) { if (on) values.add(value); else values.delete(value); }
  };
}

async function page({ lang = 'en', date = '2026-10-18T11:39:21Z', hash = '', zone = 'Asia/Tokyo' } = {}) {
  process.env.TZ = zone;
  const nodes = new Map(), events = new Map(), windowEvents = new Map(), urls = [];
  function node(id) {
    if (!nodes.has(id)) nodes.set(id, {
      classList: classList(), style: {}, textContent: '', innerHTML: '',
      appendChild() {},
      addEventListener(type, handler) { this[type] = handler; }
    });
    return nodes.get(id);
  }
  const home = node('home');
  const document = {
    body: { classList: classList() }, documentElement: { lang }, hidden: false, title: 'kiryu11 X',
    getElementById: node,
    querySelector: selector => selector.includes('sidebar-main-nav') ? home : null,
    querySelectorAll: () => [],
    addEventListener(type, handler, capture) { events.set(type, { handler, capture }); }
  };
  const location = { pathname: '/index.html', search: '?test=1', hash };
  const context = {
    document, location, Intl, Date,
    localStorage: { getItem: () => lang },
    history: { pushState(_state, _title, url) { urls.push(url); location.hash = url === '#account' ? url : ''; } },
    lucide: { createIcons() {} }, setInterval() {},
    addEventListener(type, handler) { windowEvents.set(type, handler); },
    fetch: async () => ({ json: async () => ({ success: true, userId: 'test', history: [{ title: 'Content', date }] }) })
  };
  context.window = context;
  vm.runInNewContext(source, context);
  events.get('DOMContentLoaded').handler();
  const settle = () => new Promise(resolve => setImmediate(resolve));
  await settle();
  return {
    document, node, urls, events, windowEvents, context,
    active: () => document.body.classList.contains('account-page-active'),
    async open() { node('btnOpenAccount').click({ preventDefault() {}, stopImmediatePropagation() {} }); await settle(); },
    select(className) {
      const listener = events.get('click');
      assert.equal(listener.capture, true, 'selection is handled before target click handlers');
      const item = { className };
      listener.handler({ target: { closest: selectors => selectors.split(', ').some(s => s === '.' + className) ? item : null } });
    }
  };
}

test('English history uses the server timestamp, full month name, seconds and device GMT offset', async () => {
  const p = await page();
  await p.open();
  assert.match(p.node('accountHistory').innerHTML, /October 18, 2026 20:39:21 GMT\+09:00/);
});

test('English single-digit days and midnight are formatted correctly', async () => {
  const p = await page({ date: '2026-09-30T15:00:00Z' });
  await p.open();
  assert.match(p.node('accountHistory').innerHTML, /October 1, 2026 00:00:00 GMT\+09:00/);
});

test('the device time zone changes the local date and GMT offset', async () => {
  const p = await page({ date: '2026-10-01T01:39:21Z', zone: 'America/New_York' });
  await p.open();
  assert.match(p.node('accountHistory').innerHTML, /September 30, 2026 21:39:21 GMT-04:00/);
});

test('GMT offsets follow the history date across daylight saving time', async () => {
  for (const [date, expected] of [
    ['2026-01-18T11:39:21Z', 'January 18, 2026 06:39:21 GMT-05:00'],
    ['2026-07-18T11:39:21Z', 'July 18, 2026 07:39:21 GMT-04:00']
  ]) {
    const p = await page({ date, zone: 'America/New_York' });
    await p.open();
    assert.ok(p.node('accountHistory').innerHTML.includes(expected));
  }
});

test('Japanese history keeps its existing display format', async () => {
  const p = await page({ lang: 'ja' });
  await p.open();
  assert.match(p.node('accountHistory').innerHTML, /2026年10月18日 20:39:21 GMT\+09:00/);
});

test('missing and invalid timestamps do not stop account rendering', async () => {
  for (const date of [null, '', 'invalid']) {
    const p = await page({ date });
    await p.open();
    assert.match(p.node('accountHistory').innerHTML, /account-history-date">-<\/div>/);
    assert.equal(p.node('accountError').textContent, '');
  }
});

test('selecting a library or store item closes details and preserves the URL query', async () => {
  const p = await page();
  // Both owned and available sidebar lists use sidebar-game-item; delegation also covers rebuilt items.
  for (const className of ['sidebar-game-item', 'sidebar-game-item', 'mobile-store-card']) {
    await p.open();
    assert.equal(p.active(), true);
    p.select(className);
    assert.equal(p.active(), false);
    assert.equal(p.urls.at(-1), '/index.html?test=1');
    assert.equal(p.document.title, 'kiryu11 X');
    assert.equal(p.node('home').classList.contains('active'), false);
  }
});

test('other controls and background account refreshes leave details open', async () => {
  const p = await page();
  await p.open();
  p.select('theme-pill');
  await p.context.refreshAccountData(true);
  assert.equal(p.active(), true);
  assert.deepEqual(p.urls, ['#account']);
});

test('selecting content with details already closed does not add browser history', async () => {
  const p = await page();
  p.select('sidebar-game-item');
  assert.deepEqual(p.urls, []);
});

test('direct account links and browser Back can reopen details after selecting content', async () => {
  const p = await page({ hash: '#account' });
  assert.equal(p.active(), true);
  p.select('sidebar-game-item');
  assert.equal(p.active(), false);
  p.context.location.hash = '#account';
  p.windowEvents.get('popstate')();
  assert.equal(p.active(), true);
});
