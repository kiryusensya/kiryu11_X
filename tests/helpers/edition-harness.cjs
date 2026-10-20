const {createBundleHarness}=require('./bundle-harness.cjs');
async function createEditionHarness(){
 const h=await createBundleHarness();
 const main=h.tables.contents.find(c=>c.id===1),addon=h.tables.contents.find(c=>c.id===5),deluxe=h.tables.contents.find(c=>c.id===10);
 h.tables.contents=[{...main,'価格':3850,'タイトル(jp)':'マイプロジェクトアワード2025資料'}, {...addon,id:2,parent_content_id:1}, {...deluxe,id:3,included_addon_ids:[2],'価格':7700,'タイトル(jp)':'マイプロジェクトアワード特別版'}];
 h.tables.codes=h.tables.codes.filter(k=>k.id!=='edition').map(k=>({...k,content_id:k.content_id===5?2:k.content_id===10?3:k.content_id}));
 h.tables.histories=[];h.tables.users.find(u=>u.id===h.ids.alice).points=20000;
 return h;
}
module.exports={createEditionHarness};
