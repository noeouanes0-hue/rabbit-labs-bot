// node etude/continu-force.mjs : contrôles de la force relative (hasard, mélange, baisse max), en continu 2018–2026 sur les 8 grosses (jamais remis à zéro chaque année).
// Compare Grosses ×2/×4, « renfort dans le creux », « force relative » (GPT) et leur mélange ; frais doublés, retard, hasard.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { charger } from './rejeu.mjs'
import { nettoyer } from './neutre.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
const S = process.env.S, D = S + '/continu', NOMS = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK']
if (!readdirSync(D).length) for (const s of NOMS) {
  const K = new Map(), F = new Map()
  for (const d of [S + '/partout/2018', S + '/partout/2019', S + '/avant6c', ...[2021, 2022, 2023, 2024, 2025, 2026].map(a => 'annees/' + a)]) {
    const p = `${d}/${s}USDT.json`; if (!existsSync(p)) continue
    const o = JSON.parse(readFileSync(p)); for (const l of o.k) K.set(l[0], l); for (const l of o.f || []) F.set(l[0], l)
  }
  const tri = M => [...M.values()].sort((a, b) => a[0] - b[0]); writeFileSync(`${D}/${s}USDT.json`, JSON.stringify({ k: tri(K), f: tri(F) }))
}
const m = charger(D); nettoyer(m); const H = 3600000, x = preparer(m), ids = NOMS.map(s => m.symboles.indexOf(s + 'USDT')), N = x.N
const la = (j, i) => m.c[j][i] > 0 && m.c[j][i - 720] > 0
const paniers = (jours, dec = 0) => { const P = []; let d; for (let i = 1080; i + 2 < N; i++) { if (!d || (m.t[i] / H + 1 + dec) % 24 === 0) { const l = ids.filter(j => la(j, i)).map(j => ({ j, r: m.c[j][i] / m.c[j][i - jours * 24] })).sort((a, b) => a.r - b.r).map(a => a.j); d = { g: l, faibles: l, fortes: [...l].reverse() } } P[i] = d } return P }
const com = { cs: .03, cw: 72, cc: 6, hc: 4, bande: .35 }, lev = f => ({ ls: 4 * f, lsb: 4 * f, ll: 3 * f, llb: f })
const P30 = paniers(30), t0 = m.t[1080] + H
const gros = { sel: 'g', k: 8, lb: null }, force = (v, a) => ({ sel: 'faibles', k: v, lb: 'fortes', lk: a, lp: 1 })
// k : la taille du panier varie avant 2021 (cryptos pas encore cotées) ; jouer divise par c.k, donc mise plus faible les premières années.
const run = (sel, f, o = {}, P = P30) => { const trace = [], r = jouer({ ...x, P }, { ...com, ...lev(f), ...sel, trace, ...o }); return { T: trace, ...r } }
const creuxDe = (T, F, s, hi, lo) => { const f = new Float64Array(T.length + 1).fill(lo); let v = lo; for (let k = 8; k <= T.length; k++) { if (k % 8 === 0) { let h = 0; for (let q = Math.max(0, k - F * 24); q < k; q++) h = Math.max(h, T[q]); v = 1 - T[k - 1] / h > s ? hi : lo } f[k] = v } return f }
const fmDe = f => ({ fm: t => f[Math.round((t - t0) / H)] ?? f.at(-1) })
const an = (T, fin) => { const l = []; for (let y = 2018; y <= 2026; y++) { const a = Math.max(0, Math.round((Date.UTC(y, 0, 1) - t0) / H)), b = Math.min(T.length - 1, Math.round((Date.UTC(y + 1, 0, 1) - t0) / H)); l.push((T[b] ?? 1e-4) / (T[a] ?? 1e-4)) } return l }
const stat = R => { const T = R.T, A = an(T); let w90 = 9, p90 = 0, n = 0, w365 = 9, p365 = 0, q = 0; for (let a = 0; a + 2160 < T.length; a += 24) { const v = T[a + 2160] / T[a]; n++; w90 = Math.min(w90, v); p90 += v < 1; if (a + 8760 < T.length) { const z = T[a + 8760] / T[a]; w365 = Math.min(w365, z); q++; p365 += z < 1 } }
  const g = l => l.reduce((a, b) => a * b, 1) ** (1 / l.length); return [A.map(v => v.toFixed(2)).join(' '), 'moy/an 18-23', g(A.slice(0, 6)).toFixed(2), '24-26', g(A.slice(6)).toFixed(2), 'baisse', (100 * R.creux).toFixed(0) + '%', '90j pire', w90.toFixed(2), 'perdants', (100 * p90 / n).toFixed(0) + '%', '1an pire', w365.toFixed(2), 'perdants', (100 * p365 / q).toFixed(0) + '%', R.mort ? 'MORT' : ''].join(' ') }
const dit = (n, R) => console.log(n.padEnd(34), stat(R))

const F24 = force(4, 2), g2 = run(gros, .5), f2 = run(F24, .5)
const creuxOu = T => { let h = 0, hi = 0, best = [0]; T.forEach((v, i) => { if (v > h) { h = v; hi = i } if (1 - v / h > best[0]) best = [1 - v / h, hi, i] }); return `${(100 * best[0]).toFixed(0)}% du ${new Date(t0 + best[1] * H).toISOString().slice(0, 10)} au ${new Date(t0 + best[2] * H).toISOString().slice(0, 10)}` }
console.log('pire baisse grosses x2', creuxOu(g2.T), '| force x2', creuxOu(f2.T))
for (const [n, R] of [['grosses', g2], ['force', f2]]) { const l = [], c = []; for (let y = 2018; y <= 2026; y++) { const a = Math.max(0, Math.round((Date.UTC(y, 0, 1) - t0) / H)), b = a + 1080, e = Math.min(R.T.length - 1, Math.round((Date.UTC(y + 1, 0, 1) - t0) / H)); l.push((R.T[b] / R.T[a]).toFixed(2)); let h = 0, d = 0; for (let i = a; i < e; i++) { h = Math.max(h, R.T[i]); d = Math.max(d, 1 - R.T[i] / h) } c.push((100 * d).toFixed(0)) } console.log(n, '45 premiers jours de chaque année', l.join(' '), '| baisse max par année', c.join(' ')) }
// mélange moitié-moitié, rééquilibré chaque jour
{ let v = 1; const T = [1]; for (let i = 1; i < g2.T.length; i++) { v *= 1 + .5 * (g2.T[i] / g2.T[i - 1] - 1) + .5 * (f2.T[i] / f2.T[i - 1] - 1); T.push(v) } let h = 0, d = 0; for (const q of T) { h = Math.max(h, q); d = Math.max(d, 1 - q / h) } dit('moitié grosses / moitié force', { T, creux: d }) }
dit('force à la vente seulement', run({ sel: 'faibles', k: 4, lb: null }, .5)); dit('force à l achat seulement', run({ sel: 'g', k: 8, lb: 'fortes', lk: 2, lp: 1 }, .5))
// hasard : même bot, même rythme, cryptos tirées au sort chaque jour (ou gardées 10 jours pour payer autant de frais)
let g = 7; const al = () => (g = (g * 16807) % 2147483647) / 2147483647
const mel = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const q = Math.floor(al() * (i + 1));[l[i], l[q]] = [l[q], l[i]] } return l }
const bl = (R, y0, y1) => { const A = an(R.T).slice(y0 - 2018, y1 - 2017); return A.reduce((a, b) => a * b, 1) ** (1 / A.length) }
const tir = []; for (let k = 0; k < 60; k++) { const P = []; let d, o, c = 0; for (let i = 1080; i + 2 < N; i++) { if (!d || (m.t[i] / H + 1) % 24 === 0) { if (!o || c++ % 10 === 0) o = mel(P30[i].g); const l = [...o, ...P30[i].g.filter(j => !o.includes(j))]; d = { g: l, faibles: l, fortes: [...l].reverse() } } P[i] = d } tir.push(run(F24, .5, {}, P)) }
for (const [a, b] of [[2018, 2023], [2024, 2026], [2018, 2026]]) { const v = bl(f2, a, b), l = tir.map(R => bl(R, a, b)).sort((p, q) => p - q); console.log(`${a}-${b} force`, v.toFixed(2), '| hasard médian', l[30].toFixed(2), 'haut 10%', l[54].toFixed(2), '| rang', l.filter(q => q < v).length + '/60') }
