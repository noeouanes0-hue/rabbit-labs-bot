// node etude/concours.mjs <dossier> <module> <numéro> [décalages=12] : examen indépendant d'un robot { cibler(m, i), preparer?(m) }.
// Le signal de la clôture i est exécuté à l'ouverture i+1. Frais sur le notionnel échangé, financement inclus, sans levier.
import { resolve } from 'node:path'
import { charger } from './rejeu.mjs'

export function jouer(m, robot, { cout = 0.0006, depart = 24 * 45 } = {}) {
  const n = m.c.length, N = m.t.length, q = new Float64Array(n), prix = new Float64Array(n), parJeton = new Float64Array(n)
  const heures = new Float64Array(N)
  let cap = 1, haut = 1, creux = 0, echange = 0, frais = 0
  for (let i = depart; i + 2 < N && cap > 0.02; i++) {
    const w = robot.cibler(m, i)
    let brut = 0
    for (let j = 0; j < n; j++) { if (!Number.isFinite(w[j])) throw Error('poids invalide'); brut += Math.abs(w[j]) }
    if (brut > 1 + 1e-6) throw Error('exposition ' + brut)
    const avant = cap, base = cap
    for (let j = 0; j < n; j++) {
      const o = m.o[j][i + 1]
      const cote = o > 0
      const voulu = cote ? w[j] * base / o : 0, d = Math.abs(voulu - q[j]) * (cote ? o : prix[j])
      if (d > 1e-12) { cap -= d * cout; parJeton[j] -= d * cout; frais += d * cout; echange += d / base }
      q[j] = voulu
      if (!q[j]) continue
      const fin = m.o[j][i + 2] > 0 ? m.o[j][i + 2] : m.c[j][i + 1]
      const g = q[j] * (fin - o) - q[j] * o * (m.f[j][i + 1] || 0)
      cap += g; parJeton[j] += g; prix[j] = fin
    }
    cap = Math.max(cap, 0)
    heures[i] = cap > 0 ? Math.log(cap / avant) : -4
    haut = Math.max(haut, cap); creux = Math.max(creux, 1 - cap / haut)
  }
  return { r: cap - 1, creux, echangeJour: echange / ((N - depart) / 24), frais, heures, parJeton, depart }
}
// Décale les cours de k heures sans décaler l'horloge : change l'heure de décision, que le robot soit calé sur l'indice ou sur m.t.
// Ne convient donc pas aux robots fondés sur une heure ou un jour précis.
export const decaler = (m, k) => ({ ...m, t: m.t.subarray(0, m.t.length - k), ...Object.fromEntries(['o', 'h', 'l', 'c', 'v', 'va', 'f'].map(x => [x, m[x].map(y => y.subarray(k))])) })

if (import.meta.main) {
  const [, , dossier, module, num, nb = 12] = process.argv
  const base = charger(dossier), { robots } = await import(resolve(module)), robot = robots[num]
  const R = []
  for (let k = 0; k < nb; k++) { const m = decaler(base, Math.round(k * 24 / nb)); robot.preparer?.(m); R.push(jouer(m, robot)) }
  const tri = R.map(x => x.r).sort((a, b) => a - b), med = R.find(x => x.r === tri[tri.length >> 1])
  const L = med.heures.length - med.depart, somme = (a, b) => med.heures.slice(a, b).reduce((x, y) => x + y, 0)
  const blocs = Array.from({ length: 6 }, (_, b) => Math.expm1(somme(med.depart + Math.floor(b * L / 6), med.depart + Math.floor((b + 1) * L / 6))))
  const p = x => (100 * x).toFixed(1) + ' %'
  console.log(JSON.stringify({ robot: robot.nom, mediane: p(tri[tri.length >> 1]), pire: p(tri[0]), meilleur: p(tri.at(-1)), departsGagnants: tri.filter(x => x > 0).length + '/' + nb,
    creux: p(med.creux), echangeJour: med.echangeJour.toFixed(2), frais: p(med.frais), sansMeilleurJeton: p(med.r - Math.max(...med.parJeton)), blocs: blocs.map(p).join(' ') }))
}
