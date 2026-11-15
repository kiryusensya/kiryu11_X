(()=>{const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let cache=null,request=null,accountDataVersion=0;
const I={ja:{kicker:'ACCOUNT CENTER',title:'アカウント詳細',subtitle:'登録情報、権限、ポイント、利用履歴を確認できます。',back:'ホームへ戻る',points:'保有ポイント',basic:'基本情報',identifier:'個人識別子',userId:'ユーザーID',tier:'アカウント種別',access:'アクセス状態',security:'セキュリティ',securityDesc:'パスワードと現在のセッションを管理します。',password:'パスワード変更',history:'最近の利用履歴',normal:'正常',restricted:'停止中',until:v=>`停止中（${v}まで）`,permanent:'停止中（永久）',empty:'利用履歴はありません。',content:'コンテンツ',count:n=>`${n}件`,error:'アカウント情報を読み込めませんでした',page:'アカウント詳細 | kiryu11 X',banHero:'あなたのアカウントは停止されています。',periodLabel:'期間'},en:{kicker:'ACCOUNT CENTER',title:'Account details',subtitle:'Review your profile, access, points, and recent activity.',back:'Back to Home',points:'Points balance',basic:'Basic information',identifier:'Account identifier',userId:'User ID',tier:'Account type',access:'Access status',security:'Security',securityDesc:'Manage your password and current session.',password:'Change password',history:'Recent activity',normal:'Active',restricted:'Suspended',until:v=>`Suspended until ${v}`,permanent:'Suspended permanently',empty:'No activity yet.',content:'Content',count:n=>`${n} items`,error:'Unable to load account details',page:'Account details | kiryu11 X',banHero:'Your account has been suspended.',periodLabel:'Period'},zh:{kicker:'账户中心',title:'账户详情',subtitle:'查看注册信息、访问权限、积分和最近的使用记录。',back:'返回首页',points:'持有积分',basic:'基本信息',identifier:'个人标识符',userId:'用户ID',tier:'账户类型',access:'访问状态',security:'安全设置',securityDesc:'管理密码和当前会话。',password:'修改密码',history:'最近使用记录',normal:'正常',restricted:'已停用',until:v=>`已停用（至 ${v}）`,permanent:'已永久停用',empty:'暂无使用记录。',content:'内容',count:n=>`${n}条`,error:'无法加载账户信息',page:'账户详情 | kiryu11 X',banHero:'您的账户已被停用。',periodLabel:'期间'},'zh-TW':{kicker:'帳戶中心',title:'帳戶詳細資料',subtitle:'查看註冊資料、存取權限、積分和最近的使用記錄。',back:'返回首頁',points:'持有積分',basic:'基本資料',identifier:'個人識別碼',userId:'使用者ID',tier:'帳戶類型',access:'存取狀態',security:'安全性',securityDesc:'管理密碼和目前工作階段。',password:'變更密碼',history:'最近使用記錄',normal:'正常',restricted:'已停用',until:v=>`已停用（至 ${v}）`,permanent:'已永久停用',empty:'尚無使用記錄。',content:'內容',count:n=>`${n}筆`,error:'無法載入帳戶資料',page:'帳戶詳細資料 | kiryu11 X',banHero:'您的帳戶已被停用。',periodLabel:'期間'},ko:{kicker:'계정 센터',title:'계정 상세',subtitle:'등록 정보, 접근 권한, 포인트 및 최근 이용 내역을 확인할 수 있습니다.',back:'홈으로 돌아가기',points:'보유 포인트',basic:'기본 정보',identifier:'개인 식별자',userId:'사용자 ID',tier:'계정 유형',access:'접근 상태',security:'보안',securityDesc:'비밀번호와 현재 세션을 관리합니다.',password:'비밀번호 변경',history:'최근 이용 내역',normal:'정상',restricted:'정지 중',until:v=>`정지 중 (${v}까지)`,permanent:'영구 정지',empty:'이용 내역이 없습니다.',content:'콘텐츠',count:n=>`${n}건`,error:'계정 정보를 불러올 수 없습니다',page:'계정 상세 | kiryu11 X',banHero:'계정이 정지되었습니다.',periodLabel:'기간'},ru:{kicker:'ЦЕНТР АККАУНТА',title:'Данные аккаунта',subtitle:'Просматривайте профиль, доступ, баллы и недавнюю активность.',back:'На главную',points:'Баланс баллов',basic:'Основная информация',identifier:'Идентификатор аккаунта',userId:'ID пользователя',tier:'Тип аккаунта',access:'Статус доступа',security:'Безопасность',securityDesc:'Управляйте паролем и текущим сеансом.',password:'Изменить пароль',history:'Недавняя активность',normal:'Активен',restricted:'Приостановлен',until:v=>`Приостановлен до ${v}`,permanent:'Приостановлен навсегда',empty:'История отсутствует.',content:'Контент',count:n=>`${n} записей`,error:'Не удалось загрузить данные аккаунта',page:'Данные аккаунта | kiryu11 X',banHero:'Ваш аккаунт приостановлен.',periodLabel:'Период'}};
const lang=()=>localStorage.getItem('user_lang')||document.documentElement.lang||'ja',T=()=>I[lang()]||I.ja;
// Format server-recorded instants in the device's time zone, including DST at that instant.
function zone(d){
 const z=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
 const name=new Intl.DateTimeFormat('en-US',{timeZone:z,timeZoneName:'longOffset'})
  .formatToParts(d).find(p=>p.type==='timeZoneName')?.value||'GMT';
 return{z,off:name==='GMT'?'+00:00':name.replace(/^GMT/,'')};
}
function date(v){
 if(v==null||v==='')return'-';
 const d=new Date(v);
 if(Number.isNaN(d.getTime()))return'-';
 const q=zone(d),parts=new Intl.DateTimeFormat('en-CA',{
  timeZone:q.z,year:'numeric',month:'2-digit',day:'2-digit',
  hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
 }).formatToParts(d).reduce((o,p)=>(o[p.type]=p.value,o),{}),L=lang();
 const time=`${parts.hour}:${parts.minute}:${parts.second} GMT${q.off}`;
 if(['ja','zh','zh-TW'].includes(L))return`${parts.year}年${parts.month}月${parts.day}日 ${time}`;
 if(L==='ko')return`${parts.year}년 ${parts.month}월 ${parts.day}일 ${time}`;
 if(L==='ru')return`${parts.day}.${parts.month}.${parts.year} ${time}`;
 if(L==='en'){
  const month=new Intl.DateTimeFormat('en-US',{timeZone:q.z,month:'long'}).format(d);
  return`${month} ${Number(parts.day)}, ${parts.year} ${time}`;
 }
 return`${parts.year}-${parts.month}-${parts.day} ${time}`;
}
const siteLogout=()=>((typeof TRANSLATIONS!=='undefined'&&(TRANSLATIONS[lang()]||TRANSLATIONS.ja).btn_logout)||'');
window.refreshAccountData = realtime => load(realtime);
window.updateAccountDetailLanguage = data => {
 const t=T(), active=document.body.classList.contains('account-page-active');
 document.querySelectorAll('[data-ai]').forEach(e=>{
  e.textContent=(e.dataset.ai==='logout'?siteLogout():t[e.dataset.ai])||e.textContent;
 });
 if(active)document.title=t.page;
 if(data){
  accountDataVersion++;
  render(data);
  $('accountError').style.display='none';
 }else if(cache){
  render(cache);
 }
};
function render(d){cache=d;const t=T(),e=d.email||'-',id=d.userId||'-',b=!!d.isBanned,h=Array.isArray(d.history)?d.history:[];const permanent=b&&(d.isPermanent||(!isNaN(new Date(d.bannedUntil))&&new Date(d.bannedUntil).getUTCFullYear()>=2099));const status=b?(permanent?t.permanent:(d.bannedUntil?t.until(date(d.bannedUntil)):t.restricted)):t.normal;document.body.classList.toggle('account-is-banned',b);const banTitle=$('accountBanTitle'),banPeriod=$('accountBanPeriod'),banLogoutText=$('accountBanLogoutText');if(banTitle)banTitle.textContent=t.banHero;if(banPeriod)banPeriod.textContent=`${t.periodLabel}: ${permanent?t.permanent:(d.bannedUntil?date(d.bannedUntil):t.restricted)}`;if(banLogoutText)banLogoutText.textContent=siteLogout();$('accountEmail').textContent=e;$('accountUserId').textContent=`ID: ${id}`;$('accountAvatar').textContent=(e[0]||'U').toUpperCase();$('accountPoints').textContent=Number(d.points||0).toLocaleString();$('accountTier').textContent=(d.tier||'standard').toUpperCase();$('accountStatus').textContent=status;$('accountStatus').className=`account-badge ${b?'danger':'ok'}`;$('infoEmail').textContent=e;$('infoId').textContent=id;$('infoTier').textContent=d.tier||'standard';$('infoStatus').textContent=status;$('historyCount').textContent=t.count(h.length);$('accountHistory').innerHTML=h.length?h.map(x=>`<div class="account-history-item"><div class="account-history-icon"><i data-lucide="${esc(x.icon||'history')}"></i></div><div><div class="account-history-title">${esc(x.title||t.content)}</div><div class="account-muted">${esc(x.code||'')}</div></div><div class="account-history-date">${date(x.date)}</div></div>`).join(''):`<div class="account-muted">${t.empty}</div>`;window.lucide?.createIcons?.()}
function load(realtime=false){
 const language=lang();
 if(realtime && document.documentElement.hasAttribute('data-home-language-loading'))return;
 if(request?.language===language)return request.promise;
 const pending={language};
 request=pending;
 pending.promise=loadDetails(pending,realtime).finally(()=>{if(request===pending)request=null;});
 return pending.promise;
}
async function loadDetails(pending,realtime){
 const version=accountDataVersion;
 const isCurrent=()=>request===pending&&version===accountDataVersion&&lang()===pending.language;
 try{
  const r=await fetch('api/proxy',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'get_account_details',lang:pending.language})});
  const d=await r.json();
  if(!isCurrent())return false;
  if(!r.ok||!d.success)throw Error(d.message||'Request failed');
  render(d);
  if(window.appState?.user)window.appState.user.points=d.points||0;
  const pv=$('ptValue');if(pv)pv.textContent=Number(d.points||0).toLocaleString();
  $('accountError').style.display='none';
  return true;
 }catch(e){
  if(!realtime&&isCurrent()){$('accountError').textContent=`${T().error}: ${e.message}`;$('accountError').style.display='block';}
  return false;
 }
}
// Keep the account balance/history in sync with a completed point purchase.
function syncPurchaseAccount(event){
 const d=event.detail;if(!d)return;
 accountDataVersion++;
 if(cache&&String(cache.userId)===String(d.userId)){
  render({...cache,points:d.points,history:Array.isArray(d.history)?d.history:cache.history});
 }else if(document.body.classList.contains('account-page-active'))load(true);
}
window.addEventListener('points-purchase-complete',syncPurchaseAccount);
window.addEventListener('points-balance-refreshed',syncPurchaseAccount);
// Capture selection before existing card/button handlers, including dynamically refreshed lists.
document.addEventListener('click',event=>{
 if(!document.body.classList.contains('account-page-active'))return;
 const item=event.target instanceof Element&&event.target.closest(
  '#sidebarLibraryList .sidebar-game-item, #sidebarAvailableList .sidebar-game-item, #mobileStoreGrid .mobile-store-card'
 );
 if(item)show(false);
},true);
function show(on){document.body.classList.toggle('account-page-active',on);document.querySelector('.sidebar-main-nav a[href="index.html"]')?.classList.toggle('active',!on);history.pushState({},'',on?'#account':location.pathname);document.title=on?T().page:'kiryu11 X';if(on)load()}

document.addEventListener('DOMContentLoaded',()=>{window.ContentRefresh?.bind($('accountRefresh'),()=>load());const host=$('brandHeaderActions'),theme=$('themeToggle'),icon=$('btnOpenAccount'),wrap=icon?.parentElement;if(host&&theme)host.appendChild(theme);if(host&&wrap)host.appendChild(wrap);document.body.classList.add('controls-in-sidebar');updateAccountDetailLanguage();icon?.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();show(!document.body.classList.contains('account-page-active'))},true);$('accountPassword')?.addEventListener('click',()=>$('btnMenuPassword')?.click());$('accountLogout')?.addEventListener('click',()=>$('btnLogout')?.click());$('accountBanLogout')?.addEventListener('click',()=>$('btnLogout')?.click());window.addEventListener('popstate',()=>{const on=location.hash==='#account';document.body.classList.toggle('account-page-active',on);if(on)load()});if(location.hash==='#account'){document.body.classList.add('account-page-active');load()}setInterval(()=>{if(!document.hidden&&document.body.classList.contains('account-page-active'))load(true)},5000);window.lucide?.createIcons?.()})})();

