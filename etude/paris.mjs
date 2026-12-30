// node etude/paris.mjs <dossier> <foule.json> : mise de Turbo Max selon la variation sur 7 jours des positions ouvertes du BTC (rang sur 30 jours, donnée vieille d'une heure).
import { readFileSync } from 'node:fs'
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
import { nettoyer } from './neutre.mjs'
const [, , dossier, fic] = process.argv, m = charger(dossier), O = JSON.parse(readFileSync(fic)), H = 3600000, res = {}, med = l => l.sort((a, b) => a - b)[l.length >> 1]
nettoyer(m)
const t0 = m.t[0], n = m.t.length + 1, v = new Float64Array(n + 720).fill(NaN), rang = new Float64Array(n).fill(NaN)
const oi = t => O[t]?.[0] > 0 ? O[t][0] : NaN
for (let i = 0; i < n + 720; i++) { const t = t0 + (i - 720 - 1) * H; v[i] = Math.log(oi(t) / oi(t - 168 * H)) }
for (let i = 0; i < n; i++) { let c = 0, b = 0; const z = v[i + 720]; if (!(z === z)) continue; for (let k = i; k < i + 720; k++) if (v[k] === v[k]) { c++; if (v[k] < z) b++ } if (c > 300) rang[i] = b / c }
const L = { actuel: null, 'x.75': [2, .75, 0, 1], 'x1.5': [-1, 1.5, 0, 1] }
for (const s of [.7, .8, .9]) for (const [h, l] of [[.5, 1], [0, 1], [1, 1.5], [.5, 1.5]]) L[`${s} haut${h} bas${l}`] = [s, h, 1 - s, l]
// SEUL=1 : couples mise normale / mise quand les paris se vident.
if (process.env.SEUL) { for (const k in L) if (k !== 'actuel' && k !== 'x1.5') delete L[k]; for (const [a, b] of [[1, 1.5], [1, 2], [1.25, 1.75], [1.25, 2], [1.5, 2], [1.5, 2.5], [1.5, 1]]) L[`mise ${a}/${b}`] = [.8, a, .2, b, a] }
for (let d = 0; d < 8; d++) {
  const x = preparer(decaler(m, 3 * d))
  for (const k in L) for (const [suf, cout] of [['', .0006], ['|2', .0012]]) {
    const q = L[k], T = [], fm = q && (k === 'x.75' ? () => .75 : k === 'x1.5' ? () => 1.5 : t => { const z = rang[Math.round((t - t0) / H)]; return z > q[0] ? q[1] : z < q[2] ? q[3] : q[4] ?? 1 })
    const r = jouer(x, { sel: 'vol', k: 20, ls: 4, lsb: 4, ll: 3, llb: 1, cs: .03, cw: 72, cc: 6, hc: 4, lb: 'meneurs7', lk: 3, lp: .25, bande: .35, cout, fm, trace: T })
    const w = [0, 0, 0, []]; for (let a = 0; a + 1440 < x.N - 1082 && T[a] > .001; a += 24) { w[0]++; for (let h = 1; h <= 1440; h++) { const g = (T[a + h] ?? .0001) / T[a]; if (g >= 2) { w[1]++; w[3].push(h / 24); break } if (g <= .5) { w[2]++; break } } }
    ;(res[k + suf] ??= []).push({ ...r, w })
  }
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, l]) => [k, { r: med(l.map(a => a.r)), min: Math.min(...l.map(a => a.r)), dd: med(l.map(a => a.creux)), mort: l.filter(a => a.mort).length, v: { 2: [0, 1, 2].map(z => l.reduce((s, a) => s + a.w[z], 0)).concat([l.flatMap(a => a.w[3])]) } }]))))
