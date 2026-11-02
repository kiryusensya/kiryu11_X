(() => {
  'use strict';
  const R=window.ScheduleModel,I=window.ScheduleI18n;
  if(!R||!I)return;
  const $=id=>document.getElementById(id),view=$('scheduleApp');if(!view)return;
  const read=key=>{try{return localStorage.getItem(key);}catch{return null;}},save=(key,value)=>{try{localStorage.setItem(key,value);}catch{}};
  const params=new URLSearchParams(location.search);
  let lang=I.normalize(params.get('lang')||read('user_lang')||navigator.language),zoneSetting=params.get('tz')||read('schedule_timezone')||'auto';
  if(zoneSetting!=='auto'&&!R.validZone(zoneSetting))zoneSetting='auto';
  let zone=zoneSetting==='auto'?R.localZone():zoneSetting;
  const t=(key,...args)=>I.text(lang,key,...args),labels=new Proxy({},{get:(_,key)=>t(key)});
  const M={...R,dayKey:v=>R.dayKey(v,zone),dayStart:k=>R.dayStart(k,zone),dayBounds:k=>R.dayBounds(k,zone),monthBounds:m=>R.monthBounds(m,zone),clock:v=>R.clock(v,zone),overlapsDay:(x,k)=>R.overlapsDay(x,k,zone),layout:(xs,k)=>R.layout(xs,k,zone)};
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const full=v=>R.date(v,lang,zone);
  const initial=M.dayKey(Date.now());
  let selected=initial,month=initial.slice(0,7),items=[],liveItems=[],version=0,controller,frame;
  let loaded=false,lastLoaded=0,lastToday=R.dayKey(R.now(),zone),currentErrorKey='';
  const now=()=>R.now();
  const daySeconds=()=>{const b=M.dayBounds(selected);return(b.to-b.from)/1000;};
  const calendarDate=key=>new Intl.DateTimeFormat(lang,{year:'numeric',month:'long',day:'2-digit',timeZone:'UTC'}).format(new Date(key+'T12:00:00Z'));
  view.innerHTML=`<div class="schedule-shell"><header class="schedule-heading"><div><h1 id="scheduleTitle" data-sc="title"></h1><p data-sc="intro"></p></div><a href="index.html" class="schedule-button" data-sc="home"></a></header>
    <div class="schedule-settings"><label><span data-sc="language"></span><select id="scheduleLanguage"><option value="ja">日本語</option><option value="en">English</option><option value="zh">简体中文</option><option value="zh-TW">繁體中文</option><option value="ko">한국어</option><option value="ru">Русский</option></select></label><label><span data-sc="timezone"></span><select id="scheduleZone"></select></label><button type="button" class="schedule-button" id="scheduleTheme" data-sc="theme"></button></div>
    <div class="schedule-sync"><div class="schedule-current-time"><time id="scheduleClock" aria-live="off"></time><span id="scheduleSyncStatus"></span></div><button type="button" class="schedule-button" id="scheduleReload" data-sc="reload"></button></div>
    <div id="scheduleError" class="schedule-error" role="alert" hidden></div><div id="scheduleLoading" role="status" data-sc="loading" hidden></div>
    <section class="schedule-live" aria-labelledby="scheduleLiveTitle"><h2 id="scheduleLiveTitle" data-sc="liveTitle"></h2><div id="scheduleLive"></div></section>
    <div class="schedule-layout"><section class="schedule-month"><div class="schedule-month-head"><button type="button" class="schedule-button" id="schedulePrev">‹</button><h2 id="scheduleMonthTitle"></h2><button type="button" class="schedule-button" id="scheduleNext">›</button></div><div class="schedule-jump-day"><label><span data-sc="date"></span><input type="date" id="scheduleDate" min="1970-01-01" max="9998-12-31"></label><button type="button" class="schedule-button" id="scheduleToday" data-sc="today"></button></div><div class="schedule-week" id="scheduleWeek" aria-hidden="true"></div><div class="schedule-grid" id="scheduleGrid"></div><p class="schedule-help" data-sc="monthHelp"></p></section>
    <section class="schedule-day" aria-labelledby="scheduleDayTitle"><div class="schedule-day-head"><h2 id="scheduleDayTitle"></h2><span id="scheduleDayCount"></span></div><div class="schedule-timeline-toolbar"><label><span data-sc="scale"></span><select id="scheduleZoom"><option value="hour" data-sc="hour"></option><option value="minute" selected data-sc="minute"></option><option value="second" data-sc="second"></option></select></label><label><span data-sc="time"></span><input id="scheduleTime" type="time" step="1" value="09:00:00"></label><button type="button" class="schedule-button" id="scheduleGo" data-sc="go"></button><button type="button" class="schedule-button" id="scheduleNow" data-sc="now"></button></div><div class="schedule-timeline" id="scheduleTimeline" tabindex="0" role="region"><div class="schedule-timeline-canvas" id="scheduleCanvas"></div></div><p class="schedule-help" data-sc="timelineHelp"></p><div id="scheduleAgenda" class="schedule-agenda"></div></section></div></div>`;
  function localize(){
    document.documentElement.lang=lang;document.title=t('title')+' | kiryu11 X';I.apply(view,lang);$('scheduleLanguage').value=lang;
    $('schedulePrev').setAttribute('aria-label',t('prev'));$('scheduleNext').setAttribute('aria-label',t('next'));$('scheduleTimeline').setAttribute('aria-label',t('timelineLabel'));view.querySelector('.schedule-month').setAttribute('aria-label',t('monthCalendar'));
    const zones=[...new Set(['UTC','Asia/Tokyo','Asia/Shanghai','Asia/Taipei','Asia/Seoul','Asia/Kolkata','Europe/London','Europe/Berlin','America/New_York','America/Los_Angeles',zone])];
    $('scheduleZone').innerHTML=`<option value="auto">${esc(t('auto'))} (${esc(R.localZone())})</option>`+zones.map(z=>`<option value="${esc(z)}">${esc(z)}</option>`).join('');$('scheduleZone').value=zoneSetting;
    $('scheduleWeek').innerHTML=Array.from({length:7},(_,i)=>`<span>${new Intl.DateTimeFormat(lang,{weekday:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2026,0,4+i)))}</span>`).join('');
  }
  const theme=read('schedule_theme')||read('theme')||'dark';document.documentElement.dataset.theme=theme==='light'?'light':'dark';
  localize();
  function syncURL(){const url=new URL(location.href);url.searchParams.set('lang',lang);if(zoneSetting==='auto')url.searchParams.delete('tz');else url.searchParams.set('tz',zoneSetting);history.replaceState(null,'',url.pathname+url.search+url.hash);}
  function showError(text,key='') {currentErrorKey=key; $('scheduleError').textContent = text; $('scheduleError').hidden = !text; }
  async function request(body, signal) {
    const res = await fetch('api/proxy', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({...body,lang}), signal });
    const data = await res.json();
    if (!res.ok || !data.success) throw Error(I.error(lang,data));
    return data;
  }
  async function pages(type, range, signal) {
    const all = [];
    let offset = 0;
    for (;;) {
      const data = await request({ type, ...range, offset }, signal);
      all.push(...data.items);
      if (!data.hasMore) return all;
      if (data.nextOffset <= offset || data.nextOffset > 100000) throw Error(t('tooMany'));
      offset = data.nextOffset;
    }
  }
  async function load(resetScroll = false) {
    controller?.abort(); controller = new AbortController();
    const activeController=controller,current = ++version,timeout=setTimeout(()=>activeController.abort(),15000);
    view.setAttribute('aria-busy','true');$('scheduleReload').disabled=true;
    $('scheduleLoading').hidden = false;
    showError('');
    try {
      const [rows, live] = await Promise.all([pages('schedule_list', M.monthBounds(month), controller.signal), pages('schedule_live', {}, controller.signal)]);
      if (current !== version) return;
      const changed=!loaded||JSON.stringify(items)!==JSON.stringify(rows);
      items = rows; liveItems = live; loaded = true;lastLoaded=now();
      if(changed||resetScroll){renderMonth();renderDay(resetScroll);}renderLive();tick();
    } catch (e) {
      activeController.abort();
      if (current !== version) return;
      // Keep already displayed data during a temporary refresh failure. Month changes clear it in choose().
      if(!loaded){items=[];liveItems=[];renderMonth();renderDay(false);renderLive();}
      const errorKey=loaded?'stale':e.name==='AbortError'?'timeout':'';
      showError(errorKey?t(errorKey):e.message||t('error'),errorKey);
      tick();
    } finally {clearTimeout(timeout);if(current===version){$('scheduleLoading').hidden=true;$('scheduleReload').disabled=false;view.setAttribute('aria-busy','false');}}
  }
  function renderMonth() {
    const focusDate = document.activeElement?.dataset.date;
    const [y, m] = month.split('-').map(Number), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    $('scheduleMonthTitle').textContent = new Intl.DateTimeFormat(lang,{year:'numeric',month:'long',timeZone:'UTC'}).format(new Date(`${month}-01T12:00:00Z`));
    $('scheduleDate').value = selected;
    const today = M.dayKey(now());
    const cells = Array(new Date(Date.UTC(y, m - 1, 1)).getUTCDay()).fill('<span class="schedule-blank"></span>');
    for (let d = 1; d <= days; d++) {
      const key = `${month}-${M.pad(d)}`, count = items.filter(x => M.overlapsDay(x, key)).length;
      cells.push(`<button type="button" class="schedule-date${key === selected ? ' selected' : ''}" data-date="${key}" aria-pressed="${key === selected}" ${key === today ? 'aria-current="date"' : ''} aria-label="${esc(calendarDate(key))}, ${loaded ? esc(t('count',count)) : esc(t('notLoaded'))}"><span>${d}</span><small>${count ? esc(t('count',count)) : '　'}</small></button>`);
    }
    $('scheduleGrid').innerHTML = cells.join('');
    if (focusDate) $('scheduleGrid').querySelector(`[data-date="${focusDate}"]`)?.focus({ preventScroll: true });
    $('schedulePrev').disabled = month <= '1970-01'; $('scheduleNext').disabled = month >= '9998-12';
  }
  function eventCard(item) {
    const state = M.phase(item, now());
    return `<article class="schedule-item" id="schedule-item-${esc(item.id)}" tabindex="-1" data-item="${esc(item.id)}" data-phase="${state}"><div class="schedule-item-head"><span class="schedule-kind">${esc(item.kind === 'todo' ? '☑ '+t('todo') : '● '+t('event'))}</span><span class="schedule-status" data-status="${esc(item.id)}">${labels[state]}</span></div><h3>${esc(item.title)}</h3><p class="schedule-item-time">${esc(full(item.starts_at))}<br>– ${esc(full(item.ends_at))}</p><p class="schedule-countdown" data-countdown="${esc(item.id)}"></p>${item.location ? `<p>${esc(t('place',item.location))}</p>` : ''}${item.description ? `<p class="schedule-description">${esc(item.description)}</p>` : ''}</article>`;
  }
  function renderDay(resetScroll) {
    const rows = items.filter(x => M.overlapsDay(x, selected));
    $('scheduleDayTitle').textContent = t('dayTitle',calendarDate(selected));
    $('scheduleDayCount').textContent = loaded ? t('count',rows.length) : t('notLoaded');
    $('scheduleAgenda').innerHTML = rows.length ? rows.map(eventCard).join('') : `<p class="schedule-empty">${esc(t(loaded ? 'emptyDay' : 'loadFirst'))}</p>`;
    setScale();
    if (resetScroll) {
      const target = selected === M.dayKey(now()) ? (now() - M.dayStart(selected)) / 1000 : rows.length ? (Math.max(M.dayStart(selected), Date.parse(rows[0].starts_at)) - M.dayStart(selected)) / 1000 : (Date.parse(R.inputISO(selected+'T09:00:00',zone))-M.dayStart(selected))/1000;
      jump(target);
    }
    paintTimeline();
  }
  const scales = { hour: { px: 0.04, tick: 3600 }, minute: { px: 0.7, tick: 60 }, second: { px: 28, tick: 1 } };
  const scale = () => scales[$('scheduleZoom').value];
  function setScale() { $('scheduleCanvas').style.height = `${daySeconds() * scale().px}px`; }
  function jump(seconds) {
    const s = Math.max(0, Math.min(daySeconds()-1, seconds));
    $('scheduleTime').value = M.clock(M.dayStart(selected)+s*1000);
    $('scheduleTimeline').scrollTop = Math.max(0, s * scale().px - 70);
    paintTimeline();
  }
  function paintTimeline() {
    if (document.hidden) return;
    const box = $('scheduleTimeline'), canvas = $('scheduleCanvas'), { px, tick } = scale();
    const top = box.scrollTop, bottom = top + box.clientHeight, from = M.dayStart(selected);
    const focusDetail = document.activeElement?.dataset.detail;
    const first = Math.max(0, Math.floor(top / px / tick) * tick);
    const last = Math.min(daySeconds(), Math.ceil(bottom / px / tick) * tick);
    const output = [];
    for (let s = first; s <= last; s += tick) output.push(`<div class="schedule-tick" style="top:${s * px}px"><time title="${esc(full(from+s*1000))}">${M.clock(from+s*1000)}</time></div>`);
    const layout = M.layout(items, selected);
    for (const { item, start, end, lane, columns } of layout.rows) {
      const y = (start - from) / 1000 * px, height = Math.max(22, (end - start) / 1000 * px);
      if (y > bottom + 50 || y + height < top - 50) continue;
      // Paint only the visible part of long events, preserving the real second-level boundaries.
      const visibleTop = Math.max(y, top), visibleBottom = Math.min(y + height, bottom + 50);
      const state = M.phase(item, now());
      output.push(`<button type="button" class="schedule-block ${item.kind}" data-phase="${state}" data-detail="${esc(item.id)}" style="top:${visibleTop}px;height:${visibleBottom - visibleTop}px;left:calc(88px + (100% - 100px) * ${lane / columns});width:calc((100% - 100px) / ${columns} - 4px)" aria-label="${esc(item.title)} ${M.clock(Date.parse(item.starts_at))}〜${M.clock(Date.parse(item.ends_at))}、${labels[state]}"><strong>${esc(item.title)}</strong><small>${M.clock(Date.parse(item.starts_at))}〜${M.clock(Date.parse(item.ends_at))}</small></button>`);
    }
    const current = (now() - from) / 1000;
    if (current >= 0 && current < daySeconds()) output.push(`<div class="schedule-now-line" style="top:${current * px}px"><span>${esc(t('now'))} ${M.clock(now())}</span></div>`);
    canvas.innerHTML = output.join('');
    if (focusDetail) canvas.querySelector(`[data-detail="${focusDetail}"]`)?.focus({ preventScroll: true });
  }
  function renderLive() {
    const list = liveItems.filter(x => M.phase(x, now()) === 'live');
    $('scheduleLive').innerHTML = list.length ? list.map(x => `<button type="button" class="schedule-live-item" data-live-date="${M.dayKey(now())}"><b>${esc(x.title)}</b><span>${esc(t(x.kind==='todo'?'todo':'event'))} · ${esc(t('ends',full(x.ends_at)))}</span><span data-live-countdown="${esc(x.id)}"></span></button>`).join('') : `<p class="schedule-empty">${esc(t(loaded?'emptyLive':'loadFirst'))}</p>`;
    $('scheduleLive').dataset.ids = list.map(x => x.id).join(',');
  }
  function tick() {
    if (document.hidden) return;
    const time = now(), list = liveItems.concat(items.filter(x => !liveItems.some(y => x.id === y.id)));
    const active = list.filter(x => M.phase(x, time) === 'live');
    if ($('scheduleLive').dataset.ids !== active.map(x => x.id).join(',')) { liveItems = list; renderLive(); }
    $('scheduleClock').textContent=full(time);$('scheduleClock').dateTime=new Date(time).toISOString();
    $('scheduleSyncStatus').textContent=`${t(R.isSynced()?'synced':'deviceTime')} · ${zone}${lastLoaded?' · '+t('lastUpdated',M.clock(lastLoaded)):''}`;
    if(lastToday!==M.dayKey(time)){lastToday=M.dayKey(time);renderMonth();}
    for (const item of list) {
      const state = M.phase(item, time), start = Date.parse(item.starts_at), end = Date.parse(item.ends_at);
      const row = $(`schedule-item-${item.id}`);
      if (row) {
        row.dataset.phase = state;
        row.querySelector('[data-status]').textContent = labels[state];
        row.querySelector('[data-countdown]').textContent = state === 'live' ? t('elapsedRemaining',M.secondsClock((time-start)/1000),M.secondsClock(Math.ceil((end-time)/1000))) : state === 'upcoming' ? t('startsIn',M.secondsClock(Math.ceil((start-time)/1000))) : '';
      }
      const live = view.querySelector(`[data-live-countdown="${item.id}"]`);
      if (live) live.textContent = t('remaining',M.secondsClock(Math.ceil((end-time)/1000)));
    }
    // Update the existing blocks so per-second ticking never replaces a button under a pointer/focus.
    $('scheduleCanvas').querySelectorAll('[data-detail]').forEach(block => {
      const item = items.find(x => x.id === block.dataset.detail);
      if (item) { const state = M.phase(item, time); block.dataset.phase = state; block.setAttribute('aria-label', `${item.title} ${M.clock(Date.parse(item.starts_at))}〜${M.clock(Date.parse(item.ends_at))}、${labels[state]}`); }
    });
    const line = $('scheduleCanvas').querySelector('.schedule-now-line');
    const second = (time - M.dayStart(selected)) / 1000;
    if (line && second >= 0 && second < daySeconds()) { line.style.top = `${second * scale().px}px`; line.firstElementChild.textContent = `${t('now')} ${M.clock(time)}`; }
    else if (line || (second >= 0 && second < daySeconds())) paintTimeline();
  }
  function choose(key) {
    if (!/^\d{4}-\d\d-\d\d$/.test(key) || !Number.isFinite(M.dayStart(key)) || key < '1970-01-01' || key > '9998-12-31') return;
    selected = key;
    if (month !== key.slice(0, 7)) { month = key.slice(0, 7); items = []; loaded = false; renderMonth(); renderDay(true); load(true); }
    else { renderMonth(); renderDay(true); tick(); }
  }
  function changeMonth(delta) {
    const [y, m] = month.split('-').map(Number), next = new Date(Date.UTC(y, m - 1 + delta, 1));
    const key = next.toISOString().slice(0, 10);
    choose(key);
  }
  $('scheduleReload').addEventListener('click', () => load());
  $('schedulePrev').addEventListener('click', () => changeMonth(-1));
  $('scheduleNext').addEventListener('click', () => changeMonth(1));
  $('scheduleToday').addEventListener('click', () => choose(M.dayKey(now())));
  $('scheduleDate').addEventListener('change', e => choose(e.target.value));
  $('scheduleGrid').addEventListener('click', e => { const b = e.target.closest('[data-date]'); if (b) choose(b.dataset.date); });
  $('scheduleLive').addEventListener('click', e => { const b = e.target.closest('[data-live-date]'); if (b) choose(b.dataset.liveDate); });
  $('scheduleTimeline').addEventListener('scroll', () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(paintTimeline); }, { passive: true });
  let previousScale = scale().px;
  $('scheduleZoom').addEventListener('change', () => { const seconds = ($('scheduleTimeline').scrollTop + 70) / previousScale; setScale(); jump(seconds); previousScale = scale().px; });
  $('scheduleGo').addEventListener('click', () => { const value = $('scheduleTime').value; if (value) { try { jump((Date.parse(R.inputISO(`${selected}T${value.length===5?value+':00':value}`,zone))-M.dayStart(selected))/1000); } catch { showError(t('invalidTime')); } } });
  $('scheduleNow').addEventListener('click', () => { choose(M.dayKey(now())); jump((now() - M.dayStart(M.dayKey(now()))) / 1000); });
  $('scheduleCanvas').addEventListener('click', e => { const b = e.target.closest('[data-detail]'); if (b) { const item = $(`schedule-item-${b.dataset.detail}`); item?.scrollIntoView({ block: 'nearest' }); item?.focus({ preventScroll: true }); } });
  document.addEventListener('visibilitychange', () => {if(!document.hidden){tick();paintTimeline();load();}});
  window.addEventListener('pageshow',event=>{if(event.persisted){tick();paintTimeline();load();}});
  window.addEventListener('online',()=>load());
  window.addEventListener('resize', paintTimeline);
  setInterval(() => { if (!document.hidden) load(); }, 60000);
  renderMonth(); renderDay(false); renderLive();
  R.startTicker(tick);R.startSync();
  $('scheduleLanguage').addEventListener('change',e=>{lang=I.normalize(e.target.value);save('user_lang',lang);syncURL();localize();renderMonth();renderDay(false);renderLive();tick();if(!$('scheduleError').hidden)showError(t(currentErrorKey||'error'),currentErrorKey);});
  $('scheduleZone').addEventListener('change',e=>{zoneSetting=e.target.value;zone=zoneSetting==='auto'?R.localZone():zoneSetting;save('schedule_timezone',zoneSetting);syncURL();choose(M.dayKey(now()));localize();load(true);});
  $('scheduleTheme').addEventListener('click',()=>{const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=theme;save('schedule_theme',theme);});
  load(true);
})();
