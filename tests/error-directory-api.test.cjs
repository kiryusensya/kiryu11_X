const assert=require('node:assert/strict'),{createHarness}=require('./helpers/support-harness.cjs');
(async()=>{const h=await createHarness();let passed=0;const check=async(name,fn)=>{await fn();console.log('PASS',name);passed++;};
await check('directory exposes codes without sending the detailed explanations',async()=>{
 h.tables.errors=[{code:'2011',jp:'残高不足',en:'Insufficient points',zh:'余额不足',zh_TW:'餘額不足',ko:'잔액 부족',ru:'Недостаточно баллов',private_note:'DO NOT EXPOSE'}];
 const before=h.tables.support_search_history.length;
 const r=await h.request({type:'error_list'},null,{method:'GET'});assert.equal(r.status,200);assert.deepEqual(Object.keys(r.body.errors[0]).sort(),['code']);assert.equal(r.body.errors[0].errorMessage,undefined);assert.ok(h.calls.some(c=>c.table==='errors'&&c.columns==='code'));assert.ok(!JSON.stringify(r.body).includes('残高不足'));assert.equal(r.body.hasMore,false);assert.equal(r.body.total,1);assert.ok(!JSON.stringify(r).includes('DO NOT EXPOSE'));assert.equal(h.tables.support_search_history.length,before);
});
await check('detail API retains all six full explanations and fallback behavior',async()=>{
 for(const [lang,text] of [['en','Insufficient points'],['zh','余额不足'],['zh-TW','餘額不足'],['ko','잔액 부족'],['ru','Недостаточно баллов'],['bogus','残高不足']])assert.equal((await h.request({type:'error_search',code:'2011',lang},null)).body.errorMessage,text);
 h.tables.errors.push({code:'2012',ja:'共通の説明'});assert.equal((await h.request({type:'error_search',code:'2012',lang:'en'},null)).body.errorMessage,'共通の説明');
});
await check('pagination retrieves more than 1000 entries without duplicates or truncation',async()=>{
 h.tables.errors=Array.from({length:1207},(_,i)=>({code:String(1000+i),jp:'Error '+i}));const codes=[];let offset=0;
 while(true){const r=await h.request({type:'error_list',offset},null);assert.equal(r.body.success,true);assert.ok(r.body.errors.length<=200);codes.push(...r.body.errors.map(e=>e.code));if(!r.body.hasMore)break;assert.ok(r.body.nextOffset>offset);offset=r.body.nextOffset;}
 assert.equal(codes.length,1207);assert.equal(new Set(codes).size,1207);
});
await check('invalid pagination is rejected and empty directories are explicit',async()=>{
 for(const offset of [-1,1.5,'x',10000001])assert.equal((await h.request({type:'error_list',offset},null)).status,400);
 h.tables.errors=[];const r=await h.request({type:'error_list'},null);assert.equal(r.body.errors.length,0);assert.equal(r.body.hasMore,false);assert.equal(r.body.total,0);
});
await check('database failures do not look like empty success',async()=>{h.failTable('errors');const r=await h.request({type:'error_list'},null);assert.equal(r.status,503);assert.equal(r.body.success,false);h.failTable(null);});
await check('listing does not add access logs or user search history',async()=>{const logs=h.tables.access_logs.length,searches=h.tables.support_search_history.length;await h.request({type:'error_list'});assert.equal(h.tables.access_logs.length,logs);assert.equal(h.tables.support_search_history.length,searches);});
console.log(JSON.stringify({passed}));})().catch(e=>{console.error(e);process.exit(1)});
