// The house page: meters as drums, the bill of each period from the HEP formula (hep.js), the split, the log, new readings with photo reading.
import { billFor } from "/hep.js";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const eur = (v) => (v === null || v === undefined || !isFinite(v) ? "–" : v.toLocaleString("hr-HR", { style: "currency", currency: "EUR" }));
const kwh = (v, d = 0) => (v === null || v === undefined || !isFinite(v) ? "–" : v.toLocaleString("hr-HR", { maximumFractionDigits: d, minimumFractionDigits: d }) + " kWh");
const fmtDate = (s) => { const [y, m, d] = s.split("-"); return `${+d}.${+m}.${y}`; };
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const api = async (path, opt = {}) => {
  const r = await fetch(path, { credentials: "same-origin", ...opt, headers: { ...(opt.body && !(opt.body instanceof Blob) ? { "content-type": "application/json" } : {}), ...(opt.headers || {}) } });
  if (r.status === 401) { location.href = "/login"; throw new Error("login"); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
};
let R = [], C = {};
// who is looking: the editor (admin) sees everything; a viewer (the landlady) sees the bill read only, in her language.
// The admin can switch to her view with the owner button (kept in sessionStorage) to check what she sees.
const V = { editor: false, hr: false, as: false };
const t = (en, hr) => (V.hr ? hr : en);
const N = { tenant: document.body.dataset.tenant || "Tenant", owner: document.body.dataset.owner || "Owner" };   // the names live in the private page, never here

// ---- the drums: every digit a little wheel, the tenths in red, like the real counters ----
function drums(el, value, intDigits) {   // whole digits only, one per box, the tenths in red; never a half-turned drum
  if (value === null || value === undefined) { el.innerHTML = ""; return; }
  const [i, f = "0"] = value.toFixed(1).split(".");
  el.innerHTML = i.padStart(intDigits, "0").split("").map((d) => `<span class="drum">${d}</span>`).join("")
    + `<span class="drum red">${f}</span><span class="unit">kWh</span>`;
}

// ---- periods: between two readings that both have the meter ----
const usedRoom = (a, b) => (a.room1 == null || b.room1 == null ? null : b.room1 - a.room1 + (a.room2 != null && b.room2 != null ? b.room2 - a.room2 : 0));
const usedHouse = (a, b) => (a.house1 == null || b.house1 == null ? null : { t1: b.house1 - a.house1, t2: a.house2 != null && b.house2 != null ? b.house2 - a.house2 : 0 });
function marginal(k, months) {   // what k more kWh add to a bill: the energy and network prices with their fees and VAT, no fixed parts
  const m = C.model === "bijeli" ? "bijeli" : "plavi";
  return billFor({ kwhT1: k, kwhT2: 0, months, model: m }).total - billFor({ kwhT1: 0, kwhT2: 0, months, model: m }).total;
}
function period(a, b) {
  const d = days(a.date, b.date), months = d / 30.4375, room = usedRoom(a, b), house = usedHouse(a, b);
  const p = { a, b, d, months, room, house: house ? house.t1 + house.t2 : null, vt: house ? house.t1 : null, nt: house ? house.t2 : null };
  if (house && house.t1 + house.t2 > 0) {
    const two = C.model === "bijeli" || ((C.model || "auto") === "auto" && house.t2 > 0);
    p.bill = billFor({ kwhT1: two ? house.t1 : house.t1 + house.t2, kwhT2: two ? house.t2 : 0, months, model: two ? "bijeli" : "plavi" });
    if (room !== null) {
      p.tenant = C.split === "energy" ? marginal(room, months) : p.bill.total * Math.min(1, room / p.house);
      p.owner = p.bill.total - p.tenant;
    }
  } else if (room !== null && room > 0) {
    p.tenant = C.price ? room * C.price : marginal(room, months); p.estimate = true;
  }
  return p;
}
const periods = () => { const out = []; for (let i = 1; i < R.length; i++) {
  // each meter is compared with its own last reading, so a reading with only one meter does not break the other
  const b = R[i]; const a = [...R.slice(0, i)].reverse().find((x) => (b.house1 != null ? x.house1 != null : x.room1 != null) && (b.room1 == null || x.room1 != null)) || R[i - 1];
  out.push(period(a, b)); } return out; };

// ---- render ----
function renderMeters() {
  const last = (f) => [...R].reverse().find((x) => x[f] != null);
  for (const [id, f, n] of [["#m-room", "room", 5], ["#m-house", "house", 5]]) {
    const el = $(id), l = last(f + "1");
    drums($('[data-reg="1"]', el), l ? l[f + "1"] : null, n);
    drums($('[data-reg="2"]', el), l ? l[f + "2"] : null, n);
    const prev = l && [...R].reverse().find((x) => x[f + "1"] != null && x.date < l.date);
    const used = prev ? l[f + "1"] - prev[f + "1"] + (l[f + "2"] != null && prev[f + "2"] != null ? l[f + "2"] - prev[f + "2"] : 0) : null;
    const photo = l && (f === "room" ? l.photoRoom : l.photoHouse);
    $(".facts", el).innerHTML = l ? `<div><dt>${t("Read", "Očitano")}</dt><dd>${fmtDate(l.date)}</dd></div>`
      + (prev ? `<div><dt>${t("Since", "Od")} ${fmtDate(prev.date)}</dt><dd>${kwh(used, 1)} · ${days(prev.date, l.date)} ${t("days", "dana")}</dd></div><div><dt>${t("Per day", "Dnevno")}</dt><dd>${kwh(used / days(prev.date, l.date), 1)}</dd></div>` : `<div><dt>${t("Start", "Početak")}</dt><dd>${t("this is the starting point", "početno stanje")}</dd></div>`)
      + (photo ? `<div><dt>${t("Photo", "Slika")}</dt><dd><a href="#" data-photo="${photo}">${t("see the meter", "pogledaj brojilo")}</a></dd></div>` : "") : `<div><dd>${t("No reading yet.", "Još nema očitanja.")}</dd></div>`;
  }
}
function lines(bill) {
  return `<table class="lines"><tbody>${bill.lines.map((l) => `<tr><td>${l.name}</td><td class="n">${l.qty != null ? (+l.qty).toLocaleString("hr-HR", { maximumFractionDigits: 2 }) + " " + (l.unit || "") : ""}</td><td class="n">${l.price != null ? (+l.price).toLocaleString("hr-HR", { maximumFractionDigits: 6 }) : ""}</td><td class="n">${eur(l.amount)}</td></tr>`).join("")}
    <tr class="sum"><td>${t("Without VAT", "Bez PDV-a")}</td><td></td><td></td><td class="n">${eur(bill.net)}</td></tr><tr class="sum"><td>${t("VAT", "PDV")}</td><td></td><td></td><td class="n">${eur(bill.vat)}</td></tr>
    <tr class="total"><td>${t("Total", "Ukupno")}</td><td></td><td></td><td class="n">${eur(bill.total)}</td></tr></tbody></table>`;
}
function renderBill() {
  const P = periods(), box = $("#bill-now");
  const p = [...P].reverse().find((x) => x.bill) || null;
  const lastRoom = [...P].reverse().find((x) => x.room !== null);
  const today = new Date().toISOString().slice(0, 10), base = [...R].reverse().find((x) => x.house1 != null && x.room1 != null);
  let html = "";
  if (p) {
    const avg = p.bill.total / p.house;
    html += `<div class="split"><div class="card house"><p class="k">${t("Whole house", "Cijela kuća")} · ${fmtDate(p.a.date)} → ${fmtDate(p.b.date)} · ${p.d} ${t("days", "dana")}</p><p class="big">${eur(p.bill.total)}</p>
        <p>${kwh(p.house, 1)}${p.nt > 0 ? ` · VT ${kwh(p.vt, 1)} · NT ${kwh(p.nt, 1)}` : ""}</p><p class="small">${t("average", "prosječno")} ${eur(avg)} ${t("per kWh", "po kWh")}</p></div>
      <div class="card room"><p class="k">${N.tenant}</p><p class="big">${eur(p.tenant)}</p><p>${kwh(p.room, 1)} · ${p.house ? Math.round(100 * p.room / p.house) : 0} % ${t("of the house", "kuće")}</p><p class="small">${t("at the house's average price", "po prosječnoj cijeni kuće")}</p></div>
      <div class="card owner"><p class="k">${N.owner}</p><p class="big">${eur(p.owner)}</p><p>${kwh(p.house - p.room, 1)}</p></div></div>
      <details><summary>${t("The bill line by line (HEP formula)", "Račun stavku po stavku (HEP formula)")}</summary>${lines(p.bill)}</details>`;
  } else if (base) {
    html += `<div class="split"><div class="card house"><p class="k">${t("Starting point", "Početno stanje")} ${fmtDate(base.date)}</p><p class="big">0,00 €</p><p>${t("Whole house", "Cijela kuća")}: VT ${(base.house1 ?? 0).toLocaleString("hr-HR", { minimumFractionDigits: 1 })} · NT ${(base.house2 ?? 0).toLocaleString("hr-HR", { minimumFractionDigits: 1 })}</p><p class="small">${t("The first bill is worked out at the next reading, on the last day of the month.", "Prvi račun se računa kod sljedećeg očitanja, zadnji dan u mjesecu.")}</p></div>`;
    if (lastRoom && lastRoom.estimate) html += `<div class="card room"><p class="k">${N.tenant}, ${fmtDate(lastRoom.a.date)} → ${fmtDate(lastRoom.b.date)}</p><p class="big">${eur(lastRoom.tenant)}</p><p>${kwh(lastRoom.room, 1)} · ${t("estimate at", "procjena po")} ${eur(lastRoom.tenant / lastRoom.room)} ${t("per kWh", "po kWh")}</p></div>`;
    html += `</div>`;
  }
  if (base && base.date < today) {   // a running estimate from the days since the last reading, at the pace of the last period
    const d = days(base.date, today), pace = lastRoom && lastRoom.room !== null ? lastRoom.room / lastRoom.d : null;
    if (pace && d > 0) html += `<p class="note">${t(`Since ${fmtDate(base.date)}: ${d} days. At the last pace (${kwh(pace, 1)} a day) ${N.tenant}'s rooms are at about ${kwh(pace * d)}, about ${eur(marginal(pace * d, d / 30.4375))}.`, `Od ${fmtDate(base.date)}: ${d} dana. Po zadnjoj potrošnji (${kwh(pace, 1)} dnevno) ${N.tenant} je na oko ${kwh(pace * d)}, oko ${eur(marginal(pace * d, d / 30.4375))}.`)}</p>`;
  }
  box.innerHTML = html || `<p class="note">${t("No bill yet.", "Još nema računa.")}</p>`;
}
function renderLog() {
  const P = periods(), byB = new Map(P.map((p) => [p.b.id, p]));
  const f1 = (v) => (v != null ? v.toLocaleString("hr-HR", { minimumFractionDigits: 1 }) : "–");
  $("#log tbody").innerHTML = [...R].reverse().map((e) => { const p = byB.get(e.id) || {};
    return `<tr class="${e.kind === "history" ? "hist" : ""}"><td>${fmtDate(e.date)}${e.note ? `<br><small>${esc(e.note)}</small>` : ""}</td>
      <td class="n">${f1(e.house1)}${e.photoHouse ? ` <a href="#" data-photo="${e.photoHouse}" title="photo">📷</a>` : ""}</td><td class="n">${f1(e.house2)}</td>
      <td class="n">${f1(e.room1)}${e.photoRoom ? ` <a href="#" data-photo="${e.photoRoom}" title="photo">📷</a>` : ""}</td>
      <td class="n">${p.d || ""}</td><td class="n">${p.house != null ? kwh(p.house, 1) + (p.nt > 0 ? `<br><small>VT ${p.vt.toFixed(1)} · NT ${p.nt.toFixed(1)}</small>` : "") : ""}</td>
      <td class="n">${p.room != null ? kwh(p.room, 1) : ""}</td><td class="n">${p.bill ? eur(p.bill.total) : ""}</td>
      <td class="n">${p.tenant != null ? eur(p.tenant) + (p.estimate ? "*" : "") : ""}${e.paid != null ? `<br><small>${t("paid", "plaćeno")} ${eur(e.paid)}</small>` : ""}</td><td class="n">${p.owner != null ? eur(p.owner) : ""}</td>
      <td class="act editor-only"><button class="quiet" data-edit="${e.id}">Edit</button><button class="quiet" data-del="${e.id}">Delete</button></td></tr>`; }).join("")
    || `<tr><td colspan="11" class="note">${t("No readings yet.", "Još nema očitanja.")}</td></tr>`;
  renderChart(P);
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function renderChart(P) {   // kWh a day per period, room and house side by side; a plain SVG
  const pts = P.filter((p) => p.d > 0 && (p.room !== null || p.house !== null));
  if (!pts.length) { $("#chart").innerHTML = ""; return; }
  const W = 860, H = 220, pad = 36, bw = Math.min(46, (W - pad * 2) / pts.length / 2.4);
  const max = Math.max(...pts.map((p) => Math.max((p.room ?? 0) / p.d, (p.house ?? 0) / p.d))) * 1.15 || 1;
  const x = (i) => pad + ((i + 0.5) * (W - pad * 2)) / pts.length, y = (v) => H - pad - (v / max) * (H - pad * 2);
  const ticks = [0, max / 2, max].map((v) => `<g><line x1="${pad}" x2="${W - pad}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${pad - 6}" y="${y(v) + 4}" text-anchor="end">${v.toFixed(0)}</text></g>`).join("");
  const bars = pts.map((p, i) => `${p.room !== null ? `<rect class="b-room" x="${x(i) - bw - 1}" y="${y(p.room / p.d)}" width="${bw}" height="${H - pad - y(p.room / p.d)}" rx="3"><title>Room ${(p.room / p.d).toFixed(1)} kWh/day</title></rect>` : ""}
    ${p.house !== null ? `<rect class="b-house" x="${x(i) + 1}" y="${y(p.house / p.d)}" width="${bw}" height="${H - pad - y(p.house / p.d)}" rx="3"><title>House ${(p.house / p.d).toFixed(1)} kWh/day</title></rect>` : ""}
    <text x="${x(i)}" y="${H - pad + 16}" text-anchor="middle">${fmtDate(p.b.date).replace(/\.\d{4}$/, "")}</text>`).join("");
  $("#chart").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="kWh per day per period">${ticks}${bars}<text x="${pad}" y="14" class="lab">${t("kWh a day", "kWh dnevno")} · <tspan class="t-room">■ ${t("room", "soba")}</tspan> <tspan class="t-house">■ ${t("house", "kuća")}</tspan></text></svg>`;
}
function renderHow() {
  const s = C.split === "energy" ? `${N.tenant} pays only what his own kWh add to the bill (energy, network, fees and VAT per kWh); the fixed monthly parts stay with the house.`
    : `The whole house bill of the period is split by kWh: ${N.tenant}'s share is the room meter's kWh divided by the house meter's kWh, so he pays the house's average price per kWh.`;
  $("#how-text").innerHTML = `<p>Each period runs from one reading to the next (the last day of the month). The whole house meter's kWh go through HEP Elektra's price formula: when its register 2 (NT, cheap) moves, the two-tariff model <b>Bijeli</b> prices VT and NT separately; otherwise the one-tariff <b>Plavi</b>. Energy, network, renewables fee, the monthly fixed parts for the days of the period, VAT 13 %.</p><p>${s}</p>
    <p><b>Why the average price:</b> the room meter counts everything on its register 1; it does not know which kWh fell in the cheap hours. Until it also counts two tariffs, the fair split is the house's own mix of VT and NT.</p><p>Readings from before the house meter was logged (*) are estimates.</p>`;
  $("#cfg [name=model]").value = C.model || "auto"; $("#cfg [name=split]").value = C.split || "proportional";
}
function render() { renderMeters(); renderBill(); renderLog(); renderHow(); }

// ---- photos: made small in the browser, uploaded, read, the person confirms ----
async function shrink(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1800 / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
}
$$('input[type=file]').forEach((inp) => inp.addEventListener("change", async () => {
  const f = inp.files[0], who = inp.dataset.for; if (!f) return;
  const out = $(`.ocr[data-for=${who}]`), pic = $("img", inp.parentElement);
  out.textContent = "Uploading…";
  try {
    const blob = await shrink(f); pic.src = URL.createObjectURL(blob); pic.hidden = false;
    const { id } = await api("/api/photos", { method: "POST", body: blob, headers: { "content-type": "application/octet-stream" } });
    $(`#entry [name=${who === "room" ? "photoRoom" : "photoHouse"}]`).value = id;
    out.textContent = "Reading the numbers…";
    const o = await api("/api/ocr", { method: "POST", body: JSON.stringify({ id }) });
    const target = o.meter === "unknown" ? who : o.meter;
    if (target !== who) out.innerHTML = `This looks like the <b>${o.meter === "room" ? "room" : "house"}</b> meter. Numbers put there.`;
    if (o.t1 != null) $(`#entry [name=${target}1]`).value = o.t1;
    if (o.t2 != null) $(`#entry [name=${target}2]`).value = o.t2;
    if (target === who) out.innerHTML = `Read: <b>${o.t1 ?? "?"}</b> / <b>${o.t2 ?? "?"}</b>${o.confidence < 0.7 ? " · not sure, please check" : ""}. Compare with the photo, correct if needed.`;
    $$(`#entry [name^=${target}]`).forEach((x) => x.classList.add("check"));
  } catch (e) { out.textContent = e.message; }
}));
const form = $("#entry");
form.date.value = new Date().toISOString().slice(0, 10);
form.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const b = Object.fromEntries(new FormData(form)); for (const k of ["room1", "room2", "house1", "house2", "paid"]) b[k] = (b[k] || "").replace(",", ".");
  const id = b.id; if (!id) delete b.id;
  try {
    const last = (f) => [...R].reverse().find((x) => x[f] != null && x.id !== id && x.date <= b.date);
    for (const f of ["room1", "house1"]) { const l = last(f); if (b[f] && l && Number(b[f]) < l[f] && !confirm(`${f}: ${b[f]} is lower than ${l[f]} on ${fmtDate(l.date)}. Save anyway?`)) return; }
    await api("/api/readings", { method: id ? "PUT" : "POST", body: JSON.stringify(b) });
    $("#msg").textContent = "Saved ✓"; resetForm(); await load();
  } catch (e) { $("#msg").textContent = e.message; }
});
function resetForm() { form.reset(); form.id.value = ""; form.date.value = new Date().toISOString().slice(0, 10); $$("#entry .drop img").forEach((i) => (i.hidden = true)); $$(".ocr").forEach((o) => (o.textContent = "")); $("#cancel").hidden = true; $("#form-title").firstChild.textContent = "New reading "; }
$("#cancel").onclick = resetForm;
document.addEventListener("click", async (ev) => {
  const t = ev.target.closest("[data-photo],[data-edit],[data-del]"); if (!t) return;
  if (t.dataset.photo) { ev.preventDefault(); const d = $("#photo"); $("img", d).src = "/api/photos/" + t.dataset.photo; d.showModal(); }
  if (t.dataset.edit) { const e = R.find((x) => x.id === t.dataset.edit);
    for (const k of ["id", "date", "room1", "room2", "house1", "house2", "paid", "note", "photoRoom", "photoHouse"]) form[k].value = e[k] ?? "";
    $("#cancel").hidden = false; $("#form-title").firstChild.textContent = "Change the reading of " + fmtDate(e.date) + " "; location.hash = "#add"; }
  if (t.dataset.del) { const e = R.find((x) => x.id === t.dataset.del);
    if (confirm(`Delete the reading of ${fmtDate(e.date)}?`)) { await api("/api/readings?id=" + e.id, { method: "DELETE" }); await load(); } }
});
$("#cfg").addEventListener("submit", async (ev) => { ev.preventDefault(); C = await api("/api/config", { method: "PUT", body: JSON.stringify(Object.fromEntries(new FormData(ev.target))) }); render(); });

async function load() { const j = await api("/api/readings"); R = j.readings; C = j.config || {}; render(); }
function applyView() {
  document.body.classList.toggle("viewer", !V.editor);
  document.documentElement.lang = V.hr ? "hr" : "en";
  for (const el of $$("[data-hr]")) { if (!el.dataset.en) el.dataset.en = el.innerHTML; el.innerHTML = V.hr ? el.dataset.hr : el.dataset.en; }
  const bar = $("#asbar"); if (bar) bar.hidden = !V.as;
}
// ---- the landlady's page: only the two counters of the chosen date, the photos as proof; the drums roll half a second with a blur ----
const DIG = 5;
function reelRow(el, value) {
  if (!el.children.length) el.innerHTML = Array.from({ length: DIG + 1 }, (_, k) => `<span class="reel${k === DIG ? " red" : ""}"><i>${"0123456789".split("").map((n) => `<b>${n}</b>`).join("")}</i></span>`).join("");
  el.classList.toggle("empty", value == null);
  const ds = value == null ? Array(DIG + 1).fill(0) : (value.toFixed(1).replace(".", "").padStart(DIG + 1, "0").slice(-(DIG + 1)).split("").map(Number));
  [...el.children].forEach((r, k) => {
    const i = r.firstChild, to = `translateY(${-ds[k] * 10}%)`;
    if (i.style.transform && i.style.transform !== to) { r.classList.add("moving"); setTimeout(() => r.classList.remove("moving"), 500); }
    i.style.transform = to;
  });
}
function showDate(id) {
  const e = R.find((x) => x.id === id) || {};
  for (const row of $$("#simple .row")) reelRow(row, e[row.dataset.k] ?? null);
  for (const f of $$("#simple .frame")) f.hidden = [...$$(".row", f)].every((r) => r.classList.contains("empty"));   // no reading of that meter that day: no frame
  for (const b of $$("#simple .proof")) { const ph = e[b.dataset.k]; b.hidden = !ph; if (ph) { $("img", b).src = "/api/photos/" + ph; b.dataset.photo = ph; } }
}
function renderSimple() {
  const list = [...R].filter((x) => x.house1 != null || x.room1 != null).reverse(), sel = $("#when");
  sel.innerHTML = list.map((e) => `<option value="${e.id}">${fmtDate(e.date)}</option>`).join("");
  sel.onchange = () => showDate(sel.value);
  if (list[0]) showDate(list[0].id);
}

async function start() {
  const m = await api("/api/me").catch(() => ({}));
  const admin = m.role === "admin";
  V.as = admin && sessionStorage.getItem("asOwner") === "1";
  V.editor = admin && !V.as; V.hr = V.as || (!admin && m.lang === "hr");
  if (admin) $$(".admin-only").forEach((a) => (a.hidden = false));
  const sw = $("#as-owner"); if (sw) sw.onclick = (e) => { e.preventDefault(); sessionStorage.setItem("asOwner", "1"); location.reload(); };
  const back = $("#as-back"); if (back) back.onclick = (e) => { e.preventDefault(); sessionStorage.removeItem("asOwner"); location.reload(); };
  applyView(); await load();
  if (!V.editor) { $("#simple").hidden = false; renderSimple(); }
}
start();
