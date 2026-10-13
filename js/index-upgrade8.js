/* Page-only layout and motion. Shared main.js and account-page.js remain untouched. */
(() => {
  "use strict";
  const ready = () => {
    const header = document.querySelector(".rgl-header");
    const actions = document.getElementById("brandHeaderActions");
    if (header && actions) header.appendChild(actions);

    const language = document.getElementById("langTrigger");
    const languageMenu = document.getElementById("langMenu");
    if (header && language && languageMenu) {
      const control = document.createElement("div");
      control.className = "upgrade8-language";
      control.append(language, languageMenu);
      header.appendChild(control);
    }

    const grid = document.getElementById("mobileStoreGrid");
    if (!grid) return;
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
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-upgrade-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });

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
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready, { once: true });
  else ready();
})();
