const crypto=require('node:crypto'),{createHarness,ids}=require('./support-harness.cjs');
async function createAddonHarness(options){
 const h=await createHarness(options);h.tables.histories=[];h.tables.users.find(u=>u.id===ids.alice).points=1000;
 const youtube='https://www.youtube.com/watch?v=ADDON12345';
 h.tables.contents=[
  {id:1,parent_content_id:null,'show/ hide':'show','価格':100,'タイトル(jp)':'メイン資料','タイトル(en)':'Main content','重複':'MAIN',Action_url:JSON.stringify([{title:{ja:'プレゼンテーション',en:'Presentation'},url:'https://files.example.com/main.zip'},{title:{ja:'旧追加リンク'},content_id:5,url:youtube}])},
  {id:2,parent_content_id:null,'show/ hide':'show','価格':100,'タイトル(jp)':'別エディション','重複':'MAIN',Action_url:'https://files.example.com/main.zip'},
  {id:5,parent_content_id:1,'show/ hide':'show','価格':300,'タイトル(jp)':'YouTube追加コンテンツ','タイトル(en)':'YouTube add-on','メッセージ(jp)':'追加コンテンツ','メッセージ(en)':'Add-on','ボタン(jp)':'開く','ボタン(en)':'Open',Action_url:youtube},
  {id:6,parent_content_id:1,'show/ hide':'hide','価格':100,'タイトル(jp)':'非表示アドオン',Action_url:'https://files.example.com/secret.zip'}];
 h.tables.codes=[{id:'parent',content_id:1,'アクティベーションコード':'MAIN-MAIN-MAIN','有効/無効':true,'USED?':true,Types:'ONCE'},{id:'edition',content_id:2,'アクティベーションコード':'EDTN-EDTN-EDTN','有効/無効':true,'USED?':true,Types:'ONCE'},{id:'addon',content_id:5,'アクティベーションコード':'AAAA-BBBB-CCCC','有効/無効':true,'USED?':false,Types:'ONCE'}];
 const own=(codeId,userId=ids.alice)=>h.tables.histories.push({id:crypto.randomUUID(),user_id:userId,code_id:codeId,created_at:new Date().toISOString()});own('parent');
 // HTTP tests use this stand-in; the real PL/pgSQL functions have a separate PGlite suite.
 const original=h.db.rpc.bind(h.db);h.db.rpc=async(name,p)=>{
  if(!['purchase_content_addon','redeem_content_addon'].includes(name))return original(name,p);
  h.rpcCalls.push({name,p});const user=h.tables.users.find(u=>u.id===p.p_user_id),license=h.tables.codes.find(c=>c['アクティベーションコード']===p.p_code),c=h.tables.contents.find(c=>c.id===(license?.content_id||p.p_content_id));
  const owned=h.tables.histories.filter(r=>r.user_id===p.p_user_id).map(r=>h.tables.codes.find(c=>c.id===r.code_id));
  if(!owned.some(k=>k&&[1,2].includes(k.content_id)))return{data:{success:false,reason:'parent_required'},error:null};
  if(owned.some(k=>k?.content_id===c?.id))return{data:{success:false,reason:'already_owned'},error:null};
  if(name==='purchase_content_addon'){if(user.points<c['価格'])return{data:{success:false,reason:'points_required'},error:null};user.points-=c['価格'];const receipt={id:crypto.randomUUID(),content_id:c.id,'アクティベーションコード':'STORE-BUY-'+crypto.randomUUID(),'有効/無効':true,'USED?':true,Types:'ONCE'};h.tables.codes.push(receipt);own(receipt.id,user.id);return{data:{success:true,remainingPoints:user.points},error:null};}
  if(!license||license['USED?'])return{data:{success:false,reason:'used'},error:null};license['USED?']=true;own(license.id,user.id);return{data:{success:true},error:null};
 };
 return{...h,own,youtube};
}
module.exports={createAddonHarness};
