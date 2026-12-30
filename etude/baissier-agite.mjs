import { fileURLToPath } from 'node:url'
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { jouerLevier } from './examen-levier.mjs'
import { robots as garde } from './baissier-garde.mjs'

// Garde de volatilité et horizon de référence inchangés. Décision à chaque clôture.
function agite(panier, volume, lissage = 24) {
  return Object.freeze({
    nom: 'Agité ' + [panier, volume, lissage].join('/'), famille: 'Baissier',
    params: Object.freeze({ panier, volume, lissage }),
    cibler(m, i) {
      const w = new Float64Array(m.c.length)
      const b = m.c[m.symboles.indexOf('BTCUSDT')]
      if (!b || i < 720) return w
      let recent = 0, variance = 0
      for (let k = 0; k < lissage; k++) recent += b[i - k] / lissage
      if (!(recent > 0 && recent < b[i - 720])) return w
      for (let k = i - 71; k <= i; k++) variance += (b[k] / b[k - 1] - 1) ** 2
      if (!(variance / 3 <= .025 ** 2)) return w

      const ids = [], score = new Float64Array(w.length)
      for (let j = 0; j < w.length; j++) {
        const v = m.v[j]
        if (!(v[i] > 0 && v[i - volume] > 0)) continue
        for (let k = i - volume + 1; k <= i; k++) score[j] += v[k]
        if (score[j] > 0) ids.push(j)
      }
      ids.sort((x, y) => score[y] - score[x])
      for (const j of ids.slice(0, panier)) w[j] = -.999999999999 / panier
      return w
    }
  })
}
export const robots = Object.freeze([agite(12, 6), agite(12, 18)])

const depart = 45 * 24, cout = .0006
// Reconstitue les ordres du moteur, y compris les ajustements de taille.
// Pour une séance isolée, forcer aussi la sortie au dernier prix marqué.
function ordres(m, poids, L, debut, fin, fermer) {
  const q = new Float64Array(m.c.length), prix = q.slice()
  const entree = fermer ? null : q.slice(), bilan = fermer ? null : q.slice()
  let sorties = 0, rapides = 0, positives = 0
  let cap = 1, rotation = 0, changements = 0, lignes = 0, heures = 0
  for (let i = debut; i < fin; i++) {
    const ref = cap
    let gain = 0, pire = 0, brut = 0
    for (let j = 0; j < q.length; j++) {
      const o = m.o[j][i + 1]
      const v = o > 0 ? poids[i][j] * L * ref / o : 0
      const d = Math.abs(v - q[j]) * (o > 0 ? o : prix[j])
      if (d > 1e-12) lignes++
      if (!!v !== !!q[j]) changements++
      rotation += d / ref
      cap -= d * cout
      if (!fermer) {
        if (v && !q[j]) { entree[j] = i; bilan[j] = 0 }
        bilan[j] -= d * cout
        if (!v && q[j]) {
          sorties++
          if (i - entree[j] <= 24) {
            rapides++
            if (bilan[j] > 0) positives++
          }
        }
      }
      q[j] = v
      if (!v) continue
      const p = prix[j] = m.o[j][i + 2] > 0 ? m.o[j][i + 2] : m.c[j][i + 1]
      const f = v * o * (m.f[j][i + 1] || 0)
      gain += v * (p - o) - f
      if (!fermer) bilan[j] += v * (p - o) - f
      pire += v * ((v > 0 ? m.l[j][i + 1] : m.h[j][i + 1]) - o) - f
      brut += Math.abs(v) * o
    }
    heures++
    if (cap + pire <= brut * .005 || cap + gain <= .01) { cap = 0; break }
    cap += gain
  }
  if (fermer) for (let j = 0; j < q.length; j++) cap -= Math.abs(q[j]) * prix[j] * cout
  const jour = heures / 24
  return { r: cap - 1, sorties, rapides, positives, rotation: rotation / jour, changements: changements / jour, lignes: lignes / jour }
}

function mesurer(m, poids, L, detail) {
  const fin = m.t.length - 2
  const r = jouerLevier(m, { cibler: (_, i) => poids[i] }, L, { cout, depart })
  if (!detail) return r
  const flux = ordres(m, poids, L, depart, fin, false)
  if (Math.abs(flux.r - r.r) > 1e-10) throw Error('Écart avec jouerLevier')
  let actives = 0, gains = 0, somme = 0
  for (let i = depart; i + 4 <= fin; i++) {
    if (!poids[i].some(Boolean)) continue
    const seance = ordres(m, poids, L, i, i + 4, true)
    actives++
    gains += +(seance.r > 0)
    somme += seance.r
  }
  return { ...r, ...flux, actives, gains, somme, possibles: fin - depart - 3 }
}

if (import.meta.main) {
  const voisins = robots.flatMap(({ params: { volume: h } }) => [
    agite(10, h), agite(14, h), agite(12, h - 2), agite(12, h + 2),
    agite(12, h, 20), agite(12, h, 28)
  ])
  const decalages = Array.from({ length: 12 }, (_, k) => 2 * k)
  const pct = x => (100 * x).toFixed(2)
  const moyenne = (runs, cle) => runs.reduce((s, r) => s + r[cle], 0) / runs.length
  console.log('Année Robot L Méd% Min% CreuxMax% Liq [Entrées+sorties/j Ordres/j Notionnel/j Actives% Gagnantes% Net4h% Sorties≤24h% DontGagnantes%]')
  for (const an of [2024, 2025, 2026]) {
    const base = charger(fileURLToPath(new URL('./annees/' + an, import.meta.url)))
    const marches = decalages.map(k => decaler(base, k))
    for (const robot of [garde[0], ...robots, ...voisins]) {
      const detail = !voisins.includes(robot)
      const resultats = [[], []]
      // L'heure absolue n'intervient que chez Garde. Réutilisation locale au banc.
      const cache = new Map()
      for (const [d, m] of marches.entries()) {
        const k = decalages[d], phase = robot === garde[0] ? k % 8 : 0
        if (!cache.has(phase)) cache.set(phase, [])
        const serie = cache.get(phase), poids = []
        for (let i = depart; i + 2 < m.t.length; i++) {
          poids[i] = serie[i + k] ??= robot.cibler(m, i)
        }
        for (const L of [2, 3]) resultats[L - 2].push(mesurer(m, poids, L, detail))
      }
      for (const [idx, runs] of resultats.entries()) {
        runs.sort((a, b) => a.r - b.r)
        const ligne = [an, robot.nom, idx + 2, pct(runs[6].r), pct(runs[0].r),
          pct(Math.max(...runs.map(r => r.creux))), runs.filter(r => r.liquide).length]
        if (detail) {
          const actifs = moyenne(runs, 'actives')
          ligne.push(...['changements', 'lignes', 'rotation'].map(c => moyenne(runs, c).toFixed(2)),
            pct(actifs / moyenne(runs, 'possibles')), pct(moyenne(runs, 'gains') / actifs),
            (100 * moyenne(runs, 'somme') / actifs).toFixed(3),
            pct(moyenne(runs, 'rapides') / moyenne(runs, 'sorties')),
            pct(moyenne(runs, 'positives') / moyenne(runs, 'rapides')))
        }
        console.log(...ligne)
      }
    }
  }
}
