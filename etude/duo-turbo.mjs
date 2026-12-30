// node etude/duo-turbo.mjs <dossier année> : « Deux Sens » avec leviers plus forts, fixes ou adaptés à la volatilité.
// 12 départs décalés, exécution à l'ouverture suivante, frais 0,06 %, financement et liquidation compte entier (extrêmes horaires défavorables ensemble).
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { robots as gardes } from './baissier-garde.mjs'
import { robots as majeurs } from './hausse-majeurs.mjs'
const borne = (x, a, b) => Math.min(b, Math.max(a, x))
// levier(sens, volJour du BTC sur 72 h, repli du compte depuis son sommet)
export const regles = {
  'actuel 2/1': s => s < 0 ? 2 : 1,
  '2/2': () => 2, '3/1': s => s < 0 ? 3 : 1, '3/2': s => s < 0 ? 3 : 2, '3/3': () => 3, '4/2': s => s < 0 ? 4 : 2, '4/3': s => s < 0 ? 4 : 3, '5/3': s => s < 0 ? 5 : 3,
}
for (const c of [3, 4, 5, 6, 8]) for (const max of [3, 4, 5]) regles[`vol ${c}% max${max}`] = (s, v) => borne(c / 100 / v, 1, max)
for (const [a, b] of [[4, 3], [5, 4], [6, 5]]) for (const max of [4, 5]) regles[`vol v${a} a${b} max${max}`] = (s, v) => borne((s < 0 ? a : b) / 100 / v, 1, max)
for (const [a, b] of [[3, 2], [4, 3], [5, 3]]) for (const r of [.2, .3]) regles[`${a}/${b} frein ${r * 100}%`] = (s, v, d) => d > r ? (s < 0 ? 2 : 1) : s < 0 ? a : b
function jouer(m, W, V, regle, depart = 1080, cout = .0006) {
  const n = m.c.length, N = m.t.length, q = new Float64Array(n), prix = new Float64Array(n), sem = []
  let cap = 1, haut = 1, creux = 0, base = 1, mort = false, L = 0, sens = 0, jour = 0
  for (let i = depart; i + 2 < N; i++) {
    const { ids, w, s } = W[i]
    // Levier fixé au changement de sens puis revu une fois par jour : moins de frais.
    if (s !== sens || i - jour >= 24) { L = s ? regle(s, V[i], 1 - cap / haut) : 0; sens = s; jour = i }
    const cible = new Float64Array(n); for (const [k, j] of ids.entries()) cible[j] = w[k] * L
    const ref = cap; let pire = 0, gain = 0, not = 0
    for (let j = 0; j < n; j++) {
      if (!cible[j] && !q[j]) continue
      const o = m.o[j][i + 1], cote = o > 0, v = cote ? cible[j] * ref / o : 0
      cap -= Math.abs(v - q[j]) * (cote ? o : prix[j]) * cout; q[j] = v; if (!v) continue
      const fin = m.o[j][i + 2] > 0 ? m.o[j][i + 2] : m.c[j][i + 1], f = v * o * (m.f[j][i + 1] || 0)
      pire += v * ((v > 0 ? m.l[j][i + 1] : m.h[j][i + 1]) - o) - f; gain += v * (fin - o) - f; not += Math.abs(v) * o; prix[j] = fin
    }
    if (cap + pire <= not * .01 || cap + gain <= .01) { cap = .0001; mort = true } else cap += gain
    haut = Math.max(haut, cap); creux = Math.max(creux, 1 - cap / haut)
    if ((i - depart) % 168 === 167 || mort) { sem.push(cap / base - 1); base = cap }
    if (mort) break
  }
  return { r: cap, creux, mort, sem }
}
const base = charger(process.argv[2]), marches = []
for (let d = 0; d < 12; d++) {
  const m = decaler(base, 2 * d), b = m.c[m.symboles.indexOf('BTCUSDT')], W = [], V = []
  for (let i = 1080; i + 2 < m.t.length; i++) {
    let w = gardes[0].cibler(m, i), s = w.some(x => x) ? -1 : 0
    if (!s) { w = majeurs[0].cibler(m, i); s = w.some(x => x) ? 1 : 0 }
    const ids = []; for (let j = 0; j < w.length; j++) if (w[j]) ids.push(j)
    let v = 0; for (let k = i - 71; k <= i; k++) v += (b[k] / b[k - 1] - 1) ** 2
    W[i] = { ids, w: ids.map(j => w[j]), s }; V[i] = Math.sqrt(v / 3)
  }
  marches.push({ m, W, V })
}
const med = l => l.sort((a, b) => a - b)[l.length >> 1], out = {}
for (const [nom, f] of Object.entries(regles)) {
  const R = marches.map(x => jouer(x.m, x.W, x.V, f)), sem = R.flatMap(x => x.sem)
  out[nom] = { x: med(R.map(x => x.r)), min: Math.min(...R.map(x => x.r)), dd: med(R.map(x => x.creux)), mort: R.filter(x => x.mort).length, sg: sem.filter(x => x > 0).length / sem.length, s90: sem.sort((a, b) => a - b)[Math.floor(sem.length * .9)], s10: sem[Math.floor(sem.length * .1)] }
}
const w = marches[0].W.filter(Boolean)
console.log(JSON.stringify({ an: process.argv[2].split('/').at(-1), repos: w.filter(x => !x.s).length / w.length, out }))
