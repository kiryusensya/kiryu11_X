(() => {
  'use strict';
  const clock=document.getElementById('homeClock'),capsule=document.getElementById('homeTimeCapsule'),trigger=document.getElementById('homeClockTrigger'),links=document.getElementById('homeCapsuleLinks'),T=window.SiteTime;
  if(!clock||!capsule||!trigger||!links||!T)return;
  const origin=document.createComment('home capsule position');capsule.before(origin);
  const mobile=matchMedia('(max-width:768px), (hover:none)');
  const copy={ja:['現在時刻','ホーム／サポートを表示'],en:['Current time','Show Home / Support'],zh:['当前时间','显示首页／支持'],'zh-TW':['目前時間','顯示首頁／支援'],ko:['현재 시각','홈／지원 표시'],ru:['Текущее время','Показать главную / поддержку']};
  let revealed=false,suppressFocus=false;
  function reveal(on){
    revealed=on&&!mobile.matches;capsule.classList.toggle('is-revealed',revealed);
    trigger.setAttribute('aria-expanded',String(revealed));trigger.tabIndex=revealed?-1:0;
    links.inert=!revealed&&!mobile.matches;links.setAttribute('aria-hidden',String(!revealed&&!mobile.matches));
  }
  function tick(){
    if(document.hidden)return;const ms=typeof getServerNow==='function'?getServerNow():Date.now(),lang=T.language(document.documentElement.lang),labels=copy[lang]||copy.en;
    clock.textContent=T.clock(ms);clock.dateTime=new Date(ms).toISOString();clock.title=T.date(ms,lang);clock.setAttribute('aria-label',`${labels[0]}: ${clock.title}`);trigger.setAttribute('aria-label',labels[1]);
  }
  function place(){
    const upgraded=document.documentElement.classList.contains('upgrade8-page'),header=document.querySelector('.rgl-header');
    if(upgraded&&header){if(capsule.parentElement!==header)header.prepend(capsule);header.classList.add('home-capsule-header');}
    else{header?.classList.remove('home-capsule-header');if(capsule.previousSibling!==origin)origin.after(capsule);}
  }
  function focusMenu(){reveal(true);links.querySelector('a')?.focus();}
  trigger.hidden=false;capsule.classList.add('is-clock-ready');reveal(false);place();tick();
  trigger.addEventListener('focus',()=>{if(!suppressFocus&&!mobile.matches)reveal(true);});
  trigger.addEventListener('click',focusMenu);
  capsule.addEventListener('focusout',()=>setTimeout(()=>{if(!capsule.contains(document.activeElement))reveal(false);},0));
  capsule.addEventListener('keydown',event=>{if(event.key==='Escape'&&!mobile.matches){event.preventDefault();reveal(false);suppressFocus=true;trigger.focus();suppressFocus=false;}});
  document.addEventListener('pointermove',event=>{
    if(mobile.matches||!['mouse','pen'].includes(event.pointerType))return;
    const r=capsule.getBoundingClientRect(),near=r.width>0&&r.height>0&&event.clientX>=r.left-24&&event.clientX<=r.right+24&&event.clientY>=r.top-24&&event.clientY<=r.bottom+24;
    if(near)reveal(true);else if(!capsule.contains(document.activeElement))reveal(false);
  },{passive:true});
  document.addEventListener('pointerdown',event=>{if(!capsule.contains(event.target))reveal(false);},{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{if(!capsule.contains(document.activeElement))reveal(false);});
  mobile.addEventListener('change',()=>reveal(false));setInterval(tick,1000);document.addEventListener('visibilitychange',tick);window.addEventListener('kiryu-ui-upgraded',place);
  new MutationObserver(()=>{place();tick();}).observe(document.documentElement,{attributes:true,attributeFilter:['class','lang']});
})();
