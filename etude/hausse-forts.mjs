import { fileURLToPath } from 'node:url'
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { jouerLevier } from './examen-levier.mjs'
import { robots as baissiers } from './baissier-agite.mjs'

const agite = baissiers[1]
const libre = (m, i) => !agite.cibler(m, i).some(Boolean)

// Dernière clôture de la grille quotidienne (horodatage d'ouverture à 00 UTC).
function selection(m, i, { jours, panier, univers, vente }, exclu = -1) {
  const w = new Float64Array(m.c.length)
  const fin = i - Math.floor(m.t[i] / 3600000) % 24
  const debut = fin - 24 * jours
  const liste = []
  for (let j = 0; j < w.length; j++) {
    const c = m.c[j], v = m.v[j]
    if (j === exclu || !(c[debut] > 0 && c[fin] > 0)) continue
    let volume = 0, variance = 0
    for (let k = debut + 1; k <= fin; k++) {
      volume += v[k]
      variance += (c[k] / c[k - 1] - 1) ** 2
    }
    if (volume > 0 && variance > 0 && Number.isFinite(variance))
      liste.push({ j, volume, variance, force: (c[fin] / c[debut] - 1) / Math.sqrt(variance) })
  }
  liste.sort((a,b) => b.volume - a.volume)
  const actifs = liste.slice(0, univers)
  if (actifs.length < 2 * panier) return w
  actifs.sort((a,b) => b.force - a.force)
  for (const { j } of actifs.slice(0, panier)) w[j] += (1 - vente) / panier
  actifs.sort((a,b) => b.variance - a.variance)
  for (const { j } of actifs.slice(0, panier)) w[j] -= vente / panier
  for (let j = 0; j < w.length; j++) w[j] *= .999999999999
  return w
}

function forts(jours = 7, panier = 12, univers = 60, vente = .4) {
  const params = Object.freeze({ jours, panier, univers, vente })
  return Object.freeze({
    nom: 'Forts ' + Object.values(params).join('/'), famille: 'Force et volatilité', params,
    cibler(m, i) {
      if (i < 720 || !libre(m, i)) return new Float64Array(m.c.length)
      return cotations(m, i, selection(m, i, params))
    }
  })
}
function cotations(m, i, w) {
  let cible = w
  for (let j = 0; j < w.length; j++) {
    if (w[j] && !(m.c[j][i] > 0)) {
      if (cible === w) cible = w.slice()
      cible[j] = 0
    }
  }
  return cible
}
export const robots = Object.freeze([forts(7,12,70), forts(6)])

// Attribution nette au levier testé, vérifiée contre le moteur officiel.
function meilleur(m, robot, L, r) {
  const q = new Float64Array(m.c.length), prix = q.slice(), bilan = q.slice()
  let cap = 1
  for (let i = 1080; i + 2 < m.t.length; i++) {
    const w = robot.cibler(m, i), ref = cap
    let gain = 0
    for (let j = 0; j < w.length; j++) {
      const o = m.o[j][i+1], v = o > 0 ? w[j]*L*ref/o : 0
      const frais = Math.abs(v-q[j]) * (o > 0 ? o : prix[j]) * .0006
      cap -= frais
      bilan[j] -= frais
      q[j] = v
      if (!v) continue
      prix[j] = m.o[j][i+2] > 0 ? m.o[j][i+2] : m.c[j][i+1]
      const g = v*(prix[j]-o) - v*o*(m.f[j][i+1] || 0)
      gain += g
      bilan[j] += g
    }
    cap += gain
  }
  if (Math.abs(bilan.reduce((a,b)=>a+b,0)-r.r) > 1e-8) throw Error('attribution')
  return bilan.indexOf(Math.max(...bilan))
}

if (import.meta.main) {
  const grille = new Map()
  for (const robot of robots) {
    grille.set(robot.nom, robot)
    for (const [k,pas] of [1,2,10,.05].entries()) for (const sens of [-1,1]) {
      const args = Object.values(robot.params)
      args[k] = +(args[k] + sens*pas).toFixed(2)
      const voisin = forts(...args)
      if (!grille.has(voisin.nom)) grille.set(voisin.nom, voisin)
    }
  }
  // Autres points du premier voisinage, autour de 7/12/60/0.4.
  for (const r of [forts(8), forts(7,10), forts(7,14), forts(7,12,50),
    forts(7,12,60,.35), forts(7,12,60,.45)]) grille.set(r.nom, r)
  console.log('Année Robot L Médiane% Minimum% CreuxMax% Liquidations [idem sans meilleur, symboles exclus]')
  const scores = new Map()
  const pct = x => (100*x).toFixed(2)
  for (const an of [2021, 2023, 2025]) {
    const base = charger(fileURLToPath(new URL('./annees/' + an, import.meta.url)))
    const zero = new Float64Array(base.c.length), btc = zero.slice()
    btc[base.symboles.indexOf('BTCUSDT')] = 1
    const repos = Array.from(base.t, (_, i) => i >= 1080 && libre(base, i))
    const marches = Array.from({length:12}, (_, d) => decaler(base, d*2))
    for (const robot of [null, ...grille.values()]) {
      const runs = [[], []]
      for (const [d, m] of marches.entries()) {
        // Cache local du banc uniquement.
        function serie(exclu = -1) {
          let jour, cible
          const poids = []
          for (let i = 1080; i + 2 < m.t.length; i++) {
            if (!repos[i+2*d]) { poids[i] = zero; continue }
            if (!robot) { poids[i] = btc; continue }
            const date = Math.floor(m.t[i]/86400000)
            if (date !== jour) {
              cible = selection(m, i, robot.params, exclu)
              jour = date
            }
            poids[i] = cotations(m, i, cible)
          }
          return { cibler: (_,i) => poids[i] }
        }
        const original = serie()
        for (const L of [1,2]) {
          const r = jouerLevier(m, original, L)
          runs[L-1].push(r)
          if (robots.includes(robot)) {
            const j = meilleur(m, original, L, r)
            r.sans = jouerLevier(m, serie(j), L)
            r.nom = m.symboles[j]
          }
        }
      }
      for (const [l, essais] of runs.entries()) {
        function stats(a) {
          a.sort((x,y) => x.r-y.r)
          return [pct(a[6].r), pct(a[0].r), pct(Math.max(...a.map(x=>x.creux))), a.filter(x=>x.liquide).length]
        }
        const nom = (robot?.nom ?? 'BTC') + ' L' + (l+1)
        const med = essais.sort((a,b) => a.r-b.r)[6].r
        const score = scores.get(nom) ?? { pire: Infinity, somme: 0, creux: 0 }
        score.pire = Math.min(score.pire, med)
        score.somme += med
        score.creux = Math.max(score.creux, ...essais.map(x=>x.creux))
        scores.set(nom, score)
        console.log(an,robot?.nom ?? 'BTC',l+1,...stats(essais),
          ...(robots.includes(robot) ? [...stats(essais.map(x=>x.sans)), [...new Set(essais.map(x=>x.nom))].join(',')] : []))
      }
    }
  }
  console.log('Classement par levier : pire médiane %, moyenne des médianes / creux maximal')
  for (const L of [1,2]) {
    const lignes = [...scores].filter(([n])=>n.endsWith('L'+L))
      .map(([n,s])=>[n,s.pire,s.somme/3/s.creux])
    for (const [n,p,r] of lignes.sort((a,b)=>b[1]-a[1] || b[2]-a[2]))
      console.log(n,pct(p),r.toFixed(2))
  }
}
