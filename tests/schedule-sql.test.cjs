const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const db=new PGlite();let passed=0;const check=async(name,fn)=>{await fn();console.log('PASS',name);passed++;};try{
 await db.exec('create role anon; create role authenticated; create role service_role bypassrls; create table public.users(id uuid primary key);');
 const sql=fs.readFileSync(path.join(__dirname,'../supabase/migrations/202610300001_schedule_items.sql'),'utf8');
 await check('migration applies and is safe to repeat',async()=>{await db.exec(sql);await db.exec(sql)});
 const insert=async(extra={})=>{const v={title:'Event',kind:'event',status:'open',published:true,starts_at:'2026-10-30T14:30:15+09:00',ends_at:'2026-10-30T14:30:20+09:00',...extra};return(await db.query('insert into public.schedule_items(title,kind,status,published,starts_at,ends_at) values($1,$2,$3,$4,$5,$6) returning *',[v.title,v.kind,v.status,v.published,v.starts_at,v.ends_at])).rows[0]};
 await check('category migration keeps existing items and validates the three stored keys',async()=>{
   const existing=await insert();
   const categorySql=fs.readFileSync(path.join(__dirname,'../supabase/migrations/202611050001_schedule_category.sql'),'utf8');
   await db.exec(categorySql);
   await db.exec(categorySql);
   const read=async()=>(await db.query('select category from schedule_items where id=$1',[existing.id])).rows[0].category;
   assert.equal(await read(),null);
   for(const category of ['work','school','travel',null]){
     await db.query('update schedule_items set category=$1 where id=$2',[category,existing.id]);
     assert.equal(await read(),category);
   }
   await assert.rejects(db.query("update schedule_items set category='other' where id=$1",[existing.id]),/check constraint/);
 });
 await check('database enforces whole seconds, finite dates and positive intervals',async()=>{for(const p of [{starts_at:'2026-10-30T14:30:15.001+09:00'},{ends_at:'2026-10-30T14:30:15+09:00'},{ends_at:'infinity'},{kind:'invalid'},{status:'invalid'},{title:' '}])await assert.rejects(insert(p),/check constraint/)});
 await check('range query includes cross-midnight intervals and excludes exact end boundary',async()=>{await db.exec('truncate schedule_items');await insert({title:'crossing',starts_at:'2026-10-29T23:59:59+09:00',ends_at:'2026-10-30T00:00:01+09:00'});await insert({title:'ends at midnight',starts_at:'2026-10-29T23:59:58+09:00',ends_at:'2026-10-30T00:00:00+09:00'});const r=await db.query("select title from schedule_items where starts_at < '2026-10-31T00:00:00+09:00' and ends_at > '2026-10-30T00:00:00+09:00'");assert.deepEqual(r.rows.map(x=>x.title),['crossing'])});
 await check('trigger changes exact revision and stale update/delete affect no rows',async()=>{const x=await insert();const revision=(await db.query('select updated_at::text as revision from schedule_items where id=$1',[x.id])).rows[0].revision;const updated=await db.query('update schedule_items set title=$1 where id=$2 and updated_at=$3::timestamptz returning id',['Changed',x.id,revision]);assert.equal(updated.rows.length,1);assert.equal((await db.query('update schedule_items set title=$1 where id=$2 and updated_at=$3::timestamptz returning id',['Stale',x.id,revision])).rows.length,0);assert.equal((await db.query('delete from schedule_items where id=$1 and updated_at=$2::timestamptz returning id',[x.id,revision])).rows.length,0)});
 await check('anon and Supabase Auth cannot directly read or modify table; service role can',async()=>{for(const role of ['anon','authenticated']){await db.exec('set role '+role);await assert.rejects(db.query('select * from schedule_items'),/permission denied/);await assert.rejects(db.query("update schedule_items set title='Forged'"),/permission denied/);await db.exec('reset role')}await db.exec('set role service_role');assert.ok((await db.query('select * from schedule_items')).rows.length);await insert();await db.exec('reset role')});
 console.log(JSON.stringify({passed}));
}finally{await db.close()}})().catch(e=>{console.error(e);process.exit(1)});
