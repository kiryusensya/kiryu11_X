const assert = require('node:assert/strict'), crypto = require('node:crypto');
const { createHarness } = require('./helpers/support-harness.cjs');
(async () => {
  const h = await createHarness(); h.tables.schedule_items = []; h.tables.admin_audit_logs = [];
  let passed = 0;
  const check = async (name, fn) => { await fn(); console.log('PASS', name); passed++; };
  const range = { from:'2026-10-01T00:00:00+09:00', to:'2026-11-01T00:00:00+09:00' };
  const valid = { title:'秒単位イベント', description:'説明', location:'会場', kind:'event', status:'open', published:true, starts_at:'2026-10-30T14:30:15+09:00', ends_at:'2026-10-30T14:30:20+09:00' };
  const save = (item, user='admin', extra={}, options={}) => h.request({type:'admin_schedule_save',item,...extra},user,options);
  await check('guests cannot read; users cannot forge administrator or create schedules', async () => {
    for (const type of ['schedule_list','schedule_live','admin_schedule_list','admin_schedule_save','admin_schedule_delete']) assert.equal((await h.request({type,...range,item:valid},null)).status,401);
    assert.equal((await save(valid,'alice',{isAdmin:true,staff:true})).status,403);
    assert.equal((await h.request({type:'admin_schedule_list',...range},'alice')).status,403);
  });
  let item;
  await check('admin creates one shared item with exact seconds and server-side author', async () => {
    const r = await save({...valid,category:'work',created_by:'FORGED'}); assert.equal(r.status,200); item=r.body.item;
    assert.equal(item.category,'work');
    assert.equal(item.starts_at,'2026-10-30T05:30:15.000Z'); assert.equal(Date.parse(item.ends_at)-Date.parse(item.starts_at),5000);
    assert.equal(h.tables.schedule_items[0].created_by,h.ids.admin); assert.equal(h.tables.admin_audit_logs.length,1);
  });
  await check('overlap query includes multi-day records but excludes midnight boundaries', async () => {
    const build=(start,end,title)=>({...valid,id:crypto.randomUUID(),starts_at:start,ends_at:end,title,updated_at:new Date().toISOString()});
    h.tables.schedule_items.push(build('2026-09-29T15:00:00.000Z','2026-10-01T00:00:00.000Z','crosses start'),build('2026-10-31T14:00:00.000Z','2026-11-02T00:00:00.000Z','crosses end'),build('2026-09-01T00:00:00.000Z','2026-09-30T15:00:00.000Z','ends at start'),build('2026-10-31T15:00:00.000Z','2026-11-01T00:00:00.000Z','starts at end'));
    const r=await h.request({type:'schedule_list',...range});assert.deepEqual(r.body.items.map(x=>x.title),['crosses start',valid.title,'crosses end']);
    assert.equal(r.body.items.find(x=>x.id===item.id).category,'work');
  });
  await check('drafts are admin-only; published Todo and cancelled/completed states share the list', async () => {
    await save({...valid,title:'PRIVATE DRAFT',published:false});await save({...valid,title:'Todo',kind:'todo',status:'completed'});
    const user=await h.request({type:'schedule_list',...range}),admin=await h.request({type:'admin_schedule_list',...range},'admin');
    assert.ok(!JSON.stringify(user.body).includes('PRIVATE DRAFT'));assert.ok(JSON.stringify(admin.body).includes('PRIVATE DRAFT'));assert.ok(user.body.items.some(x=>x.kind==='todo'&&x.status==='completed'));
  });
  await check('live query returns only published/open and uses start-inclusive end-exclusive boundaries', async () => {
    const now=Date.now(),iso=ms=>new Date(Math.floor(ms/1000)*1000).toISOString();
    for(const extra of [{title:'LIVE'},{title:'LIVE DRAFT',published:false},{title:'DONE',status:'completed'},{title:'CANCELLED',status:'cancelled'},{title:'ENDED',ends_at:iso(now-1000)},{title:'FUTURE',starts_at:iso(now+60000),ends_at:iso(now+120000)}]) h.tables.schedule_items.push({...valid,id:crypto.randomUUID(),starts_at:iso(now-60000),ends_at:iso(now+60000),...extra});
    const r=await h.request({type:'schedule_live'});assert.deepEqual(r.body.items.map(x=>x.title),['LIVE']);assert.ok(Number.isFinite(r.body.serverTime));
  });
  await check('invalid dates, zones, milliseconds, durations, enums and input lengths rejected', async () => {
    for(const patch of [{starts_at:'2026-02-30T10:00:00Z'},{starts_at:'2026-10-30T14:30:15'},{starts_at:'2026-10-30T14:30:15.001+09:00'},{starts_at:'2026-10-30T24:00:00+09:00'},{starts_at:'2026-10-30T14:30:15+25:00'},{ends_at:valid.starts_at},{ends_at:'2020-01-01T00:00:00Z'},{title:' '},{title:'x'.repeat(201)},{description:'x'.repeat(5001)},{kind:'other'},{status:'live'},{published:'true'}]) assert.equal((await save({...valid,...patch})).status,400,JSON.stringify(patch).slice(0,100));
    for(const extra of [{from:'no'}, {to:range.from},{to:'2027-01-01T00:00:00Z'},{offset:-1},{offset:1.5},{offset:'abc'}]) assert.equal((await h.request({type:'schedule_list',...range,...extra})).status,400);
  });
  await check('writes require POST and trusted origin; banned users cannot read schedules', async () => {
    assert.equal((await save(valid,'admin',{}, {method:'GET'})).status,405);
    assert.equal((await save(valid,'admin',{}, {origin:undefined,headers:{origin:''}})).status,403);
    assert.equal((await save(valid,'admin',{}, {origin:'https://evil.invalid'})).status,403);
    const alice=h.tables.users.find(u=>u.id===h.ids.alice);alice.banned_until='2099-01-01';assert.equal((await h.request({type:'schedule_list',...range})).status,403);alice.banned_until=null;
  });
  await check('optimistic updates/deletes reject stale revisions and bind IDs', async () => {
    const revision=item.updated_at;
    const r=await save({...valid,title:'Updated'},'admin',{id:item.id,updatedAt:revision});assert.equal(r.status,200);item=r.body.item;assert.notEqual(item.updated_at,revision);
    assert.equal(item.category,'work');
    assert.equal((await save(valid,'admin',{id:item.id,updatedAt:revision})).status,409);
    assert.equal((await save(valid,'admin',{id:item.id})).status,400);
    assert.equal((await h.request({type:'admin_schedule_delete',id:item.id,updatedAt:revision},'admin')).status,409);
    assert.equal((await h.request({type:'admin_schedule_delete',id:item.id,updatedAt:item.updated_at},'alice')).status,403);
    assert.equal((await h.request({type:'admin_schedule_delete',id:item.id,updatedAt:item.updated_at},'admin')).status,200);
    assert.equal(h.tables.schedule_items.some(x=>x.id===item.id),false);
  });
  await check('categories can be changed or cleared and unknown keys are rejected', async () => {
    assert.equal((await save({...valid,category:'仕事'})).status,400);
    const created=await save({...valid,category:'school',kind:'todo'});
    assert.equal(created.status,200);
    const updateCategory=(row,category)=>save({...valid,kind:'todo',category},'admin',{id:row.id,updatedAt:row.updated_at});
    const updated=await updateCategory(created.body.item,'travel');
    assert.equal(updated.status,200);
    assert.equal(updated.body.item.category,'travel');
    const cleared=await updateCategory(updated.body.item,null);
    assert.equal(cleared.status,200);
    assert.equal(cleared.body.item.category,null);
  });
  await check('pagination does not truncate after 200 or 1000 records', async () => {
    h.tables.schedule_items=Array.from({length:1205},(_,i)=>({...valid,id:`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`,starts_at:'2026-10-30T05:30:15.000Z',ends_at:'2026-10-30T05:30:20.000Z'}));
    const ids=[];let offset=0;for(;;){const r=await h.request({type:'schedule_list',...range,offset});assert.equal(r.status,200);ids.push(...r.body.items.map(x=>x.id));if(!r.body.hasMore)break;offset=r.body.nextOffset;}
    assert.equal(ids.length,1205);assert.equal(new Set(ids).size,1205);
  });
  await check('storage errors return failure and polling adds no access logs', async () => {
    const before=h.tables.access_logs.length;await h.request({type:'schedule_live'});assert.equal(h.tables.access_logs.length,before);
    h.failTable('schedule_items');assert.equal((await h.request({type:'schedule_list',...range})).status,503);assert.equal((await save(valid)).status,503);
  });
  console.log(JSON.stringify({passed}));
})().catch(e=>{console.error(e);process.exit(1)});
