// An X in the top right corner of every inner page (account, admin): one tap back to the main page, no browser Back needed (14.12.2026).
(() => {
  const a = document.createElement("a");
  a.href = "/"; a.className = "closex"; a.setAttribute("aria-label", "Close"); a.title = "Close";
  a.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  document.body.appendChild(a);
})();
