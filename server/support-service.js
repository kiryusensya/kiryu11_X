// Support data is scoped to the user ID verified by proxy.js, never a client-supplied ID.
export const SUPPORT_WRITES = new Set(['support_create_ticket', 'support_reply', 'support_set_status']);
const ACTIONS = new Set(['support_account', 'support_searches', 'support_redemptions', 'support_tickets', 'support_ticket', ...SUPPORT_WRITES]);
const STATES = new Set(['open', 'in_progress', 'waiting_user', 'resolved', 'closed']);
const CATEGORIES = new Set(['account', 'code', 'points', 'technical', 'other']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TICKET_FIELDS = 'id,user_id,subject,category,error_code,status,created_at,updated_at';
const text = value => typeof value === 'string' ? value.trim() : '';
const pageSize = 20;
const pageOf = value => value === undefined ? 0 : Number(value);
const pageValid = value => Number.isSafeInteger(value) && value >= 0 && value <= 50000;
const unavailable = (res, fail) => fail(res, 503, 'Support storage is unavailable.', { error: 'support_unavailable' });

async function withOwnerIdentifiers(db, tickets) {
  if (!tickets?.length) return [];
  const ids = [...new Set(tickets.map(ticket => ticket.user_id))];
  const { data, error } = await db.from('users').select('id,email').in('id', ids);
  if (error) throw new Error('Support owner lookup unavailable.');
  const identifiers = new Map((data || []).map(user => [user.id, user.email]));
  return tickets.map(ticket => ({ ...ticket, identifier: identifiers.get(ticket.user_id) || null }));
}

export async function recordSupportSearch(db, userId, code, lang, found, message) {
  if (!userId) return true;
  try {
    const { error } = await db.from('support_search_history').insert([{
      user_id: userId, code, language: ['ja', 'en', 'zh', 'zh-TW', 'ko', 'ru'].includes(lang) ? lang : 'ja',
      found, result_message: String(message || '').slice(0, 5000)
    }]);
    if (error) console.error('Support search history was not saved:', error.code || 'database_error');
    return !error;
  } catch { console.error('Support search history was not saved.'); return false; }
}

export async function handleSupport({ type, params, req, res, db, userId, isAdmin, json, fail, suffix, tierLabel }) {
  if (!ACTIONS.has(type)) return false;
  if (!userId) { fail(res, 401, 'Login required.', { error: 'unauthorized' }); return true; }
  const staff = params.staff === true;
  if (staff && !isAdmin) { fail(res, 403, 'Administrator access required.', { error: 'forbidden' }); return true; }
  if (SUPPORT_WRITES.has(type) && req.method !== 'POST') { fail(res, 405, 'POST required.'); return true; }
  const page = pageOf(params.page);
  if (!pageValid(page)) { fail(res, 400, 'Invalid page.', { error: 'invalid_input' }); return true; }
  const offset = page * pageSize;
  const sendPage = (rows, key, total) => json(res, 200, { success: true, [key]: (rows || []).slice(0, pageSize), page, hasMore: (rows || []).length > pageSize, ...(total == null ? {} : { total }) });
  const bad = () => fail(res, 400, 'Invalid support request.', { error: 'invalid_input' });
  try {
    if (type === 'support_account') {
      const { data: user, error } = await db.from('users').select('id,email,points,app_tier,is_admin,banned_until').eq('id', userId).maybeSingle();
      if (error) unavailable(res, fail);
      else if (!user) fail(res, 401, 'Login required.', { error: 'unauthorized' });
      else json(res, 200, { success: true, account: { id: user.id, identifier: user.email, points: Number(user.points) || 0, tier: tierLabel(user.app_tier, user.is_admin), isAdmin: user.is_admin === true, bannedUntil: user.banned_until || null, isBanned: Boolean(user.banned_until && new Date(user.banned_until).getTime() > Date.now() && !user.is_admin) } });
      return true;
    }
    if (type === 'support_searches') {
      const { data, error, count } = await db.from('support_search_history').select('id,code,language,found,result_message,created_at', { count: 'exact' }).eq('user_id', userId).order('created_at', { ascending: false }).order('id', { ascending: false }).range(offset, offset + pageSize);
      if (error) unavailable(res, fail); else sendPage(data, 'searches', count);
      return true;
    }
    if (type === 'support_redemptions') {
      const { data, error, count } = await db.from('histories').select('code_id,created_at,codes(アクティベーションコード,content_id,contents(*))', { count: 'exact' }).eq('user_id', userId).order('created_at', { ascending: false }).order('code_id', { ascending: false }).range(offset, offset + pageSize);
      if (error) unavailable(res, fail);
      else {
        // Return display fields only: never expose download URLs or other codes from the catalog.
        const rows = (data || []).map(row => {
          const code = row.codes || {}, content = code.contents || {};
          const release = content['解禁時間'] || null, expiry = content['有効時間'] || null;
          return { id: String(row.code_id) + ':' + row.created_at, date: row.created_at, code: code['アクティベーションコード'] || '', contentId: code.content_id || null,
            title: content[`タイトル(${suffix})`] || content['タイトル(jp)'] || '', description: content[`詳細(${suffix})`] || content['詳細(jp)'] || '',
            message: content[`メッセージ(${suffix})`] || content['メッセージ(jp)'] || '', release, expiry,
            state: expiry && new Date(expiry).getTime() <= Date.now() ? 'expired' : release && new Date(release).getTime() > Date.now() ? 'locked' : 'available' };
        });
        sendPage(rows, 'redemptions', count);
      }
      return true;
    }
    if (type === 'support_tickets') {
      let query = db.from('support_tickets').select(TICKET_FIELDS, { count: 'exact' });
      if (!staff) query = query.eq('user_id', userId);
      if (params.status) {
        if (!STATES.has(params.status)) { bad(); return true; }
        query = query.eq('status', params.status);
      }
      const { data, error, count } = await query.order('updated_at', { ascending: false }).order('id', { ascending: false }).range(offset, offset + pageSize);
      if (error) unavailable(res, fail); else sendPage(staff ? await withOwnerIdentifiers(db, data) : data, 'tickets', count);
      return true;
    }
    if (type === 'support_create_ticket') {
      const subject = text(params.subject), message = text(params.message), category = text(params.category), errorCode = text(params.errorCode);
      if (!subject || subject.length > 120 || !message || message.length > 5000 || !CATEGORIES.has(category) || !UUID.test(text(params.requestId)) || (errorCode && !/^[A-Za-z0-9_.:-]{1,100}$/.test(errorCode))) { bad(); return true; }
      const { data, error } = await db.rpc('support_create_ticket', { p_user_id: userId, p_request_id: params.requestId, p_subject: subject, p_category: category, p_error_code: errorCode || null, p_body: message });
      if (error) rpcError(error, res, fail); else json(res, 200, { success: true, ticket: data });
      return true;
    }
    const ticketId = text(params.ticketId);
    if (!UUID.test(ticketId)) { bad(); return true; }
    // Do not reveal whether another user's ticket exists.
    let query = db.from('support_tickets').select(TICKET_FIELDS).eq('id', ticketId);
    if (!staff) query = query.eq('user_id', userId);
    const { data: ticket, error: ticketError } = await query.maybeSingle();
    if (ticketError) { unavailable(res, fail); return true; }
    if (!ticket) { fail(res, 404, 'Ticket not found.', { error: 'not_found' }); return true; }
    if (type === 'support_ticket') {
      const { data, error } = await db.from('support_ticket_messages').select('id,author_role,body,created_at').eq('ticket_id', ticketId).order('created_at', { ascending: true }).order('id', { ascending: true }).range(offset, offset + pageSize);
      if (error) unavailable(res, fail); else json(res, 200, { success: true, ticket: staff ? (await withOwnerIdentifiers(db, [ticket]))[0] : ticket, messages: (data || []).slice(0, pageSize), page, hasMore: (data || []).length > pageSize });
      return true;
    }
    if (type === 'support_reply') {
      const body = text(params.message);
      if (!body || body.length > 5000 || !UUID.test(text(params.requestId))) { bad(); return true; }
      const { data, error } = await db.rpc('support_add_reply', { p_ticket_id: ticketId, p_user_id: userId, p_request_id: params.requestId, p_body: body, p_staff: staff });
      if (error) rpcError(error, res, fail); else json(res, 200, { success: true, ticket: data });
      return true;
    }
    if (type === 'support_set_status') {
      const status = text(params.status);
      if (!STATES.has(status) || (!staff && !['open', 'closed'].includes(status))) { bad(); return true; }
      const { data, error } = await db.rpc('support_change_status', { p_ticket_id: ticketId, p_user_id: userId, p_status: status, p_staff: staff });
      if (error) rpcError(error, res, fail); else json(res, 200, { success: true, ticket: data });
      return true;
    }
  } catch { unavailable(res, fail); return true; }
  return false;
}

function rpcError(error, res, fail) {
  if (error.code === 'P0001') return fail(res, 429, 'Too many support requests.', { error: 'support_rate_limit' });
  if (error.code === 'P0002') return fail(res, 404, 'Ticket not found.', { error: 'not_found' });
  if (error.code === '22023') return fail(res, 400, 'Invalid support request.', { error: 'invalid_input' });
  if (error.code === '55000') return fail(res, 409, 'Reopen the ticket before replying.', { error: 'ticket_closed' });
  return unavailable(res, fail);
}
