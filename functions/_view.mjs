// USER VIEW / ADMIN VIEW (kit user-view), server half. An admin may look at the site exactly as a plain user gets it.
// The real role stays the server's own record. The cookie only FILTERS: it can turn "admin" into "user", never the other way,
// so a hand-made cookie gives nobody anything. It ends at sign-out and a new sign-in starts in admin view.
const NAME = "__Host-view";
const cookie = (value, age) => `${NAME}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const json = (d, status = 200, h = {}) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store", ...h } });
const asksUser = (request) => new RegExp(`(?:^|;\\s*)${NAME}=user(?:;|$)`).test(request.headers.get("cookie") || "");
// who as the rest of the site must see them: role filtered, the true one kept in realRole
export const viewAs = (who, request) => ({ ...who, realRole: who.role, role: who.role === "admin" && asksUser(request) ? "user" : who.role });
// /api/view: GET tells the button which view is on; POST {view: "user" | "admin"} switches. 403 for everyone who is not an admin.
export async function viewRoute(request, who) {
  if (who.realRole !== "admin") return json({ error: "admin only" }, 403);
  if (request.method === "GET") return json({ view: who.role === "admin" ? "admin" : "user" });
  if (request.method !== "POST") return json({ error: "method" }, 405);
  const view = (await request.json().catch(() => ({}))).view;
  if (view !== "user" && view !== "admin") return json({ error: "bad request" }, 400);
  return json({ view }, 200, { "set-cookie": view === "user" ? cookie("user", 14 * 86400) : cookie("", 0) });
}
// on the sign-in and sign-out answers: the view starts over
export function clearView(res) {
  const out = new Response(res.body, res); out.headers.append("set-cookie", cookie("", 0)); return out;
}
