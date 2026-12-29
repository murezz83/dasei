import { SAHAM, VERIFIKASI } from "./saham.js";
import { porto } from "./porto.js";
import { LIBUR } from "./libur.js";

async function chart(sym) {
  const u = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=15m&range=5d`;
  const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0" }, cf: { cacheTtl: 60, cacheEverything: true } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const x = (await r.json()).chart.result[0], q = x.indicators.quote[0];
  const c = (x.timestamp || []).map((t, i) => ({ t, h: q.high[i], l: q.low[i], c: q.close[i], v: q.volume[i] || 0 }))
    .filter(k => k.c != null && k.h != null && k.l != null);
  return { c, last: x.meta.regularMarketPrice };
}

const ema = (a, n) => a.reduce((o, v, i) => (o.push(i ? v * 2/(n+1) + o[i-1] * (1 - 2/(n+1)) : v), o), []);
const avg = a => a.reduce((s, v) => s + v, 0) / a.length;

function rsi(a, n = 14) {
  let g = 0, l = 0;
  for (let i = 1; i < a.length; i++) {
    const d = a[i] - a[i-1], k = i <= n ? 1/i : 1/n;
    g += (Math.max(d, 0) - g) * k;
    l += (Math.max(-d, 0) - l) * k;
  }
  return l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l);
}

// Fraksi harga BEI
const tick = p => p < 200 ? 1 : p < 500 ? 2 : p < 2000 ? 5 : p < 5000 ? 10 : 25;
const bulat = p => Math.round(p / tick(p)) * tick(p);

function analisa({ c, last }, emas) {
  const now = Date.now() / 1000;
  const k = c.filter(x => x.t + 900 <= now); // hanya candle yang sudah tutup
  if (k.length < 30) throw new Error("data kurang");
  const close = k.map(x => x.c), e9 = ema(close, 9), e21 = ema(close, 21);
  const i = k.length - 1, p = close[i], r = rsi(close);
  const atr = avg(k.slice(-14).map((x, j) => {
    const prev = close[k.length - 15 + j];
    return Math.max(x.h - x.l, Math.abs(x.h - prev), Math.abs(x.l - prev));
  }));
  const rvol = k[i].v / (avg(k.slice(-21, -1).map(x => x.v)) || 1);
  const naik = e9[i] > e21[i] && p > e21[i];
  const baru = [1, 2, 3].some(n => e9[i-n] <= e21[i-n]); // persilangan dalam 3 candle
  const volOk = emas || rvol >= 1.2;

  let sinyal = "PANTAU", alasan = "Belum ada arah yang jelas";
  if (naik && r >= 50 && r <= 70 && volOk && (baru || (!emas && rvol >= 2))) {
    sinyal = "BELI"; alasan = baru ? "EMA9 baru memotong naik EMA21" : "Tren naik dengan lonjakan volume";
  } else if (naik) {
    sinyal = "TAHAN"; alasan = r > 70 ? "Sudah jenuh beli, jangan kejar" : "Tren naik berlanjut";
  } else if (e9[i] < e21[i] && p < e21[i] && r < 45) {
    sinyal = "JUAL"; alasan = "Tren turun, keluar jika punya barang";
  }
  const e12 = ema(close, 12), e26 = ema(close, 26), macd = e12.map((v, j) => v - e26[j]);
  const macdOk = macd[i] > ema(macd, 9)[i];
  const res = Math.max(...k.slice(-41, -1).map(x => x.h)); // resistance 40 candle
  const ruang = p > res || res - p >= 1.5 * atr;
  return { macdOk, ruang, sinyal, alasan, p, last, r: Math.round(r), rvol, atr, waktu: k[i].t };
}

function level(a, f) {
  const risk = 1.5 * a.atr;
  return { ...a, sl: f(a.p - risk), tp1: f(a.p + risk), tp2: f(a.p + 2 * risk) };
}

function bursa() {
  const tutup = t => [0, 6].includes(new Date(hari(t) + "T00:00:00Z").getUTCDay()) || !!LIBUR[hari(t)];
  const now = Date.now() / 1000;
  let n = 1;
  while (n < 20 && tutup(now + n * 86400)) n++;
  return { libur: tutup(now), nama: LIBUR[hari(now)] || null, berikut: hari(now + n * 86400),
    kedaluwarsa: !Object.keys(LIBUR).some(d => d.startsWith(hari(now).slice(0, 4))) };
}

async function pasar() {
  try {
    const c = (await chart("^JKSE")).c.filter(x => x.t + 900 <= Date.now() / 1000).map(x => x.c);
    return c.at(-1) >= ema(c, 21).at(-1) ? "naik" : "turun";
  } catch { return null; }
}

async function semua() {
  const saham = Object.entries(SAHAM).slice(0, 40).map(async ([kode, syariah]) => {
    try { const d = await chart(kode + ".JK"); return { c: d.c, m: 1, x: { kode, syariah, ...level(analisa(d), bulat) } }; }
    catch (e) { return { x: { kode, syariah, error: e.message } }; }
  });
  const emas = (async () => {
    try {
      const [g, fx] = await Promise.all([chart("GC=F"), chart("IDR=X")]);
      const m = fx.last / 31.1035; // USD/oz ke Rp/gram
      const a = analisa(g, true);
      return { c: g.c, m, x: { kode: "EMAS", syariah: null, ...level({ ...a, p: a.p * m, last: a.last * m, atr: a.atr * m }, Math.round) } };
    } catch (e) { return { x: { kode: "EMAS", syariah: null, error: e.message } }; }
  })();
  const [ihsg, data] = await Promise.all([pasar(), Promise.all([emas, ...saham])]);
  for (const { x } of data) {
    if (x.sinyal !== "BELI") continue;
    x.tolakB = [!x.macdOk && "MACD belum mendukung", !x.ruang && "terlalu dekat resistance",
      x.kode !== "EMAS" && ihsg !== "naik" && (ihsg ? "IHSG sedang turun" : "data IHSG tidak ada")].filter(Boolean);
  }
  for (const { c, m, x } of data) {
    if (!c) continue;
    const lalu = c.filter(k => hari(k.t) < hari(c.at(-1).t)).at(-1);
    x.ubah = lalu ? (c.at(-1).c / lalu.c - 1) * 100 : null;
    x.spark = c.slice(-30).map(k => k.c * m);
    // skor kekuatan teknikal 0-100, bukan peluang untung
    x.skor = ({ BELI: 40, TAHAN: 30, PANTAU: 15, JUAL: 0 })[x.sinyal] + (x.r >= 50 && x.r <= 70 ? 20 : 0)
      + (x.macdOk ? 15 : 0) + (x.ruang ? 10 : 0) + (x.kode !== "EMAS" && x.rvol >= 1.2 ? 15 : 0);
  }
  data.ihsg = ihsg;
  return data;
}

const hari = t => new Date((t + 7 * 3600) * 1000).toISOString().slice(0, 10); // tanggal WIB

// A: jual semua di TP1 atau stoploss. Bertahap (r2): separuh di TP1, stop pindah ke entry, sisanya ke TP2.
// Posisi ditutup di akhir hari. Stop dan target dalam satu candle dianggap kena stop.
function nilai(s, c) {
  const risk = s.entry - s.sl;
  let hasil = null, r = null, r2 = null, tp2 = 0, separuh = false, akhir = s.entry;
  const out = selesai => ({ hasil, r, r2, tp2, selesai });
  const tutup = () => {
    const x = (akhir - s.entry) / risk;
    hasil ??= "HABIS"; r ??= x; r2 ??= separuh ? 0.5 + 0.5 * x : x;
    return out(1);
  };
  for (const k of c.filter(k => k.t > s.waktu && k.t + 900 <= Date.now() / 1000)) {
    if (hari(k.t) !== hari(s.waktu)) return tutup();
    const low = k.l * s.m, high = k.h * s.m;
    akhir = k.c * s.m;
    if (r2 === null) {
      if (!separuh) {
        if (low <= s.sl) r2 = -1;
        else if (high >= s.tp1) { separuh = true; if (high >= s.tp2) r2 = 1.5; }
      } else if (low <= s.entry) r2 = 0.5;
      else if (high >= s.tp2) r2 = 1.5;
    }
    if (low <= s.sl) { hasil ??= "SL"; r ??= -1; return out(1); }
    if (high >= s.tp1) { hasil = "TP1"; r = 1; }
    if (high >= s.tp2) { tp2 = 1; return out(1); }
  }
  return out(0);
}

const siapkan = db => db.prepare(`CREATE TABLE IF NOT EXISTS sinyal2(kode TEXT, waktu INTEGER, entry REAL, sl REAL, tp1 REAL, tp2 REAL, m REAL, b INTEGER, r2 REAL,
  hasil TEXT, r REAL, kena_tp2 INTEGER DEFAULT 0, selesai INTEGER DEFAULT 0, PRIMARY KEY(kode, waktu))`).run();

async function catat(db) {
  await siapkan(db);
  const data = await semua();
  const { results } = await db.prepare("SELECT * FROM sinyal2 WHERE selesai=0").all();
  const q = [];
  for (const s of results) {
    const d = data.find(d => d.x.kode === s.kode);
    if (!d?.c) continue;
    const n = nilai(s, d.c);
    q.push(db.prepare("UPDATE sinyal2 SET hasil=?, r=?, r2=?, kena_tp2=?, selesai=? WHERE kode=? AND waktu=?")
      .bind(n.hasil, n.r, n.r2, n.tp2, n.selesai, s.kode, s.waktu));
  }
  for (const { x, m } of data) {
    if ((x.kode !== "EMAS" && bursa().libur) || x.sinyal !== "BELI" || Date.now() / 1000 - x.waktu > 2700 || results.some(s => s.kode === x.kode)) continue;
    q.push(db.prepare("INSERT OR IGNORE INTO sinyal2(kode,waktu,entry,sl,tp1,tp2,m,b) VALUES(?,?,?,?,?,?,?,?)")
      .bind(x.kode, x.waktu, x.p, x.sl, x.tp1, x.tp2, m, x.tolakB.length ? 0 : 1));
  }
  if (q.length) await db.batch(q);
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === "/api/sinyal")
      {
      const d = await semua();
      return Response.json({ verifikasi: VERIFIKASI, ihsg: d.ihsg, bursa: bursa(), data: d.map(d => d.x) }, { headers: { "Cache-Control": "no-store" } });
    }
    if (path === "/api/saham") {
      const kode = new URL(req.url).searchParams.get("kode") || "";
      if (!/^[A-Z]{4}$/.test(kode)) return new Response("Kode tidak valid", { status: 400 });
      try { return Response.json({ kode, ...level(analisa(await chart(kode + ".JK")), bulat) }); }
      catch (e) { return Response.json({ kode, error: e.message }); }
    }
    if (path === "/api/porto") return porto(req, env);
    if (path === "/api/rapor") {
      await siapkan(env.DB);
      const total = await env.DB.prepare(`SELECT COUNT(*) n, SUM(hasil='TP1') tp1, SUM(kena_tp2) tp2, SUM(hasil='SL') sl,
        SUM(hasil='HABIS') habis, AVG(r) r FROM sinyal2 WHERE hasil IS NOT NULL`).first();
      const { results } = await env.DB.prepare("SELECT kode,waktu,entry,hasil,kena_tp2 FROM sinyal2 ORDER BY waktu DESC LIMIT 20").all();
      const banding = await env.DB.prepare(`SELECT COUNT(*) n, SUM(b) nb, AVG(r) a, AVG(CASE WHEN b=1 THEN r END) saring,
        AVG(r2) bertahap, AVG(CASE WHEN b=1 THEN r2 END) b FROM sinyal2 WHERE selesai=1`).first();
      return Response.json({ total, banding, riwayat: results });
    }
    return new Response("Tidak ditemukan", { status: 404 });
  },
  async scheduled(_, env, ctx) { ctx.waitUntil(catat(env.DB)); }
};
