// Moteur « Baissier Garde » : même règle que robots[0] de etude/baissier-garde.mjs.
// Vendre quand BTC a baissé sur 30 jours et que sa volatilité journalière sur 72 h reste contenue.
export const PERIODE = 8 * 3600000
export const SEUIL = 0.025
export const limite = (ms, periode = PERIODE) => Math.floor(ms / periode) * periode

// clotures : clôtures horaires de BTC, la dernière finissant à l'heure de décision.
export function evaluer(clotures) {
  const n = clotures.length - 1
  if (n < 720) throw new RangeError('Il faut 721 clôtures horaires')
  let somme = 0
  for (let k = n - 71; k <= n; k++) somme += (clotures[k] / clotures[k - 1] - 1) ** 2
  const variation30 = clotures[n] / clotures[n - 720] - 1
  return { vendre: variation30 < 0 && somme / 3 <= SEUIL ** 2, variation30, volatilite: Math.sqrt(somme / 3) }
}

// Moteur « Baissier Agité » : même règle que robots[1] de etude/baissier-agite.mjs, décidée toutes les heures.
export function evaluerAgite(clotures) {
  const { volatilite } = evaluer(clotures), n = clotures.length - 1
  let recent = 0
  for (let k = 0; k < 24; k++) recent += clotures[n - k] / 24
  const variation30 = recent / clotures[n - 720] - 1
  return { vendre: variation30 < 0 && volatilite <= SEUIL, variation30, volatilite }
}

// Moteur « Deux Sens » : Baissier Garde (levier 2) à la baisse, sinon BTC et ETH (levier 1) quand
// la moyenne 24 h de BTC dépasse sa moyenne sur 44 jours et qu'Agité ne vend pas (etude/hausse-majeurs.mjs).
export const LENT = 1056
// leviers : [à la baisse, à la hausse].
export function evaluerDuo(clotures, instant, [bas, haut] = [2, 1]) {
  if (clotures.length < LENT) throw new RangeError(`Il faut ${LENT} clôtures horaires`)
  // Le signal de baisse n'est revu qu'à 00, 08 et 16 h UTC.
  const retard = (instant - limite(instant)) / 3600000
  const baisse = evaluer(clotures.slice(0, clotures.length - retard))
  if (baisse.vendre) return { sens: -1, levier: bas, variation30: baisse.variation30, volatilite: baisse.volatilite }
  const { vendre, variation30, volatilite } = evaluerAgite(clotures), n = clotures.length
  let court = 0, long = 0
  for (let k = 1; k <= LENT; k++) { long += clotures[n - k] / LENT; if (k <= 24) court += clotures[n - k] / 24 }
  const hausse = !vendre && court > long
  return { sens: hausse ? 1 : 0, levier: hausse ? haut : bas, variation30, volatilite }
}

// Moteur « Turbo Max » : signaux de Deux Sens. Ventes ×4, suspendues 12 h après un rebond de BTC de plus de 3 % en 4 h.
// Achats ×3 si la moyenne 6 h dépasse la moyenne 72 h, sinon ×1.
export function evaluerTurbo(clotures, instant) {
  const e = evaluerDuo(clotures, instant, [4, 3]), n = clotures.length - 1
  if (e.sens < 0) for (let k = 0; k < 12; k++) {
    if (clotures[n - k] / clotures[n - k - 4] - 1 > .03) return { ...e, sens: 0, motif: 'Rebond du BTC : ventes suspendues 12 h' }
  }
  if (e.sens > 0) {
    let court = 0, moyen = 0
    for (let k = 0; k < 72; k++) { moyen += clotures[n - k] / 72; if (k < 6) court += clotures[n - k] / 6 }
    if (court <= moyen) e.levier = 1
  }
  return e
}

// Répartit les places entre les jetons. Rend { jeton: { places, poids } }, où poids multiplie le levier de chaque place
// pour que la part du jeton soit exacte même si ses places ne tombent pas juste.
export function repartir(choix, meneurs = [], part = 0, places = 24) {
  const parts = {}
  if (!meneurs.length) part = 0
  for (const s of choix) parts[s] = (parts[s] ?? 0) + (1 - part) / choix.length
  for (const s of meneurs) parts[s] = (parts[s] ?? 0) + part / meneurs.length
  const l = Object.entries(parts).map(([s, p]) => ({ s, p, n: Math.max(1, Math.floor(p * places + 1e-9)) }))
  let reste = places - l.reduce((t, x) => t + x.n, 0)
  while (reste > 0) { l.reduce((a, b) => b.p / b.n > a.p / a.n + 1e-12 ? b : a).n++; reste-- }
  return Object.fromEntries(l.map(({ s, p, n }) => [s, { places: n, poids: p * places / n }]))
}

const vente = f => c => { const e = f(c); return { ...e, sens: e.vendre ? -1 : 0, levier: 2 } }
// bougies : historique horaire de BTC à lire. volume : heures de volume pour choisir les jetons ;
// absent = 24 h glissantes de Binance. selection : durée de vie du panier vendu.
export const MOTEURS = {
  // Turbo Max (etude/turbo-plus.mjs) : 20 jetons vendus ×4, ou achats ×3 dont 25 % sur les 3 meneurs de la semaine.
  turbo: { nom: 'Turbo Max', periode: 3600000, rythme: 'toutes les heures', panier: 20, meneurs: 3, part: .25, bougies: 1080, selection: PERIODE, evaluer: evaluerTurbo },
  // Mêmes décisions que Turbo Max, mise divisée par deux (etude/partout.mjs) : bien plus résistant.
  solide: { nom: 'Turbo Solide', periode: 3600000, rythme: 'toutes les heures', panier: 20, meneurs: 3, part: .25, bougies: 1080, selection: PERIODE, evaluer: (c, t) => { const e = evaluerTurbo(c, t); return { ...e, levier: e.levier / 2 } } },
  duo: { nom: 'Deux Sens', periode: 3600000, rythme: 'toutes les heures', panier: 24, bougies: 1080, selection: PERIODE, evaluer: evaluerDuo },
  agite: { nom: 'Baissier Agité', periode: 3600000, rythme: 'toutes les heures', panier: 12, bougies: 730, volume: 18, selection: 3600000, evaluer: vente(evaluerAgite) },
  garde: { nom: 'Baissier Garde', periode: PERIODE, rythme: 'toutes les 8 h', panier: 24, bougies: 730, selection: PERIODE, evaluer: vente(evaluer) }
}
