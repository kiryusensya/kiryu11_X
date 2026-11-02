(() => {
  'use strict';
  // Let the clock initialize even while the optional icon CDN is slow or unavailable.
  window.lucide ||= {createIcons(){}};
  const icons=()=>{try{window.lucide?.createIcons();}catch{}};
  document.addEventListener('load',event=>{if(event.target?.tagName==='SCRIPT'&&event.target.src.includes('lucide'))icons();},true);
  document.addEventListener('DOMContentLoaded',icons,{once:true});
})();
