(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const words = {
    ja: { search:'コンテンツ名', from:'開始日', to:'終了日', sort:'並び順', latest:'新しい順', oldest:'古い順', empty:'利用履歴はありません。', noMatch:'条件に一致する履歴がありません。', content:'コンテンツ', date:'利用日時', detail:'利用履歴の詳細', back:'利用履歴へ戻る', code:'アクティベーションコード', copy:'コピー', copied:'コピーしました', copyFailed:'コードを選択してコピーしてください。', records:'引き換え履歴', redeemed:'コード引き換え', purchased:'ポイント購入', loading:'利用履歴を読み込んでいます…', missing:'利用履歴が見つかりません。', error:'利用履歴を読み込めませんでした。', restricted:'現在このアカウントは利用できません。', retry:'再読み込み' },
    en: { search:'Content name', from:'From', to:'To', sort:'Sort by', latest:'Newest first', oldest:'Oldest first', empty:'No activity yet.', noMatch:'No matching history.', content:'Content', date:'Date used', detail:'Order history', back:'Back to history', code:'Activation code', copy:'Copy', copied:'Copied', copyFailed:'Select the code and copy it.', records:'Redemption history', redeemed:'Code redeemed', purchased:'Points purchase', loading:'Loading history…', missing:'History could not be found.', error:'Unable to load history.', restricted:'This account is currently unavailable.', retry:'Try again' },
    zh: { search:'内容名称', from:'开始日期', to:'结束日期', sort:'排序', latest:'最新优先', oldest:'最早优先', empty:'暂无使用记录。', noMatch:'没有符合条件的记录。', content:'内容', date:'使用时间', detail:'使用记录详情', back:'返回使用记录', code:'激活码', copy:'复制', copied:'已复制', copyFailed:'请选择并复制激活码。', records:'兑换记录', redeemed:'兑换激活码', purchased:'积分购买', loading:'正在加载使用记录…', missing:'未找到使用记录。', error:'无法加载使用记录。', restricted:'当前账户无法使用。', retry:'重试' },
    'zh-TW': { search:'內容名稱', from:'開始日期', to:'結束日期', sort:'排序', latest:'最新優先', oldest:'最早優先', empty:'尚無使用記錄。', noMatch:'沒有符合條件的記錄。', content:'內容', date:'使用時間', detail:'使用記錄詳情', back:'返回使用記錄', code:'啟用碼', copy:'複製', copied:'已複製', copyFailed:'請選取並複製啟用碼。', records:'兌換記錄', redeemed:'兌換啟用碼', purchased:'積分購買', loading:'正在載入使用記錄…', missing:'找不到使用記錄。', error:'無法載入使用記錄。', restricted:'目前帳戶無法使用。', retry:'重試' },
    ko: { search:'콘텐츠 이름', from:'시작일', to:'종료일', sort:'정렬', latest:'최신순', oldest:'오래된순', empty:'이용 내역이 없습니다.', noMatch:'일치하는 내역이 없습니다.', content:'콘텐츠', date:'이용 일시', detail:'이용 내역 상세', back:'이용 내역으로 돌아가기', code:'활성화 코드', copy:'복사', copied:'복사되었습니다', copyFailed:'코드를 선택하여 복사하세요.', records:'교환 내역', redeemed:'코드 교환', purchased:'포인트 구매', loading:'이용 내역을 불러오는 중…', missing:'이용 내역을 찾을 수 없습니다.', error:'이용 내역을 불러올 수 없습니다.', restricted:'현재 계정을 사용할 수 없습니다.', retry:'다시 시도' },
    ru: { search:'Название контента', from:'От', to:'До', sort:'Сортировка', latest:'Сначала новые', oldest:'Сначала старые', empty:'История отсутствует.', noMatch:'Подходящих записей нет.', content:'Контент', date:'Дата использования', detail:'Детали истории', back:'Назад к истории', code:'Код активации', copy:'Копировать', copied:'Скопировано', copyFailed:'Выделите и скопируйте код.', records:'История активаций', redeemed:'Активация кода', purchased:'Покупка за баллы', loading:'Загрузка истории…', missing:'История не найдена.', error:'Не удалось загрузить историю.', restricted:'Аккаунт временно недоступен.', retry:'Повторить' }
  };
  const language = value => Object.hasOwn(words, value) ? value : 'ja';
  const isCode = value => typeof value === 'string' && /^[A-Za-z0-9-]{1,120}$/.test(value);
  const detailPath = code => '/order/history/' + encodeURIComponent(code);
  const timestamp = value => value ? Date.parse(value) : NaN;
  const dateText = (value, lang) => Number.isFinite(timestamp(value))
    ? new Intl.DateTimeFormat(lang, { year:'numeric', month:'short', day:'numeric', hour:'2-digit', minute:'2-digit', timeZoneName:'shortOffset' }).format(new Date(value))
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
  function eventLabel(code, text) {
    return /^STORE-BUY-/i.test(code || '') ? text.purchased : text.redeemed;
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

  function selectedCode() {
    const match = /^\/order\/history\/([^/]+)\/?$/.exec(location.pathname);
    if (!match) return null;
    try {
      const code = decodeURIComponent(match[1]);
      return isCode(code) ? code : null;
    } catch { return null; }
  }
  async function loadDetail(lang) {
    const text = words[lang];
    const status = $('orderHistoryStatus');
    const retry = $('orderHistoryRetry');
    const panel = $('orderHistoryDetail');
    panel.hidden = true;
    retry.hidden = true;
    status.hidden = false;
    status.textContent = text.loading;
    const code = selectedCode();
    if (!code) {
      status.textContent = text.missing;
      return;
    }
    try {
      const response = await fetch('/api/proxy', {
        method:'POST', credentials:'same-origin', cache:'no-store',
        headers:{ 'Content-Type':'application/json' },
        body:JSON.stringify({ type:'get_order_history', code, lang })
      });
      if (response.status === 401) {
        const login = new URL('/Access.html', location.origin);
        login.searchParams.set('redirect', location.pathname);
        location.replace(login.href);
        return;
      }
      if (response.status === 404) {
        status.textContent = text.missing;
        return;
      }
      const data = await response.json();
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
      $('orderHistoryCode').textContent = item.code;
      $('orderHistoryRecords').replaceChildren(...data.history.map(record => {
        const row = node('li', 'order-history-record');
        row.append(node('span', '', eventLabel(item.code, text)), timeNode(record.date, lang));
        return row;
      }));
      status.hidden = true;
      panel.hidden = false;
    } catch {
      status.textContent = text.error;
      retry.hidden = false;
    }
  }
  function initDetail() {
    if (!$('orderHistoryDetail')) return;
    let savedLang, theme;
    try {
      savedLang = localStorage.getItem('user_lang');
      theme = localStorage.getItem('user_theme');
    } catch { /* Defaults apply if browser storage is unavailable. */ }
    const lang = language(savedLang || document.documentElement.lang);
    const text = words[lang];
    document.documentElement.lang = lang;
    document.documentElement.dataset.theme = ['light','dark'].includes(theme) ? theme : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.title = text.detail + ' | kiryu11 X';
    translate(document, text);
    $('orderHistoryRetry').addEventListener('click', () => loadDetail(lang));
    $('orderHistoryCopy').addEventListener('click', async () => {
      const code = $('orderHistoryCode');
      const feedback = $('orderHistoryCopyStatus');
      try {
        await navigator.clipboard.writeText(code.textContent);
        feedback.textContent = text.copied;
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        feedback.textContent = text.copyFailed;
      }
    });
    // Recheck ownership and session when the browser restores a cached detail page.
    window.addEventListener('pageshow', event => { if (event.persisted) loadDetail(lang); });
    loadDetail(lang);
  }
  window.KiryuOrderHistory = { renderList };
  initDetail();
})();
