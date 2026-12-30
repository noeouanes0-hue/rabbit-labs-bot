// node etude/continu.mjs : épreuve finale en continu 2018–2026 sur les 8 grosses (jamais remis à zéro chaque année).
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
export const creuxDe = (T, F, s, hi, lo) => { const f = new Float64Array(T.length + 1).fill(lo); let v = lo; for (let k = 8; k <= T.length; k++) { if (k % 8 === 0) { let h = 0; for (let q = Math.max(0, k - F * 24); q < k; q++) h = Math.max(h, T[q]); v = 1 - T[k - 1] / h > s ? hi : lo } f[k] = v } return f }
const fmDe = f => ({ fm: t => f[Math.round((t - t0) / H)] ?? f.at(-1) })
const an = (T, fin) => { const l = []; for (let y = 2018; y <= 2026; y++) { const a = Math.max(0, Math.round((Date.UTC(y, 0, 1) - t0) / H)), b = Math.min(T.length - 1, Math.round((Date.UTC(y + 1, 0, 1) - t0) / H)); l.push((T[b] ?? 1e-4) / (T[a] ?? 1e-4)) } return l }
const stat = R => { const T = R.T, A = an(T); let w90 = 9, p90 = 0, n = 0, w365 = 9, p365 = 0, q = 0; for (let a = 0; a + 2160 < T.length; a += 24) { const v = T[a + 2160] / T[a]; n++; w90 = Math.min(w90, v); p90 += v < 1; if (a + 8760 < T.length) { const z = T[a + 8760] / T[a]; w365 = Math.min(w365, z); q++; p365 += z < 1 } }
  const g = l => l.reduce((a, b) => a * b, 1) ** (1 / l.length); return [A.map(v => v.toFixed(2)).join(' '), 'moy/an 18-23', g(A.slice(0, 6)).toFixed(2), '24-26', g(A.slice(6)).toFixed(2), 'baisse', (100 * R.creux).toFixed(0) + '%', '90j pire', w90.toFixed(2), 'perdants', (100 * p90 / n).toFixed(0) + '%', '1an pire', w365.toFixed(2), 'perdants', (100 * p365 / q).toFixed(0) + '%', R.mort ? 'MORT' : ''].join(' ') }
const dit = (n, R) => console.log(n.padEnd(34), stat(R))
if (import.meta.main) {
  console.log(new Date(t0).toISOString(), N)
  const g2 = run(gros, .5); dit('grosses x2', g2); dit('grosses x3', run(gros, .75)); dit('grosses x4', run(gros, 1))
  const F24 = force(4, 2), f2 = run(F24, .5); dit('force 2/4 x2', f2); dit('force 2/4 x3', run(F24, .75)); dit('force 3/3 x2', run(force(3, 3), .5)); dit('force 3/4 x2', run(force(4, 3), .5)); dit('force achat 2, vente 8 x2', run(force(8, 2), .5))
  for (const [F, s, hi, lo] of [[90, .1, 1, .25], [90, .1, 1, .5], [90, .15, 1, .5], [60, .1, 1, .5], [9999, .1, 1, .5], [90, .1, .75, .5]]) dit(`creux ${F}j ${s} x${4 * hi}/x${4 * lo}`, run(gros, 1, fmDe(creuxDe(g2.T, F, s, hi, lo))))
  for (const [F, s, hi, lo] of [[90, .1, 1, .5], [90, .15, 1, .5], [90, .1, .75, .5]]) dit(`force+creux ${F}j ${s} x${4 * hi}/x${4 * lo}`, run(F24, 1, fmDe(creuxDe(f2.T, F, s, hi, lo))))
  console.log('-- frais doublés / retard 1 h / classement à une autre heure')
  const f = creuxDe(g2.T, 90, .1, 1, .5)
  for (const [n, o] of [['frais x2', { cout: .0012 }], ['retard 1h', { ret: 1 }]]) { dit('grosses x2 ' + n, run(gros, .5, o)); dit('grosses x4 ' + n, run(gros, 1, o)); dit('creux x4/x2 ' + n, run(gros, 1, { ...o, ...fmDe(f) })); dit('force x2 ' + n, run(F24, .5, o)) }
  for (const d of [4, 8, 12, 16, 20]) dit('force x2 classement +' + d + 'h', run(F24, .5, {}, paniers(30, d)))
  for (const j of [10, 20, 40]) dit(`force x2 sur ${j} j`, run(F24, .5, {}, paniers(j)))
  // Hasard : mêmes blocs ×4, décalés dans le temps. Si la vraie règle ne bat pas ces tirages, elle n'apporte que du levier.
  const vrai = run(gros, 1, fmDe(f)).r, tir = []; for (let k = 1; k <= 60; k++) { const z = Math.floor(f.length * k / 61); tir.push(run(gros, 1, fmDe(f.map((_, i) => f[(i + z) % f.length]))).r) }
  tir.sort((a, b) => a - b); console.log('part du temps en x4', (f.filter(v => v === 1).length / f.length).toFixed(2), 'règle', vrai.toExponential(2), 'hasard médian', tir[30].toExponential(2), 'rang', tir.filter(v => v < vrai).length + '/60')
}
