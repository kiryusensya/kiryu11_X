const crypto=require('node:crypto'),{createAddonHarness}=require('./addon-harness.cjs');
async function createBundleHarness(){
 const h=await createAddonHarness();
 h.tables.contents.push({id:10,parent_content_id:null,included_addon_ids:[5],'重複':'MAIN','show/ hide':'show','価格':600,'タイトル(jp)':'Deluxe Edition','タイトル(en)':'Deluxe Edition','詳細(jp)':'本編と追加映像を同梱',Action_url:'https://files.example.com/main.zip'});
 h.tables.codes.push({id:'deluxe',content_id:10,'アクティベーションコード':'DLUX-DLUX-DLUX','有効/無効':true,'USED?':false,Types:'ONCE'});
 const original=h.db.rpc.bind(h.db);h.db.rpc=async(name,p)=>{
  if(!['purchase_content_bundle','purchase_content_edition','redeem_content_bundle'].includes(name))return original(name,p);
  h.rpcCalls.push({name,p});const user=h.tables.users.find(u=>u.id===p.p_user_id),license=h.tables.codes.find(k=>k['アクティベーションコード']===p.p_code),c=h.tables.contents.find(c=>c.id===(license?.content_id||p.p_content_id));
  const fail=reason=>({data:{success:false,reason},error:null});
  if(!user||!c||c.parent_content_id!=null||(name!=='purchase_content_edition'&&!c.included_addon_ids?.length))return fail('invalid');
  if(h.tables.histories.some(r=>r.user_id===user.id&&h.tables.codes.find(k=>k.id===r.code_id)?.content_id===c.id))return fail('already_owned');
  if(name==='purchase_content_bundle'||name==='purchase_content_edition'){
   if(h.tables.histories.some(r=>{const owned=h.tables.contents.find(x=>x.id===h.tables.codes.find(k=>k.id===r.code_id)?.content_id);return r.user_id===user.id&&owned&&owned.parent_content_id==null&&(owned.id===c.id||Boolean(c['重複']&&c['重複']===owned['重複']));}))return fail('already_owned');
   if(user.points<c['価格'])return fail('points_required');user.points-=c['価格'];
   const receipt={id:crypto.randomUUID(),content_id:c.id,'アクティベーションコード':'STORE-BUY-'+crypto.randomUUID(),'USED?':true,'有効/無効':true,Types:'ONCE'};
   h.tables.codes.push(receipt);h.own(receipt.id,user.id);return{data:{success:true,remainingPoints:user.points},error:null};
  }
  if(!license['有効/無効'])return fail('invalid');if(license['USED?'])return fail('used');
  if(h.tables.histories.some(r=>{const owned=h.tables.contents.find(x=>x.id===h.tables.codes.find(k=>k.id===r.code_id)?.content_id);return r.user_id===user.id&&owned&&owned.parent_content_id==null&&(owned.id===c.id||Boolean(c['重複']&&c['重複']===owned['重複']));}))return fail('already_owned');
  license['USED?']=true;h.own(license.id,user.id);return{data:{success:true},error:null};
 };
 return h;
}
module.exports={createBundleHarness};
