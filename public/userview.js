"use strict";
// USER VIEW / ADMIN VIEW (kit user-view), the button. One script tag on every page behind the login. Only an admin gets a
// button: /api/view answers 403 to everyone else and nothing is made. Orange = user view is on, gray = off.
(async () => {
  const r = await fetch("/api/view", { credentials: "same-origin" }).catch(() => null);
  const d = r && await r.json().catch(() => null);   // read also the 403: an unread answer keeps the request open
  if (!d || r.status !== 200) return;
  const user = d.view === "user";
  const b = document.createElement("button");
  b.id = "userview"; b.type = "button"; b.textContent = user ? "Admin view" : "User view";
  b.setAttribute("aria-pressed", String(user));
  b.title = user ? "Back to your own view" : "See the site as a user sees it";
  const bar = document.querySelector("header");
  const c = user ? "#e9853b" : "#9a928a";
  b.style.cssText = `font:600 12px/1 system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:${c};background:#171411;border:1px solid ${c};border-radius:999px;padding:8px 14px;cursor:pointer;white-space:nowrap;`
    + (bar ? "margin-left:14px;" : "position:fixed;top:12px;left:12px;z-index:60;");
  b.addEventListener("click", async () => {
    b.disabled = true;
    const s = await fetch("/api/view", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ view: user ? "admin" : "user" }) }).catch(() => null);
    if (!s || !s.ok) { b.disabled = false; return; }
    if (!user && /^\/admin(\/|$)/.test(location.pathname)) location.href = "/"; else location.reload();   // /admin is not a user's page
  });
  (bar || document.body).append(b);
  if (!bar) return;
  // a narrow header (phone) may push the button off the screen: let the header wrap, and if that is not enough float it just under
  const off = () => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > document.documentElement.clientWidth || !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); };
  const own = b.style.cssText, wrap = bar.style.flexWrap;
  const place = () => {
    if (b.parentNode !== bar) bar.append(b);
    b.style.cssText = own; bar.style.flexWrap = wrap;
    if (scrollY > 0 || !off()) return;
    bar.style.flexWrap = "wrap";
    if (!off()) return;
    bar.style.flexWrap = wrap;
    // still cut off or covered: out of the header, on top of everything, near the top
    document.body.append(b);
    b.style.cssText = own + `position:fixed;top:${Math.min(Math.max(bar.getBoundingClientRect().bottom, 0), 120) + 8}px;right:12px;margin:0;z-index:2147483000;`;
  };
  place(); addEventListener("resize", place); addEventListener("load", place);
  for (const ms of [400, 1500, 4000]) setTimeout(place, ms);   // a page may hide its header after it has loaded
  // a page that draws its header by script wipes the button: put it back
  new MutationObserver(() => { if (!b.isConnected) { bar.append(b); place(); } }).observe(bar, { childList: true });
})();
