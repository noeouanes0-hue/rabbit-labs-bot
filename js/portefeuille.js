// Volatilités annualisées, poids = notionnel signé / fonds propres.
const AN = 365 * 24
const FENETRE = 72

function variance(x, i) {
  let s = 0, n = 0
  for (let k = i; k > 0 && k > i - FENETRE; --k) {
    const r = x[k] / x[k - 1] - 1
    if (Number.isFinite(r)) { s += r * r; n++ }
  }
  return n ? s / n : 0
}

// Second moment du panier aux poids actuels. Régularisation diagonale
// pour limiter la sous-estimation sur les couvertures presque parfaites.
export function risque(m, i, poids) {
  const n = Math.min(i, FENETRE)
  if (!n) return 0
  const panier = new Float64Array(n)
  let diag = 0, total = 0
  for (let j = 0; j < poids.length; j++) {
    if (!poids[j]) continue
    const x = m.c[j]
    for (let a = 0; a < n; a++) {
      const r = poids[j] * (x[i-a] / x[i-a-1] - 1)
      if (Number.isFinite(r)) { panier[a] += r; diag += r*r }
    }
  }
  for (const r of panier) total += r*r
  return Math.sqrt(AN * (0.9 * total + 0.1 * diag) / n)
}

// Cadence en heures sur la grille de m. Neutralité en dollars (1 = nette nulle).
// Bande relative à la cible, stop en fraction du prix moyen d’entrée.
// Le Sharpe est une hypothèse fournie ex ante. Avec les valeurs par défaut,
// la limite Kelly est à 200 % annualisés, au-dessus des cibles étudiées.
export function creerPortefeuille({
  levierMax = 10, volCible = 0.4, plafond = 0.35, neutralite = 1,
  bande = 0, cadence = 120, frein = 0.5, stop = 0,
  fractionKelly = 0.5, sharpeAttendu = 4, inverseVol = false
} = {}) {
  if (![levierMax, volCible, plafond, neutralite, bande, frein, stop, fractionKelly, sharpeAttendu]
    .every(x => Number.isFinite(x) && x >= 0) || neutralite > 1 || frein > 1 ||
    !Number.isInteger(cadence) || cadence < 1) throw new RangeError('Paramètres de risque invalides')

  function cibler(m, i, scores, poids, capital, sommet) {
    const w = new Float64Array(scores.length)
    if (!(capital > 0)) return w
    const baisse = Math.max(0, 1 - capital / Math.max(capital, sommet))
    // Kelly continu : sigma optimale = rendement excédentaire / sigma.
    const cible = Math.min(volCible, fractionKelly * sharpeAttendu) *
      (1 - frein * Math.min(1, baisse / 0.5))
    const miseAJour = i % cadence === 0 || !poids.some(Boolean)
    let longs = 0, courts = 0
    for (let j = 0; j < w.length; j++) {
      if (!Number.isFinite(scores[j]) || !(m.c[j][i] > 0)) continue
      w[j] = miseAJour ? scores[j] / (inverseVol ?
        Math.sqrt(Math.max(1e-6, variance(m.c[j], i))) : 1) : poids[j]
      if (w[j] > 0) longs += w[j]
      else courts -= w[j]
    }
    const brut = longs + courts
    if (!brut || !cible || !levierMax) return w.fill(0)
    if (miseAJour) {
      for (let j = 0; j < w.length; j++) {
        if (w[j]) w[j] *= (1-neutralite)/brut +
          (longs && courts ? neutralite / (2 * (w[j] > 0 ? longs : courts)) : 0)
      }
      const vol = risque(m, i, w)
      if (!vol) return w.fill(0)
      const facteur = Math.min(levierMax, cible / vol)
      for (let j = 0; j < w.length; j++) {
        w[j] *= facteur
        if (Math.abs(w[j]-poids[j]) <= bande*Math.abs(w[j])) w[j] = poids[j]
      }
    }
    // Après arrondi par la bande et plafonnement, réduire le côté en excès.
    longs = courts = 0
    for (let j = 0; j < w.length; j++) {
      w[j] = Math.max(-plafond, Math.min(plafond, w[j]))
      if (w[j] > 0) longs += w[j]
      else courts -= w[j]
    }
    const petit = Math.min(longs, courts)
    const ajustement = neutralite === 1 && (longs || courts) ? petit / Math.max(longs, courts) : 1
    const facteur = Math.min(1, levierMax / (petit + Math.max(longs, courts)*ajustement || 1))
    for (let j = 0; j < w.length; j++) {
      if ((w[j] > 0) === (longs > courts)) w[j] *= ajustement
      w[j] *= facteur
    }
    return w
  }
  return { cibler, risque, stop, levierMax }
}
