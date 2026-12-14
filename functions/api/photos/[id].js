import { json } from "../../_lib.js";
export async function onRequestGet({ env, params }) {
  if (!/^[0-9a-f]{24}$/.test(params.id)) return json({ error: "no" }, 404);
  const r = await env.DB.getWithMetadata("photo:" + params.id, "arrayBuffer");
  if (!r || r.value === null) return json({ error: "Not found." }, 404);
  return new Response(r.value, { headers: { "content-type": (r.metadata || {}).type || "image/jpeg", "cache-control": "private, max-age=86400" } });
}
