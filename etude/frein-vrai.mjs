// node etude/frein-vrai.mjs <dossier> : « renfort dans le creux » rejoué dans le vrai moteur (frais, financement, liquidation, bande).
// Mise ×hi quand la version ×2 est à plus de s sous son plus haut des F derniers jours, sinon ×2. Signal connu avant l'ordre.
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
import { nettoyer } from './neutre.mjs'
const m = charger(process.argv[2]), res = {}, med = l => [...l].sort((a, b) => a - b)[l.length >> 1]; nettoyer(m)
const G = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK'].map(s => m.symboles.indexOf(s + 'USDT')).filter(j => j >= 0)
for (let d = 0; d < 6; d++) {
  const x = preparer(decaler(m, 4 * d)); for (const p of new Set(x.P.filter(Boolean))) p.g = G
  const base = (f, o = {}) => ({ sel: 'g', k: G.length, cs: .03, cw: 72, cc: 6, hc: 4, lb: null, bande: .35, ls: 4 * f, lsb: 4 * f, ll: 3 * f, llb: f, ...o })
  const T = [], t0 = x.m.t[1080] + 3600000; jouer(x, base(.5, { trace: T }))
  const note = (k, c) => { const t = [], r = jouer(x, { ...c, trace: t }), o = res[k] ??= { r: [], dd: [], mort: 0, dep: [] }; o.r.push(r.r); o.dd.push(r.creux); o.mort += r.mort; for (let a = 0; a + 2160 < x.N - 1082; a += 168) o.dep.push((t[a + 2160] ?? .0001) / (t[a] ?? 1)) }
  for (const f of [.5, .75, 1]) note(`fixe x${4 * f}`, base(f))
  for (const F of [30, 60, 90, 9999]) for (const s of [.05, .1, .15, .2]) for (const [hi, lo] of [[1, .5], [.75, .5], [1, .25]]) {
    // plus haut glissant sur F jours de la version ×2, revu toutes les 8 h
    const f = new Float64Array(T.length + 1).fill(lo)
    for (let k = 8; k <= T.length; k++) f[k] = k % 8 ? f[k - 1] : (() => { let h = 1; for (let q = Math.max(0, k - F * 24); q < k; q++) h = q === Math.max(0, k - F * 24) ? T[q] : Math.max(h, T[q]); return 1 - T[k - 1] / h > s ? hi : lo })()
    note(`creux ${s} sur ${F}j x${4 * hi}/x${4 * lo}`, base(1, { fm: t => f[Math.max(0, Math.round((t - t0) / 3600000))] ?? lo }))
  }
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, o]) => [k, [med(o.r), Math.min(...o.r), med(o.dd), o.mort, o.dep.length ? Math.min(...o.dep) : 1, o.dep.filter(v => v < 1).length / (o.dep.length || 1)]]))))
