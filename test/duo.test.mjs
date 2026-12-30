import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { evaluerDuo } from '../js/garde.js'
import { robots as garde } from '../etude/baissier-garde.mjs'
import { robots as hausse } from '../etude/hausse-majeurs.mjs'
import { charger } from '../etude/rejeu.mjs'

const heure = 3_600_000
const historique = 44 * 24

test('Deux Sens refuse moins de 44 jours de clôtures', () => {
  assert.throws(() => evaluerDuo(Array(historique - 1).fill(100), Date.UTC(2025, 0, 1)), RangeError)
})

for (const an of [2022, 2025]) {
  test(`Deux Sens suit les robots de référence chaque heure en ${an}`, () => {
    const marche = charger(fileURLToPath(new URL(`../etude/annees/${an}/`, import.meta.url)))
    const btc = marche.c[marche.symboles.indexOf('BTCUSDT')]
    const etats = new Set()
    for (let i = historique - 1; i < marche.t.length; i++) {
      const fin = marche.t[i] + heure // Le rejeu date les bougies à l’ouverture.
      const attendu = garde[0].cibler(marche, i).some(poids => poids < 0) ? -1
        : hausse[0].cibler(marche, i).some(poids => poids > 0) ? 1 : 0
      const { sens } = evaluerDuo(btc.subarray(i + 1 - historique, i + 1), fin)
      assert.equal(sens, attendu, new Date(fin).toISOString())
      etats.add(sens)
    }
    assert.deepEqual(etats, new Set([-1, 0, 1]))
  })
}
