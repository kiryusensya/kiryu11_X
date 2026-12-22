'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createAddonHarness } = require('./helpers/addon-harness.cjs');
const { createBundleHarness } = require('./helpers/bundle-harness.cjs');
const root = path.join(__dirname, '..');
let siteTime;
const testTime = { date:(date, lang) => siteTime.date(date, lang, 'Asia/Tokyo') };

async function apiTests() {
  const upstream = [];
  let privateRedirect = false;
  const h = await createAddonHarness({
    lookupImpl: async () => [{address:'8.8.8.8',family:4}],
    fetchImpl: async (url, options) => {
      upstream.push(String(url));
      assert.equal(options.method, 'HEAD');
      assert.equal(options.redirect, 'manual');
      if (String(url).endsWith('/main.zip')) return new Response(null,{status:302,headers:{Location:privateRedirect?'https://127.0.0.1/private':'/actual.zip'}});
      return new Response(null,{status:200,headers:{'Content-Length':'12345678'}});
    }
  });
  h.tables.contents[0].Imag_Url = 'https://example.test/main.jpg';
  const mainFiles = JSON.parse(h.tables.contents[0].Action_url);
  mainFiles[0].sizeBytes = 12345678;
  h.tables.contents[0].Action_url = JSON.stringify(mainFiles);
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
  const manager = (value, user = 'alice') => h.request({ type:'get_download_items', code:value, lang:'en', historyOnly:true }, user);
  const mainOnly = await manager(code, 'bob');
  assert.equal(mainOnly.status, 200);
  assert.equal(mainOnly.body.items.some(item => item.isAddon), false, 'Unowned add-ons must not appear in history management');
  const mainAndAddon = await manager(code);
  assert.equal(mainAndAddon.status, 200);
  const mainDownload = mainAndAddon.body.items.find(item => !item.isAddon && item.isOwned);
  assert.equal(mainDownload.imageUrl, 'https://example.test/main.jpg');
  assert.equal(mainDownload.downloadSizeBytes, 12345678);
  assert.ok(mainAndAddon.body.items.some(item => item.isAddon && item.isOwned && item.url));
  assert.ok(mainOnly.body.offers.some(offer => offer.isAddon && !offer.isOwned), 'Unowned paid add-ons remain separate purchase offers');
  const sizeRequest = (contentId, user='alice', target='__MASKED_URL__:0') => h.request({type:'get_download_size',code:contentId,target},user);
  assert.equal((await sizeRequest(6)).status, 403);
  assert.equal((await sizeRequest(1,null)).status, 401);
  assert.equal((await sizeRequest(1,'alice','https://example.test/file')).status, 400);
  assert.equal(upstream.length,0,'Unauthorized or malformed size requests never fetch upstream');
  const size = await sizeRequest(1);
  assert.equal(size.status,200);
  assert.equal(size.body.sizeBytes,12345678);
  assert.deepEqual(upstream,['https://files.example.com/main.zip','https://files.example.com/actual.zip']);
  assert.doesNotMatch(JSON.stringify(size.body),/files\.example\.com/);
  privateRedirect = true;
  const rejected = await sizeRequest(1);
  assert.equal(rejected.body.sizeBytes,null);
  assert.equal(upstream.length,3,'Private redirects are rejected before another HEAD request');
  const fromAddon = await manager('STORE-BUY-a12b-345c');
  assert.equal(fromAddon.status, 200, 'An add-on redemption opens its parent content management');
  assert.ok(fromAddon.body.items.some(item => !item.isAddon));
  assert.equal((await manager('EDTN-EDTN-EDTN')).status, 403, 'The history code must belong to this user');
  assert.equal((await manager(1)).status, 403, 'A content ID alone does not establish history ownership');
  assert.equal((await manager(code, null)).status, 401);

  const bundled = await createBundleHarness();
  bundled.tables.histories.length = 0;
  bundled.own('deluxe');
  const deluxe = await bundled.request({ type:'get_download_items', code:'DLUX-DLUX-DLUX', lang:'en', historyOnly:true });
  assert.equal(deluxe.status, 200);
  assert.ok(deluxe.body.items.some(item => item.isAddon && item.contentId === 5 && item.isOwned && item.url), 'Deluxe entitlement includes the bundled add-on');

  h.tables.users.find(u => u.id === h.ids.alice).banned_until = '2099-01-01T00:00:00Z';
  result = await details(code);
  assert.equal(result.status, 403);
  assert.equal(result.body.item, undefined);
}

function routeTests() {
  const config = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  assert.ok(config.rewrites.some(rule => rule.source === '/order/history/:code' && rule.destination === '/index'));
  assert.ok(config.headers.some(rule => rule.source === '/order/history/:code' && rule.headers.some(header => header.key === 'Referrer-Policy' && header.value === 'no-referrer')));
  const middleware = fs.readFileSync(path.join(root, 'middleware.js'), 'utf8')
    .replace('export const config', 'const config').replace('export default function middleware', 'function middleware');
  const context = vm.createContext({ URL, Response });
  vm.runInContext(middleware, context);
  for (const route of ['/order/history/MAIN-MAIN-MAIN-MAIN', '/index', '/index.html']) {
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
  assert.match(home, /<dialog class="order-history-dialog" id="orderHistoryDialog"/);
  assert.match(home, /id="orderHistoryClose" type="button" aria-label="閉じる" title="閉じる">×<\/button>/);
  assert.match(home, /id="orderHistoryManagementHeading" data-history-label="management">ダウンロードコンテンツ管理/);
  assert.match(home, /class="order-history-copy-check" aria-hidden="true"/);
  assert.match(home, /id="orderHistoryCopyLabel" data-history-label="copy" aria-live="polite"/);
  assert.match(home, /class="order-history-key" id="orderHistoryKey"/);
  assert.match(home, /class="order-history-events" id="orderHistoryEvents"/);
  assert.ok(home.indexOf('id="orderHistoryRecords"') < home.indexOf('id="download"'));
  assert.doesNotMatch(home, /id="manageModal"|id="manageContentList"/);
  const main = fs.readFileSync(path.join(root,'js/main.js'),'utf8');
  assert.doesNotMatch(main, /openManageModal|renderManageModal|els\.manageModal/);
  assert.match(main, /KiryuOrderHistory\?\.openDownload\(code\)/);
  assert.match(home, /name="referrer" content="no-referrer"/);
  assert.match(home, /<base href="\/"\s*>/);
  assert.doesNotMatch(home, /data-home-loading|id="homeStartup"|id="mainContainer" inert/);
  assert.match(home, /id="sidebarAvailableList" aria-busy="true"><p class="home-data-loading"/);
  assert.match(home, /id="accountHistoryEmpty" role="status"/);
  const css = fs.readFileSync(path.join(root, 'css/order-history.css'), 'utf8');
  assert.match(css, /\.order-history-code-box code\s*\{[^}]*font-family: 'HarmonyOS Sans'/);
  assert.match(css, /@media \(max-width: 768px\)\s*\{\s*\.order-history-code-box code\s*\{[^}]*white-space: nowrap/);
}

class Element {
    constructor(tag) { this.tag = tag; this.children = []; this.value = ''; this.dataset = {}; this.handlers = {}; this.attributes = {}; this.style = {}; }
    showModal() { this.open = true; }
    close() { this.open = false; }
    append(...children) { this.children.push(...children); }
    insertBefore(child, reference) {
      const old=this.children.indexOf(child);
      if(old !== -1) this.children.splice(old,1);
      const index=this.children.indexOf(reference);
      assert.ok(index >= 0);
      this.children.splice(index,0,child);
    }
    replaceChildren(...children) { this.children = children; }
    setAttribute(name,value) { this.attributes[name]=value; }
    removeAttribute(name) { delete this.attributes[name]; }
    scrollIntoView() { this.scrolls = (this.scrolls || 0) + 1; }
    addEventListener(name, fn) { this.handlers[name] = fn; }
    querySelectorAll() { return []; }
  }

function cardTests() {
  const elements = new Map(['accountHistory','accountHistoryEmpty','accountHistoryFilters','historySearch','historyFrom','historyTo','historySort','historyCount'].map(id => [id, new Element('div')]));
  const document = { createElement:tag => new Element(tag), getElementById:id => elements.get(id) };
  const context = vm.createContext({ window:{SiteTime:testTime}, document, location:{ origin:'https://example.test', pathname:'/index.html' }, URL });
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

async function popupTests() {
  const ids = ['accountHistory','accountHistoryEmpty','accountHistoryFilters','historySearch','historyFrom','historyTo','historySort','historyCount',
    'orderHistoryDialog','orderHistoryHeading','orderHistoryStatus','orderHistoryRetry','orderHistoryDetail','orderHistoryClose','orderHistoryManagementRetry',
    'orderHistoryCopy','orderHistoryCopyLabel','orderHistoryCopyStatus','orderHistoryCover','orderHistoryTitle','orderHistoryKind','orderHistoryCode','orderHistoryRecords',
    'orderHistoryKey','orderHistoryEvents','orderHistoryRecordsHeading',
    'orderHistoryManagementStatus','orderHistoryDownloads','download','orderHistoryOffers','orderHistoryOfferList'];
  const elements = new Map(ids.map(id => [id, new Element('div')]));
  const panel=elements.get('orderHistoryDetail');
  const keySection=elements.get('orderHistoryKey');
  const recordsSection=elements.get('orderHistoryEvents');
  const managementSection=elements.get('download');
  panel.append(keySection,recordsSection,managementSection,elements.get('orderHistoryOffers'));
  const codeElement=elements.get('orderHistoryCode');
  codeElement.clientWidth=125;
  Object.defineProperty(codeElement,'scrollWidth',{get(){
    return Math.max(codeElement.clientWidth,Math.ceil((codeElement.textContent||'').length*(parseFloat(codeElement.style.fontSize)||20)*.62));
  }});
  const document = { readyState:'complete', documentElement:{lang:'ja'}, body:{classList:{contains:()=>false}}, createElement:tag => new Element(tag), getElementById:id => elements.get(id) };
  const events = {};
  const location = { origin:'https://example.test', pathname:'/index.html', hash:'#account' };
  const navigate = value => {
    const url = new URL(value, location.origin);
    location.pathname = url.pathname;
    location.hash = url.hash;
  };
  const history = {
    state:null, backCalls:0,
    pushState(state, title, url) { this.state = state; navigate(url); },
    replaceState(state, title, url) { this.state = state; navigate(url); },
    back() { this.backCalls++; this.state = null; navigate('/index.html#account'); events.popstate(); }
  };
  const requests = [];
  const fetch = (url, options) => new Promise(resolve => {
    requests.push({body:JSON.parse(options.body),signal:options.signal,resolve:data => resolve({status:200,ok:true,json:async()=>data})});
  });
  let purchasedOffer;
  let mobile=true;
  const window = {
    SiteTime:testTime,
    matchMedia:()=>({matches:mobile}),
    getComputedStyle:()=>({fontSize:'20px'}),
    addEventListener:(name, callback) => { events[name]=callback; },
    openHistoryAddonPurchase:item => { purchasedOffer=item; }
  };
  const copied = [];
  const navigator = { clipboard:{writeText:async code => { copied.push(code); }} };
  let timerId = 0;
  const timers = new Map();
  const setTimeout = fn => { timers.set(++timerId,fn); return timerId; };
  const clearTimeout = id => timers.delete(id);
  const context = vm.createContext({ window, document, location, history, URL, URLSearchParams, AbortController, fetch, navigator, setTimeout, clearTimeout });
  vm.runInContext(fs.readFileSync(path.join(root, 'js/order-history.js'), 'utf8'), context);
  const code='AAAA-BBBB-CCCC-DDDD', item={title:'Main', code, date:'2025-12-31T15:00:00Z'};
  window.KiryuOrderHistory.renderList([item], 'ja', n => n+'件');
  const card=elements.get('accountHistory').children[0];
  let prevented=false;
  card.handlers.click({button:0,preventDefault(){prevented=true;}});
  assert.equal(prevented,true);
  assert.equal(location.pathname,'/order/history/'+code);
  assert.equal(elements.get('orderHistoryDialog').open,true);
  assert.equal(elements.get('orderHistoryHeading').textContent,'利用履歴の詳細');
  assert.equal(elements.get('orderHistoryStatus').textContent,'読み込み中...');
  assert.equal(requests[0].body.type,'get_order_history');
  const details={success:true,item,history:[{date:item.date}]};
  requests[0].resolve(details);
  await new Promise(setImmediate);
  assert.equal(elements.get('orderHistoryDetail').hidden,false);
  assert.equal(codeElement.textContent,code);
  assert.equal(keySection.hidden,false);
  assert.equal(elements.get('orderHistoryRecordsHeading').textContent,'引き換え履歴');
  assert.ok(panel.children.indexOf(recordsSection)<panel.children.indexOf(managementSection));
  assert.ok(parseFloat(codeElement.style.fontSize)<20,'Mobile codes shrink to available width');
  assert.ok(codeElement.scrollWidth<=codeElement.clientWidth);
  codeElement.clientWidth=100;
  events.resize();
  assert.ok(codeElement.scrollWidth<=codeElement.clientWidth,'Changing the mobile width refits the code');
  mobile=false;
  events.resize();
  assert.equal(codeElement.style.fontSize,'','Desktop returns to CSS font size');
  mobile=true;
  events.resize();
  assert.equal(elements.get('orderHistoryRecords').children[0].children[1].textContent,'2026年01月01日 00:00:00 GMT+09:00:00');
  assert.equal(elements.get('orderHistoryManagementStatus').textContent,'読み込み中...');
  assert.equal(requests[1].body.historyOnly,true);
  assert.equal(elements.get('orderHistoryClose').attributes['aria-label'],'閉じる');
  const copyButton=elements.get('orderHistoryCopy');
  const copyLabel=elements.get('orderHistoryCopyLabel');
  await copyButton.handlers.click();
  assert.equal(copied.at(-1),code);
  assert.equal(copyLabel.textContent,'コピーしました');
  assert.equal(copyButton.attributes['data-copied'],'true');
  assert.equal(elements.get('orderHistoryCopyStatus').textContent,'');
  assert.equal(timers.size,1);
  [...timers.values()][0]();
  assert.equal(copyLabel.textContent,'コピー');
  assert.equal(copyButton.attributes['data-copied'],undefined);
  assert.equal(timers.size,0);
  await copyButton.handlers.click();
  assert.equal(copyLabel.textContent,'コピーしました');
  elements.get('orderHistoryClose').handlers.click();
  assert.equal(history.backCalls,1);
  assert.equal(location.hash,'#account');
  assert.equal(elements.get('orderHistoryDialog').open,false);
  assert.equal(copyLabel.textContent,'コピー');
  assert.equal(copyButton.attributes['data-copied'],undefined);
  assert.equal(timers.size,0);
  assert.equal(requests[1].signal.aborted,true);
  requests[1].resolve({success:true,items:[]});
  await new Promise(setImmediate);
  assert.equal(elements.get('orderHistoryDownloads').children.length,0);

  // A bookmarked route opens the same dialog and closes back to the account without leaving the site.
  navigate('/order/history/'+code+'#download');
  events.popstate();
  assert.equal(elements.get('orderHistoryHeading').textContent,'ダウンロード管理');
  assert.equal(elements.get('orderHistoryDialog').open,true);
  requests[2].resolve(details);
  await new Promise(setImmediate);
  assert.equal(keySection.hidden,true);
  assert.equal(codeElement.textContent,'');
  assert.equal(elements.get('orderHistoryRecordsHeading').textContent,'引き換え履歴');
  assert.ok(panel.children.indexOf(managementSection)<panel.children.indexOf(recordsSection));
  requests[3].resolve({success:true,items:[
    {title:'Main',downloadCode:1,isOwned:true,isAddon:false,url:'__MASKED_URL__:0',downloadSizeBytes:1500000},
    {title:'Owned add-on',downloadCode:5,isOwned:true,isAddon:true,url:'__MASKED_URL__:1',mediaType:'external'},
    {title:'Unowned',downloadCode:6,isOwned:false,isAddon:true,url:'__MASKED_URL__:0'}
  ]});
  await new Promise(setImmediate);
  const rows=elements.get('orderHistoryDownloads').children;
  assert.equal(rows.length,2);
  assert.ok(rows.every(row=>row.className==='order-history-download-row'));
  const mainRow = rows[0];
  assert.equal(mainRow.children[2].href,'/api/proxy?code=1&target=__MASKED_URL__%3A0&type=download');
  assert.equal(mainRow.children[1].children[1].textContent,'基本ファイル | ダウンロード容量: ');
  assert.equal(mainRow.children[1].children[1].children[0].textContent,'1.5 MB');
  const addonRow = rows[1];
  assert.equal(addonRow.children[1].children[1].textContent,'追加コンテンツ | ダウンロードする必要はありません');
  assert.equal(addonRow.children[2].textContent,'開く');
  assert.ok(elements.get('download').scrolls>0);
  elements.get('orderHistoryClose').handlers.click();
  assert.equal(history.backCalls,1);
  assert.equal(location.pathname,'/index.html');
  assert.equal(location.hash,'#account');
  assert.equal(elements.get('orderHistoryDialog').open,false);

  // The hero download button opens the same popup with a #download history route.
  navigate('/index.html');
  document.documentElement.lang='en';
  assert.equal(window.KiryuOrderHistory.openDownload(code),true);
  assert.equal(location.pathname,'/order/history/'+code);
  assert.equal(location.hash,'#download');
  assert.equal(history.state.accountView,false);
  assert.equal(elements.get('orderHistoryHeading').textContent,'Download management');
  requests[4].resolve(details);
  await new Promise(setImmediate);
  requests[5].resolve({success:true,items:[{title:'Main',downloadCode:1,isOwned:true,isAddon:false,url:'__MASKED_URL__:0'}],offers:[{contentId:6,title:'Optional add-on',type:'Add-on',price:100,isAddon:true,isOwned:false}]});
  await new Promise(setImmediate);
  const sizeLabel = elements.get('orderHistoryDownloads').children[0].children[1].children[1].children[0];
  assert.equal(sizeLabel.textContent,'Checking...');
  assert.equal(elements.get('orderHistoryClose').attributes['aria-label'],'Close');
  assert.equal(keySection.hidden,true);
  assert.equal(codeElement.textContent,'');
  assert.equal(elements.get('orderHistoryRecordsHeading').textContent,'Redemption history');
  assert.ok(panel.children.indexOf(managementSection)<panel.children.indexOf(recordsSection));
  const priorCopyCount=copied.length;
  await copyButton.handlers.click();
  assert.equal(copied.length,priorCopyCount);
  assert.equal(copyButton.attributes['data-copied'],undefined);
  assert.equal(requests[6].body.type,'get_download_size');
  assert.equal(requests[6].body.target,'__MASKED_URL__:0');
  requests[6].resolve({success:true,sizeBytes:2000000000});
  await new Promise(setImmediate);
  assert.equal(sizeLabel.textContent,'2 GB');
  assert.equal(elements.get('orderHistoryOffers').open,false,'Offers are separate from the owned downloads and collapsed');
  const buy=elements.get('orderHistoryOfferList').children[0].children[2];
  buy.handlers.click();
  assert.equal(elements.get('orderHistoryDialog').open,false);
  assert.equal(purchasedOffer.code,6,'The existing additional-content purchase entry remains accessible');
  assert.equal(copyLabel.textContent,'Copy');
  assert.equal(copyButton.attributes['data-copied'],undefined);
  assert.equal(timers.size,0);

  // A purchase history never exposes its internal receipt as an activation code.
  const receipt='STORE-BUY-abcd-1234';
  const purchaseDetails={success:true,item:{...item,code:receipt},history:details.history};
  const settleDetail=async (data) => {
    const request=requests.at(-1);
    assert.equal(request.body.type,'get_order_history');
    request.resolve(data);
    await new Promise(setImmediate);
    const manager=requests.at(-1);
    assert.equal(manager.body.type,'get_download_items');
    manager.resolve({success:true,items:[]});
    await new Promise(setImmediate);
  };
  document.documentElement.lang='ja';
  navigate('/order/history/'+receipt);
  events.popstate();
  assert.equal(elements.get('orderHistoryHeading').textContent,'利用履歴の詳細');
  await settleDetail(purchaseDetails);
  assert.equal(keySection.hidden,true);
  assert.equal(codeElement.textContent,'');
  assert.equal(elements.get('orderHistoryRecordsHeading').textContent,'購入履歴');
  assert.equal(elements.get('orderHistoryRecords').children[0].children[0].textContent,'ポイント購入');
  assert.ok(panel.children.indexOf(recordsSection)<panel.children.indexOf(managementSection));
  elements.get('orderHistoryClose').handlers.click();
  assert.equal(window.KiryuOrderHistory.openDownload(receipt),true);
  assert.equal(elements.get('orderHistoryHeading').textContent,'ダウンロード管理');
  await settleDetail(purchaseDetails);
  assert.equal(keySection.hidden,true);
  assert.equal(elements.get('orderHistoryRecordsHeading').textContent,'購入履歴');
  assert.ok(panel.children.indexOf(managementSection)<panel.children.indexOf(recordsSection));
  elements.get('orderHistoryClose').handlers.click();

  document.documentElement.lang='en';
  navigate('/order/history/'+code);
  events.popstate();
  assert.equal(elements.get('orderHistoryHeading').textContent,'Order history');
  await settleDetail(details);
  assert.equal(keySection.hidden,false);
  assert.equal(codeElement.textContent,code);
  assert.equal(elements.get('orderHistoryRecordsHeading').textContent,'Redemption history');
  assert.ok(panel.children.indexOf(recordsSection)<panel.children.indexOf(managementSection));
  await copyButton.handlers.click();
  assert.equal(copyLabel.textContent,'copyed');
  assert.equal(copyButton.attributes['data-copied'],'true');
  elements.get('orderHistoryClose').handlers.click();
  assert.equal(copyLabel.textContent,'Copy');
  assert.equal(timers.size,0);
}

(async () => {
  // The shared SiteTime browser module is also tested against Asia/Tokyo explicitly.
  const timingWindow = {};
  vm.runInNewContext(fs.readFileSync(path.join(root,'js/site-time.js'),'utf8'),{window:timingWindow});
  siteTime=timingWindow.SiteTime;
  await apiTests();
  routeTests();
  cardTests();
  await popupTests();
  console.log('PASS: history popup navigation, independent loading, and owned-only downloads.');
})().catch(error => { console.error(error); process.exitCode = 1; });
