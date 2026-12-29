import { SAHAM } from "./saham.js";

// Tanpa login: cukup nama. Jika secret KODE_CIRCLE diisi, kode itu wajib dikirim.
export async function porto(req, env) {
  if (env.KODE_CIRCLE && req.headers.get("X-Kode") !== encodeURIComponent(env.KODE_CIRCLE))
    return new Response("Kode circle salah", { status: 401 });
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS porto2(nama TEXT COLLATE NOCASE, kode TEXT, lot REAL, avg REAL, PRIMARY KEY(nama, kode))").run();
  if (req.method === "POST") {
    if (!req.headers.get("Content-Type")?.startsWith("application/json")) return new Response("Ditolak", { status: 415 });
    const { nama, kode, lot, avg } = await req.json();
    if (!/^[A-Za-z0-9 ]{1,20}$/.test(nama) || !(kode === "EMAS" || Object.hasOwn(SAHAM, kode)) || !(lot >= 0) || (lot > 0 && !(avg > 0)))
      return new Response("Isian tidak valid", { status: 400 });
    await (lot === 0
      ? env.DB.prepare("DELETE FROM porto2 WHERE nama=? AND kode=?").bind(nama.trim(), kode)
      : env.DB.prepare("INSERT OR REPLACE INTO porto2 VALUES(?,?,?,?)").bind(nama.trim(), kode, lot, avg)).run();
  }
  const { results } = await env.DB.prepare("SELECT nama, kode, lot, avg FROM porto2 ORDER BY nama, kode").all();
  return Response.json({ posisi: results }, { headers: { "Cache-Control": "no-store" } });
}
