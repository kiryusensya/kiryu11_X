(() => {
  'use strict';
  const M=window.ScheduleModel,I=window.ScheduleI18n,$=id=>document.getElementById(id),form=$('scheduleEditor');if(!form||!M||!I)return;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const lang=()=>I.normalize(document.documentElement.lang),t=(key,...args)=>I.text(lang(),key,...args);
  let rows=[],editing=null,busy=false,version=0,messageKey='',messageArgs=[],messageFailed=false;
  $('adminScheduleMonth').value=M.dayKey(Date.now()).slice(0,7);
  function message(key='',failed=false,...args){messageKey=key;messageArgs=args;messageFailed=failed;$('scheduleAdminMessage').textContent=key?t(key,...args):'';$('scheduleAdminMessage').style.color=failed?'var(--danger)':'var(--success)';}
  async function request(body){
    try{const res=await fetch('api/proxy',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,lang:lang()})}),data=await res.json();
      if(!res.ok||!data.success){const key=data.isBanned?'banned':({unauthorized:'unauthorized',forbidden:'forbidden',invalid_input:'invalid',conflict:'conflict'}[data.error]||'error');throw Object.assign(Error(key),{key});}return data;
    }catch(e){throw Object.assign(e,{key:e.key||'error'});}
  }
  function localize(){
    I.apply(document,lang());
    $('scheduleEditorTitle').textContent=t(editing?'editTitle':'createTitle');
    $('scheduleAdminZone').textContent=t('zoneNote',M.localZone(),M.offset(Date.now()));
    if(location.hash==='#schedule-management'){$('pageTitle').textContent=t('adminTitle');$('pageSubtitle').textContent=t('adminIntro');}
    message(messageKey,messageFailed,...messageArgs);render();
  }
  function reset(){
    form.reset();editing=null;$('scheduleEditorTitle').textContent=t('createTitle');$('scheduleDelete').hidden=true;
    const start=Math.ceil(Date.now()/60000)*60000;$('scheduleStarts').value=M.inputDate(start);$('scheduleEnds').value=M.inputDate(start+3600000);
  }
  function render(){
    $('scheduleAdminList').innerHTML=rows.length?rows.map(x=>`<article class="schedule-admin-row"><h3>${esc(x.title)}</h3><small>${esc(t(x.kind==='todo'?'todo':'event'))} · ${esc(I.categoryText(lang(),x.category) || t('categoryNone'))} · ${esc(t(x.published?'published':'draft'))} · ${esc(t(x.status))}</small><p>${esc(M.date(x.starts_at,lang()))}<br>– ${esc(M.date(x.ends_at,lang()))}</p><button class="button button-secondary small" type="button" data-schedule-edit="${esc(x.id)}">${esc(t('edit'))}</button></article>`).join(''):`<p class="schedule-editor-note">${esc(t('emptyMonth'))}</p>`;
    $('scheduleAdminCount').textContent=t('count',rows.length);
  }
  async function load(){
    const current=++version,month=$('adminScheduleMonth').value;
    if(!/^\d{4}-\d\d$/.test(month)||month<'1970-01'||month>'9998-12'){message('invalid',true);return;}
    $('scheduleAdminCount').textContent=t('loading');
    try{const result=[];let offset=0;for(;;){const data=await request({type:'admin_schedule_list',...M.monthBounds(month),offset});if(current!==version)return;result.push(...data.items);if(!data.hasMore)break;if(data.nextOffset<=offset||data.nextOffset>100000)throw{key:'tooMany'};offset=data.nextOffset;}rows=result;render();}
    catch(e){if(current===version){rows=[];$('scheduleAdminCount').textContent=t('failed');$('scheduleAdminList').textContent=t('error');message(e.key||'error',true);}}
  }
  function lock(on){busy=on;$('scheduleEditorFields').disabled=on;$('scheduleNew').disabled=on;$('scheduleAdminList').querySelectorAll('button').forEach(b=>b.disabled=on);}
  function fieldInstant(id,key){const raw=$(id).value,value=raw.length===16?raw+':00':raw;return editing&&M.inputDate(editing[key])===value?editing[key]:M.inputISO(value);}
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(busy||!form.reportValidity())return;message('');let starts,ends;
    try{starts=fieldInstant('scheduleStarts','starts_at');ends=fieldInstant('scheduleEnds','ends_at');}catch{message('invalidTime',true);return;}
    if(Date.parse(ends)<=Date.parse(starts)){message('endAfter',true);return;}
    const previous=editing,item={title:$('scheduleName').value,description:$('scheduleDescription').value,location:$('scheduleLocation').value,kind:$('scheduleKind').value,category:$('scheduleCategory').value || null,status:$('scheduleStatus').value,published:$('schedulePublished').value==='true',starts_at:starts,ends_at:ends};lock(true);
    try{const data=await request({type:'admin_schedule_save',...(previous?{id:previous.id,updatedAt:previous.updated_at}:{}),item});editing=data.item;$('scheduleEditorTitle').textContent=t('editTitle');$('scheduleDelete').hidden=false;$('adminScheduleMonth').value=M.dayKey(Date.parse(starts)).slice(0,7);message(item.published?'savedPublic':'savedDraft');await load();}
    catch(e){message(e.key||'error',true);}finally{lock(false);}
  });
  $('scheduleAdminList').addEventListener('click',e=>{
    const b=e.target.closest('[data-schedule-edit]');if(!b||busy)return;const item=rows.find(x=>x.id===b.dataset.scheduleEdit);if(!item)return;editing=item;
    $('scheduleName').value=item.title;$('scheduleDescription').value=item.description;$('scheduleLocation').value=item.location;$('scheduleKind').value=item.kind;$('scheduleCategory').value=item.category ?? '';$('scheduleStatus').value=item.status;$('schedulePublished').value=String(item.published);$('scheduleStarts').value=M.inputDate(item.starts_at);$('scheduleEnds').value=M.inputDate(item.ends_at);$('scheduleEditorTitle').textContent=t('editTitle');$('scheduleDelete').hidden=false;message('');$('scheduleName').focus();
  });
  $('scheduleDelete').addEventListener('click',async()=>{
    if(busy||!editing)return;const confirmed=await customConfirm(t('deleteQuestion',editing.title),t('delete'));if(!confirmed||busy||!editing)return;lock(true);
    try{await request({type:'admin_schedule_delete',id:editing.id,updatedAt:editing.updated_at});reset();message('deleted');await load();}catch(e){message(e.key||'error',true);}finally{lock(false);}
  });
  $('scheduleNew').addEventListener('click',()=>{if(!busy){reset();message('');$('scheduleName').focus();}});
  $('scheduleAdminReload').addEventListener('click',()=>{message('');load();});$('adminScheduleMonth').addEventListener('change',()=>{message('');load();});
  window.addEventListener('hashchange',()=>{if(location.hash==='#schedule-management'){localize();load();}});
  document.querySelector('[data-tab="schedule"]')?.addEventListener('click',()=>{localize();if(location.hash==='#schedule-management')load();});
  new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  window.addEventListener('DOMContentLoaded',localize);
  reset();localize();if(location.hash==='#schedule-management')load();
})();
