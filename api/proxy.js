import { createClient } from '@supabase/supabase-js';
import { handleSupport, recordSupportSearch, SUPPORT_WRITES } from '../server/support-service.js';
import { createAddonService } from '../server/content-addons.js';
import { handleSchedule, SCHEDULE_WRITES } from '../server/schedule-service.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
/*
 * Vercel serverless API proxy for the kiryu11 dashboard and client application.
 * Required environment variables:
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET
 * Optional environment variables:
 *   APP_TIER=enterprise|standard (defaults to enterprise, preserving the existing app)
 *   APP_ORIGIN=https://your-app.example
 *   CORS_ALLOWED_ORIGINS=https://a.example,https://b.example
 *   COOKIE_SAME_SITE=Lax|None|Strict (None requires HTTPS)
 *
 * Existing Supabase tables/columns used by this file are retained.
 */

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const JWT_SECRET = process.env.JWT_SECRET;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !JWT_SECRET) {
  throw new Error('FATAL ERROR: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET are required.');
}
if (JWT_SECRET.length < 32) console.warn('JWT_SECRET should be at least 32 characters for production security.');

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { headers: { 'X-Client-Info': 'kiryu11-api-proxy' } }
});

const SESSION_COOKIE = 'user_session_token';
const ADMIN_SESSION_COOKIE = 'admin_token';
const ADMIN_UI_COOKIE = 'admin_logged_in';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const MAX_BODY_BYTES = 1024 * 1024;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 100;
const RATE_LIMIT_MAX_KEYS = 20_000;
const requestCounts = new Map();
let lastRateLimitSweep = Date.now();
const APP_TIER = String(process.env.APP_TIER || 'enterprise').trim().toLowerCase() === 'standard'
  ? 'standard'
  : 'enterprise';
const COOKIE_SAME_SITE = String(process.env.COOKIE_SAME_SITE || 'Lax').trim();
const VALID_SAME_SITE = new Set(['Lax', 'Strict', 'None']);
if (!VALID_SAME_SITE.has(COOKIE_SAME_SITE)) {
  throw new Error('COOKIE_SAME_SITE must be Lax, Strict, or None.');
}
if (COOKIE_SAME_SITE === 'None' && !IS_PRODUCTION) {
  throw new Error('COOKIE_SAME_SITE=None requires NODE_ENV=production (Secure cookies).');
}

const DEFAULT_ALLOWED_ORIGINS = [
  'https://kiryu11.vercel.app',
  'https://kiryu11-x.vercel.app',
  'http://localhost:3000'
];
const ALLOWED_ORIGINS = new Set([
  ...DEFAULT_ALLOWED_ORIGINS,
  process.env.APP_ORIGIN,
  ...(process.env.CORS_ALLOWED_ORIGINS || '').split(',')
].map(value => String(value || '').trim().replace(/\/$/, '')).filter(Boolean));

const json = (res, status, payload) => res.status(status).json({
  ...(payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : { data: payload }),
  serverTime: Date.now()
});
const fail = (res, status, message, extra = {}) => json(res, status, { success: false, message, ...extra });
const asString = (value, max = 500) => (typeof value === 'string' || typeof value === 'number')
  ? String(value).trim().slice(0, max)
  : '';
const normalizeTier = value => {
  const tier = asString(value, 40).toLowerCase();
  if (['x', 'enterprise', 'professional'].includes(tier)) return 'enterprise';
  if (['all', 'any'].includes(tier)) return 'all';
  return 'standard';
};
const accountTypeLabel = (tier, isAdmin = false) => isAdmin
  ? 'Enforcement Administrator'
  : (normalizeTier(tier) === 'enterprise' ? 'X' : 'S');
const isTruthy = value => value === true || ['true', '1', 'yes'].includes(String(value ?? '').trim().toLowerCase());
const isFiniteDate = value => {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
};
const languageSuffix = value => ({
  ja: 'jp', jp: 'jp', en: 'en', zh: 'zh', 'zh-CN': 'zh', 'zh-TW': 'zh-TW', ko: 'ko', ru: 'ru'
}[asString(value, 12)] || 'jp');

function accountHistoryEntry(row, suffix) {
  const code = row.codes || {};
  const content = code.contents || {};
  return {
    title: content[`タイトル(${suffix})`] || content['タイトル(jp)'] || '',
    code: code['アクティベーションコード'] || '',
    icon: content['アイコン'] || 'package-check',
    imageUrl: content.Imag_Url || null,
    date: row.created_at
  };
}

function addOnHistoryEntry(row, suffix) {
  const entry = accountHistoryEntry(row, suffix);
  const purchased = /^STORE-BUY-/i.test(entry.code);
  return {
    contentId: row.codes?.contents?.id ?? null,
    title: entry.title,
    action: purchased ? 'purchase' : 'redeem',
    code: purchased ? null : entry.code,
    date: entry.date
  };
}

function parseCookies(header = '') {
  const result = {};
  for (const part of String(header).split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const name = part.slice(0, index).trim();
    const raw = part.slice(index + 1).trim();
    if (!name) continue;
    try { result[name] = decodeURIComponent(raw); } catch { result[name] = raw; }
  }
  return result;
}

function makeCookie(name, value, maxAge, { httpOnly = true } = {}) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    `Max-Age=${Math.max(0, Math.floor(maxAge))}`,
    `SameSite=${COOKIE_SAME_SITE}`
  ];
  if (IS_PRODUCTION) parts.push('Secure');
  if (httpOnly) parts.push('HttpOnly');
  return parts.join('; ');
}

function clearSessionCookies(res) {
  res.setHeader('Set-Cookie', [
    makeCookie(SESSION_COOKIE, '', 0),
    makeCookie(ADMIN_SESSION_COOKIE, '', 0),
    makeCookie(ADMIN_UI_COOKIE, '', 0, { httpOnly: false })
  ]);
}

function clientIp(req) {
  const realIp = asString(req.headers['x-real-ip'], 100);
  if (realIp) return realIp;
  const forwarded = asString(req.headers['x-forwarded-for'], 500);
  if (forwarded) return forwarded.split(',')[0].trim().slice(0, 100);
  return asString(req.socket?.remoteAddress, 100) || 'unknown';
}

function checkRateLimit(key, now = Date.now()) {
  if (now - lastRateLimitSweep > RATE_LIMIT_WINDOW_MS) {
    for (const [candidate, value] of requestCounts) {
      if (now - value.start > RATE_LIMIT_WINDOW_MS) requestCounts.delete(candidate);
    }
    lastRateLimitSweep = now;
  }
  let entry = requestCounts.get(key);
  if (!entry || now - entry.start >= RATE_LIMIT_WINDOW_MS) {
    if (requestCounts.size >= RATE_LIMIT_MAX_KEYS) {
      const oldestKey = requestCounts.keys().next().value;
      if (oldestKey !== undefined) requestCounts.delete(oldestKey);
    }
    entry = { count: 0, start: now };
    requestCounts.set(key, entry);
  }
  entry.count += 1;
  return { allowed: entry.count <= RATE_LIMIT_MAX, retryAfter: Math.max(1, Math.ceil((entry.start + RATE_LIMIT_WINDOW_MS - now) / 1000)) };
}

function getParams(req) {
  if (req.method === 'GET') return req.query && typeof req.query === 'object' ? req.query : {};
  if (req.method !== 'POST') return null;
  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body, 'utf8') > MAX_BODY_BYTES) throw Object.assign(new Error('Request body is too large.'), { status: 413 });
    try { return JSON.parse(req.body); } catch { throw Object.assign(new Error('Invalid JSON body.'), { status: 400 }); }
  }
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    if (Buffer.byteLength(JSON.stringify(req.body), 'utf8') > MAX_BODY_BYTES) throw Object.assign(new Error('Request body is too large.'), { status: 413 });
    return req.body;
  }
  if (req.body == null) return {};
  throw Object.assign(new Error('A JSON object is required.'), { status: 400 });
}

function requestOriginAllowed(origin) {
  if (!origin) return false;
  try { return ALLOWED_ORIGINS.has(new URL(origin).origin.replace(/\/$/, '')); } catch { return false; }
}

function setCommonHeaders(req, res) {
  const origin = asString(req.headers.origin, 500);
  res.setHeader('Vary', 'Origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Max-Age', '600');
  if (requestOriginAllowed(origin)) res.setHeader('Access-Control-Allow-Origin', new URL(origin).origin);
  return { origin, allowed: !origin || requestOriginAllowed(origin) };
}

function isPrivateIp(address) {
  if (isIP(address) === 4) {
    const octets = address.split('.').map(Number);
    const [a, b] = octets;
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19 || b === 51)) ||
      (a === 203 && b === 0) || a >= 224;
  }
  const normalized = address.toLowerCase().split('%')[0];
  if (normalized === '::' || normalized === '::1' || normalized.startsWith('fc') || normalized.startsWith('fd') || normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) return true;
  if (normalized.startsWith('::ffff:')) return isPrivateIp(normalized.slice(7));
  return false;
}

async function assertSafeHttpsUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Invalid URL.'); }
  if (url.protocol !== 'https:' || url.username || url.password || !url.hostname || url.port && url.port !== '443') {
    throw new Error('Only public HTTPS URLs are allowed.');
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Private network URLs are not allowed.');
  }
  const ipVersion = isIP(host);
  if (ipVersion) {
    if (isPrivateIp(host)) throw new Error('Private network URLs are not allowed.');
    return url;
  }
  const records = await lookup(host, { all: true, verbatim: true });
  if (!records.length || records.some(record => isPrivateIp(record.address))) {
    throw new Error('URL host does not resolve to a public address.');
  }
  return url;
}

function actionUrlEntries(rawValue) {
  if (!rawValue) return [];
  const value = String(rawValue).trim();
  if (!value) return [];
  if (value.startsWith('[')) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.map((item, index) => ({
        index,
        url: typeof item === 'string' ? item : asString(item?.url, 4000),
        metadata: typeof item === 'object' && item ? item : {}
      })).filter(item => item.url) : [];
    } catch { return []; }
  }
  return [{ index: 0, url: value, metadata: {} }];
}

function isDedicatedVideoUrl(value) {
  try {
    const path = new URL(value).pathname.toLowerCase();
    return /\.(mp4|m4v|webm|ogv|mov|mpeg|mpg)$/.test(path);
  } catch { return false; }
}

function maskActionUrl(rawValue) {
  const entries = actionUrlEntries(rawValue);
  if (!entries.length) return null;
  return JSON.stringify(entries.map(entry => {
    let isYouTube = false;
    try {
      const url = new URL(entry.url);
      isYouTube = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be'].includes(url.hostname.toLowerCase());
    } catch {}
    return {
      ...entry.metadata,
      mediaType: isDedicatedVideoUrl(entry.url) ? 'video' : (entry.metadata?.mediaType || null),
      url: isYouTube ? entry.url : `__MASKED_URL__:${entry.index}`
    };
  }));
}

function getYoutubeEmbedUrl(rawValue) {
  try {
    const url = new URL(rawValue);
    const host = url.hostname.toLowerCase();
    let videoId = '';
    if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host) && url.pathname === '/watch') videoId = url.searchParams.get('v') || '';
    else if (['youtu.be', 'www.youtu.be'].includes(host)) videoId = url.pathname.split('/').filter(Boolean)[0] || '';
    if (!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) return null;
    return `https://www.youtube.com/embed/${videoId}?rel=0`;
  } catch { return null; }
}

async function writeAudit(adminId, actionType, target, details = {}) {
  if (!adminId) return;
  try {
    await supabase.from('admin_audit_logs').insert([{
      admin_id: adminId,
      action_type: asString(actionType, 100),
      target_user: target == null ? null : asString(target, 255),
      details
    }]);
  } catch (error) {
    console.error('Audit log write failed:', error?.message || error);
  }
}

async function lookupUser(identifier, columns = '*') {
  const key = asString(identifier, 255);
  if (!key) return { data: null, error: null };
  // UUID-looking IDs are accepted for compatibility; otherwise the dashboard uses email/user ID.
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)) {
    const byId = await supabase.from('users').select(columns).eq('id', key).maybeSingle();
    if (byId.data || byId.error) return byId;
  }
  return supabase.from('users').select(columns).eq('email', key).maybeSingle();
}

async function updateUserByIdentifier(identifier, patch, returning = 'id,email') {
  const key = asString(identifier, 255);
  if (!key) return { data: null, error: new Error('User identifier is required.') };
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)) {
    return supabase.from('users').update(patch).eq('id', key).select(returning).maybeSingle();
  }
  return supabase.from('users').update(patch).eq('email', key).select(returning).maybeSingle();
}

const CONTENT_FIELDS = new Set([
  'target_tier', 'show/ hide', '価格', '解禁時間', '有効時間', 'アイコン', '重複',
  'Action_url', 'Imag_Url', 'is_rare', 'parent_content_id', 'included_addon_ids',
  ...['ボタン', 'ダウンロード', 'バンドル', 'メッセージ', 'タイトル', '詳細'].flatMap(field =>
    ['jp', 'en', 'zh', 'zh-TW', 'ko', 'ru'].map(language => `${field}(${language})`))
]);
function getContentDownloadLabel(content, suffix) {
  return asString(content?.[`ダウンロード(${suffix})`], 200) ||
    asString(content?.['ダウンロード(jp)'], 200) || '';
}

function sanitizeContentPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const clean = {};
  for (const [key, value] of Object.entries(payload)) {
    if (key === 'id') {
      const id = Number(value);
      if (!Number.isSafeInteger(id) || id < 1) return null;
      clean.id = id;
    } else if (key === 'included_addon_ids') {
      if (!Array.isArray(value) || value.length > 50 || value.some(id => typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) || new Set(value).size !== value.length) return null;
      clean.included_addon_ids = value;
    } else if (key === 'parent_content_id') {
      const parent = value === null || value === '' ? null : Number(value);
      if (parent !== null && (!Number.isSafeInteger(parent) || parent < 0)) return null;
      clean.parent_content_id = parent || null;
    } else if (CONTENT_FIELDS.has(key)) {
      if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) clean[key] = value;
    }
  }
  return clean;
}

async function getDownloadSize(startUrl) {
  let current = startUrl;
  const signal = AbortSignal.timeout(6_000);
  for (let redirectCount = 0; redirectCount <= 4; redirectCount++) {
    const safeUrl = await assertSafeHttpsUrl(current);
    const response = await fetch(safeUrl, {
      method: 'HEAD', redirect: 'manual', signal,
      headers: { 'Accept-Encoding': 'identity' }
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location || redirectCount === 4) return null;
      current = new URL(location, safeUrl).toString();
      continue;
    }
    const length = response.headers.get('content-length');
    if (!response.ok || !length || !/^\d+$/.test(length)) return null;
    const bytes = Number(length);
    return Number.isSafeInteger(bytes) && bytes >= 0 ? bytes : null;
  }
  return null;
}

async function sendDownload(res, startUrl) {
  let current = startUrl;
  for (let redirectCount = 0; redirectCount <= 4; redirectCount++) {
    const safeUrl = await assertSafeHttpsUrl(current);
    const response = await fetch(safeUrl, { redirect: 'manual', signal: AbortSignal.timeout(30_000) });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location || redirectCount === 4) return fail(res, 502, 'Too many or invalid download redirects.');
      current = new URL(location, safeUrl).toString();
      continue;
    }
    if (!response.ok) return fail(res, response.status, `File fetch failed (${response.status}).`);
    const contentType = response.headers.get('content-type');
    const disposition = response.headers.get('content-disposition');
    if (contentType && /^[\w.+-]+\/[\w.+-]+(?:\s*;.*)?$/.test(contentType)) res.setHeader('Content-Type', contentType);
    if (disposition && !/[\r\n]/.test(disposition)) res.setHeader('Content-Disposition', disposition);
    else res.setHeader('Content-Disposition', 'attachment');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!response.body) return res.status(200).end();
    await pipeline(Readable.fromWeb(response.body), res);
    return undefined;
  }
}

async function streamDedicatedVideo(req, res, startUrl) {
  if (!isDedicatedVideoUrl(startUrl)) return fail(res, 415, 'Only supported video files can be streamed.');
  const range = asString(req.headers.range, 100);
  if (range && !/^bytes=\d*-\d*$/.test(range)) return fail(res, 416, 'Invalid byte range.');

  let current = startUrl;
  for (let redirectCount = 0; redirectCount <= 4; redirectCount++) {
    const safeUrl = await assertSafeHttpsUrl(current);
    const headers = {};
    if (range) headers.Range = range;
    const upstream = await fetch(safeUrl, {
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(60_000)
    });

    if ([301, 302, 303, 307, 308].includes(upstream.status)) {
      const location = upstream.headers.get('location');
      await upstream.body?.cancel().catch(() => {});
      if (!location || redirectCount === 4) return fail(res, 502, 'Invalid video redirect.');
      current = new URL(location, safeUrl).toString();
      continue;
    }

    res.setHeader('Cache-Control', 'private, no-store, no-cache, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline; filename="video"');
    res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
    for (const header of ['content-length', 'content-range']) {
      const value = upstream.headers.get(header);
      if (value && !/[\r\n]/.test(value)) res.setHeader(header, value);
    }

    if (upstream.status === 416) {
      await upstream.body?.cancel().catch(() => {});
      return res.status(416).end();
    }
    if (![200, 206].includes(upstream.status)) {
      await upstream.body?.cancel().catch(() => {});
      return fail(res, 502, 'Video source is unavailable.');
    }

    const upstreamType = (upstream.headers.get('content-type') || '').split(';', 1)[0].trim().toLowerCase();
    const extension = new URL(startUrl).pathname.toLowerCase().split('.').pop();
    const inferredTypes = {
      mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm',
      ogv: 'video/ogg', mov: 'video/quicktime', mpeg: 'video/mpeg', mpg: 'video/mpeg'
    };
    const contentType = upstreamType.startsWith('video/')
      ? upstreamType
      : (upstreamType === 'application/octet-stream' ? inferredTypes[extension] : null);
    if (!contentType) {
      await upstream.body?.cancel().catch(() => {});
      return fail(res, 415, 'The source is not a supported video file.');
    }
    res.setHeader('Content-Type', contentType);
    if (!upstream.body) return res.status(upstream.status).end();
    res.status(upstream.status);
    try {
      await pipeline(Readable.fromWeb(upstream.body), res);
    } catch (error) {
      if (!res.headersSent) throw error;
      res.destroy(error);
    }
    return undefined;
  }
}

const addons = createAddonService({ db: supabase, maskActionUrl, actionUrlEntries, languageSuffix });
async function getActionUrlForOwnedCode(userId, codeOrContentId, targetToken = '', preferYoutube = false) {
  return addons.authorizeDownload(userId, codeOrContentId, targetToken, preferYoutube);
}

async function claimUnusedCode(codeRow) {
  // Returns { claimed, error }. `error` is set ONLY for real database failures,
  // so callers can tell "already used" apart from "could not check".
  const isUnusedValue = value => value == null || !isTruthy(value);

  // 1) Atomic claim: update only if the row still holds the exact value we read.
  let query = supabase.from('codes').update({ 'USED?': true }).eq('id', codeRow.id);
  query = codeRow['USED?'] == null ? query.is('USED?', null) : query.eq('USED?', codeRow['USED?']);
  const { data, error } = await query.select('id');
  if (!error) return { claimed: Array.isArray(data) && data.length > 0, error: null };

  // 2) The filter itself failed (e.g. column type mismatch). Do not report "used":
  //    log the real reason and fall back to a re-read + conditional update.
  console.error('claimUnusedCode atomic update failed:', error.message || error);
  const { data: fresh, error: readError } = await supabase.from('codes').select('"USED?"').eq('id', codeRow.id).maybeSingle();
  if (readError || !fresh) return { claimed: false, error: readError || new Error('code row not found') };
  if (!isUnusedValue(fresh['USED?'])) return { claimed: false, error: null };
  const { data: fallback, error: fallbackError } = await supabase.from('codes').update({ 'USED?': true }).eq('id', codeRow.id).select('id');
  if (fallbackError) {
    console.error('claimUnusedCode fallback failed:', fallbackError.message || fallbackError);
    return { claimed: false, error: fallbackError };
  }
  return { claimed: Array.isArray(fallback) && fallback.length > 0, error: null };
}

async function handleAdmin(type, params, res, authUserId) {
  const badRequest = message => fail(res, 200, message);
  const target = params.targetEmail || params.targetUser || params.userId || params.email;

  if (type === 'admin_verify') return json(res, 200, { success: true });

  if (type === 'admin_get_access_logs') {
    const limit = Math.min(500, Math.max(1, Number.parseInt(params.limit, 10) || 100));
    const { data, error } = await supabase.from('access_logs')
      .select('id, created_at, ip_address, action_type, user_agent, target_code, user_id, app_tier')
      .neq('action_type', 'admin_get_access_logs').order('created_at', { ascending: false }).limit(limit);
    if (error) return fail(res, 200, 'ログの取得に失敗しました。');
    const logs = (data || []).map(row => ({
      id: row.id,
      date: new Date(row.created_at).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' }),
      ip: row.ip_address,
      type: row.action_type,
      code: row.target_code || '-',
      email: row.user_id ? `ID: ${String(row.user_id).slice(0, 8)}...` : '未ログイン (GUEST)',
      userAgent: row.user_agent,
      appTier: row.app_tier || '不明'
    }));
    return json(res, 200, { success: true, logs });
  }

  if (['admin_list_users', 'admin_get_users'].includes(type)) {
    const { data, error } = await supabase.from('users')
      .select('id, email, points, app_tier, is_admin, banned_until')
      .order('email', { ascending: true }).limit(1000);
    if (error) return fail(res, 200, 'ユーザー一覧の取得に失敗しました。');
    const users = (data || []).map(user => ({
      id: user.id,
      userId: user.email,
      email: user.email,
      points: Number(user.points) || 0,
      tier: normalizeTier(user.app_tier),
      accountType: accountTypeLabel(user.app_tier, user.is_admin === true),
      isAdmin: user.is_admin === true,
      bannedUntil: user.banned_until || null
    }));
    return json(res, 200, { success: true, users });
  }

  if (['admin_list_codes', 'admin_get_codes', 'admin_list_redemption_codes'].includes(type)) {
    const limit = Math.min(1000, Math.max(1, Number.parseInt(params.limit, 10) || 500));
    const { data, error } = await supabase.from('codes').select('*, contents(*)')
      .order('id', { ascending: false }).limit(limit);
    if (error) return fail(res, 200, 'コード一覧の取得に失敗しました。');
    const codes = (data || []).map(row => {
      const content = row.contents || {};
      return {
        id: row.id,
        contentId: row.content_id,
        code: row['アクティベーションコード'],
        activationCode: row['アクティベーションコード'],
        title: content['タイトル(jp)'] || content['タイトル(en)'] || `Content ${row.content_id ?? ''}`.trim(),
        imageUrl: content['Imag_Url'] || content['Image_Url'] || content.image_url || '',
        targetTier: row.target_tier || content.target_tier || 'all',
        isUsed: isTruthy(row['USED?']),
        isActive: isTruthy(row['有効/無効']),
        type: row.Types || 'ONCE',
        pointPpp: Number(row['Point PPP']) || 0,
        createdAt: row.created_at || null
      };
    });
    return json(res, 200, { success: true, codes });
  }

  if (type === 'admin_create_user') {
    const email = asString(params.email || params.userId || params.targetEmail, 255);
    const password = typeof params.password === 'string' ? params.password : params.newPassword;
    const rawTier = params.target_tier ?? params.targetTier ?? params.tier ?? 'standard';
    const requestedTier = asString(rawTier, 64).toLowerCase();
    if (!email || !password) return badRequest('ユーザーIDとパスワードは必須です。');
    if (password.length < 8 || password.length > 256) return badRequest('パスワードは8〜256文字で入力してください。');
    if (['admin', 'administrator', 'enforcement administrator'].includes(requestedTier)) return fail(res, 403, '管理者権限はこの操作では付与できません。');
    if (!['standard', 's', 'enterprise', 'x', 'professional'].includes(requestedTier)) return badRequest('アカウント種別が不正です。');
    const appTier = normalizeTier(rawTier);
    const { data: existing, error: checkError } = await supabase.from('users').select('id').eq('email', email).maybeSingle();
    if (checkError) return fail(res, 500, 'ユーザーの確認に失敗しました。');
    if (existing) return badRequest('そのIDは既に存在します。');
    const passwordHash = await bcrypt.hash(password, 12);
    const { data: created, error } = await supabase.from('users').insert([{
      email, password: passwordHash, points: 0, needs_password_change: true, app_tier: appTier
    }]).select('id').single();
    if (error) return fail(res, 200, 'ユーザーを作成できませんでした。');
    await writeAudit(authUserId, 'CREATE_USER', email, { tier: appTier });
    return json(res, 200, { success: true, userId: created.id, email, message: 'OK' });
  }

  if (type === 'admin_reset_password') {
    const newPassword = typeof params.newPassword === 'string' ? params.newPassword : '';
    if (!target || !newPassword) return badRequest('対象ユーザーと新しいパスワードは必須です。');
    if (newPassword.length < 8 || newPassword.length > 256) return badRequest('パスワードは8〜256文字で入力してください。');
    const passwordHash = await bcrypt.hash(newPassword, 12);
    const { data, error } = await updateUserByIdentifier(target, { password: passwordHash, needs_password_change: true }, 'id,email');
    if (error) return fail(res, 200, 'パスワードを更新できませんでした。');
    if (!data) return badRequest('対象ユーザーが見つかりません。');
    await writeAudit(authUserId, 'RESET_PASSWORD', target, {});
    return json(res, 200, { success: true });
  }

  if (type === 'admin_ban_user') {
    const banType = asString(params.banType, 20);
    if (!target || !['temporary', 'permanent', 'none'].includes(banType)) return badRequest('対象ユーザーまたは停止種別が不正です。');
    let targetDate = null;
    if (banType === 'temporary') {
      const raw = asString(params.banUntil, 64);
      if (!raw) return badRequest('停止期限を指定してください。');
      // datetime-local has no zone. The product's existing administrative UI is Japan-time based.
      const normalized = /(?:Z|[+-]\d\d:\d\d)$/i.test(raw) ? raw : `${raw}+09:00`;
      const date = isFiniteDate(normalized);
      if (!date || date <= new Date()) return badRequest('未来の有効な停止期限を指定してください。');
      targetDate = date.toISOString();
    } else if (banType === 'permanent') {
      targetDate = '2099-12-31T23:59:59.000Z';
    }
    const { data: targetUser, error: lookupError } = await lookupUser(target, 'id,is_admin');
    if (lookupError) return fail(res, 500, '対象ユーザーを確認できませんでした。');
    if (!targetUser) return badRequest('対象ユーザーが見つかりません。');
    if (targetUser.is_admin) return fail(res, 403, '管理者アカウントは停止できません。');
    const { error } = await updateUserByIdentifier(target, { banned_until: targetDate }, 'id');
    if (error) return fail(res, 200, 'アクセス制限を更新できませんでした。');
    await writeAudit(authUserId, 'BAN_USER', target, { banType, targetDate });
    return json(res, 200, { success: true, bannedUntil: targetDate });
  }

  if (type === 'admin_search') {
    if (!target) return badRequest('対象ユーザーを指定してください。');
    const { data: user, error } = await lookupUser(target, 'id,email,points,app_tier,is_admin,banned_until');
    if (error || !user) return badRequest('ユーザーが見つかりません。');
    const { data: histories, error: historyError } = await supabase.from('histories')
      .select('created_at, codes(*, contents(*))').eq('user_id', user.id)
      .order('created_at', { ascending: false }).limit(500);
    if (historyError) return fail(res, 500, '購入・引き換え履歴を取得できませんでした。');
    const suffix = languageSuffix(params.lang);
    const history = (histories || []).map(item => {
      const code = item.codes || {};
      const content = code.contents || {};
      return {
        title: content[`タイトル(${suffix})`] || content['タイトル(jp)'] || '不明なコンテンツ',
        code: code['アクティベーションコード'] || '-',
        date: item.created_at ? new Date(item.created_at).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' }) : ''
      };
    });
    return json(res, 200, {
      success: true, userId: user.email, email: user.email, points: Number(user.points) || 0,
      tier: normalizeTier(user.app_tier), accountType: accountTypeLabel(user.app_tier, user.is_admin === true),
      isAdmin: user.is_admin === true, bannedUntil: user.banned_until || null, history
    });
  }

  if (type === 'admin_set_points') {
    const amount = Number(params.amount);
    if (!target || !Number.isSafeInteger(amount) || amount < 0 || amount > 2_000_000_000) return badRequest('対象ユーザーと0以上の有効なポイント数を指定してください。');
    const { data, error } = await updateUserByIdentifier(target, { points: amount }, 'id,email');
    if (error) return fail(res, 200, 'ポイントを更新できませんでした。');
    if (!data) return badRequest('対象ユーザーが見つかりません。');
    await writeAudit(authUserId, 'SET_POINTS', target, { amount });
    return json(res, 200, { success: true, points: amount });
  }

  if (type === 'admin_set_tier') {
    const rawTier = asString(params.targetTier ?? params.target_tier ?? params.tier, 64).toLowerCase();
    if (!target || !rawTier) return badRequest('必要なパラメータが不足しています。');
    if (['admin', 'administrator', 'enforcement administrator'].includes(rawTier)) return fail(res, 403, '管理者権限はこの操作では付与できません。');
    if (!['standard', 's', 'enterprise', 'x', 'professional'].includes(rawTier)) return badRequest('アカウント種別が不正です。');
    const tier = normalizeTier(rawTier);
    const { data: targetUser, error: lookupError } = await lookupUser(target, 'id,is_admin');
    if (lookupError) return fail(res, 500, '対象ユーザーを確認できませんでした。');
    if (!targetUser) return badRequest('ユーザーが見つかりません。');
    if (targetUser.is_admin) return fail(res, 403, '管理者アカウントの種別は変更できません。');
    const { data, error } = await updateUserByIdentifier(target, { app_tier: tier }, 'id,email');
    if (error) return fail(res, 200, 'アカウント種別を更新できませんでした。');
    if (!data) return badRequest('ユーザーが見つかりません。');
    await writeAudit(authUserId, 'SET_TIER', target, { newTier: tier });
    return json(res, 200, { success: true, tier, message: `アカウント種別を ${accountTypeLabel(tier)} に変更しました。` });
  }

  if (type === 'admin_delete_user') {
    if (!target || typeof params.adminPassword !== 'string' || !params.adminPassword) return badRequest('対象ユーザーと管理者パスワードが必要です。');
    const { data: admin, error: adminError } = await supabase.from('users').select('password,is_admin').eq('id', authUserId).maybeSingle();
    if (adminError || !admin || admin.is_admin !== true || !(await bcrypt.compare(params.adminPassword, admin.password))) {
      return fail(res, 403, '管理者パスワードが正しくありません。');
    }
    const { data: user, error: lookupError } = await lookupUser(target, 'id,email,is_admin');
    if (lookupError) return fail(res, 500, '対象ユーザーを確認できませんでした。');
    if (!user) return badRequest('ユーザーが見つかりません。');
    if (user.id === authUserId || user.is_admin) return fail(res, 403, '管理者アカウントは削除できません。');
    // Remove dependent histories first for schemas without ON DELETE CASCADE.
    const { error: historyDeleteError } = await supabase.from('histories').delete().eq('user_id', user.id);
    if (historyDeleteError) return fail(res, 200, 'ユーザー履歴を削除できませんでした。');
    const { error } = await supabase.from('users').delete().eq('id', user.id);
    if (error) return fail(res, 200, 'ユーザーを削除できませんでした。');
    await writeAudit(authUserId, 'DELETE_USER', user.email, {});
    return json(res, 200, { success: true });
  }

  if (type === 'admin_revoke_content') {
    const code = asString(params.code, 200);
    if (!target || !code) return badRequest('対象ユーザーとコードが必要です。');
    const { data: user, error: userError } = await lookupUser(target, 'id,email');
    if (userError || !user) return badRequest('ユーザーが見つかりません。');
    const { data: codeRow, error: codeError } = await supabase.from('codes').select('id').eq('アクティベーションコード', code).maybeSingle();
    if (codeError) return fail(res, 500, 'コードを確認できませんでした。');
    if (!codeRow) return badRequest('コードが見つかりません。');
    const { error } = await supabase.from('histories').delete().eq('user_id', user.id).eq('code_id', codeRow.id);
    if (error) return fail(res, 200, '引き換え履歴を削除できませんでした。');
    await writeAudit(authUserId, 'REVOKE_CONTENT', user.email, { code });
    return json(res, 200, { success: true });
  }

  if (type === 'admin_save_content') {
    const payload = sanitizeContentPayload(params.payload);
    if (!payload || Object.keys(payload).length === 0) return badRequest('有効なコンテンツデータがありません。');
    if(payload.parent_content_id != null){
      const parent=await addons.content(payload.parent_content_id);
      if(!parent || parent.parent_content_id != null || payload.id === payload.parent_content_id) return badRequest('親コンテンツIDには通常コンテンツを指定してください。');
    }
    const candidate = { ...(payload.id ? await addons.content(payload.id) : {}), ...payload };
    if (addons.isBundle(candidate)) {
      if (candidate.parent_content_id != null || !candidate['重複']) return badRequest('同梱版には通常版と同じグループIDを設定してください。');
      for (const includedId of candidate.included_addon_ids) {
        const child=await addons.content(includedId), parent=child?.parent_content_id!=null?await addons.content(child.parent_content_id):null;
        if (!child || !parent || parent.parent_content_id!=null || addons.isBundle(parent) || parent['重複']!==candidate['重複']) return badRequest('同梱IDには同じ本編グループの追加コンテンツを指定してください。');
      }
    }
    let result;
    if (payload.id) {
      const id = payload.id;
      const update = { ...payload };
      delete update.id;
      result = await supabase.from('contents').update(update).eq('id', id).select('id').maybeSingle();
    } else {
      result = await supabase.from('contents').insert([payload]).select('id').single();
    }
    if (result.error) return fail(res, 200, 'コンテンツを保存できませんでした。');
    if (!result.data) return badRequest('対象コンテンツが見つかりません。');
    await writeAudit(authUserId, 'SAVE_CONTENT', 'system', { contentId: result.data.id });
    return json(res, 200, { success: true, contentId: result.data.id });
  }

  if (type === 'admin_create_code') {
    const contentId = Number(params.contentId ?? params.content_id);
    const code = asString(params.code || params.activationCode, 100).toUpperCase();
    const codeType = asString(params.codeType || params.typeCode || 'ONCE', 20).toUpperCase();
    const points = Number(params.pointPpp ?? params.pointPPP ?? 0);
    const active = params.isActive === undefined ? true : isTruthy(params.isActive);
    const requestedTier = asString(params.targetTier || params.target_tier || 'all', 32).toLowerCase();
    if (!Number.isSafeInteger(contentId) || contentId < 1 || !code) return badRequest('有効なコンテンツIDとコードが必要です。');
    if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(code) || code.length < 6 || code.length > 100) return badRequest('コードの形式が正しくありません。');
    if (!['ONCE', 'MULTIPLE', 'MULTI', 'POINT'].includes(codeType)) return badRequest('コードタイプが不正です。');
    if (!Number.isSafeInteger(points) || points < 0) return badRequest('付与ポイントは0以上の整数で指定してください。');
    if (!['all', 'standard', 'enterprise', 's', 'x'].includes(requestedTier)) return badRequest('対象Tierが不正です。');
    const { data: content, error: contentError } = await supabase.from('contents').select('id,parent_content_id,included_addon_ids').eq('id', contentId).maybeSingle();
    if (contentError || !content) return badRequest('対象コンテンツが見つかりません。');
    if((content.parent_content_id != null || addons.isBundle(content)) && codeType === 'POINT') return badRequest('追加コンテンツ・同梱版にはPOINTコードを使用できません。');
    const { error } = await supabase.from('codes').insert([{
      content_id: contentId,
      'アクティベーションコード': code,
      Types: codeType === 'MULTI' ? 'MULTIPLE' : codeType,
      'Point PPP': points,
      '有効/無効': active,
      'USED?': false,
      target_tier: normalizeTier(requestedTier)
    }]);
    if (error) return fail(res, 200, 'コードを作成できませんでした。コードが既に存在しないか確認してください。');
    await writeAudit(authUserId, 'CREATE_CODE', 'system', { code, contentId, codeType });
    return json(res, 200, { success: true, code });
  }

  if (type === 'admin_check_code') {
    const code = asString(params.code, 100).toUpperCase();
    if (!code) return badRequest('コードを指定してください。');
    const { data: codeData, error } = await supabase.from('codes').select('*, contents(*)')
      .eq('アクティベーションコード', code).maybeSingle();
    if (error || !codeData) return badRequest('コードが見つかりません。');
    let usedTime = null;
    let usedBy = null;
    if (isTruthy(codeData['USED?'])) {
      const { data: history } = await supabase.from('histories').select('created_at, users(email)')
        .eq('code_id', codeData.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (history) {
        usedTime = history.created_at || null;
        usedBy = history.users?.email || null;
      }
    }
    const content = codeData.contents || {};
    return json(res, 200, {
      success: true,
      code: codeData['アクティベーションコード'],
      title: content['タイトル(jp)'] || content['タイトル(en)'] || '',
      isUsed: isTruthy(codeData['USED?']),
      isActive: isTruthy(codeData['有効/無効']),
      usedTime, usedBy,
      targetTier: codeData.target_tier || content.target_tier || 'all'
    });
  }

  if (type === 'admin_reset_code') {
    const code = asString(params.code, 100).toUpperCase();
    if (!code) return badRequest('コードを指定してください。');
    const { data: codeData, error: lookupError } = await supabase.from('codes').select('id').eq('アクティベーションコード', code).maybeSingle();
    if (lookupError) return fail(res, 500, 'コードを確認できませんでした。');
    if (!codeData) return badRequest('コードが見つかりません。');
    const { error: historyError } = await supabase.from('histories').delete().eq('code_id', codeData.id);
    if (historyError) return fail(res, 200, 'コードの利用履歴を削除できませんでした。');
    const { error } = await supabase.from('codes').update({ 'USED?': false }).eq('id', codeData.id);
    if (error) return fail(res, 200, 'コードをリセットできませんでした。');
    await writeAudit(authUserId, 'RESET_CODE', 'system', { code });
    return json(res, 200, { success: true });
  }

  return fail(res, 404, 'Unknown admin action.');
}

async function handler(req, res) {
  const cors = setCommonHeaders(req, res);
  if (req.method === 'OPTIONS') {
    if (!cors.allowed) return res.status(403).end();
    return res.status(204).end();
  }
  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return fail(res, 405, 'Method not allowed.');
  }
  if (!cors.allowed) return fail(res, 403, 'Origin is not allowed.');

  try {
    const params = getParams(req);
    if (!params || typeof params !== 'object' || Array.isArray(params)) return fail(res, 400, 'A JSON object is required.');
    const type = asString(params.type, 80);
    if (!type) return fail(res, 400, 'Request type is required.');
    if (req.method === 'GET' && type.startsWith('admin_') && !['admin_schedule_list', 'admin_verify', 'admin_list_users', 'admin_get_users', 'admin_list_codes', 'admin_get_codes', 'admin_get_access_logs', 'admin_check_code'].includes(type)) {
      return fail(res, 405, 'Admin changes require POST.');
    }

    const ip = clientIp(req);
    const limit = checkRateLimit(ip);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfter));
      return fail(res, 429, 'リクエストが多すぎます。しばらく待ってから再試行してください。');
    }

    // Time contains no account data and must stay available while database reads are slow.
    if (type === 'server_time') return json(res, 200, { success: true });

    const cookies = parseCookies(req.headers.cookie);
    let token = cookies[ADMIN_SESSION_COOKIE] || cookies[SESSION_COOKIE] || '';
    const authHeader = asString(req.headers.authorization, 5000);
    if (!token && /^Bearer\s+/i.test(authHeader)) token = authHeader.replace(/^Bearer\s+/i, '').trim();

    let authUserId = null;
    let isAdmin = false;
    let currentUser = null;
    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
        if (!decoded?.userId) throw new Error('Invalid token payload.');
        const { data: revoked, error: revokedError } = await supabase.from('revoked_tokens').select('id').eq('token', token).maybeSingle();
        if (revokedError) throw new Error('Session validation service unavailable.');
        if (revoked) throw new Error('Token revoked.');
        const { data: user, error: userError } = await supabase.from('users').select('id,is_admin,banned_until').eq('id', decoded.userId).maybeSingle();
        if (userError) throw new Error('User session validation failed.');
        if (!user) throw new Error('User no longer exists.');
        currentUser = user;
        authUserId = user.id;
        // The database is authoritative; never trust a stale isAdmin claim in a JWT.
        isAdmin = user.is_admin === true;
      } catch (error) {
        if (error?.message === 'Session validation service unavailable.' || error?.message === 'User session validation failed.') throw error;
        token = '';
        authUserId = null;
        currentUser = null;
        isAdmin = false;
      }
    }

    const mutationTypes = new Set([
      'register', 'change_password', 'user_logout', 'admin_logout', 'admin_create_user', 'admin_reset_password',
      'admin_ban_user', 'admin_set_points', 'admin_set_tier', 'admin_delete_user', 'admin_revoke_content',
      'admin_save_content', 'admin_create_code', 'admin_reset_code', 'purchase', 'redeem', ...SUPPORT_WRITES, ...SCHEDULE_WRITES
    ]);
    const isMutation = mutationTypes.has(type) || (type === 'check' && asString(params.mode, 20).toLowerCase() === 'redeem');
    if (isMutation && req.method !== 'POST') return fail(res, 405, 'This action requires POST.');
    const cookieAuthenticated = Boolean(cookies[ADMIN_SESSION_COOKIE] || cookies[SESSION_COOKIE]);
    if (cookieAuthenticated && isMutation) {
      const origin = asString(req.headers.origin, 500);
      if (!origin || !requestOriginAllowed(origin)) return fail(res, 403, 'Request origin validation failed.');
    }

    const bannedUntil = currentUser?.banned_until ? new Date(currentUser.banned_until) : null;
    const isBanned = Boolean(bannedUntil && bannedUntil > new Date() && !isAdmin);
    if (isBanned && ['schedule_list', 'schedule_live'].includes(type)) return fail(res, 403, 'アクセスが禁止されています。', { isBanned: true });
    if (type === 'check_ban_status') {
      if (!authUserId) return json(res, 200, { success: false, isBanned: false, message: 'Unauthorized' });
      return json(res, 200, { success: true, isBanned });
    }
    const restrictedActions = new Set(['purchase', 'check', 'redeem', 'change_password', 'get_video_url', 'stream_video', 'get_available', 'get_history', 'get_account_details', 'get_order_history', 'download', 'get_download_size', 'get_download_items', 'open_content']);
    if (isBanned && restrictedActions.has(type)) return fail(res, ['download', 'get_download_size', 'get_order_history'].includes(type) ? 403 : 200, 'アクセスが禁止されています。', { isBanned: true });

    const userAgent = asString(req.headers['user-agent'], 500) || 'unknown';
    const ignoredLogActions = new Set(['get_history', 'get_order_history', 'get_download_items', 'get_download_size', 'error_search', 'error_list', 'admin_get_access_logs', 'admin_search', 'admin_set_points', 'get_video_url', 'admin_list_users', 'admin_get_users', 'admin_list_codes', 'admin_get_codes']);
    if (!ignoredLogActions.has(type) && !type.startsWith('support_') && !type.startsWith('schedule_')) {
      const targetCode = ['check', 'redeem'].includes(type) ? asString(params.code || params.key, 120) :
        type === 'get_birthday_card' ? asString(params.key, 120) : null;
      try {
        await supabase.from('access_logs').insert([{
          ip_address: ip, action_type: type, user_id: authUserId,
          user_agent: userAgent, target_code: targetCode, app_tier: APP_TIER
        }]);
      } catch (error) { console.error('Access log write failed:', error?.message || error); }
    }

    if (await handleSupport({ type, params, req, res, db: supabase, userId: authUserId, isAdmin, json, fail, suffix: languageSuffix(params.lang), tierLabel: accountTypeLabel })) return;
    if (await handleSchedule({ type, params, req, res, db: supabase, userId: authUserId, isAdmin, json, fail, audit: writeAudit })) return;

    if (type.startsWith('admin_')) {
      if (!isAdmin || !authUserId) return fail(res, 401, '管理者権限がありません。');
      return await handleAdmin(type, params, res, authUserId);
    }

    if (type === 'get_birthday_card') {
      const key = asString(params.key, 32);
      if (!key) return json(res, 200, { success: false, message: 'invalid_key' });
      const { data: card, error } = await supabase.from('birthday_cards').select('*').eq('解除キー', key).maybeSingle();
      if (error || !card || card['有効'] === false) return json(res, 200, { success: false, message: 'invalid_key' });
      const suffix = languageSuffix(params.lang);
      return json(res, 200, { success: true, name: card['宛先'] || null, message: card[`メッセージ(${suffix})`] || card['メッセージ(jp)'] || '' });
    }

    if (type === 'register') {
      const email = asString(params.email || params.userId, 255);
      const password = typeof params.password === 'string' ? params.password : '';
      if (!email || !password) return fail(res, 200, 'Missing credentials');
      if (password.length < 8 || password.length > 256) return fail(res, 200, 'Password must be 8-256 characters.');
      const { data: existing, error: checkError } = await supabase.from('users').select('id').eq('email', email).maybeSingle();
      if (checkError) return fail(res, 500, 'Could not verify account.');
      if (existing) return fail(res, 200, 'Exists');
      const passwordHash = await bcrypt.hash(password, 12);
      const { data: newUser, error } = await supabase.from('users').insert([{
        email, password: passwordHash, points: 0, app_tier: APP_TIER
      }]).select('id').single();
      if (error) return fail(res, 200, 'Could not create account.');
      return json(res, 200, { success: true, userId: newUser.id, message: 'OK' });
    }

    if (type === 'user_login') {
      const email = asString(params.email || params.userId, 255);
      const password = typeof params.password === 'string' ? params.password : '';
      if (!email || !password) return fail(res, 200, 'Invalid');
      const { data: user, error } = await supabase.from('users').select('id,email,password,app_tier,is_admin,needs_password_change,banned_until').eq('email', email).maybeSingle();
      if (error) return fail(res, 500, 'Login service unavailable.');
      if (!user || !(await bcrypt.compare(password, user.password))) return fail(res, 200, 'Invalid');
      const tier = normalizeTier(user.app_tier);
      if (!user.is_admin && APP_TIER === 'enterprise' && tier !== 'enterprise') return fail(res, 200, 'Invalid');
      if (user.banned_until && new Date(user.banned_until) > new Date() && !user.is_admin) return fail(res, 200, 'アクセスが禁止されています。', { isBanned: true });
      if (user.needs_password_change && !user.is_admin) return json(res, 200, { success: true, requirePasswordChange: true, userId: user.id });
      const tokenValue = jwt.sign({ userId: user.id }, JWT_SECRET, { algorithm: 'HS256', expiresIn: '24h' });
      const expiresIn = 24 * 60 * 60;
      if (user.is_admin === true) {
        res.setHeader('Set-Cookie', [
          makeCookie(ADMIN_SESSION_COOKIE, tokenValue, expiresIn),
          makeCookie(ADMIN_UI_COOKIE, 'true', expiresIn, { httpOnly: false }),
          makeCookie(SESSION_COOKIE, '', 0)
        ]);
      } else {
        res.setHeader('Set-Cookie', [
          makeCookie(SESSION_COOKIE, tokenValue, expiresIn),
          makeCookie(ADMIN_SESSION_COOKIE, '', 0),
          makeCookie(ADMIN_UI_COOKIE, '', 0, { httpOnly: false })
        ]);
      }
      return json(res, 200, { success: true, isAdmin: user.is_admin === true, userId: user.id });
    }

    if (type === 'change_password') {
      const userId = authUserId || asString(params.userId, 100);
      const { oldPassword, newPassword } = params;
      if (!userId) return fail(res, 401, 'Forbidden: 認証されていません。');
      if (typeof oldPassword !== 'string' || typeof newPassword !== 'string') return fail(res, 200, 'Missing fields');
      if (newPassword.length < 8 || newPassword.length > 256) return fail(res, 200, 'Password must be 8-256 characters.');
      const { data: user, error } = await supabase.from('users').select('id,password,is_admin').eq('id', userId).maybeSingle();
      if (error) return fail(res, 500, 'Password service unavailable.');
      if (!user) return fail(res, 200, 'User not found');
      if (!(await bcrypt.compare(oldPassword, user.password))) return fail(res, 200, 'Invalid current password');
      const passwordHash = await bcrypt.hash(newPassword, 12);
      const { error: updateError } = await supabase.from('users').update({ password: passwordHash, needs_password_change: false }).eq('id', userId);
      if (updateError) return fail(res, 500, 'Database update failed');
      return json(res, 200, { success: true, message: 'Password updated successfully' });
    }

    if (type === 'user_logout' || type === 'admin_logout') {
      if (token) {
        const decoded = jwt.decode(token);
        if (decoded?.exp) {
          try { await supabase.from('revoked_tokens').insert([{ token, expires_at: new Date(decoded.exp * 1000).toISOString() }]); }
          catch (error) { console.error('Token revocation failed:', error?.message || error); }
        }
      }
      clearSessionCookies(res);
      return json(res, 200, { success: true });
    }

    if (type === 'check_ban_status') {
      if (!authUserId) return json(res, 200, { success: false, isBanned: false, message: 'Unauthorized' });
      return json(res, 200, { success: true, isBanned });
    }

    if (type === 'get_account_details') {
      if (!authUserId) return fail(res, 401, 'Unauthorized');
      const { data: user, error } = await supabase.from('users').select('id,email,points,app_tier,is_admin,banned_until').eq('id', authUserId).maybeSingle();
      if (error || !user) return fail(res, 404, 'User not found');
      const { data: rows, error: historyError } = await supabase.from('histories').select('created_at,codes(アクティベーションコード,contents(*))')
        .eq('user_id', authUserId).order('created_at', { ascending: false }).limit(100);
      if (historyError) return fail(res, 500, 'History fetch failed');
      const suffix = languageSuffix(params.lang);
      const history = (rows || []).map(row => accountHistoryEntry(row, suffix));
      const banDate = user.banned_until ? new Date(user.banned_until) : null;
      const banned = Boolean(banDate && banDate > new Date() && !user.is_admin);
      const permanent = Boolean(banned && banDate.getUTCFullYear() >= 2099);
      return json(res, 200, {
        success: true, userId: user.id, email: user.email, points: Number(user.points) || 0,
        tier: accountTypeLabel(user.app_tier, user.is_admin === true), isAdmin: user.is_admin === true,
        isBanned: banned, bannedUntil: user.banned_until || null, isPermanent: permanent, history
      });
    }

    if (type === 'get_order_history') {
      if (!authUserId) return fail(res, 401, 'Unauthorized');
      const code = params.code;
      if (typeof code !== 'string' || !/^[A-Za-z0-9-]{1,120}$/.test(code)) {
        return fail(res, 404, 'History not found');
      }

      // A valid code alone is insufficient: every returned record must belong to this session.
      const { data: license, error: codeError } = await supabase.from('codes').select('id')
        .eq('アクティベーションコード', code).maybeSingle();
      if (codeError) return fail(res, 500, 'History fetch failed');
      if (!license) return fail(res, 404, 'History not found');

      const { data: rows, error: historyError } = await supabase.from('histories')
        .select('created_at,codes(アクティベーションコード,contents(*))')
        .eq('user_id', authUserId).eq('code_id', license.id)
        .order('created_at', { ascending: false });
      if (historyError) return fail(res, 500, 'History fetch failed');
      if (!rows?.length) return fail(res, 404, 'History not found');
      const suffix = languageSuffix(params.lang);
      const item = accountHistoryEntry(rows[0], suffix);
      const selectedContent = rows[0].codes?.contents;
      const selectedIsAddon = selectedContent?.parent_content_id != null;
      let addonRows = selectedIsAddon ? rows : [];
      if (!selectedIsAddon && selectedContent?.id != null) {
        // Use the same parent/edition relationships as the download manager.
        const children = await addons.children([selectedContent.id]);
        const relatedIds = new Set(children.filter(child => addons.related(child, selectedContent)).map(child => String(child.id)));
        if (relatedIds.size) {
          const ownRows = await addons.ownership(authUserId);
          addonRows = ownRows.filter(row => relatedIds.has(String(row.codes?.contents?.id)));
        }
      }
      return json(res, 200, {
        success: true,
        item,
        history: rows.map(row => ({ date: row.created_at })),
        selectedIsAddon,
        addonHistory: addonRows.map(row => addOnHistoryEntry(row, suffix))
          .sort((a,b) => Date.parse(b.date) - Date.parse(a.date))
      });
    }

    // Public directory: page through the catalogue without returning other table columns.
    if (type === 'error_list') {
      const offset = Number(params.offset ?? 0), pageSize = 200;
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 10000000) return fail(res, 400, 'Invalid directory offset.');
      const { data, error, count } = await supabase.from('errors').select('code', { count: 'exact' })
        .order('code', { ascending: true }).range(offset, offset + pageSize - 1);
      if (error) return fail(res, 503, 'Error directory unavailable.');
      const errors = (data || []).map(row => ({ code: String(row.code) }));
      const nextOffset = offset + errors.length;
      return json(res, 200, { success: true, errors, nextOffset, total: count ?? null,
        hasMore: errors.length > 0 && (count == null ? errors.length === pageSize : nextOffset < count) });
    }

    if (type === 'error_search') {
      const code = asString(params.code, 100);
      if (!code) return fail(res, 200, 'Code is required');
      const { data, error } = await supabase.from('errors').select('*').eq('code', code).maybeSingle();
      if (error) return fail(res, 503, 'Error search unavailable.');
      if (!data) {
        const historySaved = await recordSupportSearch(supabase, authUserId, code, params.lang, false, '');
        return fail(res, 200, 'Error code not found', { historySaved });
      }
      const suffix = languageSuffix(params.lang);
      const column = suffix === 'zh-TW' ? 'zh_TW' : suffix;
      const errorMessage = data[column] || data.ja || data.message || 'エラー詳細が見つかりません。';
      const historySaved = await recordSupportSearch(supabase, authUserId, code, params.lang, true, errorMessage);
      return json(res, 200, { success: true, code: data.code, errorMessage, historySaved });
    }

    if (type === 'get_download_size') {
      if (!authUserId) return fail(res, 401, 'Unauthorized');
      const target = asString(params.target, 200);
      if (!/^__MASKED_URL__:\d+$/.test(target)) return fail(res, 400, 'Invalid download target.');
      const actionUrl = await getActionUrlForOwnedCode(authUserId, params.code, target);
      if (!actionUrl) return fail(res, 403, 'Forbidden');
      // Query the size only after the same entitlement checks used by the real download.
      // HEAD never transfers the file itself, and the original URL remains server-side.
      try {
        const bytes = isDedicatedVideoUrl(actionUrl) || getYoutubeEmbedUrl(actionUrl)
          ? null : await getDownloadSize(actionUrl);
        return json(res, 200, { success:true, sizeBytes:bytes });
      } catch {
        return json(res, 200, { success:true, sizeBytes:null });
      }
    }

    if (type === 'download') {
      if (!authUserId) return fail(res, 401, 'Unauthorized');
      const code = params.code || params.key;
      const target = asString(params.target, 200);
      const actionUrl = await getActionUrlForOwnedCode(authUserId, code, target);
      if (!actionUrl) return fail(res, 403, 'Forbidden: このコンテンツを所有していないか、利用期限外です。');
      try { return await sendDownload(res, actionUrl); }
      catch (error) {
        console.error('Download rejected:', error?.message || error);
        return fail(res, 400, '安全なダウンロード先を確認できませんでした。');
      }
    }

    if (type === 'stream_video') {
      if (req.method !== 'GET') return fail(res, 405, 'Video streaming requires GET.');
      if (!authUserId) return fail(res, 401, 'Unauthorized');
      if (asString(req.headers['sec-fetch-site'], 40) === 'cross-site') return fail(res, 403, 'Cross-site video requests are not allowed.');
      const code = asString(params.code || params.key, 200);
      const target = asString(params.target, 200);
      if (!code) return fail(res, 400, 'Code is required.');
      const videoUrl = await getActionUrlForOwnedCode(authUserId, code, target);
      if (!videoUrl || !isDedicatedVideoUrl(videoUrl)) return fail(res, 403, 'Video is unavailable, locked, or not owned.');
      try {
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
        res.setHeader('Cache-Control', 'private, no-store, no-cache, max-age=0');
        return await streamDedicatedVideo(req, res, videoUrl);
      } catch (error) {
        console.error('Video stream rejected:', error?.message || error);
        if (res.headersSent) return res.destroy(error);
        return fail(res, 400, 'The video source could not be verified.');
      }
    }

    if (type === 'open_content') {
      if (!authUserId) return fail(res, 401, 'Unauthorized');
      const actionUrl = await getActionUrlForOwnedCode(authUserId, params.code, asString(params.target, 200));
      if (!actionUrl || !getYoutubeEmbedUrl(actionUrl)) return fail(res, 403, 'Forbidden');
      const destination = new URL(actionUrl);
      if (destination.protocol !== 'https:' || destination.username || destination.password) return fail(res, 403, 'Forbidden');
      res.setHeader('Location', destination.toString());
      return res.status(302).end();
    }

    if (type === 'get_video_url') {
      if (!authUserId) return fail(res, 401, 'Unauthorized');
      const actionUrl = await getActionUrlForOwnedCode(authUserId, params.code, '', true);
      if (!actionUrl) return fail(res, 403, 'Forbidden');
      const embedUrl = getYoutubeEmbedUrl(actionUrl);
      if (!embedUrl) return fail(res, 400, 'Invalid YouTube URL');
      return json(res, 200, { success: true, embedUrl });
    }

    if (['get_support_links', 'auth_instagram'].includes(type)) {
      return fail(res, 410, 'Contact support through a ticket.', { error: 'support_contact_retired', supportPath: '/support.html?view=new' });
    }

    if (type === 'get_download_items') {
      if (!authUserId) return fail(res, 401, 'Unauthorized');
      return json(res, 200, await addons.downloadItems(authUserId, params.code || params.contentId, params.lang, { historyOnly: params.historyOnly === true }));
    }

    if (type === 'get_available') {
      // The verified session is authoritative, including requests without userId.
      const targetId = authUserId;
      const { data: allContents, error } = await supabase.from('contents').select('*').order('id', { ascending: true }).limit(2000);
      if (error) return fail(res, 500, 'コンテンツを取得できませんでした。');
      const ownedRows = targetId ? await addons.ownership(targetId) : [];
      const relatedAddons = await addons.children((allContents || []).filter(content => content.parent_content_id == null).map(content => content.id));
      const suffix = languageSuffix(params.lang); const now = Date.now();
      const visibleContents = (allContents || []).filter(content => {
        const visible = String(content['show/ hide'] || '').trim().toLowerCase() === 'show';
        const expiry = content['有効時間'] ? new Date(content['有効時間']).getTime() : null;
        const blockedEdition = addons.isBundle(content) && !addons.owns(ownedRows,content) && addons.ownsEditionGroup(ownedRows,content);
        return content.parent_content_id == null && visible && !blockedEdition && (!expiry || !Number.isFinite(expiry) || expiry > now);
      });
      const items = await Promise.all(visibleContents.map(async content => {
        const isOwned = addons.owns(ownedRows, content);
        const release = content['解禁時間'] ? new Date(content['解禁時間']).getTime() : null;
        const locked = Number.isFinite(release) && release > now;
        return {
          code: content.id,
          title: content[`タイトル(${suffix})`] || content['タイトル(jp)'] || '',
          message: content[`メッセージ(${suffix})`] || content['メッセージ(jp)'] || '',
          extraInfo: content[`詳細(${suffix})`] || content['詳細(jp)'] || '',
          imageUrl: content.Imag_Url || null,
          url: isOwned && !locked ? addons.masked(content, relatedAddons.filter(child => addons.related(child, content))) : null,
          releaseDateIso: content['解禁時間'] || null, expireDateIso: content['有効時間'] || null,
          icon: content['アイコン'] || 'download', groupId: content['重複'] || null,
          buttonLabel: content[`ボタン(${suffix})`] || content['ボタン(jp)'] || '',
          downloadLabel: getContentDownloadLabel(content, suffix),
          price: Number(content['価格']) || 0, isOwned, isPurchasable: !addons.ownsEditionGroup(ownedRows,content), isBundle: addons.isBundle(content), includedAddons: await addons.bundleInfo(content, params.lang)
        };
      }));
      return json(res, 200, { success: true, items });
    }

    if (type === 'get_history') {
      if (!authUserId) return fail(res, 401, 'Unauthorized');
      const { data: user, error: userError } = await supabase.from('users').select('points').eq('id', authUserId).maybeSingle();
      if (userError || !user) return fail(res, 404, 'User not found');
      const { data: histories, error } = await supabase.from('histories').select('created_at,codes(*,contents(*))')
        .eq('user_id', authUserId).order('created_at', { ascending: false }).limit(500);
      if (error) return fail(res, 500, 'History fetch failed');
      const suffix = languageSuffix(params.lang); const now = Date.now();
      const relatedAddons = await addons.children((histories || []).map(row => row.codes?.contents?.id || row.codes?.content_id).filter(value => value != null));
      const history = (histories || []).map(item => {
        const code = item.codes; const content = code?.contents;
        if (!code || !content || content.parent_content_id != null) return null;
        const release = content['解禁時間'] ? new Date(content['解禁時間']).getTime() : null;
        const expiry = content['有効時間'] ? new Date(content['有効時間']).getTime() : null;
        const locked = Number.isFinite(release) && release > now;
        const expired = Number.isFinite(expiry) && expiry <= now;
        return {
          code: code['アクティベーションコード'], contentId: content.id, date: item.created_at, isOwned: true, isBundle: addons.isBundle(content),
          title: content[`タイトル(${suffix})`] || content['タイトル(jp)'] || '',
          message: content[`メッセージ(${suffix})`] || content['メッセージ(jp)'] || '',
          url: locked || expired ? null : addons.masked(content, relatedAddons.filter(child => addons.related(child, content))),
          imageUrl: content.Imag_Url || null, icon: content['アイコン'] || 'download',
          releaseDateIso: content['解禁時間'] || null, expireDateIso: content['有効時間'] || null,
          extraInfo: content[`詳細(${suffix})`] || content['詳細(jp)'] || '',
          groupId: content['重複'] || null, buttonLabel: content[`ボタン(${suffix})`] || content['ボタン(jp)'] || '',
          downloadLabel: getContentDownloadLabel(content, suffix), price: Number(content['価格']) || 0
        };
      }).filter(Boolean);
      return json(res, 200, { success: true, points: Number(user.points) || 0, history });
    }

    if (type === 'purchase') {
      if (!authUserId) return fail(res, 401, 'Unauthorized');
      const contentId = Number(params.code || params.contentId);
      if (!Number.isSafeInteger(contentId) || contentId < 1) return fail(res, 200, 'Item not found');
      const { data: content, error: contentError } = await supabase.from('contents').select('*').eq('id', contentId).maybeSingle();
      if (contentError || !content) return fail(res, 200, 'Item not found');
      if (content.parent_content_id != null) {
        const owned = await addons.ownership(authUserId);
        await addons.requireParent(content, owned);
        return json(res, 200, { ...await addons.purchase(authUserId, contentId), isAddon: true, parentContentId: content.parent_content_id });
      }
      const granted = await addons.purchaseEdition(authUserId, contentId);
      return json(res, 200, { ...granted, isBundle: addons.isBundle(content) });
    }

    if (type === 'check' || type === 'redeem') {
      const inputCode = asString(params.code || params.key, 120).toUpperCase();
      const mode = asString(params.mode || type, 20).toLowerCase();
      if (!inputCode || !['check', 'redeem'].includes(mode)) return fail(res, 200, 'Invalid code');
      const safeCode = inputCode.replace(/[^A-Z0-9-]/g, '');
      const { data: master, error } = await supabase.from('codes').select('*,contents(*)').eq('アクティベーションコード', safeCode).maybeSingle();
      if (error || !master?.contents) return fail(res, 200, 'Invalid code');
      const content = master.contents;
      const isAddon = content.parent_content_id != null;
      const isBundle = addons.isBundle(content);
      let ownedRows;
      if (isAddon) {
        if (!authUserId) return fail(res, 401, 'Login required', await addons.parentRequirement(content));
        ownedRows = await addons.ownership(authUserId);
        await addons.requireParent(content, ownedRows);
      }
      if (!isTruthy(master['有効/無効'])) return fail(res, 200, 'Invalid code');
      const now = new Date();
      const expiry = content['有効時間'] ? new Date(content['有効時間']) : null;
      if (expiry && expiry <= now) return fail(res, 200, 'Invalid code');
      const codeType = asString(master.Types || 'ONCE', 20).toUpperCase();
      const isOnce = codeType === 'ONCE';
      const isPointCode = codeType === 'POINT';
      const alreadyUsed = isTruthy(master['USED?']);
      if ((isOnce || isPointCode) && alreadyUsed) return fail(res, 200, 'This code has already been used.');
      if (isPointCode && (isAddon || isBundle)) return fail(res, 200, 'Invalid code');
      if (mode === 'redeem' && (isBundle || isPointCode) && !authUserId) return fail(res, 401, 'Login required');
      const suffix = languageSuffix(params.lang);
      const translated = {
        btnLabel: content[`ボタン(${suffix})`] || content['ボタン(jp)'] || '',
        downloadLabel: getContentDownloadLabel(content, suffix),
        bundle: content[`バンドル(${suffix})`] || content['バンドル(jp)'] || '',
        message: content[`メッセージ(${suffix})`] || content['メッセージ(jp)'] || '',
        title: content[`タイトル(${suffix})`] || content['タイトル(jp)'] || '',
        desc: content[`詳細(${suffix})`] || content['詳細(jp)'] || ''
      };
      if (isBundle) {
        translated.bundle ||= translated.title;
        translated.message ||= translated.title;
      }
      const preview = {
        bundleLabel: translated.bundle, message: translated.message,
        detailedTitle: translated.title, detailedDesc: translated.desc, buttonLabel: translated.btnLabel,
        downloadLabel: translated.downloadLabel,
        imageUrl: content.Imag_Url || null, icon: content['アイコン'] || 'download', groupId: content['重複'] || null,
        isRare: Boolean(content.is_rare), isBundle
      };
      const redemption = isPointCode
        ? { canRedeem: true, alreadyOwnedContents: [], includedAddons: [] }
        : await addons.redemptionInfo(ownedRows ?? await addons.ownership(authUserId), content, params.lang);
      if (mode === 'check') {
        return json(res, 200, { success: true, ...preview, ...redemption });
      }
      const alreadyOwnedResponse = info => fail(res, 200, 'Already owned', { isAlreadyOwned: true, preview: { ...preview, ...info } });
      if (!redemption.canRedeem) return alreadyOwnedResponse(redemption);
      const refreshOwnedResponse = async granted => {
        if (granted.isAlreadyOwned) {
          const updated = await addons.redemptionInfo(await addons.ownership(authUserId), content, params.lang);
          if (!updated.canRedeem) return alreadyOwnedResponse(updated);
        }
        return json(res, 200, granted);
      };
      if (isBundle) {
        const granted=await addons.redeemBundle(authUserId,safeCode);
        if (!granted.success) return refreshOwnedResponse(granted);
        const released=!addons.locked(content);
        return json(res,200,{success:true,isBundle:true,contentId:content.id,actionUrl:released?addons.masked(content,await addons.children([content.id])):null,bundleLabel:translated.bundle,message:translated.message,detailedTitle:translated.title,detailedDesc:translated.desc,buttonLabel:translated.btnLabel,downloadLabel:translated.downloadLabel,imageUrl:content.Imag_Url||null,isReleaseDateReached:released,releaseDateIso:content['解禁時間']||null,expireDateIso:content['有効時間']||null,groupId:content['重複']||null});
      }
      if (isAddon) {
        const granted = await addons.redeem(authUserId, safeCode, content.id);
        if (!granted.success) return refreshOwnedResponse(granted);
        const released = !content['解禁時間'] || new Date(content['解禁時間']) <= now;
        return json(res, 200, { success: true, actionUrl: released ? maskActionUrl(content.Action_url) : null, bundleLabel: translated.bundle, message: translated.message, detailedTitle: translated.title, detailedDesc: translated.desc, buttonLabel: translated.btnLabel, downloadLabel: translated.downloadLabel, imageUrl: content.Imag_Url || null, releaseDateIso: content['解禁時間'] || null, expireDateIso: content['有効時間'] || null, isReleaseDateReached: released, parentContentId: content.parent_content_id, isAddon: true, parentGroupId: (await addons.content(content.parent_content_id))?.['重複'] || null });
      }
      if (isPointCode) {
        const pointsToAdd = Number(master['Point PPP']) || 0;
        if (!Number.isSafeInteger(pointsToAdd) || pointsToAdd < 0) return fail(res, 500, 'Invalid point code configuration.');
        const { claimed, error: claimError } = await claimUnusedCode(master);
        if (claimError) return fail(res, 500, 'Could not verify code status. Please try again.');
        if (!claimed) return fail(res, 200, 'This code has already been used.');
        const { data: user, error: userError } = await supabase.from('users').select('points').eq('id', authUserId).maybeSingle();
        if (userError || !user) {
          await supabase.from('codes').update({ 'USED?': false }).eq('id', master.id);
          return fail(res, 500, 'Unable to apply points.');
        }
        let currentPoints = Number(user.points) || 0;
        let newPoints = currentPoints;
        let applied = false;
        for (let attempt = 0; attempt < 5; attempt += 1) {
          newPoints = currentPoints + pointsToAdd;
          const { data: updated, error: pointsError } = await supabase.from('users').update({ points: newPoints })
            .eq('id', authUserId).eq('points', currentPoints).select('id').maybeSingle();
          if (pointsError) break;
          if (updated) { applied = true; break; }
          const { data: refreshed, error: refreshError } = await supabase.from('users').select('points').eq('id', authUserId).maybeSingle();
          if (refreshError || !refreshed) break;
          currentPoints = Number(refreshed.points) || 0;
        }
        if (!applied) {
          await supabase.from('codes').update({ 'USED?': false }).eq('id', master.id);
          return fail(res, 409, '残高の更新が競合しました。再試行してください。');
        }
        return json(res, 200, { success: true, isPointMode: true, addedPoints: pointsToAdd, remainingPoints: newPoints, message: `${pointsToAdd} pt`, title: translated.title || 'ポイントチャージ完了' });
      }

      const release = content['解禁時間'] ? new Date(content['解禁時間']) : null;
      const isReleased = !release || release <= now;
      const actionUrl = isReleased ? addons.masked(content, await addons.children([content.id])) : null;
      if (authUserId) {
        const granted = await addons.redeemStandard(authUserId, safeCode);
        if (!granted.success) return refreshOwnedResponse(granted);
      } else if (isOnce) {
        const { claimed, error: claimError } = await claimUnusedCode(master);
        if (claimError) return fail(res, 500, 'Could not verify code status. Please try again.');
        if (!claimed) return fail(res, 200, 'This code has already been used.');
      }
      return json(res, 200, {
        success: true, actionUrl, bundleLabel: translated.bundle, message: translated.message,
        detailedTitle: translated.title, detailedDesc: translated.desc, buttonLabel: translated.btnLabel,
        downloadLabel: translated.downloadLabel,
        imageUrl: content.Imag_Url || null, isReleaseDateReached: isReleased,
        releaseDateIso: content['解禁時間'] || null, expireDateIso: content['有効時間'] || null,
        btnIcon: content['アイコン'] || 'download', groupId: content['重複'] || null,
        isRare: Boolean(content.is_rare)
      });
    }

    return fail(res, 404, 'Invalid request');
  } catch (error) {
    if (error?.addonError) return fail(res, error.status || 200, error.message, { requiresParent: Boolean(error.requiresParent), parentContentId: error.parentContentId || null, ...(error.requiresParent ? { parentContentTitles: error.parentContentTitles || {} } : {}) });
    console.error('API request failed:', error?.message || error);
    const status = Number(error?.status) || (error?.message?.includes('service unavailable') ? 503 : 500);
    return fail(res, status, status === 413 ? 'Request body is too large.' : status === 400 ? 'Invalid request.' : 'Internal Server Error');
  }
}

export default handler;
