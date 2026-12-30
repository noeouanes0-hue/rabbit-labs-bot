import test from 'node:test'
import assert from 'node:assert/strict'
import { creerSim, actualiser, UNITE } from '../js/sim.js'

const debut = Date.UTC(2026, 0, 5, 8)
function marche(sens = -1) {
  const actifs = Array.from({ length: 24 }, (_, i) => ({ id: 'A' + i, salle: ['H12', 'H24', 'H72'][i >> 3], symbole: 'S' + i, nom: 'S' + i,
    prix: 100, ouverture: 100, varPct: 0, decimales: 2, hist: [{ o: 100, h: 100, l: 100, c: 100, v: 0 }], sens, levier: 2, raison: 'essai', revision: 1, sortie: false }))
  return { actifs, direct: true, nom: 'Essai', salles: ['a', 'b', 'c'], coter: a => actualiser(a, a.futur ?? a.prix) }
}
// Avance l'horloge réelle simulée, une minute au plus par pas.
function minutes(t, sim, n) { for (let i = 0; i < n * 2; i++) { t.mock.timers.tick(30000); sim.avancer(1) } }
const expo = s => s.agents.reduce((t, a) => t + (a.position?.expo ?? 0), 0)
const ouvrir = (t, m, plus = {}) => { t.mock.timers.enable({ apis: ['Date'], now: debut }); return creerSim({ marche: m, frais: 0.0006, debut, ...plus }) }

test('le pot entier est vendu au levier 2, frais compris', t => {
  const s = ouvrir(t, marche())
  assert.ok(s.agents.every(a => a.position.sens === 'vendeuse'))
  assert.ok(Math.abs(expo(s) - 2000) < 2.5, expo(s))
  assert.ok(Math.abs(s.pnlTotal + 1.2) < 0.01, s.pnlTotal)
})
test('une baisse de 1 % rapporte 2 % du pot', t => {
  const m = marche(), s = ouvrir(t, m), avant = s.pnlTotal
  for (const a of m.actifs) a.futur = 99
  minutes(t, s, 1)
  assert.ok(Math.abs(s.pnlTotal - avant - 20) < 0.1, s.pnlTotal - avant)
})
test('une nouvelle décision réajuste la taille sans changer le résultat, hors frais', t => {
  const m = marche(), s = ouvrir(t, m)
  for (const a of m.actifs) a.futur = 90
  minutes(t, s, 2)
  const avant = s.pnlTotal
  for (const a of m.actifs) a.revision = 2
  minutes(t, s, 2)
  assert.ok(avant - s.pnlTotal > 0 && avant - s.pnlTotal < 0.6, avant - s.pnlTotal)
  const capital = s.agents.reduce((x, a) => x + a.capital, 0)
  assert.ok(Math.abs(expo(s) / capital - 2) < 0.01, expo(s) / capital)
})
test('signal coupé : tout est fermé et reste fermé', t => {
  const m = marche(), s = ouvrir(t, m)
  for (const a of m.actifs) { a.sens = 0; a.raison = 'pause'; a.revision = 2 }
  minutes(t, s, 3)
  assert.ok(s.agents.every(a => !a.position && a.decision.action === 'Attendre'))
})
test('le financement crédite un vendeur une seule fois, même après reprise', t => {
  const m = marche(), s = ouvrir(t, m), avant = s.pnlTotal, v = [{ t: debut + 1000, taux: 0.001, prix: 100 }]
  for (const a of m.actifs) { s.financer(a, v); s.financer(a, v) }
  assert.ok(Math.abs(s.pnlTotal - avant - 2) < 0.02, s.pnlTotal - avant)
  const m2 = marche(), r = creerSim({ marche: m2, frais: 0.0006, debut, compte: JSON.parse(JSON.stringify(s.exporter())) })
  assert.equal(Math.round(r.pnlTotal * UNITE), Math.round(s.pnlTotal * UNITE))
  for (const a of m2.actifs) r.financer(a, v)
  assert.equal(Math.round(r.pnlTotal * UNITE), Math.round(s.pnlTotal * UNITE))
})
test('bascule de la vente à l\'achat : fermeture puis ouverture au nouveau levier', t => {
  const m = marche(), s = ouvrir(t, m)
  for (const a of m.actifs) { a.sens = 1; a.levier = 1; a.revision = 2 }
  minutes(t, s, 3)
  assert.ok(s.agents.every(a => a.position?.sens === 'acheteuse'))
  assert.ok(Math.abs(expo(s) - 1000) < 5, expo(s))
  const avant = s.pnlTotal
  for (const a of m.actifs) a.futur = 101
  minutes(t, s, 1)
  assert.ok(Math.abs(s.pnlTotal - avant - 10) < 0.1, s.pnlTotal - avant)
})
