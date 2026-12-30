// node etude/robots-populaires.mjs <dossier> : robots grand public, réglages classiques, un compte par jeton, sans levier.
import { charger } from './rejeu.mjs'
const m = charger(process.argv[2]), COUT = 0.0006
const ema = (x, n) => { const o = new Float64Array(x.length), k = 2 / (n + 1); o[0] = x[0]; for (let i = 1; i < x.length; i++) o[i] = o[i - 1] + k * (x[i] - o[i - 1]); return o }
const sma = (x, n) => { const o = new Float64Array(x.length).fill(NaN); let s = 0; for (let i = 0; i < x.length; i++) { s += x[i]; if (i >= n) s -= x[i - n]; if (i >= n - 1) o[i] = s / n } return o }
function rsi(c, n = 14) { const o = new Float64Array(c.length).fill(50); let g = 0, p = 0; for (let i = 1; i < c.length; i++) { const d = c[i] - c[i - 1]; g += (Math.max(d, 0) - g) / n; p += (Math.max(-d, 0) - p) / n; o[i] = g + p ? 100 * g / (g + p) : 50 } return o }
// Robots à signal : position voulue à chaque clôture, exécutée à l'ouverture suivante.
const signaux = {
  'Acheter et garder': b => b.c.map(() => 1),
  'RSI 30/70': b => { const r = rsi(b.c); let p = 0; return r.map(x => p = x < 30 ? 1 : x > 70 ? -1 : p) },
  'MACD 12/26/9': b => { const a = ema(b.c, 12), z = ema(b.c, 26), d = a.map((x, i) => x - z[i]), s = ema(d, 9); return d.map((x, i) => Math.sign(x - s[i])) },
  'Croisement 50/200': b => { const a = sma(b.c, 50), z = sma(b.c, 200); return a.map((x, i) => Number.isNaN(z[i]) ? 0 : Math.sign(x - z[i])) },
  'Bollinger retour': b => { const a = sma(b.c, 20), q = sma(b.c.map(x => x * x), 20); let p = 0; return b.c.map((x, i) => { const e = Math.sqrt(Math.max(0, q[i] - a[i] ** 2)); if (x < a[i] - 2 * e) p = 1; else if (x > a[i] + 2 * e) p = -1; else if (p * (x - a[i]) > 0) p = 0; return p }) },
  'Supertrend 10/3': b => { const tr = b.c.map((x, i) => i ? Math.max(b.h[i], b.c[i - 1]) - Math.min(b.l[i], b.c[i - 1]) : b.h[0] - b.l[0]), a = ema(tr, 19); let p = 1, bas = -Infinity, haut = Infinity; return b.c.map((x, i) => { const mi = (b.h[i] + b.l[i]) / 2; bas = b.c[i - 1] > bas ? Math.max(bas, mi - 3 * a[i]) : mi - 3 * a[i]; haut = b.c[i - 1] < haut ? Math.min(haut, mi + 3 * a[i]) : mi + 3 * a[i]; if (x > haut) p = 1; else if (x < bas) p = -1; return p }) }
}
function jouerSignal(b, f) {
  const s = f(b); let cap = 1, p = 0, haut = 1, creux = 0, gagnes = 0, n = 0, debut = 1
  for (let i = 1; i < b.c.length; i++) {
    const v = s[i - 1] || 0
    if (v !== p) { if (p) { n++; if (cap > debut) gagnes++ } cap *= 1 - COUT * Math.abs(v - p); debut = cap; p = v }
    const fin = i + 1 < b.c.length ? b.o[i + 1] : b.c[i]
    cap *= Math.max(0, 1 + p * (fin / b.o[i] - 1) - p * b.f[i]); haut = Math.max(haut, cap); creux = Math.max(creux, 1 - cap / haut); if (!cap) break
  }
  return { r: cap - 1, creux, reussite: n ? gagnes / n : NaN }
}
// Ordres en attente : parcours ouverture, extrêmes, clôture dans l'ordre plausible.
const trajet = (b, i) => b.c[i] >= b.o[i] ? [b.o[i], b.l[i], b.h[i], b.c[i]] : [b.o[i], b.h[i], b.l[i], b.c[i]]
function grille(b, pas = 0.01, niveaux = 20) {
  let cash = 1, q = 0, ref = b.o[0], lots = [], gagnes = 0, n = 0, haut = 1, creux = 0
  const mise = 1 / niveaux
  for (let i = 0; i < b.c.length; i++) {
    cash -= q * b.o[i] * b.f[i]
    const t = trajet(b, i)
    for (let k = 1; k < 4; k++) {
      while (t[k] < t[k - 1] && lots.length < niveaux && t[k] <= ref * (1 - pas)) { ref *= 1 - pas; const u = mise / ref; lots.push([ref, u]); q += u; cash -= mise * (1 + COUT) }
      while (t[k] > t[k - 1] && t[k] >= ref * (1 + pas)) { const l = lots.pop(); if (!l) { ref = t[k]; break } ref *= 1 + pas; q -= l[1]; cash += l[1] * ref * (1 - COUT); n++; if (ref > l[0]) gagnes++ }
    }
    const e = cash + q * b.c[i]; haut = Math.max(haut, e); creux = Math.max(creux, 1 - e / haut)
  }
  return { r: cash + q * b.c.at(-1) - 1, creux, reussite: n ? gagnes / n : NaN }
}
function martingale(b, baisse = 0.02, gain = 0.01, etages = 7, levier = 3) {
  const base = levier / (2 ** etages - 1); let cap = 1, q = 0, cout = 0, e = 0, dernier = 0, n = 0, gagnes = 0, haut = 1, creux = 0
  for (let i = 0; i < b.c.length; i++) {
    cap -= q * b.o[i] * b.f[i]
    for (const x of trajet(b, i)) {
      if (!q) { const v = cap * base; q = v / x; cout = v; cap -= v * COUT; e = 1; dernier = x; continue }
      while (e < etages && x <= dernier * (1 - baisse)) { dernier *= 1 - baisse; const v = cout / (2 ** e - 1) * 2 ** e; q += v / dernier; cout += v; cap -= v * COUT; e++ }
      const eq = cap + q * x - cout; creux = Math.max(creux, 1 - eq / haut)
      if (eq <= q * x * 0.005) return { r: -1, creux: 1, reussite: gagnes / (n + 1) }
      if (q * x >= cout * (1 + gain)) { cap += cout * gain - cout * (1 + gain) * COUT; q = 0; n++; gagnes++; haut = Math.max(haut, cap) }
    }
  }
  return { r: cap + q * b.c.at(-1) - cout - 1, creux, reussite: n ? gagnes / n : NaN }
}
function dca(b) { let u = 0, d = 0; const t = Math.floor(b.c.length / 24); for (let i = 0; i < t * 24; i += 24) { u += (1 - COUT) / t / b.o[i]; d += 1 / t } return { r: u * b.c.at(-1) - d, creux: NaN, reussite: NaN } }
const robots = { ...Object.fromEntries(Object.entries(signaux).map(([n, f]) => [n, b => jouerSignal(b, f)])), 'Grille 20 × 1 %': grille, 'Martingale 7 étages': martingale, 'DCA quotidien': dca }
const series = m.symboles.map((s, j) => { const ok = []; for (let i = 0; i < m.t.length; i++) if (m.c[j][i] > 0) ok.push(i); const g = c => Float64Array.from(ok, i => m[c][j][i]); return { s, o: g('o'), h: g('h'), l: g('l'), c: g('c'), f: g('f').map(x => x || 0) } }).filter(b => b.c.length > 24 * 60)
console.log(process.argv[2].split('/').filter(Boolean).at(-1), series.length, 'jetons', new Date(m.t[0]).toISOString().slice(0, 10), '→', new Date(m.t.at(-1)).toISOString().slice(0, 10))
const pct = x => (100 * x).toFixed(0) + ' %'
console.table(Object.fromEntries(Object.entries(robots).map(([n, f]) => {
  const l = series.map(b => ({ s: b.s, ...f(b) })), r = l.map(x => x.r).sort((a, b) => a - b), q = l.map(x => x.reussite).filter(Number.isFinite)
  return [n, { moyenne: pct(r.reduce((a, b) => a + b) / r.length), mediane: pct(r[r.length >> 1]), jetonsGagnants: pct(r.filter(x => x > 0).length / r.length), ruines: r.filter(x => x <= -0.95).length, tradesGagnants: q.length ? pct(q.reduce((a, b) => a + b) / q.length) : '–', BTC: pct(l.find(x => x.s === 'BTCUSDT')?.r ?? NaN), ETH: pct(l.find(x => x.s === 'ETHUSDT')?.r ?? NaN), SOL: pct(l.find(x => x.s === 'SOLUSDT')?.r ?? NaN) }]
})))
