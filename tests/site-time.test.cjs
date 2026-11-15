const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const context=vm.createContext({window:{},Date,Intl});
for(const name of ['site-time','schedule-model','schedule-i18n'])new vm.Script(fs.readFileSync(path.join(__dirname,'../js/'+name+'.js'),'utf8')).runInContext(context);
const T=context.window.SiteTime,M=context.window.ScheduleModel,I=context.window.ScheduleI18n;let passed=0;
function check(name,fn){fn();console.log('PASS',name);passed++}
check('Japanese and English formats exactly match requested full dates and GMT seconds',()=>{
 assert.equal(T.date('2026-01-01T01:00:00Z','ja','Asia/Tokyo'),'2026年01月01日 10:00:00 GMT+09:00:00');
 assert.equal(T.date('2026-10-22T17:55:59Z','en','Asia/Tokyo'),'October 23, 2026 02:55:59 GMT+09:00:00');
});
check('same database instant converts to China time without changing the stored instant',()=>{
 const source='2026-01-01T10:00:00+09:00';assert.equal(T.date(source,'ja','Asia/Shanghai'),'2026年01月01日 09:00:00 GMT+08:00:00');
 assert.equal(T.date(source,'en','Asia/Shanghai'),'January 1, 2026 09:00:00 GMT+08:00:00');
 assert.equal(T.inputISO(T.inputDate(source,'Asia/Shanghai'),'Asia/Shanghai'),new Date(source).toISOString());
});
check('calendar grouping and month requests follow selected local midnight',()=>{
 const item={starts_at:'2026-10-29T15:00:00Z',ends_at:'2026-10-29T15:00:05Z'};
 assert.ok(M.overlapsDay(item,'2026-10-30','Asia/Tokyo'));assert.ok(!M.overlapsDay(item,'2026-10-30','Asia/Shanghai'));assert.ok(M.overlapsDay(item,'2026-10-29','Asia/Shanghai'));
 assert.equal(T.monthBounds('2026-10','Asia/Shanghai').from,'2026-09-30T16:00:00.000Z');
});
check('positive, negative, zero and fractional-hour offsets format correctly',()=>{
 for(const [zone,offset]of[['UTC','GMT+00:00:00'],['Asia/Kolkata','GMT+05:30:00'],['Asia/Kathmandu','GMT+05:45:00'],['America/New_York','GMT-05:00:00']])assert.equal(T.offset('2026-01-01T00:00:00Z',zone),offset);
 assert.equal(T.offset('2026-07-01T00:00:00Z','America/New_York'),'GMT-04:00:00');
});
check('23-hour and 25-hour days use their actual boundaries, with no lost schedule interval',()=>{
 const zone='America/New_York',spring=T.dayBounds('2026-03-08',zone),fall=T.dayBounds('2026-11-01',zone);
 assert.equal((spring.to-spring.from)/3600000,23);assert.equal((fall.to-fall.from)/3600000,25);
 const item={id:'a',status:'open',kind:'event',starts_at:'2026-11-02T04:59:58Z',ends_at:'2026-11-02T05:00:01Z'};
 const row=M.layout([item],'2026-11-01',zone).rows[0];assert.equal(row.end,fall.to);assert.equal(row.end-row.start,2000);assert.ok(M.overlapsDay(item,'2026-11-02',zone));
});
check('DST gaps and malformed wall times are rejected; repeated time policy is deterministic',()=>{
 for(const value of ['2026-03-08T02:30:00','2026-02-30T10:00:00','invalid'])assert.throws(()=>T.inputISO(value,'America/New_York'),{name:'RangeError'});
 assert.equal(T.inputISO('2026-11-01T01:30:00','America/New_York'),'2026-11-01T05:30:00.000Z');
});
check('midnight DST transitions start at the first real local instant',()=>{
 const ms=T.dayStart('2018-11-04','America/Sao_Paulo');assert.equal(T.dayKey(ms,'America/Sao_Paulo'),'2018-11-04');assert.equal(T.clock(ms,'America/Sao_Paulo'),'01:00:00');
});
check('all six languages cover every calendar/admin message and preserve substitution values',()=>{
 for(const [key,translations]of Object.entries(I.rows)){assert.equal(translations.length,6,key);translations.forEach(x=>assert.ok(typeof x==='string'&&x.length,key));}
 for(const lang of I.languages){assert.ok(I.text(lang,'title'));assert.ok(I.text(lang,'place','TEST & <value>').includes('TEST & <value>'));assert.ok(!I.text(lang,'dayTitle','2026-10-30').includes('{0}'));}
 assert.equal(I.normalize('zh-CN'),'zh');assert.equal(I.text('en','upcoming'),'Upcoming');assert.equal(I.error('en',{error:'conflict'}),I.text('en','conflict'));
});
check('automatic timezone is independent of language and host settings',()=>{
 const file=path.join(__dirname,'../js/site-time.js');
 for(const[zone,hour]of[['Asia/Tokyo','10:00:00'],['Asia/Shanghai','09:00:00'],['America/New_York','20:00:00']]){
  const code=`const fs=require('fs'),vm=require('vm');vm.runInThisContext(fs.readFileSync(${JSON.stringify(file)},'utf8'));process.stdout.write(SiteTime.clock('2026-01-01T01:00:00Z'));`;
  const r=spawnSync(process.execPath,['-e',code],{env:{...process.env,TZ:zone},encoding:'utf8'});assert.equal(r.status,0,r.stderr);assert.equal(r.stdout,hour,zone);
 }
});
check('calendar routes require the same session cookie as the home',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../middleware.js'),'utf8').replace('export const config','const config').replace('export default function middleware','function middleware'),c=vm.createContext({URL,Response});vm.runInContext(source,c);
 for (const route of ['/', '/index.html', '/calender', '/calender.html']) {
   const url = 'https://example.test' + route + '?lang=en';
   for (const cookie of ['', 'admin_token=session']) {
     const result = c.middleware({ url, headers: new Headers({ cookie }) });
     assert.equal(result.status, 307);
     const target = new URL(result.headers.get('location'));
     assert.equal(target.pathname, '/Access.html');
     assert.equal(target.searchParams.get('redirect'), route + '?lang=en');
   }
   assert.equal(c.middleware({ url, headers: new Headers({ cookie: 'x=1;user_session_token=session' }) }), undefined);
   assert.equal(c.middleware({ url, cookies: { has: key => key === 'user_session_token' } }), undefined);
   assert.equal(c.middleware({ url, cookies: { has: key => key === 'admin_token' } }).status, 307);
 }
 const home=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');assert.doesNotMatch(home,/schedule\.js|schedule\.css|schedule-model|data-open-schedule|#schedule/);assert.ok(home.includes('id="homeClock"'));assert.ok(home.indexOf('id="homeClock"')>home.indexOf('sidebar-main-nav capsule-menu'));
 const page=fs.readFileSync(path.join(__dirname,'../calender.html'),'utf8');assert.ok(page.includes('id="scheduleApp"'));assert.doesNotMatch(page,/js\/main\.js/);
});
console.log(JSON.stringify({passed}));
