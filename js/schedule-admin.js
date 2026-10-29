(() => {
  'use strict';
  const M = window.ScheduleModel, $ = id => document.getElementById(id), form = $('scheduleEditor');
  if (!form || !M) return;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let rows = [], editing = null, busy = false, version = 0;
  $('adminScheduleMonth').value = M.dayKey(Date.now()).slice(0, 7);
  function message(text = '', failed = false) { $('scheduleAdminMessage').textContent = text; $('scheduleAdminMessage').style.color = failed ? 'var(--danger)' : 'var(--success)'; }
  async function request(body) {
    const res = await fetch('api/proxy', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok || !data.success) throw Error(data.message || '予定を取得・保存できませんでした。');
    return data;
  }
  function reset() {
    form.reset(); editing = null;
    $('scheduleEditorTitle').textContent = '予定を作成';
    $('scheduleDelete').hidden = true;
    const start = M.inputDate(new Date(Math.ceil(Date.now() / 60000) * 60000).toISOString());
    $('scheduleStarts').value = start;
    $('scheduleEnds').value = M.inputDate(new Date(Date.parse(M.inputISO(start)) + 3600000).toISOString());
  }
  function render() {
    $('scheduleAdminList').innerHTML = rows.length ? rows.map(x => `<article class="schedule-admin-row"><h3>${esc(x.title)}</h3><small>${x.kind === 'todo' ? 'Todo' : 'イベント'} · ${x.published ? '公開' : '下書き'} · ${{open:'未完了',completed:'完了',cancelled:'中止'}[x.status]}</small><p>${M.inputDate(x.starts_at).replace('T',' ')}<br>〜 ${M.inputDate(x.ends_at).replace('T',' ')} JST</p><button class="button button-secondary small" type="button" data-schedule-edit="${esc(x.id)}">編集</button></article>`).join('') : '<p class="schedule-editor-note">この月の予定はありません。</p>';
    $('scheduleAdminCount').textContent = `${rows.length}件`;
  }
  async function load() {
    const current = ++version, month = $('adminScheduleMonth').value;
    if (!/^\d{4}-\d\d$/.test(month) || month < '1970-01' || month > '9998-12') { message('表示する月を指定してください。', true); return; }
    $('scheduleAdminCount').textContent = '読み込み中…';
    try {
      const result = []; let offset = 0;
      for (;;) {
        const data = await request({ type: 'admin_schedule_list', ...M.monthBounds(month), offset });
        if (current !== version) return;
        result.push(...data.items);
        if (!data.hasMore) break;
        if (data.nextOffset <= offset || data.nextOffset > 100000) throw Error('表示件数が多すぎます。');
        offset = data.nextOffset;
      }
      rows = result; render();
    } catch (e) { if (current === version) { rows = []; $('scheduleAdminCount').textContent = '取得失敗'; $('scheduleAdminList').textContent = '再読み込みしてください。'; message(e.message, true); } }
  }
  function lock(on) {
    busy = on;
    $('scheduleEditorFields').disabled = on;
    $('scheduleNew').disabled = on;
    $('scheduleAdminList').querySelectorAll('button').forEach(b => b.disabled = on);
  }
  form.addEventListener('submit', async e => {
    e.preventDefault(); if (busy || !form.reportValidity()) return;
    message('');
    let starts, ends;
    try { starts = M.inputISO($('scheduleStarts').value); ends = M.inputISO($('scheduleEnds').value); } catch { message('開始・終了日時を入力してください。', true); return; }
    if (Date.parse(ends) <= Date.parse(starts)) { message('終了は開始より後にしてください。', true); return; }
    const previous = editing;
    const item = { title: $('scheduleName').value, description: $('scheduleDescription').value, location: $('scheduleLocation').value,
      kind: $('scheduleKind').value, status: $('scheduleStatus').value, published: $('schedulePublished').value === 'true', starts_at: starts, ends_at: ends };
    lock(true);
    try {
      const data = await request({ type: 'admin_schedule_save', ...(previous ? { id: previous.id, updatedAt: previous.updated_at } : {}), item });
      editing = data.item;
      $('scheduleEditorTitle').textContent = '予定を編集'; $('scheduleDelete').hidden = false;
      $('adminScheduleMonth').value = M.dayKey(Date.parse(starts)).slice(0, 7);
      message(item.published ? '公開予定を保存しました。カレンダー・Todoへ反映されます。' : '下書きを保存しました。利用者のカレンダーには表示されません。');
      await load();
    } catch (e) { message(e.message, true); } finally { lock(false); }
  });
  $('scheduleAdminList').addEventListener('click', e => {
    const b = e.target.closest('[data-schedule-edit]'); if (!b || busy) return;
    const item = rows.find(x => x.id === b.dataset.scheduleEdit); if (!item) return;
    editing = item;
    $('scheduleName').value = item.title; $('scheduleDescription').value = item.description; $('scheduleLocation').value = item.location;
    $('scheduleKind').value = item.kind; $('scheduleStatus').value = item.status; $('schedulePublished').value = String(item.published);
    $('scheduleStarts').value = M.inputDate(item.starts_at); $('scheduleEnds').value = M.inputDate(item.ends_at);
    $('scheduleEditorTitle').textContent = '予定を編集'; $('scheduleDelete').hidden = false;
    message(''); $('scheduleName').focus();
  });
  $('scheduleDelete').addEventListener('click', async () => {
    if (busy || !editing) return;
    const confirmed = await customConfirm(`「${editing.title}」を削除しますか？`, '予定の削除');
    if (!confirmed || busy || !editing) return;
    lock(true);
    try { await request({ type: 'admin_schedule_delete', id: editing.id, updatedAt: editing.updated_at }); reset(); message('予定を削除しました。'); await load(); }
    catch (e) { message(e.message, true); } finally { lock(false); }
  });
  $('scheduleNew').addEventListener('click', () => { if (!busy) { reset(); message(''); $('scheduleName').focus(); } });
  $('scheduleAdminReload').addEventListener('click', () => { message(''); load(); });
  $('adminScheduleMonth').addEventListener('change', () => { message(''); load(); });
  window.addEventListener('hashchange', () => { if (location.hash === '#schedule-management') load(); });
  document.querySelector('[data-tab="schedule"]')?.addEventListener('click', () => { if (location.hash === '#schedule-management') load(); });
  reset();
  if (location.hash === '#schedule-management') load();
})();
