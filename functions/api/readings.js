import { json, audit } from "../_lib.js";
// The meter log, one KV value "readings" = [{id, date, room1, room2, house1, house2, photoRoom, photoHouse, note, by, at, edited}].
// Every signed-in user (the tenant and the landlady) can add, change every field of, and delete an entry; every change is audited.
// GET -> {readings, config}; POST {entry} adds; PUT {id, ...fields} changes; DELETE ?id= removes.
const FIELDS = ["date", "room1", "room2", "house1", "house2", "photoRoom", "photoHouse", "note", "paid", "kind"];
const num = (v) => (v === "" || v === null || v === undefined ? null : Number.isFinite(Number(v)) ? Math.round(Number(v) * 10) / 10 : NaN);
export function clean(b, old = {}) {
  const e = { ...old };
  for (const f of FIELDS) if (f in b) e[f] = b[f];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.date || ""))) return { error: "Date as YYYY-MM-DD, please." };
  for (const f of ["room1", "room2", "house1", "house2", "paid"]) { e[f] = num(e[f]); if (Number.isNaN(e[f]) || (e[f] !== null && (e[f] < 0 || e[f] > 9999999))) return { error: `${f}: not a meter number.` }; }
  if (e.room1 === null && e.house1 === null && e.paid === null) return { error: "Enter at least one meter number." };
  for (const f of ["photoRoom", "photoHouse"]) if (e[f] && !/^[0-9a-f]{24}$/.test(e[f])) e[f] = null;
  e.note = String(e.note || "").slice(0, 500);
  e.kind = e.kind === "history" ? "history" : "reading";
  return { e };
}
export const load = async (env) => (await env.DB.get("readings", "json")) || [];
const sort = (a) => a.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
export async function onRequestGet({ env }) {
  return json({ readings: await load(env), config: (await env.DB.get("config", "json")) || {} });
}
export async function onRequestPost({ request, env, data }) {
  const b = await request.json().catch(() => ({}));
  const { e, error } = clean(b);
  if (error) return json({ error }, 400);
  const all = await load(env);
  e.id = crypto.randomUUID().replace(/-/g, "").slice(0, 16); e.by = data.who.name || data.who.email; e.at = new Date().toISOString();
  all.push(e); await env.DB.put("readings", JSON.stringify(sort(all)));
  await audit(env, data.who.email, `reading added ${e.date}`);
  return json({ ok: true, entry: e });
}
export async function onRequestPut({ request, env, data }) {
  const b = await request.json().catch(() => ({}));
  const all = await load(env), i = all.findIndex((x) => x.id === b.id);
  if (i < 0) return json({ error: "No such entry." }, 404);
  const { e, error } = clean(b, all[i]);
  if (error) return json({ error }, 400);
  e.edited = { by: data.who.name || data.who.email, at: new Date().toISOString() };
  all[i] = e; await env.DB.put("readings", JSON.stringify(sort(all)));
  await audit(env, data.who.email, `reading changed ${e.date}`);
  return json({ ok: true, entry: e });
}
export async function onRequestDelete({ request, env, data }) {
  const id = new URL(request.url).searchParams.get("id");
  const all = await load(env), e = all.find((x) => x.id === id);
  if (!e) return json({ error: "No such entry." }, 404);
  await env.DB.put("readings", JSON.stringify(all.filter((x) => x.id !== id)));
  for (const p of [e.photoRoom, e.photoHouse]) if (p && !all.some((x) => x.id !== id && (x.photoRoom === p || x.photoHouse === p))) await env.DB.delete("photo:" + p);
  await audit(env, data.who.email, `reading deleted ${e.date}`);
  return json({ ok: true });
}
