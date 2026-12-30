// node etude/tendance-par-coin.mjs
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { charger } from './rejeu.mjs'
import { nettoyer } from './neutre.mjs'
import { preparer, jouer } from './turbo-plus.mjs'

const H = 3600000, frais = .0006, bande = .35, historique = 80 * 24 + 1
const coins = 'BTC ETH SOL XRP BNB DOGE ADA LINK'.split(' ').map(s => s + 'USDT')
const champs = ['o', 'h', 'l', 'c', 'v', 'va', 'f']
const lire = an => charger(join(import.meta.dirname, 'annees', String(an)))

// Chaque année repart à plat. La dernière ouverture sert à valoriser le compte.
// Dès 2022, reprendre à cette ouverture et utiliser le passé pour les indicateurs.
function donnees(an) {
  const courant = lire(an)
  if (an === 2021) {
    nettoyer(courant)
    return courant
  }
  const avant = lire(an - 1)
  const debut = avant.t.at(-1), suite = (debut - courant.t[0]) / H + 1
  assert(Number.isInteger(suite) && suite >= 0 && suite < courant.t.length)
  const t = Float64Array.from({ length: historique + 1 + courant.t.length - suite },
    (_, i) => debut + (i - historique) * H)
  const symboles = [...new Set([...courant.symboles, ...avant.symboles])]
  const m = { t, symboles }
  for (const ch of champs) m[ch] = symboles.map(s => {
    const a = new Float64Array(t.length).fill(NaN)
    const p = avant[ch][avant.symboles.indexOf(s)], c = courant[ch][courant.symboles.indexOf(s)]
    if (p) a.set(p.subarray(-historique - 1))
    if (c) a.set(c.subarray(suite), historique + 1)
    return a
  })
  nettoyer(m)
  return m
}

function poids(c, i) {
  let signal = 0
  for (const jours of [10, 20, 40, 80]) {
    const ancien = c[i - jours * 24]
    if (!(ancien > 0 && c[i] > 0)) return [0, 0]
    signal += Math.sign(c[i] / ancien - 1) / 4
  }
  // Écart-type de 20 rendements quotidiens terminant à cette clôture.
  let somme = 0, carres = 0
  for (let k = i; k > i - 480; k -= 24) {
    const r = c[k] / c[k - 24] - 1
    somme += r
    carres += r * r
  }
  const vol = Math.sqrt(carres / 20 - (somme / 20) ** 2)
  return vol > 0 ? [signal, 1 / vol] : [0, 0]
}

function tendance(m, G, plafond) {
  const q = G.map(() => 0)
  let cap = 1, haut = 1, creux = 0, trades = 0
  for (let h = historique; h + 1 < m.t.length; h++) {
    const ouverture = G.map(j => m.o[j][h])
    if ((m.t[h] / H) % 8 === 0) {
      const p = G.map(j => poids(m.c[j], h - 1))
      // Les signaux faibles ou nuls laissent une partie du budget inutilisée.
      const total = p.reduce((s, [, inv]) => s + inv, 0)
      const cible = p.map(([signal, inv], k) =>
        total ? plafond * cap * signal * inv / total / ouverture[k] : 0)
      const ordre = cible.map((v, k) =>
        v * q[k] > 0 && Math.abs(v - q[k]) < bande * Math.abs(v) ? q[k] : v)
      // Le plafond prime sur la bande. Réduire au prorata si nécessaire,
      // frais compris (borne supérieure du coût de la réduction).
      let brut = 0, cout = 0
      for (const [k, v] of ordre.entries()) {
        brut += Math.abs(v) * ouverture[k]
        cout += frais * Math.abs(v - q[k]) * ouverture[k]
      }
      const facteur = brut > plafond * (cap - cout)
        ? Math.max(0, plafond * (cap - cout - frais * brut) / (brut * (1 - plafond * frais))) : 1
      for (const [k, v] of ordre.entries()) {
        const nouveau = v * facteur
        if (nouveau !== q[k]) trades++
        cap -= frais * Math.abs(nouveau - q[k]) * ouverture[k]
        q[k] = nouveau
      }
      assert(brut * facteur <= plafond * cap + 1e-9)
    }
    // Même valorisation, financement et liquidation horaire que turbo-plus.
    let gain = 0, pire = 0, notionnel = 0
    for (const [k, j] of G.entries()) {
      const v = q[k], o = ouverture[k], financement = v * o * (m.f[j][h] || 0)
      gain += v * (m.o[j][h + 1] - o) - financement
      pire += v * ((v > 0 ? m.l[j][h] : m.h[j][h]) - o) - financement
      notionnel += Math.abs(v) * o
    }
    const mort = cap + pire <= notionnel * .01 || cap + gain <= .01
    cap = mort ? .0001 : cap + gain
    haut = Math.max(haut, cap)
    creux = Math.max(creux, 1 - cap / haut)
    if (mort) return { r: cap, creux, trades, mort }
  }
  return { r: cap, creux, trades, mort: false }
}

function gros(m, G) {
  // jouer commence à la clôture 1080. Décaler aussi les horodatages.
  const k = historique - 1 - 1080
  const base = { symboles: m.symboles, t: m.t.subarray(k) }
  for (const ch of champs) base[ch] = m[ch].map(a => a.subarray(k))
  const x = preparer(base), ordres = []
  for (const p of new Set(x.P.filter(Boolean))) p.g = G
  const { r, creux, mort } = jouer(x, { sel: 'g', k: G.length, cs: .03, cw: 72,
    cc: 6, hc: 4, lb: null, bande, ls: 2, lsb: 2, ll: 1.5, llb: .5, cout: frais, ordres })
  return { r, creux, mort, trades: ordres.length }
}

function annee(an, leviers) {
  const m = donnees(an), G = coins.map(s => m.symboles.indexOf(s))
  for (const j of G) {
    assert(j >= 0)
    for (const ch of ['o', 'h', 'l', 'c']) assert(m[ch][j].subarray(historique).every(v => v > 0),
      an + ' cours manquant ' + m.symboles[j] + ' ' + ch)
  }
  const date = t => new Date(t).toISOString().slice(0, 13)
  return { an, de: date(m.t[historique]), a: date(m.t.at(-1)), gros: gros(m, G),
    ...Object.fromEntries(leviers.map(l => [l, tendance(m, G, l)])) }
}

function lancer(ans, leviers) {
  return Promise.all(ans.map(an => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { an, leviers } })
    w.once('message', resolve)
    w.once('error', reject)
    w.once('exit', code => { if (code) reject(Error('Worker ' + an + ' code ' + code)) })
  })))
}

const produit = (lignes, cle) => lignes.reduce((x, ligne) => x * ligne[cle].r, 1)
function afficher(lignes, cles) {
  for (const ligne of lignes) {
    console.log(ligne.an, ligne.de, '→', ligne.a, 'UTC')
    for (const cle of cles) {
      const { r, creux, trades, mort } = ligne[cle]
      console.log(' ', cle, r.toFixed(6), 'x', (-100 * creux).toFixed(2), '%', trades, 'ordres', mort ? 'LIQUIDATION' : '')
    }
  }
  for (const cle of cles) console.log('Cumul', cle, produit(lignes, cle).toFixed(6))
}

if (!isMainThread) {
  parentPort.postMessage(annee(workerData.an, workerData.leviers))
} else if (import.meta.main) {
  const essai = await lancer([2021, 2022, 2023], [2, 3])
  afficher(essai, [2, 3, 'gros'])
  const meilleur = produit(essai, 3) > produit(essai, 2) ? 3 : 2
  console.log('Plafond figé pour le test', meilleur)
  afficher(await lancer([2024, 2025, 2026], [meilleur]), [meilleur, 'gros'])
}
