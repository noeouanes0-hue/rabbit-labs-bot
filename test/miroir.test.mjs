import test from 'node:test'
import assert from 'node:assert/strict'
import { creerSim } from '../js/sim.js'
import { placer } from '../js/nuage.js'

const pot = s => s.agents.reduce((t, a) => t + a.capital, 0)
test('Le miroir montre exactement le solde du bot, puis suit les cours, sans rien décider', () => {
  const jetons = Array.from({ length: 20 }, (_, i) => ({ s: 'J' + i, sens: -1, expo: 200, gain: i - 5, prix: 10 })), noms = Object.entries(placer(jetons)).flatMap(([s, n]) => Array(n).fill(s))
  assert.equal(noms.length, 24)
  const actifs = noms.map((symbole, i) => ({ id: 'A' + i, salle: ['H12', 'H24', 'H72'][i >> 3], symbole, nom: symbole, prix: 10, ouverture: 10, decimales: 2, hist: Array.from({ length: 120 }, () => ({ o: 10, h: 10, l: 10, c: 10, v: 1 })) }))
  const sim = creerSim({ marche: { actifs, coter() {}, direct: true, nom: 'M', salles: ['A', 'B', 'C'] }, miroir: true })
  assert.ok(sim.agents.every(a => !a.position))
  sim.refleter({ pot: 1234.56, jetons, raison: 'x' })
  assert.ok(Math.abs(pot(sim) - 1234.56) < .02, pot(sim))
  assert.ok(sim.agents.every(a => a.position?.sens === 'vendeuse'))
  // Baisse de 1 % : un vendeur exposé à 4 000 € gagne 40 €.
  for (const a of actifs) a.prix = 9.9
  sim.refleter({ pot: 1234.56, jetons, raison: 'x' })
  assert.ok(Math.abs(pot(sim) - 1274.56) < .02, pot(sim))
  sim.refleter({ pot: 1270, jetons: [], raison: 'fini' })
  assert.ok(sim.agents.every(a => !a.position && a.decision.action === 'Clôturer') && Math.abs(pot(sim) - 1270) < .02)
})
test('Sans position, les 24 places restent occupées', () => assert.equal(Object.values(placer([])).reduce((a, b) => a + b), 24))
