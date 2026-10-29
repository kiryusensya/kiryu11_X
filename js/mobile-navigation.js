/* A shared, dependency-free mobile navigation layer; existing auth owns requests. */
(() => {
 'use strict';
 const icons={home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',ticket:'<path d="M4 4h16v5a3 3 0 0 0 0 6v5H4v-5a3 3 0 0 0 0-6z"/><path d="M14 4v3m0 3v4m0 3v3"/>',support:'<path d="M4 13v-1a8 8 0 0 1 16 0v1m-2 6a4 4 0 0 1-4 3h-2"/><rect x="2" y="11" width="4" height="7" rx="2"/><rect x="18" y="11" width="4" height="7" rx="2"/>',shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z"/><path d="m8 12 3 3 5-6"/>',chevron:'<path d="m6 14 6-6 6 6"/>',globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>'};
 const svg=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
 const text={
  ja:{home:'ホーム',redeem:'引き換え',support:'サポート',nav:'メインナビゲーション',title:'コードを引き換える',hint:'タップしてカードを開く',close:'閉じる',language:'表示言語'},
  en:{home:'Home',redeem:'Redeem',support:'Support',nav:'Main navigation',title:'Redeem your code',hint:'Tap to open your card',close:'Close',language:'Language'},
  zh:{home:'首页',redeem:'兑换',support:'支持',nav:'主导航',title:'兑换激活码',hint:'轻触展开卡片',close:'关闭',language:'语言'},
  'zh-TW':{home:'首頁',redeem:'兌換',support:'支援',nav:'主要導覽',title:'兌換啟用代碼',hint:'輕觸展開卡片',close:'關閉',language:'語言'},
  ko:{home:'홈',redeem:'교환',support:'지원',nav:'주 탐색',title:'코드 교환',hint:'탭하여 카드 열기',close:'닫기',language:'언어'},
  ru:{home:'Главная',redeem:'Активация',support:'Поддержка',nav:'Главная навигация',title:'Активировать код',hint:'Нажмите, чтобы открыть',close:'Закрыть',language:'Язык'}
 };
 function ready(){
  if(document.querySelector('.glass-dock'))return;
  const $=id=>document.getElementById(id),mobile=matchMedia('(max-width:768px)');
  const auth=$('authModal'),panel=$('modalContainer'),home=!!auth;
  const dock=document.createElement('nav');dock.className='glass-dock';
  dock.innerHTML=`<a class="glass-dock-item" data-dock="home" href="index.html">${svg('home')}<span data-glass-text="home"></span></a><a class="glass-dock-item" data-dock="redeem" href="index.html?redeem=1#redeem">${svg('ticket')}<span data-glass-text="redeem"></span></a><a class="glass-dock-item" data-dock="support" href="support.html">${svg('support')}<span data-glass-text="support"></span></a>`;
  document.body.append(dock);document.body.classList.add('has-glass-dock');
  const redeem=dock.querySelector('[data-dock="redeem"]');
  const cards=[];
  if(home&&panel){
   for(const host of [document.querySelector('.mobile-store-header'),document.querySelector('.rgl-hero-content')].filter(Boolean)){
    const card=document.createElement('button');card.type='button';card.className='security-pass';card.setAttribute('aria-controls','authModal');card.setAttribute('aria-expanded','false');
    card.innerHTML=`<span class="security-pass-symbol">${svg('shield')}</span><span class="security-pass-copy"><small>KIRYU11 X / ACCESS CARD</small><strong data-glass-text="title"></strong><span data-glass-text="hint"></span></span>${svg('chevron').replace('<svg ','<svg class="security-pass-chevron" ')}`;
    card.addEventListener('click',open);host.append(card);cards.push(card);
   }
   const heading=document.createElement('div');heading.className='security-sheet-heading';heading.innerHTML=svg('shield')+'<span>KIRYU11 X / ACCESS CARD</span>';panel.prepend(heading);
   const close=$('modalCloseBtn');
   if(close){close.setAttribute('role','button');close.tabIndex=0;close.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();close.click();}});}
   panel.setAttribute('aria-labelledby','glassAuthTitle');const title=panel.querySelector('.phase-input-title,.modal-title');if(title)title.id='glassAuthTitle';
   if($('activationCode'))$('activationCode').setAttribute('aria-label',$('activationCode').placeholder||'Activation code');
   redeem.setAttribute('aria-controls','authModal');redeem.setAttribute('aria-haspopup','dialog');redeem.setAttribute('aria-expanded','false');
   redeem.addEventListener('click',e=>{e.preventDefault();open();});
  }
  let opener=null,opening=false,previousFocus=null,previousOverflow='',modalActive=false,inertNodes=[];
  async function open(){
   if(opening||auth?.classList.contains('active'))return;
   opener=document.activeElement===document.body?redeem:document.activeElement;opening=true;
   try{
    if(document.querySelector('.upgrade8-support-modal.is-open'))window.closeUpgrade8SupportModal?.();
    // The existing trigger enforces pending purchases, bans and session checks.
    if(window.KiryuSessionReady)await window.KiryuSessionReady;
    if(typeof window.openAuthModal==='function')await window.openAuthModal();
    else $('btnMenuRedeem')?.click();
   }finally{opening=false;}
  }
  const helpHashes=['#support','#error','#support-link','#suuport-link'];
  const isHelpPage=()=>/^(support|error)(?:-link)?(?:\.html)?$/i.test(location.pathname.replace(/\/+$/,'').split('/').pop());
  function sync(){
   const active=!!auth?.classList.contains('active');
   const help=helpHashes.includes(location.hash)||isHelpPage();
   dock.querySelectorAll('[data-dock]').forEach(item=>{
    const current=active?'redeem':help?'support':home&&location.hash!=='#account'?'home':'';
    if(item.dataset.dock===current)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');
   });
   cards.forEach(card=>card.setAttribute('aria-expanded',String(active)));if(home)redeem.setAttribute('aria-expanded',String(active));
   const modal=active&&mobile.matches;
   if(modal!==modalActive){
    modalActive=modal;document.body.classList.toggle('glass-dialog-open',modal);
    if(modal){
     previousFocus=opener||document.activeElement;previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
     inertNodes=[...document.body.children].filter(node=>node!==auth&&!node.contains(auth)&&!node.classList.contains('modal-overlay')&&!['SCRIPT','STYLE','LINK','CANVAS'].includes(node.tagName)&&!node.inert);inertNodes.forEach(node=>node.inert=true);
    }else{
     inertNodes.forEach(node=>node.inert=false);inertNodes=[];document.body.style.overflow=previousOverflow;
     previousFocus?.focus?.({preventScroll:true});opener=null;
    }
   }
  }
  function onHash(){sync();if(home&&location.hash==='#redeem'&&!auth.classList.contains('active'))open();}
  // Keep language selection reachable after removing the full-screen menu.
  const languageHost=document.querySelector('.brand-header-actions')||document.querySelector('.rgl-header')||document.querySelector('.rgl-brand-area');
  if(languageHost&&document.querySelector('.lang-option')&&!document.querySelector('.upgrade8-language')){
   const label=document.createElement('label');label.className='glass-language';label.innerHTML=svg('globe')+'<select><option value="ja">日本語</option><option value="en">English</option><option value="zh">简体中文</option><option value="zh-TW">繁體中文</option><option value="ko">한국어</option><option value="ru">Русский</option></select>';languageHost.append(label);
   label.querySelector('select').addEventListener('change',e=>document.querySelector(`.lang-option[data-value="${e.target.value}"]`)?.click());
  }
  function translate(){
   const lang=document.documentElement.lang||'ja',copy=text[lang]||text.en;
   document.querySelectorAll('[data-glass-text]').forEach(el=>el.textContent=copy[el.dataset.glassText]);dock.setAttribute('aria-label',copy.nav);
   const select=document.querySelector('.glass-language select');if(select){select.value=lang;select.setAttribute('aria-label',copy.language);}
   $('modalCloseBtn')?.setAttribute('aria-label',copy.close);
   $('langTrigger')?.setAttribute('aria-label',copy.language);
   if($('activationCode'))$('activationCode').setAttribute('aria-label',$('activationCode').placeholder);
  }
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  if(auth)new MutationObserver(sync).observe(auth,{attributes:true,attributeFilter:['class']});
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
  document.querySelectorAll('.upgrade8-support-modal').forEach(modal=>new MutationObserver(sync).observe(modal,{attributes:true,attributeFilter:['class','hidden']}));
  mobile.addEventListener('change',sync);window.addEventListener('hashchange',onHash);window.addEventListener('pageshow',sync);
  document.addEventListener('keydown',e=>{
   if(!modalActive)return;
   if(e.key==='Escape'){$('modalCloseBtn')?.click();return;}
   if(e.key!=='Tab')return;
   const focusable=[...panel.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select,[tabindex="0"]')].filter(el=>el.getClientRects().length);
   const first=focusable[0],last=focusable.at(-1);if(!first)return;
   if(e.shiftKey&&(document.activeElement===first||!panel.contains(document.activeElement))){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&(document.activeElement===last||!panel.contains(document.activeElement))){e.preventDefault();first.focus();}
  });
  function keyboard(){const v=window.visualViewport;const inset=v&&modalActive?Math.max(0,innerHeight-v.height-v.offsetTop):0;auth?.style.setProperty('--keyboard-inset',inset+'px');}
  window.visualViewport?.addEventListener('resize',keyboard);window.visualViewport?.addEventListener('scroll',keyboard);
  // A query survives the sign-in redirect, which cannot read URL fragments.
  const entry=new URL(location.href);
  if(home&&entry.searchParams.get('redeem')==='1'){
   entry.searchParams.delete('redeem');entry.hash='redeem';history.replaceState(null,'',entry.href);
  }
  translate();onHash();
 }
 // Deferred head scripts run while readyState is interactive. Wait for the
 // existing DOMContentLoaded handlers to prepare auth, language and layout.
 if(document.readyState==='complete')ready();else document.addEventListener('DOMContentLoaded',ready,{once:true});
})();
