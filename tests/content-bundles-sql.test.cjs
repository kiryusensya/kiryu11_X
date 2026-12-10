const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const alice='00000000-0000-4000-8000-000000000001',bob='00000000-0000-4000-8000-000000000002';
(async()=>{const db=new PGlite();let passed=0;try{
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table users(id uuid primary key,points bigint,app_tier text);
 create table contents(id integer primary key,"show/ hide" text,"有効時間" timestamptz,"解禁時間" timestamptz,"重複" text,"価格" numeric);
 create table codes(id uuid primary key default gen_random_uuid(),content_id integer references contents(id),"アクティベーションコード" text unique,"USED?" boolean default false,"有効/無効" boolean default true,"Types" text default 'ONCE',target_tier text);
 create table histories(id uuid primary key default gen_random_uuid(),user_id uuid references users(id),code_id uuid references codes(id),created_at timestamptz default now());`);
 const migrations = path.join(__dirname,'../supabase/migrations');
 const legacyMigrations = process.env.CONTENT_MIGRATION_DIR || migrations;
 for(const file of ['202610200002_content_addons.sql','202610200003_content_bundles.sql','202610200003_content_bundles.sql'])await db.exec(fs.readFileSync(path.join(legacyMigrations,file),'utf8'));
 const standardRedemption = fs.readFileSync(path.join(migrations,'202612100001_atomic_standard_redemption.sql'),'utf8');
 await db.exec(standardRedemption);
 await db.exec(standardRedemption);
 const reset=async()=>{await db.exec('truncate histories,codes,contents,users cascade');await db.query('insert into users values($1,1000,\'enterprise\'),($2,1000,\'enterprise\')',[alice,bob]);
 await db.exec(`insert into contents(id,"show/ hide","価格","重複",parent_content_id) values(1,'show',100,'MAIN',null),(2,'show',100,'MAIN',null),(3,'show',100,'OTHER',null),(5,'show',300,null,1),(6,'show',200,null,1),(7,'show',200,null,3),(10,'show',600,'MAIN',null);
 update contents set included_addon_ids='{5}' where id=10;
 insert into codes(content_id,"アクティベーションコード","USED?") values(1,'MAIN-MAIN-MAIN',true),(10,'DLUX-DLUX-DLUX',false),(10,'DLX2-DLX2-DLX2',false),(5,'AAAA-BBBB-CCCC',false),(6,'CCCC-DDDD-EEEE',false);`);};
 const call=async(name,params)=>(await db.query('select '+name+'('+params.map((_,i)=>'$'+(i+1)).join(',')+') as value',params)).rows[0].value;
 const own=async(code,user=alice)=>db.query('insert into histories(user_id,code_id) select $1,id from codes where "アクティベーションコード"=$2',[user,code]);
 const points=async()=>Number((await db.query('select points from users where id=$1',[alice])).rows[0].points);
 const used=async code=>(await db.query('select "USED?" as used from codes where "アクティベーションコード"=$1',[code])).rows[0].used;
 const count=async table=>Number((await db.query('select count(*) as n from '+table)).rows[0].n);
 const check=async(name,fn)=>{await reset();await fn();console.log('PASS',name);passed++;};
 await check('repeatable migration validates members, main groups and single-level editions',async()=>{for(const ids of ['{1}','{10}','{999}','{5,5}','{NULL}','{7}','{{5}}'])await assert.rejects(db.query('update contents set included_addon_ids=$1 where id=10',[ids]));await assert.rejects(db.exec("update contents set parent_content_id=1 where id=10"));await assert.rejects(db.exec("update contents set \"重複\"='OTHER' where id=1"));await assert.rejects(db.exec('delete from contents where id=5'));await assert.rejects(db.exec('update contents set parent_content_id=10 where id=6'));});
 await check('purchasing Deluxe without a main grants its main and only selected add-ons',async()=>{const r=await call('purchase_content_bundle',[alice,10]);assert.equal(r.remainingPoints,400);assert.equal(await points(),400);assert.equal(await count('histories'),1);assert.equal(await call('content_owned_by_user',[alice,1]),true);assert.equal(await call('content_owned_by_user',[alice,5]),true);assert.equal(await call('content_owned_by_user',[alice,6]),false);assert.equal(await call('content_addon_parent_owned',[alice,1]),true);});
 await check('standard edition owners can buy Deluxe, but not buy the same Deluxe twice',async()=>{await own('MAIN-MAIN-MAIN');assert.equal(await call('content_owned_by_user',[alice,10]),false);assert.equal((await call('purchase_content_bundle',[alice,10])).success,true);assert.equal((await call('purchase_content_bundle',[alice,10])).reason,'already_owned');assert.equal(await points(),400);});
 await check('redeeming Deluxe is atomic, free of points, and includes hidden add-ons',async()=>{await db.exec("update contents set \"show/ hide\"='hide' where id=5");assert.equal((await call('redeem_content_bundle',[alice,'DLUX-DLUX-DLUX'])).success,true);assert.equal(await used('DLUX-DLUX-DLUX'),true);assert.equal(await points(),1000);assert.equal(await call('content_owned_by_user',[alice,5]),true);assert.equal((await call('redeem_content_bundle',[alice,'DLX2-DLX2-DLX2'])).reason,'already_owned');assert.equal(await used('DLX2-DLX2-DLX2'),false);});
 await check('included add-ons cannot be bought or redeemed twice',async()=>{await call('purchase_content_bundle',[alice,10]);assert.equal((await call('purchase_content_addon',[alice,5])).reason,'already_owned');assert.equal((await call('redeem_content_addon',[alice,'AAAA-BBBB-CCCC'])).reason,'already_owned');assert.equal(await used('AAAA-BBBB-CCCC'),false);assert.equal(await points(),400);await assert.rejects(own('AAAA-BBBB-CCCC'),/ADDON_ALREADY_OWNED/);});
 await check('unselected add-ons remain purchasable after acquiring Deluxe alone',async()=>{await call('purchase_content_bundle',[alice,10]);assert.equal((await call('purchase_content_addon',[alice,6])).success,true);assert.equal(await points(),200);});
 await check('revoking Deluxe removes inherited rights and keeps independently purchased add-ons',async()=>{await own('MAIN-MAIN-MAIN');await call('purchase_content_addon',[alice,5]);await call('purchase_content_bundle',[alice,10]);await db.exec('delete from histories where code_id in(select id from codes where content_id=10)');assert.equal(await call('content_owned_by_user',[alice,5]),true);assert.equal(await call('content_owned_by_user',[alice,10]),false);await db.exec('delete from histories where code_id in(select id from codes where content_id=5)');assert.equal(await call('content_owned_by_user',[alice,5]),false);assert.equal(await call('content_addon_parent_owned',[alice,1]),true);});
 await check('expired Deluxe does not supply indirect main or add-on rights',async()=>{await call('purchase_content_bundle',[alice,10]);await db.exec("update contents set \"有効時間\"=now()-interval '1 day' where id=10");assert.equal(await call('content_owned_by_user',[alice,5]),false);assert.equal(await call('content_addon_parent_owned',[alice,1]),false);});
 await check('insufficient points, expired products and invalid prices consume nothing',async()=>{const n=await count('codes');await db.exec('update contents set "価格"=1001 where id=10');assert.equal((await call('purchase_content_bundle',[alice,10])).reason,'points_required');await db.exec('update contents set "価格"=-1 where id=10');assert.equal((await call('purchase_content_bundle',[alice,10])).reason,'unavailable');assert.equal(await points(),1000);assert.equal(await count('histories'),0);assert.equal(await count('codes'),n);});
 await check('used, disabled and POINT bundle codes are never consumed',async()=>{await db.exec("update codes set \"USED?\"=true where content_id=10");assert.equal((await call('redeem_content_bundle',[alice,'DLUX-DLUX-DLUX'])).reason,'used');await db.exec("update codes set \"USED?\"=false,\"有効/無効\"=false where content_id=10");assert.equal((await call('redeem_content_bundle',[alice,'DLUX-DLUX-DLUX'])).reason,'invalid');await db.exec("update codes set \"有効/無効\"=true,\"Types\"='POINT' where content_id=10");assert.equal((await call('redeem_content_bundle',[alice,'DLUX-DLUX-DLUX'])).reason,'invalid');assert.equal(await count('histories'),0);});
 await check('storage failure after debit rolls back license, points and all inherited access',async()=>{const n=await count('codes');await db.exec(`create function reject_bundle_debit() returns trigger language plpgsql as $$begin raise exception 'test debit failure';end$$;create trigger reject_bundle_debit after update of points on users for each row execute function reject_bundle_debit();`);await assert.rejects(call('purchase_content_bundle',[alice,10]),/test debit failure/);assert.equal(await count('codes'),n);assert.equal(await count('histories'),0);assert.equal(await points(),1000);assert.equal(await call('content_owned_by_user',[alice,5]),false);await db.exec('drop trigger reject_bundle_debit on users;drop function reject_bundle_debit()');});
 await check('storage failure after code claim rolls back used flag and inherited access',async()=>{await db.exec(`create function reject_bundle_claim() returns trigger language plpgsql as $$begin raise exception 'test claim failure';end$$;create trigger reject_bundle_claim after update of "USED?" on codes for each row execute function reject_bundle_claim();`);await assert.rejects(call('redeem_content_bundle',[alice,'DLUX-DLUX-DLUX']),/test claim failure/);assert.equal(await used('DLUX-DLUX-DLUX'),false);assert.equal(await count('histories'),0);await db.exec('drop trigger reject_bundle_claim on codes;drop function reject_bundle_claim()');});
 await check('public and authenticated roles cannot invoke bundle grant functions',async()=>{for(const role of ['anon','authenticated']){await db.exec('set role '+role);for(const [name,args] of [['purchase_content_bundle',[alice,10]],['redeem_content_bundle',[alice,'DLUX-DLUX-DLUX']],['content_owned_by_user',[alice,5]]])await assert.rejects(call(name,args),/permission denied/);await db.exec('reset role');}});
 await check('different one-time codes cannot grant the same standard content twice',async()=>{
  await db.exec(`insert into codes(content_id,"アクティベーションコード") values (1,'STDA-STDA-STDA'),(1,'STDB-STDB-STDB');`);
  assert.equal((await call('redeem_standard_content',[alice,'STDA-STDA-STDA'])).success,true);
  assert.equal((await call('redeem_standard_content',[alice,'STDA-STDA-STDA'])).reason,'used');
  assert.equal((await call('redeem_standard_content',[alice,'STDB-STDB-STDB'])).reason,'already_owned');
  assert.equal(await used('STDA-STDA-STDA'),true);
  assert.equal(await used('STDB-STDB-STDB'),false);
  assert.equal(await count('histories'),1);
  assert.equal((await call('redeem_standard_content',[bob,'STDB-STDB-STDB'])).success,true);
 });
 await check('a reusable standard code grants once to each account',async()=>{
  await db.exec(`insert into codes(content_id,"アクティベーションコード","Types") values(1,'MULT-MULT-MULT','MULTI');`);
  assert.equal((await call('redeem_standard_content',[alice,'MULT-MULT-MULT'])).success,true);
  assert.equal((await call('redeem_standard_content',[alice,'MULT-MULT-MULT'])).reason,'already_owned');
  assert.equal((await call('redeem_standard_content',[bob,'MULT-MULT-MULT'])).success,true);
  assert.equal(await used('MULT-MULT-MULT'),false);
  assert.equal(await count('histories'),2);
 });
 await check('a standard code claim failure rolls back ownership and leaves the code unused',async()=>{
  await db.exec(`insert into codes(content_id,"アクティベーションコード") values(1,'STDA-STDA-STDA');
   create function reject_standard_claim() returns trigger language plpgsql as $$begin raise exception 'test claim failure';end$$;
   create trigger reject_standard_claim after update of "USED?" on codes for each row execute function reject_standard_claim();`);
  await assert.rejects(call('redeem_standard_content',[alice,'STDA-STDA-STDA']),/test claim failure/);
  assert.equal(await used('STDA-STDA-STDA'),false);
  assert.equal(await count('histories'),0);
  await db.exec('drop trigger reject_standard_claim on codes;drop function reject_standard_claim()');
 });
 await check('the standard redemption RPC is restricted to the server role',async()=>{
  for(const role of ['anon','authenticated']) {
   await db.exec('set role '+role);
   await assert.rejects(call('redeem_standard_content',[alice,'MAIN-MAIN-MAIN']),/permission denied/);
  }
  await db.exec('reset role');
 });
 console.log(JSON.stringify({passed}));
 }finally{await db.close();}})().catch(e=>{console.error(e);process.exit(1)});
