// Cours réels des contrats perpétuels Binance (données publiques, sans clé ni compte).
// Le moteur choisi (garde.js) vend les jetons les plus échangés quand le signal BTC le permet,
// sinon il reste sans position. 24 places : un panier de 12 jetons occupe chacune deux fois.
import { actualiser } from './sim.js'
import { MOTEURS, SEUIL, limite, repartir } from './garde.js'

const API = 'https://fapi.binance.com/fapi/v1/'
const WS = 'wss://fstream.binance.com/market/stream?streams='
const SALLES = ['H12', 'H24', 'H72'], PLACES = 24, MAJEURS = ['BTCUSDT', 'ETHUSDT']
const NOMS = { BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana', DOGE: 'Dogecoin', HYPE: 'Hyperliquid', SUI: 'Sui', ADA: 'Cardano', AVAX: 'Avalanche', LINK: 'Chainlink', ZEC: 'Zcash', NEAR: 'Near', TAO: 'Bittensor', '1000PEPE': 'Pepe ×1000', '1000BONK': 'Bonk ×1000', '1000SHIB': 'Shiba ×1000' }
const EXCLUS = /^(USDC|FDUSD|XAU|XAG|PAXG|CL|BZ|COPPER|NATGAS|EUR|GBP)/
const JOUR = 86400000
// Économie de données : flux limité aux jetons suivis, coupé quand la fenêtre est cachée
// et remplacé par un relevé toutes les 2 min (11 Ko).
const RELEVE_CACHE = globalThis.rabbitReleve ?? 120000

// La liste des contrats change peu : une lecture par jour suffit.
async function contratsOuverts() {
  try {
    const c = JSON.parse(localStorage.getItem('rabbit.contrats.crypto'))
    if (Date.now() - c.t < JOUR) return new Set(c.l)
  } catch { /* absent ou illisible : relire */ }
  const l = (await lire('exchangeInfo')).symbols.filter(s => s.status === 'TRADING' && s.quoteAsset === 'USDT' && s.contractType === 'PERPETUAL' && s.underlyingType === 'COIN').map(s => s.symbol)
  try { localStorage.setItem('rabbit.contrats.crypto', JSON.stringify({ t: Date.now(), l })) } catch { /* stockage indisponible */ }
  return new Set(l)
}

async function lire(chemin) {
  const r = await fetch(API + chemin, { signal: AbortSignal.timeout(12000), cache: 'no-store' })
  if (!r.ok) throw new Error(`Binance ${r.status}`)
  return r.json()
}
const base = s => s.replace(/USDT$/, '')
const decimales = p => p >= 1000 ? 2 : p >= 10 ? 3 : p >= 1 ? 4 : Math.min(10, 3 - Math.floor(Math.log10(p)))

const pct = x => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(1).replace('.', ',') + ' %'

// Signal et sélection à la dernière heure de décision. avant : décision précédente, dont le panier peut encore valoir.
async function decider(moteur, avant) {
  const instant = limite(Date.now(), moteur.periode)
  const [ouverts, l, k] = await Promise.all([contratsOuverts(), lire('ticker/24hr'),
    lire(`klines?symbol=BTCUSDT&interval=1h&limit=${moteur.bougies}&endTime=${instant - 1}`)])
  if (k.at(-1)?.[0] !== instant - 3600000) throw new Error('Bougie BTC pas encore publiée')
  const signal = moteur.evaluer(k.map(b => +b[4]), instant), { sens } = signal
  let choix = l.filter(t => ouverts.has(t.symbol) && /^[A-Z0-9]+USDT$/.test(t.symbol) && !EXCLUS.test(t.symbol))
    .sort((a, b) => b.quoteVolume - a.quoteVolume).slice(0, moteur.volume ? 30 : moteur.panier).map(t => t.symbol)
  if (moteur.volume) {
    // Volume récent, relu seulement pour les 30 jetons les plus échangés du jour.
    const volumes = await Promise.all(choix.map(async s => {
      const h = await lire(`klines?symbol=${s}&interval=1h&limit=${moteur.volume}&endTime=${instant - 1}`)
      return { s, v: h.reduce((t, b) => t + +b[7], 0) }
    }))
    choix = volumes.sort((a, b) => b.v - a.v).slice(0, moteur.panier).map(x => x.s)
  }
  if (sens < 0 && avant?.sens < 0 && limite(avant.instant, moteur.selection) === limite(instant, moteur.selection)) choix = avant.choix
  let meneurs = []
  if (sens > 0) {
    if (moteur.meneurs) {
      if (avant?.sens > 0 && limite(avant.instant, moteur.selection) === limite(instant, moteur.selection)) meneurs = avant.meneurs
      else {
        // Parmi les 12 contrats les plus échangés, ceux qui montent le plus sur 7 jours.
        const hausses = await Promise.all(choix.slice(0, 12).map(async s => {
          const h = await lire(`klines?symbol=${s}&interval=1h&limit=169&endTime=${instant - 1}`)
          return { s, r: h.length === 169 ? h.at(-1)[4] / h[0][4] - 1 : 0 }
        }))
        meneurs = hausses.filter(x => x.r > 0).sort((a, b) => b.r - a.r).slice(0, moteur.meneurs).map(x => x.s)
      }
    }
    choix = MAJEURS
  }
  else if (choix.length < moteur.panier) throw new Error('Pas assez de contrats disponibles')
  const vol = (signal.volatilite * 100).toFixed(1).replace('.', ',')
  const raison = signal.motif ? signal.motif : sens < 0 ? `BTC ${pct(signal.variation30)} sur 30 jours, volatilité contenue`
    : sens > 0 ? 'BTC au-dessus de sa moyenne de 44 jours : tendance haussière'
    : signal.volatilite > SEUIL ? `Volatilité BTC trop forte (${vol} % par jour)` : `BTC ${pct(signal.variation30)} sur 30 jours : pas de tendance exploitable`
  const parts = repartir(choix, meneurs, moteur.part)
  return { ...signal, instant, choix: Object.keys(parts), meneurs, parts, raison }
}

// suivis : { idCase: symbole } des positions ouvertes lors de la dernière session.
export async function ouvrirDirect(suivis = {}, id = 'turbo') {
  const moteur = MOTEURS[id]
  let etat = await decider(moteur)
  const prix = new Map(), actifs = []
  // Nombre de places d'un jeton du panier.
  const fois = s => etat.parts[s]?.places ?? 0
  // Applique la décision en cours à un actif. De trop : le jeton occupe déjà toutes ses places.
  function appliquer(a) {
    a.sens = etat.sens
    a.levier = etat.levier * (etat.parts[a.contrat]?.poids ?? 1)
    a.raison = etat.raison
    a.revision = etat.instant
    a.sortie = !etat.choix.includes(a.contrat) ||
      actifs.slice(0, actifs.indexOf(a)).filter(b => b.contrat === a.contrat).length >= fois(a.contrat)
  }
  // Plusieurs salles suivent souvent le même jeton : une seule lecture pour toutes.
  const lectures = new Map()
  function minutes(contrat) {
    if (!lectures.has(contrat)) {
      lectures.set(contrat, lire(`klines?symbol=${contrat}&interval=1m&limit=120`))
      setTimeout(() => lectures.delete(contrat), 20000)
    }
    return lectures.get(contrat)
  }
  async function charger(a, contrat) {
    const l = await minutes(contrat)
    if (l.length < 120) throw new Error('Historique trop court')
    const hist = l.map(b => ({ o: +b[1], h: +b[2], l: +b[3], c: +b[4], v: +b[7] })), p = hist.at(-1).c, id = base(contrat)
    Object.assign(a, { symbole: id, contrat, nom: NOMS[id] ?? id, hist, prix: p, ouverture: hist[0].o, decimales: decimales(p) })
    prix.set(contrat, p)
    actualiser(a, p)
    appliquer(a)
  }
  for (const salle of SALLES) for (let i = 0; i < 8; i++) actifs.push({ id: `${salle}-${i}`, salle })
  // Reprendre d'abord les jetons des positions ouvertes, puis compléter avec la sélection.
  const gardes = actifs.map(a => suivis[a.id] && suivis[a.id] + 'USDT')
  const reste = etat.choix.flatMap(s => Array(fois(s)).fill(s))
  for (const g of gardes) if (reste.includes(g)) reste.splice(reste.indexOf(g), 1)
  await Promise.all(actifs.map(async (a, i) => {
    const garde = gardes[i], voulu = garde || reste.shift()
    try { await charger(a, voulu) } catch (e) { if (!garde) throw e; await charger(a, reste.shift() ?? etat.choix[i]) }
  }))

  let ws, abonnement = '', recu = Date.now(), releve = Date.now()
  const cache = () => globalThis.document?.hidden ?? false
  function brancher() {
    const flux = cache() ? '' : [...new Set(actifs.map(a => a.contrat))].sort().map(s => s.toLowerCase() + '@miniTicker').join('/')
    if (flux === abonnement && (!flux || ws?.readyState < 2)) return
    abonnement = flux
    if (ws) { ws.onclose = null; ws.close(); ws = null }
    if (!flux) return
    ws = new WebSocket(WS + flux)
    ws.onmessage = e => { const { s, c } = JSON.parse(e.data).data; recu = Date.now(); prix.set(s, +c) }
    ws.onclose = () => { ws = null; abonnement = ''; setTimeout(brancher, 3000) }
  }
  async function relever() {
    releve = Date.now()
    try { for (const t of await lire('ticker/price')) if (prix.has(t.symbol)) prix.set(t.symbol, +t.price); recu = Date.now() } catch { /* hors ligne : enLigne passe à faux */ }
  }
  brancher()
  globalThis.document?.addEventListener('visibilitychange', () => { if (!cache()) relever(); brancher() })
  setInterval(() => {
    const m = Date.now()
    if (cache()) { if (m - releve > RELEVE_CACHE) relever(); return }
    // Flux muet : relire les cours et relancer la connexion.
    if (m - recu > 10000 && m - releve > 10000) { relever(); if (ws) ws.close() }
  }, 5000)

  // Financement réellement versé depuis le dernier relevé, app fermée comprise.
  let finance = 0
  async function financer(sim) {
    if (Date.now() - finance < 3600000) return
    // Une minute après l'heure ronde, le versement est publié.
    finance = Math.floor(Date.now() / 3600000) * 3600000 + 60000
    await Promise.all(actifs.map(async a => {
      const depuis = sim.financeDepuis(a)
      if (!Number.isFinite(depuis)) return
      const l = await lire(`fundingRate?symbol=${a.contrat}&startTime=${depuis + 1}&limit=1000`)
      sim.financer(a, l.map(x => ({ t: x.fundingTime, taux: +x.fundingRate, prix: +x.markPrice || a.prix })))
    }))
  }

  let minute = Date.now(), occupe = false
  return {
    actifs, direct: true, nom: moteur.nom, salles: ['Desk 1', 'Desk 2', 'Desk 3'],
    get enLigne() { return Date.now() - recu < (cache() ? 2 * RELEVE_CACHE : 25000) },
    get moteur() {
      return { id, nom: moteur.nom, rythme: moteur.rythme, levier: etat.levier, panier: etat.choix.length, sens: etat.sens, actif: etat.sens !== 0, raison: etat.raison,
        variation30: etat.variation30, volatilite: etat.volatilite, seuil: SEUIL, prochaine: etat.instant + moteur.periode }
    },
    coter(a) { actualiser(a, prix.get(a.contrat)) },
    // Appelé toutes les 15 s : rattrape une veille, applique la décision suivante, remplace les sortants.
    async entretenir(sim) {
      if (occupe) return
      occupe = true
      try {
        const m = Date.now(), veille = m - minute > 90000
        if (veille) await Promise.all(actifs.map(a => charger(a, a.contrat)))
        minute = Date.now()
        // Le financement d'abord : une position fermée ne peut plus être créditée.
        await financer(sim)
        if (limite(m, moteur.periode) !== etat.instant) { etat = await decider(moteur, etat); actifs.forEach(appliquer) }
        for (const a of actifs) {
          if (!a.sortie || !sim.libre(a)) continue
          // De préférence un jeton absent de la salle.
          const libres = etat.choix.filter(s => actifs.filter(b => b.contrat === s).length < fois(s))
          const neuf = libres.find(s => !actifs.some(b => b.salle === a.salle && b.contrat === s)) ?? libres[0]
          if (neuf) await charger(a, neuf)
        }
        brancher()
      } finally { occupe = false }
    }
  }
}
