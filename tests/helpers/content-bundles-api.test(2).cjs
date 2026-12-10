const assert=require('node:assert/strict'),{createBundleHarness}=require('./helpers/bundle-harness.cjs');
(async()=>{let passed=0;const check=async(name,fn)=>{await fn(await createBundleHarness());console.log('PASS',name);passed++;};
 await check('standard owners cannot purchase a second edition or access its add-on',async h=>{
  const store=(await h.request({type:'get_available'})).body;
  assert.equal(store.items.find(c=>c.code===1).isOwned,true);
  assert.equal(store.items.find(c=>c.code===10),undefined);
  assert.equal((await h.request({type:'purchase',contentId:10})).body.isAlreadyOwned,true);
  assert.equal((await h.request({type:'get_download_items',code:1})).body.items.find(i=>i.contentId===5).isOwned,false);
 });
 await check('Deluxe purchase uses its server price once and includes the selected add-on',async h=>{h.tables.histories=[];const result=await h.request({type:'purchase',contentId:10,price:1,userId:h.ids.bob});assert.equal(result.body.remainingPoints,400);assert.equal(h.rpcCalls[0].name,'purchase_content_edition');assert.equal(h.rpcCalls[0].p.p_user_id,h.ids.alice);const items=(await h.request({type:'get_download_items',code:10})).body.items;assert.equal(items.find(i=>i.contentId===5).isOwned,true);assert.equal(items.find(i=>i.contentId===5).url,'__MASKED_URL__:0');assert.equal((await h.request({type:'open_content',code:5,target:'__MASKED_URL__:0'})).status,302);assert.equal((await h.request({type:'get_download_items',code:1})).body.items.find(i=>i.contentId===5).isOwned,true);});
 await check('owning Standard blocks Deluxe redemption and lists the base content',async h=>{
  const code='DLUX-DLUX-DLUX',check=(await h.request({type:'check',code,lang:'en'})).body;
  assert.equal(check.success,true);
  assert.equal(check.canRedeem,false);
  assert.deepEqual(check.alreadyOwnedContents,[{contentId:1,title:'Main content'}]);
  assert.deepEqual(check.includedAddons,[{contentId:5,title:'YouTube add-on'}]);
  assert.ok(!JSON.stringify(check).includes(h.youtube));
  assert.deepEqual((await h.request({type:'check',code,userId:h.ids.alice},'bob')).body.alreadyOwnedContents,[]);
  const result=(await h.request({type:'redeem',code,lang:'en'})).body;
  assert.equal(result.isAlreadyOwned,true);
  assert.deepEqual(result.preview.alreadyOwnedContents,check.alreadyOwnedContents);
  assert.equal(h.rpcCalls.length,0);
  assert.equal(h.tables.codes.find(c=>c.id==='deluxe')['USED?'],false);
  assert.equal(h.tables.users[0].points,1000);
  assert.equal((await h.request({type:'get_download_items',code:1})).body.items.find(i=>i.contentId===5).isOwned,false);
 });
 await check('the Deluxe edition group blocks redemption even when a bundled add-on has no parent',async h=>{
  h.tables.contents.find(c=>c.id===5).parent_content_id=null;
  const code='DLUX-DLUX-DLUX';
  const check=(await h.request({type:'check',code})).body;
  assert.equal(check.success,true);
  assert.equal(check.canRedeem,false);
  assert.deepEqual(check.alreadyOwnedContents,[{contentId:1,title:'メイン資料'}]);
  const result=(await h.request({type:'redeem',code})).body;
  assert.equal(result.isAlreadyOwned,true);
  assert.deepEqual(result.preview.alreadyOwnedContents,check.alreadyOwnedContents);
  assert.equal(h.rpcCalls.length,0);
  assert.equal(h.tables.codes.find(c=>c.id==='deluxe')['USED?'],false);
  h.tables.histories=[];
  h.own('deluxe-second');
  const full=(await h.request({type:'check',code})).body;
  assert.equal(full.canRedeem,false);
  assert.deepEqual(full.alreadyOwnedContents.map(item=>item.contentId),[10,5]);
 });
 await check('ownership acquired after preview blocks redemption and leaves the code unused',async h=>{
  const code='DLUX-DLUX-DLUX';
  h.tables.histories=[];
  assert.equal((await h.request({type:'check',code})).body.canRedeem,true);
  h.own('parent');
  assert.equal((await h.request({type:'purchase',contentId:5})).body.success,true);
  const check=(await h.request({type:'check',code})).body;
  assert.equal(check.success,true);
  assert.equal(check.canRedeem,false);
  assert.deepEqual(check.alreadyOwnedContents,[{contentId:1,title:'メイン資料'},{contentId:5,title:'YouTube追加コンテンツ'}]);
  const result=(await h.request({type:'redeem',code})).body;
  assert.equal(result.isAlreadyOwned,true);
  assert.deepEqual(result.preview.alreadyOwnedContents,check.alreadyOwnedContents);
  assert.equal(h.tables.codes.find(c=>c.id==='deluxe')['USED?'],false);
  assert.equal(h.rpcCalls.length,1);
 });
 await check('a Deluxe owner can inspect already owned base and add-on codes',async h=>{
  h.tables.histories=[];
  h.own('deluxe');
  h.tables.codes.find(c=>c.id==='deluxe')['USED?']=true;
  h.tables.codes.find(c=>c.id==='parent')['USED?']=false;
  for(const [code,ids] of [['DLX2-DLX2-DLX2',[1,5]],['MAIN-MAIN-MAIN',[1]],['AAAA-BBBB-CCCC',[5]]]){
   const check=(await h.request({type:'check',code})).body;
   assert.equal(check.success,true);
   assert.equal(check.canRedeem,false);
   assert.deepEqual(check.alreadyOwnedContents.map(item=>item.contentId),ids);
   assert.equal((await h.request({type:'redeem',code})).body.isAlreadyOwned,true);
  }
  assert.match((await h.request({type:'check',code:'DLUX-DLUX-DLUX'})).body.message,/already been used/);
  assert.equal(h.rpcCalls.length,0);
 });
 await check('an atomic duplicate rejection refreshes the ownership details',async h=>{
  h.tables.histories=[];
  const redeem=h.db.rpc.bind(h.db);
  h.db.rpc=async(name,params)=>{
   if(name==='redeem_content_bundle') h.own('deluxe-second');
   return redeem(name,params);
  };
  const result=(await h.request({type:'redeem',code:'DLUX-DLUX-DLUX'})).body;
  assert.equal(result.isAlreadyOwned,true);
  assert.equal(result.preview.canRedeem,false);
  assert.deepEqual(result.preview.alreadyOwnedContents.map(item=>item.contentId),[1,5]);
  assert.equal(h.tables.codes.find(c=>c.id==='deluxe')['USED?'],false);
 });
 await check('owning only one included add-on blocks the entire bundle code',async h=>{
  h.tables.histories=[];
  h.own('addon');
  h.tables.contents.find(c=>c.id===10).included_addon_ids=[5,6];
  const code='DLUX-DLUX-DLUX';
  const check=(await h.request({type:'check',code})).body;
  assert.equal(check.canRedeem,false);
  assert.deepEqual(check.alreadyOwnedContents.map(item=>item.contentId),[5]);
  assert.equal((await h.request({type:'redeem',code})).body.isAlreadyOwned,true);
  assert.equal(h.rpcCalls.length,0);
  assert.equal(h.tables.codes.find(c=>c.id==='deluxe')['USED?'],false);
  assert.equal(h.tables.histories.length,1);
 });
 await check('Deluxe can be redeemed without first owning the standard edition',async h=>{h.tables.histories=[];const preview=await h.request({type:'check',code:'DLUX-DLUX-DLUX'});assert.equal(preview.body.success,true);assert.equal(preview.body.bundleLabel,'Deluxe Edition');assert.equal(preview.body.message,'Deluxe Edition');assert.equal(preview.body.includedAddons[0].title,'YouTube追加コンテンツ');const result=await h.request({type:'redeem',code:'DLUX-DLUX-DLUX'});assert.equal(result.body.isBundle,true);assert.equal(result.body.success,true);assert.equal(result.body.bundleLabel,'Deluxe Edition');assert.equal(h.tables.users[0].points,1000);assert.equal((await h.request({type:'get_download_items',code:10})).body.items.find(i=>i.contentId===5).isOwned,true);assert.equal((await h.request({type:'get_available',userId:h.ids.alice})).body.items.find(c=>c.code===1).isOwned,true);});
 await check('unselected add-ons remain separate paid offers',async h=>{h.own('deluxe');h.tables.contents.find(c=>c.id===6)['show/ hide']='show';const items=(await h.request({type:'get_download_items',code:10})).body.items;assert.equal(items.find(i=>i.contentId===5).isOwned,true);assert.equal(items.find(i=>i.contentId===6).isOwned,false);assert.equal(items.find(i=>i.contentId===6).price,100);assert.equal(items.find(i=>i.contentId===6).url,null);});
 await check('revoking Deluxe removes inherited access but preserves independent purchases',async h=>{h.own('deluxe');assert.equal((await h.request({type:'open_content',code:5,target:'__MASKED_URL__:0'})).status,302);h.tables.histories=h.tables.histories.filter(r=>r.code_id!=='deluxe');assert.equal((await h.request({type:'open_content',code:5,target:'__MASKED_URL__:0'})).body.success,false);assert.equal((await h.request({type:'get_download_items',code:1})).body.items.find(i=>i.contentId===5).isOwned,false);h.own('addon');assert.equal((await h.request({type:'open_content',code:5,target:'__MASKED_URL__:0'})).status,302);});
 await check('expired Deluxe cannot supply add-on entitlement through an owned standard edition',async h=>{h.own('deluxe');h.tables.contents.find(c=>c.id===10)['有効時間']='2020-01-01T00:00:00Z';assert.equal((await h.request({type:'get_download_items',code:1})).body.items.find(i=>i.contentId===5).isOwned,false);assert.equal((await h.request({type:'open_content',code:5,target:'__MASKED_URL__:0'})).body.success,false);});
 await check('preordered Deluxe does not expose an included add-on before its release',async h=>{h.own('deluxe');h.tables.contents.find(c=>c.id===10)['解禁時間']=new Date(Date.now()+60000).toISOString();const item=(await h.request({type:'get_download_items',code:1})).body.items.find(i=>i.contentId===5);assert.equal(item.isOwned,true);assert.equal(item.url,null);assert.ok(item.releaseDateIso);assert.equal((await h.request({type:'open_content',code:5,target:'__MASKED_URL__:0'})).body.success,false);h.own('addon');assert.equal((await h.request({type:'get_download_items',code:1})).body.items.find(i=>i.contentId===5).url,'__MASKED_URL__:0');});
 await check('configuration rejects malformed, cross-product and nested bundle members',async h=>{for(const included_addon_ids of [[1],[999],[5,5],[5.5],['5'],[null]])assert.equal((await h.request({type:'admin_save_content',payload:{id:10,included_addon_ids}},'admin')).body.success,false);assert.equal((await h.request({type:'admin_save_content',payload:{id:10,included_addon_ids:[5]}},'alice')).body.success,false);assert.equal((await h.request({type:'admin_save_content',payload:{id:10,included_addon_ids:[5]}},'admin')).body.success,true);});
 await check('bundle POINT codes and unauthenticated redemption are rejected',async h=>{assert.equal((await h.request({type:'admin_create_code',contentId:10,code:'POINT-POINT-POINT',codeType:'POINT'},'admin')).body.success,false);h.tables.codes.find(k=>k.id==='deluxe').Types='POINT';assert.equal((await h.request({type:'redeem',code:'DLUX-DLUX-DLUX'})).body.success,false);h.tables.codes.find(k=>k.id==='deluxe').Types='ONCE';assert.equal((await h.request({type:'redeem',code:'DLUX-DLUX-DLUX'},null)).status,401);assert.equal(h.tables.codes.find(k=>k.id==='deluxe')['USED?'],false);});
 await check('missing migration fails without falling back to non-atomic purchase',async h=>{h.db.rpc=async()=>({error:{message:'function missing'},data:null});const result=await h.request({type:'purchase',contentId:10});assert.equal(result.status,503);assert.equal(result.body.success,false);assert.equal(h.tables.users[0].points,1000);});
 await check('simultaneous requests use the standard redemption RPC and show the freshly owned content', async h => {
  h.tables.histories = [];
  const first = h.tables.codes.find(code => code.id === 'parent');
  first['USED?'] = false;
  const second = { ...first, id: 'parent-second', 'アクティベーションコード': 'MNA2-MNA2-MNA2' };
  h.tables.codes.push(second);
  const bothEntered = Promise.withResolvers();
  let arrived = 0;
  const original = h.db.rpc.bind(h.db);
  const granted = { data: { success: true }, error: null };
  const duplicate = { data: { success: false, reason: 'already_owned' }, error: null };
  h.db.rpc = async (name, params) => {
   if (name !== 'redeem_standard_content') return original(name, params);
   assert.equal(params.p_user_id, h.ids.alice);
   if (++arrived === 2) bothEntered.resolve();
   await bothEntered.promise;
   if (h.tables.histories.length) return duplicate;
   const winningCode = [first, second].find(code => code['アクティベーションコード'] === params.p_code);
   winningCode['USED?'] = true;
   h.own(winningCode.id);
   return granted;
  };
  const deadline = setTimeout(() => bothEntered.reject(new Error('Both requests must reach the RPC')), 5000);
  const results = await Promise.all([first, second].map(code => h.request({type:'redeem', code:code['アクティベーションコード']})))
   .finally(() => clearTimeout(deadline));
  assert.equal(arrived, 2);
  assert.equal(results.filter(result => result.body.success).length, 1);
  const rejected = results.find(result => !result.body.success);
  assert.equal(rejected.body.isAlreadyOwned, true);
  assert.equal(rejected.body.preview.canRedeem, false);
  assert.deepEqual(rejected.body.preview.alreadyOwnedContents, [{contentId:1, title:'メイン資料'}]);
  assert.equal(h.tables.histories.length, 1);
  assert.equal([first, second].filter(code => code['USED?']).length, 1);
 });

 await check('standard redemption fails without a write when its RPC is missing', async h => {
  h.tables.histories = [];
  const code = h.tables.codes.find(item => item.id === 'parent');
  code['USED?'] = false;
  h.db.rpc = async () => ({data:null, error:{code:'PGRST202'}});
  const result = await h.request({type:'redeem', code:code['アクティベーションコード']});
  assert.equal(result.status, 503);
  assert.equal(result.body.success, false);
  assert.equal(code['USED?'], false);
  assert.equal(h.tables.histories.length, 0);
 });
 console.log(JSON.stringify({passed}));})().catch(e=>{console.error(e);process.exit(1)});
