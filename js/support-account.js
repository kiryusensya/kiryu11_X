(() => {
 'use strict';
 const $=id=>document.getElementById(id),make=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!=null)n.textContent=value;return n;};
 const EN={accountTitle:'Support account',profile:'Account details',tickets:'Ticket history',searches:'Error search history',redemptions:'Purchase / redemption history',refresh:'Refresh',login:'Sign in',guest:'Sign in to use your support account',guestDesc:'Send tickets and review your searches, conversations, and redemptions.',details:'View account details',contact:'Support ticket',contactDesc:'Send a ticket and view replies',subtitle:'Find an error or contact support through a ticket.',newTicket:'New support ticket',identifier:'Personal identifier',userId:'User ID',points:'Points balance',tier:'Account type',access:'Access status',active:'Active',suspended:'Suspended',logout:'Sign out',loading:'Loading…',empty:'No records yet.',more:'Load more',total:'Total',subject:'Subject',category:'Category',errorCode:'Error code (optional)',message:'Message',privacy:'Describe the issue and what you tried. Do not include passwords or full payment details. Up to 5,000 characters.',send:'Send ticket',close:'Close',sent:'Your ticket was saved. You can read replies in Ticket history.',unavailable:'Unable to load support data. Please try again.',unauthorized:'Your session has expired. Please sign in again.',invalid:'Check the required fields and their length.',rate:'Too many submissions. Please wait before trying again.',notFound:'This ticket could not be found.',ticketClosed:'Reopen the ticket before replying.',retry:'Retry',reply:'Send reply',replyLabel:'Add a message',replySent:'Your reply was saved.',staff:'Support team',customer:'Account holder',status:'Status',open:'Received',in_progress:'In progress',waiting_user:'Awaiting your reply',resolved:'Resolved',closed:'Closed',closeTicket:'Close ticket',reopen:'Reopen ticket',save:'Save status',statusSaved:'Ticket status updated.',created:'Created',updated:'Last updated',code:'Activation code',content:'Content',release:'Release time',expiry:'Expiry time',available:'Available',locked:'Not released',expired:'Expired',none:'—',found:'Found',notFoundCode:'No matching error',searchAgain:'Search again',searched:'Searched at',searchLanguage:'Search language',result:'Result at the time of search',view:'View details',supportAdmin:'Manage support tickets',adminOnly:'Administrator access is required.',all:'All statuses',historyNote:'Searches are recorded while signed in, starting when this feature is enabled. Redemption history shows existing purchase/content-redemption records.',back:'Back to support',adminBack:'Back to administrator',errorSecret:'Do not include your password.',ticketId:'Ticket ID',detailsTitle:'Record details'};
 const LOCALES={
 ja:{accountTitle:'サポートアカウント',profile:'アカウント詳細',tickets:'チケット履歴',searches:'エラーコード検索履歴',redemptions:'購入・引き換え履歴',refresh:'更新',login:'ログイン',guest:'ログインしてサポートを利用',guestDesc:'チケットの送信、返信の確認、検索履歴や引き換え履歴の確認ができます。',details:'アカウント詳細を見る',contact:'サポートチケット',contactDesc:'チケットを送信・返信を確認',subtitle:'エラーの確認や、チケットでのお問い合わせができます。',newTicket:'チケットを作成',identifier:'個人識別子',userId:'ユーザーID',points:'保有ポイント',tier:'アカウント種別',access:'アクセス状態',active:'正常',suspended:'停止中',logout:'ログアウト',loading:'読み込み中…',empty:'履歴はありません。',more:'さらに表示',total:'合計',subject:'件名',category:'カテゴリ',errorCode:'エラーコード（任意）',message:'お問い合わせ内容',privacy:'発生状況と試した操作をご記入ください。パスワードや決済情報の全文は入力しないでください。5,000文字まで。',send:'チケットを送信',close:'閉じる',sent:'チケットを受け付けました。チケット履歴から返信を確認できます。',unavailable:'サポート情報を取得できませんでした。もう一度お試しください。',unauthorized:'セッションが切れました。再度ログインしてください。',invalid:'必須項目と文字数を確認してください。',rate:'送信回数が多すぎます。時間をおいて再度お試しください。',notFound:'チケットが見つかりません。',ticketClosed:'再開してから返信してください。',retry:'再試行',reply:'返信を送信',replyLabel:'メッセージを追加',replySent:'返信を保存しました。',staff:'サポート担当',customer:'アカウント所有者',status:'対応状況',open:'受付済み',in_progress:'対応中',waiting_user:'返信待ち',resolved:'解決済み',closed:'終了',closeTicket:'チケットを終了',reopen:'チケットを再開',save:'状況を更新',statusSaved:'対応状況を更新しました。',created:'作成日時',updated:'最終更新',code:'アクティベーションコード',content:'コンテンツ',release:'解禁日時',expiry:'有効期限',available:'利用可能',locked:'解禁前',expired:'期限切れ',none:'—',found:'見つかりました',notFoundCode:'該当するエラーなし',searchAgain:'再検索',searched:'検索日時',searchLanguage:'検索時の言語',result:'検索時の結果',view:'詳細を見る',supportAdmin:'サポートチケット管理',adminOnly:'管理者権限が必要です。',all:'すべての状況',historyNote:'検索履歴は本機能の導入後、ログイン中の検索から記録されます。引き換え履歴には既存の購入・コンテンツ引き換え記録を表示します。',back:'サポートへ戻る',adminBack:'管理画面へ戻る',errorSecret:'パスワードは入力しないでください。',ticketId:'チケットID',detailsTitle:'履歴の詳細'},
 zh:{accountTitle:'支持账户',profile:'账户详情',tickets:'工单记录',searches:'错误代码搜索记录',redemptions:'购买与兑换记录',refresh:'刷新',login:'登录',guest:'登录以使用账户支持',guestDesc:'提交工单、查看回复、搜索记录和兑换记录。',details:'查看账户详情',contact:'支持工单',contactDesc:'提交工单并查看回复',subtitle:'查询错误代码或通过工单联系我们。',newTicket:'创建工单',identifier:'个人标识符',userId:'用户ID',points:'积分余额',tier:'账户类型',access:'访问状态',active:'正常',suspended:'已停用',logout:'退出登录',loading:'加载中…',empty:'暂无记录。',more:'加载更多',total:'总计',subject:'主题',category:'类别',errorCode:'错误代码（选填）',message:'问题描述',privacy:'请说明问题及已尝试的操作。不要提供密码或完整支付信息。最多5,000字。',send:'提交工单',close:'关闭',sent:'工单已保存。请在工单记录中查看回复。',unavailable:'无法加载支持数据，请重试。',unauthorized:'会话已过期，请重新登录。',invalid:'请检查必填字段和长度。',rate:'提交次数过多，请稍后重试。',notFound:'未找到工单。',ticketClosed:'请先重新开启工单再回复。',retry:'重试',reply:'发送回复',replyLabel:'添加消息',replySent:'回复已保存。',staff:'支持团队',customer:'账户持有人',status:'状态',open:'已受理',in_progress:'处理中',waiting_user:'等待回复',resolved:'已解决',closed:'已结束',closeTicket:'结束工单',reopen:'重新开启',save:'更新状态',statusSaved:'状态已更新。',created:'创建时间',updated:'最后更新',code:'激活码',content:'内容',release:'开放时间',expiry:'到期时间',available:'可用',locked:'未开放',expired:'已过期',none:'—',found:'已找到',notFoundCode:'无匹配错误',searchAgain:'重新搜索',searched:'搜索时间',searchLanguage:'搜索语言',result:'搜索时的结果',view:'查看详情',supportAdmin:'管理支持工单',adminOnly:'需要管理员权限。',all:'所有状态',historyNote:'启用本功能后记录登录期间的搜索。兑换记录显示现有的购买及内容兑换记录。',back:'返回支持',adminBack:'返回管理页面',ticketId:'工单ID',detailsTitle:'记录详情'},
 'zh-TW':{accountTitle:'支援帳戶',profile:'帳戶詳細資料',tickets:'支援單記錄',searches:'錯誤代碼搜尋記錄',redemptions:'購買與兌換記錄',refresh:'重新整理',login:'登入',guest:'登入以使用帳戶支援',guestDesc:'提交支援單、查看回覆、搜尋記錄和兌換記錄。',details:'查看帳戶詳細資料',contact:'支援單',contactDesc:'提交支援單並查看回覆',subtitle:'查詢錯誤代碼或透過支援單聯絡我們。',newTicket:'建立支援單',identifier:'個人識別碼',userId:'使用者ID',points:'積分餘額',tier:'帳戶類型',access:'存取狀態',active:'正常',suspended:'已停用',logout:'登出',loading:'載入中…',empty:'尚無記錄。',more:'載入更多',total:'總計',subject:'主旨',category:'類別',errorCode:'錯誤代碼（選填）',message:'問題描述',privacy:'請說明問題及已嘗試的操作。請勿提供密碼或完整付款資訊。最多5,000字。',send:'提交支援單',close:'關閉',sent:'支援單已儲存，請至支援單記錄查看回覆。',unavailable:'無法載入支援資料，請重試。',unauthorized:'工作階段已逾期，請重新登入。',invalid:'請檢查必填欄位與長度。',rate:'提交次數過多，請稍後重試。',notFound:'找不到支援單。',ticketClosed:'請先重新開啟支援單再回覆。',retry:'重試',reply:'傳送回覆',replyLabel:'新增訊息',replySent:'回覆已儲存。',staff:'支援團隊',customer:'帳戶持有人',status:'狀態',open:'已受理',in_progress:'處理中',waiting_user:'等待回覆',resolved:'已解決',closed:'已結束',closeTicket:'結束支援單',reopen:'重新開啟',save:'更新狀態',statusSaved:'狀態已更新。',created:'建立時間',updated:'最後更新',code:'啟用代碼',content:'內容',release:'開放時間',expiry:'到期時間',available:'可用',locked:'未開放',expired:'已逾期',none:'—',found:'已找到',notFoundCode:'無符合的錯誤',searchAgain:'重新搜尋',searched:'搜尋時間',searchLanguage:'搜尋語言',result:'搜尋時的結果',view:'查看詳情',supportAdmin:'管理支援單',adminOnly:'需要管理員權限。',all:'所有狀態',historyNote:'啟用本功能後記錄登入期間的搜尋。兌換記錄顯示既有的購買及內容兌換記錄。',back:'返回支援',adminBack:'返回管理頁面',ticketId:'支援單ID',detailsTitle:'記錄詳情'},
 ko:{accountTitle:'지원 계정',profile:'계정 상세',tickets:'티켓 내역',searches:'오류 코드 검색 내역',redemptions:'구매 및 교환 내역',refresh:'새로 고침',login:'로그인',guest:'계정 지원을 이용하려면 로그인하세요',guestDesc:'티켓을 보내고 답변, 검색 및 교환 내역을 확인하세요.',details:'계정 상세 보기',contact:'지원 티켓',contactDesc:'티켓 보내기 및 답변 확인',subtitle:'오류를 검색하거나 티켓으로 문의하세요.',newTicket:'티켓 만들기',identifier:'개인 식별자',userId:'사용자 ID',points:'보유 포인트',tier:'계정 유형',access:'접근 상태',active:'정상',suspended:'정지됨',logout:'로그아웃',loading:'불러오는 중…',empty:'내역이 없습니다.',more:'더 보기',total:'전체',subject:'제목',category:'분류',errorCode:'오류 코드 (선택)',message:'문의 내용',privacy:'문제와 시도한 작업을 설명하세요. 비밀번호나 전체 결제 정보를 입력하지 마세요. 최대 5,000자.',send:'티켓 보내기',close:'닫기',sent:'티켓이 저장되었습니다. 티켓 내역에서 답변을 확인하세요.',unavailable:'지원 데이터를 불러올 수 없습니다. 다시 시도하세요.',unauthorized:'세션이 만료되었습니다. 다시 로그인하세요.',invalid:'필수 항목과 글자 수를 확인하세요.',rate:'전송 횟수가 너무 많습니다. 잠시 후 다시 시도하세요.',notFound:'티켓을 찾을 수 없습니다.',ticketClosed:'티켓을 다시 연 후 답변하세요.',retry:'다시 시도',reply:'답변 보내기',replyLabel:'메시지 추가',replySent:'답변이 저장되었습니다.',staff:'지원팀',customer:'계정 소유자',status:'처리 상태',open:'접수됨',in_progress:'처리 중',waiting_user:'답변 대기',resolved:'해결됨',closed:'종료됨',closeTicket:'티켓 종료',reopen:'티켓 다시 열기',save:'상태 업데이트',statusSaved:'상태가 업데이트되었습니다.',created:'생성 시간',updated:'최근 업데이트',code:'활성화 코드',content:'콘텐츠',release:'공개 시간',expiry:'만료 시간',available:'이용 가능',locked:'공개 전',expired:'만료됨',none:'—',found:'검색됨',notFoundCode:'일치하는 오류 없음',searchAgain:'다시 검색',searched:'검색 시간',searchLanguage:'검색 언어',result:'검색 당시 결과',view:'상세 보기',supportAdmin:'지원 티켓 관리',adminOnly:'관리자 권한이 필요합니다.',all:'모든 상태',historyNote:'이 기능이 활성화된 후 로그인 중 검색이 기록됩니다. 교환 내역은 기존 구매 및 콘텐츠 교환 기록을 표시합니다.',back:'지원으로 돌아가기',adminBack:'관리 화면으로 돌아가기',ticketId:'티켓 ID',detailsTitle:'내역 상세'},
 ru:{accountTitle:'Аккаунт поддержки',profile:'Данные аккаунта',tickets:'История обращений',searches:'История поиска ошибок',redemptions:'Покупки и активации',refresh:'Обновить',login:'Войти',guest:'Войдите для обращения в поддержку',guestDesc:'Создавайте обращения, читайте ответы и просматривайте историю поиска и активаций.',details:'Данные аккаунта',contact:'Обращение в поддержку',contactDesc:'Создать обращение и читать ответы',subtitle:'Найдите ошибку или создайте обращение в поддержку.',newTicket:'Новое обращение',identifier:'Идентификатор',userId:'ID пользователя',points:'Баланс баллов',tier:'Тип аккаунта',access:'Статус доступа',active:'Активен',suspended:'Приостановлен',logout:'Выйти',loading:'Загрузка…',empty:'Записей пока нет.',more:'Показать ещё',total:'Всего',subject:'Тема',category:'Категория',errorCode:'Код ошибки (необязательно)',message:'Сообщение',privacy:'Опишите проблему и ваши действия. Не указывайте пароль или полные платёжные данные. До 5 000 символов.',send:'Отправить обращение',close:'Закрыть',sent:'Обращение сохранено. Ответы доступны в истории обращений.',unavailable:'Не удалось загрузить данные. Повторите попытку.',unauthorized:'Сеанс завершён. Войдите снова.',invalid:'Проверьте обязательные поля и длину текста.',rate:'Слишком много сообщений. Повторите позже.',notFound:'Обращение не найдено.',ticketClosed:'Возобновите обращение перед ответом.',retry:'Повторить',reply:'Отправить ответ',replyLabel:'Добавить сообщение',replySent:'Ответ сохранён.',staff:'Служба поддержки',customer:'Владелец аккаунта',status:'Статус',open:'Получено',in_progress:'В работе',waiting_user:'Ожидается ваш ответ',resolved:'Решено',closed:'Закрыто',closeTicket:'Закрыть обращение',reopen:'Возобновить',save:'Обновить статус',statusSaved:'Статус обновлён.',created:'Создано',updated:'Обновлено',code:'Код активации',content:'Контент',release:'Дата открытия',expiry:'Срок действия',available:'Доступно',locked:'Не открыто',expired:'Истекло',none:'—',found:'Найдено',notFoundCode:'Ошибка не найдена',searchAgain:'Искать снова',searched:'Дата поиска',searchLanguage:'Язык поиска',result:'Результат на момент поиска',view:'Подробнее',supportAdmin:'Управление обращениями',adminOnly:'Требуются права администратора.',all:'Все статусы',historyNote:'Поиск сохраняется после включения этой функции при входе в аккаунт. История активаций показывает существующие покупки и активации контента.',back:'Назад в поддержку',adminBack:'В панель администратора',ticketId:'ID обращения',detailsTitle:'Подробности записи'}
 };
 const lang=()=>document.documentElement.lang||'ja',T=()=>({...EN,...LOCALES[lang()]}),states=['open','in_progress','waiting_user','resolved','closed'],categories=['account','code','points','technical','other'];
 const categoryNames={ja:['アカウント','コード認証','ポイント','技術的な問題','その他'],en:['Account','Code activation','Points','Technical issue','Other'],zh:['账户','代码激活','积分','技术问题','其他'],'zh-TW':['帳戶','代碼啟用','積分','技術問題','其他'],ko:['계정','코드 인증','포인트','기술 문제','기타'],ru:['Аккаунт','Активация кода','Баллы','Техническая проблема','Другое']};
 let account=null,accountVersion=0,view='account',listVersion=0,detailVersion=0,rows=[],nextPage=0,hasMore=false,total=0,filter='',currentTicket=null,messagePage=0,writeBusy=false,createIdentity=null,replyIdentity=null;
 const staff=document.body.dataset.supportAdmin==='true',errorPage=document.body.dataset.supportContext==='error',homeTitle=document.title;
 const ACCOUNT_HASH=errorPage?'#accout':'#account-page',views=['account','tickets','searches','redemptions'];
 const accountPage=()=>!staff&&[ACCOUNT_HASH,'#account-page','#account','#accout'].includes(location.hash);
 const profileRoots=()=>[$('supportAccountSummary'),$('supportAccountIdentity')].filter(Boolean);
 const routeKey=()=>location.href+'|'+(history.state?.supportView||'account');
 let lastRouteKey='';
 function renderPage(focus=false){
  if(staff)return;
  const on=accountPage();$('supportHomeView').hidden=on;$('account-page').hidden=!on;
  document.body.classList.toggle('support-account-page-active',on);
  if(on)document.title=T().accountTitle+' | kiryu11 X';else if(!errorPage)document.title=homeTitle;
  const control=$('supportAccountToggle');if(control){control.setAttribute('aria-label',T().profile);control.title=T().profile;control.setAttribute('aria-expanded',String(on));control.setAttribute('aria-controls','account-page');if(on)control.setAttribute('aria-current','page');else control.removeAttribute('aria-current');}
  if(focus){document.querySelector('.rgl-main').scrollTop=0;$(on?'supportAccountTitle':'supportHomeTitle').focus({preventScroll:true});}
 }
 function syncRoute(force=false){
  if(staff)return;
  if(accountPage()&&location.hash!==ACCOUNT_HASH)history.replaceState(history.state,'',location.pathname+location.search+ACCOUNT_HASH);
  const key=routeKey();if(!force&&key===lastRouteKey)return;lastRouteKey=key;
  renderPage(true);
  if(!account)renderSummary();
  if(accountPage()&&account)switchView(views.includes(history.state?.supportView)?history.state.supportView:'account');
  else if(!accountPage())listVersion++;
 }
 function backToSupport(){
  if(writeBusy)return;
  const returnHash=history.state?.supportReturnHash||'';
  history.pushState({},'',location.pathname+location.search+returnHash);syncRoute();window.dispatchEvent(new Event('hashchange')); 
 }
 function openAccountPage(event){
  event.preventDefault();
  if(writeBusy)return;
  if(accountPage()){backToSupport();$('supportAccountToggle').focus({preventScroll:true});return;}
  if(account){switchView('account');return;}
  if(!accountPage())history.pushState({supportView:'account',supportReturnHash:location.hash},'',location.pathname+location.search+ACCOUNT_HASH);
  syncRoute(true);window.dispatchEvent(new Event('hashchange'));
 }
 const nodeButton=(label,fn,secondary=false)=>{const n=make('button','support-button'+(secondary?' secondary':''),label);n.type='button';n.addEventListener('click',fn);return n;};
 const link=(label,url)=>{const n=make('a','support-button secondary',label);n.href=url;return n;};
 const messageFor=error=>T()[({unauthorized:'unauthorized',forbidden:'adminOnly',invalid_input:'invalid',support_rate_limit:'rate',not_found:'notFound',ticket_closed:'ticketClosed'})[error?.code]||'unavailable'];
 const notice=(value,error=false)=>{const n=$('supportNotice');n.textContent=value;n.classList.toggle('error',error);n.hidden=!value;};
 const date=value=>{
  if(!value)return T().none;const d=new Date(value);if(!Number.isFinite(d.getTime()))return T().none;
  const locale=({zh:'zh-CN','zh-TW':'zh-TW'})[lang()]||lang();
  const options={year:'numeric',month:lang()==='en'?'long':'2-digit',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'};
  const offset=new Intl.DateTimeFormat('en',{timeZoneName:'longOffset'}).formatToParts(d).find(p=>p.type==='timeZoneName')?.value||'GMT';
  if(lang()==='en'){
   const p=new Intl.DateTimeFormat('en-US',options).formatToParts(d).reduce((a,b)=>(a[b.type]=b.value,a),{});
   return `${p.month} ${p.day}, ${p.year} ${p.hour}:${p.minute}:${p.second} ${offset==='GMT'?'GMT+00:00':offset}`;
  }
  return new Intl.DateTimeFormat(locale,options).format(d)+' '+(offset==='GMT'?'GMT+00:00':offset);
 };
 const badge=state=>make('span','support-badge '+state,T()[state]||state);
 const info=(pairs)=>{const dl=make('dl','support-info');for(const [label,value] of pairs){const div=make('div');div.append(make('dt','',label),make('dd','',value??T().none));dl.append(div);}return dl;};
 function expire(){account=null;accountVersion++;listVersion++;detailVersion++;currentTicket=null;rows=[];createIdentity=null;replyIdentity=null;$('supportWorkspace').hidden=true;$('supportPanel').replaceChildren();document.querySelectorAll('.support-dialog').forEach(d=>{d.close();d.querySelector('form')?.remove();});$('supportTicketBody')?.replaceChildren();$('supportRecordBody')?.replaceChildren();renderSummary();notice(T().unauthorized,true);}
 async function api(type,params={}){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
  try{
   const response=await fetch('/api/proxy',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({type,...params,lang:lang(),...(staff?{staff:true}:{})})});
   const data=await response.json();
   if(!response.ok||!data.success){if(response.status===401){const expired=Boolean(account);expire();if(!expired)notice('');}throw Object.assign(new Error('Support request failed'),{code:data.error||'support_unavailable'});}
   return data;
  }finally{clearTimeout(timeout);}
 }
 function renderSummary(){
  const t=T();for(const root of profileRoots()){
  root.replaceChildren();
  const avatar=make('span','support-avatar',account?String(account.identifier||'U').slice(0,1).toUpperCase():'?'),copy=make('div','support-profile-copy');
  copy.append(make('h2','',account?account.identifier:t.guest),make('p','',account?`${account.tier} · ${Number(account.points).toLocaleString()} pt · ${account.isBanned?t.suspended:t.active}`:t.guestDesc));
  const actions=make('div','support-actions');
  if(account){if(root.id==='supportAccountSummary')actions.append(nodeButton(t.details,()=>switchView(staff?'tickets':'account')));if(account.isAdmin&&!staff)actions.append(link(t.supportAdmin,'support-admin.html'));}
  else actions.append(link(t.login,'Access.html?redirect='+encodeURIComponent(staff?'/support-admin.html':location.pathname+location.search+(accountPage()?ACCOUNT_HASH:''))));
  root.append(avatar,copy,actions);
  }
 }
 function translate(){
  const t=T();document.querySelectorAll('[data-support-i18n]').forEach(n=>n.textContent=t[n.dataset.supportI18n]||'');
  const contact=$('contactTriggerBtn');if(contact){contact.querySelector('[data-translate="card_contact_title"]').textContent=t.contact;contact.querySelector('[data-translate="desc_contact_short"]').textContent=t.contactDesc;}
  const sub=document.querySelector('[data-translate="page_sub"]');if(sub&&!errorPage)sub.textContent=t.subtitle;
  renderSummary();renderPage();if(!$('supportWorkspace').hidden&&(staff||accountPage()))switchView(view);
 }
 function loading(root){root.replaceChildren(make('p','support-empty',T().loading));}
 function errorPanel(root,error,retry){root.replaceChildren(make('p','support-notice error',messageFor(error)),nodeButton(T().retry,retry,true));}
 function renderAccount(){
  const t=T(),panel=$('supportPanel');panel.replaceChildren(info([[t.identifier,account.identifier],[t.userId,account.id],[t.tier,account.tier],[t.points,Number(account.points).toLocaleString()+' pt'],[t.access,account.isBanned?t.suspended:t.active]]));
  panel.append(make('p','support-thread-meta',t.historyNote),nodeButton(t.logout,logout,true));
 }
 async function logout(){
  if(writeBusy)return;writeBusy=true;const button=this instanceof HTMLElement?this:null;if(button)button.disabled=true;
  try{await api('user_logout');expire();notice('');}catch(e){notice(messageFor(e),true);}finally{writeBusy=false;if(button)button.disabled=false;}
 }
 async function switchView(name){
  if(!account)return;view=staff?'tickets':views.includes(name)?name:'account';
  if(!staff){
   const entering=!accountPage();
   if(entering)history.pushState({supportView:view,supportReturnHash:location.hash},'',location.pathname+location.search+ACCOUNT_HASH);
   else if(history.state?.supportView!==view)history.replaceState({...history.state,supportView:view},'',location.href);
   lastRouteKey=routeKey();renderPage(entering);if(entering)window.dispatchEvent(new Event('hashchange'));
  }
  $('supportWorkspace').hidden=false;
  document.querySelectorAll('[data-view]').forEach(n=>{const selected=n.dataset.view===view;n.setAttribute('aria-selected',String(selected));n.tabIndex=selected?0:-1;});
  $('supportPanel').setAttribute('aria-labelledby','supportTab-'+view);
  if(view==='account'){listVersion++;renderAccount();return;}
  rows=[];nextPage=0;await loadList(false);
 }
 async function loadList(append){
  if(!account)return;const version=++listVersion,requestedView=view,panel=$('supportPanel');if(!append)loading(panel);
  try{
   const data=await api('support_'+view,{page:append?nextPage:0,...(view==='tickets'&&filter?{status:filter}:{})});
   if(version!==listVersion||requestedView!==view||!account)return;
   rows=append?rows.concat(data[view]||[]):data[view]||[];nextPage=data.page+1;hasMore=Boolean(data.hasMore);total=data.total??rows.length;renderList();return true;
  }catch(error){if(version!==listVersion||!account)return;errorPanel(panel,error,()=>loadList(false));}
 }
 function renderList(){
  const t=T(),panel=$('supportPanel');panel.replaceChildren();
  if(view==='tickets'){
   const controls=make('div','support-filter');if(!staff)controls.append(nodeButton(t.newTicket,openComposer));
   const label=make('label','',t.status),select=make('select');select.id='supportStatusFilter';label.htmlFor=select.id;
   for(const key of ['',...states]){const option=make('option','',key?t[key]:t.all);option.value=key;option.selected=filter===key;select.append(option);}
   select.addEventListener('change',()=>{filter=select.value;loadList(false);});controls.append(label,select);panel.append(controls);
  }
  if(view==='redemptions'||view==='searches')panel.append(make('p','support-thread-meta',t.historyNote));
  const list=make('div','support-list');
  for(const row of rows){
   const card=make('button','support-row');card.type='button';const head=make('div','support-row-title');
   if(view==='tickets'){head.append(make('h3','',row.subject),badge(row.status));card.append(head);if(staff)card.append(make('p','support-ticket-owner',`${t.identifier}: ${row.identifier||t.none}`));card.append(make('p','',`${t.ticketId}: ${row.id}`),make('p','',`${t.updated}: ${date(row.updated_at)}`));card.addEventListener('click',()=>openTicket(row.id));}
   else if(view==='searches'){head.append(make('h3','',row.code),make('span','support-badge',row.found?t.found:t.notFoundCode));card.append(head,make('p','',date(row.created_at)));card.addEventListener('click',()=>openRecord(row,'searches'));}
   else{head.append(make('h3','',row.title||t.content),badge(row.state));card.append(head,make('p','',row.code),make('p','',date(row.date)));card.addEventListener('click',()=>openRecord(row,'redemptions'));}
   list.append(card);
  }
  if(!rows.length)list.append(make('p','support-empty',t.empty));panel.append(list);
  const footer=make('div','support-list-footer');footer.append(make('span','',`${t.total}: ${Number(total).toLocaleString()}`));
  if(hasMore){const more=nodeButton(t.more,async()=>{more.disabled=true;await loadList(true);},true);footer.append(more);}panel.append(footer);
 }
 function dialog(id,title){
  const d=make('dialog','support-dialog');d.id=id;d.setAttribute('aria-labelledby',id+'Title');
  const header=make('div','support-dialog-head'),h=make('h2','',title);h.id=id+'Title';const close=nodeButton('×',()=>d.close(),true);close.className='support-close';close.dataset.supportClose='';close.setAttribute('aria-label',T().close);header.append(h,close);d.append(header);d.addEventListener('cancel',event=>{if(writeBusy)event.preventDefault();});document.body.append(d);return d;
 }
 function field(form,id,label,tag='input',options={}){
  const group=make('div','support-field'),l=make('label','',label),input=make(tag);l.htmlFor=id;input.id=id;
  for(const [key,value] of Object.entries(options))input[key]=value;group.append(l,input);form.append(group);return input;
 }
 function busy(dialogNode,value){writeBusy=value;dialogNode.querySelectorAll('button,input,textarea,select').forEach(n=>n.disabled=value);dialogNode.setAttribute('aria-busy',String(value));}
 function identity(previous,payload){const signature=JSON.stringify(payload);return previous?.signature===signature?previous:{signature,id:crypto.randomUUID()};}
 function openComposer(){
  if(!account){location.href='Access.html?redirect='+encodeURIComponent('/support.html?view=new');return;}
  const t=T(),d=$('supportComposeDialog');d.querySelector('form')?.remove();d.querySelector('h2').textContent=t.newTicket;
  const form=make('form','support-form');form.id='supportTicketForm';const subject=field(form,'supportSubject',t.subject,'input',{required:true,maxLength:120});
  const category=field(form,'supportCategory',t.category,'select');categories.forEach((key,index)=>{const o=make('option','',(categoryNames[lang()]||categoryNames.en)[index]);o.value=key;category.append(o);});
  const code=field(form,'supportErrorCode',t.errorCode,'input',{maxLength:100,pattern:'[A-Za-z0-9_.:\\-]+'});
  const message=field(form,'supportMessage',t.message,'textarea',{required:true,maxLength:5000});const hint=make('small','',t.privacy);hint.id='supportPrivacy';message.setAttribute('aria-describedby',hint.id);message.parentElement.append(hint);
  const error=make('p','support-inline-error');error.id='supportComposeError';error.setAttribute('role','alert');const send=make('button','support-button',t.send);send.type='submit';form.append(error,send);d.append(form);
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(writeBusy||!form.reportValidity())return;
   const payload={subject:subject.value.trim(),category:category.value,errorCode:code.value.trim(),message:message.value.trim()};
   if(!payload.subject||!payload.message){error.textContent=T().invalid;return;}
   createIdentity=identity(createIdentity,payload);busy(d,true);error.textContent='';
   try{const data=await api('support_create_ticket',{...payload,requestId:createIdentity.id});createIdentity=null;d.close();notice(T().sent);await switchView('tickets');await openTicket(data.ticket.id);}
   catch(e){error.textContent=messageFor(e);}finally{busy(d,false);}
  });
  d.showModal();subject.focus();
 }
 function openRecord(row,kind){
  const t=T(),d=$('supportRecordDialog');d.querySelector('h2').textContent=t.detailsTitle;const body=$('supportRecordBody');body.replaceChildren();
  if(kind==='searches'){
   body.append(info([[t.code,row.code],[t.searched,date(row.created_at)],[t.searchLanguage,row.language],[t.result,row.found?t.found:t.notFoundCode]]),make('p','support-thread-meta',row.result_message||t.none));
   body.append(link(t.searchAgain,'/error/#error-code_'+encodeURIComponent(row.code)));
  }else{
   body.append(info([[t.content,row.title||t.content],[t.code,row.code],[t.created,date(row.date)],[t.status,t[row.state]],[t.release,date(row.release)],[t.expiry,date(row.expiry)]]));
   if(row.description)body.append(make('p','support-thread-meta',row.description));if(row.message)body.append(make('p','support-thread-meta',row.message));
  }
  d.showModal();
 }
 async function openTicket(id,append=false){
  if(!account)return;const version=++detailVersion,d=$('supportTicketDialog');if(!d.open)d.showModal();if(!append)loading($('supportTicketBody'));
  try{
   const data=await api('support_ticket',{ticketId:id,page:append?messagePage:0});if(version!==detailVersion||!account)return;
   currentTicket=data.ticket;messagePage=data.page+1;renderTicket(data,append);
  }catch(error){if(version!==detailVersion||!account)return;errorPanel($('supportTicketBody'),error,()=>openTicket(id));}
 }
 function renderTicket(data,append){
  const t=T(),d=$('supportTicketDialog'),body=$('supportTicketBody'),ticket=data.ticket;
  if(!append){
   d.querySelector('h2').textContent=ticket.subject;body.replaceChildren(badge(ticket.status),make('p','support-thread-meta',`${t.ticketId}: ${ticket.id}\n${t.created}: ${date(ticket.created_at)}\n${t.updated}: ${date(ticket.updated_at)}`));
   if(staff)body.append(make('p','support-thread-meta',`${t.userId}: ${ticket.user_id}`),make('p','support-thread-meta support-ticket-owner',`${t.identifier}: ${ticket.identifier||t.none}`));
   if(ticket.error_code)body.append(make('p','support-thread-meta',`${t.errorCode}: ${ticket.error_code}`));body.append(make('div','support-thread'));body.querySelector('.support-thread').id='supportMessages';
  }
  const thread=$('supportMessages');for(const row of data.messages){const m=make('article','support-message '+row.author_role),head=make('header');head.append(make('strong','',row.author_role==='staff'?t.staff:t.customer),make('time','',date(row.created_at)));m.append(head,make('p','',row.body));thread.append(m);}
  $('supportThreadControls')?.remove();const controls=make('div','support-form');controls.id='supportThreadControls';body.append(controls);
  if(data.hasMore){const more=nodeButton(t.more,async()=>{more.disabled=true;await openTicket(ticket.id,true);},true);controls.append(more);}
  const error=make('p','support-inline-error');error.id='supportReplyError';error.setAttribute('role','alert');controls.append(error);
  const statusButton=nodeButton(ticket.status==='closed'?t.reopen:t.closeTicket,()=>setStatus(ticket.status==='closed'?'open':'closed'),true);statusButton.id='supportToggleTicket';controls.append(statusButton);
  if(staff){
   const statusForm=make('div','support-filter'),select=make('select');select.setAttribute('aria-label',t.status);select.id='supportStaffStatus';states.forEach(key=>{const o=make('option','',t[key]);o.value=key;o.selected=key===ticket.status;select.append(o);});statusForm.append(select,nodeButton(t.save,()=>setStatus(select.value),true));controls.append(statusForm);
  }
  if(ticket.status!=='closed'||staff){
   const form=make('form','support-form');form.id='supportReplyForm';const input=field(form,'supportReply',t.replyLabel,'textarea',{required:true,maxLength:5000}),send=make('button','support-button',t.reply);send.type='submit';form.append(send);controls.append(form);
   form.addEventListener('submit',async event=>{
    event.preventDefault();if(writeBusy||!form.reportValidity())return;const message=input.value.trim();if(!message){error.textContent=T().invalid;return;}
    replyIdentity=identity(replyIdentity,{ticketId:ticket.id,message});busy(d,true);error.textContent='';
    try{await api('support_reply',{ticketId:ticket.id,message,requestId:replyIdentity.id});replyIdentity=null;notice(T().replySent);await openTicket(ticket.id);if(view==='tickets')await loadList(false);}
    catch(e){error.textContent=messageFor(e);}finally{busy(d,false);}
   });
  }
 }
 async function setStatus(status){
  if(writeBusy||!currentTicket)return;const d=$('supportTicketDialog'),error=$('supportReplyError'),id=currentTicket.id;busy(d,true);
  try{await api('support_set_status',{ticketId:id,status});notice(T().statusSaved);await openTicket(id);if(view==='tickets')await loadList(false);}
  catch(e){error.textContent=messageFor(e);}finally{busy(d,false);}
 }
 async function refreshWorkspace(){
  if(writeBusy||!account)return false;
  if(view!=='account')return loadList(false);
  const version=++accountVersion;
  try{
   const data=await api('support_account');
   if(version!==accountVersion||!account||!accountPage()||view!=='account')return false;
   account=data.account;renderSummary();renderAccount();notice('');return true;
  }catch(error){
   if(version===accountVersion)notice(messageFor(error),true);
   return false;
  }
 }
 async function initialize(){
  const version=++accountVersion;
  profileRoots().forEach(loading);
  try{
   const data=await api('support_account');if(version!==accountVersion)return;account=data.account;
   if(staff&&!account.isAdmin){expire();notice(T().adminOnly,true);return;}
   renderSummary();if(staff)await switchView('tickets');else{syncRoute(true);if(new URLSearchParams(location.search).get('view')==='new')openComposer();}
  }catch(error){if(version!==accountVersion)return;if(error.code==='forbidden'){notice(T().adminOnly,true);$('supportAccountSummary').replaceChildren(link(T().back,'support.html'));}else if(error.code!=='unauthorized'){profileRoots().forEach(root=>root.replaceChildren(make('p','',messageFor(error)),nodeButton(T().retry,initialize,true)));if(!staff)notice(messageFor(error),true);}else renderSummary();}
 }
 document.addEventListener('DOMContentLoaded',()=>{
  dialog('supportComposeDialog',T().newTicket);
  const ticketDialog=dialog('supportTicketDialog',T().tickets);ticketDialog.append(Object.assign(make('div'),{id:'supportTicketBody'}));
  ticketDialog.addEventListener('close',()=>{detailVersion++;currentTicket=null;});
  const record=dialog('supportRecordDialog',T().detailsTitle);record.append(Object.assign(make('div'),{id:'supportRecordBody'}));
  document.querySelectorAll('[data-view]').forEach(n=>n.addEventListener('click',()=>switchView(n.dataset.view)));
  document.querySelector('.support-tabs')?.addEventListener('keydown',event=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;const tabs=[...document.querySelectorAll('[data-view]')].filter(n=>!n.hidden),index=tabs.indexOf(document.activeElement);if(index<0)return;event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[next].focus();switchView(tabs[next].dataset.view);
  });
  const refresh=$('supportRefresh');
  if(window.ContentRefresh)window.ContentRefresh.bind(refresh,refreshWorkspace);
  else refresh?.addEventListener('click',()=>view==='account'?initialize().then(()=>account&&renderAccount()):loadList(false));
  $('contactTriggerBtn')?.addEventListener('click',openComposer);
  $('supportAccountToggle')?.addEventListener('click',openAccountPage);
  if(!staff){window.addEventListener('popstate',()=>syncRoute());window.addEventListener('hashchange',()=>syncRoute());}
  document.addEventListener('supportlanguagechange',()=>{if(!writeBusy)translate();});
  translate();initialize();
 });
})();
