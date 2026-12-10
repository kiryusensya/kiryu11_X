
const GAS_API_URL="api/proxy";

let serverTimeOffset = 0; // サーバー時刻とローカル時刻のズレを保持

// 常にサーバーと同期された正確な現在時刻（ミリ秒）を取得
function getServerNow() {
    return window.SiteTime ? window.SiteTime.now() : Date.now() + serverTimeOffset;
}

// 常にサーバーと同期された正確なDateオブジェクトを取得
function getServerDate() {
    return new Date(getServerNow());
}
let CURRENT_LANG="ja";
let currentUser = null; 
let pendingActivationCode = null;
let pendingAction = null;
let libraryTimerId = null;
let heroTimer = null;
let selectedHeroItem = null;
let currentHeroContext = 'default';
let modalDownloadTimer = null; 

let els = {};
let currentAuthRequestId = 0;
let currentContentData = {};
let currentAuthTime = "";

// Allow the 720ms status dot cycle to finish before changing stages.
const PROCESSING_STAGE_MS = 900;
let pointPurchasePending = false;
let codeAuthPending = false;
const POINT_PURCHASE_TEXT = {
    ja: { balanceChecking: '最新の残高を確認しています…', balanceLabel: '保有ポイント', balanceError: '最新のポイント残高を確認できませんでした。時間をおいて再度お試しください。', title: '購入処理中', fetching: 'ポイント取得中', consuming: 'ポイント消費中', granting: 'アカウント付与中', complete: '完了', failed: '失敗', error: '処理結果を確認できませんでした。利用履歴を確認してください。' },
    en: { balanceChecking: 'Checking your latest balance…', balanceLabel: 'Points balance', balanceError: 'Unable to check your latest points balance. Please try again later.', title: 'Processing purchase', fetching: 'Fetching points', consuming: 'Spending points', granting: 'Granting entitlements', complete: 'Complete', failed: 'Failed', error: 'Unable to confirm the result. Please check your activity history.' },
    zh: { balanceChecking: '正在查询最新余额…', balanceLabel: '持有积分', balanceError: '无法查询最新积分余额。请稍后重试。', title: '正在处理购买', fetching: '正在获取积分', consuming: '正在扣除积分', granting: '正在向账户授予权限', complete: '完成', failed: '失败', error: '无法确认处理结果。请查看使用记录。' },
    'zh-TW': { balanceChecking: '正在查詢最新餘額…', balanceLabel: '持有積分', balanceError: '無法查詢最新積分餘額。請稍後重試。', title: '正在處理購買', fetching: '正在取得積分', consuming: '正在扣除積分', granting: '正在將使用權限授予帳戶', complete: '完成', failed: '失敗', error: '無法確認處理結果。請查看使用紀錄。' },
    ko: { balanceChecking: '최신 잔액을 확인하고 있습니다…', balanceLabel: '보유 포인트', balanceError: '최신 포인트 잔액을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.', title: '구매 처리 중', fetching: '포인트 조회 중', consuming: '포인트 사용 중', granting: '계정에 이용 권한 부여 중', complete: '완료', failed: '실패', error: '처리 결과를 확인할 수 없습니다. 이용 내역을 확인해 주세요.' },
    ru: { balanceChecking: 'Проверяем актуальный баланс…', balanceLabel: 'Баланс баллов', balanceError: 'Не удалось проверить актуальный баланс баллов. Повторите попытку позже.', title: 'Обработка покупки', fetching: 'Проверка баллов', consuming: 'Списание баллов', granting: 'Предоставление прав доступа', complete: 'Завершено', failed: 'Ошибка', error: 'Не удалось подтвердить результат. Проверьте историю использования.' }
};


const CODE_AUTH_TEXT = {
    ja: { checking: 'アクティベーションコードを確認中', granting: 'アカウントに付与中', owned: '既に所有済み', network: '通信エラーが発生しました。時間をおいて再度お試しください。' },
    en: { checking: 'Checking Activation Code', granting: 'Adding to your account', owned: 'Already owned', network: 'A communication error occurred. Please try again later.' },
    zh: { checking: '正在检查激活码', granting: '正在添加到账户', owned: '已拥有', network: '发生通信错误。请稍后重试。' },
    'zh-TW': { checking: '正在檢查啟用碼', granting: '正在加入帳戶', owned: '已擁有', network: '發生通訊錯誤。請稍後重試。' },
    ko: { checking: '활성화 코드 확인 중', granting: '계정에 추가 중', owned: '이미 보유', network: '통신 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' },
    ru: { checking: 'Проверка кода активации', granting: 'Добавление в аккаунт', owned: 'Уже в аккаунте', network: 'Ошибка связи. Повторите попытку позже.' }
};

const ADDON_TEXT = {
    "ja": {
        "required": "このアクティベーションコードを利用するには、次のコンテンツの所有が必要です。",
        "parent": "メインコンテンツ未所有",
        "addon": "追加コンテンツ",
        "loading": "コンテンツを確認しています…",
        "unavailable": "利用できません",
        "retry": "再試行",
        "requiredFallback": "このアクティベーションコードを利用するには、メインコンテンツの所有が必要です。"
    },
    "en": {
        "required": "You must own the following content to redeem this Activation Code.",
        "parent": "Main content required",
        "addon": "Add-on",
        "loading": "Checking your content…",
        "unavailable": "Unavailable",
        "retry": "Retry",
        "requiredFallback": "You must own the main content to redeem this Activation Code."
    },
    "zh": {
        "required": "要使用此激活码，必须拥有以下内容。",
        "parent": "需要主内容",
        "addon": "附加内容",
        "loading": "正在检查内容…",
        "unavailable": "不可用",
        "retry": "重试",
        "requiredFallback": "必须拥有主内容才能使用此激活码。"
    },
    "zh-TW": {
        "required": "若要使用此啟用代碼，必須擁有以下內容。",
        "parent": "需要主內容",
        "addon": "附加內容",
        "loading": "正在檢查內容…",
        "unavailable": "無法使用",
        "retry": "重試",
        "requiredFallback": "必須擁有主內容才能使用此啟用代碼。"
    },
    "ko": {
        "required": "이 활성화 코드를 사용하려면 다음 콘텐츠를 소유해야 합니다.",
        "parent": "기본 콘텐츠 필요",
        "addon": "추가 콘텐츠",
        "loading": "콘텐츠 확인 중…",
        "unavailable": "이용 불가",
        "retry": "다시 시도",
        "requiredFallback": "이 활성화 코드를 사용하려면 기본 콘텐츠를 소유해야 합니다."
    },
    "ru": {
        "required": "Для активации этого кода необходимо владеть следующим контентом.",
        "parent": "Нужен основной контент",
        "addon": "Дополнение",
        "loading": "Проверяем контент…",
        "unavailable": "Недоступно",
        "retry": "Повторить",
        "requiredFallback": "Для активации этого кода необходимо владеть основным контентом."
    }
};
function requiredParentTitle(data){const titles=data?.parentContentTitles;return String(titles?.[CURRENT_LANG]||titles?.ja||titles?.en||'').trim();}
function parentRequirementLead(data){const copy=ADDON_TEXT[CURRENT_LANG]||ADDON_TEXT.ja;return requiredParentTitle(data)?copy.required:copy.requiredFallback;}
function parentRequirementMessage(data){const title=requiredParentTitle(data);return parentRequirementLead(data)+(title?'\n- '+title:'');}
const BUNDLE_LABEL = {"ja": "同梱内容", "en": "Included add-ons", "zh": "包含的附加内容", "zh-TW": "內含附加內容", "ko": "포함된 추가 콘텐츠", "ru": "Включённые дополнения"};
function bundleDescription(data,description){return [description,data.includedAddons?.length?`${BUNDLE_LABEL[CURRENT_LANG]||BUNDLE_LABEL.ja}:\n${data.includedAddons.map(item=>'• '+item.title).join('\n')}`:''].filter(Boolean).join('\n\n');}
function renderProcessingLabel(label, text) {
    const prefix = text.replace(/(?:…|\.\.\.)$/, '');
    if (label.firstChild?.nodeValue === prefix && label.lastElementChild?.classList.contains('processing-dots')) return;

    const dots = document.createElement('span');
    dots.className = 'processing-dots';
    dots.setAttribute('aria-hidden', 'true');
    dots.textContent = '...';
    label.replaceChildren(prefix, dots);
}

function startProcessingStages(label, prefix, renderState) {
    renderProcessingLabel(label, prefix);

    let step = 0;
    let stageStartedAt;
    const hold = (duration = PROCESSING_STAGE_MS) =>
        new Promise(resolve => setTimeout(resolve, Math.max(0, stageStartedAt + duration - performance.now())));
    const start = (text, state = '') => {
        step += 1;
        stageStartedAt = performance.now();
        renderState(step, state, text);
    };
    return {
        start,
        hold,
        async advance(text, nextState = '') {
            await hold();
            start(text, nextState);
        }
    };
}

function processingResult(status, reason) {
    return reason ? `${status}(${reason})` : status;
}

function startPointPurchasePresentation(price) {
    const panel = gId('purchaseProcessingDialog');
    const container = els.modalCon;
    const text = POINT_PURCHASE_TEXT[CURRENT_LANG] || POINT_PURCHASE_TEXT.ja;
    const previousSize = { width: container.style.width, height: container.style.height, transition: container.style.transition };
    const fullScreen = mobileActivationLayout.matches;
    const size = { width: container.offsetWidth, height: container.offsetHeight };
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const inertElements = [];
    const title = gId('purchaseProcessingTitle');
    const stages = startProcessingStages(title.querySelector('.purchase-processing-label'), text.title, (step, state, stage) => {
        panel.dataset.step = step;
        panel.dataset.state = state;
        const session = gId('purchaseProcessingSession');
        if (state) session.textContent = stage;
        else renderProcessingLabel(session, stage);
    });
    const preventKeys = event => {
        if (['Escape', 'Esc', 'Tab'].includes(event.key)) {
            event.preventDefault();
            event.stopPropagation();
            if (event.key === 'Tab') title.focus();
        }
    };
    const animate = (element, frames, duration) => element.animate(frames, {
        duration: reducedMotion ? 0 : duration,
        easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both'
    });
    stages.start(text.fetching);
    setActivationStatus(gId('purchaseProcessingConnection'), 'connected');
    const image = gId('purchaseProcessingImage');
    image.src = els.previewImage.currentSrc || els.previewImage.src;
    const itemTitle = currentContentData.title || '';
    image.alt = itemTitle;
    gId('purchaseProcessingBalance').textContent = text.balanceChecking || '';
    gId('purchaseProcessingItem').textContent = itemTitle;
    gId('purchaseProcessingImageTitle').textContent = itemTitle;
    gId('purchaseProcessingPrice').textContent = `${Number(price).toLocaleString(CURRENT_LANG)} pt`;
    const sheetRect = container.getBoundingClientRect();
    const actionsRect = els.phasePreview.querySelector('.modal-btn-row').getBoundingClientRect();
    panel.style.setProperty('--purchase-actions-left', `${(actionsRect.left - sheetRect.left) / sheetRect.width * 100}%`);
    panel.style.setProperty('--purchase-actions-top', `${(actionsRect.top - sheetRect.top) / sheetRect.height * 100}%`);
    panel.style.setProperty('--purchase-actions-width', `${actionsRect.width / sheetRect.width * 100}%`);
    panel.style.setProperty('--purchase-actions-height', `${actionsRect.height / sheetRect.height * 100}%`);
    // Keep the confirmation sheet itself, including its measured width and height.
    if (!fullScreen) {
        container.style.width = `min(${size.width}px, 90vw)`;
        container.style.height = `min(${size.height}px, 85dvh)`;
    }
    container.classList.add('is-purchasing');
    container.scrollTop = 0;
    panel.hidden = false;
    panel.addEventListener('keydown', preventKeys);
    for (let current = panel; current.parentElement && current !== document.body; current = current.parentElement) {
        for (const sibling of current.parentElement.children) {
            if (sibling !== current) {
                inertElements.push([sibling, sibling.inert]);
                sibling.inert = true;
            }
        }
    }
    title.focus();
    const entry = animate(panel, [{ opacity: 0 }, { opacity: 1 }], 240);
    entry.finished.then(() => entry.cancel(), () => {});
    return Object.assign(stages, {
        finish: async () => {
            // Measure the actual destination size, without competing CSS size transitions.
            container.style.transition = 'none';
            let exit, resize, reveal;
            try {
                exit = animate(panel, [
                    { opacity: 1, transform: 'translateY(0)' },
                    { opacity: 0, transform: 'translateY(-8px)' }
                ], 180);
                await exit.finished;
                const from = { width: container.offsetWidth, height: container.offsetHeight };
                panel.hidden = true;
                container.classList.remove('is-purchasing');
                container.style.width = previousSize.width;
                container.style.height = previousSize.height;
                const to = { width: container.offsetWidth, height: container.offsetHeight };
                const result = [els.phaseSuccess, els.phaseError, els.phasePreview, els.phaseInput]
                    .find(element => element.style.display !== 'none');
                if (!fullScreen) {
                    container.style.width = `${from.width}px`;
                    container.style.height = `${from.height}px`;
                    resize = animate(container, [
                        { width: `${from.width}px`, height: `${from.height}px` },
                        { width: `${to.width}px`, height: `${to.height}px` }
                    ], 340);
                }
                if (result) reveal = animate(result, [
                    { opacity: 0, transform: 'translateY(12px)' },
                    { opacity: 1, transform: 'translateY(0)' }
                ], 340);
                await Promise.all([resize?.finished, reveal?.finished]);
            } finally {
                panel.hidden = true;
                container.classList.remove('is-purchasing');
                container.style.width = previousSize.width;
                container.style.height = previousSize.height;
                [entry, exit, resize, reveal].forEach(animation => animation?.cancel());
                container.style.transition = previousSize.transition;
                panel.removeEventListener('keydown', preventKeys);
                inertElements.forEach(([element, wasInert]) => { element.inert = wasInert; });
            }
        }
    });
}

// Helper
const gId = (i) => document.getElementById(i);
const setListener = (el, ev, fn) => { if(el) el.addEventListener(ev, fn); };

// XSS対策用のHTMLエスケープ関数
const escapeHTML = (str) => {
  if (!str) return "";
  return String(str).replace(/[&<>"']/g, (match) => {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[match];
  });
};

// Draw the default action icon immediately, without depending on CDN initialization.
function contentIconHTML(value, size = 20) {
  const requested = String(value || '').trim().toLowerCase();
  const name = /^[a-z][a-z0-9-]*$/.test(requested) ? requested : 'download';
  const fallback = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-download" aria-hidden="true" style="flex-shrink:0"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/></svg>`;
  return name === 'download' ? fallback : `<i data-lucide="${name}" aria-hidden="true" style="display:inline-flex;width:${size}px;height:${size}px;flex-shrink:0">${fallback}</i>`;
}

function refreshContentIcons() {
  const library = globalThis.lucide;
  if (typeof library?.createIcons !== 'function') return;
  try { library.createIcons(library.icons ? { icons: library.icons } : undefined); } catch {}
}

// トークン付きで安全に fetch するためのラッパー関数
async function safeFetch(bodyObj, signal) {
  try {
      const startTime = Date.now();
      const response = await fetch(GAS_API_URL, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyObj),
          signal
      });
      const data = await response.json();
      if (signal?.aborted) return { success: false };
      const endTime = Date.now();
    if (data.serverTime) {
          const latency = (endTime - startTime) / 2; // 通信の片道時間
          const actualServerTime = data.serverTime + latency;
          serverTimeOffset = actualServerTime - Date.now(); // ズレを記録
      }
      
      // BAN判定レスポンスをキャッチ
      if (data.isBanned) {
          if (currentUser) currentUser.isBanned = true;
          updatePcCodeAuthVisibility();
          showBanModal();
          return { success: false, message: "アクセスが禁止されています。", isBanned: true };
      }
      return data;
  } catch(e) {
      return { success: false, message: 'Network error' };
  }
}

function openDedicatedVideo(itemCode, targetToken = '') {
    const videoUrl = new URL('videos.html', window.location.href);
    videoUrl.searchParams.set('code', itemCode);
    if (targetToken) videoUrl.searchParams.set('target', targetToken);
    window.open(videoUrl.toString(), '_blank', 'noopener,noreferrer');
}

const formatDisplayCode = (code) => {
  if (!code) return "";
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const sz = clean.length >= 25 ? 5 : 4;
  let res = '';
  for(let i=0; i<clean.length; i++) {
    res += (i > 0 && i % sz === 0 ? '-' : '') + clean[i];
  }
  return res;
};

const MAX_ACTIVATION_CODE_LENGTH = 25;
const ACTIVATION_CODE_GROUP_SIZES = new Map([[12, 4], [16, 4], [MAX_ACTIVATION_CODE_LENGTH, 5]]);
const mobileActivationLayout = window.matchMedia('(max-width: 768px), (pointer: coarse) and (max-height: 480px)');
const normalizeActivationCode = value => (value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function formatCodeInput(value) {
    const clean = normalizeActivationCode(value).slice(0, MAX_ACTIVATION_CODE_LENGTH);
    const groupSize = ACTIVATION_CODE_GROUP_SIZES.get(clean.length) ?? 4;
    const groups = [];
    for (let offset = 0; offset < clean.length; offset += groupSize) {
        groups.push(clean.slice(offset, offset + groupSize));
    }
    return groups.join('-');
}

function updateActivationInputDetails() {
    const length = normalizeActivationCode(els.code.value).length;
    const formatMatches = ACTIVATION_CODE_GROUP_SIZES.has(length);
    els.confirm.disabled = codeAuthPending || !formatMatches;
    gId('btnInputClose').disabled = codeAuthPending;

    const t = TRANSLATIONS[CURRENT_LANG];
    els.activationCodeCount.textContent = length;
    for (const option of els.activationCodeFormats.children) {
        option.toggleAttribute('data-match', Number(option.dataset.length) === length);
        option.lastElementChild.textContent = t.activation_length.replace('%s', option.dataset.length);
    }
    const checkingStatus = mobileActivationLayout.matches ? 'checking_code_short' : 'checking_code';
    const status = codeAuthPending ? checkingStatus : 'waiting';
    setActivationStatus(els.activationSessionState, status, `activation_${status}`, codeAuthPending);
}

function setActivationStatus(node, status, key = `activation_${status}`, processing = false) {
    const message = TRANSLATIONS[CURRENT_LANG][key];
    node.dataset.state = status;
    node.dataset.translate = key;
    if (processing || message.endsWith('…')) renderProcessingLabel(node, message);
    else if (node.textContent !== message) node.textContent = message;
    return message;
}

function setPreviewSessionStatus(status) {
    const defaultKey = `activation_${status}`;
    const shortKey = `${defaultKey}_short`;
    const key = mobileActivationLayout.matches && TRANSLATIONS[CURRENT_LANG][shortKey] ? shortKey : defaultKey;
    return setActivationStatus(gId('previewActivationSession'), status, key);
}

function setActivationConnection(state) {
    els.authModal.querySelectorAll('[data-activation-connection]').forEach(node => setActivationStatus(node, state));
}

function setupActivationKeyboardLayout() {
    const viewport = window.visualViewport;
    const touchLayout = window.matchMedia('(pointer: coarse)');
    let restingHeight = window.innerHeight;
    let layoutWidth = window.innerWidth;
    const update = () => {
        const height = viewport?.height ?? window.innerHeight;
        if (layoutWidth !== window.innerWidth || (!els.modalCon.classList.contains('has-activation-keyboard') && document.activeElement !== els.code)) {
            layoutWidth = window.innerWidth;
            restingHeight = window.innerHeight;
        }
        const visibleHeight = height * (viewport?.scale ?? 1);
        const layoutHeight = touchLayout.matches ? Math.max(window.innerHeight, restingHeight) : window.innerHeight;
        const keyboardOpen = mobileActivationLayout.matches && els.authModal.classList.contains('active') &&
            layoutHeight - visibleHeight > 120;
        els.modalCon.classList.toggle('has-activation-keyboard', keyboardOpen);
        if (keyboardOpen) {
            els.modalCon.style.setProperty('--activation-viewport-height', `${height}px`);
            els.modalCon.style.setProperty('--activation-viewport-top', `${viewport?.offsetTop ?? 0}px`);
        }
    };
    window.addEventListener('resize', update);
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    els.code.addEventListener('focus', update);
}

async function checkActivationConnection() {
    const requestId = currentAuthRequestId;
    setActivationConnection('checking');
    const result = await safeFetch({ type: currentUser ? 'check_ban_status' : 'server_time' }, AbortSignal.timeout?.(8000));
    if (requestId === currentAuthRequestId) {
        setActivationConnection(result.success ? 'connected' : 'unavailable');
    }
    return result;
}
function formatLocalTime(dateObj, lang) {
    try {
        const formatter = new Intl.DateTimeFormat('en-US', {
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
        });
        const parts = formatter.formatToParts(dateObj);
        const p = {};
        parts.forEach(part => { p[part.type] = part.value; });
        let hr = p.hour === '24' ? '00' : p.hour;

        // 端末のタイムゾーンオフセットを取得してGMT表記を作成
        const offset = -dateObj.getTimezoneOffset();
        const sign = offset >= 0 ? '+' : '-';
        const pad = n => String(Math.floor(Math.abs(n))).padStart(2, '0');
        const gmt = `GMT${sign}${pad(offset / 60)}:${pad(offset % 60)}`;

        const mInt = parseInt(p.month, 10) - 1;
        // ★ 修正: 英語とロシア語の月名をフルスペルに戻しました
        const enMonths = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        const ruMonths = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

        switch(lang) {
            case 'ja': case 'zh': case 'zh-TW':
                return `${p.year}年${p.month}月${p.day}日 ${hr}:${p.minute}:${p.second} ${gmt}`;
            case 'ko':
                return `${p.year}년 ${p.month}월 ${p.day}일 ${hr}:${p.minute}:${p.second} ${gmt}`;
            case 'ru':
                return `${p.day} ${ruMonths[mInt]} ${p.year} г. ${hr}:${p.minute}:${p.second} ${gmt}`;
            case 'en': default:
                return `${enMonths[mInt]} ${p.day}, ${p.year} ${hr}:${p.minute}:${p.second} ${gmt}`;
        }
    } catch (e) {
        return dateObj.toLocaleString();
    }
}
function getFormattedCurrentTime(lang) {
    return formatLocalTime(getServerDate(), lang);
}

function formatSavedTime(timeStr, lang) {
    if (!timeStr) return "";
    let d = new Date(timeStr);
    
    if (isNaN(d.getTime())) {
        d = new Date(timeStr.replace(/-/g, '/').replace(/ JST| KST| CST/gi, ''));
    }
    if (isNaN(d.getTime())) return timeStr;
    return formatLocalTime(d, lang);
}

function generateErrorCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+';
    let code = '';
    for(let i=0; i<20; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
    return code + '.' + Math.floor(Math.random()*10) + '.' + Math.floor(Math.random()*10);
}

const TRANSLATIONS={
 ja:{
  header_brand:"kiryu11 X", hero_title:"kiryu11 X", hero_sub:"アクセス権限とリソースの管理。コードを入力してコンテンツを解除してください。",
  card1_title:"ホーム", tab_store:"ストア", card3_title:"サポート",
  redemption_badge:"コード引き換え", redemption_formats:"対応するアクティベーションコード形式",
  activation_count: "入力文字数",
  activation_length: "%s桁",
  activation_service: "アクティベーションサービス",
  purchase_service: "購入サービス",
  activation_server: "認証サーバー",
  activation_session: "認証セッション",
  activation_unverified: "未確認",
  activation_checking: "接続確認中",
  activation_connected: "接続確認済み",
  activation_unavailable: "接続を確認できません",
  activation_waiting: "入力待機中",
  activation_checking_code: "アクティベーションコード確認中",
  activation_checking_code_short: "コード確認中",
  activation_intro: "コンテンツを認証するために、アクティベーションコードを入力してください。",
  activation_processing: "認証処理中…",
  activation_usable: "アクティベーションコード使用可能",
  activation_invalid: "アクティベーションコード使用不可(無効)",
  activation_used: "アクティベーションコード使用不可(使用済み)",
  activation_owned_partial: "一部のコンテンツが所有済み",
  activation_owned_all: "すべてのコンテンツが所有済み",
  activation_owned_all_short: "所有済み(すべて)",
  activation_owned_partial_short: "所有済み(一部)",
  activation_usable_short: "コード使用可能",
  activation_used_short: "コード使用不可(使用済み)",
  activation_invalid_short: "コード使用不可(無効)",
  activation_validating: "ライセンス確認中…",
  activation_granting_progress: "アカウントへの付与処理中…",
  activation_complete_title: "アクティベーション完了",
  activation_license_valid: "ライセンス有効",
  activation_granting: "アカウントへの付与",
  activation_finalizing: "最終確認",
  activation_done: "完了",
  activation_completed: "認証完了",
  home_loading: "読み込み中",
  modal_title:"認証する",modal_placeholder:"アクティベーションコード",modal_btn_auth:"確認",
  msg_verifying:"確認中",msg_success_btn:"成功",
  msg_invalid:"このアクティベーションコードは無効です。",msg_used:"このアクティベーションコードは使用済みです。",msg_error:"エラーが発生しました。", 
  msg_already_owned: "このコンテンツは既に所有しています。", msg_already_owned_mobile: "コンテンツを選択してダウンロードしてください。", btn_open_library: "ライブラリを開く",
  success_badge:"コードが認証されました。",
  preview_title: "コンテンツの確認",
  preview_desc: "続行すると、以下のコンテンツが有効化されます:",
  preview_already_owned: "このコードに含まれる以下のコンテンツを所有しているため、認証できません。",
  success_title_final: "認証成功!!",
  success_desc: "以下のコンテンツが有効化されました:",
  success_desc_mobile: "以下のコンテンツが有効されました:",
  success_msg_box: "正常に処理されました。\nコンテンツを選択してダウンロードしてください。",
  error_title_prefix: "エラー",
  error_used_msg: "このアクティベーションコードは使用済みです。",
  error_locked_msg: "このコンテンツは解禁していません。",
  error_expired_msg: "このコンテンツは配信終了しました。", btn_expired: "配信終了",
  error_owned_msg: "既に所有しているようです。",
  error_owned_sub: "コンテンツを選択してダウンロードしてください。",
  btn_close:"閉じる",btn_continue:"認証",btn_download:"ダウンロード", btn_buy:"購入する", 
  
  preview_buy_title: "購入確認",
  preview_buy_desc: "以下のコンテンツを %s ポイントで購入します:",
  btn_buy_confirm: "購入確定",
  success_buy_title: "購入完了!!",
  success_buy_desc: "以下のコンテンツが正常に処理されました。",
  error_points_title: "ポイント不足",
  error_points_msg: "ポイントが不足しています。",
  error_points_sub: "現在: %1 ポイント / 必要: %2 ポイント ",
  success_pt_title: "ポイントチャージ完了",
  success_pt_msg: "%s ポイントが追加されました。",

  footer_admin:"システム管理者",
  menu_login: "ログイン", menu_account: "アカウント", lib_updating: "読み込み中",
  label_logged_in: "個人識別子", label_library: "ライブラリ", label_welcome: "ようこそ", label_sync_desc: "ログインして同期を開始",
  tab_login: "ログイン", tab_signup: "新規登録", form_email: "ユーザー名", form_pass: "パスワード",
  btn_login_action: "ログイン", btn_signup_action: "登録する", btn_logout: "退出",
  msg_empty_lib: "配信されていません。",
  msg_logging_in: "ログイン中", msg_signing_up: "新規作成中",
  label_store_cat: "ストア", label_available: "利用可能",
  content_refresh_error: "更新に失敗しました。もう一度お試しください。",
  language_load_error: "翻訳されたコンテンツを取得できませんでした。もう一度お試しください。",
  language_loading: "コンテンツの翻訳を読み込み中",
  btn_redeem_code: "コード認証", btn_hero_download: "ダウンロード",
  status_owned: "所有済み", status_locked: "未所有",
  btn_have_code: "アクティベーションコードをお持ちですか?",
  login_desc: "利用するにはアカウントが必要です。<br>ログインでお困りの場合は<a href='support.html' style='color: var(--primary); text-decoration: underline; font-weight: 700;'>こちら</a>",
  msg_login_empty: "ユーザー名とパスワードを入力してください。",
  msg_login_invalid: "無効なユーザー名またはパスワードです。", ban_title: "アカウント停止中", ban_message: "すべての機能へのアクセスが遮断されています。",
  modal_acc_title:"パスワード変更", modal_acc_userid:"個人識別子", modal_acc_change_pass:"パスワードの変更", modal_acc_btn_change:"パスワードを変更", acc_pass_curr:"現在のパスワード", acc_pass_new:"新しいパスワード", acc_pass_conf:"新しいパスワード (確認用)", msg_acc_err_empty:"すべての項目を入力してください", msg_acc_err_len:"パスワードは6文字以上にしてください", msg_acc_err_match:"パスワードが一致しません", msg_acc_changing:"変更中...", msg_acc_success:"パスワードを変更しました！", btn_history: "利用履歴", modal_history_title: "利用履歴", history_empty: "履歴がありません。",
  manage_title: "ダウンロード管理", manage_desc: "ダウンロードするコンテンツを選択してください:", footer_terms: "利用規約"
 },
 en:{
  header_brand:"kiryu11 X", hero_title:"kiryu11 X", hero_sub:"Manage your access and resources. Redeem your code to unlock exclusive content.",
  card1_title:"Home", tab_store:"Store", card3_title:"Support",
  redemption_badge:"Redeem Code", redemption_formats:"Supported Activation Code Formats",
  activation_count: "Characters entered",
  activation_length: "%s characters",
  activation_service: "Activation Service",
  purchase_service: "Purchase Service",
  activation_server: "Activation Server",
  activation_session: "Activation Session",
  activation_unverified: "Unverified",
  activation_checking: "Checking Connection",
  activation_connected: "Connection Verified",
  activation_unavailable: "Could not verify connection",
  activation_waiting: "Waiting for input",
  activation_checking_code: "Checking Activation Code",
  activation_checking_code_short: "Checking Code",
  activation_intro: "Enter your Activation Code to activate the content.",
  activation_processing: "Processing Activation…",
  activation_usable: "Activation Code available",
  activation_invalid: "Activation Code unavailable (invalid)",
  activation_used: "Activation Code unavailable (already used)",
  activation_owned_partial: "Some content already owned",
  activation_owned_all: "All content already owned",
  activation_owned_all_short: "Owned (all)",
  activation_owned_partial_short: "Owned (some)",
  activation_usable_short: "Code available",
  activation_used_short: "Code unavailable (already used)",
  activation_invalid_short: "Code unavailable (invalid)",
  activation_validating: "Verifying License…",
  activation_granting_progress: "Granting Entitlements…",
  activation_complete_title: "Activation Complete",
  activation_license_valid: "License Valid",
  activation_granting: "Adding to your Account",
  activation_finalizing: "Final Verification",
  activation_done: "Complete",
  activation_completed: "Activation Complete",
  home_loading: "Loading",
  modal_title:"Activation Code",modal_placeholder:"Activation Code",modal_btn_auth:"CHECK",
  msg_verifying:"Checking",msg_success_btn:"Success",
  msg_invalid:"This Activation Code is invalid.",msg_used:"This Activation Code has already been used.",msg_error:"Error occurred", 
  msg_already_owned: "You already own this content.", msg_already_owned_mobile: "Please select and download the content.", btn_open_library: "Open Library",
  success_badge:"Activation Code Verified",
  preview_title: "Check Content Details",
  preview_desc: "If you continue, you will activate the following content:",
  preview_already_owned: "This Code can’t be redeemed because you already own the following content included in it.",
  success_title_final: "Activation Successful!!",
  success_desc: "The following content has been activated:",
  success_desc_mobile: "The following content has been activated:",
  success_msg_box: "Processed successfully.\nPlease select and download your content.",
  error_title_prefix: "Error",
  error_used_msg: "This Activation Code has already been used.",
  error_locked_msg: "This content has not been released.",
  error_expired_msg: "This content is no longer available.", btn_expired: "No longer available",
  error_owned_msg: "You already own this content.",
  error_owned_sub: "Please select and download the content.",
  btn_close:"CLOSE",btn_continue:"REDEEM",btn_download:"DOWNLOAD", btn_buy:"BUY",
  
  preview_buy_title: "Confirm Purchase",
  preview_buy_desc: "You will purchase the following content for %s Point:",
  btn_buy_confirm: "CONFIRM",
  success_buy_title: "Purchase Complete!!",
  success_buy_desc: "The following content has been processed successfully.",
  error_points_title: "Insufficient Points",
  error_points_msg: "You do not have enough points.",
  error_points_sub: "Current: %1 Point  / Required: %2 Point ",
  success_pt_title: "Point Charge Complete",
  success_pt_msg: "%s Point has been added.",

  footer_admin:"Enforcement Administrator",
  menu_login: "Login", menu_account: "Account", lib_updating: "Loading",
  label_logged_in: "USER ID", label_library: "Library", label_welcome: "Welcome", label_sync_desc: "Login to sync content.",
  tab_login: "Login", tab_signup: "Sign Up", form_email: "User Number", form_pass: "Password",
  btn_login_action: "Login", btn_signup_action: "Sign Up", btn_logout: "Exit",
  msg_empty_lib: "No content available.",
  msg_logging_in: "Logging in", msg_signing_up: "Creating account",
  label_store_cat: "Store", label_available: "Available",
  content_refresh_error: "Could not refresh content. Try again.",
  language_load_error: "Could not load the translated content. Try again.",
  language_loading: "Loading translated content",
  btn_redeem_code: "Redeem Code", btn_hero_download: "DOWNLOAD",
  status_owned: "Owned", status_locked: "Not Owned",
  btn_have_code: "Do you have an Activation Code?",
  login_desc: "An account is required to use this service.<br>If you cannot log in, please contact us <a href='support.html' style='color: var(--primary); text-decoration: underline; font-weight: 700;'>here</a>.",
  msg_login_empty: "Please enter Personal Identifier and Password.",
  msg_login_invalid: "Invalid Personal Identifier or Password.", ban_title: "Account Banned", ban_message: "Access to all system functions has been denied.",
  modal_acc_title:"Change Password", modal_acc_userid:"Personal Identifier", modal_acc_change_pass:"Change Password", modal_acc_btn_change:"Update Password", acc_pass_curr:"Current Password", acc_pass_new:"New Password", acc_pass_conf:"Confirm New Password", msg_acc_err_empty:"Please fill in all fields", msg_acc_err_len:"Password must be at least 6 characters", msg_acc_err_match:"Passwords do not match", msg_acc_changing:"Updating...", msg_acc_success:"Password changed successfully!", btn_history: "Usage History", modal_history_title: "Usage History", history_empty: "No history found.",
  manage_title: "Manage Downloads", manage_desc: "Please select the content you want to download:", footer_terms: "Terms of Service"
 },
 zh:{ 
  header_brand:"kiryu11 X", hero_title:"kiryu11 X", hero_sub:"管理您的访问权限和资源。兑換产品代码以解锁独家内容。", 
  card1_title:"首页", tab_store:"商店", card3_title:"支持", 
  redemption_badge:"兑换代码", redemption_formats:"支持的激活码格式",
  activation_count: "已输入字符数",
  activation_length: "%s 个字符",
  activation_service: "激活服务",
  purchase_service: "购买服务",
  activation_server: "激活服务器",
  activation_session: "激活会话",
  activation_unverified: "未确认",
  activation_checking: "正在检查连接",
  activation_connected: "连接已确认",
  activation_unavailable: "无法确认连接",
  activation_waiting: "等待输入",
  activation_checking_code: "正在检查激活码",
  activation_checking_code_short: "正在检查代码",
  activation_intro: "请输入激活码以激活内容。",
  activation_processing: "正在处理激活…",
  activation_usable: "激活码可用",
  activation_invalid: "激活码不可用（无效）",
  activation_used: "激活码不可用（已使用）",
  activation_owned_partial: "已拥有部分内容",
  activation_owned_all: "已拥有全部内容",
  activation_owned_all_short: "已拥有（全部）",
  activation_owned_partial_short: "已拥有（部分）",
  activation_usable_short: "代码可用",
  activation_used_short: "代码不可用（已使用）",
  activation_invalid_short: "代码不可用（无效）",
  activation_validating: "正在验证许可证…",
  activation_granting_progress: "正在向你的账户授予使用权限…",
  activation_complete_title: "激活完成",
  activation_license_valid: "许可证有效",
  activation_granting: "添加到账户",
  activation_finalizing: "最终确认",
  activation_done: "完成",
  activation_completed: "激活完成",
  home_loading: "正在加载",
  modal_title:"激活代码",modal_placeholder:"激活代码",modal_btn_auth:"检查",
  msg_verifying:"正在检查",msg_success_btn:"成功", 
  msg_invalid:"该激活代码无效。",msg_used:"此激活代码已被激活。",msg_error:"错误", 
  msg_already_owned: "您已经拥有此内容。", msg_already_owned_mobile: "请选择并下载内容。", btn_open_library: "打开库",
  success_badge:"代码已检查",
  preview_title: "确认内容详情",
  preview_desc: "继续操作将激活以下内容:",
  preview_already_owned: "你已拥有此激活码包含的以下内容，因此无法使用此激活码。",
  success_title_final: "激活成功!!",
  success_desc: "以下内容激活成功:",
  success_desc_mobile: "以下内容已激活:",
  success_msg_box: "处理成功。\n请选择并下载内容。",
  error_title_prefix: "错误",
  error_used_msg: "此激活代码已被激活。",
  error_locked_msg: "此内容尚未发布。",
  error_expired_msg: "此内容已停止提供。", btn_expired: "停止提供",
  error_owned_msg: "您已拥有此项目。",
  error_owned_sub: "请选择并下载内容。",
  btn_close:"关闭",btn_continue:"兌換",btn_download:"下载", btn_buy:"购买", 
  
  preview_buy_title: "确认购买",
  preview_buy_desc: "您将使用 %s 积分购买以下内容:",
  btn_buy_confirm: "确认购买",
  success_buy_title: "购买完成",
  success_buy_desc: "以下内容已成功处理。",
  error_points_title: "积分不足",
  error_points_msg: "您的积分不足。",
  error_points_sub: "当前: %1 积分 / 需要: %2 积分",
  success_pt_title: "积分充值完成",
  success_pt_msg: "已添加 %s 积分",

  footer_admin:"系统管理员",
  menu_login: "登录", menu_account: "账户", lib_updating: "正在加载",
  label_logged_in: "用户ID", label_library: "我的库", label_welcome: "欢迎", label_sync_desc: "登录以同步内容",
  tab_login: "登录", tab_signup: "注册", form_email: "账户名", form_pass: "密码",
  btn_login_action: "登录", btn_signup_action: "注册", btn_logout: "退出",
  msg_empty_lib: "此处无内容。",
  msg_logging_in: "正在登录", msg_signing_up: "正在注册",
  label_store_cat: "商店", label_available: "可用",
  content_refresh_error: "刷新失败，请重试。",
  language_load_error: "无法加载翻译内容，请重试。",
  language_loading: "正在加载翻译内容",
  btn_redeem_code: "兑換代码", btn_hero_download: "下载",
  status_owned: "已拥有", status_locked: "未拥有",
  btn_have_code: "有激活代码吗？",
  login_desc: "使用本服务需要账户。<br>如果您无法登录，请在<a href='support.html' style='color: var(--primary); text-decoration: underline; font-weight: 700;'>此处</a>查询。",
  msg_login_empty: "请输入用户名和密码。",
  msg_login_invalid: "用户名或密码无效。", ban_title: "账号已被封禁", ban_message: "所有功能的访问权限已被彻底阻断。",
  modal_acc_title:"更改密码", modal_acc_userid:"个人标识符", modal_acc_change_pass:"修改密码", modal_acc_btn_change:"修改密码", acc_pass_curr:"当前密码", acc_pass_new:"新密码", acc_pass_conf:"确认新密码", msg_acc_err_empty:"请填写所有字段", msg_acc_err_len:"密码长度至少为6个字符", msg_acc_err_match:"两次输入的新密码不一致", msg_acc_changing:"正在修改...", msg_acc_success:"密码修改成功！", btn_history: "使用记录", modal_history_title: "使用记录", history_empty: "没有记录。",
  manage_title: "下载管理", manage_desc: "请选择要下载的内容:", footer_terms: "服务条款"
 },
 "zh-TW":{ 
  header_brand:"kiryu11 X", hero_title:"kiryu11 X", hero_sub:"管理您的存取權限與資源。啟用產品代碼以解鎖獨家內容。", 
  card1_title:"首頁", tab_store:"商店", card3_title:"支援", 
  redemption_badge:"兌換代碼", redemption_formats:"支援的啟用代碼格式",
  activation_count: "已輸入字元數",
  activation_length: "%s 個字元",
  activation_service: "啟用服務",
  purchase_service: "購買服務",
  activation_server: "啟用伺服器",
  activation_session: "啟用工作階段",
  activation_unverified: "未確認",
  activation_checking: "正在檢查連線",
  activation_connected: "連線已確認",
  activation_unavailable: "無法確認連線",
  activation_waiting: "等待輸入",
  activation_checking_code: "正在檢查啟用代碼",
  activation_checking_code_short: "正在檢查代碼",
  activation_intro: "請輸入啟用代碼以啟用內容。",
  activation_processing: "正在處理啟用…",
  activation_usable: "啟用代碼可用",
  activation_invalid: "啟用代碼無法使用（無效）",
  activation_used: "啟用代碼無法使用（已使用）",
  activation_owned_partial: "已擁有部分內容",
  activation_owned_all: "已擁有所有內容",
  activation_owned_all_short: "已擁有（全部）",
  activation_owned_partial_short: "已擁有（部分）",
  activation_usable_short: "代碼可用",
  activation_used_short: "代碼無法使用（已使用）",
  activation_invalid_short: "代碼無法使用（無效）",
  activation_validating: "正在驗證授權…",
  activation_granting_progress: "正在將使用權限授予你的帳戶…",
  activation_complete_title: "啟用完成",
  activation_license_valid: "授權有效",
  activation_granting: "加入帳戶",
  activation_finalizing: "最終確認",
  activation_done: "完成",
  activation_completed: "啟用完成",
  home_loading: "正在載入",
  modal_title:"啟用代碼",modal_placeholder:"啟用代碼",modal_btn_auth:"檢查",
  msg_verifying:"正在檢查",msg_success_btn:"成功", 
  msg_invalid:"該啟用代碼無效。",msg_used:"此啟用代碼已啟用。",msg_error:"錯誤", 
  msg_already_owned: "您已經擁有此內容。", msg_already_owned_mobile: "請選擇內容並下載。", btn_open_library: "打開庫",
  success_badge:"啟用代碼已檢查",
  preview_title: "查看內容",
  preview_desc: "如果您繼續，您將收到以下內容:",
  preview_already_owned: "你已擁有此啟用代碼包含的以下內容，因此無法使用此啟用代碼。",
  success_title_final: "啟用成功!!",
  success_desc: "該代碼已啟用以下內容:",
  success_desc_mobile: "已啟用以下內容:",
  success_msg_box: "已成功處理。\n請選擇內容並下載",
  error_title_prefix: "錯誤",
  error_used_msg: "此啟用代碼已啟用。",
  error_locked_msg: "此內容尚未發佈。",
  error_expired_msg: "此內容已結束配信。", btn_expired: "結束配信",
  error_owned_msg: "你已經擁有了。",
  error_owned_sub: "請選擇內容並下載。",
  btn_close:"關閉",btn_continue:"兌換",btn_download:"下載", btn_buy:"購買", 
  
  preview_buy_title: "確認購買",
  preview_buy_desc: "您將使用 %s 積分購買以下內容:",
  btn_buy_confirm: "確認購買",
  success_buy_title: "購買完成",
  success_buy_desc: "以下內容已成功處理",
  error_points_title: "積分不足",
  error_points_msg: "您的積分不足",
  error_points_sub: "當前: %1 積分 / 需要: %2 積分",
  success_pt_title: "積分儲值完成",
  success_pt_msg: "已新增 %s 積分",

  footer_admin:"系統管理員",
  menu_login: "登入", menu_account: "帳戶", lib_updating: "載入中",
  label_logged_in: "用戶ID", label_library: "我的庫", label_welcome: "歡迎", label_sync_desc: "登入以同步內容",
  tab_login: "登入", tab_signup: "註冊", form_email: "帳號名稱", form_pass: "密碼",
  btn_login_action: "登入", btn_signup_action: "註冊", btn_logout: "退出",
  msg_empty_lib: "沒有內容。",
  msg_logging_in: "正在登入中...", msg_signing_up: "正在註冊中",
  label_store_cat: "商店", label_available: "可用",
  content_refresh_error: "更新失敗，請重試。",
  language_load_error: "無法載入翻譯內容，請重試。",
  language_loading: "正在載入翻譯內容",
  btn_redeem_code: "兌換代碼", btn_hero_download: "下載",
  status_owned: "已擁有", status_locked: "未擁有",
  btn_have_code: "您有啟用代碼嗎？",
  login_desc: "使用本服務需要帳戶。<br>如果您無法登入，請在<a href='support.html' style='color: var(--primary); text-decoration: underline; font-weight: 700;'>此處</a>查詢。",
  msg_login_empty: "請輸入使用者名稱和密碼。",
  msg_login_invalid: "使用者名稱或密碼無效。", ban_title: "帳號已被封鎖", ban_message: "所有功能的存取權限已被徹底阻斷。",
  modal_acc_title:"更改密碼", modal_acc_userid:"個人識別碼", modal_acc_change_pass:"修改密碼", modal_acc_btn_change:"提交修改", acc_pass_curr:"當前密碼", acc_pass_new:"新密碼", acc_pass_conf:"確認新密碼", msg_acc_err_empty:"請填寫所有欄位", msg_acc_err_len:"密碼長度至少為6個字符", msg_acc_err_match:"兩次輸入的新密碼不一致", msg_acc_changing:"正在修改...", msg_acc_success:"密碼修改成功！", btn_history: "使用紀錄", modal_history_title: "使用紀錄", history_empty: "沒有紀錄。",
  manage_title: "下載管理", manage_desc: "請選擇要下載的内容:", footer_terms: "服務條款"
 },
 ko:{ 
  header_brand:"kiryu11 X", hero_title:"kiryu11 X", hero_sub:"액세스 권한 및 리소스 관리. 제품 코드를 사용하여 콘텐츠 잠금을 해제하세요.", 
  card1_title:"홈", tab_store:"상점", card3_title:"지원", 
  redemption_badge:"코드 교환", redemption_formats:"지원하는 활성화 코드 형식",
  activation_count: "입력한 문자 수",
  activation_length: "%s자",
  activation_service: "활성화 서비스",
  purchase_service: "구매 서비스",
  activation_server: "활성화 서버",
  activation_session: "활성화 세션",
  activation_unverified: "미확인",
  activation_checking: "연결 확인 중",
  activation_connected: "연결 확인됨",
  activation_unavailable: "연결을 확인할 수 없음",
  activation_waiting: "입력 대기 중",
  activation_checking_code: "활성화 코드 확인 중",
  activation_checking_code_short: "코드 확인 중",
  activation_intro: "콘텐츠를 활성화하려면 활성화 코드를 입력해 주세요.",
  activation_processing: "활성화 처리 중…",
  activation_usable: "활성화 코드 사용 가능",
  activation_invalid: "활성화 코드 사용 불가(유효하지 않음)",
  activation_used: "활성화 코드 사용 불가(이미 사용됨)",
  activation_owned_partial: "일부 콘텐츠를 이미 보유함",
  activation_owned_all: "모든 콘텐츠를 이미 보유함",
  activation_owned_all_short: "보유 중(전체)",
  activation_owned_partial_short: "보유 중(일부)",
  activation_usable_short: "코드 사용 가능",
  activation_used_short: "코드 사용 불가(이미 사용됨)",
  activation_invalid_short: "코드 사용 불가(유효하지 않음)",
  activation_validating: "라이선스 확인 중…",
  activation_granting_progress: "계정에 이용 권한 부여 중…",
  activation_complete_title: "활성화 완료",
  activation_license_valid: "유효한 라이선스",
  activation_granting: "계정에 추가",
  activation_finalizing: "최종 확인",
  activation_done: "완료",
  activation_completed: "활성화 완료",
  home_loading: "로드 중",
  modal_title:"활성화 코드",modal_placeholder:"활성화 코드",modal_btn_auth:"확인",
  msg_verifying:"확인 중",msg_success_btn:"성공", 
  msg_invalid:"유효하지 않은 코드입니다.",msg_used:"이 코드는 이미 사용되었습니다.",msg_error:"오류", 
  msg_already_owned: "이미 이 콘텐츠를 소유하고 있습니다.", msg_already_owned_mobile: "콘텐츠를 선택하여 다운로드해 주세요.", btn_open_library: "라이브러리 열기",
  success_badge:"코드 인증됨",
  preview_title: "콘텐츠 확인",
  preview_desc: "계속하면 다음 콘텐츠를 받게됩니다:",
  preview_already_owned: "이 코드에 포함된 다음 콘텐츠를 이미 보유하고 있어 코드를 사용할 수 없습니다.",
  success_title_final: "교환 완료!!",
  success_desc: "다음 콘텐츠가 활성화되었습니다:",
  success_desc_mobile: "다음 콘텐츠가 활성화되었습니다:",
  success_msg_box: "정상적으로 처리되었습니다.\n콘텐츠를 선택하여 다운로드해 주세요.",
  error_title_prefix: "오류",
  error_used_msg: "이 코드는 이미 사용되었습니다.",
  error_locked_msg: "이 콘텐츠는 아직 출시되지 않았습니다.", 
  error_expired_msg: "이 콘텐츠는 배포가 종료되었습니다.", btn_expired: "제공 종료",
  error_owned_msg: "이미 가지고 있습니다.",
  error_owned_sub: "콘텐츠를 선택하여 다운로드해 주세요.",
  btn_close:"닫기",btn_continue:"사용",btn_download:"다운로드", btn_buy:"구매", 
  
  preview_buy_title: "구매 확인",
  preview_buy_desc: "다음 콘텐츠를 %s 포인트로 구매합니다:",
  btn_buy_confirm: "구매 확정",
  success_buy_title: "구매 완료",
  success_buy_desc: "다음 콘텐츠가 정상적으로 처리되었습니다.",
  error_points_title: "포인트 부족",
  error_points_msg: "포인트가 부족합니다.",
  error_points_sub: "현재: %1 포인트 / 필요: %2 포인트",
  success_pt_title: "포인트 충전 완료",
  success_pt_msg: "%s 가 추가되었습니다.",

  footer_admin:"시스템 관리자",
  menu_login: "로그인", menu_account: "계정", lib_updating: "로딩 중",
  label_logged_in: "사용자 ID", label_library: "라이브러리", label_welcome: "환영합니다", label_sync_desc: "동기화하려면 로그인",
  tab_login: "로그인", tab_signup: "가입", form_email: "계정 이름", form_pass: "비밀번호",
  btn_login_action: "로그인", btn_signup_action: "가입", btn_logout: "나오기",
  msg_empty_lib: "콘텐츠가 없습니다. ",
  msg_logging_in: "로그인 중", msg_signing_up: "계정 생성 중",
  label_store_cat: "상점", label_available: "사용 가능",
  content_refresh_error: "콘텐츠를 업데이트하지 못했습니다. 다시 시도해 주세요.",
  language_load_error: "번역된 콘텐츠를 불러오지 못했습니다. 다시 시도해 주세요.",
  language_loading: "번역된 콘텐츠를 불러오는 중",
  btn_redeem_code: "코드 교환", btn_hero_download: "다운로드",
  status_owned: "소유함", status_locked: "미소유",
  btn_have_code: "활성화 코드가 있으신가요?",
  login_desc: "이용하려면 계정이 필요합니다.<br>로그인할 수 없는 경우 <a href='support.html' style='color: var(--primary); text-decoration: underline; font 가중치: 700;'>여기</a>에서 문의해 주세요.",
  msg_login_empty: "사용자 이름과 비밀번호를 입력해 주세요.",
  msg_login_invalid: "사용자 이름 또는 비밀번호가 올바르지 않습니다.", ban_title: "계정 이용 정지", ban_message: "모든 기능에 대한 접근이 완전히 차단되었습니다.",
  modal_acc_title:"비밀번호 변경", modal_acc_userid:"개인 식별자", modal_acc_change_pass:"비밀번호 변경", modal_acc_btn_change:"비밀번호 변경", acc_pass_curr:"현재 비밀번호", acc_pass_new:"새 비밀번호", acc_pass_conf:"새 비밀번호 확인", msg_acc_err_empty:"모든 항목을 입력해주세요", msg_acc_err_len:"비밀번호는 6자 이상이어야 합니다", msg_acc_err_match:"새 비밀번호가 일치하지 않습니다", msg_acc_changing:"변경 중...", msg_acc_success:"비밀번호가 변경되었습니다!", btn_history: "이용 내역", modal_history_title: "이용 내역", history_empty: "내역이 없습니다.",
  manage_title: "다운로드 관리", manage_desc: "다운로드할 콘텐츠를 선택해 주세요:", footer_terms: "이용약관"
 },
 ru:{ 
  header_brand:"kiryu11 X", hero_title:"kiryu11 X", hero_sub:"Управление доступом и ресурсами. Активируйте код продукта для разблокировки.", 
  card1_title:"Главная", tab_store:"Магазин", card3_title:"Поддержка", 
  redemption_badge:"Активация", redemption_formats:"Поддерживаемые форматы кода активации",
  activation_count: "Введено символов",
  activation_length: "%s симв.",
  activation_service: "Сервис активации",
  purchase_service: "Сервис покупок",
  activation_server: "Сервер активации",
  activation_session: "Сессия активации",
  activation_unverified: "Не проверено",
  activation_checking: "Проверка связи",
  activation_connected: "Связь подтверждена",
  activation_unavailable: "Не удалось проверить связь",
  activation_waiting: "Ожидание ввода",
  activation_checking_code: "Проверка кода активации",
  activation_checking_code_short: "Проверка кода",
  activation_intro: "Введите код активации, чтобы активировать контент.",
  activation_processing: "Обработка активации…",
  activation_usable: "Код активации доступен",
  activation_invalid: "Код активации недоступен (недействителен)",
  activation_used: "Код активации недоступен (уже использован)",
  activation_owned_partial: "Часть контента уже приобретена",
  activation_owned_all: "Весь контент уже приобретён",
  activation_owned_all_short: "Приобретено (всё)",
  activation_owned_partial_short: "Приобретено (часть)",
  activation_usable_short: "Код доступен",
  activation_used_short: "Код недоступен (уже использован)",
  activation_invalid_short: "Код недоступен (недействителен)",
  activation_validating: "Проверка лицензии…",
  activation_granting_progress: "Предоставление прав доступа вашему аккаунту…",
  activation_complete_title: "Активация завершена",
  activation_license_valid: "Лицензия действительна",
  activation_granting: "Добавление в аккаунт",
  activation_finalizing: "Окончательная проверка",
  activation_done: "Готово",
  activation_completed: "Активация завершена",
  home_loading: "Загрузка",
  modal_title:"Код активации",modal_placeholder:"Код активации",modal_btn_auth:"Проверить",
  msg_verifying:"Подтверждение",msg_success_btn:"Успех", 
  msg_invalid:"Код активации недействителен.",msg_used:"Этот код уже активирован.",msg_error:"Ошибка", 
  msg_already_owned: "Вы уже владеете этим контентом.", msg_already_owned_mobile: "Выберите контент и загрузите.", btn_open_library: "Открыть библиотеку",
  success_badge:"Подтверждено", 
  preview_title: "Проверить контент",
  preview_desc: "Вы получите следующее содержимое:",
  preview_already_owned: "Этот код нельзя активировать, поскольку у вас уже есть следующий контент, включённый в него.",
  success_title_final: "Успешно активировано!!",
  success_desc: "Если вы продолжите, вы получите следующий контент:",
  success_desc_mobile: "Активирован следующий контент:",
  success_msg_box: "Успешно обработано.\nВыберите контент и загрузите.",
  error_title_prefix: "Ошибка",
  error_used_msg: "Этот код уже активирован.",
  error_locked_msg: "Этот контент еще не выпущен.",
  error_expired_msg: "Срок действия этого контента истек.", btn_expired: "Раздача окончена",
  error_owned_msg: "Оно у вас уже есть.",
  error_owned_sub: "Выберите контент и загрузите.",
  btn_close:"Закрыть", btn_continue:"Погасить",btn_download:"Скачать", btn_buy:"Купить", 
  
  preview_buy_title: "Подтверждение покупки",
  preview_buy_desc: "Вы приобретете следующий контент за %s Баллы:",
  btn_buy_confirm: "Подтвердить",
  success_buy_title: "Покупка завершена",
  success_buy_desc: "Следующий контент был успешно обработан.",
  error_points_title: "Недостаточно очков",
  error_points_msg: "У вас недостаточно очков.",
  error_points_sub: "Текущие: %1 Баллы / Требуется: %2 Баллы ",
  success_pt_title: "Пополнение завершено",
  success_pt_msg: "Добавлено %s Баллы",

  footer_admin:"Администратор",
  menu_login: "Вход", menu_account: "Учетная запись", lib_updating: "Загрузка",
  label_logged_in: "ID пользователя", label_library: "Библиотека", label_welcome: "Привет", label_sync_desc: "Войдите для синхронизации",
  tab_login: "Вход", tab_signup: "Регистрация", form_email: "Название счета", form_pass: "Пароль",
  btn_login_action: "Войти", btn_signup_action: "Создать", btn_logout: "Выход",
  msg_empty_lib: "Контент недоступен.",
  msg_logging_in: "Вход", msg_signing_up: "Создание",
  label_store_cat: "Магазин", label_available: "Доступно",
  content_refresh_error: "Не удалось обновить контент. Попробуйте ещё раз.",
  language_load_error: "Не удалось загрузить перевод. Попробуйте ещё раз.",
  language_loading: "Загрузка переведённого контента",
  btn_redeem_code: "Код активации", btn_hero_download: "Скачать",
  status_owned: "В наличии", status_locked: "Не в наличии",
  btn_have_code: "У вас есть Код активации?",
  login_desc: "Для использования требуется учетная запись.<br>Если вы не можете войти, пожалуйста, обратитесь <a href='support.html' style='color: var(--primary); text-decoration: underline; font-weight: 700;'>сюда</a>.",
  msg_login_empty: "Пожалуйста, введите имя пользователя и пароль.",
  msg_login_invalid: "Неверное имя пользователя или пароль.", ban_title: "Аккаунт заблокирован", ban_message: "Доступ ко всем функциям полностью заблокирован.",
  modal_acc_title:"Изменить пароль", modal_acc_userid:"Идентификатор пользователя", modal_acc_change_pass:"Изменить пароль", modal_acc_btn_change:"Сохранить", acc_pass_curr:"Текущий пароль", acc_pass_new:"Новый пароль", acc_pass_conf:"Подтвердите пароль", msg_acc_err_empty:"Пожалуйста, заполните все поля", msg_acc_err_len:"Пароль должен содержать не менее 6 символов", msg_acc_err_match:"Пароли не совпадают", msg_acc_changing:"Сохранение...", msg_acc_success:"Пароль успешно изменен!", btn_history: "История использования", modal_history_title: "История использования", history_empty: "История пуста.",
  manage_title: "Управление загрузками", manage_desc: "Выберите контент для загрузки:", footer_terms: "Условия использования"
 }
};

document.addEventListener('DOMContentLoaded', () => {
  els = {
    openAccount: gId('btnOpenAccount'),
    accountDropdown: gId('accountDropdown'),
    btnMenuRedeem: gId('btnMenuRedeem'),
    btnLogout: gId('btnLogout'),
    closeAuth: gId('modalCloseBtn'),
    authLoading: gId('authLoadingState'),
    btnPreviewClose: gId('btnPreviewClose'),
    btnSuccessClose: gId('btnSuccessClose'),
    btnErrorClose: gId('btnErrorClose'),
    authModal: gId('authModal'),
    confirm: gId('btnConfirm'),
    code: gId('activationCode'),
    heroActionBtn: gId('heroActionBtn'),
    heroBuyBtn: gId('heroBuyBtn'), 
    mobileMenuBtn: gId('mobileMenuBtn'),
    mobileNav: gId('mobileNav'),
    mobileMenuCloseBtn: gId('mobileMenuCloseBtn'),
    mobileLangTrigger: gId('mobileLangTrigger'),
    langTrigger: gId('langTrigger'),
    langMenu: gId('langMenu'),
    overlay: gId('langSelectionOverlay'),
    currentLangLabel: gId('currentLangLabel'),
    mobileCurrentLangLabel: gId('mobileCurrentLangLabel'),
    modalCon: gId('modalContainer'),
    phaseInput: gId('phase-input'),
    phasePreview: gId('phase-preview'),
    phaseSuccess: gId('phase-success'),
    phaseError: gId('phase-error'),
    errorCodeText: gId('errorCodeText'),
    errorTime: gId('errorTime'),
    errorMessage: gId('errorMessage'),
    errorSubMessage: gId('errorSubMessage'),
    errorInfoBox: gId('errorInfoBox'),
    previewImage: gId('previewImage'),
    previewTitleUnderImg: gId('previewTitleUnderImg'),
    previewLead: gId('previewLead'),
    previewTitle: gId('previewTitle'),
    previewTitleText: gId('previewTitleText'),
    previewDetailToggle: gId('previewDetailToggle'),
    previewWarningText: gId('previewWarningText'),
    previewWarningBox: gId('previewWarningBox'),
    previewCodeBox: gId('previewCodeBox'),
    previewCode: gId('previewCode'),
    previewOwnedBox: gId('previewOwnedBox'),
    previewOwnedToggle: gId('previewOwnedToggle'),
    previewOwnedMessage: gId('previewOwnedMessage'),
    previewOwnedList: gId('previewOwnedList'),
    btnPreviewRedeem: gId('btnPreviewRedeem'),
    successImage: gId('successImage2'),
    successTitleUnderImg: gId('successTitleUnderImg'),
    successBundleName: gId('successBundleName'),
    successMessageText: gId('successMessageText'),
    successTime: gId('successTime'),
    btnSuccessDownload: gId('btnSuccessDownload'),
    loggedInView: gId('loggedInView'),
    displayUserEmail: gId('displayUserEmail'),
    secLibrary: gId('secLibrary'),
    libraryListSidebar: gId('sidebarLibraryList'),
    secAvailable: gId('secAvailable'),
    availableListSidebar: gId('sidebarAvailableList'),
    heroTitle: gId('heroTitle'),
    heroDesc: gId('heroDesc'),
    heroBgImage: gId('heroBgImage'),
    activationCodeCount: gId('activationCodeCount'),
    activationCodeFormats: gId('activationCodeFormats'),
    activationServiceState: gId('activationServiceState'),
    activationSessionState: gId('activationSessionState'),
    codeInputError: gId('codeInputError'),
    loginLangTrigger: gId('loginLangTrigger'),
    loginLangMenu: gId('loginLangMenu'),
    loginLangLabel: gId('loginLangLabel'),
    btnMenuHistory: gId('btnMenuHistory'),
    btnMenuPassword: gId('btnMenuPassword'),
    historyModal: gId('historyModal'),
    closeHistoryModalBtn: gId('closeHistoryModalBtn'),
    historyListContainer: gId('historyListContainer'),
    manageModal: gId('manageModal'),
    closeManageModalBtn: gId('closeManageModalBtn'),
    manageContentList: gId('manageContentList')
  };

  refreshContentIcons();

  let sLang = localStorage.getItem('user_lang');
  if (!sLang) {
      const browserLang = (navigator.language || navigator.userLanguage || '').toLowerCase();
      if (browserLang.startsWith('ja')) { sLang = 'ja'; } 
      else if (browserLang.includes('zh-tw') || browserLang.includes('zh-hk') || browserLang.includes('zh-hant')) { sLang = 'zh-TW'; } 
      else if (browserLang.startsWith('zh')) { sLang = 'zh'; } 
      else if (browserLang.startsWith('ko')) { sLang = 'ko'; } 
      else if (browserLang.startsWith('ru')) { sLang = 'ru'; } 
      else { sLang = 'en'; }
  }
  
  setInitialLanguage(sLang, true);

  if (document.documentElement.hasAttribute('data-home-loading')) {
      gId('homeStartup')?.focus({ preventScroll: true });
  }

  // Wait for the initial session and store before revealing the page.
  const sessionReady = resumeSession().catch(error => {
      console.error('Initial home load failed:', error);
  });
  void finishHomeStartup(sessionReady).then(openInitialRedemption);
  startBanPolling(30000);
  initThemeAndParticles();
  initCustomDropdown();
  setupEventListeners();
});

async function waitForHomeAssets(main) {
    const images = Array.from(main.querySelectorAll('img')).filter(image => {
        const rect = image.getBoundingClientRect();
        return rect.width && rect.height && rect.bottom > 0 && rect.top < window.innerHeight;
    });
    if (els.heroBgImage.style.backgroundImage.startsWith('url(') && selectedHeroItem?.imageUrl) {
        const heroImage = new Image();
        heroImage.src = selectedHeroItem.imageUrl.trim();
        images.push(heroImage);
    }
    await Promise.allSettled([document.fonts?.ready, ...images.map(image => image.decode?.())]);
}

async function finishHomeStartup(sessionReady) {
    const screen = gId('homeStartup');
    const main = gId('mainContainer');
    let progressFrame;
    try {
        if (!screen || !document.documentElement.hasAttribute('data-home-loading')) {
            await sessionReady;
            return;
        }

        const meter = gId('homeStartupProgress');
        const label = meter.querySelector('.home-startup-progress-value');
        const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
        let displayed = 0;
        const countTo = (target, done) => {
            cancelAnimationFrame(progressFrame);
            const from = displayed;
            const started = performance.now();
            function update(now) {
                const percent = reducedMotion || document.hidden ? target
                    : Math.min(target, from + Math.floor(Math.max(0, now - started) / 9));
                if (percent !== displayed) {
                    displayed = percent;
                    label.textContent = `${percent}%`;
                    meter.style.setProperty('--home-loading-offset', 100 - percent);
                    meter.setAttribute('aria-valuenow', percent);
                }
                if (percent < target) progressFrame = requestAnimationFrame(update);
                else done?.();
            }
            update(started);
        };
        const pageReady = document.readyState === 'complete' ? Promise.resolve()
            : new Promise(resolve => window.addEventListener('load', resolve, { once: true }));
        // Each target caps the display until the next part of startup is ready.
        countTo(15);
        let ready = 0;
        await Promise.all([sessionReady, pageReady].map(async checkpoint => {
            await checkpoint;
            countTo(++ready * 35);
        }));
        await waitForHomeAssets(main);
        await new Promise(resolve => {
            const finish = () => {
                document.removeEventListener('visibilitychange', finishIfHidden);
                resolve();
            };
            const finishIfHidden = () => {
                if (document.hidden) countTo(100, finish);
            };
            document.addEventListener('visibilitychange', finishIfHidden);
            countTo(100, finish);
        });
        if (document.hidden) return;

        await new Promise(resolve => setTimeout(resolve, 160));
        if (document.hidden || reducedMotion) return;

        const openingBlur = 42;
        const duration = 1080;
        const started = performance.now();
        screen.style.setProperty('--home-opening-radius', '0px');
        main.style.setProperty('--home-reveal-blur', `${openingBlur}px`);
        screen.classList.add('is-revealing');
        await new Promise(resolve => {
            const timeout = setTimeout(resolve, duration + 100);
            function reveal(now) {
                if (!screen.isConnected) return;
                const progress = Math.min(1, Math.max(0, (now - started) / duration));
                const eased = 1 - (1 - progress) ** 2;
                const corner = Math.hypot(screen.clientWidth, screen.clientHeight) / 2 + 72;
                screen.style.setProperty('--home-opening-radius', `${corner * eased}px`);
                main.style.setProperty('--home-reveal-blur', `${openingBlur * (1 - progress)}px`);
                if (progress < 1) requestAnimationFrame(reveal);
                else {
                    clearTimeout(timeout);
                    resolve();
                }
            }
            requestAnimationFrame(reveal);
        });
    } catch (error) {
        console.error('Initial home transition failed:', error);
    } finally {
        cancelAnimationFrame(progressFrame);
        screen?.remove();
        try { sessionStorage.setItem('kiryu11_home_startup_seen', '1'); } catch {}
        main.style.removeProperty('--home-reveal-blur');
        document.documentElement.removeAttribute('data-home-loading');
        main.inert = false;
        main.removeAttribute('aria-busy');
        for (const id of ['sidebarAvailableList', 'sidebarLibraryList', 'mobileStoreGrid']) {
            gId(id)?.removeAttribute('aria-busy');
        }
    }
}

function showBanModal() {
    document.body.classList.add('account-is-banned');
    updatePcCodeAuthVisibility();
}

function updatePcCodeAuthVisibility() {
    const button = document.getElementById('pcSidebarCodeAuth');
    const list = document.getElementById('sidebarAvailableList');
    const banned = !!(currentUser && currentUser.isBanned);
    if (button) button.style.display = banned ? 'none' : '';
    if (list) {
        if (banned) {
            const t = (typeof TRANSLATIONS !== 'undefined' && TRANSLATIONS[CURRENT_LANG]) || {};
            list.innerHTML = `<div style="padding:10px; opacity:0.5; font-size:12px;">${t.msg_empty_lib || "配信されていません。"}</div>`;
        } else {
            list.innerHTML = '';
        }
    }
}

const checkBan = () => {
    if (currentUser && currentUser.isBanned) {
        showBanModal();
        return true;
    }
    return false;
};

function setupEventListeners() {
  document.querySelectorAll('#secAvailable [data-content-refresh], #mobileStoreView [data-content-refresh]').forEach(button => {
      window.ContentRefresh?.bind(button, refreshContentLists);
  });
  setListener(els.openAccount, 'click', (e) => {
    e.stopPropagation(); 
    updateAccountUI();
    toggleDropdown(); 
  });

  document.addEventListener('click', (e) => {
    if (els.accountDropdown && !els.accountDropdown.contains(e.target) && !els.openAccount.contains(e.target)) {
        toggleDropdown(false);
    }
  });

  if (els.btnMenuRedeem) {
      els.btnMenuRedeem.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleDropdown(false);
          if (checkBan()) return;
          openAuthModal();
      });
  }

  if (els.btnLogout) {
      els.btnLogout.addEventListener('click', (e) => {
        if(e) e.preventDefault();
        e.stopPropagation();
        logout();
      });
  }
  if (els.closeManageModalBtn) {
        els.closeManageModalBtn.addEventListener('click', () => {
            els.manageModal.classList.remove('active');
            if (window.manageModalTimer) clearInterval(window.manageModalTimer);
        });
    }
    if (els.manageModal) {
        els.manageModal.addEventListener('click', (e) => {
            if (e.target === els.manageModal) {
                els.manageModal.classList.remove('active');
                if (window.manageModalTimer) clearInterval(window.manageModalTimer);
            }
        });
    }

  const accountModal = document.getElementById('accountModal');
  const closeAccountModalBtn = document.getElementById('closeAccountModalBtn');
  const btnSubmitAccPassChange = document.getElementById('btnSubmitAccPassChange');

  // 1. パスワード変更モーダルの開く処理（btnMenuAccount から変更）
  if (els.btnMenuPassword) {
      els.btnMenuPassword.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleDropdown(false);
          if (checkBan()) return;
          if (currentUser) document.getElementById('accountModalUserId').textContent = currentUser.email;
          document.getElementById('accCurrentPass').value = '';
          document.getElementById('accNewPass').value = '';
          document.getElementById('accNewPassConfirm').value = '';
          document.getElementById('accStatusMessage').textContent = '';
          accountModal.classList.add('active');
      });
  }

  // 2. パスワード変更モーダルの閉じる処理（※元のコードをそのまま残す）
  if (closeAccountModalBtn) {
      closeAccountModalBtn.addEventListener('click', () => accountModal.classList.remove('active'));
  }
  if (accountModal) {
      accountModal.addEventListener('click', (e) => {
          if (e.target === accountModal) accountModal.classList.remove('active');
      });
  }

  // 3. 【新規追加】利用履歴モーダルの開閉処理
  if (els.btnMenuHistory) {
      els.btnMenuHistory.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleDropdown(false);
          if (checkBan()) return;
          renderHistoryModal(); // モーダルを開く前に履歴を生成
          els.historyModal.classList.add('active');
      });
  }

  if (els.closeHistoryModalBtn) {
      els.closeHistoryModalBtn.addEventListener('click', () => els.historyModal.classList.remove('active'));
  }
  
  if (els.historyModal) {
      els.historyModal.addEventListener('click', (e) => {
          if (e.target === els.historyModal) els.historyModal.classList.remove('active');
      });
  }

  if (btnSubmitAccPassChange) {
      btnSubmitAccPassChange.addEventListener('click', async () => {
          const oldP = document.getElementById('accCurrentPass').value;
          const newP = document.getElementById('accNewPass').value;
          const confP = document.getElementById('accNewPassConfirm').value;
          const status = document.getElementById('accStatusMessage');
          const t = TRANSLATIONS[CURRENT_LANG] || TRANSLATIONS.ja;

          if (!oldP || !newP || !confP) {
              status.style.color = "#FF3B30"; status.textContent = t.msg_acc_err_empty || "すべての項目を入力してください"; return;
          }
          if (newP.length < 6) {
              status.style.color = "#FF3B30"; status.textContent = t.msg_acc_err_len || "パスワードは6文字以上にしてください"; return;
          }
          if (newP !== confP) {
              status.style.color = "#FF3B30"; status.textContent = t.msg_acc_err_match || "新しいパスワードが一致しません"; return;
          }

          btnSubmitAccPassChange.textContent = t.msg_acc_changing || "変更中...";
          btnSubmitAccPassChange.disabled = true;

          try {
              const d = await safeFetch({ 
                  type: 'change_password', 
                  userId: currentUser.userId, 
                  oldPassword: oldP, 
                  newPassword: newP 
              });
              
              if (d.success) {
                  status.style.color = "var(--primary)";
                  status.textContent = t.msg_acc_success || "パスワードを変更しました！";
                  setTimeout(() => {
                      accountModal.classList.remove('active');
                      btnSubmitAccPassChange.textContent = t.modal_acc_btn_change || "パスワードを変更";
                      btnSubmitAccPassChange.disabled = false;
                  }, 1500);
              } else {
                  status.style.color = "#FF3B30";
                  status.textContent = d.message || "Invalid";
                  btnSubmitAccPassChange.textContent = t.modal_acc_btn_change || "パスワードを変更";
                  btnSubmitAccPassChange.disabled = false;
              }
          } catch(e) {
              status.style.color = "#FF3B30";
              status.textContent = t.msg_error || "通信エラーが発生しました";
              btnSubmitAccPassChange.textContent = t.modal_acc_btn_change || "パスワードを変更";
              btnSubmitAccPassChange.disabled = false;
          }
      });
  }

  setListener(els.closeAuth, 'click', closeAuthModal);
  document.addEventListener('keydown', event => {
      if ((event.key === 'Escape' || event.key === 'Esc') && (codeAuthPending || pointPurchasePending) && els.authModal.classList.contains('active')) {
          event.preventDefault();
          event.stopImmediatePropagation();
      }
  }, true);
  setListener(els.previewDetailToggle, 'click', () => {
      const panel = gId(els.previewDetailToggle.getAttribute('aria-controls'));
      setPreviewDisclosure(els.previewDetailToggle, panel, panel.hidden);
  });
  setListener(els.previewOwnedToggle, 'click', () => {
      setPreviewDisclosure(els.previewOwnedToggle, els.previewOwnedList, els.previewOwnedList.hidden);
  });
  setListener(gId('btnInputClose'), 'click', closeAuthModal);
  setListener(els.btnPreviewClose, 'click', () => {
      if(pointPurchasePending || codeAuthPending)return;
      const product = purchaseBackProduct;
      closeAuthModal();
      if(product)void window.KiryuEditionStore?.open(product);
  });
  setListener(els.btnSuccessClose, 'click', closeAuthModal);
  setListener(els.btnErrorClose, 'click', closeAuthModal);

  if(els.authModal) setListener(els.authModal, 'click', (e) => { if(e.target === els.authModal) closeAuthModal(); });

  setListener(gId('activationForm'), 'submit', event => {
      event.preventDefault();
      if (!els.confirm.disabled && !checkBan()) void performAuth(els.code.value);
  });
  document.addEventListener('visibilitychange', refreshCodePreview);
  if(els.code) {
      setupActivationKeyboardLayout();
      mobileActivationLayout.addEventListener('change', () => {
          updateActivationHeadings();
          updateActivationInputDetails();
          if (els.phasePreview.matches('.is-code-preview, .is-point-purchase-preview')) {
              renderPreviewDetails(els.previewWarningText.textContent);
          }
          if (els.phasePreview.classList.contains('is-code-preview')) {
              const status = gId('previewActivationSession').dataset.state;
              if (status) setPreviewSessionStatus(status);
          }
      });
      setListener(els.code, 'beforeinput', event => {
          const field = els.code;
          const selected = field.value.slice(field.selectionStart, field.selectionEnd);
          if (event.inputType?.startsWith('insert') && !normalizeActivationCode(selected) &&
              normalizeActivationCode(field.value).length >= MAX_ACTIVATION_CODE_LENGTH) {
              event.preventDefault();
          }
      });
      setListener(els.code, 'input', () => {
          els.code.value = formatCodeInput(els.code.value);
          clearCodeInputError();
          updateActivationInputDetails();
      });
  }

  setListener(els.heroActionBtn, 'click', event => {
      event.stopPropagation();
      if (checkBan()) return;
      if (window.innerWidth > 768 && currentHeroContext === 'owned' && selectedHeroItem) {
          openOwnedDownload(selectedHeroItem, els.heroActionBtn);
      } else if (!currentUser) {
          const signIn = new URL('Access.html', location.href);
          signIn.searchParams.set('redirect', '/redeem');
          location.assign(signIn.href);
      } else {
          openAuthModal();
      }
  });

  setListener(els.heroBuyBtn, 'click', (e) => {
     e.stopPropagation();
     if (checkBan()) return;
     if (!currentUser) {
         toggleDropdown(true);
         return;
     }
     if (selectedHeroItem && selectedHeroItem.price > 0) {
         showPurchasePreview(selectedHeroItem, selectedHeroItem.price);
     }
  });

  if (els.mobileMenuBtn) {
      els.mobileMenuBtn.addEventListener('click', () => {
          els.mobileNav.classList.add('active');
      });
  }
  if (els.mobileMenuCloseBtn) {
      els.mobileMenuCloseBtn.addEventListener('click', () => {
          els.mobileNav.classList.remove('active');
      });
  }
  if (els.mobileLangTrigger) {
      els.mobileLangTrigger.addEventListener('click', (e) => {
          e.stopPropagation();
          const list = gId('mobileLangMenu');
          list.classList.toggle('open');
      });
  }
  document.addEventListener('keydown', (e) => {
      if (homeLanguageLock) return;
      if (e.key === 'Tab' && (document.documentElement.hasAttribute('data-home-loading') || els.modalCon.classList.contains('is-auth-loading'))) {
          e.preventDefault();
          return;
      }
      if (e.key === 'Escape' || e.key === 'Esc') {
          // 1. 認証・プレビュー・成功・エラーモーダル
          if (els.authModal && els.authModal.classList.contains('active')) {
              closeAuthModal();
          }
          // 2. ダウンロード管理モーダル
          if (els.manageModal && els.manageModal.classList.contains('active')) {
              els.manageModal.classList.remove('active');
              if (window.manageModalTimer) clearInterval(window.manageModalTimer);
          }
          // 3. 利用履歴モーダル
          if (els.historyModal && els.historyModal.classList.contains('active')) {
              els.historyModal.classList.remove('active');
          }
          // 4. パスワード変更モーダル
          const accountModal = document.getElementById('accountModal');
          if (accountModal && accountModal.classList.contains('active')) {
              accountModal.classList.remove('active');
          }
          // 5. アカウント ドロップダウンメニュー
          if (els.accountDropdown && els.accountDropdown.classList.contains('open')) {
              toggleDropdown(false);
          }
          // 6. スマホ用 ナビゲーションメニュー
          if (els.mobileNav && els.mobileNav.classList.contains('active')) {
              els.mobileNav.classList.remove('active');
          }
          // 7. 各種 言語選択メニュー
          if (els.langMenu) els.langMenu.classList.remove('open');
          if (els.loginLangMenu) els.loginLangMenu.classList.remove('open');
          const mobileLangMenu = document.getElementById('mobileLangMenu');
          if (mobileLangMenu) mobileLangMenu.classList.remove('open');
      }
  });
}
function errorSummary(code,fallback) {
    return window.KiryuErrorMessages?.get(code,CURRENT_LANG) || fallback;
}

function showLockedError() {
    const t = TRANSLATIONS[CURRENT_LANG];
    currentAuthRequestId++; // 他のモーダルアニメーションをキャンセル

    els.errorCodeText.innerHTML = `<a href="/error/#error-code_3001" target="_blank" style="color: inherit; text-decoration: underline;">3001</a>`;
    els.errorTime.textContent = getFormattedCurrentTime(CURRENT_LANG);
    els.errorMessage.textContent = errorSummary('3001', t.error_locked_msg || "このコンテンツは解禁していません。");
    
    els.errorSubMessage.innerHTML = "";
    els.errorInfoBox.style.display = 'none';
    
    els.btnErrorClose.style.flex = "none";
    els.btnErrorClose.style.width = "100%";
    
    els.phaseInput.style.display = 'none';
    els.phasePreview.style.display = 'none';
    els.phaseSuccess.style.display = 'none';

    els.authModal.classList.add('active');
    els.modalCon.classList.add('is-wide');
    
    els.phaseError.style.opacity = '0';
    els.phaseError.style.display = 'flex';
    setTimeout(() => els.phaseError.style.opacity = '1', 50);
    
    refreshContentIcons();
}

function showExpiredError() {
    const t = TRANSLATIONS[CURRENT_LANG];
    currentAuthRequestId++; // 他のアニメーションをキャンセル

    els.errorCodeText.innerHTML = `<a href="/error/#error-code_3002" target="_blank" style="color: inherit; text-decoration: underline;">3002</a>`;
    els.errorTime.textContent = getFormattedCurrentTime(CURRENT_LANG);
    els.errorMessage.textContent = errorSummary('3002', t.error_expired_msg || "このコンテンツは有効期限が切れています。");
    
    els.errorSubMessage.innerHTML = "";
    els.errorInfoBox.style.display = 'none';
    
    els.btnErrorClose.style.flex = "none";
    els.btnErrorClose.style.width = "100%";
    
    els.phaseInput.style.display = 'none';
    els.phasePreview.style.display = 'none';
    els.phaseSuccess.style.display = 'none';

    els.authModal.classList.add('active');
    els.modalCon.classList.add('is-wide');
    
    els.phaseError.style.opacity = '0';
    els.phaseError.style.display = 'flex';
    setTimeout(() => els.phaseError.style.opacity = '1', 50);
    
    refreshContentIcons();
}

function showPurchaseError(userPts, price) {
    const t = TRANSLATIONS[CURRENT_LANG];
    els.errorCodeText.innerHTML = `<a href="/error/#error-code_2011" target="_blank" style="color: inherit; text-decoration: underline;">2011</a>`;
    els.errorTime.textContent = getFormattedCurrentTime(CURRENT_LANG);
    els.errorMessage.textContent = errorSummary('2011', t.error_points_msg || "ポイントが不足しています。");
    
    const subStr = t.error_points_sub || `現在: ${userPts} pt / 必要: ${price} pt`;
    els.errorSubMessage.textContent = userPts === null ? '' : subStr.replace('%1', userPts).replace('%2', price);
    els.errorInfoBox.style.display = userPts === null ? 'none' : 'flex';
    
    els.btnErrorClose.style.flex = "none";
    els.btnErrorClose.style.width = "100%";
    
    els.phasePreview.style.display = 'none';
    els.phaseSuccess.style.display = 'none';
    els.phaseError.style.display = 'flex';
    els.phaseError.style.opacity = '1';
    
    refreshContentIcons();
}

let purchaseBackProduct = null;
function activationModalHeading() {
    const title = TRANSLATIONS[CURRENT_LANG].modal_placeholder;
    return mobileActivationLayout.matches ? title : `kiryu11 ${title}`;
}

function updateActivationHeadings() {
    for (const heading of els.authModal.querySelectorAll('h2[data-translate="modal_placeholder"]')) {
        heading.textContent = activationModalHeading();
    }
}

function setPreviewHeading(key) {
    const title = key === 'modal_placeholder' ? activationModalHeading() : TRANSLATIONS[CURRENT_LANG][key];
    for (const heading of els.phasePreview.querySelectorAll('.modal-title-top, .mobile-title')) {
        heading.dataset.translate = key;
        heading.textContent = title;
    }
}

function setSuccessHeading(key) {
    const title = key === 'modal_placeholder' ? activationModalHeading() : TRANSLATIONS[CURRENT_LANG][key];
    for (const heading of els.phaseSuccess.querySelectorAll('.modal-title-top, .mobile-title')) {
        heading.dataset.translate = key;
        heading.textContent = title;
    }
}

async function fetchPurchaseBalance(userId) {
    const account = await safeFetch({ type: 'get_account_details', lang: CURRENT_LANG, _t: Date.now() }, AbortSignal.timeout?.(8000));
    const points = Number(account?.points);
    return account?.success && String(account.userId) === String(userId) && account.points != null &&
        String(account.points).trim() !== '' && Number.isSafeInteger(points) && points >= 0 ? points : null;
}

function showPurchasePreview(item, price, options = {}) {
    if (pointPurchasePending || codeAuthPending) return;
    const t = TRANSLATIONS[CURRENT_LANG];
    currentAuthRequestId++;
    const requestId = currentAuthRequestId;
    const userId = currentUser?.userId;
    const itemPrice = Number(String(price).replace(/[,\s]/g, ''));
    const processingText = POINT_PURCHASE_TEXT[CURRENT_LANG] || POINT_PURCHASE_TEXT.ja;
    stopCodePreviewChecks();
    currentContentData = { ...item };
    purchaseBackProduct = options.backProduct || null;
    els.btnPreviewClose.removeAttribute('data-translate');
    els.btnPreviewClose.textContent = window.KiryuEditionStore?.copy().back || '戻る';
    currentAuthTime = getFormattedCurrentTime(CURRENT_LANG);
    
    els.authModal.classList.add('active');
    els.modalCon.classList.add('is-wide');
    
    els.phaseInput.style.display = 'none';
    els.phaseSuccess.style.display = 'none';
    els.phaseError.style.display = 'none';
    
    const ptDesc = (t.preview_buy_desc || "以下のコンテンツを %s pt で購入します:").replace('%s', price);
    
    els.phasePreview.classList.remove('is-code-preview');
    els.phasePreview.classList.add('is-point-purchase-preview');
    els.phaseSuccess.classList.remove('is-instant-success', 'is-purchase-success');
    setPreviewHeading('preview_buy_title');
    els.previewLead.textContent = ptDesc;
    els.previewLead.hidden = false;
    
    els.previewImage.src = escapeHTML(item.imageUrl) || "https://via.placeholder.com/300";
    els.previewTitleUnderImg.textContent = item.title;
    els.previewTitleText.textContent = item.title;
    els.previewDetailToggle.textContent = item.title;
    setPreviewDisclosure(els.previewDetailToggle, els.previewWarningText, false);
    els.previewWarningText.scrollTop = 0;
    
    const description = bundleDescription(item,item.extraInfo);
    els.previewCodeBox.hidden = true;
    els.previewOwnedBox.hidden = true;
    gId('previewActivationService').hidden = true;
    gId('purchasePreviewService').hidden = false;
    const connection = gId('purchasePreviewConnection');
    const balance = gId('purchasePreviewBalance');
    setActivationStatus(connection, 'checking');
    renderProcessingLabel(balance, processingText.balanceChecking);
    delete balance.dataset.state;
    renderPreviewDetails(description);
    
    els.btnPreviewRedeem.disabled = true;
    els.btnPreviewRedeem.dataset.translate = 'btn_buy_confirm';
    els.btnPreviewRedeem.textContent = t.btn_buy_confirm;
    
    const newBtn = els.btnPreviewRedeem.cloneNode(true);
    els.btnPreviewRedeem.parentNode.replaceChild(newBtn, els.btnPreviewRedeem);
    els.btnPreviewRedeem = newBtn;
    
    newBtn.addEventListener('click', () => {
        if (!newBtn.disabled) void buyItemWithPoints(item.code, itemPrice);
    });
    
    els.phasePreview.style.display = 'flex';
    els.previewTitle.setAttribute('tabindex','-1');
    els.previewTitle.focus({preventScroll:true});
    setTimeout(() => els.phasePreview.style.opacity = '1', 50);
    void fetchPurchaseBalance(userId).then(points => {
        if (currentAuthRequestId !== requestId || currentUser?.userId !== userId || !els.authModal.classList.contains('active')) return;
        if (points === null) {
            setActivationStatus(connection, 'unavailable');
            balance.textContent = processingText.balanceError;
            return;
        }
        setActivationStatus(connection, 'connected');
        const shortfall = itemPrice - points;
        balance.dataset.state = shortfall > 0 ? 'insufficient' : 'available';
        balance.textContent = shortfall > 0
            ? `${t.error_points_title}(${shortfall.toLocaleString(CURRENT_LANG)}pt)`
            : `${points.toLocaleString(CURRENT_LANG)} pt`;
        newBtn.disabled = !(Number.isSafeInteger(itemPrice) && itemPrice >= 0 && points >= itemPrice);
    });
}
  
async function buyItemWithPoints(contentId, price) {
    if (pointPurchasePending || codeAuthPending || !currentUser) return;
    pointPurchasePending = true;
    els.closeAuth.disabled = true;
    els.btnPreviewClose.disabled = true;
    const thisRequestId = currentAuthRequestId;
    const t = TRANSLATIONS[CURRENT_LANG];
    const processingText = POINT_PURCHASE_TEXT[CURRENT_LANG] || POINT_PURCHASE_TEXT.ja;
    const codeText = CODE_AUTH_TEXT[CURRENT_LANG] || CODE_AUTH_TEXT.ja;
    const purchaseUserId = currentUser.userId;
    const showLatestBalance = points => {
        gId('purchaseProcessingBalance').textContent = `${processingText.balanceLabel}: ${points.toLocaleString(CURRENT_LANG)} pt`;
    };
    let presentation;
    const showFailure = async reason => {
        if (!presentation) return;
        await presentation.advance(processingResult(processingText.failed, reason), 'error');
        await presentation.hold();
    };
    const spinnerHtml = `<span class="loading-spinner" style="border-top-color:currentColor; width:18px; height:18px; border-width:2px; margin:0;"></span>`;
    
    els.btnPreviewRedeem.disabled = true;
    els.btnPreviewRedeem.innerHTML = spinnerHtml;
    
    try {
        presentation = startPointPurchasePresentation(price);
        const userPts = await fetchPurchaseBalance(purchaseUserId);
        if (thisRequestId !== currentAuthRequestId || !currentUser ||
            String(currentUser.userId) !== String(purchaseUserId)) return;
        if (userPts === null) {
            setActivationStatus(gId('purchaseProcessingConnection'), 'unavailable');
            throw new Error('Purchase balance unavailable');
        }
        setActivationStatus(gId('purchaseProcessingConnection'), 'connected');
        currentUser.points = userPts;
        updateAccountUI();
        showLatestBalance(userPts);
        window.dispatchEvent(new CustomEvent('points-balance-refreshed', {
            detail: { userId: purchaseUserId, points: userPts }
        }));
        if (userPts < price) {
            await showFailure(t.error_points_title);
            if (thisRequestId === currentAuthRequestId) showPurchaseError(userPts, price);
            return;
        }
        await presentation.advance(processingText.consuming);
        const data = await safeFetch({
            type: 'purchase',
            userId: currentUser.userId,
            contentId: contentId, // APIが contentId で待っている場合用
            code: contentId,      // APIが code で待っている場合用
            app_tier: 'enterprise', // ★ここを追加！
            _t: Date.now()
        });
        const alreadyOwned = data.isAlreadyOwned || data.message === 'Already owned';
        if (thisRequestId !== currentAuthRequestId) return;

        if (!data.success) {
            if (data.message === 'Not enough points') {
                await showFailure(t.error_points_title);
                if (thisRequestId === currentAuthRequestId) showPurchaseError(null, price);
                return;
            }
            await showFailure(alreadyOwned ? codeText.owned : undefined);
            if (alreadyOwned && currentUser?.userId === purchaseUserId) await fetchUserHistory();
            if (thisRequestId !== currentAuthRequestId) return;
        }

        if (data.success) {
            await presentation.advance(processingText.granting);
            currentUser.points = data.remainingPoints;
            updateAccountUI();
            showLatestBalance(Number(data.remainingPoints));
            
            // ★サーバーから最新の履歴を取得（今買ったアイテムが history[0] に入ります）
            await fetchUserHistory(); 

            await presentation.advance(processingText.complete, 'success');
            await presentation.hold();
            if (thisRequestId !== currentAuthRequestId) return;
            window.dispatchEvent(new CustomEvent('points-purchase-complete', {
                detail: { userId: currentUser.userId, points: currentUser.points, history: currentUser.history }
            }));

            // ★ スマホ版とPC版で表示を分ける＆UIの更新
            if (mobileActivationLayout.matches) {
                // スマホ版：ダウンロードボタン付きの専用モーダル関数に任せる
                const boughtItem = currentContentData.parentContentId ? (currentUser.history.find(row=>String(row.contentId)===String(currentContentData.parentContentId)) || currentUser.history[0]) : (currentUser.history[0] || currentContentData);
                showMobileItemDetail(boughtItem, true);
                if(currentContentData.isAddon){els.successTitleUnderImg.textContent=currentContentData.title;els.successBundleName.textContent=currentContentData.title;els.successImage.src=currentContentData.imageUrl||boughtItem.imageUrl||'';}
                
                // タイトルや文言を購入完了用に上書き
                setSuccessHeading('success_buy_title');
                const label = els.phaseSuccess.querySelector('.modal-label');
                if(label) label.textContent = t.success_buy_desc || "以下のコンテンツが正常に処理されました。";
                els.successMessageText.innerHTML = t.success_msg_box.replace(/\n/g, '<br>');
                
            } else {
                // PC版：モーダルを更新しつつ、背景のHeroエリアも更新
                setSuccessHeading('success_buy_title');
                const label = els.phaseSuccess.querySelector('.modal-label');
                if(label) label.textContent = t.success_buy_desc || "以下のコンテンツが正常に処理されました。";
                
                els.successImage.src = currentContentData.imageUrl || "https://via.placeholder.com/300";
                els.successTitleUnderImg.textContent = currentContentData.title;
                els.successBundleName.textContent = currentContentData.title;
                els.successMessageText.innerHTML = t.success_msg_box.replace(/\n/g, '<br>');
                els.successTime.textContent = currentAuthTime;
                
                els.btnSuccessClose.style.flex = "none";
                els.btnSuccessClose.style.width = "100%";
                els.btnSuccessDownload.style.display = "none"; // PC版はモーダル内ではなくHeroエリアでダウンロードさせる
                
                els.phasePreview.style.display = 'none';
                els.phaseSuccess.style.display = 'flex';
                els.phaseSuccess.style.opacity = '1';

                // ★ PC版のHeroエリア（背景とダウンロードボタン）を即座に更新！
                if (currentUser.history.length > 0) {
                    const parent=currentContentData.parentContentId?currentUser.history.find(row=>String(row.contentId)===String(currentContentData.parentContentId)):null;
                    updateHeroView(parent||currentUser.history[0], true); 
                }
            }
            els.phaseSuccess.classList.add('is-purchase-success');
            refreshContentIcons();
        } else {
            let specificErrorCode = data.requiresParent ? 'PARENT_CONTENT_REQUIRED' : generateErrorCode();
            if (alreadyOwned) specificErrorCode = "1011";
            els.errorCodeText.textContent = specificErrorCode;
            els.errorTime.textContent = currentAuthTime;
            const titlePrefix = els.phaseError.querySelector('[data-translate="error_title_prefix"]');
            if (titlePrefix) titlePrefix.textContent = t.error_title_prefix || "エラー";

            let errorMainText = t.error_title_prefix || "エラー";
            let errorSubText = data.message;
            let showInfoBox = true;
            
            if (alreadyOwned) {
                errorMainText = errorSummary('1011', t.error_owned_msg || "既に所有しているようです。");
                errorSubText = window.innerWidth <= 768 ? (t.msg_already_owned_mobile || "ストアからコンテンツを選択してダウンロードしてください。") : (t.error_owned_sub || "左ライブラリメニューからコンテンツを選択してダウンロードしてください。");
            }
            els.btnErrorClose.style.flex = "none";
            els.btnErrorClose.style.width = "100%";
            
            if(data.requiresParent){errorMainText=parentRequirementLead(data);errorSubText=requiredParentTitle(data)?'- '+requiredParentTitle(data):'';}
            els.errorMessage.textContent = errorMainText;
            if(showInfoBox && errorSubText) {
                els.errorSubMessage.innerHTML = escapeHTML(errorSubText).replace(/\n/g, '<br>');
                els.errorInfoBox.style.display = 'flex';
            } else {
                els.errorSubMessage.innerHTML = "";
                els.errorInfoBox.style.display = 'none';
            }
            
            els.phasePreview.style.display = 'none';
            els.phaseError.style.display = 'flex';
            els.phaseError.style.opacity = '1';
        }
    } catch(e) {
        await showFailure();
        if (thisRequestId !== currentAuthRequestId) return;
        els.errorCodeText.textContent = generateErrorCode();
        els.errorTime.textContent = currentAuthTime;
        els.errorMessage.textContent = e.message === 'Purchase balance unavailable' ? processingText.balanceError : processingText.error;
        els.errorInfoBox.style.display = 'none';
        els.btnErrorClose.style.width = '100%';
        els.phasePreview.style.display = 'none';
        els.phaseError.style.display = 'flex';
        els.phaseError.style.opacity = '1';
    } finally {
        try { await presentation?.finish(); } catch (error) { console.error('Purchase transition failed:', error); }
        pointPurchasePending = false;
        els.closeAuth.disabled = false;
        els.btnPreviewClose.disabled = false;
        els.btnPreviewRedeem.disabled = false;
        els.btnPreviewRedeem.textContent = t.btn_buy_confirm || "購入確定";
        if (els.phaseSuccess.style.display !== 'none') els.btnSuccessClose.focus();
        else if (els.phaseError.style.display !== 'none') els.btnErrorClose.focus();
    }
}

function toggleDropdown(forceState) {
    if (forceState === undefined) {
        els.accountDropdown.classList.toggle('open');
    } else if (forceState) {
        els.accountDropdown.classList.add('open');
    } else {
        els.accountDropdown.classList.remove('open');
    }
}

function setInitialLanguage(lang, immediate = false){
 localStorage.setItem('user_lang',lang); updateLanguage(lang); 
 if(immediate) { els.overlay.style.display='none'; showMainContent(); } 
 else { els.overlay.style.opacity='0'; setTimeout(()=>{ els.overlay.style.display='none'; showMainContent(); }, 500); }
}

function showMainContent() {
  gId('mainContainer').style.opacity = '1';
  refreshContentIcons();
}

async function openInitialRedemption() {
  const params = new URLSearchParams(window.location.search);
  const urlCode = params.get('code');
  const opensRedemption = location.pathname === '/redeem' || params.get('redeem') === '1';
  if (!urlCode && !opensRedemption) return;
  if (!currentUser) {
    if (urlCode) location.href = `Access.html?code=${encodeURIComponent(urlCode)}`;
    return;
  }
  if (checkBan() || els.authModal.classList.contains('active')) return;

  await openAuthModal();
  if (urlCode && els.authModal.classList.contains('active') && !els.modalCon.classList.contains('is-auth-loading')) {
    els.code.value = formatCodeInput(urlCode);
    performAuth(urlCode);
  }
}

function initCustomDropdown() {
  if(els.loginLangTrigger) {
        els.loginLangTrigger.addEventListener('click', (e) => { 
            e.stopPropagation(); 
            els.loginLangMenu.classList.toggle('open'); 
        });
    }
    els.langTrigger.addEventListener('click', (e) => { 
        e.stopPropagation(); 
        els.langMenu.classList.toggle('open'); 
    });
    document.querySelectorAll('.lang-option').forEach(opt => {
        opt.addEventListener('click', () => {
            const val = opt.getAttribute('data-value');
            
            if (opt.closest('#mobileLangMenu')) {
                gId('mobileLangMenu').classList.remove('open');
                els.mobileNav.classList.remove('active');
                els.mobileMenuBtn?.focus({ preventScroll: true });
            } else {
                els.langMenu.classList.remove('open');
                els.langTrigger.focus({ preventScroll: true });
            }
            void switchHomeLanguage(val);
        });
    });
    document.addEventListener('click', (e) => { 
        if (!els.langTrigger.contains(e.target)) els.langMenu.classList.remove('open'); 
        if (!els.accountDropdown.contains(e.target) && !els.openAccount.contains(e.target)) {
            toggleDropdown(false);
        }
        if(els.mobileLangTrigger && !els.mobileLangTrigger.contains(e.target)) {
            gId('mobileLangMenu').classList.remove('open');
        }
    });
}

let homeLanguageRequest = null;
let homeLanguageLock = null;

function setHomeLanguageLoading(loading) {
  if (loading === Boolean(homeLanguageLock)) return;

  const status = gId('homeLanguageStatus');
  if (loading) {
    const scopes = Array.from(document.querySelectorAll(
      '#mainContainer, body > .modal-overlay, body > .mobile-nav-overlay'
    ));
    homeLanguageLock = {
      unlock: scopes.filter(scope => !scope.inert),
      focus: document.activeElement
    };
    homeLanguageLock.unlock.forEach(scope => { scope.inert = true; });
    status.textContent = TRANSLATIONS[CURRENT_LANG].language_loading;
  } else {
    const { unlock, focus } = homeLanguageLock;
    homeLanguageLock = null;
    unlock.forEach(scope => { scope.inert = false; });
    status.textContent = '';
    if (focus?.isConnected && document.activeElement === document.body) {
      focus.focus({ preventScroll: true });
    }
  }

  document.documentElement.toggleAttribute('data-home-language-loading', loading);
  document.querySelectorAll('[data-home-language-region], #homeTimeCapsule').forEach(region => {
    if (loading) region.setAttribute('aria-busy', 'true');
    else region.removeAttribute('aria-busy');
  });
}

async function switchHomeLanguage(language) {
  if (!Object.hasOwn(TRANSLATIONS, language) || homeLanguageRequest?.language === language) return;
  const error = gId('homeLanguageError');
  error.textContent = '';
  homeLanguageRequest?.controller.abort();
  if (language === CURRENT_LANG || currentUser?.isBanned) {
    homeLanguageRequest = null;
    setHomeLanguageLoading(false);
    if (language !== CURRENT_LANG) {
      localStorage.setItem('user_lang', language);
      updateLanguage(language);
    }
    return;
  }

  const controller = new AbortController();
  const request = { language, controller };
  homeLanguageRequest = request;
  const user = currentUser;
  const hasAccount = user && user.userId !== 'GUEST';
  const get = type => safeFetch({ type, lang: language }, controller.signal);
  const progress = document.documentElement.style;
  progress.setProperty('--home-language-progress', '0');
  const capsule = gId('homeTimeCapsule');
  capsule?.querySelectorAll('[data-home-capsule-label]').forEach(label => {
    const key = label.dataset.homeCapsuleLabel;
    const tab = capsule.querySelector(`#homeCapsuleLinks [data-translate="${key}"]`);
    label.textContent = TRANSLATIONS[language][key];
    label.classList.toggle('active', Boolean(tab?.classList.contains('active')));
  });
  setHomeLanguageLoading(true);
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const tasks = [
      get('get_available'),
      hasAccount ? get('get_history') : null,
      hasAccount && window.updateAccountDetailLanguage ? get('get_account_details') : null,
      window.prepareHomeSupportLanguage?.(language, controller.signal)
    ];
    const total = tasks.filter(Boolean).length;
    let completed = 0;
    const [available, history, account, applySupportLanguage] = await Promise.all(tasks.map(task =>
      task?.then(result => {
        if (homeLanguageRequest === request && !controller.signal.aborted && result?.success !== false) {
          progress.setProperty('--home-language-progress', String(++completed / total));
        }
        return result;
      })
    ));
    if (homeLanguageRequest !== request || currentUser !== user) return;
    if (controller.signal.aborted || !available?.success || !Array.isArray(available.items) ||
        (hasAccount && (!history?.success || !Array.isArray(history.history))) ||
        (hasAccount && window.updateAccountDetailLanguage &&
            (!account?.success || !Array.isArray(account.history) || String(account.userId) !== String(user.userId)))) {
      throw new Error('Translated content unavailable');
    }

    localStorage.setItem('user_lang', language);
    if (history) {
      user.history = history.history;
      user.points = history.points || 0;
    }
    updateLanguage(language, account);
    if (history) selectOwnedHeroItem();
    // Any catalog request started in the previous language must not publish its response.
    availableContentRequestId++;
    historyRequestId++;
    els.libraryListSidebar.removeAttribute('aria-busy');
    els.availableListSidebar.removeAttribute('aria-busy');
    gId('mobileStoreGrid')?.removeAttribute('aria-busy');
    renderAvailableContent(available.items);
    applySupportLanguage?.();
  } catch {
    if (homeLanguageRequest === request && !currentUser?.isBanned) {
      error.textContent = TRANSLATIONS[CURRENT_LANG].language_load_error;
    }
  } finally {
    clearTimeout(timeout);
    controller.abort();
    if (homeLanguageRequest === request) {
      homeLanguageRequest = null;
      setHomeLanguageLoading(false);
    }
  }
}

function selectOwnedHeroItem() {
  if (selectedHeroItem && currentHeroContext !== 'owned') return;
  const history = currentUser.history;
  const previousCode = selectedHeroItem?.code;
  const selected = history.find(item => item.code === previousCode) || history[0];
  if (!selected) {
    if (selectedHeroItem) resetHeroToDefault();
    return;
  }
  updateHeroView(selected, true);
  const index = history.indexOf(selected);
  els.libraryListSidebar.children[index]?.classList.add('active');
}

async function logout() {
  stopBanPolling();
  try {
    await fetch(GAS_API_URL, {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'user_logout' })
    });
  } catch {}
  currentUser = null;
  window.location.replace('Access.html?logout=true');
}

function updateLanguage(lang, accountData){
  CURRENT_LANG = lang; 
  document.documentElement.lang = lang; 
  const t = TRANSLATIONS[lang]; 
  if(!t) return;
  document.querySelectorAll('[data-translate]').forEach(el => { 
    const k = el.getAttribute('data-translate'); 
    if(k !== 'news_content' && t[k]) el.innerHTML = t[k]; 
  });
  updateActivationHeadings();
  if (els.phasePreview.classList.contains('is-code-preview')) {
    const status = gId('previewActivationSession').dataset.state;
    if (status) setPreviewSessionStatus(status);
  }
  const langMap = { ja: '日本語', en: 'English', zh: '简体中文', 'zh-TW': '繁體中文', ko: '한국어', ru: 'Русский' };
  if(els.currentLangLabel) els.currentLangLabel.textContent = langMap[lang] || 'Language';
  if(els.mobileCurrentLangLabel) els.mobileCurrentLangLabel.textContent = langMap[lang] || 'Language';
  if(els.loginLangLabel) els.loginLangLabel.textContent = langMap[lang] || 'Language';
  if(t.modal_placeholder && els.code) {
    els.code.placeholder = t.modal_placeholder;
    els.code.setAttribute('aria-label', t.modal_placeholder);
    updateActivationInputDetails();
  }
  if(t.acc_pass_curr && gId('accCurrentPass')) gId('accCurrentPass').placeholder = t.acc_pass_curr;
  if(t.acc_pass_new && gId('accNewPass')) gId('accNewPass').placeholder = t.acc_pass_new;
  if(t.acc_pass_conf && gId('accNewPassConfirm')) gId('accNewPassConfirm').placeholder = t.acc_pass_conf;
  window.updateAccountDetailLanguage?.(accountData);
  updateAccountUI();
}

async function openAuthModal() {
  if (pointPurchasePending || codeAuthPending || els.modalCon.classList.contains('is-auth-loading')) return;

  const needsCheck = Boolean(currentUser);
  els.modalCon.classList.add('is-input-wide');
  els.modalCon.classList.toggle('is-auth-loading', needsCheck);
  resetAuthModal();
  els.phaseInput.inert = needsCheck;
  els.modalCon.scrollTop = 0;
  els.authModal.classList.add('active');

  if (needsCheck) {
    els.authLoading.focus({ preventScroll: true });
    const banStatus = await checkActivationConnection();
    if (banStatus.isBanned) {
      hideAuthModal();
      return;
    }
    els.authLoading.blur();
    els.modalCon.classList.remove('is-auth-loading');
    els.phaseInput.inert = false;
  } else {
    void checkActivationConnection();
  }

  if (!pointPurchasePending && !codeAuthPending) els.code.focus();
}

function closeAuthModal() {
  if (document.documentElement.hasAttribute('data-home-loading') ||
      pointPurchasePending || codeAuthPending || els.modalCon.classList.contains('is-auth-loading')) return;
  hideAuthModal();
}

function hideAuthModal() {
  stopCodePreviewChecks();
  purchaseBackProduct = null;
  els.previewCode.textContent = '';
  els.authModal.classList.remove('active');
  resetActivationInput();
  els.modalCon.classList.remove('has-activation-keyboard');
  setTimeout(() => {
    if (els.authModal.classList.contains('active')) return;
    els.modalCon.classList.remove('is-wide', 'is-input-wide', 'is-auth-loading');
    els.phaseInput.inert = false;
  }, 500);
}

function resetActivationInput() {
  clearCodeInputError();
  els.code.value = '';
  updateActivationInputDetails();
}

function resetAuthModal(){
  if (pointPurchasePending || codeAuthPending) return;
  stopCodePreviewChecks();
  currentAuthRequestId++;
  purchaseBackProduct = null;
  els.btnPreviewClose.setAttribute('data-translate','btn_close');
  els.btnPreviewClose.textContent = TRANSLATIONS[CURRENT_LANG].btn_close;
  els.phaseInput.style.display = 'flex'; els.phaseInput.style.opacity = '1';
  els.phasePreview.style.display = 'none'; els.phasePreview.style.opacity = '0';
  els.phaseSuccess.style.display = 'none'; els.phaseSuccess.style.opacity = '0';
  els.phaseError.style.display = 'none'; els.phaseError.style.opacity = '0';
  els.modalCon.classList.remove('is-wide');

  resetActivationInput();
  els.code.disabled = false;
  els.confirm.textContent=TRANSLATIONS[CURRENT_LANG].modal_btn_auth;
  setActivationConnection('unverified');
  
  els.btnSuccessClose.style.flex = "none";
  els.btnSuccessClose.style.width = "100%";
  els.btnSuccessDownload.style.display = "none";
  
  els.btnErrorClose.style.flex = "none";
  els.btnErrorClose.style.width = "100%";

  const t = TRANSLATIONS[CURRENT_LANG] || TRANSLATIONS.ja;
  els.phasePreview.classList.remove('is-code-preview', 'is-point-purchase-preview');
  setPreviewHeading('preview_title');
  els.previewLead.textContent = t.preview_desc;
  
  setSuccessHeading('success_title_final');
  const successLabel = els.phaseSuccess.querySelector('.modal-label');
  if(successLabel) successLabel.textContent = t.success_desc;
  
  refreshContentIcons();
}

let releasedHistoryRequest = null;

// Merge new release metadata into existing objects so countdown closures stay current.
async function refreshReleasedDownloadItem(item) {
    if (item.url || item.actionUrl) return true;
    if (!currentUser) return false;
    const known = (currentUser.history || []).find(entry => String(entry.code) === String(item.code) && (entry.url || entry.actionUrl));
    if (known) { Object.assign(item, known); return true; }
    const userId = currentUser.userId;
    const language = CURRENT_LANG;
    if (!releasedHistoryRequest || releasedHistoryRequest.userId !== userId || releasedHistoryRequest.language !== language) {
        const request = {
            userId,
            language,
            promise: safeFetch({ type: 'get_history', lang: language, _t: Date.now() })
        };
        releasedHistoryRequest = request;
        request.promise.finally(() => {
            if (releasedHistoryRequest === request) releasedHistoryRequest = null;
        });
    }
    const data = await releasedHistoryRequest.promise;
    if (!currentUser || currentUser.userId !== userId || language !== CURRENT_LANG || !data.success || !Array.isArray(data.history)) return false;
    const existing = new Map((currentUser.history || []).map(entry => [String(entry.code), entry]));
    currentUser.history = data.history.map(fresh => {
        const previous = existing.get(String(fresh.code));
        return previous ? Object.assign(previous, fresh) : fresh;
    });
    const fresh = currentUser.history.find(entry => String(entry.code) === String(item.code));
    if (fresh) {
        Object.assign(item, fresh);
        if (selectedHeroItem && String(selectedHeroItem.code) === String(item.code)) Object.assign(selectedHeroItem, fresh);
    }
    return Boolean(item.url || item.actionUrl);
}

function showDownloadInfoError() {
    const messages = {
        ja: 'ダウンロード情報を取得できませんでした。もう一度お試しください。',
        en: 'Unable to load download information. Please try again.',
        zh: '无法获取下载信息。请重试。',
        'zh-TW': '無法取得下載資訊。請重試。',
        ko: '다운로드 정보를 불러오지 못했습니다. 다시 시도해 주세요.',
        ru: 'Не удалось загрузить данные для скачивания. Повторите попытку.'
    };
    currentAuthRequestId++;
    [els.phaseInput, els.phasePreview, els.phaseSuccess].forEach(phase => { phase.style.display = 'none'; });
    els.errorCodeText.textContent = generateErrorCode();
    els.errorTime.textContent = getFormattedCurrentTime(CURRENT_LANG);
    els.errorMessage.textContent = messages[CURRENT_LANG] || messages.ja;
    els.errorInfoBox.style.display = 'none';
    els.btnErrorClose.style.flex = 'none';
    els.btnErrorClose.style.width = '100%';
    els.phaseError.style.display = 'flex';
    els.phaseError.style.opacity = '1';
    els.modalCon.classList.add('is-wide');
    els.authModal.classList.add('active');
}

async function openOwnedDownload(item, trigger) {
    if (checkBan()) return;
    if (!currentUser) { toggleDropdown(true); return; }
    if (trigger?.dataset.downloadResolving === 'true') return;
    const availableNow = () => {
        const now = getServerDate();
        if (item.expireDateIso && new Date(item.expireDateIso) <= now) { showExpiredError(); return false; }
        if (item.releaseDateIso && new Date(item.releaseDateIso) > now) { showLockedError(); return false; }
        return true;
    };
    if (!availableNow()) return;
    if (!item.url && !item.actionUrl) {
        const requestId = currentAuthRequestId;
        const disabled = trigger?.disabled;
        if (trigger) {
            trigger.dataset.downloadResolving = 'true';
            trigger.setAttribute('aria-busy', 'true');
            if ('disabled' in trigger) trigger.disabled = true;
        }
        try {
            const loaded = await refreshReleasedDownloadItem(item);
            if (requestId !== currentAuthRequestId || (trigger && !trigger.isConnected) ||
                (trigger === els.heroActionBtn && selectedHeroItem !== item) ||
                (trigger === els.btnSuccessDownload && !els.authModal.classList.contains('active'))) return;
            if (!loaded) { showDownloadInfoError(); return; }
        } finally {
            if (trigger) {
                delete trigger.dataset.downloadResolving;
                trigger.removeAttribute('aria-busy');
                if ('disabled' in trigger) trigger.disabled = disabled;
            }
        }
        // Recheck after the request; the content may have expired while loading.
        if (!availableNow()) return;
    }
    const targetUrl = item.url || item.actionUrl;
    if (typeof targetUrl === 'string' && targetUrl.trim().startsWith('[')) {
        openManageModal(item);
    } else if (targetUrl && (targetUrl.includes('youtube.com') || targetUrl.includes('youtu.be'))) {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
    } else {
        window.open(`/api/proxy?type=download&code=${encodeURIComponent(item.code)}`, '_blank');
    }
}

let downloadManagerVersion = 0;
async function openManageModal(item) {
    const version = ++downloadManagerVersion, userId = currentUser?.userId;
    if(window.manageModalTimer) clearInterval(window.manageModalTimer);
    const copy = ADDON_TEXT[CURRENT_LANG] || ADDON_TEXT.ja;
    els.manageContentList.textContent = copy.loading;
    els.authModal.classList.remove('active');
    els.manageModal.classList.add('active');
    const data = await safeFetch({type:'get_download_items',code:item.code,lang:CURRENT_LANG});
    if(version !== downloadManagerVersion || !els.manageModal.classList.contains('active') || currentUser?.userId !== userId) return;
    if(!data?.success){
        els.manageContentList.textContent = data?.requiresParent ? parentRequirementMessage(data) : copy.unavailable;
        const retry = document.createElement('button');retry.className='btn-download-small';retry.textContent=copy.retry;retry.onclick=()=>openManageModal(item);els.manageContentList.appendChild(retry);return;
    }
    if(!Array.isArray(data.items)||!data.items.length){els.manageContentList.textContent=copy.unavailable;return;}
    renderManageModal(item,data.items);
}
function renderManageModal(item, providedItems) {
    if (window.manageModalTimer) clearInterval(window.manageModalTimer);
    const list = els.manageContentList;
    list.innerHTML = '';
    
    // 親アイテムの有効期限を取得
    const parentExpireDate = item.expireDateIso ? new Date(item.expireDateIso) : null;
    
    let subItems = [];
    const targetUrl = item.url || item.actionUrl;
    try { subItems = providedItems || JSON.parse(targetUrl); } catch(e) { showDownloadInfoError(); return; }
    if (!Array.isArray(subItems) || subItems.length === 0) { showDownloadInfoError(); return; }
    
    const t = TRANSLATIONS[CURRENT_LANG] || TRANSLATIONS.ja; 

    // ★ 期限切れ用の多言語辞書
    const expiredTextMap = {
        ja: "配信終了",
        en: "No longer available",
        zh: "停止提供",
        'zh-TW': "結束配信",
        ko: "제공 종료",
        ru: "Раздача окончена"
    };
    const expiredLabel = expiredTextMap[CURRENT_LANG] || "Expired";

    // 言語判定用ヘルパー関数
    const getLocalizedText = (fieldData, fallback) => {
        if (!fieldData) return escapeHTML(fallback);
        if (typeof fieldData === 'string') return escapeHTML(fieldData);
        return escapeHTML(fieldData[CURRENT_LANG] || fieldData['ja'] || fieldData['en'] || fallback);
    };
    
    const timers = []; // 個別カウントダウン用

    subItems.forEach(sub => {
        const row = document.createElement('div');
        row.className = 'manage-item-row';
        
        const localizedTitle = getLocalizedText(sub.title, item.title);
        const localizedType = getLocalizedText(sub.type, (ADDON_TEXT[CURRENT_LANG] || ADDON_TEXT.ja).addon);
        const downloadCode = sub.downloadCode || item.code;
        row.dataset.contentId = String(sub.contentId || '');
        const typeStrForIcon = typeof sub.type === 'string' ? sub.type : (sub.type ? (sub.type['ja'] || sub.type['en'] || '') : '');
        
        // アイコンの判定 兼 デフォルトボタン名の判定（「ゲーム」か「Game」が含まれているか）
        const isGame = (typeStrForIcon.includes('ゲーム') || typeStrForIcon.includes('Game'));
        
        const typeIcon = isGame 
            ? '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>'
            : '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>';

        // JSONに「buttonLabel」が指定されていれば優先。なければ自動判定（ダウンロード or 開く）
        const defaultBtnLabel = isGame ? (item.downloadLabel || item.buttonLabel || t.btn_download || "ダウンロード") : (item.downloadLabel || item.buttonLabel || t.btn_open || "開く");
        const btnLabel = sub.buttonLabel ? getLocalizedText(sub.buttonLabel, defaultBtnLabel) : defaultBtnLabel;

        const infoDiv = document.createElement('div');
        infoDiv.className = 'manage-item-info';
        infoDiv.innerHTML = `
            <span class="manage-item-title">${localizedTitle}</span>
            <span class="manage-item-type">${typeIcon} ${localizedType}</span>
        `;

        const actionBtn = document.createElement('button');
        actionBtn.className = 'btn-download-small';
        if(sub.unavailable){actionBtn.disabled=true;actionBtn.textContent=(ADDON_TEXT[CURRENT_LANG]||ADDON_TEXT.ja).unavailable;row.append(infoDiv,actionBtn);list.appendChild(row);return;}
        if(sub.isAddon && !sub.isOwned){
            row.dataset.addonOffer='true';actionBtn.textContent=Number(sub.price).toLocaleString(CURRENT_LANG)+' pt';
            actionBtn.onclick=()=>{els.manageModal.classList.remove('active');if(window.manageModalTimer)clearInterval(window.manageModalTimer);showPurchasePreview({...sub,code:sub.contentId,parentContentId:sub.parentContentId,imageUrl:sub.imageUrl||item.imageUrl,title:sub.title,message:sub.type,isAddon:true},sub.price);};
            row.append(infoDiv,actionBtn);list.appendChild(row);return;
        }


        const subReleaseDate = sub.releaseDateIso ? new Date(sub.releaseDateIso) : null;
        const subExpireDate = sub.expireDateIso ? new Date(sub.expireDateIso) : null;

        // 解禁日、または親・子の有効期限のいずれかが設定されていれば監視対象に入れる
        if (subReleaseDate || subExpireDate || parentExpireDate) {
            timers.push({ 
                btn: actionBtn, 
                releaseDate: subReleaseDate, 
                expireDate: subExpireDate,
                url: sub.url,
                mediaType: sub.mediaType,
                downloadCode,
                label: btnLabel 
            });
        } else {
            // 時間の縛りが一切ない（最初からずっとダウンロード可能）場合
            actionBtn.innerHTML = btnLabel;
            actionBtn.onclick = () => {
                if(sub.mediaType === 'external'){
                    window.open(`/api/proxy?type=open_content&code=${encodeURIComponent(downloadCode)}&target=${encodeURIComponent(sub.url)}`, '_blank', 'noopener,noreferrer');
                } else if (sub.mediaType === 'video') {
                    openDedicatedVideo(downloadCode, sub.url);
                } else if (sub.url && (sub.url.includes('youtube.com') || sub.url.includes('youtu.be'))) {
                    window.open(sub.url, '_blank', 'noopener,noreferrer');
                } else {
                    const dlUrl = `/api/proxy?type=download&code=${encodeURIComponent(downloadCode)}&target=${encodeURIComponent(sub.url)}`;
                    window.open(dlUrl, '_blank', 'noopener,noreferrer');
                }
            };
        }
        row.appendChild(infoDiv);
        row.appendChild(actionBtn);
        list.appendChild(row);
    });
    
    // リアルタイム更新用関数
    const updateManageTimers = () => {
        const now = getServerDate();
        const isParentExpired = parentExpireDate && now >= parentExpireDate;

        timers.forEach(tData => {
            const isSubExpired = tData.expireDate && now >= tData.expireDate;
            
            // ★ 親アイテム または 個別アイテム の有効期限が切れているか？
            if (isParentExpired || isSubExpired) {
                tData.btn.style.background = 'rgba(128,128,128,0.2)';
                tData.btn.style.color = 'var(--modal-text-main)';
                tData.btn.style.opacity = '0.5';
                tData.btn.style.cursor = 'not-allowed';
                tData.btn.innerHTML = expiredLabel;
                tData.btn.onclick = (e) => { e.preventDefault(); };
            
            // まだ期限内、かつ「解禁日(releaseDate)」が設定されている場合
            } else if (tData.releaseDate) {
                const diff = tData.releaseDate - now;
                if (diff <= 0) {
                    if(!tData.url){openManageModal(item);return;}
                    // 解禁完了
                    tData.btn.style.background = '';
                    tData.btn.style.color = '';
                    tData.btn.style.opacity = '1';
                    tData.btn.style.cursor = 'pointer';
                    tData.btn.innerHTML = tData.label; 
                    tData.btn.onclick = () => {
                    if(tData.mediaType === 'external'){
                        window.open(`/api/proxy?type=open_content&code=${encodeURIComponent(tData.downloadCode)}&target=${encodeURIComponent(tData.url)}`, '_blank', 'noopener,noreferrer');
                    } else if (tData.mediaType === 'video') {
                        openDedicatedVideo(tData.downloadCode, tData.url);
                    } else if (tData.url && (tData.url.includes('youtube.com') || tData.url.includes('youtu.be'))) {
                        window.open(tData.url, '_blank', 'noopener,noreferrer');
                    } else {
                        const dlUrl = `/api/proxy?type=download&code=${encodeURIComponent(tData.downloadCode)}&target=${encodeURIComponent(tData.url)}`;
                        window.open(dlUrl, '_blank', 'noopener,noreferrer');
                    }
                };
                }else {
                    // 解禁前
                    tData.btn.style.background = 'rgba(128,128,128,0.2)';
                    tData.btn.style.color = 'var(--modal-text-main)';
                    tData.btn.style.opacity = '1';
                    tData.btn.style.cursor = 'pointer';
                    
                    tData.btn.onclick = (e) => {
                        e.stopPropagation();
                        els.manageModal.classList.remove('active'); 
                        if (window.manageModalTimer) clearInterval(window.manageModalTimer);
                        showLockedError(); // エラー3001（解禁前）
                    };

                    const oneDay = 24 * 60 * 60 * 1000;
                    if (diff > oneDay) {
                        const y = tData.releaseDate.getFullYear();
                        const m = String(tData.releaseDate.getMonth() + 1).padStart(2, '0');
                        const d = String(tData.releaseDate.getDate()).padStart(2, '0');
                        tData.btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px;"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> ${y}/${m}/${d}`;
                    } else {
                        const h = Math.floor(diff / (1000 * 60 * 60));
                        const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                        const s = Math.floor((diff % (1000 * 60)) / 1000);
                        const hh = String(h).padStart(2, '0');
                        const mm = String(m).padStart(2, '0');
                        const ss = String(s).padStart(2, '0');
                        tData.btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px;"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> ${hh}:${mm}:${ss}`;
                    }
                }
            } else {
                tData.btn.style.background = '';
                tData.btn.style.color = '';
                tData.btn.style.opacity = '1';
                tData.btn.style.cursor = 'pointer';
                tData.btn.innerHTML = tData.label; 
                tData.btn.onclick = () => {
                        if(tData.mediaType === 'external'){
                        window.open(`/api/proxy?type=open_content&code=${encodeURIComponent(tData.downloadCode)}&target=${encodeURIComponent(tData.url)}`, '_blank', 'noopener,noreferrer');
                    } else if (tData.mediaType === 'video') {
                            openDedicatedVideo(tData.downloadCode, tData.url);
                        } else if (tData.url && (tData.url.includes('youtube.com') || tData.url.includes('youtu.be'))) {
                            window.open(tData.url, '_blank', 'noopener,noreferrer');
                        } else {
                            const dlUrl = `/api/proxy?type=download&code=${encodeURIComponent(tData.downloadCode)}&target=${encodeURIComponent(tData.url)}`;
                            window.open(dlUrl, '_blank', 'noopener,noreferrer');
                        }
                    };
            }
        });
    };

    if(els.authModal) els.authModal.classList.remove('active');
    els.manageModal.classList.add('active');

    updateManageTimers(); 
    window.manageModalTimer = setInterval(updateManageTimers, 1000);
}
function showMobileItemDetail(item, isNewRedeem = false, { codeRedeemed = false } = {}) {
    els.phaseSuccess.classList.remove('is-purchase-success');
    if (modalDownloadTimer) {
        clearInterval(modalDownloadTimer);
        modalDownloadTimer = null;
    }
    
    els.authModal.classList.add('active');
    currentAuthRequestId++;
    if (codeRedeemed) {
        showCodeAuthPhase(els.phaseSuccess, { instant: true });
    } else {
        setSuccessHeading('success_title_final');
        els.phaseSuccess.classList.remove('is-instant-success');
        els.phaseInput.style.display = 'none';
        els.phasePreview.style.display = 'none';
        els.phaseError.style.display = 'none';
        els.phaseSuccess.style.display = 'flex';
        setTimeout(() => els.phaseSuccess.style.opacity = '1', 50);
    }
    els.modalCon.classList.add('is-wide');
    
    const t = TRANSLATIONS[CURRENT_LANG];
    
    els.successBundleName.textContent = item.bundleLabel || item.title;
    els.successTitleUnderImg.textContent = item.message || item.title;
    
    if (isNewRedeem) {
        els.successTime.textContent = currentAuthTime;
    } else {
        let savedTime = item.authTime || item.date || "";
        els.successTime.textContent = formatSavedTime(savedTime, CURRENT_LANG);
    }

    if(item.imageUrl && item.imageUrl.startsWith("http")){ 
        els.successImage.src=item.imageUrl; 
    } else { 
        els.successImage.src="https://dpaodwtmfoqtdbdrnsev.supabase.co/storage/v1/object/public/instagram/1a0e8f5e36988-screenshotUrl.jpg"; 
    }

    els.btnSuccessClose.style.flex = codeRedeemed ? 'none' : '3';
    els.btnSuccessClose.style.width = codeRedeemed ? '100%' : 'auto';
    els.btnSuccessDownload.style.display = codeRedeemed ? 'none' : 'flex';
    if (codeRedeemed) {
        refreshContentIcons();
        return;
    }
    
    let releaseRefreshStarted = false;
    const startModalTimer = () => {
        const now = getServerDate();
        const releaseDate = item.releaseDateIso ? new Date(item.releaseDateIso) : null;
        const expireDate = item.expireDateIso ? new Date(item.expireDateIso) : null;

        // ★ 期限切れなら「期限切れ」ボタンに変更し、エラー3002を出す
        if (expireDate && expireDate <= now) {
            if (modalDownloadTimer) clearInterval(modalDownloadTimer);
            
            els.btnSuccessDownload.style.pointerEvents = 'auto'; // クリック可能に
            els.btnSuccessDownload.style.opacity = '0.6';
            els.btnSuccessDownload.style.background = 'rgba(128,128,128,0.2)';
            els.btnSuccessDownload.style.color = 'var(--modal-text-main)';
            els.btnSuccessDownload.removeAttribute('href');
            els.btnSuccessDownload.innerHTML = `<span>${t.btn_expired || "期限切れ"}</span>`;

            els.btnSuccessDownload.onclick = (e) => {
                e.preventDefault();
                showExpiredError(); // クリックでエラー3002を表示
            };
            return;
        }

        if (releaseDate && releaseDate > now) {
            const diff = releaseDate - now;
            const oneDay = 24 * 60 * 60 * 1000;
            
            els.btnSuccessDownload.style.pointerEvents = 'none';
            els.btnSuccessDownload.style.opacity = '0.6';
            els.btnSuccessDownload.removeAttribute('href'); 
            els.btnSuccessDownload.onclick = (e) => { e.preventDefault(); };

            if (diff > oneDay) {
               const y = releaseDate.getFullYear();
               const m = releaseDate.getMonth() + 1;
               const d = releaseDate.getDate();
               els.btnSuccessDownload.innerHTML = `<span>${y}/${String(m).padStart(2,'0')}/${String(d).padStart(2,'0')}</span>`;
            } else {
               const h = Math.floor(diff / (1000 * 60 * 60));
               const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
               const s = Math.floor((diff % (1000 * 60)) / 1000);
               const hh = String(h).padStart(2, '0');
               const mm = String(m).padStart(2, '0');
               const ss = String(s).padStart(2, '0');
               els.btnSuccessDownload.innerHTML = `<span>${hh}:${mm}:${ss}</span>`;
            }
        } else {
            if (!expireDate && modalDownloadTimer) { clearInterval(modalDownloadTimer); modalDownloadTimer = null; }
            if (!releaseRefreshStarted) { releaseRefreshStarted = true; void refreshReleasedDownloadItem(item); }
            els.btnSuccessDownload.style.pointerEvents = 'auto';
            els.btnSuccessDownload.style.opacity = '1';

            els.btnSuccessDownload.href = '#';
            els.btnSuccessDownload.onclick = event => {
                event.preventDefault();
                openOwnedDownload(item, els.btnSuccessDownload);
            };

            const btnLabel = escapeHTML(item.downloadLabel || item.buttonLabel || t.btn_download || "ダウンロード");
            const btnIcon = item.icon || "download";
            els.btnSuccessDownload.innerHTML = `<span>${btnLabel}</span> ${contentIconHTML(btnIcon, 18)}`;
            
            refreshContentIcons();
        }
    };

    modalDownloadTimer = setInterval(startModalTimer, 1000);
    startModalTimer();
    
    refreshContentIcons();
}

// Keep the input form visible while checking; only its heading and button change.
function startCodeCheckPresentation(text) {
    const phase = els.phaseInput;
    const heading = phase.querySelector('.phase-input-title');
    const originalStyle = heading.getAttribute('style');
    const originalAttributes = Object.fromEntries(['aria-live', 'aria-atomic', 'tabindex'].map(name => [name, heading.getAttribute(name)]));
    const originalButtonLabel = els.confirm.getAttribute('aria-label');
    const headingStyle = getComputedStyle(heading);
    const fontSize = parseFloat(headingStyle.fontSize);
    const align = headingStyle.textAlign;
    const height = heading.offsetHeight;
    const from = { width: els.modalCon.offsetWidth, height: els.modalCon.offsetHeight };
    const inertElements = [];
    const label = document.createElement('span');
    label.style.cssText = 'display:inline-flex;align-items:baseline;white-space:nowrap;flex-shrink:0;';
    const title = document.createElement('span');
    title.textContent = activationModalHeading();
    label.append(title);
    heading.replaceChildren(label);
    Object.assign(heading.style, { display: 'flex', alignItems: 'center', justifyContent: align === 'left' ? 'flex-start' : 'center', width: '100%', height: `${height}px`, flexShrink: '0', outline: 'none' });
    heading.setAttribute('aria-live', 'polite');
    heading.setAttribute('aria-atomic', 'true');
    heading.setAttribute('tabindex', '-1');
    els.confirm.innerHTML = '<span class="loading-spinner" aria-hidden="true" style="border-top-color:currentColor;width:18px;height:18px;border-width:2px;margin:0;"></span>';
    els.confirm.setAttribute('aria-label', text.checking);
    const preventKeys = event => {
        if (['Escape', 'Esc', 'Tab'].includes(event.key)) {
            event.preventDefault();
            event.stopPropagation();
            if (event.key === 'Tab') heading.focus();
        }
    };
    phase.addEventListener('keydown', preventKeys);
    for (let current = phase; current.parentElement && current !== document.body; current = current.parentElement) {
        for (const sibling of current.parentElement.children) {
            if (sibling !== current) { inertElements.push([sibling, sibling.inert]); sibling.inert = true; }
        }
    }
    heading.style.fontSize = `${Math.min(fontSize, fontSize * heading.clientWidth / Math.max(1, label.getBoundingClientRect().width))}px`;
    heading.focus();
    const startedAt = performance.now();
    return {
        hold: () => new Promise(resolve => setTimeout(resolve, Math.max(0, startedAt + PROCESSING_STAGE_MS - performance.now()))),
        finish: async () => {
            const container = els.modalCon;
            const transition = container.style.transition;
            let resize, reveal;
            try {
                if (els.phasePreview.style.display !== 'none') {
                    container.style.transition = 'none';
                    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 340;
                    const timing = { duration, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both' };
                    if (!mobileActivationLayout.matches) {
                        resize = container.animate([{ width: `${from.width}px`, height: `${from.height}px` }, { width: `${container.offsetWidth}px`, height: `${container.offsetHeight}px` }], timing);
                    }
                    reveal = els.phasePreview.animate([{ opacity: 0 }, { opacity: 1 }], timing);
                    await Promise.all([resize?.finished, reveal.finished]);
                }
            } finally {
                resize?.cancel();
                reveal?.cancel();
                container.style.transition = transition;
                heading.textContent = activationModalHeading();
                if (originalStyle === null) heading.removeAttribute('style');
                else heading.setAttribute('style', originalStyle);
                for (const [name, value] of Object.entries(originalAttributes)) {
                    if (value === null) heading.removeAttribute(name);
                    else heading.setAttribute(name, value);
                }
                if (originalButtonLabel === null) els.confirm.removeAttribute('aria-label');
                else els.confirm.setAttribute('aria-label', originalButtonLabel);
                phase.removeEventListener('keydown', preventKeys);
                inertElements.forEach(([element, wasInert]) => { element.inert = wasInert; });
            }
        }
    };
}

function getCodeAuthErrorCode(data) {
    if (data?.requiresParent) return '1014';
    const message = String(data?.message || '').toLowerCase();
    if (message.includes('used') || message.includes('使用済')) return '1013';
    if (data?.isAlreadyOwned || message.includes('owned') || message.includes('所有')) return '1011';
    if (message.includes('invalid code') || message.includes('not found') || message.includes('無効') || message.includes('code is required')) return '1012';
    return '5000';
}

function showCodeAuthPhase(phase, { instant = false } = {}) {
    els.phaseSuccess.classList.remove('is-purchase-success');
    els.phaseSuccess.classList.toggle('is-instant-success', instant && phase === els.phaseSuccess);
    [els.phaseInput, els.phasePreview, els.phaseSuccess, els.phaseError].forEach(element => {
        element.style.display = element === phase ? 'flex' : 'none';
        element.style.opacity = element === phase ? '1' : '0';
    });
}

function clearCodeInputError() {
    if (!els.codeInputError || els.codeInputError.hidden) return;
    els.codeInputError.hidden = true;
    els.codeInputError.textContent = '';
    els.code.removeAttribute('aria-invalid');
    els.code.setAttribute('aria-describedby', 'activationInputDesc');
}

function showCodeInputError(code, enteredCode, data = {}) {
    const t = TRANSLATIONS[CURRENT_LANG];
    let heading = '';
    let message = t.msg_error;
    let detail = '';
    if (code) {
        const label = escapeHTML(t.error_title_prefix);
        heading = `<h2 class="code-input-error-heading">${label} <a href="/error/#error-code_${encodeURIComponent(code)}" target="_blank" rel="noopener noreferrer">${escapeHTML(code)}</a></h2>`;
        if (code === '1014') {
            const title = requiredParentTitle(data);
            message = parentRequirementLead(data);
            if (title) detail = `<p class="code-input-error-detail">- ${escapeHTML(title)}</p>`;
        } else {
            message = errorSummary(code, code === '1013' ? t.msg_used : t.msg_invalid);
        }
    }
    els.codeInputError.innerHTML = `${heading}<h3 class="code-input-error-message">${escapeHTML(message)}</h3>${detail}`;
    els.codeInputError.hidden = false;
    els.code.value = enteredCode;
    if (code) els.code.setAttribute('aria-invalid', 'true');
    els.code.setAttribute('aria-describedby', 'codeInputError');
    els.modalCon.classList.remove('is-wide');
    els.modalCon.classList.add('is-input-wide');
    showCodeAuthPhase(els.phaseInput);
}

function showCodeRedeemError(data) {
    const t = TRANSLATIONS[CURRENT_LANG];
    const text = CODE_AUTH_TEXT[CURRENT_LANG] || CODE_AUTH_TEXT.ja;
    const code = getCodeAuthErrorCode(data);
    let main = text.network;
    let sub = data.message || '';
    if (code === '1013') {
        main = t.error_used_msg || t.msg_used;
        sub = '';
    } else if (code === '1011') {
        main = t.error_owned_msg || '既に所有しているようです。';
        sub = window.innerWidth <= 768
            ? t.msg_already_owned_mobile || 'ストアからコンテンツを選択してダウンロードしてください。'
            : t.error_owned_sub || '左ライブラリメニューからコンテンツを選択してダウンロードしてください。';
    } else if (code === '1012') {
        main = t.msg_invalid;
        sub = '';
    }
    els.errorCodeText.innerHTML = `<a href="/error/#error-code_${code}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;">${code}</a>`;
    if (code === '1014') {
        main = parentRequirementLead(data);
        const title = requiredParentTitle(data);
        sub = title ? '- ' + title : '';
    }
    els.errorMessage.textContent = data.requiresParent ? main : errorSummary(code, main);
    els.errorTime.textContent = currentAuthTime;
    els.errorSubMessage.textContent = sub;
    els.errorInfoBox.style.display = sub ? 'flex' : 'none';
    els.btnErrorClose.style.flex = 'none';
    els.btnErrorClose.style.width = '100%';
    els.modalCon.classList.add('is-wide');
    showCodeAuthPhase(els.phaseError);
}

function setPreviewDisclosure(button, panel, expanded) {
    button.setAttribute('aria-expanded', String(expanded));
    panel.hidden = !expanded;
}

function renderPreviewDetails(description) {
    const isCodePreview = els.phasePreview.classList.contains('is-code-preview');
    const isPurchasePreview = els.phasePreview.classList.contains('is-point-purchase-preview');
    const canExpand = Boolean(description) && (isCodePreview || (isPurchasePreview && mobileActivationLayout.matches));
    const collapsed = canExpand && els.previewDetailToggle.getAttribute('aria-expanded') !== 'true';
    if (els.previewWarningText.textContent !== description) els.previewWarningText.textContent = description;
    els.previewWarningText.hidden = !description || (isPurchasePreview && collapsed);
    els.previewTitleText.hidden = canExpand;
    els.previewDetailToggle.hidden = !canExpand;
    els.previewDetailToggle.setAttribute('aria-controls', isPurchasePreview ? 'previewWarningText' : 'previewWarningBox');
    els.previewWarningBox.tabIndex = isCodePreview && description ? 0 : -1;
    els.previewWarningText.tabIndex = isPurchasePreview && canExpand ? 0 : -1;
    els.previewWarningBox.hidden = !isPurchasePreview && (!description || collapsed);
}

const MAX_INLINE_OWNED_CONTENTS = 3;

function renderPreviewOwnedContents(alreadyOwned) {
    const collapsible = alreadyOwned.length > MAX_INLINE_OWNED_CONTENTS;
    const keepExpanded = !els.previewOwnedToggle.hidden && els.previewOwnedToggle.getAttribute('aria-expanded') === 'true';
    els.previewOwnedBox.hidden = !alreadyOwned.length;
    els.previewOwnedMessage.hidden = collapsible;
    els.previewOwnedToggle.hidden = !collapsible;
    els.previewOwnedList.tabIndex = collapsible ? 0 : -1;
    setPreviewDisclosure(els.previewOwnedToggle, els.previewOwnedList, !collapsible || keepExpanded);
    const entries = els.previewOwnedList.children;
    if (entries.length !== alreadyOwned.length || alreadyOwned.some((item, index) => item.title !== entries[index].textContent)) {
        els.previewOwnedList.replaceChildren(...alreadyOwned.map(item => {
            const entry = document.createElement('li');
            entry.textContent = item.title;
            return entry;
        }));
    }
}

const ACTIVATION_RECHECK_MS = 16_000;
let previewCheckTimer;
let previewCheck;

function stopCodePreviewChecks() {
    clearInterval(previewCheckTimer);
    const controller = previewCheck;
    previewCheck = null;
    controller?.abort();
}

function renderPreviewActivationState(data, unavailableStatus = 'invalid') {
    const alreadyOwned = data.alreadyOwnedContents || [];
    const countsAsOwned = new Set(alreadyOwned.map(item => String(item.contentId))).size;
    const contentCount = 1 + (data.includedAddons?.length ?? 0);
    const canRedeem = data.canRedeem === true && !countsAsOwned;
    currentContentData.canRedeem = canRedeem;
    els.previewLead.hidden = !canRedeem;
    els.btnPreviewRedeem.disabled = codeAuthPending || !canRedeem;
    gId('previewActivationService').hidden = false;
    const status = countsAsOwned ? (countsAsOwned >= contentCount ? 'owned_all' : 'owned_partial')
        : canRedeem ? 'usable' : unavailableStatus;
    setPreviewSessionStatus(status);
    renderPreviewDetails(currentContentData.detailedDesc);
    renderPreviewOwnedContents(alreadyOwned);
}

async function refreshCodePreview() {
    if (document.hidden || codeAuthPending || previewCheck || !els.authModal.classList.contains('active') ||
        !els.phasePreview.classList.contains('is-code-preview') || els.phasePreview.style.display === 'none') return;

    const controller = new AbortController();
    previewCheck = controller;
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
        const data = await safeFetch({ type: 'check', code: els.previewCode.textContent, lang: CURRENT_LANG, app_tier: 'enterprise', _t: Date.now() }, controller.signal);
        if (previewCheck !== controller) return;
        const errorCode = data.success ? null : getCodeAuthErrorCode(data);
        if (data.isBanned) {
            hideAuthModal();
        } else if (data.success && typeof data.canRedeem === 'boolean') {
            setActivationConnection('connected');
            currentContentData.detailedDesc = bundleDescription(data, data.detailedDesc);
            renderPreviewActivationState(data);
        } else if (['1012', '1013', '1014'].includes(errorCode)) {
            setActivationConnection('connected');
            renderPreviewActivationState({ canRedeem: false }, errorCode === '1013' ? 'used' : 'invalid');
        } else {
            setActivationConnection('unavailable');
            setPreviewSessionStatus('unavailable');
            currentContentData.canRedeem = false;
            els.btnPreviewRedeem.disabled = true;
        }
    } finally {
        clearTimeout(timeout);
        if (previewCheck === controller) previewCheck = null;
    }
}

function showCodeContentPreview(data, code) {
    stopCodePreviewChecks();
    purchaseBackProduct = null;
    const t = TRANSLATIONS[CURRENT_LANG];
    els.btnPreviewClose.setAttribute('data-translate','btn_close');
    els.btnPreviewClose.textContent = t.btn_close;
    currentContentData = {
        bundleLabel: data.bundleLabel || 'Unknown Bundle',
        message: data.message || 'Unknown Message',
        detailedTitle: data.detailedTitle || 'Unknown Title',
        detailedDesc: bundleDescription(data, data.detailedDesc),
        imageUrl: data.imageUrl || 'https://static.wixstatic.com/media/2f0694_38068f106089439b89c7902ef4fb3d2d~mv2.jpg',
        buttonLabel: data.buttonLabel,
        downloadLabel: data.downloadLabel
    };
    els.phasePreview.classList.add('is-code-preview');
    els.phasePreview.classList.remove('is-point-purchase-preview');
    gId('purchasePreviewService').hidden = true;
    setPreviewHeading('modal_placeholder');
    els.previewLead.textContent = t.preview_desc;
    setPreviewDisclosure(els.previewDetailToggle, els.previewWarningBox, false);
    setPreviewDisclosure(els.previewOwnedToggle, els.previewOwnedList, false);
    els.previewCode.textContent = code;
    els.previewCodeBox.hidden = false;
    if (data.imageUrl) els.previewImage.src = data.imageUrl;
    else els.previewImage.removeAttribute('src');
    els.previewTitleUnderImg.textContent = currentContentData.message;
    const previewTitle = currentContentData.detailedTitle;
    els.previewTitleText.textContent = previewTitle;
    els.previewDetailToggle.textContent = previewTitle;
    els.modalCon.classList.add('is-wide');
    const newButton = els.btnPreviewRedeem.cloneNode(true);
    els.btnPreviewRedeem.parentNode.replaceChild(newButton, els.btnPreviewRedeem);
    els.btnPreviewRedeem = newButton;
    newButton.dataset.translate = 'btn_continue';
    setActivationConnection('connected');
    renderPreviewActivationState(data);
    newButton.textContent = t.btn_continue;
    newButton.addEventListener('click', event => {
        event.preventDefault();
        performAuth(code, 'redeem');
    });
    showCodeAuthPhase(els.phasePreview);
    els.previewWarningBox.scrollTop = 0;
    els.previewOwnedList.scrollTop = 0;
    previewCheckTimer = setInterval(refreshCodePreview, ACTIVATION_RECHECK_MS);
}

function showCodeRedeemSuccess(data, code) {
    gId('activationReceipt').open = false;
    els.phaseSuccess.classList.toggle('is-point-success', Boolean(data.isPointMode));
    const t = TRANSLATIONS[CURRENT_LANG];
    setSuccessHeading('modal_placeholder');
    if (data.isPointMode) {
        const label = els.phaseSuccess.querySelector('.modal-label');
        if (label) label.textContent = (t.success_pt_msg || '追加されました。').replace('%s', data.message);
        els.successImage.src = currentContentData.imageUrl;
        els.successTitleUnderImg.textContent = data.message;
        els.successBundleName.textContent = currentContentData.message || data.message;
        els.successMessageText.textContent = '';
    } else if(data.isAddon && mobileActivationLayout.matches){
        const parent=currentUser?.history?.find(row=>String(row.contentId)===String(data.parentContentId)||(data.parentGroupId&&row.groupId===data.parentGroupId));
        if (!parent) {
            showCodeRedeemError({ requiresParent: true });
            return;
        }
        showMobileItemDetail({ ...parent, imageUrl: data.imageUrl || parent.imageUrl }, true, { codeRedeemed: true });
        els.successTitleUnderImg.textContent = data.detailedTitle || data.bundleLabel;
        els.successBundleName.textContent = data.bundleLabel || data.detailedTitle || data.message;
        return;
    } else if (mobileActivationLayout.matches) {
        showMobileItemDetail({
            code, title: data.bundleLabel || data.detailedTitle || data.message, message: data.message,
            imageUrl: data.imageUrl || currentContentData.imageUrl, url: data.actionUrl,
            releaseDateIso: data.releaseDateIso, expireDateIso: data.expireDateIso,
            buttonLabel: data.buttonLabel, downloadLabel: data.downloadLabel, icon: data.btnIcon
        }, true, { codeRedeemed: true });
        return;
    } else {
        els.successImage.src = currentContentData.imageUrl;
        els.successTitleUnderImg.textContent = currentContentData.message;
        els.successBundleName.textContent = currentContentData.bundleLabel;
        els.successMessageText.innerHTML = t.success_msg_box.replace(/\n/g, '<br>');
        if (currentUser?.history?.length) {const parent=data.isAddon?currentUser.history.find(row=>String(row.contentId)===String(data.parentContentId)||(data.parentGroupId&&row.groupId===data.parentGroupId)):null;updateHeroView(parent||currentUser.history[0], true);}
    }
    els.successTime.textContent = currentAuthTime;
    els.btnSuccessClose.style.flex = 'none';
    els.btnSuccessClose.style.width = '100%';
    els.btnSuccessDownload.style.display = 'none';
    showCodeAuthPhase(els.phaseSuccess, { instant: true });
}

function startCodeRedeemPresentation() {
    const phase = els.phasePreview;
    const heading = phase.querySelector('.modal-title-top');
    const button = els.btnPreviewRedeem;
    let stageStartedAt = performance.now();
    const holdStage = () => new Promise(resolve => setTimeout(resolve, Math.max(0, stageStartedAt + PROCESSING_STAGE_MS - performance.now())));
    const setStage = stage => {
        const message = setPreviewSessionStatus(stage);
        button.setAttribute('aria-label', message);
        stageStartedAt = performance.now();
    };
    phase.classList.add('is-code-redeeming');
    els.btnPreviewClose.disabled = true;
    heading.setAttribute('tabindex', '-1');
    button.removeAttribute('data-translate');
    setStage('processing');
    button.innerHTML = '<span class="loading-spinner" aria-hidden="true"></span>';
    heading.focus({ preventScroll: true });

    return {
        async advance(stage) {
            await holdStage();
            setStage(stage);
        },
        async complete() {
            await holdStage();
            setStage('complete_title');
            button.innerHTML = '<svg class="code-redeem-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="m5 12 4 4L19 6"/></svg>';
            const animations = button.querySelector('path').getAnimations?.() ?? [];
            await Promise.allSettled(animations.map(animation => animation.finished));
            // Hold the completed mark briefly, including when reduced motion skips the drawing.
            await new Promise(resolve => setTimeout(resolve, 140));
        },
        finish() {
            phase.classList.remove('is-code-redeeming');
            heading.removeAttribute('tabindex');
            els.btnPreviewRedeem.setAttribute('data-translate', 'btn_continue');
            els.btnPreviewRedeem.removeAttribute('aria-label');
            els.btnPreviewClose.disabled = false;
        }
    };
}

async function performAuth(code, mode = 'check') {
    if (pointPurchasePending || codeAuthPending || !['check', 'redeem'].includes(mode)) return;
    if (mode === 'redeem' && currentContentData.canRedeem !== true) return;
    const safeCode = formatCodeInput(code);
    if (!ACTIVATION_CODE_GROUP_SIZES.has(normalizeActivationCode(code).length)) {
        showCodeInputError('1012', safeCode);
        updateActivationInputDetails();
        return;
    }
    codeAuthPending = true;
    els.closeAuth.disabled = true;
    if (mode === 'redeem') stopCodePreviewChecks();
    const t = TRANSLATIONS[CURRENT_LANG];
    const text = CODE_AUTH_TEXT[CURRENT_LANG] || CODE_AUTH_TEXT.ja;
    const thisRequestId = currentAuthRequestId;
    let presentation;
    const fail = async data => {
        const errorCode = getCodeAuthErrorCode(data);
        await presentation?.hold?.();
        if (thisRequestId !== currentAuthRequestId) return;
        if (mode === 'redeem' && ['1012', '1013'].includes(errorCode)) {
            setActivationConnection('connected');
            renderPreviewActivationState({ canRedeem: false }, errorCode === '1013' ? 'used' : 'invalid');
            previewCheckTimer = setInterval(refreshCodePreview, ACTIVATION_RECHECK_MS);
        } else if (mode === 'check' || errorCode === '1014') {
            const inlineCode = ['1012', '1013', '1014'].includes(errorCode) ? errorCode : null;
            showCodeInputError(inlineCode, safeCode, data);
        } else if (data.preview?.canRedeem === false) {
            showCodeContentPreview(data.preview, safeCode);
        } else {
            showCodeRedeemError(data);
        }
    };
    els.code.disabled = true;
    els.confirm.disabled = true;
    els.btnPreviewRedeem.disabled = true;
    currentAuthTime = getFormattedCurrentTime(CURRENT_LANG);
    try {
        if (mode === 'check') {
            clearCodeInputError();
            updateActivationInputDetails();
        }
        presentation = mode === 'check' ? startCodeCheckPresentation(text)
            : startCodeRedeemPresentation();
        if (mode === 'check' && currentUser && els.activationServiceState.dataset.state !== 'connected') {
            const session = await checkActivationConnection();
            if (thisRequestId !== currentAuthRequestId) return;
            if (session.isBanned) {
                hideAuthModal();
                return;
            }
            if (!session.success) {
                await fail(session);
                return;
            }
        }
        const response = safeFetch({
            type: mode, userId: currentUser ? currentUser.userId : null,
            code: safeCode, lang: CURRENT_LANG, app_tier: 'enterprise', _t: Date.now()
        });
        if (mode === 'redeem') await presentation.advance('validating');
        const data = await response;
        if (thisRequestId !== currentAuthRequestId) return;
        if (!data.success) {
            if (mode === 'check' && data.message === 'Network error') setActivationConnection('unavailable');
            await fail(data);
            return;
        }
        if (mode === 'check') {
            if (typeof data.canRedeem !== 'boolean') {
                await fail({ message: 'Network error' });
                return;
            }
            await presentation.hold();
            if (thisRequestId === currentAuthRequestId) showCodeContentPreview(data, safeCode);
        } else {
            // The redeem API has confirmed the grant; update local data before showing completion.
            setActivationConnection('connected');
            await presentation.advance('granting_progress');
            if (data.isPointMode) {
                if (currentUser && Number.isSafeInteger(Number(data.remainingPoints))) {
                    currentUser.points = Number(data.remainingPoints);
                    updateAccountUI();
                }
                await fetchUserHistory();
            } else {
                await saveUnlockedItemLocal(data, safeCode);
            }
            if (thisRequestId !== currentAuthRequestId) return;
            await presentation.complete();
            if (thisRequestId === currentAuthRequestId) showCodeRedeemSuccess(data, safeCode);
        }
    } catch (error) {
        console.error('Auth processing error:', error);
        if (thisRequestId === currentAuthRequestId) {
            if (presentation) await fail({ message: 'Network error' });
            else if (mode === 'check') showCodeInputError(null, safeCode);
            else showCodeRedeemError({ message: 'Network error' });
        }
    } finally {
        try { await presentation?.finish(); }
        catch (error) { console.error('Auth transition failed:', error); }
        codeAuthPending = false;
        els.closeAuth.disabled = false;
        els.code.disabled = false;
        updateActivationInputDetails();
        els.confirm.textContent = t.modal_btn_auth;
        els.btnPreviewRedeem.disabled = currentContentData.canRedeem !== true;
        els.btnPreviewRedeem.textContent = t.btn_continue;
        if (els.phaseError.style.display !== 'none') els.btnErrorClose.focus();
        else if (els.phaseSuccess.style.display !== 'none') els.btnSuccessClose.focus();
        else if (els.phasePreview.style.display !== 'none') {
            (els.btnPreviewRedeem.disabled ? els.btnPreviewClose : els.btnPreviewRedeem).focus();
        } else els.code.focus();
    }
}
  
function setHeroButtonState(state, forceUnlock = false) {
    if (window.innerWidth <= 768) return;

    const btn = els.heroActionBtn;
    const buyBtn = els.heroBuyBtn;
    const t = TRANSLATIONS[CURRENT_LANG];
    
    window.KiryuEditionStore?.clearHero();
    btn.disabled = false; btn.style.opacity = '1'; btn.style.cursor = 'pointer'; btn.classList.remove('is-download'); 

    if (state === 'owned') {
        currentHeroContext = 'owned';
        if(buyBtn) buyBtn.style.display = 'none';

        const now = getServerDate();
        const releaseDate = selectedHeroItem.releaseDateIso ? new Date(selectedHeroItem.releaseDateIso) : null;
        const expireDate = selectedHeroItem.expireDateIso ? new Date(selectedHeroItem.expireDateIso) : null;

        // 既に期限切れの場合
        if (expireDate && expireDate <= now) {
            btn.classList.add('is-download');
            btn.style.opacity = '0.5';
            btn.style.cursor = 'not-allowed';
            btn.style.background = 'rgba(128,128,128,0.2)';
            btn.style.color = 'var(--modal-text-main)';
            btn.innerHTML = `<span>${t.btn_expired || "期限切れ"}</span>`;
        }
        // ★ 修正2: 「解禁待ち」の条件だけを独立させる
        else if (!forceUnlock && releaseDate && releaseDate > now) {
            startHeroCountdown(releaseDate, expireDate);
        } else {
            // 通常のダウンロード状態
            let iconName = selectedHeroItem.icon || 'download';
            const displayLabel = escapeHTML(selectedHeroItem.downloadLabel || selectedHeroItem.buttonLabel || t.btn_hero_download);
            btn.style.background = ''; btn.style.color = ''; // リセット
            btn.innerHTML = `<span>${displayLabel}</span> ${contentIconHTML(iconName, 20)}`;
            btn.classList.add('is-download');
            refreshContentIcons();
          if (expireDate && expireDate > now) {
                startHeroCountdown(null, expireDate);
        }
      }
    } else {
        btn.innerHTML = `<span data-translate="btn_redeem_code">${t.btn_redeem_code}</span>`;
        btn.classList.remove('is-download');
        currentHeroContext = 'available';

        if(window.KiryuEditionStore?.renderHero(selectedHeroItem)) {
            if(buyBtn)buyBtn.style.display='none';
        } else if(selectedHeroItem && selectedHeroItem.price > 0) {
            if(buyBtn) {
                buyBtn.style.display = 'inline-flex';
                const price = String(selectedHeroItem.price);
                gId('heroBuyBtnText').textContent = CURRENT_LANG === 'en' ? `${t.btn_buy} ${price}` : price;
            }
        } else {
            if(buyBtn) buyBtn.style.display = 'none';
        }
    }
}

function startHeroCountdown(releaseDate, expireDate) {
    const btn = els.heroActionBtn;
    const t = TRANSLATIONS[CURRENT_LANG];
    btn.classList.add('is-download'); 
    
    // 期限切れか解禁前かで初期スタイルを変える
    if (expireDate && (!releaseDate || releaseDate <= getServerDate())) {
        btn.style.opacity = '1'; btn.style.cursor = 'pointer';
    } else {
        btn.style.opacity = '0.7'; btn.style.cursor = 'default';
    }

    const enMonths = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const ruMonths = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

    const update = () => {
        const now = getServerDate();

        // 1. 期限切れリアルタイムチェック
        if (expireDate && expireDate <= now) {
            if(heroTimer) clearInterval(heroTimer);
            setHeroButtonState('owned', true); // 期限切れUIの再描画に投げる
            return;
        }

        // 2. 解禁待ちリアルタイムチェック
        if (releaseDate && releaseDate > now) {
            const diff = releaseDate - now;
            const oneDay = 24 * 60 * 60 * 1000;
            if (diff > oneDay) {
                const y = releaseDate.getFullYear(); const m = releaseDate.getMonth(); const d = releaseDate.getDate();
                const mm = String(m + 1).padStart(2, '0'); const dd = String(d).padStart(2, '0');
                let dateString = "";
                switch (CURRENT_LANG) {
                    case 'ja': case 'zh': case 'zh-TW': dateString = `${y}年${mm}月${dd}日`; break;
                    case 'ko': dateString = `${y}년 ${mm}월 ${dd}일`; break;
                    case 'ru': dateString = `${dd} ${ruMonths[m]} ${y}`; break;
                    case 'en': default: dateString = `${enMonths[m]} ${dd}, ${y}`; break;
                }
                btn.innerHTML = `<span>${dateString}</span>`;
            } else {
                const h = Math.floor(diff / (1000 * 60 * 60)); const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)); const s = Math.floor((diff % (1000 * 60)) / 1000);
                const hh = String(h).padStart(2, '0'); const mm = String(m).padStart(2, '0'); const ss = String(s).padStart(2, '0');
                btn.innerHTML = `<span>${hh}:${mm}:${ss}</span>`;
            }
        } 
        // 3. 解禁完了（再描画）
        else if (releaseDate && releaseDate <= now) {
            if(heroTimer) { clearInterval(heroTimer); heroTimer = null; }
            if (selectedHeroItem) void refreshReleasedDownloadItem(selectedHeroItem);
            setHeroButtonState('owned', true);
        }
    };
    if (heroTimer) clearInterval(heroTimer);
    heroTimer = setInterval(update, 1000);
    update();
}

function updateHeroView(item, isOwned) {
    if (window.innerWidth <= 768) return; 
    selectedHeroItem = item; 
    document.querySelector('.rgl-hero-content').style.display = 'block';
    els.heroTitle.textContent = item.message || item.title; 
    if(heroTimer) { clearInterval(heroTimer); heroTimer = null; }
    els.heroDesc.style.display = 'none';
    if (item.imageUrl && item.imageUrl.trim().startsWith('http')) {
        els.heroBgImage.style.backgroundImage = `url('${item.imageUrl.trim()}')`;
    } else {
        els.heroBgImage.style.backgroundImage = 'none';
    }
    
    setHeroButtonState(isOwned ? 'owned' : 'available');
}

function resetHeroToDefault() {
    window.KiryuEditionStore?.clearHero();
    const t = TRANSLATIONS[CURRENT_LANG];
    selectedHeroItem = null;
    if(heroTimer) { clearInterval(heroTimer); heroTimer = null; }
    
    els.heroTitle.textContent = t.hero_title || "個人認証センター";
    els.heroDesc.style.display = 'none';
    els.heroBgImage.style.backgroundImage = 'none';
    
    // コード引き換えボタンのみ表示、購入ボタンは隠す
    els.heroActionBtn.innerHTML = `<span data-translate="btn_redeem_code">${t.btn_redeem_code}</span>`;
    els.heroActionBtn.classList.remove('is-download');
    els.heroActionBtn.disabled = false;
    els.heroActionBtn.style.opacity = '1';
    els.heroActionBtn.style.cursor = 'pointer';
    
    if (els.heroBuyBtn) els.heroBuyBtn.style.display = 'none';
    currentHeroContext = 'default';
    
    // サイドバーの選択状態を解除
    document.querySelectorAll('.sidebar-game-item').forEach(el => el.classList.remove('active'));
}

function updateAccountUI() {
  const t = TRANSLATIONS[CURRENT_LANG];
  if (currentUser) {
    document.body.classList.add('is-logged-in');
    
    // ★追加：UI更新時にBAN状態を確実にHTMLへ反映させる
    if (currentUser.isBanned) {
        document.body.classList.add('account-is-banned');
    } else {
        document.body.classList.remove('account-is-banned');
    }
    
    if (!selectedHeroItem) {
        document.querySelector('.rgl-hero-content').style.display = 'none';
    }
    if (els.loggedInView) els.loggedInView.style.display = 'block';
    if(els.displayUserEmail) els.displayUserEmail.textContent = currentUser.email || '-';
    if(gId('ptValue')) gId('ptValue').textContent = currentUser.points || 0;
    
    const hasHistory = (currentUser.history && currentUser.history.length > 0);
    if (hasHistory) {
      els.secLibrary.style.display = 'block';
      els.libraryListSidebar.innerHTML = "";
      currentUser.history.forEach((item, index) => {
            const div = document.createElement('div');
            div.className = 'sidebar-game-item';
            div.onclick = () => {
                document.querySelectorAll('.sidebar-game-item').forEach(el => el.classList.remove('active'));
                div.classList.add('active');
                updateHeroView(item, true); 
            };
            const imgUrl = (item.imageUrl && item.imageUrl.startsWith('http')) ? item.imageUrl : 'https://via.placeholder.com/32';
            div.innerHTML = `<div class="sidebar-game-info"><img src="${escapeHTML(imgUrl)}" class="sidebar-game-thumb" onerror="this.style.background='#555'"><div class="sidebar-game-text"><div class="sidebar-game-title">${escapeHTML(item.message || item.title)}</div></div></div>`;
            els.libraryListSidebar.appendChild(div);
      });
      
      const now = getServerNow();
      let hasLockedItems = currentUser.history.some(item => {
          return (item.releaseDateIso && new Date(item.releaseDateIso).getTime() > now)
    || (item.expireDateIso && new Date(item.expireDateIso).getTime() > now);
      });
      if(hasLockedItems) startLibraryTimer();

    } else {
      els.secLibrary.style.display = 'none';
      if(libraryTimerId) { clearInterval(libraryTimerId); libraryTimerId = null; }
    }
    els.secAvailable.style.display = 'block';

  } else {
    document.body.classList.remove('is-logged-in');
    
    document.querySelector('.rgl-hero-content').style.display = 'block';
    selectedHeroItem = null;
    if(heroTimer) { clearInterval(heroTimer); heroTimer = null; }
    els.heroTitle.textContent = t.hero_title || "個人認証センター";
    els.heroBgImage.style.backgroundImage = 'none';
    setHeroButtonState('available');

    if (els.loggedInView) els.loggedInView.style.display = 'none';
    if (els.secLibrary) els.secLibrary.style.display = 'none';
    if (els.secAvailable) els.secAvailable.style.display = 'none';
  }
}

function startLibraryTimer() {
    if (libraryTimerId) clearInterval(libraryTimerId);
    libraryTimerId = setInterval(() => {
        const now = getServerNow();
  // 3. 解禁時間の監視（既存の処理）
        if (window.innerWidth > 768 && selectedHeroItem) {
             const isOwnedContext = currentHeroContext === 'owned';
             if (selectedHeroItem.releaseDateIso) {
                 const releaseTime = new Date(selectedHeroItem.releaseDateIso).getTime();
                 if (releaseTime <= now && isOwnedContext && !els.heroActionBtn.classList.contains('is-download')) {
                     setHeroButtonState('owned', true);
                 }
             }
        }
    }, 1000);
}

async function saveUnlockedItemLocal(data, code) {
  if(data.isAddon || data.isBundle){await fetchUserHistory();return;}
  if (!currentUser) {
      currentUser = { userId: "GUEST", email: "Guest", history: [], points: 0 };
  }
  const newItem = {
    code: code, 
    title: data.bundleLabel || data.message || "Unknown Content", 
    message: data.message,
    url: data.actionUrl, 
    date: new Date().toLocaleDateString(), 
    authTime: currentAuthTime, 
    icon: data.btnIcon || 'download', 
    lang: CURRENT_LANG,
    imageUrl: data.imageUrl, 
    releaseDateIso: data.releaseDateIso || null,
    expireDateIso: data.expireDateIso || null,
    groupId: data.groupId,
    buttonLabel: data.Button_Label || null,
    downloadLabel: data.downloadLabel || null
  };
  
  const idx = currentUser.history.findIndex(h => h.code === code);
  if (idx > -1) currentUser.history.splice(idx, 1);
  currentUser.history.unshift(newItem);
  updateAccountUI();
  
  const items = els.availableListSidebar.querySelectorAll('.sidebar-game-item');
  items.forEach(el => {
      const c = el.getAttribute('data-code');
      const g = el.getAttribute('data-group-id');
      const tAttr = el.getAttribute('data-title');
      const isCodeMatch = (c === code);
      const isGroupMatch = (newItem.groupId && g == newItem.groupId);
      const isTitleMatch = (tAttr && newItem.title && tAttr.trim() === newItem.title.trim());

      if (isCodeMatch || (!el.hasAttribute('data-bundle') && (isGroupMatch || isTitleMatch))) {
          el.remove();
      }
  });
  if (els.availableListSidebar.children.length === 0) {
      const t = TRANSLATIONS[CURRENT_LANG];
      els.availableListSidebar.innerHTML = `<div style="padding:10px; opacity:0.5; font-size:12px;">${t.msg_empty_lib || "No content"}</div>`;
  }
  
  fetchAvailableContent();
}

function renderMobileStoreItem(item, ownedGroups, ownedCodes, ownedTitles) {
    const mobileList = gId('mobileStoreGrid');
    if (!mobileList) return;

    const isActuallyOwned = typeof item.isOwned === 'boolean' ? item.isOwned : ((item.groupId && ownedGroups.has(item.groupId)) || (!item.groupId && ownedCodes.has(item.code)) || (item.title && ownedTitles.has(item.title)));
    const hasEditionChoice = item.editions?.length > 1;
    const isFree = (!item.price || item.price <= 0) && !hasEditionChoice;
    const treatAsOwned = isActuallyOwned || isFree;

    const t = TRANSLATIONS[CURRENT_LANG] || TRANSLATIONS.ja;
    
    const mDiv = document.createElement('div');
    mDiv.className = 'mobile-store-card';
    
    let btnHtml = '';
    let checkMarkHtml = '';
    let priceText = hasEditionChoice ? `${window.KiryuEditionStore.price(item.price)}+ pt` : item.price > 0 ? `${item.price} pt` : (t.status_owned || `所有済み`);

    const releaseDate = item.releaseDateIso ? new Date(item.releaseDateIso) : null;
    const expireDate = item.expireDateIso ? new Date(item.expireDateIso) : null; // 未定義エラーを防ぐために追加
    const now = getServerDate();
    const isLocked = releaseDate && releaseDate > now;

    if (treatAsOwned) {
        checkMarkHtml = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="margin-left:4px; vertical-align:middle; flex-shrink:0;"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
        btnHtml = `<button class="mobile-store-btn is-owned-download"><svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-download" style="margin-right: 4px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" x2="12" y1="15" y2="3"></line></svg>${escapeHTML(item.downloadLabel || item.buttonLabel || t.btn_download || "ダウンロード")}</button>`;
    } else {
        btnHtml = `<button class="mobile-store-btn">${hasEditionChoice ? window.KiryuEditionStore.price(item.price)+"+" : item.price} pt</button>`;
    }
    
    mDiv.innerHTML = `
    <img src="${escapeHTML(item.imageUrl)}" class="mobile-store-thumb">
    <div class="mobile-store-title"><span style="overflow:hidden; text-overflow:ellipsis;">${escapeHTML(item.message || item.title)}</span>${checkMarkHtml}</div>
    <div class="mobile-store-price">
            <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
            ${priceText}
        </div>
        ${btnHtml}
    `;
    
    // ★ 修正1: 要素を先にDOMに追加する。これでタイマー内の contains(dlBtn) が正常に true になります。
    mobileList.appendChild(mDiv);

    if (treatAsOwned) {
        const dlBtn = mDiv.querySelector('.is-owned-download');
        if (dlBtn) {
            const setExpiredStyle = () => {
                dlBtn.style.background = 'rgba(128, 128, 128, 0.2)';
                dlBtn.style.color = 'var(--modal-text-main)';
                dlBtn.style.border = '1px solid transparent';
                dlBtn.style.cursor = 'not-allowed';
                dlBtn.innerHTML = `${t.btn_expired || "期限切れ"}`;
                dlBtn.onclick = (e) => {
                    e.stopPropagation();
                    e.preventDefault(); // ★ 追加: 念のためデフォルトのリンク遷移をブロック
                    if (!currentUser) { toggleDropdown(true); return; }
                    showExpiredError(); // エラー3002
                };
            };

            let releaseRefreshStarted = false;
            const updateMobileCountdown = () => {
                if (!document.body.contains(dlBtn)) return true;
                const currentNow = getServerDate();
                const diffExpire = expireDate ? expireDate - currentNow : 1;
                const diffRelease = releaseDate ? releaseDate - currentNow : -1;

                // 期限切れ
                if (expireDate && diffExpire <= 0) {
                    setExpiredStyle();
                    return true; // 停止
                }

                // 解禁前
                if (releaseDate && diffRelease > 0) {
                    dlBtn.style.background = 'rgba(128, 128, 128, 0.2)';
                    dlBtn.style.color = 'var(--modal-text-main)';
                    dlBtn.style.border = '1px solid transparent';
                    dlBtn.style.cursor = 'pointer';
                    dlBtn.onclick = (e) => {
                        e.stopPropagation();
                        if (!currentUser) { toggleDropdown(true); return; }
                        showLockedError(); // エラー3001
                    };

                    const oneDay = 24 * 60 * 60 * 1000;
                    if (diffRelease > oneDay) {
                        const y = releaseDate.getFullYear(); const m = releaseDate.getMonth() + 1; const d = releaseDate.getDate();
                        dlBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 4px;"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg> <span>${y}/${String(m).padStart(2,'0')}/${String(d).padStart(2,'0')}</span>`;
                    } else {
                        const h = Math.floor(diffRelease / (1000 * 60 * 60)); const m = Math.floor((diffRelease % (1000 * 60 * 60)) / (1000 * 60)); const s = Math.floor((diffRelease % (1000 * 60)) / 1000);
                        dlBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 4px;"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg> <span>${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}</span>`;
                    }
                    return false; // 継続
                } 
                // ダウンロード可能状態
                else {
                    dlBtn.style.pointerEvents = 'auto';
                    dlBtn.style.background = 'rgba(0, 125, 255, 0.1)';
                    dlBtn.style.color = 'var(--primary)';
                    dlBtn.style.border = '1px solid rgba(0, 125, 255, 0.3)';
                    dlBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-download" style="margin-right: 4px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" x2="12" y1="15" y2="3"></line></svg>${t.btn_download || "ダウンロード"}`;
                    
                    if (!releaseRefreshStarted) { releaseRefreshStarted = true; void refreshReleasedDownloadItem(item); }
                    dlBtn.onclick = event => {
                        event.stopPropagation();
                        event.preventDefault();
                        openOwnedDownload(item, dlBtn);
                    };
                    return expireDate ? false : true; // 期限があるならタイマー継続
                }
            };

            if (!updateMobileCountdown()) {
                const timerId = setInterval(() => {
                    if (updateMobileCountdown()) clearInterval(timerId);
                }, 1000);
            }
        }
    } else {
        const mBtn = mDiv.querySelector('.mobile-store-btn');
        if (mBtn) {
            mBtn.onclick = (e) => {
                e.stopPropagation();
                if (!currentUser) { toggleDropdown(true); return; }
                if(hasEditionChoice)void window.KiryuEditionStore.open(item, mBtn);
                else showPurchasePreview(item, item.price);
            };
        }
    }
}

async function refreshContentLists() {
    if (homeLanguageRequest || checkBan()) return false;

    const statuses = document.querySelectorAll('[data-content-refresh-status]');
    statuses.forEach(status => {
        status.removeAttribute('data-translate');
        status.textContent = '';
    });

    const updated = await fetchUserHistory({ preserveOnError: true });
    if (updated === false && !currentUser?.isBanned) {
        statuses.forEach(status => {
            status.setAttribute('data-translate', 'content_refresh_error');
            status.textContent = TRANSLATIONS[CURRENT_LANG].content_refresh_error;
        });
    }
    return updated;
}

let availableContentRequestId = 0;
async function fetchAvailableContent({ preserveOnError = false } = {}) {
    const requestId = ++availableContentRequestId;
    const userId = currentUser?.userId || null;
    const language = CURRENT_LANG;
    const list = els.availableListSidebar;
    const isCurrentRequest = () => requestId === availableContentRequestId && userId === (currentUser?.userId || null) && language === CURRENT_LANG;

    list.setAttribute('aria-busy', 'true');
    const mobileList = gId('mobileStoreGrid');
    mobileList?.setAttribute('aria-busy', 'true');

    try {
        const d = await safeFetch({
            type: 'get_available',
            lang: language
        });
        if (!isCurrentRequest()) return;
        const loaded = d.success && Array.isArray(d.items);
        if (!loaded && preserveOnError) return false;

        renderAvailableContent(loaded ? d.items : []);
        return loaded;
    } catch(e) {
        if (!isCurrentRequest()) return;
        console.error("Fetch Error:", e);
        if (preserveOnError) return false;
        list.innerHTML = `<div style="padding:10px; opacity:0.5; font-size:12px;">-</div>`;
        if (mobileList) mobileList.innerHTML = `<div style="padding:10px; opacity:0.5; font-size:12px; grid-column: 1 / -1; text-align:center;">-</div>`;
    } finally {
        if (isCurrentRequest()) {
            list.removeAttribute('aria-busy');
            mobileList?.removeAttribute('aria-busy');
        }
    }
}

function renderAvailableContent(items) {
    const list = els.availableListSidebar;
    const mobileList = gId('mobileStoreGrid');
    const t = TRANSLATIONS[CURRENT_LANG];
    list.innerHTML = '';
    if (mobileList) mobileList.innerHTML = '';

    const ownedGroups = new Set(); const ownedCodes = new Set(); const ownedTitles = new Set();
    let hasMobileItems = false;
    let hasItems = false;

    if (currentUser && currentUser.history) {
        currentUser.history.forEach(h => {
            if (h.groupId) ownedGroups.add(h.groupId);
            if (h.code) ownedCodes.add(h.code);
            if (h.title) ownedTitles.add(h.title);

            renderMobileStoreItem(h, ownedGroups, ownedCodes, ownedTitles);
            hasMobileItems = true;
        });
    }

    if (items.length || selectedHeroItem) {
        const products = window.KiryuEditionStore?.groupItems(items) || items;
        products.forEach(item => {
            const isOwned = typeof item.isOwned === 'boolean' ? item.isOwned : ((item.groupId && ownedGroups.has(item.groupId)) || (!item.groupId && ownedCodes.has(item.code)) || (item.title && ownedTitles.has(item.title)));

            if (!isOwned && item.isPurchasable !== false) {
                renderMobileStoreItem(item, ownedGroups, ownedCodes, ownedTitles);
                hasMobileItems = true;
            }

            if (isOwned || item.isPurchasable === false) return;

            hasItems = true;
            const div = document.createElement('div');
            div.className = 'sidebar-game-item';
            div.setAttribute('data-code', item.code);
            if(item.isBundle) div.setAttribute('data-bundle', 'true');
            if(item.groupId) div.setAttribute('data-group-id', item.groupId);
            if(item.title) div.setAttribute('data-title', item.title);

            div.onclick = () => {
                document.querySelectorAll('.sidebar-game-item').forEach(el => el.classList.remove('active'));
                div.classList.add('active');
                updateHeroView(item, false);
            };

            div.innerHTML = `<div class="sidebar-game-info"><img src="${escapeHTML(item.imageUrl)}" class="sidebar-game-thumb"><div class="sidebar-game-text"><div class="sidebar-game-title">${escapeHTML(item.message || item.title)}</div></div></div>`;
            list.appendChild(div);

            if (!selectedHeroItem && !document.querySelector('.sidebar-game-item.active') && (!currentUser || !currentUser.history.length)) {
                updateHeroView(item, false);
                div.classList.add('active');
            }
        });
        if(currentHeroContext === 'available' && selectedHeroItem){
            const product=products.find(p=>String(p.code)===String(selectedHeroItem.code)||p.editions?.some(e=>String(e.code)===String(selectedHeroItem.code)));
            if (product) {
                updateHeroView(product, false);
                const selected = Array.from(list.children).find(row => row.dataset.code === String(product.code));
                selected?.classList.add('active');
            } else {
                const owned = currentUser?.history?.find(h => h.groupId && h.groupId === selectedHeroItem.groupId);
                if (owned) updateHeroView(owned, true);
                else resetHeroToDefault();
            }
        }
    }

    const totalItems = (currentUser && currentUser.history ? currentUser.history.length : 0) + (hasItems ? 1 : 0); // ← 途切れていた閉じカッコ
    if (totalItems === 0) {
        resetHeroToDefault();
    }

    if (!hasItems) {
         if (currentUser && currentUser.isBanned) {
             list.innerHTML = `<div style="padding:10px; opacity:0.5; font-size:12px;">${t.msg_empty_lib || "No content"}</div>`;
         }
    }

    if (!hasMobileItems && mobileList) {
         mobileList.innerHTML = `<div style="padding:10px; opacity:0.5; font-size:12px; grid-column: 1 / -1; text-align:center;">${t.msg_empty_lib || "No content"}</div>`;
    }
}

let historyRequestId = 0;

async function fetchUserHistory({ preserveOnError = false } = {}) {
  if (!currentUser) return fetchAvailableContent({ preserveOnError });

  const library = els.libraryListSidebar;
  const user = currentUser;
  const language = CURRENT_LANG;
  const requestId = ++historyRequestId;
  const isCurrentRequest = () => requestId === historyRequestId && user === currentUser && language === CURRENT_LANG;
  let historyUpdated = false;
  library.setAttribute('aria-busy', 'true');
  try {
    const data = await safeFetch({ type: 'get_history', lang: language });
    if (!isCurrentRequest()) return;
    if (data.success && Array.isArray(data.history)) {
      currentUser.history = data.history;
      currentUser.points = data.points || 0;
      updateAccountUI();
      selectOwnedHeroItem();
      historyUpdated = true;
    }
  } catch (e) {
    console.error("History Fetch Error:", e);
    if (isCurrentRequest() && !preserveOnError) updateAccountUI();
  } finally {
    if (requestId === historyRequestId) library.removeAttribute('aria-busy');
  }

  if (!isCurrentRequest() || homeLanguageRequest) return;
  const availableUpdated = await fetchAvailableContent({ preserveOnError });
  if (!isCurrentRequest() || availableUpdated === undefined) return;
  return historyUpdated && availableUpdated;
}

function initThemeAndParticles() {
  const htmlEl = document.documentElement;
  // ボタン自体の要素を取得
  const toggleBtns = [gId('themeToggle'), gId('introThemeToggle'), gId('loginThemeToggle')];
  let particleHue = 210;

  function applyTheme(theme) {
    htmlEl.setAttribute('data-theme', theme);
    
    // ★修正: アイコンの要素を書き換えるのではなく、ボタンの中身を丸ごと入れ替える
    const iconName = theme === 'light' ? 'sun' : 'moon';
    toggleBtns.forEach(btn => {
        if (btn) {
            btn.innerHTML = `<i data-lucide="${iconName}"></i>`;
        }
    });

    particleHue = theme === 'light' ? 210 : 220; 
    
    // 中身を入れ替えた後にアイコンを再生成させる
    refreshContentIcons();
  }

  const saved = localStorage.getItem('user_theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  applyTheme(saved);

  toggleBtns.forEach(btn => btn && btn.addEventListener('click', () => {
    const next = htmlEl.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    applyTheme(next); 
    localStorage.setItem('user_theme', next);
  }));

  const canvas = gId('particleCanvas'); const ctx = canvas.getContext('2d'); canvas.width = innerWidth; canvas.height = innerHeight;
  class Particle {
    constructor() { this.x=Math.random()*canvas.width; this.y=Math.random()*canvas.height; this.size=Math.random()*150+50; this.speedX=Math.random()*0.2-0.1; this.speedY=Math.random()*0.2-0.1; this.opacity=Math.random()*0.3+0.1; }
    update() { this.x+=this.speedX; this.y+=this.speedY; if(this.x<0||this.x>canvas.width)this.speedX*=-1; if(this.y<0||this.y>canvas.height)this.speedY*=-1; }
    draw() { ctx.fillStyle=`hsla(${particleHue}, 100%, 50%, ${this.opacity*0.2})`; ctx.beginPath(); ctx.arc(this.x,this.y,this.size,0,Math.PI*2); ctx.fill(); }
  }
  let p = []; for(let i=0;i<8;i++) p.push(new Particle());
  function animate() { ctx.clearRect(0,0,canvas.width,canvas.height); p.forEach(i=>{i.update();i.draw();}); requestAnimationFrame(animate); }
  window.addEventListener('resize', () => { canvas.width=innerWidth; canvas.height=innerHeight; }); animate();
}

async function resumeSession() {
  const data = await safeFetch({ type: 'get_account_details', lang: CURRENT_LANG });
  if (!data?.success) {
      if (!data?.isBanned) await fetchAvailableContent();
      return;
  }
  currentUser = {
    userId: data.userId,
    email: data.email,
    history: Array.isArray(data.history) ? data.history : [],
    points: data.points || 0,
    isBanned: Boolean(data.isBanned)
  };
  document.body.classList.add('is-logged-in');
  
  // ★追加：ページ読み込み時にBANされていれば即座に右側をBAN画面にする
  if (currentUser.isBanned) {
      showBanModal();
  }
  
  updateAccountUI();
  await fetchUserHistory();
}

document.addEventListener('DOMContentLoaded', () => {
    const setupHoverEffects = () => {
        const targets = document.querySelectorAll('.sidebar-game-item, .rgl-tab, .btn-primary, .btn-outline, .btn-solid, .rgl-cta-btn, .menu-btn, .auth-btn, .mobile-store-btn');
        targets.forEach(el => {
            if (el.dataset.hoverSetup) return;
            el.dataset.hoverSetup = "true";
            if (!el.classList.contains('spotlight-hover')) el.classList.add('spotlight-hover');
            
            el.addEventListener('mousemove', (e) => {
                const rect = el.getBoundingClientRect();
                el.style.setProperty('--x', `${e.clientX - rect.left}px`);
                el.style.setProperty('--y', `${e.clientY - rect.top}px`);
            });
        });
    };

    const observer = new MutationObserver((mutations) => {
        let shouldUpdate = false;
        mutations.forEach(mutation => { if (mutation.addedNodes.length > 0) shouldUpdate = true; });
        if (shouldUpdate) setupHoverEffects();
    });

    if (els.availableListSidebar) observer.observe(els.availableListSidebar, { childList: true, subtree: true });
    if (els.libraryListSidebar) observer.observe(els.libraryListSidebar, { childList: true, subtree: true });
    const modalGrid = document.getElementById('mobileStoreGrid');
    if (modalGrid) observer.observe(modalGrid, { childList: true, subtree: true });

    setupHoverEffects();
});

// 通常画面の履歴同期は30秒ごと。非表示タブでは停止する。
setInterval(async () => {
    if (document.hidden || !currentUser || homeLanguageRequest || els.libraryListSidebar?.hasAttribute('aria-busy')) return;
    const user = currentUser;
    const language = CURRENT_LANG;
    const requestId = historyRequestId;

    try {
        const data = await safeFetch({
            type: 'get_history',
            lang: language,
            app_tier: 'enterprise',
            _t: Date.now()
        });
        if (requestId !== historyRequestId || user !== currentUser || language !== CURRENT_LANG || homeLanguageRequest) return;

        if (data.success && Array.isArray(data.history)) {
            const nextPoints = Number(data.points || 0);
            const currentPoints = Number(currentUser.points || 0);
            const historyChanged = data.history.length !== currentUser.history.length;
            const pointsChanged = nextPoints !== currentPoints;

            if (historyChanged || pointsChanged) {
                currentUser.history = data.history;
                currentUser.points = nextPoints;

                if (selectedHeroItem) {
                    const stillExists = currentUser.history.some(h => h.code === selectedHeroItem.code);
                    if (!stillExists && currentHeroContext === 'owned') {
                        selectedHeroItem = null;
                    }
                }

                updateAccountUI();

                if (historyChanged) {
                    fetchAvailableContent();
                }
            }
        } else if (data.message === "Unauthorized" || data.message === "User not found") {
            logout();
        }
    } catch (e) {
    }
}, 30000);

function renderHistoryModal() {
    const container = els.historyListContainer;
    container.innerHTML = '';
    const t = TRANSLATIONS[CURRENT_LANG] || TRANSLATIONS.ja;

    if (!currentUser || !currentUser.history || currentUser.history.length === 0) {
        container.innerHTML = `<div style="text-align:center; opacity:0.5; padding:60px 20px; font-weight:700;">${t.history_empty || "履歴がありません。"}</div>`;
        return;
    }

    currentUser.history.forEach(item => {
        const div = document.createElement('div');
        div.style.cssText = `
            background: rgba(128, 128, 128, 0.05); 
            border: 1px solid rgba(128, 128, 128, 0.1); 
            border-radius: 16px; 
            padding: 16px; 
            display: flex; 
            gap: 16px; 
            align-items: flex-start; 
            position: relative;
            transition: transform 0.2s;
        `;

        const imgUrl = (item.imageUrl && item.imageUrl.startsWith('http')) ? item.imageUrl : 'https://static.wixstatic.com/media/2f0694_38068f106089439b89c7902ef4fb3d2d~mv2.jpg';
        
        const isPointPurchase = item.code && item.code.includes('STORE-BUY-');
        
        let priceValue = 0;
        let isCodeRedeemed = false;

        if (isPointPurchase) {
            priceValue = item.price || 0;
            isCodeRedeemed = false;
        } else if (item.code) {
            priceValue = 0;
            isCodeRedeemed = true;
        } else {
            priceValue = item.price || 0;
            isCodeRedeemed = false;
        }

        const priceDisplay = `${priceValue} pt`;
        const timeString = formatSavedTime(item.authTime || item.date, CURRENT_LANG);

        const priceBadge = `<div style="background: rgba(0, 125, 255, 0.1); color: var(--primary); padding: 4px 8px; border-radius: 8px; font-size: 12px; font-weight: 800; display: inline-flex; align-items: center; gap: 4px;">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-coins"><circle cx="8" cy="8" r="6"></circle><path d="M18.09 10.37A6 6 0 1 1 10.34 18"></path><path d="M7 6h1v4"></path><path d="m16.71 13.88.7.71-2.82 2.82"></path></svg>
            ${priceValue} pt
        </div>`;

        const codeBadge = isCodeRedeemed ? `<div style="background: rgba(128, 128, 128, 0.1); color: var(--modal-text-main); padding: 4px 8px; border-radius: 8px; font-size: 12px; font-weight: 800; display: inline-flex; align-items: center; gap: 4px; letter-spacing: 0.5px;">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-key"><path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/></svg>
            <span>${escapeHTML(formatDisplayCode(item.code))}</span>
        </div>` : '';

        div.innerHTML = `
            <img src="${escapeHTML(imgUrl)}" style="width: 56px; height: 56px; border-radius: 12px; object-fit: cover; flex-shrink: 0; background: rgba(128,128,128,0.2);">
            <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; justify-content: center;">
                <div style="font-weight: 800; font-size: 14px; color: var(--modal-text-main); line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                    ${escapeHTML(item.title || item.message)}
                </div>
                <div style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center;">
                    ${priceBadge}
                    ${codeBadge}
                </div>
                <div style="font-size: 11px; font-weight: 700; opacity: 0.5; color: var(--modal-text-main); margin-top: 2px;">
                    ${timeString}
                </div>
            </div>
        `;
        container.appendChild(div);
    });
    
    refreshContentIcons();
}


let banPollTimer = null;
let banPollInFlight = false;

function startBanPolling(intervalMs = 30000) {
  if (banPollTimer) return;

  const tick = async () => {
    if (!banPollTimer) return;

    if (!currentUser || !currentUser.userId) {
      banPollTimer = setTimeout(tick, intervalMs);
      return;
    }

    if (banPollInFlight) {
      banPollTimer = setTimeout(tick, intervalMs);
      return;
    }

    banPollInFlight = true;

    try {
      const res = await safeFetch({
        type: "check_ban_status",
        userId: currentUser.userId,
        _t: Date.now()
      });

      const isBannedNow = !!(res && res.isBanned);

      // ✅ BAN解除されたら「モーダル無し状態」に戻す
      if (!isBannedNow && currentUser.isBanned) {
        currentUser.isBanned = false;
        updatePcCodeAuthVisibility();

        const banModal = document.getElementById("banModal");
        if (banModal) banModal.classList.remove("active");

        // ★ ここを追加：bodyのクラスを削除して、右側のBAN画面を非表示にする
        document.body.classList.remove("account-is-banned");

        // 通常UIへ復帰（ページ更新なし・言語切替なし）
        try { updateAccountUI(); } catch (e) {}
        try { fetchAvailableContent(); } catch (e) {}
        try { fetchUserHistory && fetchUserHistory(); } catch (e) {}
      }

      // BANになった（念のため）
      if (isBannedNow && !currentUser.isBanned) {
        currentUser.isBanned = true;
        updatePcCodeAuthVisibility();
        
        // ★ ここも追加：リアルタイムでBANされた時に即座に右側をBAN画面にする
        document.body.classList.add("account-is-banned");

        showBanModal();
      }
    } finally {
      banPollInFlight = false;
      banPollTimer = setTimeout(tick, intervalMs);
    }
  };

  banPollTimer = setTimeout(tick, 1000);
}

function stopBanPolling() {
  if (banPollTimer) {
    clearTimeout(banPollTimer);
    banPollTimer = null;
  }
  banPollInFlight = false;
}
