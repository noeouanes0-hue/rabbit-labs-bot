import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { evaluerAgite } from '../js/garde.js'
import { robots } from '../etude/baissier-agite.mjs'
import { charger } from '../etude/rejeu.mjs'

test('Baissier Agité exige au moins 721 clôtures horaires', () => {
  for (const n of [0, 24, 720]) assert.throws(() => evaluerAgite(new Float64Array(n).fill(100)))
})

for (const an of [2022, 2025]) {
  test(`Baissier Agité suit le robot de référence à chaque heure en ${an}`, () => {
    const marche = charger(fileURLToPath(new URL(`../etude/annees/${an}/`, import.meta.url)))
    const btc = marche.c[marche.symboles.indexOf('BTCUSDT')]
    let ventes = 0
    for (let i = 720; i < marche.t.length; i++) {
      const attendu = robots[1].cibler(marche, i).some(poids => poids < 0)
      const { vendre } = evaluerAgite(btc.subarray(i - 720, i + 1))
      assert.equal(vendre, attendu, new Date(marche.t[i] + 3_600_000).toISOString())
      if (vendre) ventes++
    }
    assert.ok(ventes > 0 && ventes < marche.t.length - 720, 'Vente et attente doivent être observées')
  })
}
