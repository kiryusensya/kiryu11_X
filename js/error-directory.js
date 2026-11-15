(() => {
 'use strict';
 const $=id=>document.getElementById(id),ACCOUNT_HASHES=['#accout','#account','#account-page'];
 const EN={list:'Error Codes',intro:'Browse all Errors in Code order.',search:'Search',label:'Search by Error Code',detail:'Error Details',back:'Back to all Errors Codes',loading:'Loading…',empty:'No Error Codes are registered.',unavailable:'Unable to load the Error Codes. Please try again.',retry:'Retry',invalid:'Enter a numeric Error Code.',notFound:'This Error Code could not be found.',count:n=>`${n.toLocaleString()} Error Codes`,code:c=>`Error Code ${c}`};
 const DICT={
  ja:{list:'エラーコード一覧',intro:'エラーコード順にすべてのエラーを表示します。',search:'検索',label:'エラーコードを検索',detail:'エラーの詳細',back:'一覧に戻る',loading:'読み込み中…',empty:'登録されているエラーコードはありません。',unavailable:'エラー情報を取得できませんでした。もう一度お試しください。',retry:'再試行',invalid:'エラーコードを数字で入力してください。',notFound:'このエラーコードは見つかりませんでした。',count:n=>`${n.toLocaleString()}件のエラー`,code:c=>`エラーコード ${c}`},
  zh:{list:'错误代码列表',intro:'按代码顺序查看所有错误。',search:'查询',label:'按错误代码查询',detail:'错误详情',back:'返回列表',loading:'加载中…',empty:'暂无错误代码。',unavailable:'无法加载错误信息，请重试。',retry:'重试',invalid:'请输入数字错误代码。',notFound:'未找到此错误代码。',count:n=>`${n.toLocaleString()} 个错误代码`,code:c=>`错误代码 ${c}`},
  'zh-TW':{list:'錯誤代碼列表',intro:'依代碼順序查看所有錯誤。',search:'查詢',label:'依錯誤代碼查詢',detail:'錯誤詳細資訊',back:'返回列表',loading:'載入中…',empty:'尚無錯誤代碼。',unavailable:'無法載入錯誤資訊，請重試。',retry:'重試',invalid:'請輸入數字錯誤代碼。',notFound:'找不到此錯誤代碼。',count:n=>`${n.toLocaleString()} 個錯誤代碼`,code:c=>`錯誤代碼 ${c}`},
  ko:{list:'오류 코드 목록',intro:'코드 순서로 모든 오류를 확인하세요.',search:'검색',label:'오류 코드로 검색',detail:'오류 상세',back:'목록으로 돌아가기',loading:'불러오는 중…',empty:'등록된 오류 코드가 없습니다.',unavailable:'오류 정보를 불러올 수 없습니다. 다시 시도하세요.',retry:'다시 시도',invalid:'숫자 오류 코드를 입력하세요.',notFound:'이 오류 코드를 찾을 수 없습니다.',count:n=>`오류 코드 ${n.toLocaleString()}개`,code:c=>`오류 코드 ${c}`},
  ru:{list:'Список кодов ошибок',intro:'Все ошибки в порядке их кодов.',search:'Поиск',label:'Поиск по коду ошибки',detail:'Описание ошибки',back:'Вернуться к списку',loading:'Загрузка…',empty:'Коды ошибок ещё не добавлены.',unavailable:'Не удалось загрузить ошибки. Повторите попытку.',retry:'Повторить',invalid:'Введите числовой код ошибки.',notFound:'Этот код ошибки не найден.',count:n=>`Кодов ошибок: ${n.toLocaleString()}`,code:c=>`Код ошибки ${c}`}
 };
 const lang=()=>document.documentElement.lang||'ja',T=()=>({...EN,...DICT[lang()]}),normalize=value=>String(value??'').trim().replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0));
 const valid=value=>/^\d{1,100}$/.test(value),detailCode=()=>{const match=location.hash.match(/^#error-code_(\d{1,100})$/);return match?match[1]:null;};
 const parentContentErrorCode='1014';
 const sortCodes=new Intl.Collator('en',{numeric:true,sensitivity:'base'}),cache=new Map();
 let lastRoute='',listController=null,detailController=null,listGeneration=0,detailGeneration=0;
 const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
 function canonicalURL(hash=''){
  const url=new URL(location.href);url.pathname='/error/';url.searchParams.delete('code');url.hash=hash;return url.pathname+url.search+url.hash;
 }
 async function api(type,params,controller){
  const timeout=setTimeout(()=>controller.abort(),20000);
  try{const r=await fetch('/api/proxy?'+new URLSearchParams({type,...params,lang:lang()}),{credentials:'same-origin',signal:controller.signal});const data=await r.json();if(!r.ok)throw Error('Error service unavailable');return data;}
  finally{clearTimeout(timeout);}
 }
 function busy(value){$('btnErrorCheck').setAttribute('aria-busy',String(value));$('errorSearchButtonLabel').textContent=T().search;$('btnErrorCheck').classList.toggle('is-loading',value);}
 function translate(){
  const t=T();$('errorSearchLabel').textContent=t.label;$('errorSearchButtonLabel').textContent=t.search;$('errorDetailTitle').textContent=t.detail;$('errorListBack').textContent='← '+t.back;$('errorDirectoryRetry').textContent=t.retry;$('errorDetailRetry').textContent=t.retry;
 }
 function renderList(rows){
  const list=$('errorDirectoryList'),fragment=document.createDocumentFragment();
  for(const row of [...rows].sort((a,b)=>sortCodes.compare(a.code,b.code)||a.code.localeCompare(b.code))){
   const a=node('a','error-directory-row');a.href=canonicalURL('#error-code_'+row.code);a.dataset.errorCode=row.code;
   const code=node('span','error-code-badge',row.code),message=node('span','error-directory-description',globalThis.KiryuErrorMessages?.get(row.code,lang())||globalThis.KiryuErrorMessages?.fallback(lang())||T().detail),arrow=node('span','error-directory-arrow','→');arrow.setAttribute('aria-hidden','true');a.append(code,message,arrow);fragment.append(a);
  }
  list.replaceChildren(fragment);$('errorDirectoryStatus').textContent=rows.length?T().count(rows.length):T().empty;
 }
 async function loadList(force=false){
  const language=lang();if(!force&&cache.has(language)){renderList(cache.get(language));return;}
  listController?.abort();const controller=listController=new AbortController(),generation=++listGeneration;
  if(!force||!cache.has(language))$('errorDirectoryList').replaceChildren();
  $('errorDirectoryStatus').textContent=T().loading;$('errorDirectoryRetry').hidden=true;
  try{
   const rows=new Map();let offset=0;
   while(true){
    const data=await api('error_list',{offset},controller);if(!data.success||!Array.isArray(data.errors))throw Error('Invalid directory response');
    for(const row of data.errors){const code=String(row.code);if(valid(code))rows.set(code,{code});}
    if(!data.hasMore)break;if(!Number.isSafeInteger(data.nextOffset)||data.nextOffset<=offset)throw Error('Invalid directory page');offset=data.nextOffset;
   }
   if(generation!==listGeneration||language!==lang()||detailCode()||ACCOUNT_HASHES.includes(location.hash))return;
   if(!rows.has(parentContentErrorCode))rows.set(parentContentErrorCode,{code:parentContentErrorCode});
   const all=[...rows.values()];cache.set(language,all);renderList(all);return true;
  }catch(error){if(generation!==listGeneration||language!==lang())return;$('errorDirectoryStatus').textContent=T().unavailable;$('errorDirectoryRetry').hidden=false;}
 }
 async function loadDetail(code){
  detailController?.abort();const controller=detailController=new AbortController(),generation=++detailGeneration,language=lang();
  $('resultErrorCode').textContent=code;$('resultErrorMessage').textContent='';$('errorDetailStatus').textContent=T().loading;$('errorDetailRetry').hidden=true;busy(true);
  try{
   const data=await api('error_search',{code},controller);
   if(generation!==detailGeneration||language!==lang()||detailCode()!==code)return;
   let message=data.errorMessage;
   if(!data.success){
    if(data.message!=='Error code not found')throw Error('Error search unavailable');
    if(code===parentContentErrorCode)message=globalThis.KiryuErrorMessages?.get(code,language);
    if(!message){$('errorDetailStatus').textContent=T().notFound;return;}
   }
   $('resultErrorMessage').textContent=message;$('errorDetailStatus').textContent='';return true;
  }catch(error){if(generation!==detailGeneration||language!==lang()||detailCode()!==code)return;$('errorDetailStatus').textContent=T().unavailable;$('errorDetailRetry').hidden=false;}
  finally{if(generation===detailGeneration)busy(false);}
 }
 function syncRoute(force=false){
  if(ACCOUNT_HASHES.includes(location.hash)){detailGeneration++;detailController?.abort();busy(false);lastRoute='';return;}
  const key=location.hash+'|'+lang();if(!force&&key===lastRoute)return;lastRoute=key;translate();
  const code=detailCode(),on=Boolean(code);$('errorDirectoryView').hidden=on;$('searchResultArea').hidden=!on;$('errorSearchStatus').textContent='';
  $('supportHomeTitle').textContent=on?T().code(code):T().list;$('errorDirectorySubtitle').textContent=on?T().detail:T().intro;document.title=(on?T().code(code):T().list)+' | kiryu11 X';
  document.querySelector('.rgl-main').scrollTop=0;$('supportHomeTitle').focus({preventScroll:true});
  if(on){$('errorCodeInput').value=code;loadDetail(code);}else{$('errorCodeInput').value='';detailGeneration++;detailController?.abort();busy(false);loadList();}
 }
 function navigate(hash){
  const url=canonicalURL(hash);if(location.pathname+location.search+location.hash===url){syncRoute(true);return;}
  history.pushState({},'',url);window.dispatchEvent(new Event('hashchange'));
 }
 document.addEventListener('DOMContentLoaded',()=>{
  // Accept old query links, then keep a shareable route for the selected code.
  const queryCode=new URLSearchParams(location.search).get('code'),code=normalize(queryCode);
  const hash=!location.hash&&valid(code)?'#error-code_'+code:location.hash;
  history.replaceState(history.state,'',canonicalURL(hash));
  $('errorSearchForm').addEventListener('submit',event=>{
   event.preventDefault();const code=normalize($('errorCodeInput').value);$('errorCodeInput').value=code;
   if(!valid(code)){$('errorSearchStatus').textContent=T().invalid;$('errorCodeInput').focus();return;}navigate('#error-code_'+code);
  });
  $('errorCodeInput').addEventListener('input',event=>{event.target.value=normalize(event.target.value);});
  $('errorDirectoryList').addEventListener('click',event=>{const a=event.target.closest('a[data-error-code]');if(!a||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();navigate('#error-code_'+a.dataset.errorCode);});
  $('errorListBack').addEventListener('click',event=>{if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();navigate('');});
  window.ContentRefresh?.bind($('errorRefresh'),()=>{const code=detailCode();return code?loadDetail(code):loadList(true);});
  $('errorDirectoryRetry').addEventListener('click',()=>loadList(true));$('errorDetailRetry').addEventListener('click',()=>{const code=detailCode();if(code)loadDetail(code);});
  window.addEventListener('hashchange',()=>syncRoute());window.addEventListener('popstate',()=>syncRoute());document.addEventListener('supportlanguagechange',()=>syncRoute(true));syncRoute();
 });
})();
