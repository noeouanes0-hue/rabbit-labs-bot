// node etude/financement.mjs grille dossier...   (réglage uniquement)
// node etude/financement.mjs final heuresVente heuresNeutre pourcent dossier...
import { basename } from 'node:path'
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'

const DEP = 1080
const B = { sel: 'vol', k: 20, ls: 4, lsb: 4, ll: 3, llb: 1, cs: .03, cw: 72, cc: 6, hc: 4, lb: 'meneurs7', lk: 3, lp: .25 }

// Prolonger au plus 72 h sans consulter la date de reprise.
function nettoyer(m) {
  for (let j = 0; j < m.c.length; j++) {
    let trou = 0
    for (let i = 1; i < m.t.length; i++) {
      if (m.c[j][i] > 0) { trou = 0; continue }
      if (++trou > 72 || !(m.c[j][i - 1] > 0)) continue
      for (const ch of ['o', 'h', 'l', 'c']) m[ch][j][i] = m.c[j][i - 1]
      m.v[j][i] = m.va[j][i] = m.f[j][i] = 0
    }
  }
}

// Deux jambes de même notionnel, 1x chacune. Répartir les ex aequo
// au seuil pour éviter qu'un ordre alphabétique crée un signal.
function neutre(liste) {
  const k = Math.min(5, Math.floor(liste.length / 2))
  if (!k || liste[0].f === liste.at(-1).f) return []
  const poids = []
  for (let a = 0; a < liste.length;) {
    let b = a + 1
    while (b < liste.length && liste[b].f === liste[a].f) b++
    const w = (Math.max(0, Math.min(b, k) - a) -
      Math.max(0, b - Math.max(a, liste.length - k))) / (b - a)
    if (w) for (let t = a; t < b; t++) poids.push([liste[t].j, w])
    a = b
  }
  const somme = poids.reduce((s, [, w]) => s + Math.max(0, w), 0)
  return poids.map(([j, w]) => [j, w / somme])
}

function paniers(m, i, ids, h) {
  const liste = ids.map(j => {
    let f = 0, publie = false
    for (let t = i - h + 1; t <= i; t++) {
      const taux = m.f[j][t] || 0
      f += taux
      if (taux) publie = true
    }
    return { j, f: f * 24 / h, publie }
  })
  // Taux journalier moyen. Même budget vendeur que B si le panier n'est pas vide.
  const vente = liste.map(({ j, f }) => [j, f <= -.0006 ? 0 : f > 0 ? 1.5 : 1])
  const total = vente.reduce((s, [, w]) => s + w, 0)
  return {
    vente: vente.filter(([, w]) => w).map(([j, w]) => [j, -B.ls * ids.length / B.k * w / total]),
    neutre: neutre(liste.filter(x => x.publie).sort((a, b) => a.f - b.f))
  }
}

// Même calendrier et mêmes signaux que jouer(B). Actualisation des paniers
// au démarrage puis toutes les 8 h, ajustement des quantités chaque heure.
function signaux(x, durees) {
  const { m, P, b, S, my, jb, je, N } = x
  const resultat = []
  let precedent, fonds, pause = 0, vente, achat
  for (let i = DEP; i + 2 < N; i++) {
    if (P[i] !== precedent) {
      precedent = P[i]
      const ids = P[i].vol.slice(0, B.k)
      fonds = Object.fromEntries([...durees].map(h => [h, paniers(m, i, ids, h)]))
      vente = ids.map(j => [j, -B.ls / B.k])
      const leaders = P[i].meneurs7.slice(0, B.lk)
      const part = leaders.length ? B.lp : 0
      achat = leaders.map(j => [j, part / leaders.length])
      for (const j of [jb, je]) if (ids.includes(j)) achat.push([j, (1 - part) / 2])
    }
    if (b[i] / b[i - B.hc] - 1 > B.cs) pause = i + 12
    const court = S[i] < 0 && i >= pause
    const levier = my(i, B.cc) > my(i, B.cw) ? B.ll : B.llb
    const turbo = court ? vente : S[i] > 0 ? achat.map(([j, w]) => [j, w * levier]) : []
    resultat.push({ i, court, turbo, fonds })
  }
  return resultat
}

// Une seule position nette par contrat avant frais et liquidation.
// Comme jouer, le taux de l'heure exécutée intervient uniquement dans le P&L.
function simuler({ m, n }, plan, { filtre, h, part = 0 }, cout) {
  const q = new Float64Array(n), prix = new Float64Array(n), cible = new Float64Array(n)
  let cap = 1, haut = 1, creux = 0
  const actifs = new Set()
  for (const { i, court, turbo, fonds } of plan) {
    const paire = h ? fonds[h].neutre : []
    const p = paire.length || part === 1 ? part : 0
    if (p < 1) for (const [j, w] of filtre && court ? fonds[filtre].vente : turbo) {
      cible[j] += (1 - p) * w
      actifs.add(j)
    }
    if (p) for (const [j, w] of paire) {
      cible[j] += p * w
      actifs.add(j)
    }
    const ref = cap
    let pire = 0, gain = 0, brut = 0
    for (const j of actifs) {
      const o = m.o[j][i + 1], v = o > 0 ? cible[j] * ref / o : 0
      cible[j] = 0
      cap -= Math.abs(v - q[j]) * (o > 0 ? o : prix[j]) * cout
      q[j] = v
      if (!v) { actifs.delete(j); continue }
      prix[j] = m.o[j][i + 2] > 0 ? m.o[j][i + 2] : m.c[j][i + 1]
      const paiement = v * o * (m.f[j][i + 1] || 0)
      pire += v * ((v > 0 ? m.l[j][i + 1] : m.h[j][i + 1]) - o) - paiement
      gain += v * (prix[j] - o) - paiement
      brut += Math.abs(v) * o
    }
    if (cap + pire <= brut * .01 || cap + gain <= .01) return { r: .0001, creux: .9999, mort: true }
    cap += gain
    haut = Math.max(haut, cap)
    creux = Math.max(creux, 1 - cap / haut)
  }
  if (!Number.isFinite(cap)) throw Error('Capital invalide')
  return { r: cap, creux, mort: false }
}

function bilan(R) {
  const med = cle => R.map(x => x[cle]).sort((a, b) => a - b)[6]
  return [med('r'), Math.min(...R.map(x => x.r)), med('creux'), R.filter(x => x.mort).length]
}

function tester(dossier, ventes, paires, parts) {
  const m = charger(dossier)
  nettoyer(m)
  const variantes = { B: {} }
  for (const filtre of ventes) variantes['V' + filtre] = { filtre }
  for (const h of paires) for (const pct of [100, ...parts])
    variantes['N' + h + '_' + pct] = { h, part: pct / 100 }
  const lignes = Object.entries(variantes).flatMap(([nom, c]) =>
    [1, 2].map(f => ({ nom: nom + '/' + f, c, cout: f * .0006, R: [] })))
  let ecart = 0
  for (let d = 0; d < 12; d++) {
    const x = preparer(decaler(m, 2 * d))
    const plan = signaux(x, new Set([...ventes, ...paires]))
    for (const { nom, c, cout, R } of lignes) {
      const r = simuler(x, plan, c, cout)
      if (nom.startsWith('B/')) {
        const ref = jouer(x, { ...B, cout })
        if (Math.abs(ref.r / r.r - 1) > 1e-8 || Math.abs(ref.creux - r.creux) > 1e-8) ecart++
      }
      R.push(r)
    }
  }
  console.log(JSON.stringify({ terrain: basename(dossier), ecart,
    resultats: Object.fromEntries(lignes.map(l => [l.nom, bilan(l.R)])) }))
}

const [mode, ...args] = process.argv.slice(2)
if (mode === 'grille') {
  for (const d of args) tester(d, [24, 72, 168], [24, 72, 168], [10, 30, 50])
} else if (mode === 'final') {
  const [v, h, p, ...dirs] = args
  if (![v, h].every(x => [24, 72, 168].includes(+x)) || ![10, 30, 50].includes(+p)) throw Error('Réglage inconnu')
  for (const d of dirs) tester(d, [+v], [+h], [+p])
} else throw Error('Mode attendu : grille ou final')
