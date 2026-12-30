// node etude/portage.mjs <dossier> : acheter la crypto au comptant et vendre le perpétuel du même montant, pour toucher le financement.
// Hypothèses favorables : comptant et perpétuel au même prix, aucun écart. Frais : 0,10 % comptant + 0,06 % perpétuel, à l'entrée et à la sortie.
import { charger } from './rejeu.mjs'
import { preparer } from './turbo-plus.mjs'
import { nettoyer, cibles } from './neutre.mjs'
const m = charger(process.argv[2]); nettoyer(m)
const x = preparer(m), { N } = x, t0 = cibles(x), ans = (N - 1082) / 8766, res = {}
const G = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK'].map(s => m.symboles.indexOf(s + 'USDT')).filter(j => j >= 0)
const F = m.f.map(f => { const a = new Float64Array(N + 1); for (let i = 0; i < N; i++) a[i + 1] = a[i] + (f[i] || 0); return a })
const an = v => Math.round(1000 * ((1 + v) ** (1 / ans) - 1)) / 10
// top : k financements les plus élevés parmi les 20 plus échangées ; sinon les 8 grosses. attente : seulement quand le bot n'a pas de position.
function simuler({ h, seuil, top, attente, part = .8 }, frais = .0016) {
  let cap = 1, haut = 1, dd = 0, tenu = new Map(), temps = 0, tours = 0
  for (let i = 1080; i + 2 < N; i++) {
    let cible = new Map(); const taux = j => (F[j][i + 1] - F[j][i + 1 - h]) / h * 8766
    if (!attente || !t0[i].length) {
      const l = top ? x.P[i].vol.slice(0, 20) : G
      // Entrée au-dessus du seuil, sortie sous zéro : peu d'allers-retours.
      const ok = l.filter(j => m.o[j][i + 1] > 0 && (tenu.has(j) ? taux(j) > 0 : taux(j) > seuil)).sort((a, b) => taux(b) - taux(a)).slice(0, top || 8)
      for (const j of ok) cible.set(j, part / (top || G.length))
    }
    for (const j of new Set([...tenu.keys(), ...cible.keys()])) { const d = Math.abs((cible.get(j) ?? 0) - (tenu.get(j) ?? 0)); if (d) { cap *= 1 - d * frais; tours += d } }
    tenu = cible; temps += tenu.size > 0
    for (const [j, w] of tenu) cap *= 1 + w * (m.f[j][i + 1] || 0)
    haut = Math.max(haut, cap); dd = Math.max(dd, 1 - cap / haut)
  }
  return `${an(cap - 1)}% (chute ${(100 * dd).toFixed(1)}%, actif ${(100 * temps / (N - 1082)).toFixed(0)}%)`
}
for (const h of [72, 168]) for (const seuil of [.05, .1, .2]) res[`8 grosses ${h}h >${seuil * 100}%/an`] = simuler({ h, seuil })
for (const seuil of [.1, .3]) res[`5 meilleures du top 20, 72h >${seuil * 100}%/an`] = simuler({ h: 72, seuil, top: 5 })
res['8 grosses, seulement quand le bot attend'] = simuler({ h: 72, seuil: .1, attente: 1 })
console.log(JSON.stringify(res))
