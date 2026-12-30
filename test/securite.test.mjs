import test from 'node:test'
import assert from 'node:assert/strict'
import { creerSim } from '../js/sim.js'

const marche = (prix = 100) => ({ direct: true, nom: 'Essai', salles: ['A', 'B', 'C'], coter() {},
  actifs: ['H12', 'H24', 'H72'].flatMap(salle => Array.from({ length: 8 }, (_, i) => ({ id: `${salle}-${i}`, salle, symbole: 'S' + i, nom: 'S', prix, ouverture: prix, decimales: 2,
    hist: Array.from({ length: 120 }, () => ({ o: prix, h: prix, l: prix, c: prix, v: 1 })), sens: -1, levier: 4, revision: 1, raison: 'baisse', sortie: false }))) })
const pot = s => s.agents.reduce((t, a) => t + a.capital, 0)

test('Quitter ferme tout, ne coûte que les frais, et le cours ne compte plus pendant l’arrêt', () => {
  const frais = .0006, sim = creerSim({ marche: marche(), frais }), avant = pot(sim), expo = sim.agents.reduce((t, a) => t + a.position.expo, 0)
  assert.equal(sim.fermerTout('App quittée'), 72)
  assert.ok(sim.agents.every(a => !a.position && a.decision.action === 'Clôturer'))
  assert.ok(Math.abs(avant - pot(sim) - expo * frais) < .01)
  assert.equal(sim.fermerTout('App quittée'), 0)
  // Le marché monte de 30 % pendant l'arrêt : un compte vendeur ×4 aurait été ruiné.
  const compte = JSON.parse(JSON.stringify(sim.exporter())), retour = creerSim({ marche: marche(130), frais, compte })
  assert.ok(retour.agents.every(a => a.position))
  assert.ok(pot(sim) - pot(retour) < expo * frais * 1.1 && pot(retour) > 990)
})

test('Un compte arrêté reste sans position après un redémarrage, puis repart à la demande', () => {
  const sim = creerSim({ marche: marche(), frais: .0006 })
  sim.fermerTout('Arrêt')
  const compte = JSON.parse(JSON.stringify(sim.exporter())), retour = creerSim({ marche: marche(), frais: .0006, compte, arret: true })
  assert.ok(retour.pause && retour.agents.every(a => !a.position))
  assert.equal(pot(retour), pot(sim))
})

test('Redémarrer avec des positions ouvertes ne repaie aucun frais', () => {
  const sim = creerSim({ marche: marche(), frais: .0006 }), compte = JSON.parse(JSON.stringify(sim.exporter()))
  assert.equal(pot(creerSim({ marche: marche(), frais: .0006, compte })), pot(sim))
})
