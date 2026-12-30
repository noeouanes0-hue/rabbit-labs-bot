// Portefeuille fictif, sans horloge ni réseau : mêmes règles que etude/turbo-plus.mjs (jouer), pilotées par garde.js.
import { evaluerDuo, evaluerTurbo, limite, PERIODE } from '../js/garde.js'
// BANDE : aucun ordre tant qu'une position reste à moins de 35 % de sa cible (etude/frais.mjs : moins de frais, mieux sur 11 terrains sur 11).
// Liste fixe : aucune petite crypto explosive ne peut y entrer.
export const GROSSES = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK']
export const FRAIS = .0006, BANDE = .35, H = 3600000, MOTEURS = {
  // Signaux de Turbo Max, ventes ×2 sur les 8 grosses, achats BTC et ETH ×1,5 ou ×0,5.
  gros: { nom: 'Grosses Cryptos', mise: .5, variante: 'gros' },
  // Même moteur, mise doublée : la plus forte avant que miser plus rapporte moins (etude/grosses-vite.mjs).
  vite: { nom: 'Grosses Rapide', mise: 1, variante: 'gros' },
  // Affichés : les moteurs sans « cache ». Deux Sens (24 ventes ×2, ou BTC et ETH ×1).
  duo: { nom: 'Deux Sens', mise: 1, variante: 'duo' },
  // Bancs d'essai (strategies.js), jugés après la décision horaire et sans effet sur les autres comptes.
  forces: { nom: 'Fortes/Faibles', mise: 1, variante: 'forces', strat: true }, neutre: { nom: 'Neutre', mise: 1, variante: 'neutre', strat: true },
  chacun: { nom: 'Chacun sa route', mise: 1, variante: 'chacun', strat: true }, cassure: { nom: 'Cassure', mise: 1, variante: 'cassure', strat: true }, rebond: { nom: 'Rebond', mise: 1, variante: 'rebond', strat: true },
  // Turbo Ultra : mise ×1,25, portée à ×1,75 quand les paris se vident.
  ultra: { nom: 'Turbo Ultra', mise: 1.25, flair: 1.4, cache: true },
  // Comptes témoins : ils continuent sans être affichés, pour comparer plus tard.
  solide: { nom: 'Turbo Solide', mise: .5, cache: true }, turbo: { nom: 'Turbo Max', mise: 1 }, eclair: { nom: 'Turbo Éclair', mise: 1.5, cache: true }, flair: { nom: 'Turbo Flair', mise: 1, flair: 1.5, cache: true }
}
// flair (etude/paris.mjs) : mise augmentée quand la variation sur 7 jours des positions ouvertes du BTC est dans les 20 % les plus basses des 30 derniers jours.
// oi : [[instant, positions ouvertes]] horaires. La dernière valeur utilisée a une heure au moment de décider.
export const N_OI = 889
export function vides(oi, instant) {
  const o = new Map(oi), v = k => { const a = o.get(instant - k * H), b = o.get(instant - (k + 168) * H); return a > 0 && b > 0 ? a / b : NaN }, z = v(1)
  let n = 0, bas = 0
  for (let k = 2; k <= 721; k++) { const x = v(k); if (x === x) { n++; if (x < z) bas++ } }
  return z === z && n > 300 && bas / n < .2
}
// Ajoute les moteurs apparus depuis la dernière sauvegarde, sans toucher aux comptes existants.
export function completer(e, t) { for (const id of Object.keys(MOTEURS)) if (!e.c[id]) { e.c[id] = nouveau(t); redecider(e, id) } return e }
// Force une nouvelle décision au prochain réveil, seulement pour la famille du moteur.
export const redecider = (e, id) => { if (MOTEURS[id].strat) e.instantStrat = 0; else e.instant = 0 }
export const nouveau = t => ({ cap: 1000, debut: t, arret: false, fini: false, pos: {}, sens: 0, levier: 0, raison: 'Première décision en cours', points: [] })
export const expo = c => Object.values(c.pos).reduce((s, p) => s + Math.abs(p.q) * p.p, 0)
// Réévalue aux cours prix[s] ; un cours absent laisse la position à son dernier cours.
export function valoriser(c, prix) {
  for (const [s, p] of Object.entries(c.pos)) if (prix[s] > 0) { const g = p.q * (prix[s] - p.p); c.cap += g; p.g += g; p.p = prix[s] }
  if (!c.fini && Object.keys(c.pos).length && c.cap <= expo(c) * .01) { c.pos = {}; c.cap = Math.max(0, c.cap); c.fini = true; c.raison = 'Compte liquidé' }
}
// versements[s] : [{ t, taux }] ; chaque versement n'est compté qu'une fois, et seulement s'il suit l'ouverture.
export function financer(c, versements) {
  for (const [s, p] of Object.entries(c.pos)) for (const { t, taux } of versements[s] ?? []) if (t > p.t) { const g = p.q * p.p * taux; c.cap -= g; p.g -= g; p.t = t }
}
export function viser(c, poids, t, prix, bande = 0) {
  const ref = c.cap
  for (const s of new Set([...Object.keys(c.pos), ...Object.keys(poids)])) {
    const px = prix[s] > 0 ? prix[s] : 0, p = c.pos[s]
    // Plus coté : sortir au dernier cours connu, ne rien ouvrir.
    if (!px) { if (p) { c.cap -= Math.abs(p.q) * p.p * FRAIS; delete c.pos[s] } continue }
    const q = (poids[s] ?? 0) * ref / px, d = Math.abs(q - (p?.q ?? 0)) * px * FRAIS
    if (!q && !p) continue
    if (p && q * p.q > 0 && Math.abs(q - p.q) < bande * Math.abs(q)) continue
    c.cap -= d
    if (!q) delete c.pos[s]
    else if (p && Math.sign(p.q) === Math.sign(q)) { p.q = q; p.g -= d }
    else c.pos[s] = { q, p: px, g: -d, t }
  }
}
export const fermer = (c, t, prix) => { valoriser(c, prix); viser(c, {}, t, prix) }
const pct = x => (x >= 0 ? '+' : '−') + Math.abs(100 * x).toFixed(1).replace('.', ',') + ' %'
// e : { clotures BTC, instant, volumes : [symbole] du plus au moins échangé, meneurs: async liste => { s: hausse 7 j } } ; panier : gardé 8 h.
export async function decider(e, ancien) {
  const d = evaluerTurbo(e.clotures, e.instant), bloc = limite(e.instant, PERIODE)
  let panier = ancien
  if (!panier || panier.bloc !== bloc || panier.v !== 2) panier = { v: 2, bloc, vente: e.volumes.slice(0, 20), douze: e.volumes.slice(0, 12), meneurs: null }
  if (panier.vente.length < 20) throw Error('Pas assez de cryptos disponibles')
  if (d.sens > 0 && !panier.meneurs) panier.meneurs = Object.entries(await e.meneurs(panier.douze)).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0])
  const poids = {}, plus = (s, x) => { poids[s] = (poids[s] ?? 0) + x }
  if (d.sens < 0) for (const s of panier.vente) plus(s, -d.levier / 20)
  if (d.sens > 0) { const m = panier.meneurs, part = m.length ? .25 : 0; for (const s of ['BTC', 'ETH']) plus(s, d.levier * (1 - part) / 2); for (const s of m) plus(s, d.levier * part / m.length) }
  const raison = d.motif ?? (d.sens < 0 ? `BTC ${pct(d.variation30)} sur 30 jours, volatilité contenue` : d.sens > 0 ? 'BTC au-dessus de sa moyenne de 44 jours' : `BTC ${pct(d.variation30)} sur 30 jours, volatilité ${pct(d.volatilite).slice(1)} : pas de signal net`)
  const u = evaluerDuo(e.clotures, e.instant), duo = { sens: u.sens, levier: u.sens ? u.levier : 0, poids: {}, variation30: u.variation30, volatilite: u.volatilite, raison: u.sens < 0 ? `BTC ${pct(u.variation30)} sur 30 jours, volatilité contenue` : u.sens > 0 ? 'BTC au-dessus de sa moyenne de 44 jours' : `BTC ${pct(u.variation30)} sur 30 jours : pas de signal net` }
  if (u.sens < 0) { const l = panier.vente24 ??= e.volumes.slice(0, 24); for (const s of l) duo.poids[s] = -u.levier / l.length }
  if (u.sens > 0) for (const s of ['BTC', 'ETH']) duo.poids[s] = u.levier / 2
  const base = { sens: d.sens, levier: d.levier, variation30: d.variation30, volatilite: d.volatilite, raison }
  const gros = { ...base, poids: d.sens < 0 ? Object.fromEntries(GROSSES.map(s => [s, -d.levier / GROSSES.length])) : d.sens > 0 ? { BTC: d.levier / 2, ETH: d.levier / 2 } : {} }
  return { duo, gros, sens: d.sens, levier: d.levier, variation30: d.variation30, volatilite: d.volatilite, raison, poids, panier }
}
export function appliquer(c, id, d, t, prix) {
  if (c.fini) return
  if (MOTEURS[id].variante) d = d[MOTEURS[id].variante]
  const vif = MOTEURS[id].flair && d.vides, m = MOTEURS[id].mise * (vif ? MOTEURS[id].flair : 1)
  c.sens = d.sens; c.levier = Math.round(d.levier * m * 100) / 100; c.raison = d.raison + (vif && d.sens ? ' · mise augmentée : les paris ouverts viennent de se vider' : ''); c.variation30 = d.variation30; c.volatilite = d.volatilite
  viser(c, c.arret ? {} : Object.fromEntries(Object.entries(d.poids).map(([s, w]) => [s, w * m])), t, prix, BANDE)
}
