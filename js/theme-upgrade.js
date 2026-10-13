/* Adds the reversible UI switch in the existing account security panel. */
(() => {
  "use strict";
  const labels = {
    ja: { upgrade: "テーマ更新(ベータ)", classic: "クラシックに戻す" },
    en: { upgrade: "Upgrade theme(Beta)", classic: "Switch to classic" },
    zh: { upgrade: "升级主题(Beta)", classic: "返回旧版界面" },
    "zh-TW": { upgrade: "升級主題(Beta)", classic: "返回舊版介面" },
    ko: { upgrade: "테마 업그레이드(Beta)", classic: "기존 UI로 돌아가기" },
    ru: { upgrade: "Обновить тему(Beta)", classic: "Вернуться к старому интерфейсу" }
  };
  function install() {
    const actions = document.querySelector(".account-page-view [data-ai='security']")?.closest(".account-card")?.querySelector(".account-actions");
    if (!actions || document.getElementById("themeUiSwitch")) return;
    const isUpgrade = document.documentElement.classList.contains("upgrade8-page");
    const button = document.createElement("button");
    button.type = "button";
    button.id = "themeUiSwitch";
    button.className = "account-btn primary theme-ui-switch";
    button.setAttribute("aria-label", "");
    button.innerHTML = '<i data-lucide="' + (isUpgrade ? "rotate-ccw" : "sparkles") + '"></i><span></span>';
    const label = button.querySelector("span");
    const updateLabel = () => {
      const language = document.documentElement.lang || "ja";
      const translated = labels[language] || labels.en;
      label.textContent = isUpgrade ? translated.classic : translated.upgrade;
      button.setAttribute("aria-label", label.textContent);
    };
    updateLabel();
    button.addEventListener("click", () => {
      window.location.assign(isUpgrade ? "index.html#account" : "index-upgrade.html#account");
    });
    actions.appendChild(button);
    if (window.lucide?.createIcons) window.lucide.createIcons();
    new MutationObserver(updateLabel).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install, { once: true });
  else install();
})();
