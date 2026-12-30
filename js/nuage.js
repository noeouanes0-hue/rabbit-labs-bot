// Miroir du bot Cloudflare : l'app affiche son compte et ses positions, elle ne décide et n'écrit rien.
// Les cours Bybit animent le solde entre deux relevés du compte.
import { creerSim, actualiser, UNITE } from './sim.js'
import { SEUIL } from './garde.js'
const BYBIT = 'https://api.bybit.com/v5/market/', REPOS = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'BNB', 'ADA', 'LINK'], CHOIX = 'rabbit.nuage.moteur'
const decimales = p => p >= 1000 ? 2 : p >= 10 ? 3 : p >= 1 ? 4 : Math.min(10, 3 - Math.floor(Math.log10(p)))
async function lire(u, o) { const r = await fetch(u, { ...o, cache: 'no-store', signal: AbortSignal.timeout(12000) }); if (!r.ok) throw Error(new URL(u).host + ' ' + r.status); return r.json() }
const bybit = async u => { const r = await lire(BYBIT + u); if (r.retCode !== 0) throw Error('Bybit ' + r.retCode); return r.result }

// 24 places : une par jeton, puis les places restantes aux plus grosses positions.
export function placer(jetons, places = 24) {
  const l = jetons.length ? [...jetons].sort((a, b) => b.expo - a.expo).slice(0, places).map(j => ({ s: j.s, e: j.expo, n: 1 })) : REPOS.map(s => ({ s, e: 1, n: 1 }))
  for (let r = places - l.length; r > 0; r--) l.reduce((a, b) => b.e / b.n > a.e / a.n + 1e-9 ? b : a).n++
  return Object.fromEntries(l.map(x => [x.s, x.n]))
}
export async function ouvrirNuage({ adresse, cle }, attente) {
  let id = 'turbo'; try { id = localStorage.getItem(CHOIX) || id } catch { /* stockage indisponible */ }
  const actifs = ['H12', 'H24', 'H72'].flatMap(salle => Array.from({ length: 8 }, (_, i) => ({ id: `${salle}-${i}`, salle }))), prix = new Map()
  let liste, compte, vuCours = Date.now(), vuCompte = Date.now()
  async function relever() {
    liste = await lire(adresse + '/api', { headers: { 'x-cle': cle } })
    compte = liste.find(x => x.id === id) ?? liste[0]; id = compte.id; vuCompte = Date.now()
  }
  async function charger(a, s) {
    let hist
    try { hist = (await bybit(`kline?category=linear&symbol=${s}USDT&interval=1&limit=120`)).list.reverse().map(b => ({ o: +b[1], h: +b[2], l: +b[3], c: +b[4], v: +b[6] })) } catch { hist = [] }
    const p = hist.at(-1)?.c ?? compte.jetons.find(j => j.s === s)?.prix ?? 1
    while (hist.length < 120) hist.unshift({ o: hist[0]?.o ?? p, h: hist[0]?.o ?? p, l: hist[0]?.o ?? p, c: hist[0]?.o ?? p, v: 0 })
    Object.assign(a, { symbole: s, nom: s, hist, prix: p, ouverture: hist[0].o, decimales: decimales(p) })
    prix.set(s, p); actualiser(a, p)
  }
  // Garde chaque jeton à sa place quand c'est possible.
  async function ranger() {
    const reste = placer(compte.jetons), libres = []
    for (const a of actifs) if (reste[a.symbole] > 0) reste[a.symbole]--; else libres.push(a)
    const neufs = Object.entries(reste).flatMap(([s, n]) => Array(n).fill(s))
    await Promise.all(libres.map((a, i) => charger(a, neufs[i])))
  }
  while (!liste) try { await relever(); await ranger() } catch (e) { console.warn(e); liste = null; attente('Bot Cloudflare injoignable. Nouvel essai dans 5 s…'); await new Promise(r => setTimeout(r, 5000)) }
  const marche = { actifs, direct: true, nom: compte.nom, salles: ['Desk 1', 'Desk 2', 'Desk 3'], coter: a => actualiser(a, prix.get(a.symbole)) }
  const sim = creerSim({ marche, miroir: true }), copier = () => sim.refleter(compte)
  copier()
  let occupe = false
  async function suivre() {
    if (occupe) return
    occupe = true
    try { await relever(); await ranger(); copier() } catch (e) { console.warn(e) } finally { occupe = false }
  }
  setInterval(() => { if (!cache()) suivre() }, 15000)
  // Flux direct des seuls jetons détenus (environ 2 Ko/s), coupé quand la fenêtre est cachée : le bot n'en dépend pas.
  let ws, suivis = '', recu = 0
  const cache = () => globalThis.document?.hidden ?? false
  function brancher() {
    const l = cache() ? [] : [...new Set(actifs.map(a => a.symbole))].sort(), voulu = l.join()
    if (voulu === suivis && (!voulu || (ws?.readyState < 2 && Date.now() - recu < 15000))) return
    if (ws) { ws.onclose = ws.onmessage = null; ws.close(); ws = null }
    suivis = voulu; recu = Date.now()
    if (!voulu) return
    const w = ws = new WebSocket('wss://stream.bybit.com/v5/public/linear')
    w.onopen = () => { for (let i = 0; i < l.length; i += 10) w.send(JSON.stringify({ op: 'subscribe', args: l.slice(i, i + 10).map(s => `kline.1.${s}USDT`) })) }
    w.onmessage = e => {
      const m = JSON.parse(e.data), s = m.topic?.slice(8, -4), p = +m.data?.[0]?.close
      if (s && p > 0) { prix.set(s, p); recu = vuCours = Date.now() }
    }
    w.onclose = () => { if (ws === w) { ws = null; suivis = '' } }
  }
  brancher()
  setInterval(brancher, 3000)
  setInterval(() => { if (ws?.readyState === 1) ws.send('{"op":"ping"}') }, 20000)
  globalThis.document?.addEventListener('visibilitychange', () => { brancher(); if (!cache()) suivre() })
  setInterval(() => sim.avancer(.001), 1000)
  return {
    sim, nuage: true,
    get moteur() { return { id, nom: compte.nom, levier: compte.levier, sens: compte.arret ? 0 : compte.sens, raison: (compte.arret ? 'Arrêté depuis le téléphone. ' : '') + compte.raison, variation30: compte.variation30, volatilite: compte.volatilite, seuil: SEUIL, prochaine: compte.prochaine } },
    moteurs: liste.map(x => ({ id: x.id, nom: x.nom })),
    changerMoteur(x) { localStorage.setItem(CHOIX, x); location.reload() },
    enLigne: () => compte.enLigne && Date.now() - vuCours < 30000 && Date.now() - vuCompte < 60000,
    // Fermer l'app ne touche jamais au bot.
    mettreEnSecurite: () => 0
  }
}
