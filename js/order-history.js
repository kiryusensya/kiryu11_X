(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const words = {
    ja: { search:'コンテンツ名', from:'開始日', to:'終了日', sort:'並び順', latest:'新しい順', oldest:'古い順', empty:'利用履歴はありません。', noMatch:'条件に一致する履歴がありません。', content:'コンテンツ', date:'利用日時', detail:'利用履歴の詳細', downloadDetail:'ダウンロード管理', back:'利用履歴へ戻る', code:'アクティベーションコード', addonCodes:'追加コンテンツのアクティベーションコード', copy:'コピー', copied:'コピーしました', copyFailed:'コードを選択してコピーしてください。', records:'引き換え履歴', purchaseRecords:'購入履歴', redeemed:'アクティベーションコード引き換え', purchased:'ポイント購入', loading:'読み込み中...', missing:'利用履歴が見つかりません。', error:'利用履歴を読み込めませんでした。', restricted:'現在このアカウントは利用できません。', retry:'再読み込み', close:"閉じる", management:"ダウンロードコンテンツ管理", main:"メインコンテンツ", addon:"追加コンテンツ", download:"ダウンロード", open:"開く", unavailable:"利用できません。", baseFile:"基本ファイル", capacity:"ダウンロード容量", sizeLoading:"確認中...", sizeUnknown:"不明", noInstall:"ダウンロードする必要はありません", purchaseAddons:"追加コンテンツを購入", locked:"解禁待ち", expired:"配信終了" },
    en: { search:'Content name', from:'From', to:'To', sort:'Sort by', latest:'Newest first', oldest:'Oldest first', empty:'No activity yet.', noMatch:'No matching history.', content:'Content', date:'Date used', detail:'Order history', downloadDetail:'Download management', back:'Back to history', code:'Activation code', addonCodes:'Add-on activation codes', copy:'Copy', copied:'Copied', copyFailed:'Select the code and copy it.', records:'Redemption history', purchaseRecords:'Purchase history', redeemed:'Activation code redeemed', purchased:'Points purchase', loading:'Loading...', missing:'History could not be found.', error:'Unable to load history.', restricted:'This account is currently unavailable.', retry:'Try again', close:"Close", management:"Download content management", main:"Main content", addon:"Additional content", download:"Download", open:"Open", unavailable:"Currently unavailable.", baseFile:"Base file", capacity:"Download size", sizeLoading:"Checking...", sizeUnknown:"Unknown", noInstall:"Doesn't need to be downloaded", purchaseAddons:"Purchase add-ons", locked:"Not released yet", expired:"No longer available" },
    zh: { search:'内容名称', from:'开始日期', to:'结束日期', sort:'排序', latest:'最新优先', oldest:'最早优先', empty:'暂无使用记录。', noMatch:'没有符合条件的记录。', content:'内容', date:'使用时间', detail:'使用记录详情', downloadDetail:'下载管理', back:'返回使用记录', code:'激活码', addonCodes:'附加内容激活码', copy:'复制', copied:'已复制', copyFailed:'请选择并复制激活码。', records:'兑换记录', purchaseRecords:'购买记录', redeemed:'兑换激活码', purchased:'积分购买', loading:'正在加载...', missing:'未找到使用记录。', error:'无法加载使用记录。', restricted:'当前账户无法使用。', retry:'重试', close:"关闭", management:"下载内容管理", main:"主要内容", addon:"附加内容", download:"下载", open:"打开", unavailable:"暂不可用。", baseFile:"基础文件", capacity:"下载大小", sizeLoading:"正在检查...", sizeUnknown:"未知", noInstall:"无需下载", purchaseAddons:"购买附加内容", locked:"尚未解禁", expired:"停止提供" },
    'zh-TW': { search:'內容名稱', from:'開始日期', to:'結束日期', sort:'排序', latest:'最新優先', oldest:'最早優先', empty:'尚無使用記錄。', noMatch:'沒有符合條件的記錄。', content:'內容', date:'使用時間', detail:'使用記錄詳情', downloadDetail:'下載管理', back:'返回使用記錄', code:'啟用碼', addonCodes:'附加內容啟用碼', copy:'複製', copied:'已複製', copyFailed:'請選取並複製啟用碼。', records:'兌換記錄', purchaseRecords:'購買記錄', redeemed:'兌換啟用碼', purchased:'積分購買', loading:'正在載入...', missing:'找不到使用記錄。', error:'無法載入使用記錄。', restricted:'目前帳戶無法使用。', retry:'重試', close:"關閉", management:"下載內容管理", main:"主要內容", addon:"附加內容", download:"下載", open:"開啟", unavailable:"暫不可用。", baseFile:"基本檔案", capacity:"下載大小", sizeLoading:"正在檢查...", sizeUnknown:"未知", noInstall:"無需下載", purchaseAddons:"購買附加內容", locked:"尚未解禁", expired:"結束配信" },
    ko: { search:'콘텐츠 이름', from:'시작일', to:'종료일', sort:'정렬', latest:'최신순', oldest:'오래된순', empty:'이용 내역이 없습니다.', noMatch:'일치하는 내역이 없습니다.', content:'콘텐츠', date:'이용 일시', detail:'이용 내역 상세', downloadDetail:'다운로드 관리', back:'이용 내역으로 돌아가기', code:'활성화 코드', addonCodes:'추가 콘텐츠 활성화 코드', copy:'복사', copied:'복사되었습니다', copyFailed:'코드를 선택하여 복사하세요.', records:'교환 내역', purchaseRecords:'구매 내역', redeemed:'활성화 코드 교환', purchased:'포인트 구매', loading:'로드 중...', missing:'이용 내역을 찾을 수 없습니다.', error:'이용 내역을 불러올 수 없습니다.', restricted:'현재 계정을 사용할 수 없습니다.', retry:'다시 시도', close:"닫기", management:"다운로드 콘텐츠 관리", main:"메인 콘텐츠", addon:"추가 콘텐츠", download:"다운로드", open:"열기", unavailable:"이용할 수 없습니다.", baseFile:"기본 파일", capacity:"다운로드 용량", sizeLoading:"확인 중...", sizeUnknown:"알 수 없음", noInstall:"다운로드할 필요가 없습니다", purchaseAddons:"추가 콘텐츠 구매", locked:"공개 대기", expired:"제공 종료" },
    ru: { search:'Название контента', from:'От', to:'До', sort:'Сортировка', latest:'Сначала новые', oldest:'Сначала старые', empty:'История отсутствует.', noMatch:'Подходящих записей нет.', content:'Контент', date:'Дата использования', detail:'Детали истории', downloadDetail:'Управление загрузками', back:'Назад к истории', code:'Код активации', addonCodes:'Коды активации дополнений', copy:'Копировать', copied:'Скопировано', copyFailed:'Выделите и скопируйте код.', records:'История активаций', purchaseRecords:'История покупок', redeemed:'Активация кода', purchased:'Покупка за баллы', loading:'Загрузка...', missing:'История не найдена.', error:'Не удалось загрузить историю.', restricted:'Аккаунт временно недоступен.', retry:'Повторить', close:"Закрыть", management:"Управление загружаемым контентом", main:"Основной контент", addon:"Дополнения", download:"Скачать", open:"Открыть", unavailable:"Недоступно.", baseFile:"Основной файл", capacity:"Размер загрузки", sizeLoading:"Проверка...", sizeUnknown:"Неизвестно", noInstall:"Загрузка не требуется", purchaseAddons:"Купить дополнения", locked:"Ожидание выпуска", expired:"Раздача окончена" }
  };
  const language = value => Object.hasOwn(words, value) ? value : 'ja';
  const isCode = value => typeof value === 'string' && /^[A-Za-z0-9-]{1,120}$/.test(value);
  const detailPath = code => '/order/history/' + encodeURIComponent(code);
  const timestamp = value => value ? Date.parse(value) : NaN;
  const dateText = (value, lang) => Number.isFinite(timestamp(value))
    ? window.SiteTime.date(new Date(value), lang)
    : '–';
  function localDay(value) {
    if (!Number.isFinite(timestamp(value))) return '';
    const date = new Date(value);
    return [date.getFullYear(), String(date.getMonth()+1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }
  function node(tag, className, content) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content != null) element.textContent = content;
    return element;
  }
  function cover(item, title) {
    const media = node('div', 'order-history-cover');
    const fallback = node('span', 'order-history-cover-fallback', Array.from(title)[0] || 'K');
    fallback.setAttribute('aria-hidden', 'true');
    media.append(fallback);
    if (!item.imageUrl) return media;
    try {
      const url = new URL(item.imageUrl, location.origin);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return media;
      const img = node('img');
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => img.remove(), { once:true });
      img.src = url.href;
      media.append(img);
    } catch { /* Invalid image URLs keep the existing fallback. */ }
    return media;
  }
  const isPurchaseCode = code => /^STORE-BUY-/i.test(code || '');
  function eventLabel(code, text) {
    return isPurchaseCode(code) ? text.purchased : text.redeemed;
  }
  function timeNode(value, lang) {
    const time = node('time', '', dateText(value, lang));
    if (Number.isFinite(timestamp(value))) time.dateTime = new Date(value).toISOString();
    return time;
  }
  function translate(root, text) {
    root.querySelectorAll('[data-history-label]').forEach(el => { el.textContent = text[el.dataset.historyLabel]; });
  }

  let listState, signature;
  function renderList(history, locale, count) {
    if (!$('accountHistory')) return;
    const lang = language(locale);
    const nextSignature = JSON.stringify([lang, history.map(({code,title,imageUrl,date}) => [code,title,imageUrl,date])]);
    if (nextSignature === signature) return;
    signature = nextSignature;
    const unique = new Map();
    history.forEach((item, index) => {
      const key = item.code || index;
      const existing = unique.get(key);
      if (!existing || (timestamp(item.date) || 0) > (timestamp(existing.date) || 0)) unique.set(key, item);
    });
    if (!listState) {
      ['historySearch','historyFrom','historyTo','historySort'].forEach(id => {
        $(id).addEventListener(id === 'historySearch' ? 'input' : 'change', drawList);
      });
    }
    listState = { items:[...unique.values()], lang, text:words[lang] };
    translate($('accountHistoryFilters'), listState.text);
    $('historySearch').placeholder = listState.text.search;
    $('historyCount').textContent = count(listState.items.length);
    $('accountHistoryFilters').hidden = !listState.items.length;
    drawList();
  }
  function drawList() {
    const { items, lang, text } = listState;
    const query = $('historySearch').value.trim().toLocaleLowerCase(lang);
    const from = $('historyFrom').value, to = $('historyTo').value;
    const oldest = $('historySort').value === 'oldest';
    const matches = items.filter(item => {
      const day = localDay(item.date);
      const title = item.title || text.content;
      return (!query || title.toLocaleLowerCase(lang).includes(query)) &&
        (!from || (day && day >= from)) && (!to || (day && day <= to));
    }).sort((a,b) => ((timestamp(b.date) || 0) - (timestamp(a.date) || 0)) * (oldest ? -1 : 1));
    const list = $('accountHistory');
    const empty = $('accountHistoryEmpty');
    empty.hidden = matches.length > 0;
    empty.textContent = items.length ? text.noMatch : text.empty;
    list.replaceChildren(...matches.map(item => {
      const title = item.title || text.content;
      const linked = isCode(item.code);
      const card = node(linked ? 'a' : 'article', 'order-history-card');
      if (linked) {
        card.href = detailPath(item.code);
        card.rel = 'noreferrer';
        card.addEventListener('click', event => {
          if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !$('orderHistoryDialog')) return;
          event.preventDefault();
          openHistory(item.code, { accountView:true });
        });
      }
      const body = node('div', 'order-history-card-body');
      body.append(node('h3', 'order-history-card-title', title));
      body.append(node('span', 'order-history-meta', eventLabel(item.code, text)));
      const date = node('div', 'order-history-card-date');
      date.append(node('span', 'order-history-meta', text.date), timeNode(item.date, lang));
      body.append(date);
      card.append(cover(item, title), body);
      return card;
    }));
  }

  const isHistoryRoute = () => /^\/order\/history\/[^/]+\/?$/.test(location.pathname);
  function selectedCode() {
    if (!isHistoryRoute()) return null;
    try {
      const code = decodeURIComponent(location.pathname.split('/')[3]);
      return isCode(code) ? code : null;
    } catch { return null; }
  }

  let detailController;
  let closing = false;
  let suspendedPurchase = null;
  const copyControls = new Map();
  let managementTimer;
  const serverNow = () => window.SiteTime.now?.() ?? Date.now();
  function clearManagementTimer() {
    if (managementTimer) clearTimeout(managementTimer);
    managementTimer = null;
  }
  function openHistory(code, {download=false, accountView=true}={}) {
    if (!isCode(code) || !$('orderHistoryDialog')) return false;
    history.pushState({ orderHistoryPopup:true, accountView }, '', detailPath(code) + (download ? '#download' : ''));
    syncRoute();
    return true;
  }
  function scrollToManagement() {
    if (location.hash === '#download') $('download').scrollIntoView({ block:'start', behavior:'auto' });
  }
  const isCurrent = controller => controller === detailController && !controller.signal.aborted;
  function downloadLink(item) {
    if (item.unavailable || !item.url || !/^__MASKED_URL__:\d+$/.test(item.url)) return null;
    const params = new URLSearchParams({ code: String(item.downloadCode), target: item.url });
    if (item.mediaType === 'video') return '/videos.html?' + params;
    params.set('type', item.mediaType === 'external' ? 'open_content' : 'download');
    return '/api/proxy?' + params;
  }
  function formatSize(bytes, lang) {
    const units = ['B','KB','MB','GB','TB','PB'];
    let size = bytes, unit = 0;
    while (size >= 1000 && unit < units.length-1) { size /= 1000; unit++; }
    return new Intl.NumberFormat(lang, { maximumFractionDigits:unit ? 2 : 0 }).format(size) + ' ' + units[unit];
  }
  function validSize(value) {
    return Number.isSafeInteger(value) && value >= 0;
  }
  function renderDownloads(items, lang, controller) {
    const text = words[lang];
    const container = $('orderHistoryDownloads');
    const pendingSizes = [];
    const owned = items.filter(item => item.isOwned);
    const ordered = [...owned.filter(item => !item.isAddon), ...owned.filter(item => item.isAddon)];
    for (const item of ordered) {
      const row = node('div', 'order-history-download-row');
      const title = item.title || (item.isAddon ? text.addon : text.main);
      const info = node('div', 'order-history-download-info');
      info.append(node('span', 'order-history-download-title', title));
      const subtitle = node('div', 'order-history-download-meta');
      const online = ['video','external'].includes(item.mediaType);
      const now = serverNow();
      const expired = timestamp(item.expireDateIso) <= now;
      const locked = timestamp(item.releaseDateIso) > now;
      const href = expired || locked ? null : downloadLink(item);
      const kind = item.isAddon ? text.addon : text.baseFile;
      if (online) {
        subtitle.classList.add('order-history-desktop-meta');
        subtitle.textContent = kind + ' | ' + text.noInstall;
      } else {
        subtitle.append(node('span', 'order-history-desktop-meta', kind + ' | ' + text.capacity + ': '));
        const size = node('span', 'order-history-size');
        if (validSize(item.downloadSizeBytes)) size.textContent = formatSize(item.downloadSizeBytes, lang);
        else if (href) {
          size.textContent = text.sizeLoading;
          size.setAttribute('aria-busy', 'true');
          pendingSizes.push({ item, size });
        } else size.textContent = text.sizeUnknown;
        subtitle.append(size);
      }
      info.append(subtitle);
      row.append(cover(item, title), info);
      if (href) {
        const label = online ? text.open : text.download;
        const link = node('a', 'order-history-button order-history-file-action');
        const icon = node('span', online ? 'order-history-open-icon' : 'order-history-download-icon', online ? '↗' : null);
        icon.setAttribute('aria-hidden', 'true');
        link.setAttribute('aria-label', label);
        link.append(node('span', 'order-history-action-label', label), icon);
        link.href = href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        row.append(link);
      } else {
        const disabled = node('button', 'order-history-button', expired ? text.expired : locked ? text.locked : text.unavailable);
        disabled.type = 'button';
        disabled.disabled = true;
        row.append(disabled);
      }
      container.append(row);
    }
    void resolveSizes(pendingSizes, lang, controller);
  }
  async function resolveSizes(pending, lang, controller) {
    const text = words[lang];
    async function resolve({ item, size }) {
      let bytes = null;
      try {
        const response = await fetch('/api/proxy', {
          method:'POST', credentials:'same-origin', cache:'no-store', signal:controller.signal,
          headers:{ 'Content-Type':'application/json' },
          body:JSON.stringify({ type:'get_download_size', code:item.downloadCode, target:item.url })
        });
        if (response.ok) {
          const data = await response.json();
          if (data.success && validSize(data.sizeBytes)) bytes = data.sizeBytes;
        }
      } catch { /* Unknown sizes still leave downloads available. */ }
      if (isCurrent(controller)) {
        size.textContent = bytes === null ? text.sizeUnknown : formatSize(bytes, lang);
        size.removeAttribute('aria-busy');
      }
    }
    // Limit simultaneous size checks while showing the actual download controls immediately.
    for (let start=0; start<pending.length && isCurrent(controller); start+=3) {
      await Promise.all(pending.slice(start,start+3).map(resolve));
    }
  }
  function purchaseAddonFromHistory(item) {
    if (suspendedPurchase || typeof window.openHistoryAddonPurchase !== 'function') return;
    const context = { route:location.pathname + location.hash };
    suspendedPurchase = context;
    clearManagementTimer();
    detailController?.abort();
    detailController = null;
    resetCopy(words[language(document.documentElement.lang)]);
    $('orderHistoryDialog').close();
    const isActive = () => suspendedPurchase === context && location.pathname + location.hash === context.route;
    const resume = () => {
      if (suspendedPurchase !== context) return;
      suspendedPurchase = null;
      if (location.pathname + location.hash === context.route) syncRoute();
    };
    void window.openHistoryAddonPurchase(item, resume, isActive);
  }

  function renderOffers(offers, lang) {
    const text = words[lang];
    const details = $('orderHistoryOffers');
    const list = $('orderHistoryOfferList');
    list.replaceChildren();
    details.open = false;
    details.hidden = !offers.length;
    for (const offer of offers) {
      const row = node('div', 'order-history-download-row');
      const title = offer.title || text.addon;
      const info = node('div', 'order-history-download-info');
      info.append(node('span', 'order-history-download-title', title), node('div', 'order-history-download-meta', text.addon));
      const buy = node('button', 'order-history-button', Number(offer.price).toLocaleString(lang) + ' pt');
      buy.type = 'button';
      buy.addEventListener('click', () => purchaseAddonFromHistory({
        ...offer, code:offer.contentId, message:offer.type, isAddon:true
      }));
      row.append(cover(offer,title), info, buy);
      list.append(row);
    }
  }
  async function loadManagement(code, lang, controller, {scroll=true}={}) {
    clearManagementTimer();
    const text = words[lang];
    const status = $('orderHistoryManagementStatus');
    const retry = $('orderHistoryManagementRetry');
    $('orderHistoryDownloads').replaceChildren();
    $('orderHistoryOffers').hidden = true;
    status.textContent = text.loading;
    retry.hidden = true;
    try {
      const response = await fetch('/api/proxy', {
        method:'POST', credentials:'same-origin', cache:'no-store', signal:controller.signal,
        headers:{ 'Content-Type':'application/json' },
        body:JSON.stringify({ type:'get_download_items', code, lang, historyOnly:true })
      });
      const data = await response.json();
      if (!isCurrent(controller)) return;
      if (response.status === 401 || response.status === 403 || data.isBanned) {
        status.textContent = text.unavailable;
        return;
      }
      if (!response.ok || !data.success || !Array.isArray(data.items)) throw new Error('Downloads request failed');
      const items = data.items.filter(item => item.isOwned);
      if (!items.length) {
        status.textContent = text.unavailable;
        return;
      }
      renderDownloads(items, lang, controller);
      renderOffers(Array.isArray(data.offers) ? data.offers.filter(offer => offer.isAddon && !offer.isOwned) : [], lang);
      status.textContent = '';
      if (scroll) scrollToManagement();
      // Revalidate owned download targets as their release or expiry time changes.
      const now = serverNow();
      const boundaries = items.flatMap(item => [timestamp(item.releaseDateIso), timestamp(item.expireDateIso)]).filter(at => at > now);
      if (boundaries.length) {
        const delay = Math.min(Math.min(...boundaries) - now + 150, 2147483647);
        managementTimer = setTimeout(() => {
          if (isCurrent(controller)) void loadManagement(code, lang, controller, {scroll:false});
        }, delay);
      }
    } catch {
      if (!isCurrent(controller)) return;
      status.textContent = text.unavailable;
      retry.hidden = false;
    }
  }
  function setDetailLayout(code, text) {
    const purchase = isPurchaseCode(code);
    const downloadMode = location.hash === '#download';
    const panel = $('orderHistoryDetail');
    const keySection = $('orderHistoryKey');
    const events = $('orderHistoryEvents');
    const management = $('download');

    keySection.hidden = purchase || downloadMode;
    events.hidden = downloadMode;
    $('orderHistoryCode').textContent = keySection.hidden ? '' : code;
    $('orderHistoryRecordsHeading').textContent = purchase ? text.purchaseRecords : text.records;
    // Keep both visual and keyboard-reading order consistent with the entry point.
    if (downloadMode) panel.insertBefore(management, events);
    else panel.insertBefore(events, management);
  }

  function fitActivationCode() {
    const codes = [$('orderHistoryKind'), ...$('orderHistoryAddonKeyList').querySelectorAll('.order-history-addon-code')];
    const primary = $('orderHistoryCode');
    if (!$('orderHistoryKey').hidden && primary.textContent) codes.unshift(primary);
    const mobile = window.matchMedia?.('(max-width: 768px)')?.matches;
    for (const code of codes) {
      code.style.fontSize = '';
      if (!mobile) continue;

      const available = code.clientWidth;
      if (!available || code.scrollWidth <= available) continue;
      const size = parseFloat(window.getComputedStyle(code).fontSize);
      if (!Number.isFinite(size)) continue;
      // Leave a pixel of room for glyph rounding, including a late-loading font.
      let fitted = size * Math.max(1, available - 1) / code.scrollWidth;
      code.style.fontSize = `${fitted}px`;
      if (code.scrollWidth > available) {
        fitted *= Math.max(1, available - 1) / code.scrollWidth;
        code.style.fontSize = `${fitted}px`;
      }
    }
  }

  function renderAddonKeys(data, text) {
    const list = $('orderHistoryAddonKeyList');
    const section = $('orderHistoryAddonKeys');
    const records = location.hash !== '#download' && Array.isArray(data.addonHistory) ? data.addonHistory : [];
    const seen = new Set([data.item.code]);
    const groups = new Map();
    for (const record of records) {
      if (record.action === 'purchase' || !record.code || isPurchaseCode(record.code) || seen.has(record.code)) continue;
      seen.add(record.code);
      const name = record.title || text.addon;
      const groupKey = record.contentId == null ? 'title:' + name : 'id:' + record.contentId;
      let entry = groups.get(groupKey);
      if (!entry) {
        entry = node('div', 'order-history-addon-key');
        entry.append(node('h4', 'order-history-addon-key-title', name));
        groups.set(groupKey, entry);
      }
      const box = node('div', 'order-history-code-box');
      const code = node('code', 'order-history-addon-code', record.code);
      const button = node('button', 'order-history-button order-history-copy-button');
      button.type = 'button';
      const check = node('span', 'order-history-copy-check');
      check.setAttribute('aria-hidden', 'true');
      const label = node('span', '', text.copy);
      label.setAttribute('aria-live', 'polite');
      button.append(check, label);
      const feedback = node('p', 'order-history-meta order-history-addon-copy-status');
      feedback.setAttribute('role', 'status');
      box.append(code, button);
      entry.append(box, feedback);
      bindCopyButton(button, code, label, feedback);
    }
    list.replaceChildren(...groups.values());
    section.hidden = !groups.size;
  }

  function renderRecords(data, text, lang) {
    const addonHistory = Array.isArray(data.addonHistory) ? data.addonHistory : [];
    const selected = data.selectedIsAddon && addonHistory.length ? [] : data.history;
    const records = [
      ...selected.map(record => ({ ...record, isAddon:false })),
      ...addonHistory.map(record => ({ ...record, isAddon:true }))
    ].sort((a,b) => (timestamp(b.date) || 0) - (timestamp(a.date) || 0));

    $('orderHistoryRecords').replaceChildren(...records.map(record => {
      const row = node('li', 'order-history-record');
      if (record.isAddon) {
        const info = node('div', 'order-history-record-info');
        const action = record.action === 'purchase' ? text.purchased : text.redeemed;
        info.append(
          node('span', 'order-history-record-title', record.title || text.addon),
          node('span', 'order-history-record-meta', text.addon + ' | ' + action)
        );
        row.append(info);
      } else {
        row.append(node('span', '', eventLabel(data.item.code, text)));
      }
      row.append(timeNode(record.date, lang));
      return row;
    }));
  }

  function bindCopyButton(button, code, label, feedback) {
    let timer;
    let request = 0;
    function reset(text) {
      request++;
      if (timer) clearTimeout(timer);
      timer = null;
      button.removeAttribute('data-copied');
      label.textContent = text.copy;
      feedback.textContent = '';
    }
    copyControls.set(button, reset);
    button.addEventListener('click', async () => {
      const controller = detailController;
      if (!controller || !isCurrent(controller) || !code.textContent) return;
      const text = words[language(document.documentElement.lang)];
      reset(text);
      fitActivationCode();
      const currentRequest = request;
      const isLatest = () => isCurrent(controller) && currentRequest === request;
      try {
        await navigator.clipboard.writeText(code.textContent);
        if (!isLatest()) return;
        label.textContent = text.copied;
        button.setAttribute('data-copied', 'true');
        fitActivationCode();
        timer = setTimeout(() => {
          reset(text);
          fitActivationCode();
        }, 2400);
      } catch {
        if (!isLatest()) return;
        const range = document.createRange();
        range.selectNodeContents(code);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        feedback.textContent = text.copyFailed;
      }
    });
  }

  function resetCopy(text) {
    const primary = $('orderHistoryCopy');
    for (const [button, reset] of copyControls) {
      reset(text);
      if (button !== primary) copyControls.delete(button);
    }
  }
  async function loadDetail(lang) {
    clearManagementTimer();
    detailController?.abort();
    const controller = new AbortController();
    detailController = controller;
    const text = words[lang];
    const status = $('orderHistoryStatus');
    const retry = $('orderHistoryRetry');
    const panel = $('orderHistoryDetail');
    panel.hidden = true;
    retry.hidden = true;
    status.hidden = false;
    status.textContent = text.loading;
    resetCopy(text);
    const code = selectedCode();
    if (!code) {
      status.textContent = text.missing;
      return;
    }
    try {
      const response = await fetch('/api/proxy', {
        method:'POST', credentials:'same-origin', cache:'no-store', signal:controller.signal,
        headers:{ 'Content-Type':'application/json' },
        body:JSON.stringify({ type:'get_order_history', code, lang })
      });
      if (!isCurrent(controller)) return;
      if (response.status === 401) {
        const login = new URL('/Access.html', location.origin);
        login.searchParams.set('redirect', location.pathname + location.hash);
        location.replace(login.href);
        return;
      }
      if (response.status === 404) {
        status.textContent = text.missing;
        return;
      }
      const data = await response.json();
      if (!isCurrent(controller)) return;
      if (response.status === 403 || data.isBanned) {
        status.textContent = text.restricted;
        return;
      }
      if (!response.ok || !data.success || !data.item || !Array.isArray(data.history)) throw new Error('History request failed');
      const item = data.item;
      const title = item.title || text.content;
      $('orderHistoryCover').replaceChildren(cover(item, title));
      $('orderHistoryTitle').textContent = title;
      $('orderHistoryKind').textContent = eventLabel(item.code, text);
      setDetailLayout(item.code, text);
      renderAddonKeys(data, text);
      if ($('orderHistoryEvents').hidden) $('orderHistoryRecords').replaceChildren();
      else renderRecords(data, text, lang);
      status.hidden = true;
      panel.hidden = false;
      fitActivationCode();
      // The transaction history is usable while the download entitlements load.
      void loadManagement(code, lang, controller);
      scrollToManagement();
    } catch {
      if (!isCurrent(controller)) return;
      status.textContent = text.error;
      retry.hidden = false;
    }
  }
  function syncRoute() {
    closing = false;
    const dialog = $('orderHistoryDialog');
    if (!dialog) return;
    if (suspendedPurchase) {
      if (location.pathname + location.hash === suspendedPurchase.route) return;
      suspendedPurchase = null;
    }
    if (!isHistoryRoute()) {
      clearManagementTimer();
      detailController?.abort();
      detailController = null;
      resetCopy(words[language(document.documentElement.lang)]);
      if (dialog.open) dialog.close();
      return;
    }
    const lang = language(document.documentElement.lang);
    const text = words[lang];
    translate(dialog, text);
    $('orderHistoryHeading').textContent = location.hash === '#download' ? text.downloadDetail : text.detail;
    $('orderHistoryClose').setAttribute('aria-label', text.close);
    $('orderHistoryClose').title = text.close;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    void loadDetail(lang);
  }
  function closeHistory() {
    if (closing) return;
    closing = true;
    if (history.state?.orderHistoryPopup) {
      history.back();
    } else {
      // Directly opened or bookmarked detail URLs return to the account history.
      history.replaceState({}, '', '/index.html#account');
      syncRoute();
    }
  }
  function initDetail() {
    const dialog = $('orderHistoryDialog');
    if (!dialog) return;
    $('orderHistoryClose').addEventListener('click', closeHistory);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      closeHistory();
    });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) closeHistory();
    });
    $('orderHistoryRetry').addEventListener('click', () => loadDetail(language(document.documentElement.lang)));
    $('orderHistoryManagementRetry').addEventListener('click', () => {
      if (detailController && selectedCode()) loadManagement(selectedCode(), language(document.documentElement.lang), detailController);
    });
    bindCopyButton($('orderHistoryCopy'), $('orderHistoryCode'), $('orderHistoryCopyLabel'), $('orderHistoryCopyStatus'));
    const code = $('orderHistoryCode');
    if (typeof window.ResizeObserver === 'function') {
      const widths = new WeakMap();
      const observer = new window.ResizeObserver(entries => {
        let changed = false;
        for (const { target } of entries) {
          if (target.clientWidth !== widths.get(target)) {
            widths.set(target, target.clientWidth);
            changed = true;
          }
        }
        if (changed) fitActivationCode();
      });
      observer.observe(code);
      observer.observe($('orderHistoryKind'));
      observer.observe($('orderHistoryAddonKeyList'));
    }
    window.addEventListener('resize', fitActivationCode);
    document.fonts?.addEventListener?.('loadingdone', fitActivationCode);
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('pageshow', event => { if (event.persisted) syncRoute(); });
    syncRoute();
  }
  window.KiryuOrderHistory = {
    renderList,
    openDownload: code => openHistory(code, {
      download:true, accountView:document.body.classList.contains('account-page-active')
    }),
    isHistoryRoute,
    loadingText: lang => words[language(lang)].loading
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initDetail, { once:true });
  else initDetail();
})();
