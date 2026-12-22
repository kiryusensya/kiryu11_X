// Ownership and presentation for contents rows linked by parent_content_id.
// Raw Action_url values stay on the server until all required ownership checks pass.
export function createAddonService({ db, maskActionUrl, actionUrlEntries, languageSuffix }) {
 const parentId=c=>c?.parent_content_id==null?null:String(c.parent_content_id);
 const id=c=>String(c?.id),group=c=>String(c?.['重複']||'');
 const includedIds=c=>Array.isArray(c?.included_addon_ids)?c.included_addon_ids.map(String):[];
 const isBundle=c=>includedIds(c).length>0;
 const expired=c=>Boolean(c?.['有効時間']&&new Date(c['有効時間']).getTime()<=Date.now());
 const isExternal=value=>{try{const u=new URL(value);return u.protocol==='https:'&&['youtube.com','www.youtube.com','m.youtube.com','youtu.be','www.youtu.be'].includes(u.hostname.toLowerCase());}catch{return false;}};
 const locked=c=>Boolean(c?.['解禁時間']&&new Date(c['解禁時間']).getTime()>Date.now());
 const localized=(value,lang,fallback='')=>typeof value==='string'?value:(value?.[lang]||value?.ja||value?.jp||value?.en||fallback);
 const text=(c,name,lang)=>c?.[`${name}(${languageSuffix(lang)})`]||c?.[`${name}(jp)`]||'';
 const error=(message,extra={})=>Object.assign(new Error(message),{addonError:true,status:200,...extra});
 const parentInfo=(c,p)=>({requiresParent:true,parentContentId:parentId(c),parentContentTitles:p?Object.fromEntries(['ja','en','zh','zh-TW','ko','ru'].map(lang=>[lang,text(p,'タイトル',lang)])):{}});
 const parentError=(c,p)=>error('Parent content required',parentInfo(c,p));
 async function all(build){const result=[];for(let offset=0;;){const {data,error:e}=await build().range(offset,offset+199);if(e)throw e;const rows=data||[];result.push(...rows);if(rows.length<200)return result;offset+=rows.length;}}
 async function ownership(userId){return userId?all(()=>db.from('histories').select('id,created_at,codes(*,contents(*))').eq('user_id',userId).order('id',{ascending:true})):[];}
 async function content(contentId){const {data,error:e}=await db.from('contents').select('*').eq('id',Number(contentId)).maybeSingle();if(e)throw e;return data;}
 async function parentRequirement(c){return parentInfo(c,parentId(c)?await content(parentId(c)):null);}
 async function children(ids){
  ids=[...new Set(ids.map(Number).filter(Number.isSafeInteger))];if(!ids.length)return [];
  const parents=await all(()=>db.from('contents').select('*').in('id',ids).order('id',{ascending:true})),groups=[...new Set(parents.filter(c=>!parentId(c)).map(group).filter(Boolean))];
  const family=groups.length?await all(()=>db.from('contents').select('*').in('重複',groups).order('id',{ascending:true})):[];
  const roots=new Map([...parents,...family].filter(c=>!parentId(c)).map(c=>[id(c),c]));if(!roots.size)return [];
  const kids=await all(()=>db.from('contents').select('*').in('parent_content_id',[...roots.keys()].map(Number)).order('id',{ascending:true}));
  return kids.map(c=>({...c,_addonParentGroup:group(roots.get(parentId(c)))}));
 }
 const related=(child,root)=>parentId(child)===id(root)||Boolean(group(root)&&child._addonParentGroup===group(root));
 function sources(rows,c){return rows.map(r=>r.codes?.contents).filter(owned=>owned&&(id(owned)===id(c)||(!expired(owned)&&!parentId(owned)&&((parentId(c)&&includedIds(owned).includes(id(c)))||(!parentId(c)&&!isBundle(c)&&group(c)&&group(c)===group(owned))))));}
 function owns(rows,c){return sources(rows,c).length>0;}
 function findOwnedEdition(rows,c){
  for(const row of rows){
   const owned=row.codes?.contents;
   if(owned&&!parentId(owned)&&(id(owned)===id(c)||Boolean(group(c)&&group(c)===group(owned)))) return owned;
  }
  return null;
 }
 function ownsEditionGroup(rows,c){return Boolean(findOwnedEdition(rows,c));}
 function entitlementRelease(rows,c){const dates=sources(rows,c).map(owned=>owned['解禁時間']?new Date(owned['解禁時間']).getTime():0).filter(Number.isFinite);const earliest=dates.length?Math.min(...dates):0;return earliest>Date.now()?new Date(earliest).toISOString():null;}
 async function bundleMembers(c){return isBundle(c)?all(()=>db.from('contents').select('*').in('id',includedIds(c).map(Number)).order('id',{ascending:true})):[];}
 const describeContent=(item,lang)=>({contentId:item.id,title:text(item,'タイトル',lang)||text(item,'メッセージ',lang)||`#${item.id}`});
 async function bundleInfo(c,lang){return (await bundleMembers(c)).map(item=>describeContent(item,lang));}
 async function redemptionInfo(rows,c,lang) {
  const members=await bundleMembers(c);
  const mainId=members[0]?.parent_content_id;
  const base=mainId!=null && rows.length ? await content(mainId) || c : c;
  const ownsBundle=isBundle(c)&&owns(rows,c);
  const owned=ownsBundle?[...members]:members.filter(item=>owns(rows,item));
  // A legacy add-on may be missing its parent even when the edition group is set.
  const ownedBase=owns(rows,base)?base:isBundle(c)?findOwnedEdition(rows,c):null;
  if(ownedBase) owned.unshift(ownedBase);
  return {
   includedAddons:members.map(item=>describeContent(item,lang)),
   alreadyOwnedContents:owned.map(item=>describeContent(item,lang)),
   canRedeem:owned.length===0
  };
 }
 async function requireParent(c,rows){if(!parentId(c))return null;const p=await content(parentId(c));if(!p||parentId(p)||expired(p)||!owns(rows,p))throw parentError(c,p);return p;}
 // Old JSON references to a now-paid row are omitted, including matching URLs.
 function baseAction(c,kids){const blocked=new Set(kids.flatMap(k=>actionUrlEntries(k.Action_url).map(e=>e.url))),ids=new Set(kids.map(id));const entries=actionUrlEntries(c.Action_url).filter(e=>!ids.has(String(e.metadata?.content_id))&&!blocked.has(e.url));return entries.length?JSON.stringify(entries.map(e=>({...e.metadata,url:e.url}))):null;}
 function masked(c,kids=[]){const raw=parentId(c)?c.Action_url:baseAction(c,kids);return maskActionUrl(raw)||(kids.length?'[]':null);}
 async function validateDownloadContent(c,rows){
  if(!c||!owns(rows,c))throw error('Content is not owned',{status:403});
  await requireParent(c,rows);
  if(expired(c))throw error('Content expired',{status:403});
  if(locked(c)||entitlementRelease(rows,c))throw error('Content is not released',{status:403});
 }
 async function resolve(userId,input){
  const rows=await ownership(userId),key=String(input||''),normalized=key.replace(/[^a-z0-9]/gi,'').toUpperCase();
  const row=rows.find(r=>r.codes&&String(r.codes['アクティベーションコード']||'').replace(/[^a-z0-9]/gi,'').toUpperCase()===normalized);
  const c=row?.codes?.contents||(/^\d+$/.test(key)?await content(key):null);
  await validateDownloadContent(c,rows);return {c,rows};
 }
 async function authorizeDownload(userId,input,target='',preferYoutube=false){
  const {c}=await resolve(userId,input),kids=parentId(c)?[]:await children([c.id]);const raw=parentId(c)?c.Action_url:baseAction(c,kids),entries=actionUrlEntries(raw);let selected;
  if(preferYoutube)selected=entries.find(e=>/^https:\/\/(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\//i.test(e.url));
  else if(target){const match=String(target).match(/^__MASKED_URL__:(\d+)$/);if(!match)return null;selected=entries.find(e=>e.index===Number(match[1]));}else selected=entries[0];
  if(!selected||expired({'有効時間':selected.metadata.expireDateIso})||locked({'解禁時間':selected.metadata.releaseDateIso}))return null;return selected.url;
 }
 async function downloadItems(userId,input,lang,{historyOnly=false}={}){
  let c,rows;
  if(historyOnly){
   rows=await ownership(userId);
   const redeemed=rows.find(row=>row.codes?.['アクティベーションコード']===input)?.codes?.contents;
   if(!redeemed)throw error('Content is not owned',{status:403});
   c=redeemed;
   if(parentId(redeemed)){
    const parent=await requireParent(redeemed,rows);
    const available=rows.filter(row=>!expired(row.codes?.contents)&&!locked(row.codes?.contents));
    c=findOwnedEdition(available,parent)||parent;
   }
   await validateDownloadContent(c,rows);
  }else{
   ({c,rows}=await resolve(userId,input));
  }
  if(parentId(c))throw error('Open the main content download manager',{status:403});
  const kids=await children([c.id]),items=[],offers=[];
  const addEntries=(item,raw,isAddon)=>{
   const entries=actionUrlEntries(raw),maskedEntries=JSON.parse(maskActionUrl(raw)||'[]');
   if(!entries.length){items.push({contentId:item.id,downloadCode:item.id,isAddon,isOwned:true,title:text(item,'タイトル',lang),type:text(item,'メッセージ',lang),imageUrl:item.Imag_Url||null,url:null,unavailable:true});return;}
   entries.forEach((entry,i)=>{
    const meta=entry.metadata,isLocked=locked(item)||locked({'解禁時間':meta.releaseDateIso}),isExpired=expired(item)||expired({'有効時間':meta.expireDateIso});
    const rawSize=meta.downloadSizeBytes??meta.sizeBytes;
    const size=typeof rawSize==='number'||(typeof rawSize==='string'&&/^\d+$/.test(rawSize))?Number(rawSize):null;
    items.push({contentId:item.id,downloadCode:item.id,isAddon,isOwned:true,title:localized(meta.title,lang,text(item,'タイトル',lang)),type:localized(meta.type,lang,text(item,'メッセージ',lang)),buttonLabel:localized(meta.buttonLabel,lang,text(item,'ダウンロード',lang)||text(item,'ボタン',lang)),imageUrl:item.Imag_Url||null,downloadSizeBytes:Number.isSafeInteger(size)&&size>=0?size:null,url:isLocked||isExpired?null:(isExternal(entry.url)?'__MASKED_URL__:'+entry.index:maskedEntries[i]?.url),mediaType:isExternal(entry.url)?'external':maskedEntries[i]?.mediaType||null,releaseDateIso:locked(item)?item['解禁時間']:meta.releaseDateIso||item['解禁時間']||null,expireDateIso:expired(item)?item['有効時間']:meta.expireDateIso||item['有効時間']||null,price:Number(item['価格'])||0});
   });
  };
  addEntries(c,baseAction(c,kids),false);
  for(const child of kids){
   const own=owns(rows,child),visible=String(child['show/ hide']||'').toLowerCase()==='show';
   if((!visible||expired(child))&&!own)continue;
   if(own){
    const inheritedRelease=entitlementRelease(rows,child);
    const effective=inheritedRelease&&(!child['解禁時間']||new Date(inheritedRelease)>new Date(child['解禁時間']))?{...child,'解禁時間':inheritedRelease}:child;
    addEntries(effective,child.Action_url,true);
   }else{
    // Keep purchase offers separate from owned history downloads.
    const offer={contentId:child.id,downloadCode:child.id,parentContentId:c.id,isAddon:true,isOwned:false,title:text(child,'タイトル',lang),type:text(child,'メッセージ',lang),extraInfo:text(child,'詳細',lang),imageUrl:child.Imag_Url||null,buttonLabel:text(child,'ボタン',lang),price:Number(child['価格'])||0,releaseDateIso:child['解禁時間']||null,expireDateIso:child['有効時間']||null,url:null};
    (historyOnly?offers:items).push(offer);
   }
  }
  return {success:true,parentContentId:c.id,items,...(historyOnly?{offers}:{})};
 }
 async function transact(name,params,contentId=params.p_content_id){const {data,error:e}=await db.rpc(name,params);if(String(e?.message||'').includes('PARENT_CONTENT_REQUIRED')||(!e&&data?.reason==='parent_required')){const c=contentId?await content(contentId):null;throw error('Parent content required',await parentRequirement(c||{parent_content_id:data?.parentContentId}));}if(e){if(String(e.message).includes('ADDON_ALREADY_OWNED'))return {success:false,message:'Already owned',isAlreadyOwned:true};throw error('Content transaction unavailable',{status:503});}if(data?.success)return data;const reason=data?.reason;return {success:false,message:({already_owned:'Already owned',points_required:'Not enough points',used:'This code has already been used.',invalid:'Invalid code',unavailable:'Item not available'})[reason]||'Item not available',...(reason==='already_owned'?{isAlreadyOwned:true}:{})};}
 return {parentId,isBundle,includedIds,bundleInfo,redemptionInfo,related,expired,locked,ownership,content,children,owns,ownsEditionGroup,requireParent,parentRequirement,baseAction,masked,authorizeDownload,downloadItems,
  purchaseEdition:(userId,contentId)=>transact('purchase_content_edition',{p_user_id:userId,p_content_id:Number(contentId)}),
  purchaseBundle:(userId,contentId)=>transact('purchase_content_bundle',{p_user_id:userId,p_content_id:Number(contentId)}),
  redeemStandard:(userId,activationCode)=>transact('redeem_standard_content',{p_user_id:userId,p_code:activationCode}),
  redeemBundle:(userId,activationCode)=>transact('redeem_content_bundle',{p_user_id:userId,p_code:activationCode}),
  purchase:(userId,contentId)=>transact('purchase_content_addon',{p_user_id:userId,p_content_id:Number(contentId)}),
  redeem:(userId,activationCode,contentId)=>transact('redeem_content_addon',{p_user_id:userId,p_code:activationCode},contentId)};
}
