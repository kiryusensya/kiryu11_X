// Shared event/Todo storage. Authorization always comes from proxy.js's verified session.
export const SCHEDULE_WRITES = new Set(['admin_schedule_save', 'admin_schedule_delete']);
const ACTIONS = new Set(['schedule_list', 'schedule_live', 'admin_schedule_list', ...SCHEDULE_WRITES]);
const FIELDS = 'id,title,description,location,kind,category,status,published,starts_at,ends_at,updated_at';
const CATEGORIES = new Set(['work', 'school', 'travel']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE_SIZE = 200;

// Require an explicit zone and whole seconds; reject normalized invalid dates (e.g. Feb 30).
function instant(value) {
  if (typeof value !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.000)?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!m || +m[1] < 1970 || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[4] > 23 || +m[5] > 59 || +m[6] > 59) return null;
  if (+m[3] > new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate()) return null;
  if (m[7] !== 'Z' && (+m[7].slice(1, 3) > 14 || +m[7].slice(4) > 59 || (+m[7].slice(1, 3) === 14 && +m[7].slice(4) !== 0))) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export async function handleSchedule({ type, params, req, res, db, userId, isAdmin, json, fail, audit }) {
  if (!ACTIONS.has(type)) return false;
  const reject = (code, message, error) => { fail(res, code, message, { error }); return true; };
  if (!userId) return reject(401, 'ログインが必要です。', 'unauthorized');
  const adminAction = type.startsWith('admin_');
  if (adminAction && !isAdmin) return reject(403, '管理者権限が必要です。', 'forbidden');
  if (SCHEDULE_WRITES.has(type) && req.method !== 'POST') return reject(405, 'POST required.', 'method_not_allowed');
  const bad = () => reject(400, '予定の入力内容を確認してください。開始・終了はタイムゾーン付きの秒単位で指定してください。', 'invalid_input');
  const unavailable = () => reject(503, '予定を取得・保存できませんでした。時間をおいて再試行してください。', 'schedule_unavailable');
  try {
    if (!SCHEDULE_WRITES.has(type)) {
      const rawOffset = params.offset === undefined ? 0 : params.offset;
      const offset = typeof rawOffset === 'string' && /^\d+$/.test(rawOffset) ? Number(rawOffset) : rawOffset;
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000) return bad();
      let query = db.from('schedule_items').select(FIELDS);
      if (!adminAction) query = query.eq('published', true);
      if (type === 'schedule_live') {
        const now = new Date().toISOString();
        query = query.eq('status', 'open').lte('starts_at', now).gt('ends_at', now);
      } else {
        const from = instant(params.from), to = instant(params.to);
        if (from === null || to === null || to <= from || to - from > 42 * 86400000) return bad();
        query = query.lt('starts_at', new Date(to).toISOString()).gt('ends_at', new Date(from).toISOString());
      }
      const { data, error } = await query.order('starts_at').order('id').range(offset, offset + PAGE_SIZE);
      if (error) return unavailable();
      json(res, 200, { success: true, items: (data || []).slice(0, PAGE_SIZE), hasMore: (data || []).length > PAGE_SIZE, nextOffset: offset + PAGE_SIZE });
      return true;
    }
    const id = params.id;
    if (id !== undefined && (typeof id !== 'string' || !UUID.test(id))) return bad();
    // Use the exact DB revision string (microseconds allowed) for optimistic concurrency.
    if (id && (typeof params.updatedAt !== 'string' || !/^\d{4}-\d\d-\d\dT/.test(params.updatedAt) || !Number.isFinite(Date.parse(params.updatedAt)))) return bad();
    if (type === 'admin_schedule_delete') {
      if (!id) return bad();
      const { data, error } = await db.from('schedule_items').delete().eq('id', id).eq('updated_at', params.updatedAt).select('id').maybeSingle();
      if (error) return unavailable();
      if (!data) return reject(409, '予定が更新または削除されています。一覧を再読み込みしてください。', 'conflict');
      await audit?.(userId, type, id);
      json(res, 200, { success: true });
      return true;
    }
    const p = params.item;
    if (!p || typeof p !== 'object' || Array.isArray(p)) return bad();
    const hasCategory = Object.hasOwn(p, 'category');
    if (hasCategory && p.category !== null && !CATEGORIES.has(p.category)) return bad();
    const starts = instant(p.starts_at), ends = instant(p.ends_at);
    if (typeof p.title !== 'string' || !p.title.trim() || p.title.trim().length > 200 ||
        typeof p.description !== 'string' || p.description.length > 5000 ||
        typeof p.location !== 'string' || p.location.length > 200 ||
        !['event', 'todo'].includes(p.kind) || !['open', 'completed', 'cancelled'].includes(p.status) ||
        typeof p.published !== 'boolean' || starts === null || ends === null || ends <= starts) return bad();
    const payload = { title: p.title.trim(), description: p.description.trim(), location: p.location.trim(),
      kind: p.kind, status: p.status, published: p.published,
      starts_at: new Date(starts).toISOString(), ends_at: new Date(ends).toISOString() };
    // Older editors omit this field; preserve the stored category in that case.
    if (hasCategory) payload.category = p.category;
    const query = id
      ? db.from('schedule_items').update(payload).eq('id', id).eq('updated_at', params.updatedAt)
      : db.from('schedule_items').insert([{ ...payload, created_by: userId }]);
    const { data, error } = await query.select(FIELDS).maybeSingle();
    if (error) return unavailable();
    if (!data) return reject(409, '予定が更新または削除されています。一覧を再読み込みしてください。', 'conflict');
    await audit?.(userId, type, data.id, { kind: payload.kind, published: payload.published });
    json(res, 200, { success: true, item: data });
    return true;
  } catch { return unavailable(); }
}
