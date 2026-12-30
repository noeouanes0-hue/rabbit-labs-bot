import test from 'node:test'
import assert from 'node:assert/strict'
import { N_STRAT, strategies } from '../nuage/strategies.js'

const symboles = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK']
const minuit = Date.UTC(2026, 11, 29), H = 3600000
const parCrypto = f => Object.fromEntries(symboles.map((s, j) => [s, f(j)]))
const series = f => parCrypto(j => Array.from({ length: 721 }, (_, i) => f(i, j)))
function calcul(clo, sens, instant = minuit) {
  const d = strategies(clo, instant, Object.freeze({ sens, levier: 7, raison: 'Marché fictif' }))
  for (const { poids, levier, sens, raison } of Object.values(d)) {
    const p = Object.values(poids), net = p.reduce((a, b) => a + b, 0)
    assert.ok(p.every(x => Number.isFinite(x) && x !== 0))
    assert.ok(Math.abs(levier - p.reduce((a, b) => a + Math.abs(b), 0)) < 1e-12)
    assert.equal(sens, Math.abs(net) < 1e-9 ? 0 : Math.sign(net))
    assert.match(raison, /\S/)
  }
  return d
}

for (const sens of [1, -1]) test(sens > 0 ? 'Hausse' : 'Baisse', () => {
  const clo = series((i, j) => 100 + (i > 696 ? sens * (j + 1) : 0))
  const d = calcul(clo, sens)
  assert.deepEqual(d.forces.poids, sens > 0 ? { LINK: 1, ADA: 1 } : { LINK: -.5, ADA: -.5, DOGE: -.5, BNB: -.5 })
  const p = sens / 3
  assert.deepEqual(d.neutre.poids, { LINK: p, ADA: p, DOGE: p, BTC: -p, ETH: -p, SOL: -p })
  assert.deepEqual(d.chacun.poids, parCrypto(() => sens * .25))
  assert.deepEqual(d.cassure.poids, parCrypto(() => sens * .25))
  assert.deepEqual(d.rebond.poids, parCrypto(() => -sens * .25))
})

test('Cours constants, marché neutre et égalités alphabétiques', () => {
  assert.equal(N_STRAT, 721)
  const clo = series(() => .1), d = calcul(clo, 0)
  for (const x of [d.forces, d.chacun, d.cassure, d.rebond]) assert.deepEqual(x.poids, {})
  const p = 1 / 3
  assert.deepEqual(d.neutre.poids, { ADA: p, BNB: p, BTC: p, LINK: -p, SOL: -p, XRP: -p })
  assert.deepEqual(calcul(clo, 1).forces.poids, { ADA: 1, BNB: 1 })
  assert.deepEqual(calcul(clo, -1).forces.poids, { ETH: -.5, LINK: -.5, SOL: -.5, XRP: -.5 })
})

test('Les deux classements restent ceux de minuit UTC', () => {
  const prix = (i, j) => i === 48 ? 100 - j : i === 552 ? 100 + j : 100
  const avant = series(prix)
  const apres = series((i, j) => i <= 697 ? prix(i + 23, j) : 200 - j)
  for (const sens of [1, -1]) {
    const a = calcul(avant, sens), b = calcul(apres, sens, minuit + 23 * H)
    assert.deepEqual(b.forces, a.forces)
    assert.deepEqual(b.neutre, a.neutre)
    assert.notDeepEqual(b.chacun, a.chacun)
    if (sens > 0) assert.deepEqual(a.forces.poids, { LINK: 1, ADA: 1 })
    assert.equal(a.neutre.poids.BTC, 1 / 3)
    assert.equal(a.neutre.poids.LINK, -1 / 3)
  }
})

test('Cassure stricte, changement de sens et mémoire au-delà de 72 h', () => {
  const clo = series((i, j) => i === 72 ? 110 : i === 73 ? 90 : i === 74 && j < 4 ? 111 : 100)
  const d = calcul(clo, 0)
  assert.deepEqual(d.cassure.poids, parCrypto(j => j < 4 ? .25 : -.25))
  assert.equal(d.cassure.sens, 0)
  assert.deepEqual(d.rebond.poids, {})
})

test('Chacun utilise les 24 dernières clôtures et inclut la toute première dans la moyenne longue', () => {
  const clo = series(i => i === 0 ? 150 : i === 696 ? 75 : 100)
  assert.deepEqual(calcul(clo, 0).chacun.poids, parCrypto(() => -.25))
})

test('Rebond selon la volatilité horaire et le mouvement sur 24 h', () => {
  // Alternance de rendements de ±1 %, puis mouvement de 7 ou 8 % en logarithme.
  const clo = series((i, j) => Math.exp(i === 720 ? (j < 4 ? .07 : .08) : (i % 2) * .01))
  assert.deepEqual(calcul(clo, 0).rebond.poids, { BNB: -.25, DOGE: -.25, ADA: -.25, LINK: -.25 })
  assert.deepEqual(calcul(series(i => 2 ** (i - 360)), 1).rebond.poids, {})
})

test('Entrées gelées et résultat reproductible', () => {
  const clo = series((i, j) => 100 + i + j)
  for (const a of Object.values(clo)) Object.freeze(a)
  Object.freeze(clo)
  assert.deepEqual(calcul(clo, 1), calcul(clo, 1))
})

test('Série trop courte ou clôture invalide', () => {
  const clo = series(() => 100)
  clo.ETH.pop()
  assert.throws(() => calcul(clo, 0), /ETH.*721 clôtures/)
  for (const x of [0, -1, NaN, Infinity, -Infinity, undefined, '100']) {
    clo.ETH[720] = x
    assert.throws(() => calcul(clo, 0), /ETH.*clôture invalide/)
  }
})
