// Ouverture sur le marché réel, sauvegarde automatique et reprise du compte.
import { creerSim } from './sim.js'
import { ouvrirDirect } from './flux.js'
import { MOTEURS } from './garde.js'

// Les comptes des anciens moteurs restent intacts sous « rabbit.compte » et « rabbit.compte.total1000 ».
let choisi = 'turbo'
try {
  // Passage unique de Deux Sens à Turbo ; le compte Deux Sens reste disponible dans le sélecteur.
  if (!localStorage.getItem('rabbit.turbo')) {
    localStorage.setItem('rabbit.turbo', '1')
    if (localStorage.getItem('rabbit.moteur') === 'duo') localStorage.removeItem('rabbit.moteur')
  }
  if (MOTEURS[localStorage.getItem('rabbit.moteur')]) choisi = localStorage.getItem('rabbit.moteur')
} catch { /* stockage indisponible */ }
const CLE = 'rabbit.compte.' + choisi
const relire = () => { try { return JSON.parse(localStorage.getItem(CLE)) } catch { return null } }

// attente(message) est appelée tant que le marché est injoignable.
export async function ouvrirLabo(attente) {
  // Réglage injecté par l'app Mac : le bot Cloudflare tient alors le compte.
  if (globalThis.rabbitNuage?.cle) return (await import('./nuage.js')).ouvrirNuage(globalThis.rabbitNuage, attente)
  const compte = relire(), suivis = {}
  for (const c of Object.values(compte ?? {})) if (c.position) suivis[c.case] = c.symbole
  let marche
  while (!marche) {
    try { marche = await ouvrirDirect(suivis, choisi) } catch (e) {
      console.warn(e)
      attente('Marché injoignable. Nouvel essai dans 5 s…')
      await new Promise(r => setTimeout(r, 5000))
    }
  }
  // 0,06 % par ordre, comme dans les essais : frais d'un vrai compte et glissement.
  const sim = creerSim({ marche, frais: 0.0006, compte })
  let garder = true
  const sauver = () => { if (garder) try { localStorage.setItem(CLE, JSON.stringify(sim.exporter())) } catch { /* stockage indisponible */ } }
  // Personne ne surveille le compte pendant l'arrêt : tout fermer, enregistrer, puis ne plus rien écrire.
  function mettreEnSecurite(raison) {
    if (!garder) return 0
    const n = sim.fermerTout(raison)
    sauver()
    garder = false
    return n
  }
  setInterval(sauver, 5000)
  addEventListener('pagehide', sauver)
  setInterval(() => marche.entretenir(sim).catch(console.warn), 15000)
  // Fenêtre masquée : plus d'images, mais les lapins continuent de trader.
  setInterval(() => sim.avancer(0.001), 1000)
  return {
    sim,
    get moteur() { return marche.moteur },
    moteurs: Object.entries(MOTEURS).map(([id, m]) => ({ id, nom: m.nom })),
    changerMoteur(id) {
      if (!MOTEURS[id] || id === choisi) return
      mettreEnSecurite('Changement de moteur : position mise en sécurité')
      localStorage.setItem('rabbit.moteur', id)
      location.reload()
    },
    mettreEnSecurite,
    enLigne: () => marche.enLigne,
    recommencer() { garder = false; localStorage.removeItem(CLE); location.reload() }
  }
}
