(() => {
  'use strict';
  const R=window.ScheduleModel,I=window.ScheduleI18n;
  if (!R || !I) return;
  const $ = id => document.getElementById(id);
  const view = $('scheduleApp'), gate = $('scheduleGate');
  if (!view || !gate) return;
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
  let loaded=false, manualVersion=0;
  const now=()=>R.now();
  const daySeconds=()=>{const b=M.dayBounds(selected);return(b.to-b.from)/1000;};
  const calendarDate=key=>new Intl.DateTimeFormat(lang,{weekday:'short',year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(key+'T12:00:00Z'));
  view.innerHTML = `
    <div class="schedule-shell">
      <header class="schedule-heading">
        <div class="schedule-masthead">
          <div>
            <a class="schedule-home" href="/" data-sc="home"></a>
            <h1 id="scheduleTitle" data-sc="title"></h1>
            <div class="schedule-sync" id="scheduleClock">
              <span id="scheduleClockTime"></span>
              <span id="scheduleClockZone"></span>
            </div>
          </div>
          <div class="schedule-actions">
            <button type="button" class="content-refresh schedule-button" id="scheduleReload" data-content-refresh aria-label="更新"></button>
            <details class="schedule-settings" id="scheduleSettings">
              <summary class="schedule-button" data-sc="displaySettings"></summary>
              <div class="schedule-settings-panel">
                <label><span data-sc="language"></span><select id="scheduleLanguage"><option value="ja">日本語</option><option value="en">English</option><option value="zh">简体中文</option><option value="zh-TW">繁體中文</option><option value="ko">한국어</option><option value="ru">Русский</option></select></label>
                <label><span data-sc="timezone"></span><select id="scheduleZone"></select></label>
                <button type="button" class="schedule-button" id="scheduleTheme" data-sc="theme"></button>
              </div>
            </details>
          </div>
        </div>
      </header>
      <div id="scheduleError" class="schedule-error" role="alert" hidden></div>
      <div id="scheduleLoading" class="schedule-loading" role="status" data-sc="loading" hidden></div>
      <section class="schedule-live" aria-labelledby="scheduleLiveTitle">
        <div class="schedule-live-head">
          <h2 id="scheduleLiveTitle" data-sc="liveTitle"></h2>
          <span id="scheduleLiveCount" class="schedule-live-count" hidden></span>
        </div>
        <div id="scheduleLive"></div>
      </section>
      <div class="schedule-layout">
        <section class="schedule-month" aria-labelledby="scheduleMonthTitle">
          <div class="schedule-month-head">
            <h2 id="scheduleMonthTitle" aria-live="polite"></h2>
            <div class="schedule-month-nav">
              <button type="button" class="schedule-button" id="schedulePrev">‹</button>
              <button type="button" class="schedule-button" id="scheduleToday" data-sc="today"></button>
              <button type="button" class="schedule-button" id="scheduleNext">›</button>
            </div>
          </div>
          <div class="schedule-calendar">
            <div class="schedule-week" id="scheduleWeek" aria-hidden="true"></div>
            <div class="schedule-grid" id="scheduleGrid"></div>
          </div>
          <div class="schedule-month-footer">
            <div class="schedule-legend"><span data-sc="event"></span><span data-sc="todo"></span></div>
            <label class="schedule-jump-day"><span data-sc="date"></span><input type="date" id="scheduleDate" min="1970-01-01" max="9998-12-31"></label>
          </div>
        </section>
        <div class="schedule-sidebar">
          <section class="schedule-day" aria-labelledby="scheduleDayTitle">
            <div class="schedule-day-head"><h2 id="scheduleDayTitle" tabindex="-1"></h2><span id="scheduleDayCount" class="schedule-day-count"></span></div>
            <div id="scheduleAgenda" class="schedule-agenda"></div>
            <details class="schedule-timeline-section" id="scheduleTimelineSection">
              <summary data-sc="timeline"></summary>
              <div class="schedule-timeline-toolbar">
                <label><span data-sc="scale"></span><select id="scheduleZoom"><option value="hour" data-sc="hour" selected></option><option value="minute" data-sc="minute"></option><option value="second" data-sc="second"></option></select></label>
                <label><span data-sc="time"></span><input id="scheduleTime" type="time" step="1" value="09:00:00"></label>
                <button type="button" class="schedule-button" id="scheduleGo" data-sc="go"></button>
                <button type="button" class="schedule-button" id="scheduleNow" data-sc="now"></button>
              </div>
              <div class="schedule-timeline" id="scheduleTimeline" tabindex="0" role="region"><div class="schedule-timeline-canvas" id="scheduleCanvas"></div></div>
            </details>
          </section>
        </div>
      </div>
    </div>`;
  function localize(){
    document.documentElement.lang=lang;document.title=t('title')+' | kiryu11 X';I.apply(view,lang);$('scheduleLanguage').value=lang;
    $('schedulePrev').setAttribute('aria-label',t('prev'));$('scheduleNext').setAttribute('aria-label',t('next'));$('scheduleTimeline').setAttribute('aria-label',t('timelineLabel'));
    const zones=[...new Set(['UTC','Asia/Tokyo','Asia/Shanghai','Asia/Taipei','Asia/Seoul','Asia/Kolkata','Europe/London','Europe/Berlin','America/New_York','America/Los_Angeles',zone])];
    $('scheduleZone').innerHTML=`<option value="auto">${esc(t('auto'))} (${esc(R.localZone())})</option>`+zones.map(z=>`<option value="${esc(z)}">${esc(z)}</option>`).join('');$('scheduleZone').value=zoneSetting;
    $('scheduleWeek').innerHTML=Array.from({length:7},(_,i)=>`<span>${new Intl.DateTimeFormat(lang,{weekday:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2026,0,4+i)))}</span>`).join('');
  }
  const theme=read('schedule_theme')||read('user_theme')||read('theme')||'dark';document.documentElement.dataset.theme=theme==='light'?'light':'dark';
  localize();
  function showGate(message, retry = false) {
    view.hidden = true;
    gate.hidden = false;
    $('scheduleGateStatus').textContent = message;
    $('scheduleRetry').textContent = t('reload');
    $('scheduleRetry').hidden = !retry;
  }
  showGate(t('loading'));
  function syncURL(){const url=new URL(location.href);url.searchParams.set('lang',lang);if(zoneSetting==='auto')url.searchParams.delete('tz');else url.searchParams.set('tz',zoneSetting);history.replaceState(null,'',url.pathname+url.search+url.hash);}
  function showError(text) { $('scheduleError').textContent = text; $('scheduleError').hidden = !text; }
  async function request(body, signal) {
    const res = await fetch('/api/proxy', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({...body,lang}), signal });
    if (res.status === 401) throw Object.assign(new Error(t('unauthorized')), { status: 401 });
    if (res.status === 403) throw Object.assign(new Error(t('banned')), { status: 403 });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(I.error(lang, data));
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
  async function load(resetScroll = false, manual = false) {
    if (manualVersion && !manual && !resetScroll) return;
    controller?.abort();
    const requestController = new AbortController();
    controller = requestController;
    const current = ++version;
    if (manual) manualVersion = current;
    if (view.hidden) showGate(t('loading'));
    $('scheduleLoading').hidden = !resetScroll || view.hidden;
    showError('');
    try {
      const [rows, live] = await Promise.all([pages('schedule_list', M.monthBounds(month), requestController.signal), pages('schedule_live', {}, requestController.signal)]);
      if (current !== version) return;
      items = rows; liveItems = live; loaded = true;
      gate.hidden = true;
      view.hidden = false;
      renderMonth(); renderDay(resetScroll); renderLive(); tick();
      return true;
    } catch (e) {
      if (current !== version || e.name === 'AbortError') return;
      if (e.status === 401 || e.status === 403) {
        requestController.abort();
        items = []; liveItems = []; loaded = false;
        showGate(t(e.status === 401 ? 'unauthorized' : 'banned'));
        renderMonth(); renderDay(false); renderLive();
        $('scheduleCanvas').replaceChildren();
        if (e.status === 401) {
          const signIn = new URL('/Access.html', location.href);
          signIn.searchParams.set('redirect', location.pathname + location.search + location.hash);
          signIn.searchParams.set('auth', 'required');
          location.replace(signIn.href);
        }
        return false;
      }
      if (view.hidden) {
        showGate(t('error'), true);
      } else {
        if (!manual) {
          items = []; liveItems = []; loaded = false;
          renderMonth(); renderDay(false); renderLive();
        }
        showError(e.message || t('error'));
      }
      return false;
    } finally {
      if (current === manualVersion) manualVersion = 0;
      if (current === version) $('scheduleLoading').hidden = true;
    }
  }
  function renderMonth() {
    const focusDate = document.activeElement?.dataset.date;
    const [y, m] = month.split('-').map(Number), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    $('scheduleMonthTitle').textContent = new Intl.DateTimeFormat(lang,{year:'numeric',month:'long',timeZone:'UTC'}).format(new Date(`${month}-01T12:00:00Z`));
    $('scheduleDate').value = selected;
    const today = M.dayKey(now());
    const blank = '<span class="schedule-blank" aria-hidden="true"></span>';
    const cells = Array(new Date(Date.UTC(y, m - 1, 1)).getUTCDay()).fill(blank);
    for (let d = 1; d <= days; d++) {
      const key = `${month}-${M.pad(d)}`;
      const rows = items.filter(item => M.overlapsDay(item, key));
      const preview = rows.slice(0, 2).map(item =>
        `<span class="schedule-preview" data-kind="${item.kind === 'todo' ? 'todo' : 'event'}" title="${esc(item.title)}"><span>${esc(item.title)}</span></span>`
      ).join('');
      const overflow = rows.length > 2 ? `<span class="schedule-more">${esc(t('moreItems', rows.length - 2))}</span>` : '';
      const count = loaded ? t('count', rows.length) : t('notLoaded');
      cells.push(`<button type="button" class="schedule-date${key === selected ? ' selected' : ''}" data-date="${key}" aria-pressed="${key === selected}" ${key === today ? 'aria-current="date"' : ''} aria-label="${esc(calendarDate(key))}, ${esc(count)}">
        <span class="schedule-date-number">${d}</span>
        <span class="schedule-previews" aria-hidden="true">${preview}${overflow}</span>
        ${rows.length ? `<span class="schedule-compact-count" aria-hidden="true">${new Intl.NumberFormat(lang).format(rows.length)}</span>` : ''}
      </button>`);
    }
    const remaining = (7 - cells.length % 7) % 7;
    $('scheduleGrid').innerHTML = cells.concat(Array(remaining).fill(blank)).join('');
    if (focusDate) $('scheduleGrid').querySelector(`[data-date="${focusDate}"]`)?.focus({ preventScroll: true });
    $('schedulePrev').disabled = month <= '1970-01'; $('scheduleNext').disabled = month >= '9998-12';
  }
  function kindLabel(item) {
    const kind = t(item.kind === 'todo' ? 'todo' : 'event');
    const category = I.categoryText(lang, item.category);
    return category ? kind + ' · ' + category : kind;
  }
  function agendaTime(value, day = selected) {
    const instant = Date.parse(value);
    if (M.dayKey(instant) === day) return M.clock(instant);
    return new Intl.DateTimeFormat(lang, {
      timeZone: zone, month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
    }).format(instant);
  }
  function eventCard(item) {
    const state = M.phase(item, now());
    return `<article class="schedule-item" id="schedule-item-${esc(item.id)}" tabindex="-1" data-item="${esc(item.id)}" data-kind="${item.kind === 'todo' ? 'todo' : 'event'}" data-phase="${state}"><div class="schedule-item-head"><span class="schedule-kind">${esc(kindLabel(item))}</span><span class="schedule-status" data-status="${esc(item.id)}">${labels[state]}</span></div><h3>${esc(item.title)}</h3><p class="schedule-item-time"><time datetime="${esc(item.starts_at)}" title="${esc(full(item.starts_at))}">${esc(agendaTime(item.starts_at))}</time> <span aria-hidden="true">–</span> <time datetime="${esc(item.ends_at)}" title="${esc(full(item.ends_at))}">${esc(agendaTime(item.ends_at))}</time></p><p class="schedule-countdown" data-countdown="${esc(item.id)}"></p>${item.location ? `<p>${esc(t('place',item.location))}</p>` : ''}${item.description ? `<p class="schedule-description">${esc(item.description)}</p>` : ''}</article>`;
  }
  function renderDay(resetScroll) {
    const rows = items.filter(x => M.overlapsDay(x, selected));
    $('scheduleDayTitle').textContent = t('dayTitle',calendarDate(selected));
    $('scheduleDayCount').textContent = loaded ? t('count',rows.length) : t('notLoaded');
    $('scheduleAgenda').innerHTML = rows.length ? rows.map(eventCard).join('') : `<p class="schedule-empty">${esc(t(loaded ? 'emptyDay' : 'loadFirst'))}</p>`;
    if ($('scheduleTimelineSection').open) renderTimeline(resetScroll, rows);
  }
  function renderTimeline(resetScroll, rows) {
    setScale();
    if (resetScroll) {
      const start = M.dayStart(selected);
      const current = now();
      if (selected === M.dayKey(current)) jump((current - start) / 1000);
      else if (rows.length) jump((Math.max(start, Date.parse(rows[0].starts_at)) - start) / 1000);
      else jump((Date.parse(R.inputISO(selected + 'T09:00:00', zone)) - start) / 1000);
    } else {
      paintTimeline();
    }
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
    if (document.hidden || view.hidden || !$('scheduleTimelineSection').open) return;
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
    const time = now();
    const today = M.dayKey(time);
    const list = liveItems.filter(item => M.phase(item, time) === 'live');
    const panel = $('scheduleLive');
    const focused = document.activeElement?.dataset.liveId;
    const count = $('scheduleLiveCount');
    count.textContent = t('count', list.length);
    count.hidden = !loaded;
    panel.dataset.ids = list.map(item => item.id).join(',');
    if (!list.length) {
      panel.innerHTML = `<p class="schedule-empty">${esc(t(loaded ? 'emptyLive' : 'loadFirst'))}</p>`;
      return;
    }
    panel.innerHTML = list.map(item => `
      <button type="button" class="schedule-live-item" data-live-id="${esc(item.id)}">
        <b>${esc(item.title)}</b>
        <span>${esc(kindLabel(item))} · ${esc(t('ends', agendaTime(item.ends_at, today)))}</span>
        <progress max="1" value="0" aria-label="${esc(t('liveProgress'))}"></progress>
        <span data-live-countdown></span>
      </button>`).join('');
    if (focused) panel.querySelector(`[data-live-id="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }
  function tick() {
    if (document.hidden || view.hidden) return;
    const time = now(), list = liveItems.concat(items.filter(x => !liveItems.some(y => x.id === y.id)));
    const active = list.filter(x => M.phase(x, time) === 'live');
    if ($('scheduleLive').dataset.ids !== active.map(x => x.id).join(',')) { liveItems = list; renderLive(); }
    const synchronized = R.isSynced();
    const clock = $('scheduleClock');
    clock.dataset.synchronized = String(synchronized);
    clock.title = t(synchronized ? 'synced' : 'unsynced') + ' · ' + full(time);
    $('scheduleClockTime').textContent = M.clock(time);
    $('scheduleClockZone').textContent = zone;
    for (const item of list) {
      const state = M.phase(item, time), start = Date.parse(item.starts_at), end = Date.parse(item.ends_at);
      const row = $(`schedule-item-${item.id}`);
      if (row) {
        row.dataset.phase = state;
        row.querySelector('[data-status]').textContent = labels[state];
        row.querySelector('[data-countdown]').textContent = state === 'live' ? t('elapsedRemaining',M.secondsClock((time-start)/1000),M.secondsClock(Math.ceil((end-time)/1000))) : state === 'upcoming' ? t('startsIn',M.secondsClock(Math.ceil((start-time)/1000))) : '';
      }
      const live = view.querySelector(`[data-live-id="${item.id}"]`);
      if (live) {
        live.querySelector('progress').value = (time - start) / (end - start);
        live.querySelector('[data-live-countdown]').textContent = t('remaining', M.secondsClock(Math.ceil((end - time) / 1000)));
      }
    }
    if (!$('scheduleTimelineSection').open) return;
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
  window.ContentRefresh.bind($('scheduleReload'), () => load(false, true));
  $('scheduleRetry').addEventListener('click', () => load(true));
  const settings = $('scheduleSettings');
  document.addEventListener('click', event => {
    if (settings.open && !settings.contains(event.target)) settings.open = false;
  });
  settings.addEventListener('keydown', event => {
    if (event.key === 'Escape' && settings.open) {
      event.preventDefault();
      settings.open = false;
      settings.querySelector('summary').focus();
    }
  });
  $('scheduleTimelineSection').addEventListener('toggle', () => {
    if ($('scheduleTimelineSection').open) renderTimeline(true, items.filter(item => M.overlapsDay(item, selected)));
  });
  $('schedulePrev').addEventListener('click', () => changeMonth(-1));
  $('scheduleNext').addEventListener('click', () => changeMonth(1));
  $('scheduleToday').addEventListener('click', () => choose(M.dayKey(now())));
  $('scheduleDate').addEventListener('change', e => choose(e.target.value));
  $('scheduleGrid').addEventListener('click', e => { const b = e.target.closest('[data-date]'); if (b) choose(b.dataset.date); });
  $('scheduleLive').addEventListener('click', event => {
    const card = event.target.closest('[data-live-id]');
    if (!card) return;
    choose(M.dayKey(now()));
    const detail = $(`schedule-item-${card.dataset.liveId}`) || $('scheduleDayTitle');
    detail.focus({ preventScroll: true });
    detail.scrollIntoView({ block: 'nearest' });
  });
  $('scheduleTimeline').addEventListener('scroll', () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(paintTimeline); }, { passive: true });
  let previousScale = scale().px;
  $('scheduleZoom').addEventListener('change', () => { const seconds = ($('scheduleTimeline').scrollTop + 70) / previousScale; setScale(); jump(seconds); previousScale = scale().px; });
  $('scheduleGo').addEventListener('click', () => { const value = $('scheduleTime').value; if (value) { try { jump((Date.parse(R.inputISO(`${selected}T${value.length===5?value+':00':value}`,zone))-M.dayStart(selected))/1000); } catch { showError(t('invalidTime')); } } });
  $('scheduleNow').addEventListener('click', () => { choose(M.dayKey(now())); jump((now() - M.dayStart(M.dayKey(now()))) / 1000); });
  $('scheduleCanvas').addEventListener('click', e => { const b = e.target.closest('[data-detail]'); if (b) { const item = $(`schedule-item-${b.dataset.detail}`); item?.scrollIntoView({ block: 'nearest' }); item?.focus({ preventScroll: true }); } });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      showGate(t('loading'));
      load(false, true);
    }
  });
  window.addEventListener('pagehide', event => {
    if (event.persisted) showGate(t('loading'));
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) load(false, true);
  });
  window.addEventListener('resize', paintTimeline);
  setInterval(() => { if (!document.hidden) load(); }, 60000);
  R.startTicker(tick);R.startSync();
  $('scheduleLanguage').addEventListener('change',e=>{lang=I.normalize(e.target.value);save('user_lang',lang);syncURL();localize();renderMonth();renderDay(false);renderLive();tick();if(!$('scheduleError').hidden)showError(t('error'));});
  $('scheduleZone').addEventListener('change',e=>{zoneSetting=e.target.value;zone=zoneSetting==='auto'?R.localZone():zoneSetting;save('schedule_timezone',zoneSetting);syncURL();choose(M.dayKey(now()));localize();load(true);});
  $('scheduleTheme').addEventListener('click',()=>{const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=theme;save('schedule_theme',theme);});
  load(true);
})();

