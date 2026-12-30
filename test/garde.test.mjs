import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { PERIODE, limite, evaluer } from '../js/garde.js'
import { robots } from '../etude/baissier-garde.mjs'
import { charger } from '../etude/rejeu.mjs'

const heure = 3_600_000

test('limite inclut la clôture exacte à 00, 08 et 16 h UTC', () => {
  assert.equal(PERIODE, 8 * heure)
  for (const h of [0, 8, 16, 24]) {
    const t = Date.UTC(2025, 11, 31, h)
    assert.equal(limite(t - 1), t - PERIODE)
    assert.equal(limite(t), t)
    assert.equal(limite(t + 1), t)
    assert.equal(limite(t + PERIODE - 1), t)
  }
})

for (const an of [2025, 2022]) {
  test(`Baissier Garde suit le robot de référence à chaque décision en ${an}`, () => {
    const marche = charger(fileURLToPath(new URL(`../etude/annees/${an}/`, import.meta.url)))
    const btc = marche.c[marche.symboles.indexOf('BTCUSDT')]
    let ventes = 0, decisions = 0
    // Les dates du rejeu sont les ouvertures. Il faut 721 clôtures pour comparer à J-30.
    for (let i = 720; i < marche.t.length; i++) {
      const fin = marche.t[i] + heure
      if (fin % (8 * heure) !== 0) continue
      const attendu = robots[0].cibler(marche, i).some(poids => poids < 0)
      const { vendre } = evaluer(btc.subarray(i - 720, i + 1))
      assert.equal(vendre, attendu, new Date(fin).toISOString())
      decisions++
      if (vendre) ventes++
    }
    assert.ok(ventes > 0 && ventes < decisions, 'Vente et attente doivent être observées')
  })
}
