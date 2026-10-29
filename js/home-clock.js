(() => {
  'use strict';
  const clock=document.getElementById('homeClock'),T=window.SiteTime;if(!clock||!T)return;
  const names={ja:'現在時刻',en:'Current time',zh:'当前时间','zh-TW':'目前時間',ko:'현재 시각',ru:'Текущее время'};
  function tick(){if(document.hidden)return;const ms=typeof getServerNow==='function'?getServerNow():Date.now(),lang=T.language(document.documentElement.lang);clock.textContent=T.clock(ms);clock.dateTime=new Date(ms).toISOString();clock.title=T.date(ms,lang);clock.setAttribute('aria-label',`${names[lang]||names.en}: ${clock.title}`);}
  function place(){const upgraded=document.documentElement.classList.contains('upgrade8-page'),host=document.querySelector(upgraded?'.rgl-header':'.sidebar-main-nav.capsule-menu');if(!host)return;clock.classList.toggle('home-clock-upgraded',upgraded);if(upgraded)host.append(clock);else host.after(clock);}
  place();tick();setInterval(tick,1000);document.addEventListener('visibilitychange',tick);window.addEventListener('kiryu-ui-upgraded',place);
  new MutationObserver(()=>{place();tick();}).observe(document.documentElement,{attributes:true,attributeFilter:['class','lang']});
})();
