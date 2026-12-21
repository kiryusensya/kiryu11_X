/* Move the existing button, retaining the page's theme handler and saved state. */
(() => {
 'use strict';
 function initialize(){
  const theme=document.getElementById('themeToggle');
  const desktop=document.querySelector('.desktop-preferences');
  const mobile=document.querySelector('.mobile-preferences');
  if(!theme||!desktop||!mobile)return;
  const viewport=window.matchMedia('(max-width: 768px)');
  const place=()=>{
   const target=viewport.matches?mobile:desktop;
   if(theme.parentElement!==target)target.append(theme);
  };
  place();viewport.addEventListener('change',place);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});
 else initialize();
})();
