// node etude/force-relative.mjs
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { charger } from './rejeu.mjs'
import { nettoyer } from './neutre.mjs'
import { preparer, jouer } from './turbo-plus.mjs'

const noms = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK']
const grille = [14, 30].flatMap(jours => [2, 3].flatMap(achat =>
  [3, 4].map(vente => ({ jours, achat, vente }))))
const cle = c => c.jours + 'j A' + c.achat + ' V' + c.vente
const dep = 1080 // première décision de jouer()
const date = ms => new Date(ms).toISOString().slice(0, 13) + 'h'

// Une entrée distincte par heure, car les P de preparer() sont partagés sur 8 h.
// Le premier classement utilise la dernière clôture de minuit UTC déjà connue.
function paniers(x, ids, jours) {
  const { m, N } = x
  const P = []
  let dernier
  for (let i = dep; i + 2 < N; i++) {
    const reste = (m.t[i] / 3600000 + 1) % 24
    if (!dernier || reste === 0) {
      const fin = i - reste, debut = fin - jours * 24
      const scores = ids.map(j => {
        const c = m.c[j]
        assert(c[fin] > 0 && c[debut] > 0, m.symboles[j] + ' absent au ' + date(m.t[fin]))
        return { j, ratio: c[fin] / c[debut] }
      })
      const faibles = scores.sort((a, b) => a.ratio - b.ratio).map(a => a.j)
      dernier = { faibles, fortes: [...faibles].reverse() }
    }
    P[i] = dernier
  }
  return P
}

function annee(an, choix) {
  const m = charger(fileURLToPath(new URL('./annees/' + an, import.meta.url)))
  nettoyer(m)
  const x = preparer(m)
  const ids = noms.map(s => m.symboles.indexOf(s + 'USDT'))
  assert(ids.every(j => j >= 0))
  const commun = { cs: .03, cw: 72, cc: 6, hc: 4, bande: .35, cout: .0006 }
  function simuler(P, selection, levier) {
    const ordres = [], f = levier / 4
    const { r, creux, mort } = jouer({ ...x, P }, {
      ...commun, ...selection, ls: 4*f, lsb: 4*f, ll: 3*f, llb: f, ordres
    })
    assert(Number.isFinite(r) && Number.isFinite(creux))
    return { r, creux, mort, trades: ordres.length }
  }
  const ref = simuler(x.P.map(() => ({ g: ids })), { sel: 'g', k: ids.length, lb: null }, 2)
  const cache = new Map()
  function tester(c, levier) {
    if (!cache.has(c.jours)) cache.set(c.jours, paniers(x, ids, c.jours))
    return simuler(cache.get(c.jours), {
      sel: 'faibles', k: c.vente, lb: 'fortes', lk: c.achat, lp: 1
    }, levier)
  }
  const dates = date(m.t[dep + 1]) + ' → ' + date(m.t[x.N - 1])
  if (choix) return { an, dates, ref, x2: tester(choix, 2), x3: tester(choix, 3) }
  // Conserver le moteur en mémoire jusqu'au choix collectif sur les trois années.
  parentPort.once('message', c => parentPort.postMessage(tester(c, 3)))
  return { an, dates, ref, essais: grille.map(c => tester(c, 2)) }
}

function lancer(an, choix) {
  const w = new Worker(new URL(import.meta.url), { workerData: { an, choix } })
  function lire() {
    return new Promise((resolve, reject) => {
      w.once('error', reject)
      w.once('message', resolve)
    })
  }
  const resultat = lire()
  return { resultat, tripler(c) { const suite = lire(); w.postMessage(c); return suite } }
}

function afficher(lignes) {
  const fmt = t => '×' + t.r.toFixed(4) + ' / −' + (100*t.creux).toFixed(2) + '% / ' +
    t.trades + (t.mort ? ' LIQUIDÉ' : '')
  console.log('UTC | gros x2 | force x2 | force x3 (multiple / pire baisse / ordres)')
  for (const t of lignes) console.log([t.an, t.dates, fmt(t.ref), fmt(t.x2), fmt(t.x3)].join(' | '))
  for (const k of ['ref', 'x2', 'x3'])
    console.log(k, 'produit des multiples', lignes.reduce((p, t) => p*t[k].r, 1).toFixed(5))
}

if (!isMainThread) {
  parentPort.postMessage(annee(workerData.an, workerData.choix))
} else if (import.meta.main) {
  const workers = [2021, 2022, 2023].map(an => lancer(an))
  const train = await Promise.all(workers.map(w => w.resultat))
  const classement = grille.map((c, i) => ({
    c, i, produit: train.reduce((p, t) => p*t.essais[i].r, 1)
  })).sort((a, b) => b.produit - a.produit)
  console.log('Réglage x2 sur 2021–2023, produit décroissant')
  for (const e of classement) console.log(cle(e.c), e.produit.toFixed(5))
  const { c, i } = classement[0]
  console.log('Choix figé pour les deux leviers', cle(c))
  await Promise.all(workers.map(async (w, j) => {
    train[j].x2 = train[j].essais[i]
    train[j].x3 = await w.tripler(c)
  }))
  afficher(train)
  console.log('Hors échantillon 2024–2026')
  afficher(await Promise.all([2024, 2025, 2026].map(an => lancer(an, c).resultat)))
}
