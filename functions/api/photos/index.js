import { json } from "../../_lib.js";
// POST raw image bytes (image/jpeg, made small in the browser) -> {id}. Kept in KV "photo:<id>" with its type, owner and time.
const MAX = 4 * 1024 * 1024;
export async function onRequestPost({ request, env, data }) {
  const buf = await request.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > MAX) return json({ error: "The picture is empty or bigger than 4 MB." }, 413);
  const b = new Uint8Array(buf.slice(0, 12));
  const jpeg = b[0] === 0xff && b[1] === 0xd8, png = b[0] === 0x89 && b[1] === 0x50, webp = b[8] === 0x57 && b[9] === 0x45;
  if (!jpeg && !png && !webp) return json({ error: "Only JPEG, PNG or WebP pictures." }, 415);
  const id = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, "0")).join("");
  await env.DB.put("photo:" + id, buf, { metadata: { type: jpeg ? "image/jpeg" : png ? "image/png" : "image/webp", by: data.who.email, at: new Date().toISOString() } });
  return json({ id });
}
