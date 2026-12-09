(() => {
 'use strict';
 const TEXT={
  ja:{title:'エディションを選択',standard:'通常版',deluxe:'デラックス版',back:'戻る',loading:'購入できるエディションを確認しています…',unavailable:'購入できるエディションがありません。',error:'情報を取得できませんでした。',retry:'再試行',included:'同梱内容'},
  en:{title:'Choose an edition',standard:'Standard Edition',deluxe:'Deluxe Edition',back:'BACK',loading:'Checking available editions…',unavailable:'No editions are available to purchase.',error:'Unable to load the editions.',retry:'Retry',included:'Included add-ons'},
  zh:{title:'选择版本',standard:'标准版',deluxe:'豪华版',back:'返回',loading:'正在检查可购买的版本…',unavailable:'暂无可购买的版本。',error:'无法获取版本信息。',retry:'重试',included:'包含的附加内容'},
  'zh-TW':{title:'選擇版本',standard:'標準版',deluxe:'豪華版',back:'返回',loading:'正在確認可購買的版本…',unavailable:'目前沒有可購買的版本。',error:'無法取得版本資訊。',retry:'重試',included:'內含附加內容'},
  ko:{title:'에디션 선택',standard:'일반판',deluxe:'디럭스 에디션',back:'뒤로',loading:'구매 가능한 에디션 확인 중…',unavailable:'구매 가능한 에디션이 없습니다.',error:'에디션 정보를 불러올 수 없습니다.',retry:'다시 시도',included:'포함된 추가 콘텐츠'},
  ru:{title:'Выберите издание',standard:'Стандартное издание',deluxe:'Deluxe Edition',back:'Назад',loading:'Проверяем доступные издания…',unavailable:'Нет доступных для покупки изданий.',error:'Не удалось загрузить издания.',retry:'Повторить',included:'Включённые дополнения'}
 };
 const copy=()=>TEXT[CURRENT_LANG]||TEXT.ja;
 const price=value=>Number(value||0).toLocaleString(CURRENT_LANG);
 const key=item=>item.groupId!=null&&String(item.groupId)!==''?'group:'+item.groupId:'content:'+item.code;
 function groupItems(items){
  const groups=new Map();
  for(const item of items||[]){if(item.isOwned||item.isPurchasable===false)continue;const k=key(item);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(item);}
  return [...groups].map(([editionGroupKey,items])=>{
   const base=items.find(item=>!item.isBundle)||items[0];
   const editions=[base,...items.filter(item=>item.isBundle&&String(item.code)!==String(base.code)).sort((a,b)=>a.price-b.price||Number(a.code)-Number(b.code))];
   return {...base,editionGroupKey,editions:editions.map(item=>({...item})),price:Math.min(...editions.map(item=>Number(item.price)||0))};
  });
 }
 const editionName=(item,product)=>item.isBundle?(product.editions.filter(e=>e.isBundle).length>1?item.title:copy().deluxe):copy().standard;
 function clearHero(){const host=document.getElementById('heroEditionButtons');if(host){host.replaceChildren();host.hidden=true;}}
 function renderHero(product){
  clearHero();const host=document.getElementById('heroEditionButtons');
  if(!host||!product?.editions?.length||product.editions.length<2)return false;
  host.hidden=false;
  for(const item of product.editions){
   const button=document.createElement('button');button.type='button';button.className='rgl-buy-btn edition-hero-buy';button.dataset.contentId=String(item.code);
   button.textContent=`${editionName(item,product)}: ${price(item.price)} pt`;
   button.onclick=()=>{if(checkBan())return;if(!currentUser){toggleDropdown(true);return;}showPurchasePreview(item,item.price);};
   host.appendChild(button);
  }
  return true;
 }
 let modal,version=0,context=null,inerted=[];
 function dismiss(restoreFocus=true){
  version++;const previous=context;context=null;modal?.classList.remove('active');inerted.forEach(([element,value])=>element.inert=value);inerted=[];
  if(restoreFocus){const target=previous?.trigger;if(target?.isConnected&&target.getClientRects().length)target.focus();else(document.querySelector('.mobile-store-btn')||document.getElementById('heroActionBtn'))?.focus();}
 }
 function build(){
  if(modal)return;
  modal=document.createElement('div');modal.id='editionModal';modal.className='modal-overlay edition-modal';
  modal.innerHTML='<section class="modal-sheet edition-sheet" role="dialog" aria-modal="true" aria-labelledby="editionDialogTitle"><h2 id="editionDialogTitle" class="edition-dialog-title" tabindex="-1"></h2><img id="editionDialogImage" class="edition-dialog-image" alt="" hidden><h3 id="editionDialogProduct" class="edition-dialog-product"></h3><p id="editionDialogStatus" role="status" aria-live="polite"></p><div id="editionDialogChoices" class="edition-dialog-choices"></div><button type="button" id="editionDialogBack" class="btn-outline edition-dialog-back"></button></section>';
  document.body.appendChild(modal);
  modal.addEventListener('click',event=>{if(event.target===modal)dismiss();});
  modal.querySelector('#editionDialogBack').onclick=()=>dismiss();
  modal.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dismiss();}
   if(event.key==='Tab'){const buttons=[...modal.querySelectorAll('button:not(:disabled)')];const first=buttons[0],last=buttons.at(-1);if(event.shiftKey&&(document.activeElement===first||document.activeElement.id==='editionDialogTitle')){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}
  });
 }
 async function open(product,trigger=null){
  if(pointPurchasePending||codeAuthPending)return;
  if(!currentUser){toggleDropdown(true);return;}
  build();dismiss(false);const request=++version,userId=currentUser.userId,language=CURRENT_LANG;
  context={product,trigger,userId};els.authModal.classList.remove('active');
  modal.querySelector('#editionDialogTitle').textContent=copy().title;modal.querySelector('#editionDialogProduct').textContent=product.message||product.title;
  modal.querySelector('#editionDialogBack').textContent=copy().back;modal.querySelector('#editionDialogChoices').replaceChildren();modal.querySelector('#editionDialogStatus').textContent=copy().loading;
  const image=modal.querySelector('#editionDialogImage');image.hidden=!product.imageUrl;if(product.imageUrl){image.src=product.imageUrl;image.alt=product.title||'';}
  modal.classList.add('active');for(const element of document.body.children){if(element!==modal&&!['SCRIPT','STYLE','LINK'].includes(element.tagName)){inerted.push([element,element.inert]);element.inert=true;}}
  modal.querySelector('#editionDialogTitle').focus();
  const result=await safeFetch({type:'get_available',lang:language});
  if(request!==version||!context||currentUser?.userId!==userId||CURRENT_LANG!==language)return;
  const choices=modal.querySelector('#editionDialogChoices'),status=modal.querySelector('#editionDialogStatus');
  if(!result.success){status.textContent=copy().error;const retry=document.createElement('button');retry.type='button';retry.className='btn-outline';retry.textContent=copy().retry;retry.onclick=()=>open(product,trigger);choices.appendChild(retry);return;}
  const fresh=groupItems(result.items).find(item=>key(item)===key(product));
  if(!fresh){status.textContent=copy().unavailable;void fetchUserHistory();return;}
  context.product=fresh;status.textContent='';
  for(const item of fresh.editions){
   const button=document.createElement('button');button.type='button';button.className='edition-choice';button.dataset.contentId=String(item.code);
   const heading=document.createElement('span');heading.className='edition-choice-heading';heading.textContent=editionName(item,fresh);
   const amount=document.createElement('strong');amount.className='edition-choice-price';amount.textContent=price(item.price)+' pt';
   const detail=document.createElement('span');detail.className='edition-choice-detail';detail.textContent=item.title||'';
   if(item.includedAddons?.length)detail.textContent+='\n'+copy().included+': '+item.includedAddons.map(addon=>addon.title).join('、');
   button.append(heading,amount,detail);
   button.onclick=()=>{if(currentUser?.userId!==userId||pointPurchasePending||codeAuthPending)return;dismiss(false);showPurchasePreview(item,item.price,{backProduct:fresh});};
   choices.appendChild(button);
  }
 }
 window.KiryuEditionStore={copy,price,groupItems,renderHero,clearHero,open,dismiss};
})();
