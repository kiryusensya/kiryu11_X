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
  assert.equal(result.body.selectedIsAddon,false);
  const receiptDate = h.tables.histories.find(row=>row.code_id==='receipt').created_at;
  const purchaseRecord = { contentId:5, title:'YouTube add-on', action:'purchase', code:null, date:receiptDate };
  assert.deepEqual(result.body.addonHistory, [purchaseRecord]);
  assert.doesNotMatch(JSON.stringify(result.body), /Action_url|private|secret|other-user|STORE-BUY-/);
  result = await details(code, 'bob');
  assert.deepEqual(result.body.history, [{ date:otherDate }]);
  assert.deepEqual(result.body.addonHistory, []);
  result = await details('STORE-BUY-a12b-345c');
  assert.equal(result.status, 200);
  assert.equal(result.body.item.title, 'YouTube add-on');
  assert.equal(result.body.selectedIsAddon,true);
  assert.deepEqual(result.body.addonHistory,[purchaseRecord]);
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

  // A redeemed add-on attached to another edition of the same main content is related.
  const addonCode='REDE-ADON-0001';
  h.tables.contents.push(
    {id:7,parent_content_id:2,'show/ hide':'show','価格':100,'タイトル(jp)':'追加資料','タイトル(en)':'Additional files',Action_url:'https://files.example.com/addon.zip'},
    {id:8,parent_content_id:1,'show/ hide':'show','タイトル(en)':'Bob private add-on',Action_url:'https://files.example.com/bob.zip'},
    {id:20,parent_content_id:null,'重複':'UNRELATED','タイトル(en)':'Unrelated root'},
    {id:21,parent_content_id:20,'タイトル(en)':'Unrelated add-on'}
  );
  h.tables.codes.push(
    {id:'related-addon',content_id:7,'アクティベーションコード':addonCode,'有効/無効':true,'USED?':false,Types:'ONCE'},
    {id:'bob-addon',content_id:8,'アクティベーションコード':'BOBS-ADON-0001'},
    {id:'unrelated-addon',content_id:21,'アクティベーションコード':'OTHR-ADON-0001'}
  );
  const redeemed = await h.request({type:'redeem',code:addonCode,lang:'en'});
  assert.equal(redeemed.body.success,true);
  const redeemedDate = h.tables.histories.find(row=>row.code_id==='related-addon').created_at;
  h.own('bob-addon',h.ids.bob);
  h.own('unrelated-addon',h.ids.alice);
  const redemptionRecord = { contentId:7, title:'Additional files', action:'redeem', code:addonCode, date:redeemedDate };
  result = await details(code);
  assert.equal(result.status,200);
  assert.equal(result.body.addonHistory.length,2);
  assert.ok(result.body.addonHistory.some(entry=>entry.title===redemptionRecord.title && entry.code===redemptionRecord.code && entry.action==='redeem' && entry.date===redeemedDate));
  assert.ok(result.body.addonHistory.some(entry=>entry.title===purchaseRecord.title && entry.code===null && entry.action==='purchase'));
  assert.doesNotMatch(JSON.stringify(result.body),/BOBS-ADON|OTHR-ADON|Bob private|Unrelated add-on/);
  result = await details(addonCode);
  assert.equal(result.body.selectedIsAddon,true);
  assert.deepEqual(result.body.addonHistory,[redemptionRecord]);

  const purchaseHarness = await createAddonHarness();
  const purchase = await purchaseHarness.request({type:'purchase',contentId:5,lang:'en'});
  assert.equal(purchase.body.success,true);
  const purchasedHistory = await purchaseHarness.request({type:'get_order_history',code,lang:'en'});
  assert.equal(purchasedHistory.body.addonHistory[0].action,'purchase');
  assert.equal(purchasedHistory.body.addonHistory[0].code,null);

  const bundled = await createBundleHarness();
  bundled.tables.histories.length = 0;
  bundled.own('deluxe');
  const deluxe = await bundled.request({ type:'get_download_items', code:'DLUX-DLUX-DLUX', lang:'en', historyOnly:true });
  assert.equal(deluxe.status, 200);
  assert.ok(deluxe.body.items.some(item => item.isAddon && item.contentId === 5 && item.isOwned && item.url), 'Deluxe entitlement includes the bundled add-on');
  const deluxeHistory = await bundled.request({type:'get_order_history',code:'DLUX-DLUX-DLUX',lang:'en'});
  assert.deepEqual(deluxeHistory.body.addonHistory,[],'Bundled entitlement does not fabricate an independent redemption');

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
  assert.match(home, /class="order-history-button order-history-copy-button" id="orderHistoryCopy"/);
  assert.match(home, /id="orderHistoryCopyLabel" data-history-label="copy" aria-live="polite"/);
  assert.match(home, /class="order-history-key" id="orderHistoryKey"/);
  assert.ok(home.indexOf('id="orderHistoryKey"')<home.indexOf('id="orderHistoryAddonKeys"'));
  assert.ok(home.indexOf('id="orderHistoryAddonKeys"')<home.indexOf('id="orderHistoryEvents"'));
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
  assert.match(css, /#orderHistoryKind \{[^}]*white-space: nowrap/);
  assert.match(css, /@media \(max-width: 768px\)\s*\{\s*\.order-history-desktop-meta \{ display: none; \}/);
  assert.match(css, /\.order-history-code-box code\s*\{[^}]*font-family: 'HarmonyOS Sans'/);
  assert.match(css, /@media \(max-width: 768px\)\s*\{\s*\.order-history-desktop-meta[^}]*\}\s*\.order-history-code-box code\s*\{[^}]*white-space: nowrap/);
}

class Element {
    constructor(tag) {
      this.tag = tag; this.children = []; this.value = ''; this.dataset = {}; this.handlers = {}; this.attributes = {}; this.style = {};
      const classes=new Set();
      this.classList={add:name=>classes.add(name),contains:name=>classes.has(name)};
      if(tag==='code'){
        this.clientWidth=100;
        Object.defineProperty(this,'scrollWidth',{get:()=>Math.max(this.clientWidth,Math.ceil((this.textContent||'').length*(parseFloat(this.style.fontSize)||20)*.62))});
      }
    }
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
    querySelectorAll(selector) {
      if(selector!=='.order-history-addon-code') return [];
      return this.children.flatMap(child=>[
        ...(child.className==='order-history-addon-code'?[child]:[]),
        ...child.querySelectorAll(selector)
      ]);
    }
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
    'orderHistoryKey','orderHistoryAddonKeys','orderHistoryAddonKeyList','orderHistoryEvents','orderHistoryRecordsHeading',
    'orderHistoryManagementStatus','orderHistoryDownloads','download','orderHistoryOffers','orderHistoryOfferList'];
  const elements = new Map(ids.map(id => [id, new Element('div')]));
  const panel=elements.get('orderHistoryDetail');
  const keySection=elements.get('orderHistoryKey');
  const addonSection=elements.get('orderHistoryAddonKeys');
  const addonKeyList=elements.get('orderHistoryAddonKeyList');
  const recordsSection=elements.get('orderHistoryEvents');
  const managementSection=elements.get('download');
  panel.append(keySection,addonSection,recordsSection,managementSection,elements.get('orderHistoryOffers'));
  const codeElement=elements.get('orderHistoryCode');
  codeElement.clientWidth=125;
  Object.defineProperty(codeElement,'scrollWidth',{get(){
    return Math.max(codeElement.clientWidth,Math.ceil((codeElement.textContent||'').length*(parseFloat(codeElement.style.fontSize)||20)*.62));
  }});
  const kindElement=elements.get('orderHistoryKind');
  kindElement.clientWidth=150;
  Object.defineProperty(kindElement,'scrollWidth',{get(){
    return Math.max(kindElement.clientWidth, Math.ceil(kindElement.textContent.length*(parseFloat(kindElement.style.fontSize)||20)));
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
  let purchasedOffer, returnFromPurchase, purchaseIsActive;
  let mobile=true;
  const window = {
    SiteTime:testTime,
    matchMedia:()=>({matches:mobile}),
    getComputedStyle:()=>({fontSize:'20px'}),
    addEventListener:(name, callback) => { events[name]=callback; },
    openHistoryAddonPurchase:(item, resume, isActive) => { purchasedOffer=item; returnFromPurchase=resume; purchaseIsActive=isActive; }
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
  const settleDetail=async (data, downloads={success:true,items:[]}) => {
    const request=requests.at(-1);
    assert.equal(request.body.type,'get_order_history');
    request.resolve(data);
    await new Promise(setImmediate);
    const manager=requests.at(-1);
    assert.equal(manager.body.type,'get_download_items');
    manager.resolve(downloads);
    await new Promise(setImmediate);
  };
  requests[0].resolve(details);
  await new Promise(setImmediate);
  assert.equal(elements.get('orderHistoryDetail').hidden,false);
  assert.equal(codeElement.textContent,code);
  assert.equal(keySection.hidden,false);
  assert.equal(addonSection.hidden,true);
  assert.equal(recordsSection.hidden,false);
  assert.equal(elements.get('orderHistoryRecordsHeading').textContent,'引き換え履歴');
  assert.equal(elements.get('orderHistoryRecords').children[0].children[0].textContent,'アクティベーションコード引き換え');
  assert.ok(panel.children.indexOf(recordsSection)<panel.children.indexOf(managementSection));
  assert.ok(parseFloat(codeElement.style.fontSize)<20,'Mobile codes shrink to available width');
  assert.ok(codeElement.scrollWidth<=codeElement.clientWidth);
  assert.equal(kindElement.textContent,'アクティベーションコード引き換え');
  assert.ok(kindElement.scrollWidth<=kindElement.clientWidth,'The redemption label fits on one line');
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
  const redeemedAddon={contentId:7,title:'追加資料',action:'redeem',code:'ADON-REDE-0001',date:'2026-01-02T15:00:00Z'};
  const purchasedAddon={contentId:5,title:'追加動画',action:'purchase',code:null,date:'2026-01-01T15:00:00Z'};
  requests[2].resolve({...details,addonHistory:[purchasedAddon,redeemedAddon]});
  await new Promise(setImmediate);
  assert.equal(elements.get('orderHistoryRecords').children.length,0);
  assert.equal(recordsSection.hidden,true);
  assert.equal(addonSection.hidden,true);
  assert.equal(addonKeyList.children.length,0);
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
  assert.equal(mainRow.children[2].attributes['aria-label'],'ダウンロード');
  assert.equal(mainRow.children[2].children[0].textContent,'ダウンロード');
  assert.equal(mainRow.children[2].children[1].className,'order-history-download-icon');
  assert.equal(mainRow.children[2].children[1].attributes['aria-hidden'],'true');
  const mainMeta=mainRow.children[1].children[1];
  assert.equal(mainMeta.children[0].textContent,'基本ファイル | ダウンロード容量: ');
  assert.equal(mainMeta.children[0].className,'order-history-desktop-meta');
  assert.equal(mainMeta.children[1].textContent,'1.5 MB');
  const addonRow = rows[1];
  assert.equal(addonRow.children[1].children[1].textContent,'追加コンテンツ | ダウンロードする必要はありません');
  assert.ok(addonRow.children[1].children[1].classList.contains('order-history-desktop-meta'));
  assert.equal(addonRow.children[2].attributes['aria-label'],'開く');
  assert.equal(addonRow.children[2].children[0].textContent,'開く');
  assert.equal(addonRow.children[2].children[1].textContent,'↗');
  assert.equal(addonRow.children[2].children[1].attributes['aria-hidden'],'true');
  assert.ok(elements.get('download').scrolls>0);
  elements.get('orderHistoryClose').handlers.click();
  assert.equal(timers.size,0);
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
  const sizeLabel = elements.get('orderHistoryDownloads').children[0].children[1].children[1].children[1];
  assert.equal(elements.get('orderHistoryDownloads').children[0].children[2].attributes['aria-label'],'Download');
  assert.equal(sizeLabel.textContent,'Checking...');
  assert.equal(elements.get('orderHistoryClose').attributes['aria-label'],'Close');
  assert.equal(keySection.hidden,true);
  assert.equal(codeElement.textContent,'');
  assert.equal(addonSection.hidden,true);
  assert.equal(recordsSection.hidden,true);
  assert.equal(elements.get('orderHistoryRecords').children.length,0);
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
  const backCount=history.backCalls;
  buy.handlers.click();
  assert.equal(elements.get('orderHistoryDialog').open,false);
  assert.equal(purchasedOffer.code,6,'The existing additional-content purchase entry remains accessible');
  assert.equal(location.pathname,'/order/history/'+code);
  assert.equal(location.hash,'#download');
  assert.equal(history.backCalls,backCount,'Suspending the popup does not navigate away');
  assert.equal(purchaseIsActive(),true);
  const requestsBeforeResume=requests.length;
  events.pageshow({persisted:true});
  assert.equal(requests.length,requestsBeforeResume,'A tab restoration does not cover the purchase confirmation');
  assert.equal(copyLabel.textContent,'Copy');
  assert.equal(copyButton.attributes['data-copied'],undefined);
  assert.equal(timers.size,0);

  const mainItem={title:'Main',downloadCode:1,isOwned:true,isAddon:false,url:'__MASKED_URL__:0',downloadSizeBytes:2000000000};
  const offer={contentId:6,title:'Optional add-on',type:'Add-on',price:100,isAddon:true,isOwned:false};
  // Returning from the purchase confirmation keeps the download view and its URL.
  returnFromPurchase();
  assert.equal(elements.get('orderHistoryDialog').open,true);
  assert.equal(elements.get('orderHistoryHeading').textContent,'Download management');
  await settleDetail(details,{success:true,items:[mainItem],offers:[offer]});
  assert.equal(location.hash,'#download');
  assert.equal(recordsSection.hidden,true);
  elements.get('orderHistoryOfferList').children[0].children[2].handlers.click();
  assert.equal(elements.get('orderHistoryDialog').open,false);
  // Completion invokes the same resume callback, reloading the acquired content.
  returnFromPurchase();
  await settleDetail({...details,addonHistory:[purchasedAddon]},{
    success:true,items:[mainItem,{title:'Optional add-on',downloadCode:6,isOwned:true,isAddon:true,mediaType:'external',url:'__MASKED_URL__:0'}],offers:[]
  });
  assert.equal(elements.get('orderHistoryDialog').open,true);
  assert.equal(location.hash,'#download');
  assert.equal(elements.get('orderHistoryDownloads').children.length,2);
  assert.equal(elements.get('orderHistoryOffers').hidden,true);
  elements.get('orderHistoryClose').handlers.click();
  assert.equal(location.hash,'#account');

  // A purchase history never exposes its internal receipt as an activation code.
  const receipt='STORE-BUY-abcd-1234';
  const purchaseDetails={success:true,item:{...item,code:receipt},history:details.history,addonHistory:[redeemedAddon,purchasedAddon]};
  document.documentElement.lang='ja';
  navigate('/order/history/'+receipt);
  events.popstate();
  assert.equal(elements.get('orderHistoryHeading').textContent,'利用履歴の詳細');
  await settleDetail(purchaseDetails);
  assert.equal(keySection.hidden,true);
  assert.equal(codeElement.textContent,'');
  assert.equal(elements.get('orderHistoryRecordsHeading').textContent,'購入履歴');
  assert.ok(elements.get('orderHistoryRecords').children.some(row=>row.children[0].textContent==='ポイント購入'));
  assert.equal(recordsSection.hidden,false);
  assert.equal(addonSection.hidden,false,'A purchased main item may have redeemed add-on codes');
  assert.equal(addonKeyList.children.length,1);
  const purchasedParentKey=addonKeyList.children[0];
  assert.equal(purchasedParentKey.children[0].textContent,redeemedAddon.title);
  const purchasedParentBox=purchasedParentKey.children[1];
  assert.equal(purchasedParentBox.children[0].textContent,redeemedAddon.code);
  const jaAddonCopy=purchasedParentBox.children[1];
  await jaAddonCopy.handlers.click();
  assert.equal(copied.at(-1),redeemedAddon.code);
  assert.equal(jaAddonCopy.children[1].textContent,'コピーしました');
  assert.equal(jaAddonCopy.attributes['data-copied'],'true');
  assert.ok(panel.children.indexOf(addonSection)<panel.children.indexOf(recordsSection));
  assert.ok(panel.children.indexOf(recordsSection)<panel.children.indexOf(managementSection));
  elements.get('orderHistoryClose').handlers.click();
  assert.equal(jaAddonCopy.children[1].textContent,'コピー');
  assert.equal(timers.size,0);
  assert.equal(window.KiryuOrderHistory.openDownload(receipt),true);
  assert.equal(elements.get('orderHistoryHeading').textContent,'ダウンロード管理');
  await settleDetail(purchaseDetails);
  assert.equal(keySection.hidden,true);
  assert.equal(addonSection.hidden,true);
  assert.equal(addonKeyList.children.length,0);
  assert.equal(recordsSection.hidden,true);
  assert.equal(elements.get('orderHistoryRecords').children.length,0);
  assert.equal(elements.get('orderHistoryRecordsHeading').textContent,'購入履歴');
  assert.ok(panel.children.indexOf(managementSection)<panel.children.indexOf(recordsSection));
  elements.get('orderHistoryClose').handlers.click();

  document.documentElement.lang='en';
  navigate('/order/history/'+code);
  events.popstate();
  assert.equal(elements.get('orderHistoryHeading').textContent,'Order history');
  const secondAddon={contentId:8,title:'別の追加資料',action:'redeem',code:'ADON-REDE-0002',date:'2025-12-30T15:00:00Z'};
  const secondCode={...redeemedAddon,code:'ADON-REDE-0003',date:'2025-12-31T14:00:00Z'};
  const multipleAddons={...details,addonHistory:[
    redeemedAddon,purchasedAddon,{...redeemedAddon,date:'2026-01-01T14:00:00Z'},secondCode,secondAddon
  ]};
  await settleDetail(multipleAddons,{success:true,items:[mainItem],offers:[offer]});
  assert.equal(keySection.hidden,false);
  assert.equal(codeElement.textContent,code);
  assert.equal(recordsSection.hidden,false);
  assert.equal(addonSection.hidden,false);
  assert.ok(panel.children.indexOf(keySection)<panel.children.indexOf(addonSection));
  assert.ok(panel.children.indexOf(addonSection)<panel.children.indexOf(recordsSection));
  assert.equal(addonKeyList.children.length,2,'Different add-on contents have their own code groups');
  assert.equal(addonKeyList.children[0].children.length,5,'Two different codes share a single content-name heading');
  assert.equal(addonKeyList.children[0].children[3].children[0].textContent,secondCode.code);
  assert.equal(addonKeyList.children[1].children[0].textContent,secondAddon.title);
  assert.equal(addonKeyList.children[1].children[1].children[0].textContent,secondAddon.code);
  const addonEntry=addonKeyList.children[0];
  const addonBox=addonEntry.children[1];
  const addonCodeElement=addonBox.children[0];
  const addonButton=addonBox.children[1];
  const addonLabel=addonButton.children[1];
  assert.equal(addonEntry.children[0].textContent,redeemedAddon.title);
  assert.equal(addonBox.className,'order-history-code-box');
  assert.equal(addonCodeElement.textContent,redeemedAddon.code);
  assert.ok(addonCodeElement.scrollWidth<=addonCodeElement.clientWidth);
  assert.equal(addonButton.className,'order-history-button order-history-copy-button');
  assert.equal(addonButton.children[0].className,'order-history-copy-check');
  assert.equal(addonLabel.textContent,'Copy');
  const activity=elements.get('orderHistoryRecords').children;
  assert.equal(activity.length,6,'The history retains all transactions independently of the code boxes');
  assert.equal(activity[0].children[0].children[0].textContent,redeemedAddon.title);
  assert.equal(activity[0].children[0].children[1].textContent,'Additional content | Activation code redeemed');
  assert.equal(activity[0].children[0].children.length,2,'Codes are shown in the separate code section only');
  assert.equal(activity[1].children[0].children[1].textContent,'Additional content | Points purchase');
  await addonButton.handlers.click();
  assert.equal(copied.at(-1),redeemedAddon.code);
  assert.equal(addonLabel.textContent,'Copied');
  assert.equal(addonButton.attributes['data-copied'],'true');
  assert.equal(copyButton.attributes['data-copied'],undefined);
  assert.equal(elements.get('orderHistoryRecordsHeading').textContent,'Redemption history');
  assert.ok(panel.children.indexOf(recordsSection)<panel.children.indexOf(managementSection));
  await copyButton.handlers.click();
  assert.equal(copied.at(-1),code);
  assert.equal(copyLabel.textContent,'Copied');
  assert.equal(copyButton.attributes['data-copied'],'true');
  assert.equal(timers.size,2);
  [...timers.values()][0]();
  assert.equal(addonLabel.textContent,'Copy');
  assert.equal(addonButton.attributes['data-copied'],undefined);
  assert.equal(copyLabel.textContent,'Copied');
  // Returning from a purchase launched from an ordinary history restores history mode.
  elements.get('orderHistoryOfferList').children[0].children[2].handlers.click();
  assert.equal(elements.get('orderHistoryDialog').open,false);
  assert.equal(location.hash,'');
  returnFromPurchase();
  await settleDetail(multipleAddons,{success:true,items:[mainItem],offers:[offer]});
  assert.equal(elements.get('orderHistoryDialog').open,true);
  assert.equal(elements.get('orderHistoryHeading').textContent,'Order history');
  assert.equal(location.hash,'');
  assert.equal(recordsSection.hidden,false);
  assert.equal(addonSection.hidden,false);
  assert.equal(copyLabel.textContent,'Copy');
  assert.equal(timers.size,0);
  elements.get('orderHistoryClose').handlers.click();

  document.documentElement.lang='en';
  navigate('/order/history/'+redeemedAddon.code);
  events.popstate();
  await settleDetail({
    success:true,item:{...item,code:redeemedAddon.code,title:redeemedAddon.title},
    history:[{date:redeemedAddon.date}],selectedIsAddon:true,addonHistory:[redeemedAddon]
  });
  const directAddonRows=elements.get('orderHistoryRecords').children;
  assert.equal(directAddonRows.length,1,'The selected add-on must not duplicate its own event');
  assert.equal(directAddonRows[0].children[0].children.length,2);
  assert.equal(keySection.hidden,false);
  assert.equal(codeElement.textContent,redeemedAddon.code);
  assert.equal(addonSection.hidden,true,'The selected add-on code appears once in its primary code box');
  assert.equal(addonKeyList.children.length,0);
  await copyButton.handlers.click();
  assert.equal(copied.at(-1),redeemedAddon.code);
  assert.equal(copyLabel.textContent,'Copied');
  elements.get('orderHistoryClose').handlers.click();
  assert.equal(timers.size,0);
  assert.equal(copyLabel.textContent,'Copy');
}

async function codeReturnCountdownTests() {
  const main = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');
  const part = (start,end) => main.slice(main.indexOf(start), main.indexOf(end,main.indexOf(start)));
  const intervals = new Map();
  const timeouts = new Map();
  const button = {
    dataset:{translate:'btn_continue'}, disabled:false, textContent:'認証',
    removeAttribute(name) { if (name === 'data-translate') delete this.dataset.translate; },
    focus() {}
  };
  const code = { value:'AAAA-BBBB-CCCC-DDDD', focus() { this.focused = true; } };
  const previewCode = { textContent:code.value };
  const document = { hidden:false };
  const modalCon = { scrollTop:80, classList:{ add(){} } };
  const session = { dataset:{} };
  const els = {
    code, previewCode, modalCon, btnPreviewRedeem:button, previewLead:{}, closeAuth:{}, confirm:{},
    authModal:{classList:{contains:()=>true}},
    phaseError:{style:{display:'none'}},phaseSuccess:{style:{display:'none'}},
    phasePreview:{style:{display:'flex'},classList:{contains:name=>name==='is-code-preview'}}
  };
  let now = 0, resets = 0, timerId = 0, requests = 0;
  let response = { success:false, message:'Invalid code' };
  const ctx = vm.createContext({
    els, document, AbortController, CURRENT_LANG:'ja', Date:{now:()=>now},
    TRANSLATIONS:{ja:{activation_return_to_input:'入力欄に戻る(%s)',activation_moving_to_input:'入力欄に移動中',btn_continue:'認証'}},
    currentContentData:{}, codeAuthPending:false, pointPurchasePending:false,
    currentUser:null, currentAuthRequestId:0, currentAuthTime:'',
    ACTIVATION_CODE_GROUP_SIZES:new Map([[16,4]]), CODE_AUTH_TEXT:{ja:{}},
    formatCodeInput:value=>value, normalizeActivationCode:value=>value.replaceAll('-',''),
    getFormattedCurrentTime:()=>'', bundleDescription:()=>'', startCodeCheckPresentation:()=>({hold(){},finish(){}}),
    showCodeContentPreview(data, value) {
      previewCode.textContent = value;
      ctx.renderPreviewActivationState(data);
    },
    setInterval(fn, ms) { intervals.set(++timerId,{fn,ms}); return timerId; },
    clearInterval:id=>intervals.delete(id),
    setTimeout(fn, ms) { timeouts.set(++timerId,{fn,ms}); return timerId; },
    clearTimeout:id=>timeouts.delete(id),
    async safeFetch() { requests++; return response; },
    gId:id=>id==='previewActivationSession'?session:{},
    setActivationConnection(){}, setPreviewSessionStatus(value){session.dataset.state=value;},
    renderPreviewDetails(){}, renderPreviewOwnedContents(){},
    checkActivationConnection(){}, clearCodeInputError(){}, updateActivationInputDetails(){},
    resetAuthModal() { resets++; ctx.stopCodePreviewChecks(); ctx.resetActivationInput(); }
  });
  vm.runInContext(
    part('function getCodeAuthErrorCode(', 'function showCodeAuthPhase(') +
    part('function resetActivationInput(', 'function resetAuthModal(') +
    part('const ACTIVATION_RECHECK_MS', 'function showCodeContentPreview(') +
    part('async function performAuth(', 'function setHeroButtonState('), ctx
  );

  await ctx.refreshCodePreview();
  assert.equal(session.dataset.state,'invalid');
  assert.equal(intervals.size,0,'Invalid codes stay on the confirmation view');
  response = { success:false, message:'This code has already been used.' };
  await ctx.refreshCodePreview();
  assert.equal(session.dataset.state,'used');
  assert.equal(button.textContent,'入力欄に戻る(00:00:10)');
  assert.equal(button.disabled,false);
  const timer = [...intervals.values()][0];
  assert.equal(timer.ms,1000);
  now = 1000;
  timer.fn();
  assert.equal(button.textContent,'入力欄に戻る(00:00:09)');
  await ctx.refreshCodePreview();
  assert.equal(requests,2,'The countdown takes over from polling');
  now = 10_000;
  await ctx.refreshCodePreview();
  assert.equal(resets,0);
  assert.equal(button.textContent,'入力欄に移動中');
  assert.equal(button.disabled,true);
  assert.equal(intervals.size,0);
  const transition = [...timeouts.values()][0];
  assert.equal(transition.ms,450);
  transition.fn();
  assert.equal(resets,1);
  assert.equal(timeouts.size,0);
  assert.equal(code.value,'');
  assert.equal(previewCode.textContent,'');
  assert.equal(code.focused,true);
  assert.equal(modalCon.scrollTop,0);

  code.value = 'AAAA-BBBB-CCCC-DDDD';
  response = {success:true,canRedeem:false,alreadyOwnedContents:[{contentId:1}]};
  await ctx.performAuth(code.value);
  assert.equal(session.dataset.state,'owned_all');
  assert.equal(button.textContent,'入力欄に戻る(00:00:10)');
  assert.equal(button.disabled,false);
  ctx.returnToCodeInput();
  assert.equal(button.textContent,'入力欄に移動中');
  ctx.updateCodeReturnCountdown();
  assert.equal(button.textContent,'入力欄に移動中','The countdown cannot overwrite the transition label');
  ctx.returnToCodeInput();
  assert.equal(timeouts.size,1);
  [...timeouts.values()][0].fn();
  assert.equal(resets,2,'The countdown button can skip the remaining seconds');
  assert.equal(code.value,'');
  assert.equal(intervals.size,0);

  code.value = 'AAAA-BBBB-CCCC-DDDD';
  response = {success:true,canRedeem:true};
  await ctx.performAuth(code.value);
  assert.equal(session.dataset.state,'usable');
  assert.equal([...intervals.values()][0].ms,16000);
  response = {success:true,canRedeem:false,alreadyOwnedContents:[{contentId:1}],includedAddons:[{contentId:2}]};
  await ctx.refreshCodePreview();
  assert.equal(session.dataset.state,'owned_partial');
  assert.equal(button.textContent,'入力欄に戻る(00:00:10)');
  assert.deepEqual([...intervals.values()].map(entry=>entry.ms),[1000]);
  ctx.returnToCodeInput();
  assert.equal(timeouts.size,1);
  ctx.stopCodePreviewChecks();
  now += 10_000;
  ctx.updateCodeReturnCountdown();
  assert.equal(resets,2,'Closing or replacing the preview cancels automatic return');
  assert.equal(intervals.size,0);
  assert.equal(timeouts.size,0);
  assert.equal(button.dataset.translate,'btn_continue');
}

async function purchasePreviewTests() {
  const main=fs.readFileSync(path.join(root,'js/main.js'),'utf8');
  const part=(start,end)=>main.slice(main.indexOf(start),main.indexOf(end,main.indexOf(start)));
  assert.match(main,/const ACTIVATION_RECHECK_MS = 16_000/);
  assert.match(main,/document\.addEventListener\('visibilitychange', refreshPurchasePreviewBalance\)/);
  assert.match(part('function showPurchasePreview(', 'async function buyItemWithPoints('), /startPurchaseBalanceChecks\(\{ requestId, userId, price:itemPrice, button:newBtn \}\)/);
  assert.match(part('async function buyItemWithPoints(', 'function toggleDropdown('),/stopPurchaseBalanceChecks\(\);\s*pointPurchasePending = true/);
  assert.match(part('function showPurchasePreview(', 'async function buyItemWithPoints('),/purchaseBackHistory = options\.backHistory \|\| null/);
  assert.match(main,/setListener\(els\.btnSuccessClose, 'click', closeAuthModal\)/);

  const connection={}, balance={dataset:{}}, button={disabled:true};
  const document={hidden:false};
  let active=true;
  const els={
    authModal:{classList:{contains:()=>active,remove:()=>{active=false;}}},
    phasePreview:{classList:{contains:name=>name==='is-point-purchase-preview'},style:{display:'flex'}},
    previewCode:{textContent:''},
    modalCon:{classList:{remove(){}}},
    phaseInput:{inert:false}
  };
  const requests=[],intervals=new Map(),timeouts=new Map();
  let id=0,returned=0,opened;
  const ctx=vm.createContext({
    document,els,CURRENT_LANG:'ja',currentAuthRequestId:7,currentUser:{userId:'alice'},
    pointPurchasePending:false,codeAuthPending:false,purchaseBalancePreview:null,purchaseBackProduct:null,purchaseBackHistory:null,
    ACTIVATION_RECHECK_MS:16000,TRANSLATIONS:{ja:{error_points_title:'ポイント不足'}},
    POINT_PURCHASE_TEXT:{ja:{balanceError:'残高確認エラー'}},
    AbortController,AbortSignal,
    gId:name=>name==='purchasePreviewConnection'?connection:balance,
    setActivationStatus:(element,state)=>{element.status=state;},
    safeFetch:(body,signal)=>new Promise(resolve=>requests.push({body,signal,resolve})),
    setTimeout:(fn,ms)=>{timeouts.set(++id,{fn,ms});return id;},
    clearTimeout:key=>timeouts.delete(key),
    setInterval:(fn,ms)=>{intervals.set(++id,{fn,ms});return id;},
    clearInterval:key=>intervals.delete(key),
    stopCodePreviewChecks(){},resetActivationInput(){},
    window:{},initialSessionReady:null,checkBan:()=>false,
    showPurchasePreview:(item,price,options)=>{opened={item,price,options};}
  });
  vm.runInContext(part('async function fetchPurchaseBalance(', 'function showPurchasePreview('),ctx);
  vm.runInContext(part('function hideAuthModal() {','function resetActivationInput()'),ctx);
  vm.runInContext(part('window.openHistoryAddonPurchase =','function showMobileItemDetail('),ctx);
  const flush=()=>new Promise(setImmediate);
  const resolveBalance=async points=>{requests.at(-1).resolve({success:true,userId:'alice',points});await flush();};

  ctx.startPurchaseBalanceChecks({requestId:7,userId:'alice',price:300,button});
  assert.equal(requests.length,1,'The confirmation fetches its initial balance immediately');
  assert.equal(requests[0].body.type,'get_account_details');
  const interval=[...intervals.values()][0];
  assert.equal(interval.ms,16000);
  interval.fn();
  assert.equal(requests.length,1,'An in-flight check is not duplicated');
  await resolveBalance(600);
  assert.equal(balance.textContent,'600 pt');
  assert.equal(button.disabled,false);

  interval.fn();
  assert.equal(requests.length,2);
  await resolveBalance(100);
  assert.equal(balance.dataset.state,'insufficient');
  assert.equal(balance.textContent,'ポイント不足(200pt)');
  assert.equal(button.disabled,true);
  document.hidden=true;
  interval.fn();
  assert.equal(requests.length,2,'Hidden tabs do not poll');
  document.hidden=false;
  ctx.refreshPurchasePreviewBalance();
  assert.equal(requests.length,3,'Returning to the visible tab refreshes immediately');
  await resolveBalance(400);
  assert.equal(balance.textContent,'400 pt');
  assert.equal(button.disabled,false);

  interval.fn();
  requests.at(-1).resolve({success:false});
  await flush();
  assert.equal(connection.status,'unavailable');
  assert.equal(balance.textContent,'残高確認エラー');
  assert.equal(button.disabled,true);
  interval.fn();
  await resolveBalance(900);
  assert.equal(button.disabled,false,'A later successful check restores the purchase button');

  interval.fn();
  const stale=requests.at(-1);
  ctx.purchaseBackHistory=()=>{returned++;};
  ctx.hideAuthModal();
  assert.equal(returned,1,'Closing the purchase modal resumes the original history or download popup');
  assert.equal(stale.signal.aborted,true);
  assert.equal(intervals.size,0);
  stale.resolve({success:true,userId:'alice',points:1});
  await flush();
  assert.equal(balance.textContent,'900 pt','A cancelled check does not overwrite the preview after closing');
  ctx.hideAuthModal();
  assert.equal(returned,1,'The return callback is used once');

  const back=()=>{returned++;};
  await ctx.window.openHistoryAddonPurchase({code:6,price:100},back,()=>true);
  assert.equal(opened.options.backHistory,back);
  assert.equal(opened.price,100);
  opened=null;
  await ctx.window.openHistoryAddonPurchase({code:6,price:100},back,()=>false);
  assert.equal(opened,null,'A purchase cannot open after navigating away from its origin');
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
  await codeReturnCountdownTests();
  await purchasePreviewTests();
  console.log('PASS: history popup navigation, independent loading, and owned-only downloads.');
})().catch(error => { console.error(error); process.exitCode = 1; });
