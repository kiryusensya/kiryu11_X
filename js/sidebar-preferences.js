/* Move the existing button, retaining the page's theme handler and saved state. */
(() => {
 'use strict';
 function initialize(){
  const theme=document.getElementById('themeToggle');
  const desktop=document.querySelector('.desktop-preferences');
  const mobile=document.querySelector('.mobile-preferences');
  if(!theme||!desktop||!mobile)return;
  const anchor=document.createComment('sidebar preferences');
  desktop.before(anchor);
  const viewport=window.matchMedia('(max-width: 768px)');
  const place=()=>{
   const cardLayout=document.documentElement.classList.contains('upgrade8-page');
   if(cardLayout){if(desktop.parentElement!==document.body)document.body.append(desktop);}
   else if(desktop.parentElement!==anchor.parentElement)anchor.after(desktop);
   const target=viewport.matches&&!cardLayout?mobile:desktop;
   if(theme.parentElement!==target)target.prepend(theme);
  };
  place();viewport.addEventListener('change',place);
  new MutationObserver(place).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});
 else initialize();
})();
