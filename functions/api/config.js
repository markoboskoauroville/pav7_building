import { json, audit } from "../_lib.js";
// Settings: KV "config" = {model: "plavi"|"bijeli", split: "proportional"|"energy", price: optional fixed EUR/kWh override, names}
export const onRequestGet = async ({ env }) => json((await env.DB.get("config", "json")) || {});
export async function onRequestPut({ request, env, data }) {
  const b = await request.json().catch(() => ({}));
  const c = (await env.DB.get("config", "json")) || {};
  if (b.model) c.model = ["auto", "bijeli", "plavi"].includes(b.model) ? b.model : "auto";
  if (b.split) c.split = ["proportional", "energy"].includes(b.split) ? b.split : "proportional";
  if ("price" in b) c.price = b.price === "" || b.price === null ? null : Math.max(0, Math.min(5, Number(b.price) || 0));
  await env.DB.put("config", JSON.stringify(c));
  await audit(env, data.who.email, "settings changed");
  return json(c);
}
