(() => {
  'use strict';
  const M = window.ScheduleModel;
  if (!M) return;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const labels = { upcoming: '開始前', live: '進行中', ended: '終了', overdue: '期限超過', completed: '完了', cancelled: '中止' };
  const initial = M.dayKey(Date.now());
  let selected = initial, month = initial.slice(0, 7), items = [], liveItems = [], version = 0, controller;
  let anchor = Date.now(), anchorTick = performance.now(), synced = false, loaded = false, previousHash = '', frame;
  const now = () => anchor + performance.now() - anchorTick;
  const $ = id => document.getElementById(id);
  const dialog = document.createElement('dialog');
  dialog.className = 'schedule-dialog'; dialog.id = 'scheduleDialog'; dialog.setAttribute('aria-labelledby', 'scheduleTitle');
  dialog.innerHTML = `<div class="schedule-shell"><header class="schedule-heading"><div><span class="schedule-kicker">CALENDAR / TODO</span><h1 id="scheduleTitle">カレンダー・Todo</h1><p>日付を選んで、その日の予定を秒単位で確認。すべて日本時間（JST）です。</p></div><button type="button" class="schedule-button" id="scheduleClose" aria-label="予定を閉じる">閉じる ×</button></header>
    <div class="schedule-sync"><span id="scheduleClock">時刻を同期しています…</span><button type="button" class="schedule-button" id="scheduleReload">再読み込み</button></div>
    <div id="scheduleError" class="schedule-error" role="alert" hidden></div><div id="scheduleLoading" role="status" hidden>予定を読み込んでいます…</div>
    <section class="schedule-live" aria-labelledby="scheduleLiveTitle"><h2 id="scheduleLiveTitle">現在進行中</h2><div id="scheduleLive"></div></section>
    <div class="schedule-layout"><section class="schedule-month" aria-label="月カレンダー"><div class="schedule-month-head"><button type="button" class="schedule-button" id="schedulePrev" aria-label="前の月">‹</button><h2 id="scheduleMonthTitle"></h2><button type="button" class="schedule-button" id="scheduleNext" aria-label="次の月">›</button></div><div class="schedule-jump-day"><label>日付 <input type="date" id="scheduleDate" min="1970-01-01" max="9998-12-31"></label><button type="button" class="schedule-button" id="scheduleToday">今日</button></div><div class="schedule-week" aria-hidden="true"><span>日</span><span>月</span><span>火</span><span>水</span><span>木</span><span>金</span><span>土</span></div><div class="schedule-grid" id="scheduleGrid"></div><p class="schedule-help">● 予定のある日。Todoも同じカレンダーに表示されます。</p></section>
    <section class="schedule-day" aria-labelledby="scheduleDayTitle"><div class="schedule-day-head"><h2 id="scheduleDayTitle"></h2><span id="scheduleDayCount"></span></div><div class="schedule-timeline-toolbar"><label>目盛り <select id="scheduleZoom"><option value="hour">1時間</option><option value="minute" selected>1分</option><option value="second">1秒</option></select></label><label>移動 <input id="scheduleTime" type="time" step="1" value="09:00:00"></label><button type="button" class="schedule-button" id="scheduleGo">移動</button><button type="button" class="schedule-button" id="scheduleNow">現在時刻</button></div><div class="schedule-timeline" id="scheduleTimeline" tabindex="0" role="region" aria-label="1日のタイムライン。上下にスクロールして時刻を確認"><div class="schedule-timeline-canvas" id="scheduleCanvas"></div></div><p class="schedule-help">重なる予定は横並びで表示。予定をタップすると下の詳細へ移動します。</p><div id="scheduleAgenda" class="schedule-agenda"></div></section></div></div>`;
  document.body.append(dialog);

  function showError(text) { $('scheduleError').textContent = text; $('scheduleError').hidden = !text; }
  async function request(body, signal) {
    const start = performance.now();
    const res = await fetch('api/proxy', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
    const data = await res.json();
    if (!res.ok || !data.success) throw Error(data.message || '予定を取得できませんでした。');
    if (Number.isFinite(data.serverTime)) { anchor = data.serverTime + (performance.now() - start) / 2; anchorTick = performance.now(); synced = true; }
    return data;
  }
  async function pages(type, range, signal) {
    const all = [];
    let offset = 0;
    for (;;) {
      const data = await request({ type, ...range, offset }, signal);
      all.push(...data.items);
      if (!data.hasMore) return all;
      if (data.nextOffset <= offset || data.nextOffset > 100000) throw Error('予定の件数が多すぎます。期間を絞って再読み込みしてください。');
      offset = data.nextOffset;
    }
  }
  async function load(resetScroll = false) {
    controller?.abort(); controller = new AbortController();
    const current = ++version;
    $('scheduleLoading').hidden = false;
    showError('');
    try {
      const [rows, live] = await Promise.all([pages('schedule_list', M.monthBounds(month), controller.signal), pages('schedule_live', {}, controller.signal)]);
      if (current !== version) return;
      items = rows; liveItems = live; loaded = true;
      renderMonth(); renderDay(resetScroll); renderLive(); tick();
    } catch (e) {
      if (current !== version || e.name === 'AbortError') return;
      // Clear stale schedules so a failed month change cannot show the previous month's data.
      items = []; liveItems = []; loaded = false;
      renderMonth(); renderDay(false); renderLive();
      showError(e.message || '予定を取得できませんでした。再読み込みしてください。');
    } finally { if (current === version) $('scheduleLoading').hidden = true; }
  }
  function renderMonth() {
    const focusDate = document.activeElement?.dataset.date;
    const [y, m] = month.split('-').map(Number), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    $('scheduleMonthTitle').textContent = `${y}年${m}月`;
    $('scheduleDate').value = selected;
    const today = M.dayKey(now());
    const cells = Array(new Date(Date.UTC(y, m - 1, 1)).getUTCDay()).fill('<span class="schedule-blank"></span>');
    for (let d = 1; d <= days; d++) {
      const key = `${month}-${M.pad(d)}`, count = items.filter(x => M.overlapsDay(x, key)).length;
      cells.push(`<button type="button" class="schedule-date${key === selected ? ' selected' : ''}" data-date="${key}" aria-pressed="${key === selected}" ${key === today ? 'aria-current="date"' : ''} aria-label="${y}年${m}月${d}日、${loaded ? count + '件' : '未取得'}"><span>${d}</span><small>${count ? count + '件' : '　'}</small></button>`);
    }
    $('scheduleGrid').innerHTML = cells.join('');
    if (focusDate) $('scheduleGrid').querySelector(`[data-date="${focusDate}"]`)?.focus({ preventScroll: true });
    $('schedulePrev').disabled = month <= '1970-01'; $('scheduleNext').disabled = month >= '9998-12';
  }
  function eventCard(item) {
    const state = M.phase(item, now());
    return `<article class="schedule-item" id="schedule-item-${esc(item.id)}" tabindex="-1" data-item="${esc(item.id)}" data-phase="${state}"><div class="schedule-item-head"><span class="schedule-kind">${item.kind === 'todo' ? '☑ Todo' : '● イベント'}</span><span class="schedule-status" data-status="${esc(item.id)}">${labels[state]}</span></div><h3>${esc(item.title)}</h3><p class="schedule-item-time">${esc(M.inputDate(item.starts_at).replace('T', ' '))}<br>〜 ${esc(M.inputDate(item.ends_at).replace('T', ' '))} JST</p><p class="schedule-countdown" data-countdown="${esc(item.id)}"></p>${item.location ? `<p>場所：${esc(item.location)}</p>` : ''}${item.description ? `<p class="schedule-description">${esc(item.description)}</p>` : ''}</article>`;
  }
  function renderDay(resetScroll) {
    const rows = items.filter(x => M.overlapsDay(x, selected));
    $('scheduleDayTitle').textContent = `${selected.replaceAll('-', '/')} の予定`;
    $('scheduleDayCount').textContent = loaded ? `${rows.length}件` : '未取得';
    $('scheduleAgenda').innerHTML = rows.length ? rows.map(eventCard).join('') : `<p class="schedule-empty">${loaded ? 'この日の予定・Todoはありません。' : '予定を取得するとここに表示されます。'}</p>`;
    setScale();
    if (resetScroll) {
      const target = selected === M.dayKey(now()) ? (now() - M.dayStart(selected)) / 1000 : rows.length ? (Math.max(M.dayStart(selected), Date.parse(rows[0].starts_at)) - M.dayStart(selected)) / 1000 : 9 * 3600;
      jump(target);
    }
    paintTimeline();
  }
  const scales = { hour: { px: 0.04, tick: 3600 }, minute: { px: 0.7, tick: 60 }, second: { px: 28, tick: 1 } };
  const scale = () => scales[$('scheduleZoom').value];
  function setScale() { $('scheduleCanvas').style.height = `${86400 * scale().px}px`; }
  function jump(seconds) {
    const s = Math.max(0, Math.min(86399, seconds));
    $('scheduleTime').value = M.secondsClock(s);
    $('scheduleTimeline').scrollTop = Math.max(0, s * scale().px - 70);
    paintTimeline();
  }
  function paintTimeline() {
    if (!dialog.open) return;
    const box = $('scheduleTimeline'), canvas = $('scheduleCanvas'), { px, tick } = scale();
    const top = box.scrollTop, bottom = top + box.clientHeight, from = M.dayStart(selected);
    const focusDetail = document.activeElement?.dataset.detail;
    const first = Math.max(0, Math.floor(top / px / tick) * tick);
    const last = Math.min(86400, Math.ceil(bottom / px / tick) * tick);
    const output = [];
    for (let s = first; s <= last; s += tick) output.push(`<div class="schedule-tick" style="top:${s * px}px"><time>${M.secondsClock(s)}</time></div>`);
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
    if (current >= 0 && current < 86400) output.push(`<div class="schedule-now-line" style="top:${current * px}px"><span>現在 ${M.secondsClock(current)}</span></div>`);
    canvas.innerHTML = output.join('');
    if (focusDetail) canvas.querySelector(`[data-detail="${focusDetail}"]`)?.focus({ preventScroll: true });
  }
  function renderLive() {
    const list = liveItems.filter(x => M.phase(x, now()) === 'live');
    $('scheduleLive').innerHTML = list.length ? list.map(x => `<button type="button" class="schedule-live-item" data-live-date="${M.dayKey(now())}"><b>${esc(x.title)}</b><span>${x.kind === 'todo' ? 'Todo' : 'イベント'} · 終了 ${M.clock(Date.parse(x.ends_at))} JST</span><span data-live-countdown="${esc(x.id)}"></span></button>`).join('') : `<p class="schedule-empty">${loaded ? '現在進行中の予定はありません。' : '予定を読み込むと表示されます。'}</p>`;
    $('scheduleLive').dataset.ids = list.map(x => x.id).join(',');
  }
  function tick() {
    if (!dialog.open || document.hidden) return;
    const time = now(), list = liveItems.concat(items.filter(x => !liveItems.some(y => x.id === y.id)));
    const active = list.filter(x => M.phase(x, time) === 'live');
    if ($('scheduleLive').dataset.ids !== active.map(x => x.id).join(',')) { liveItems = list; renderLive(); }
    $('scheduleClock').textContent = `${synced ? 'サーバー同期' : '未同期'} · ${M.dayKey(time)} ${M.clock(time)} JST`;
    for (const item of list) {
      const state = M.phase(item, time), start = Date.parse(item.starts_at), end = Date.parse(item.ends_at);
      const row = $(`schedule-item-${item.id}`);
      if (row) {
        row.dataset.phase = state;
        row.querySelector('[data-status]').textContent = labels[state];
        row.querySelector('[data-countdown]').textContent = state === 'live' ? `経過 ${M.secondsClock((time - start) / 1000)} / 残り ${M.secondsClock(Math.ceil((end - time) / 1000))}` : state === 'upcoming' ? `開始まで ${M.secondsClock(Math.ceil((start - time) / 1000))}` : '';
      }
      const live = dialog.querySelector(`[data-live-countdown="${item.id}"]`);
      if (live) live.textContent = `残り ${M.secondsClock(Math.ceil((end - time) / 1000))}`;
    }
    // Update the existing blocks so per-second ticking never replaces a button under a pointer/focus.
    $('scheduleCanvas').querySelectorAll('[data-detail]').forEach(block => {
      const item = items.find(x => x.id === block.dataset.detail);
      if (item) { const state = M.phase(item, time); block.dataset.phase = state; block.setAttribute('aria-label', `${item.title} ${M.clock(Date.parse(item.starts_at))}〜${M.clock(Date.parse(item.ends_at))}、${labels[state]}`); }
    });
    const line = $('scheduleCanvas').querySelector('.schedule-now-line');
    const second = (time - M.dayStart(selected)) / 1000;
    if (line && second >= 0 && second < 86400) { line.style.top = `${second * scale().px}px`; line.firstElementChild.textContent = `現在 ${M.secondsClock(second)}`; }
    else if (line || (second >= 0 && second < 86400)) paintTimeline();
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
  function open() {
    if (dialog.open) return;
    previousHash = location.hash === '#schedule' ? '' : location.hash;
    document.getElementById('mobileNav')?.classList.remove('active');
    dialog.showModal(); history.replaceState(null, '', '#schedule');
    load(true);
  }
  dialog.addEventListener('close', () => { controller?.abort(); ++version; if (location.hash === '#schedule') history.replaceState(null, '', location.pathname + location.search + previousHash); });
  $('scheduleClose').addEventListener('click', () => dialog.close());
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
  $('scheduleGo').addEventListener('click', () => { const t = $('scheduleTime').value; if (t) { const [h, m, s = 0] = t.split(':').map(Number); jump(h * 3600 + m * 60 + s); } });
  $('scheduleNow').addEventListener('click', () => { choose(M.dayKey(now())); jump((now() - M.dayStart(M.dayKey(now()))) / 1000); });
  $('scheduleCanvas').addEventListener('click', e => { const b = e.target.closest('[data-detail]'); if (b) { const item = $(`schedule-item-${b.dataset.detail}`); item?.scrollIntoView({ block: 'nearest' }); item?.focus({ preventScroll: true }); } });
  document.addEventListener('click', e => { const b = e.target.closest('[data-open-schedule], a[href="#schedule"]'); if (b) { e.preventDefault(); open(); } });
  window.addEventListener('hashchange', () => { if (location.hash === '#schedule') open(); else if (dialog.open) dialog.close(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dialog.open) load(); });
  window.addEventListener('resize', paintTimeline);
  setInterval(tick, 1000);
  setInterval(() => { if (dialog.open && !document.hidden) load(); }, 60000);
  renderMonth(); renderDay(false); renderLive();
  if (location.hash === '#schedule') open();
})();
