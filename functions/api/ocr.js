import { json } from "../_lib.js";
// POST {id} of an uploaded photo -> {meter, t1, t2, confidence, raw}. Read by Gemini (free tier key in the Pages secret GEMINI_KEY).
// The person always confirms the numbers before they are saved: this only fills the boxes.
const PROMPT = `This photo shows an electricity meter in a house in Zagreb. Two kinds are possible:
"room": a black Landis+Gyr single-phase meter (CM160) with two drum registers "1" and "2", the last drum (red) is tenths.
"house": a grey Iskra three-phase meter (T22CDU1, "TRIFAZNI STEVEC") with registers "1" and "2", after the comma the red drum is tenths.
Read both registers exactly as the drums show. If a drum is between two digits (half turned), take the NEXT, higher digit (the one coming into view); 9 going to 0 carries into the drum on its left.
Answer ONLY JSON: {"meter":"room"|"house"|"unknown","t1":number|null,"t2":number|null,"confidence":0..1,"note":"short"}. Numbers with one decimal (tenths).`;
const b64 = (buf) => { let s = ""; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
export async function onRequestPost({ request, env }) {
  const { id } = await request.json().catch(() => ({}));
  if (!/^[0-9a-f]{24}$/.test(id || "")) return json({ error: "No picture." }, 400);
  const r = await env.DB.getWithMetadata("photo:" + id, "arrayBuffer");
  if (!r || r.value === null) return json({ error: "Picture not found." }, 404);
  if (!env.GEMINI_KEY) return json({ error: "Reading pictures is not set up yet: type the numbers." }, 503);
  const models = (env.GEMINI_MODELS || "gemini-flash-latest,gemini-2.5-flash").split(",");
  const keys = env.GEMINI_KEY.split(",").map((k) => k.trim()).filter(Boolean);
  const start = Math.floor(Math.random() * keys.length);   // spread the free-tier limits over the keys
  let last = "";
  for (let n = 0; n < keys.length * models.length; n++) {
    const key = keys[(start + Math.floor(n / models.length)) % keys.length], m = models[n % models.length];
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m.trim()}:generateContent`, {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: (r.metadata || {}).type || "image/jpeg", data: b64(r.value) } }] }],
        generationConfig: { temperature: 0, responseMimeType: "application/json" } }),
    });
    if (!res.ok) { last = `${m}: ${res.status}`; continue; }
    const out = await res.json();
    const text = out?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    try {
      const j = JSON.parse(text.replace(/^```(json)?|```$/g, "").trim());
      const n = (v) => (v === null || v === undefined || v === "" ? null : Math.round(Number(String(v).replace(",", ".")) * 10) / 10);
      return json({ meter: ["room", "house"].includes(j.meter) ? j.meter : "unknown", t1: n(j.t1), t2: n(j.t2), confidence: Number(j.confidence) || 0, note: String(j.note || "").slice(0, 200), model: m.trim() });
    } catch (_) { last = `${m}: unreadable answer`; }
  }
  return json({ error: "The picture could not be read (" + last + "). Type the numbers." }, 502);
}
