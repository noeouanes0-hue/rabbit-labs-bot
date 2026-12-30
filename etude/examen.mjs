// node etude/examen.mjs <dossier> [jours] : même moteur, 20 phases de rééquilibrage ; [jours] = ne juger que les derniers jours.
import { charger, provisoire, rejouer } from './rejeu.mjs'
import { creerPortefeuille } from '../js/portefeuille.js'
const m = charger(process.argv[2]), jours = +process.argv[3] || 0
const res = []
for (let p = 0; p < 120; p += 6) {
  const d = { symboles: m.symboles, t: m.t.subarray(p) }
  for (const c of ['o', 'h', 'l', 'c', 'v', 'va', 'f']) d[c] = m[c].map(x => x.subarray(p))
  const { stats } = rejouer(d, { scores: provisoire, portefeuille: creerPortefeuille({ volCible: 0.8 }), debut: jours ? d.t.length - jours * 24 : 0, essais: 0 })
  res.push([(stats.final / 100 - 100), stats.pireBaisse * 100])
}
const g = res.map(r => r[0]), tri = [...g].sort((a, b) => a - b)
console.log(process.argv[2].split('/').filter(Boolean).at(-1), jours || 'tout', '| gains %', g.map(x => x.toFixed(0)).join(' '))
console.log('médiane', tri[10].toFixed(0) + '%', 'min', tri[0].toFixed(0) + '%', 'max', tri.at(-1).toFixed(0) + '%', 'phases gagnantes', g.filter(x => x > 0).length + '/20', 'pire baisse moyenne', (res.reduce((a, r) => a + r[1], 0) / 20).toFixed(0) + '%')
