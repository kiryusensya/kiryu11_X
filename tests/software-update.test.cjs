'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname,'../software-update.html'),'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(script);
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
assert.equal(new Set(ids).size,ids.length,'HTML IDs must be unique');
for (const match of script.matchAll(/(?:byId|setText)\('([^']+)'/g)) assert.ok(ids.includes(match[1]),'Missing HTML target: ' + match[1]);
assert.doesNotMatch(script,/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage)\b/,'Device information must stay local');

function harness(navigator = {}) {
  const elements = Object.fromEntries(ids.map(id => [id,{
    textContent:'', hidden:true, disabled:false, value:0, attrs:{}, listeners:{},
    addEventListener(name,fn) { this.listeners[name] = fn; },
    setAttribute(name,value) { this.attrs[name] = value; }
  }]));
  const timeouts = new Map(), intervals = new Map(), events = {}, themeEvents = {};
  let nextId = 1;
  const systemTheme = { matches:false, addEventListener(name,fn) { themeEvents[name] = fn; } };
  const sandbox = {
    navigator:{userAgent:'',maxTouchPoints:0,...navigator},
    screen:{width:1920,height:1080},
    document:{getElementById:id => elements[id],documentElement:{dataset:{}}},
    window:{innerWidth:1200,innerHeight:800,devicePixelRatio:1.5,matchMedia:() => systemTheme,addEventListener:(name,fn) => { events[name] = fn; }},
    setTimeout(fn) { const id=nextId++;timeouts.set(id,fn);return id; },
    clearTimeout(id) { timeouts.delete(id); },
    setInterval(fn) { const id=nextId++;intervals.set(id,fn);return id; },
    clearInterval(id) { intervals.delete(id); },
    Intl,Date,Promise
  };
  vm.createContext(sandbox);
  vm.runInContext(script,sandbox);
  return {sandbox,elements,timeouts,intervals,events,themeEvents,systemTheme,run:code => vm.runInContext(code,sandbox)};
}
const winUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36';
const base = harness();
const detect = (nav,hints={}) => base.sandbox.detectDevice(nav,hints);
assert.equal(detect({userAgent:winUA}).os,'Windows 10 / 11');
assert.equal(detect({userAgent:winUA},{platform:'Windows',platformVersion:'13.0.0'}).os,'Windows 11以降');
assert.equal(detect({userAgent:winUA},{platform:'Windows',platformVersion:'10.0.0'}).os,'Windows 10');
assert.equal(detect({userAgent:winUA+' Edg/140.0.0.0'}).browser,'Microsoft Edge 140.0.0.0');
assert.equal(detect({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) Version/18.5 Mobile/15E148 Safari/604.1'}).os,'iOS 18.5');
assert.equal(detect({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/18.0 Safari/605.1',maxTouchPoints:5}).os,'iPadOS');
assert.equal(detect({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1',maxTouchPoints:0}).os,'macOS（バージョン取得不可）');
assert.equal(detect({userAgent:'Mozilla/5.0 (Linux; Android 15; Pixel 9 Build/AP3A) Chrome/140.0 Mobile Safari/537.36'}).model,'Pixel 9');
assert.equal(detect({userAgent:'Mozilla/5.0 (Linux; Android 10; K) Chrome/140.0 Mobile Safari/537.36'}).model,'ブラウザーから取得できません');
assert.equal(detect({userAgent:'Mozilla/5.0 (Linux; Android 10; K)'},{model:'SM-S931B',platformVersion:'15.0.0'}).os,'Android 15.0.0');
assert.equal(detect({userAgent:'Mozilla/5.0 (Linux; Android 12; HUAWEI) HUAWEIBrowser/15.0 Chrome/100.0'}).os,'Android 12');
assert.equal(detect({userAgent:'Mozilla/5.0 (HarmonyOS 5.0) HUAWEIBrowser/15.0'}).os,'HarmonyOS 5.0');
assert.equal(detect({userAgent:'Mozilla/5.0 (X11; CrOS x86_64 16000) Chrome/140.0.0.0'}).os,'ChromeOS');
assert.equal(detect({userAgent:''}).os,'判定できません');
const flow = harness({userAgent:winUA,onLine:true,language:'ja-JP',hardwareConcurrency:8});
assert.equal(flow.elements['screen'].textContent,'1920 × 1080 px');
assert.equal(flow.elements['viewport'].textContent,'1200 × 800 px');
assert.equal(flow.elements['refresh-info'].disabled,false);
assert.equal(flow.elements['demo-button'].hidden,false);
flow.sandbox.navigator.onLine = false; flow.events.offline();
assert.equal(flow.elements.network.textContent,'オフライン');
flow.sandbox.window.innerWidth = 390; flow.events.resize();
assert.equal(flow.elements.viewport.textContent,'390 × 800 px');
flow.elements['theme-toggle'].listeners.click();
assert.equal(flow.sandbox.document.documentElement.dataset.theme,'dark');
assert.equal(flow.elements['theme-toggle'].attrs['aria-pressed'],'true');
flow.sandbox.startDemo(); flow.sandbox.startDemo();
assert.equal(flow.intervals.size,1,'Repeated clicks must not create extra timers');
const tick = [...flow.intervals.values()][0];
for (let i=0;i<25;i++) tick();
assert.equal(flow.elements['demo-progress'].value,100);
assert.equal(flow.elements['demo-button'].disabled,false);
assert.equal(flow.intervals.size,0);
assert.match(flow.elements['demo-status'].textContent,/端末への変更はありません/);
flow.sandbox.startDemo();
assert.equal(flow.elements['demo-progress'].value,0);
assert.equal(flow.intervals.size,1,'Completed demo must be repeatable');

(async () => {
  const success = harness({userAgent:winUA,userAgentData:{getHighEntropyValues:async () => ({platform:'Windows',platformVersion:'19.0.0',model:''})}});
  await success.sandbox.refreshDeviceInfo();
  assert.equal(success.elements.os.textContent,'Windows 11以降');
  assert.equal(success.elements['refresh-info'].disabled,false);
  const denied = harness({userAgent:winUA,userAgentData:{getHighEntropyValues:async () => { throw new Error('Policy blocked'); }}});
  await denied.sandbox.refreshDeviceInfo();
  assert.equal(denied.elements.os.textContent,'Windows 10 / 11');
  assert.equal(denied.elements['refresh-info'].disabled,false);
  const timeout = harness({userAgent:winUA,userAgentData:{getHighEntropyValues:() => new Promise(() => {})}});
  const pending = timeout.sandbox.refreshDeviceInfo();
  for (const fn of [...timeout.timeouts.values()]) fn();
  await pending;
  assert.equal(timeout.elements.os.textContent,'Windows 10 / 11');
  assert.equal(timeout.elements['refresh-info'].disabled,false);
  console.log('PASS: device detection, fallback, rejected/timed-out Client Hints, live dimensions/network, theme, demo completion/replay, HTML targets and no telemetry.');
})().catch(error => { console.error(error);process.exitCode=1; });
