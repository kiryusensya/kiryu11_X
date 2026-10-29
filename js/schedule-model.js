// Pure helpers shared by the calendar, second-resolution timeline and administrator editor.
(function (root) {
  'use strict';
  const DAY = 86400000, JST = 9 * 3600000;
  const pad = n => String(n).padStart(2, '0');
  const dayKey = ms => new Date(ms + JST).toISOString().slice(0, 10);
  const dayStart = key => Date.parse(`${key}T00:00:00+09:00`);
  function monthBounds(month) {
    const [y, m] = month.split('-').map(Number);
    return { from: new Date(Date.UTC(y, m - 1, 1) - JST).toISOString(), to: new Date(Date.UTC(y, m, 1) - JST).toISOString() };
  }
  const inputDate = value => new Date(Date.parse(value) + JST).toISOString().slice(0, 19);
  const inputISO = value => new Date(`${value.length === 16 ? value + ':00' : value}+09:00`).toISOString();
  const clock = ms => new Date(ms + JST).toISOString().slice(11, 19);
  function secondsClock(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  }
  function phase(item, now) {
    if (item.status !== 'open') return item.status;
    if (now < Date.parse(item.starts_at)) return 'upcoming';
    if (now < Date.parse(item.ends_at)) return 'live';
    return item.kind === 'todo' ? 'overdue' : 'ended';
  }
  const overlapsDay = (item, key) => Date.parse(item.starts_at) < dayStart(key) + DAY && Date.parse(item.ends_at) > dayStart(key);
  function layout(items, key) {
    const from = dayStart(key), end = from + DAY;
    let lanes = [], group = [], groupEnd = 0, maxLanes = 1;
    const finishGroup = () => { group.forEach(row => row.columns = lanes.length); maxLanes = Math.max(maxLanes, lanes.length); group = []; lanes = []; };
    const rows = items.filter(x => overlapsDay(x, key)).map(item => ({ item,
      start: Math.max(from, Date.parse(item.starts_at)), end: Math.min(end, Date.parse(item.ends_at))
    })).sort((a, b) => a.start - b.start || b.end - a.end || a.item.id.localeCompare(b.item.id));
    for (const row of rows) {
      if (row.start >= groupEnd) finishGroup();
      let lane = lanes.findIndex(t => t <= row.start);
      if (lane < 0) lane = lanes.length;
      lanes[lane] = row.end;
      row.lane = lane;
      group.push(row); groupEnd = Math.max(groupEnd, row.end);
    }
    finishGroup();
    return { rows, lanes: maxLanes };
  }
  const model = { DAY, JST, pad, dayKey, dayStart, monthBounds, inputDate, inputISO, clock, secondsClock, phase, overlapsDay, layout };
  root.ScheduleModel = Object.freeze(model);
  if (typeof module !== 'undefined' && module.exports) module.exports = model;
})(typeof window === 'undefined' ? globalThis : window);
