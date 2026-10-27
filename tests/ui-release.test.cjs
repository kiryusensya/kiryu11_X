'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname,'..');
const source = fs.readFileSync(path.join(root,'js/ui-release.js'),'utf8');
function make({saved = new Map(),fetcher,denySave=false,home=false} = {}) {
  const classes = new Set(),events = {},requests = [];
  const sandbox = {
    URL,Error,Promise,Object,Math,
    document:{currentScript:{src:'https://example.test/site/js/ui-release.js?v=1'},documentElement:{
      dataset:{},classList:{toggle(name,on){on ? classes.add(name) : classes.delete(name);},contains:name=>classes.has(name)},
      hasAttribute:name=>name === 'data-ui-home' && home
    }},
    localStorage:{getItem:key=>saved.get(key)||null,setItem(key,value){if(denySave)throw new Error('Quota');saved.set(key,value);}},
    fetch:async (url,options) => {requests.push({url,options});return fetcher ? fetcher(url,options) : {ok:true,text:async()=>'.upgrade8-page'};},
    location:{reload(){sandbox.reloaded = true;}},
    CustomEvent:class { constructor(type){this.type=type;} },
    window:{addEventListener(name,fn){events[name]=fn;},dispatchEvent(event){events[event.type]?.(event);}}
  };
  vm.createContext(sandbox);vm.runInContext(source,sandbox);
  return {api:sandbox.window.KiryuUIRelease,sandbox,saved,classes,events,requests};
}
(async () => {
  const first = make({home:true});
  assert.equal(first.api.isUpgraded(),false);
  assert.equal(first.classes.has('upgrade8-page'),false);
  const progress=[];
  await first.api.install((percent)=>progress.push(percent));
  assert.deepEqual(progress,[0,45,90,100]);
  assert.equal(first.saved.get(first.api.key),'8.0.0');
  assert.equal(first.requests.length,2);
  assert.ok(first.requests.every(r=>r.url.startsWith('https://example.test/site/')&&r.options.credentials==='same-origin'));
  const revisit=make({saved:first.saved,home:true});
  assert.equal(revisit.classes.has('upgrade8-page'),true,'Revisiting the canonical home must select only the upgraded layout before paint');
  assert.equal(revisit.sandbox.document.documentElement.dataset.uiVersion,'8.0.0');
  const failed=make({fetcher:async()=>({ok:false,text:async()=>''})});
  await assert.rejects(failed.api.install(),/更新ファイル/);
  assert.equal(failed.api.isUpgraded(),false);
  const stale=make({fetcher:async()=>({ok:true,text:async()=>'<html>Sign in</html>'})});
  await assert.rejects(stale.api.install(),/更新ファイル/);
  assert.equal(stale.api.isUpgraded(),false);
  const denied=make({denySave:true});
  await assert.rejects(denied.api.install(),/保存できません/);
  assert.equal(denied.classes.has('upgrade8-page'),false);
  const oldTab=make({saved:first.saved,home:true});
  oldTab.classes.delete('upgrade8-page');oldTab.events.pageshow();
  assert.equal(oldTab.sandbox.reloaded,true,'Browser Back must not restore a cached classic home after updating');
  const otherTab=make({home:true});
  otherTab.saved.set(otherTab.api.key,'8.0.0');
  otherTab.events.storage({key:otherTab.api.key,newValue:'8.0.0'});
  assert.equal(otherTab.sandbox.reloaded,true,'Another tab must adopt the new layout');
  assert.equal(first.api.homeURL('/site/index.html?code=001%26two#account'),'https://example.test/site/index.html?code=001%26two#account');
  assert.equal(first.api.homeURL('https://evil.test/'),'https://example.test/site/index.html');
  assert.equal(first.api.homeURL('/site/Access.html'),'https://example.test/site/index.html');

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
  assert.doesNotMatch(fs.readFileSync(path.join(root,'js/theme-upgrade.js'),'utf8'),/クラシックに戻す|Switch to classic/);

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
  console.log('PASS: update assets, failure/retry safety, persistence, cached Back, cross-tab upgrade, safe returns, canonical alias, preserved purchase/features, and protected home routes.');
})().catch(error=>{console.error(error);process.exitCode=1;});
