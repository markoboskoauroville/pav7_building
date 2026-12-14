// An eye button on every password box: shows or hides what was typed. One file, every page that has a password.
for (const inp of document.querySelectorAll('input[type="password"]')) {
  const wrap = document.createElement("span"); wrap.className = "pwwrap";
  inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
  const b = document.createElement("button"); b.type = "button"; b.className = "eye"; b.setAttribute("aria-label", "Show password");
  const open = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const shut = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  b.innerHTML = open;
  b.onclick = () => { const show = inp.type === "password"; inp.type = show ? "text" : "password"; b.innerHTML = show ? shut : open; b.setAttribute("aria-label", show ? "Hide password" : "Show password"); inp.focus(); };
  wrap.appendChild(b);
}
