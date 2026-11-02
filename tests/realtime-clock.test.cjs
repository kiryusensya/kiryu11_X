const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {createHarness}=require('./helpers/support-harness.cjs');
const source=fs.readFileSync(path.join(__dirname,'../js/site-time.js'),'utf8');
function fixture(){
 let wall=1793664000250,mono=0,serial=0;const timers=new Map(),events=new Map(),docEvents=new Map();
 const target=map=>({addEventListener(name,fn){if(!map.has(name))map.set(name,new Set());map.get(name).add(fn);},removeEventListener(name,fn){map.get(name)?.delete(fn);}});
 const document={hidden:false,...target(docEvents)};
 const root={document,navigator:{onLine:true},performance:{now:()=>mono},console:{error(){}},...target(events),setTimeout(fn,delay){const id=++serial;timers.set(id,{fn,at:mono+delay});return id;},clearTimeout(id){timers.delete(id);},setInterval(){}};
 class ClockDate extends Date{static now(){return wall;}}
 vm.runInNewContext(source,{window:root,Date:ClockDate,Intl,AbortController});
 const emit=(name,map=events)=>{for(const fn of map.get(name)||[])fn({type:name});};
 const advance=ms=>{wall+=ms;mono+=ms;const due=[...timers].filter(([,t])=>t.at<=mono);for(const[id,t]of due){if(timers.delete(id))t.fn();}};
 return{root,T:root.SiteTime,timers,advance,emit,document,docEvents,wall:()=>wall};
}
let passed=0;function check(name,fn){fn();console.log('PASS',name);passed++;}
(async()=>{
 check('first clock paint is immediate; delayed callbacks use the current time instead of accumulating drift',()=>{
  const f=fixture(),seen=[];f.T.startTicker(ms=>seen.push(ms));assert.equal(seen[0],f.wall());f.advance(5012);assert.equal(seen[1],f.wall());assert.equal(seen.length,2);assert.equal(f.timers.size,1);
 });
 check('a rendering exception does not stop the next second',()=>{
  const f=fixture();let calls=0;f.T.startTicker(()=>{if(++calls===1)throw Error('temporary');});assert.equal(f.timers.size,1);f.advance(1000);assert.equal(calls,2);
 });
 check('hidden pages pause and immediately catch up when visible without waiting for network',()=>{
  const f=fixture(),seen=[];f.T.startTicker(ms=>seen.push(ms));f.document.hidden=true;f.emit('visibilitychange',f.docEvents);assert.equal(f.timers.size,0);f.advance(180000);f.document.hidden=false;f.emit('visibilitychange',f.docEvents);assert.equal(seen.at(-1),f.wall());assert.equal(f.timers.size,1);
 });
 check('back/forward cache and repeated focus events restore a single timer, and cleanup detaches listeners',()=>{
  const f=fixture(),seen=[];const stop=f.T.startTicker(ms=>seen.push(ms));f.emit('pagehide');assert.equal(f.timers.size,0);f.advance(90000);for(const event of ['pageshow','focus','focus','resume'])f.emit(event);assert.equal(f.timers.size,1);assert.equal(seen.at(-1),f.wall());stop();f.emit('pageshow');assert.equal(f.timers.size,0);
 });
 check('server correction is validated and the synchronized clock advances through device sleep',()=>{
  const f=fixture();assert.equal(f.T.synchronize(NaN),false);assert.equal(f.T.synchronize('bad'),false);assert.equal(f.T.synchronize(f.wall(),20000),false);assert.equal(f.T.synchronize(f.wall()+90000,100),true);assert.equal(f.T.now(),f.wall()+90050);f.advance(60000);assert.equal(f.T.now(),f.wall()+90050);assert.equal(f.T.isSynced(),true);
 });
 const f=fixture();let pending;
 f.root.fetch=()=>new Promise(resolve=>pending=resolve);const promise=f.T.syncClock(),seen=[];f.T.startTicker(ms=>seen.push(ms));f.advance(1100);f.advance(1100);assert.equal(seen.length,3);pending({ok:true,json:async()=>({success:true,serverTime:f.wall()})});await promise;assert.equal(f.T.isSynced(),true);console.log('PASS pending synchronization never blocks the first paint or subsequent seconds');passed++;
 f.root.fetch=async()=>{throw Error('offline');};assert.equal(await f.T.syncClock(),false);f.advance(1100);assert.equal(seen.at(-1),f.T.now());f.root.fetch=async()=>({ok:true,json:async()=>({success:true,serverTime:f.wall()})});assert.equal(await f.T.syncClock(),true);console.log('PASS failed synchronization keeps ticking and a later attempt recovers');passed++;
 const api=await createHarness();api.failTable('users');const response=await api.request({type:'server_time'},'alice');assert.equal(response.status,200);assert.equal(response.body.success,true);assert.equal(Number.isFinite(response.body.serverTime),true);assert.match(response.headers['Cache-Control'],/no-store/);assert.equal(api.calls.length,0);const guest=await api.request({type:'server_time'},null);assert.equal(guest.status,200);assert.equal((await api.request({type:'server_time'},null,{origin:'https://untrusted.test'})).status,403);console.log('PASS time endpoint is uncached, public, origin checked and independent of database/session reads');passed++;
 console.log(JSON.stringify({passed}));
})().catch(error=>{console.error(error);process.exitCode=1;});
