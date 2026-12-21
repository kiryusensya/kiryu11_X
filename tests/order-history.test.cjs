'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createAddonHarness } = require('./helpers/addon-harness.cjs');
const root = path.join(__dirname, '..');

async function apiTests() {
  const h = await createAddonHarness();
  h.tables.contents[0].Imag_Url = 'https://example.test/main.jpg';
  h.tables.histories.length = 0;
  const code = 'MAIN-MAIN-MAIN';
  const ownDate = '2026-06-01T01:00:00Z';
  const otherDate = '2026-06-02T01:00:00Z';
  h.tables.histories.push(
    { user_id:h.ids.alice, code_id:'parent', created_at:ownDate },
    { user_id:h.ids.bob, code_id:'parent', created_at:otherDate },
    { user_id:h.ids.bob, code_id:'edition', created_at:otherDate }
  );
  h.tables.codes.push({
    id:'receipt', content_id:5, 'アクティベーションコード':'STORE-BUY-a12b-345c'
  });
  h.own('receipt');

  const account = await h.request({ type:'get_account_details', lang:'en' });
  assert.equal(account.status, 200);
  const mainCard = account.body.history.find(item => item.code === code);
  assert.equal(mainCard.imageUrl, 'https://example.test/main.jpg');
  assert.equal(mainCard.title, 'Main content');
  assert.equal(mainCard.date, ownDate);
  assert.ok(account.body.history.some(item => item.code === 'STORE-BUY-a12b-345c'), 'Account history includes add-ons');

  const details = (value, user = 'alice') => h.request({ type:'get_order_history', code:value, lang:'en' }, user);
  let result = await details(code);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.item, mainCard);
  assert.deepEqual(result.body.history, [{ date:ownDate }]);
  assert.doesNotMatch(JSON.stringify(result.body), /Action_url|private|secret|other-user/);
  result = await details(code, 'bob');
  assert.deepEqual(result.body.history, [{ date:otherDate }]);
  result = await details('STORE-BUY-a12b-345c');
  assert.equal(result.status, 200);
  assert.equal(result.body.item.title, 'YouTube add-on');
  for (const invalid of ['EDTN-EDTN-EDTN', 'UNKNOWN-CODE', 'MAIN/MAIN', 'AAAA-BBBB-CCCC']) {
    result = await details(invalid);
    assert.equal(result.status, 404);
    assert.equal(result.body.item, undefined);
  }
  assert.equal((await details(code, null)).status, 401);
  h.tables.users.find(u => u.id === h.ids.alice).banned_until = '2099-01-01T00:00:00Z';
  result = await details(code);
  assert.equal(result.status, 403);
  assert.equal(result.body.item, undefined);
}

function routeTests() {
  const config = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  assert.ok(config.rewrites.some(rule => rule.source === '/order/history/:code' && rule.destination === '/order-history'));
  assert.ok(config.headers.some(rule => rule.source === '/order/history/:code' && rule.headers.some(header => header.key === 'Referrer-Policy' && header.value === 'no-referrer')));
  const middleware = fs.readFileSync(path.join(root, 'middleware.js'), 'utf8')
    .replace('export const config', 'const config').replace('export default function middleware', 'function middleware');
  const context = vm.createContext({ URL, Response });
  vm.runInContext(middleware, context);
  for (const route of ['/order/history/MAIN-MAIN-MAIN', '/order-history', '/order-history.html']) {
    const request = { url:'https://example.test' + route, cookies:{ has:() => false } };
    const response = context.middleware(request);
    assert.equal(response.status, 307);
    const login = new URL(response.headers.get('location'));
    assert.equal(login.pathname, '/Access.html');
    assert.equal(login.searchParams.get('redirect'), route);
    request.cookies.has = name => name === 'user_session_token';
    assert.equal(context.middleware(request), undefined);
  }
  const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(home, /id="accountHistory"/);
  assert.match(home, /js\/order-history\.js/);
  assert.doesNotMatch(home, /upgrade8|accountLayoutToggle|ui-release/);
  const detail = fs.readFileSync(path.join(root, 'order-history.html'), 'utf8');
  assert.match(detail, /href="\/index\.html#account"/);
  assert.match(detail, /name="referrer" content="no-referrer"/);
}

function cardTests() {
  class Element {
    constructor(tag) { this.tag = tag; this.children = []; this.value = ''; this.dataset = {}; this.handlers = {}; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    setAttribute() {}
    addEventListener(name, fn) { this.handlers[name] = fn; }
    querySelectorAll() { return []; }
  }
  const elements = new Map(['accountHistory','accountHistoryEmpty','accountHistoryFilters','historySearch','historyFrom','historyTo','historySort','historyCount'].map(id => [id, new Element('div')]));
  const document = { createElement:tag => new Element(tag), getElementById:id => elements.get(id) };
  const context = vm.createContext({ window:{}, document, location:{ origin:'https://example.test' }, URL });
  vm.runInContext(fs.readFileSync(path.join(root, 'js/order-history.js'), 'utf8'), context);
  const data = [
    { title:'Main content', code:'MAIN-MAIN-MAIN', imageUrl:'https://example.test/main.jpg', date:'2026-06-01T01:00:00Z' },
    { title:'Add-on', code:'STORE-BUY-abcd-1234', date:'2026-06-02T01:00:00Z' },
    { title:'Main content', code:'MAIN-MAIN-MAIN', date:'2026-05-01T01:00:00Z' },
    { title:'Old item', code:'', date:null }
  ];
  context.window.KiryuOrderHistory.renderList(data, 'en', n => n + ' items');
  const cards = elements.get('accountHistory');
  assert.equal(cards.children.length, 3);
  assert.equal(cards.children[0].href, '/order/history/STORE-BUY-abcd-1234');
  assert.equal(cards.children[1].href, '/order/history/MAIN-MAIN-MAIN');
  assert.equal(cards.children[2].tag, 'article');
  const search = elements.get('historySearch');
  search.value = 'Main';
  search.handlers.input();
  assert.equal(cards.children.length, 1);
  assert.equal(cards.children[0].href, '/order/history/MAIN-MAIN-MAIN');
  search.value = 'No match';
  search.handlers.input();
  assert.equal(cards.children.length, 0);
  assert.equal(elements.get('accountHistoryEmpty').hidden, false);
  search.value = '';
  search.handlers.input();
  const from = elements.get('historyFrom');
  from.value = '2026-06-02';
  const to = elements.get('historyTo');
  to.value = '2026-06-01';
  from.handlers.change();
  assert.equal(cards.children.length, 0);
}

(async () => {
  await apiTests();
  routeTests();
  cardTests();
  console.log('PASS: account history cards, code routes, and session-scoped redemption history.');
})().catch(error => { console.error(error); process.exitCode = 1; });
