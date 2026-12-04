/* Page-only layout and motion. Shared main.js and account-page.js remain untouched. */
(() => {
  "use strict";
  if (!document.documentElement.matches(".upgrade8-page")) return;
  window.closeUpgrade8SupportModal = (button) => {
    const modal = button?.closest?.(".upgrade8-support-modal");
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = modal.dataset.previousBodyOverflow || "";
    if (["support", "error", "support-link", "suuport-link"].includes(location.hash.slice(1))) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  };
  const ready = () => {
    document.querySelector(".upgrade8-support-tab")?.removeAttribute("hidden");
    const header = document.querySelector(".rgl-header");
    const actions = document.getElementById("brandHeaderActions");
    if (header && actions) header.appendChild(actions);

    const language = document.getElementById("langTrigger");
    const languageMenu = document.getElementById("langMenu");
    if (header && language && languageMenu && !language.closest(".sidebar-preferences")) {
      const control = document.createElement("div");
      control.className = "upgrade8-language";
      control.append(language, languageMenu);
      header.appendChild(control);
    }

    const grid = document.getElementById("mobileStoreGrid");
    if (grid) {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = new WeakSet();
    const reveal = (card) => {
      if (seen.has(card)) return;
      seen.add(card);
      if (reduceMotion || !("IntersectionObserver" in window)) {
        card.classList.add("is-upgrade-visible");
        return;
      }
      observer.observe(card);
    };
    const observer = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-upgrade-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }) : null;

    const scan = (node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.matches(".mobile-store-card")) reveal(node);
      node.querySelectorAll?.(".mobile-store-card").forEach(reveal);
    };
    grid.querySelectorAll(".mobile-store-card").forEach(reveal);
    const mutations = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach(scan));
    });
    mutations.observe(grid, { childList: true, subtree: true });

    grid.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const card = event.target.closest(".mobile-store-card");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--px", ((event.clientX - rect.left) / rect.width * 100) + "%");
      card.style.setProperty("--py", ((event.clientY - rect.top) / rect.height * 100) + "%");
    });
    grid.addEventListener("pointerleave", () => {
      grid.querySelectorAll(".mobile-store-card").forEach((card) => {
        card.style.removeProperty("--px");
        card.style.removeProperty("--py");
      });
    });
    }

    const sectionText = {
      ja: { supportClose:"ストアへ戻る", portalLabel:"ヘルプセンター", supportTitle:"サポート", supportDesc:"エラーコードの検索やサポートリンクをご利用いただけます。", supportNav:"サポート", errorNav:"エラー検索", linksNav:"サポートリンク", errorCardTitle:"エラーコードを検索", errorCardDesc:"エラーコードの内容と対処方法を確認します。", linksCardTitle:"サポートリンク", linksCardDesc:"登録済みの連絡先とサポート窓口を表示します。", errorTitle:"エラーコード検索", errorDesc:"表示されたエラーコードを入力してください。", errorInputLabel:"エラーコード", errorPlaceholder:"例: 3001", searchButton:"検索", resultLabel:"検索結果", linksTitle:"サポートリンク", linksDesc:"登録済みのサポート窓口です。", loading:"読み込み中…", noLinks:"現在利用できるサポートリンクはありません。", loadError:"サポートリンクを読み込めませんでした。", enterCode:"エラーコードを入力してください。", searching:"検索中…", noError:"該当するエラーコードが見つかりません。", networkError:"通信に失敗しました。", open:"開く", instagramPrompt:"Instagramのユーザー名を入力してください。", instagramDenied:"このアカウントからのアクセスは制限されています。" },
      en: { supportClose:"Back to store", portalLabel:"HELP CENTER", supportTitle:"Support", supportDesc:"Search error codes or open a support channel.", supportNav:"Support", errorNav:"Error lookup", linksNav:"Support links", errorCardTitle:"Search an error code", errorCardDesc:"Find details and suggested steps for an error.", linksCardTitle:"Support links", linksCardDesc:"Browse available contact and support channels.", errorTitle:"Error code lookup", errorDesc:"Enter the error code shown in the app.", errorInputLabel:"Error code", errorPlaceholder:"Example: 3001", searchButton:"Search", resultLabel:"Search result", linksTitle:"Support links", linksDesc:"Available support channels.", loading:"Loading…", noLinks:"No support links are available.", loadError:"Could not load support links.", enterCode:"Enter an error code.", searching:"Searching…", noError:"No matching error code was found.", networkError:"The request failed.", open:"Open", instagramPrompt:"Enter your Instagram username.", instagramDenied:"Access from this account is restricted." },
      zh: { supportClose:"返回商店", portalLabel:"支援中心", portalLabel:"帮助中心", supportTitle:"支持", supportDesc:"查询错误代码或打开支持渠道。", supportNav:"支持", errorNav:"错误查询", linksNav:"支持链接", errorCardTitle:"查询错误代码", errorCardDesc:"查看错误说明和建议的处理方法。", linksCardTitle:"支持链接", linksCardDesc:"查看可用的联系方式和支持渠道。", errorTitle:"错误代码查询", errorDesc:"请输入应用中显示的错误代码。", errorInputLabel:"错误代码", errorPlaceholder:"例如：3001", searchButton:"查询", resultLabel:"查询结果", linksTitle:"支持链接", linksDesc:"可用的支持渠道。", loading:"正在加载…", noLinks:"目前没有可用的支持链接。", loadError:"无法加载支持链接。", enterCode:"请输入错误代码。", searching:"正在查询…", noError:"未找到对应的错误代码。", networkError:"请求失败。", open:"打开", instagramPrompt:"请输入 Instagram 用户名。", instagramDenied:"此账号的访问受到限制。" },
      "zh-TW": { supportClose:"返回商店", supportTitle:"支援", supportDesc:"查詢錯誤代碼或開啟支援管道。", supportNav:"支援", errorNav:"錯誤查詢", linksNav:"支援連結", errorCardTitle:"查詢錯誤代碼", errorCardDesc:"查看錯誤說明與建議處理方式。", linksCardTitle:"支援連結", linksCardDesc:"查看可用的聯絡方式與支援管道。", errorTitle:"錯誤代碼查詢", errorDesc:"請輸入應用程式顯示的錯誤代碼。", errorInputLabel:"錯誤代碼", errorPlaceholder:"例如：3001", searchButton:"查詢", resultLabel:"查詢結果", linksTitle:"支援連結", linksDesc:"可用的支援管道。", loading:"載入中…", noLinks:"目前沒有可用的支援連結。", loadError:"無法載入支援連結。", enterCode:"請輸入錯誤代碼。", searching:"查詢中…", noError:"找不到相符的錯誤代碼。", networkError:"請求失敗。", open:"開啟", instagramPrompt:"請輸入 Instagram 使用者名稱。", instagramDenied:"此帳號的存取受到限制。" },
      ko: { supportClose:"스토어로 돌아가기", portalLabel:"도움말 센터", supportTitle:"지원", supportDesc:"오류 코드를 검색하거나 지원 채널을 확인하세요.", supportNav:"지원", errorNav:"오류 검색", linksNav:"지원 링크", errorCardTitle:"오류 코드 검색", errorCardDesc:"오류 설명과 해결 방법을 확인합니다.", linksCardTitle:"지원 링크", linksCardDesc:"이용 가능한 연락처와 지원 채널을 확인합니다.", errorTitle:"오류 코드 검색", errorDesc:"앱에 표시된 오류 코드를 입력하세요.", errorInputLabel:"오류 코드", errorPlaceholder:"예: 3001", searchButton:"검색", resultLabel:"검색 결과", linksTitle:"지원 링크", linksDesc:"이용 가능한 지원 채널입니다.", loading:"불러오는 중…", noLinks:"현재 이용 가능한 지원 링크가 없습니다.", loadError:"지원 링크를 불러오지 못했습니다.", enterCode:"오류 코드를 입력하세요.", searching:"검색 중…", noError:"일치하는 오류 코드를 찾을 수 없습니다.", networkError:"요청에 실패했습니다.", open:"열기", instagramPrompt:"Instagram 사용자 이름을 입력하세요.", instagramDenied:"이 계정의 접근이 제한되었습니다." },
      ru: { supportClose:"Вернуться в магазин", portalLabel:"Центр поддержки", supportTitle:"Поддержка", supportDesc:"Ищите коды ошибок и открывайте каналы поддержки.", supportNav:"Поддержка", errorNav:"Поиск ошибки", linksNav:"Ссылки поддержки", errorCardTitle:"Поиск кода ошибки", errorCardDesc:"Описание ошибки и рекомендуемые действия.", linksCardTitle:"Ссылки поддержки", linksCardDesc:"Доступные контакты и каналы поддержки.", errorTitle:"Поиск кода ошибки", errorDesc:"Введите код ошибки, показанный в приложении.", errorInputLabel:"Код ошибки", errorPlaceholder:"Например: 3001", searchButton:"Найти", resultLabel:"Результат поиска", linksTitle:"Ссылки поддержки", linksDesc:"Доступные каналы поддержки.", loading:"Загрузка…", noLinks:"Нет доступных ссылок поддержки.", loadError:"Не удалось загрузить ссылки поддержки.", enterCode:"Введите код ошибки.", searching:"Поиск…", noError:"Код ошибки не найден.", networkError:"Не удалось выполнить запрос.", open:"Открыть", instagramPrompt:"Введите имя пользователя Instagram.", instagramDenied:"Доступ для этой учетной записи ограничен." }
    };
    const getSectionLang = () => localStorage.getItem("user_lang") || document.documentElement.lang || "ja";
    const getSectionCopy = () => sectionText[getSectionLang()] || sectionText.ja;
    const applySectionCopy = () => {
      const copy = getSectionCopy();
      document.querySelectorAll("[data-up-i18n]").forEach((node) => {
        const value = copy[node.dataset.upI18n];
        if (value) node.textContent = value;
      });
      document.querySelectorAll("[data-up-i18n-placeholder]").forEach((node) => {
        const value = copy[node.dataset.upI18nPlaceholder];
        if (value) node.placeholder = value;
      });
    };
    applySectionCopy();

    const supportModalEntries = {
      support: document.getElementById("upgrade8SupportModal"),
      error: document.getElementById("upgrade8ErrorModal"),
      "support-link": document.getElementById("upgrade8LinksModal")
    };
    let activeSupportModal = null;
    let previousBodyOverflow = "";
    const hideSupportModal = (modal) => {
      if (!modal) return;
      modal.classList.remove("is-open");
      modal.hidden = true;
      modal.setAttribute("aria-hidden", "true");
    };
    const openSupportModal = (name = "support", code = "") => {
      const modal = supportModalEntries[name];
      if (!modal) return;
      if (!activeSupportModal) previousBodyOverflow = document.body.style.overflow;
      if (activeSupportModal && activeSupportModal !== modal) hideSupportModal(activeSupportModal);
      activeSupportModal = modal;
      modal.hidden = false;
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      modal.dataset.previousBodyOverflow = previousBodyOverflow;
      document.body.style.overflow = "hidden";
      document.getElementById("mobileNav")?.classList.remove("active");
      if (code && name === "error") {
        const input = document.getElementById("upgrade8ErrorInput");
        if (input) input.value = code;
      }
      requestAnimationFrame(() => modal.querySelector("[data-support-close]")?.focus({ preventScroll: true }));
      if (name === "error" && code) {
        window.setTimeout(() => document.getElementById("upgrade8ErrorForm")?.requestSubmit(), 150);
      }
    };
    const closeSupportModal = () => {
      if (!activeSupportModal) return;
      hideSupportModal(activeSupportModal);
      activeSupportModal = null;
      document.body.style.overflow = previousBodyOverflow;
      if (["support", "error", "support-link", "suuport-link"].includes(location.hash.slice(1))) {
        history.replaceState(null, "", location.pathname + location.search);
      }
    };
    window.closeUpgrade8SupportModal = () => closeSupportModal();
    Object.values(supportModalEntries).forEach(modal => modal?.addEventListener("click", event => {
      if (event.target === modal) closeSupportModal();
    }));
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && activeSupportModal) closeSupportModal();
    });
    const goToSection = (name, code = "") => {
      const normalized = name === "suuport-link" ? "support-link" : name;
      if (!supportModalEntries[normalized]) return;
      if (location.hash !== "#" + normalized) location.hash = normalized;
      openSupportModal(normalized, code);
      document.getElementById("mobileNav")?.classList.remove("active");
    };
    document.addEventListener("click", event => {
      const link = event.target.closest?.("a[href]");
      if (!link) return;
      let url;
      try { url = new URL(link.href, window.location.href); } catch { return; }
      const page = url.pathname.split("/").pop().toLowerCase();
      const sectionByPage = { "support.html":"support", "error.html":"error", "support-link.html":"support-link" };
      const section = sectionByPage[page] || (url.origin === location.origin ? url.hash.slice(1) : "");
      if (!["support", "error", "support-link", "suuport-link"].includes(section)) return;
      event.preventDefault();
      const normalized = section === "suuport-link" ? "support-link" : section;
      const code = normalized === "error" ? (url.searchParams.get("code") || "") : "";
      goToSection(normalized, code);
    }, true);

    const errorForm = document.getElementById("upgrade8ErrorForm");
    const errorInput = document.getElementById("upgrade8ErrorInput");
    const errorStatus = document.getElementById("upgrade8ErrorStatus");
    const errorResult = document.getElementById("upgrade8ErrorResult");
    errorForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const copy = getSectionCopy();
      const code = errorInput.value.trim().slice(0, 32);
      errorResult.hidden = true;
      if (!code) { errorStatus.textContent = copy.enterCode; return; }
      errorStatus.textContent = copy.searching;
      try {
        const query = new URLSearchParams({ type:"error_search", code, lang:getSectionLang() });
        const response = await fetch("/api/proxy?" + query.toString(), { credentials:"same-origin", headers:{ "Accept":"application/json" } });
        const data = await response.json();
        if (!response.ok || !data.success) {
          errorStatus.textContent = data.message === "Error code not found" ? copy.noError : copy.networkError;
          return;
        }
        document.getElementById("upgrade8ErrorResultCode").textContent = "Error: " + data.code;
        document.getElementById("upgrade8ErrorResultMessage").textContent = data.errorMessage || "";
        errorStatus.textContent = "";
        errorResult.hidden = false;
      } catch {
        errorStatus.textContent = copy.networkError;
      }
    });

    const supportLinks = document.getElementById("upgrade8SupportLinks");
    const linksStatus = document.getElementById("upgrade8LinksStatus");
    let linksRequest = 0;
    let renderedLinksLanguage;

    async function fetchSupportLinks(language, signal) {
      const response = await fetch("/api/proxy", {
        method:"POST", credentials:"same-origin",
        headers:{ "Content-Type":"application/json", "Accept":"application/json" },
        body:JSON.stringify({ type:"get_support_links", lang:language }),
        signal
      });
      const data = await response.json();
      if (!response.ok || !data.success || !Array.isArray(data.links)) throw new Error("links");
      return data.links;
    }

    function renderSupportLinks(links, language) {
      const copy = sectionText[language] || sectionText.ja;
      renderedLinksLanguage = language;
      supportLinks.replaceChildren();
      linksStatus.textContent = links.length ? "" : copy.noLinks;
      links.forEach((item) => {
        const card = document.createElement("article");
        card.className = "upgrade8-link-card";
        const media = document.createElement("div");
        media.className = "upgrade8-link-media";
        if (item.image_url) {
          const image = document.createElement("img");
          image.src = item.image_url;
          image.alt = "";
          image.loading = "lazy";
          media.appendChild(image);
        } else {
          media.textContent = "↗";
        }
        const details = document.createElement("div");
        details.className = "upgrade8-link-details";
        const title = document.createElement("h3");
        title.textContent = item["title_" + language] || item.title || "";
        const subtitle = document.createElement("p");
        subtitle.textContent = item["subtitle_" + language] || item.subtitle || "";
        const action = document.createElement("button");
        action.type = "button";
        action.className = "upgrade8-link-action";
        action.textContent = copy.open;
        action.addEventListener("click", async () => {
          if (item.action_type === "instagram") {
            const username = window.prompt(copy.instagramPrompt);
            if (!username) return;
            action.disabled = true;
            try {
              const authResponse = await fetch("/api/proxy", {
                method:"POST", credentials:"same-origin",
                headers:{ "Content-Type":"application/json", "Accept":"application/json" },
                body:JSON.stringify({ type:"auth_instagram", username, targetUrl:item.url })
              });
              const result = await authResponse.json();
              if (result.success && result.redirectUrl) location.assign(result.redirectUrl);
              else linksStatus.textContent = copy.instagramDenied;
            } catch {
              linksStatus.textContent = copy.networkError;
            } finally { action.disabled = false; }
            return;
          }
          try {
            const destination = new URL(item.url);
            if (destination.protocol !== "https:" && destination.protocol !== "mailto:") return;
            window.open(destination.toString(), "_blank", "noopener,noreferrer");
          } catch {}
        });
        details.append(title, subtitle, action);
        card.append(media, details);
        supportLinks.appendChild(card);
      });
    }

    async function loadSupportLinks() {
      if (!supportLinks) return;
      const language = getSectionLang();
      if (renderedLinksLanguage === language) return;
      const request = ++linksRequest;
      const copy = getSectionCopy();
      supportLinks.replaceChildren();
      linksStatus.textContent = copy.loading;
      try {
        const links = await fetchSupportLinks(language);
        if (request === linksRequest && getSectionLang() === language) renderSupportLinks(links, language);
      } catch {
        if (request === linksRequest && getSectionLang() === language) linksStatus.textContent = copy.loadError;
      }
    }

    window.prepareHomeSupportLanguage = (language, signal) => {
      if (!supportLinks || !activeSupportModal || !["#support-link", "#suuport-link"].includes(location.hash)) return;
      return fetchSupportLinks(language, signal).then(links => () => {
        linksRequest++;
        renderSupportLinks(links, language);
      });
    };
    loadSupportLinks();

    const hashRoute = () => {
      const route = location.hash.slice(1);
      if (route === "suuport-link") {
        history.replaceState(null, "", location.pathname + location.search + "#support-link");
        openSupportModal("support-link");
      } else if (["support", "error", "support-link"].includes(route)) {
        openSupportModal(route);
      } else if (route === "store") {
        document.getElementById("mobileStoreView")?.scrollIntoView({ behavior:"smooth", block:"start" });
      } else if (activeSupportModal) {
        closeSupportModal();
      }
    };
    window.addEventListener("hashchange", hashRoute);
    if (location.hash) window.setTimeout(hashRoute, 100);
    new MutationObserver(() => {
      applySectionCopy();
      loadSupportLinks();
    }).observe(document.documentElement, { attributes:true, attributeFilter:["lang"] });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready, { once: true });
  else ready();
})();

