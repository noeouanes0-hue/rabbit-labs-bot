// node etude/paris-hasard.mjs <dossier> <foule.json> : le même signal décalé dans le temps 60 fois, pour mesurer la part du hasard. Mise de Turbo Max selon la variation sur 7 jours des positions ouvertes du BTC (rang sur 30 jours, donnée vieille d'une heure).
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
const X = [0, 6, 12, 18].map(d => preparer(decaler(m, d))), out = []
const val = []; for (let i = 0; i < n; i++) if (rang[i] === rang[i]) val.push(i)
const a0 = val[0], long = val.at(-1) - a0 + 1
for (let k = 0; k <= 60; k++) {
  const dec = k ? Math.round(k * long / 61) : 0
  const fm = t => { const i = Math.round((t - t0) / H); if (i < a0 || i >= a0 + long) return 1; return rang[a0 + (i - a0 + dec) % long] < .2 ? 1.5 : 1 }
  out.push(med(X.map(x => jouer(x, { sel: 'vol', k: 20, ls: 4, lsb: 4, ll: 3, llb: 1, cs: .03, cw: 72, cc: 6, hc: 4, lb: 'meneurs7', lk: 3, lp: .25, bande: .35, fm }).r)))
}
console.log(JSON.stringify(out))
