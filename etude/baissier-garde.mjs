import { fileURLToPath } from 'node:url'
import { charger } from './rejeu.mjs'

const panier = 20 // univers du Baissier 30 d'origine
function garde(jours = 30, heures = 72, plafond = 0.025, cadence = 6) {
  const params = Object.freeze({ jours, heures, plafond, cadence })
  return Object.freeze({
    nom: 'Baissier 30 garde ' + cadence + ' h', famille: 'Baissier', params,
    cibler(m, i) {
      const w = new Float64Array(m.c.length)
      if (i < 0) return w
      // Dernière clôture de décision. Le moteur exécute à l'ouverture suivante.
      const a = i - (m.t[i] / 3600000 + 1) % cadence
      const btc = m.c[m.symboles.indexOf('BTCUSDT')]
      if (!btc || a < Math.max(jours * 24, heures, 24) || !(btc[a] > 0 && btc[a] < btc[a - jours * 24])) return w

      let somme = 0
      for (let k = a - heures + 1; k <= a; k++) somme += (btc[k] / btc[k - 1] - 1) ** 2
      if (!(somme * 24 / heures <= plafond ** 2)) return w

      const volume = new Float64Array(w.length), ids = []
      for (let j = 0; j < w.length; j++) {
        const v = m.v[j]
        if (!(v[a] > 0 && v[a - 24] > 0)) continue
        for (let k = a - 23; k <= a; k++) volume[j] += v[k]
        if (volume[j] > 0) ids.push(j)
      }
      ids.sort((x, y) => volume[y] - volume[x])
      for (const j of ids.slice(0, panier)) {
        if (m.v[j][i] > 0) w[j] = -0.999999999999 / panier
      }
      return w
    }
  })
}

export const robots = Object.freeze([garde(30, 72, .025, 8), garde(30, 72, .025, 12)])

if (import.meta.main) {
  const { jouer, decaler } = await import('./concours.mjs')
  const bases = [2024, 2025, 2026].map(an => charger(fileURLToPath(new URL('./annees/' + an, import.meta.url))))
  const pct = x => +(100 * x).toFixed(2)
  function bilan(base, robot, stress) {
    const runs = Array.from({ length: 12 }, (_, k) => {
      const m = decaler(base, 2 * k)
      const r = jouer(m, robot)
      if (stress) {
        const j = r.parJeton.indexOf(Math.max(...r.parJeton))
        const sans = { cibler(m, i) {
          const w = robot.cibler(m, i)
          w[j] = 0
          return w
        } }
        r.sans = jouer(m, sans).r
        r.double = jouer(m, robot, { cout: 0.0012 }).r
        r.contribution = r.r - r.parJeton[j]
        r.jeton = m.symboles[j]
      }
      return r
    }).sort((a, b) => a.r - b.r)
    const med = runs[6]
    const tri = cle => runs.map(x => x[cle]).sort((a, b) => a - b)
    if (stress) console.log('r, creux, pire, creux max, double (méd/min), sans (méd/min), jeton méd, soustraction concours, frais',
      ...[med.r, med.creux, runs[0].r, tri('creux')[11], tri('double')[6], tri('double')[0], tri('sans')[6], tri('sans')[0]].map(pct),
      med.jeton, pct(med.contribution), pct(med.frais))
    return med
  }
  const voisins = [4, 6].map(c => garde(30, 72, .025, c))
  for (const c of [6, 8, 12]) voisins.push(
    ...[27, 29, 31, 33].map(d => garde(d, 72, .025, c)),
    ...[48, 60, 84, 96].map(h => garde(30, h, .025, c)),
    ...[.0225, .024, .026, .0275].map(p => garde(30, 72, p, c)),
  )
  const classement = [...robots, ...voisins].map(robot => {
    if (robots.includes(robot)) console.log(robot.nom)
    const ans = bases.map(m => bilan(m, robot, robots.includes(robot)))
    const pire = Math.min(...ans.map(x => x.r))
    const ratio = ans.reduce((s, x) => s + x.r, 0) / 3 / Math.max(...ans.map(x => x.creux))
    return { params: Object.values(robot.params).join('/'), ans: ans.map(x => pct(x.r)), pire, ratio }
  }).sort((a, b) => b.pire - a.pire || b.ratio - a.ratio)
  for (const x of classement) console.log(x.params, ...x.ans, pct(x.pire), x.ratio.toFixed(2))
}
