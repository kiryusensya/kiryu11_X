(() => {
  'use strict';
  const T=window.SiteTime;if(!T)return;
  function initialize(){
  const capsule=document.getElementById('homeTimeCapsule')||document.querySelector('.capsule-menu');if(!capsule||capsule.querySelectorAll('a.rgl-tab').length<2)return false;
  if(capsule.dataset.clockMounted)return true;capsule.dataset.clockMounted='true';
  let clock=document.getElementById('homeClock'),trigger=document.getElementById('homeClockTrigger'),links=document.getElementById('homeCapsuleLinks');
  // Wrap the existing nodes so their destinations, active states and listeners stay intact.
  if(!links){
    const entries=Array.from(capsule.children).filter(n=>n.matches('a.rgl-tab'));if(!entries.length)return;
    links=document.createElement('div');links.id='homeCapsuleLinks';links.className='home-capsule-links';links.append(...entries);capsule.append(links);
  }
  if(!trigger){trigger=document.createElement('button');trigger.id='homeClockTrigger';trigger.type='button';trigger.className='home-clock-trigger';trigger.hidden=true;capsule.prepend(trigger);}
  if(!clock){clock=document.createElement('time');clock.id='homeClock';clock.className='home-clock';clock.setAttribute('aria-live','off');trigger.append(clock);}
  if(!capsule.id)capsule.id='homeTimeCapsule';capsule.classList.add('home-time-capsule');trigger.setAttribute('aria-controls',links.id);
  const origin=document.createComment('home capsule position');capsule.before(origin);
  const mobile=matchMedia('(max-width:768px), (hover:none)');
  const copy={ja:['現在時刻','ナビゲーションを表示'],en:['Current time','Show navigation'],zh:['当前时间','显示导航'],'zh-TW':['目前時間','顯示導覽'],ko:['현재 시각','탐색 메뉴 표시'],ru:['Текущее время','Показать навигацию']};
  let revealed=false,suppressFocus=false;
  function reveal(on){
    revealed=on&&!mobile.matches;capsule.classList.toggle('is-revealed',revealed);
    trigger.setAttribute('aria-expanded',String(revealed));trigger.tabIndex=revealed?-1:0;
    links.inert=!revealed&&!mobile.matches;links.setAttribute('aria-hidden',String(!revealed&&!mobile.matches));
  }
  function tick(){
    if(document.hidden)return;const ms=T.now(),lang=T.language(document.documentElement.lang),labels=copy[lang]||copy.en;
    clock.textContent=T.clock(ms);clock.dateTime=new Date(ms).toISOString();clock.title=T.date(ms,lang);clock.setAttribute('aria-label',`${labels[0]}: ${clock.title}`);trigger.setAttribute('aria-label',`${labels[1]}: ${Array.from(links.querySelectorAll('a')).map(a=>a.textContent.trim()).join(' / ')}`);
  }
  function place(){
    const upgraded=document.documentElement.classList.contains('upgrade8-page'),header=document.querySelector('.rgl-header');
    if(upgraded&&header){if(capsule.parentElement!==header)header.prepend(capsule);header.classList.add('home-capsule-header');}
    else{header?.classList.remove('home-capsule-header');if(capsule.previousSibling!==origin)origin.after(capsule);}
  }
  function focusMenu(){reveal(true);links.querySelector('a')?.focus();}
  trigger.hidden=false;capsule.classList.add('is-clock-ready');reveal(false);place();T.startTicker(tick);T.startSync();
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
  mobile.addEventListener('change',()=>reveal(false));window.addEventListener('kiryu-ui-upgraded',place);
  new MutationObserver(()=>{place();tick();}).observe(document.documentElement,{attributes:true,attributeFilter:['class','lang']});
  return true;
  }
  if(!initialize()){
    const observer=new MutationObserver(()=>{if(initialize())observer.disconnect();});
    observer.observe(document.documentElement,{childList:true,subtree:true});
    document.addEventListener('DOMContentLoaded',()=>{initialize();observer.disconnect();},{once:true});
  }
})();
