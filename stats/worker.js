// Cloudflare Worker：考古題匿名作答統計（資料庫綁定名稱 DB，見 schema.sql）
// GET  → { "ntu-115-a-1": [選A人次, B, C, D], ... }
// POST → { "q": "ntu-115-a-1", "p": 0 }，p 為 0–3
const SITE = "https://leeshuogre.github.io";
const ID = /^(ntu|nccu)-11[2-5]-[ab]-([1-9]|[1-4]\d|50)$/;
const PER_MINUTE = 40;
const recent = new Map(); // 只暫存在記憶體，用來擋短時間大量送出，不寫入資料庫

function tooFast(ip) {
  const minute = Math.floor(Date.now() / 60000);
  if (recent.size > 5000) recent.clear();
  const r = recent.get(ip);
  if (!r || r.minute !== minute) { recent.set(ip, { minute, n: 1 }); return false; }
  return ++r.n > PER_MINUTE;
}

export default {
  async fetch(req, env) {
    const headers = { "Access-Control-Allow-Origin": SITE, "Vary": "Origin" };
    const reply = (status, body = null, extra = {}) => new Response(body, { status, headers: { ...headers, ...extra } });
    try {
      if (req.method === "GET") {
        const { results } = await env.DB.prepare("SELECT q, a, b, c, d FROM stats").all();
        return reply(200, JSON.stringify(Object.fromEntries(results.map(r => [r.q, [r.a, r.b, r.c, r.d]]))),
          { "Content-Type": "application/json", "Cache-Control": "public, max-age=600" });
      }
      if (req.method !== "POST") return reply(405);
      if (req.headers.get("Origin") !== SITE) return reply(403);
      if (tooFast(req.headers.get("CF-Connecting-IP") || "")) return reply(429);
      const text = await req.text();
      if (text.length > 100) return reply(400);
      let data; try { data = JSON.parse(text); } catch { return reply(400); }
      const col = Number.isInteger(data?.p) ? "abcd"[data.p] : undefined;
      if (typeof data?.q !== "string" || !ID.test(data.q) || !col) return reply(400);
      await env.DB.prepare(`INSERT INTO stats (q, ${col}) VALUES (?, 1) ON CONFLICT (q) DO UPDATE SET ${col} = ${col} + 1`).bind(data.q).run();
      return reply(204);
    } catch { return reply(500); }
  }
};
