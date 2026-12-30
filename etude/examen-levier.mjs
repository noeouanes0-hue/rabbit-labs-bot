// node etude/examen-levier.mjs <dossier> <module> <numéro> [levier fixe] : examen avec levier et liquidations.
// robot.levier(m, i) est utilisé si aucun levier fixe n'est donné. Extrêmes de l'heure supposés tous défavorables ensemble.
import { resolve } from 'node:path'
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'

export function jouerLevier(m, robot, fixe, { cout = 0.0006, depart = 24 * 45, maintien = 0.005 } = {}) {
  const n = m.c.length, N = m.t.length, q = new Float64Array(n), prix = new Float64Array(n), mois = []
  let cap = 1, haut = 1, creux = 0, base = 1, liquide = false, exposition = 0
  for (let i = depart; i + 2 < N && !liquide; i++) {
    const w = robot.cibler(m, i), L = fixe ?? robot.levier?.(m, i) ?? 1
    if (!(L >= 0 && L <= 10)) throw Error('levier ' + L)
    let brut = 0; for (const x of w) { if (!Number.isFinite(x)) throw Error('poids invalide'); brut += Math.abs(x) }
    if (brut > 1 + 1e-6) throw Error('exposition ' + brut)
    exposition += brut * L
    const ref = cap; let pire = 0, gain = 0, notionnel = 0
    for (let j = 0; j < n; j++) {
      const o = m.o[j][i + 1], cote = o > 0, v = cote ? w[j] * L * ref / o : 0
      cap -= Math.abs(v - q[j]) * (cote ? o : prix[j]) * cout
      q[j] = v
      if (!v) continue
      const fin = m.o[j][i + 2] > 0 ? m.o[j][i + 2] : m.c[j][i + 1], f = v * o * (m.f[j][i + 1] || 0)
      pire += v * ((v > 0 ? m.l[j][i + 1] : m.h[j][i + 1]) - o) - f; gain += v * (fin - o) - f
      notionnel += Math.abs(v) * o; prix[j] = fin
    }
    if (cap + pire <= notionnel * maintien || cap + gain <= 0.01) { cap = 0; liquide = true } else cap += gain
    haut = Math.max(haut, cap); creux = Math.max(creux, 1 - cap / haut)
    if ((i - depart) % 720 === 719 || liquide) { mois.push(cap / base - 1); base = cap }
  }
  return { r: cap - 1, creux, liquide, mois, exposition: exposition / (N - depart) }
}

if (import.meta.main) {
  const [, , dossier, module, num, fixe] = process.argv
  const base = charger(dossier), robot = (await import(resolve(module))).robots[num], R = []
  for (let k = 0; k < 12; k++) { const m = decaler(base, k * 2); robot.preparer?.(m); R.push(jouerLevier(m, robot, fixe === undefined ? undefined : +fixe)) }
  R.sort((a, b) => a.r - b.r)
  const p = x => (100 * x).toFixed(0) + ' %', mois = R.flatMap(x => x.mois).sort((a, b) => a - b)
  console.log(JSON.stringify({ annee: dossier.split('/').filter(Boolean).at(-1), robot: robot.nom, levier: fixe ?? 'adaptatif', mediane: p(R[6].r), pire: p(R[0].r), meilleur: p(R[11].r), gagnants: R.filter(x => x.r > 0).length + '/12', liquides: R.filter(x => x.liquide).length + '/12', creux: p(R[6].creux), exposition: R[6].exposition.toFixed(2), moisGagnants: p(mois.filter(x => x > 0).length / mois.length), pireMois: p(mois[0]), meilleurMois: p(mois.at(-1)) }))
}
