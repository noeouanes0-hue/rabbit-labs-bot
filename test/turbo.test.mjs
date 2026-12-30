import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { evaluerTurbo, repartir } from '../js/garde.js'
import { charger } from '../etude/rejeu.mjs'
import { preparer } from '../etude/turbo-plus.mjs'

for (const an of [2022, 2025]) test(`Turbo Max suit la simulation de référence chaque heure en ${an}`, () => {
  const m = charger(fileURLToPath(new URL(`../etude/annees/${an}/`, import.meta.url))), { b, S, my, N } = preparer(m), vus = new Set()
  let pause = 0
  for (let i = 1080; i + 2 < N; i++) {
    if (b[i] / b[i - 4] - 1 > .03) pause = i + 12
    if (i < 1092) continue // la simulation ignore les rebonds antérieurs à son départ
    const e = evaluerTurbo(b.subarray(i - 1079, i + 1), m.t[i] + 3600000)
    const sens = S[i] < 0 && i < pause ? 0 : S[i]
    assert.equal(e.sens, sens, new Date(m.t[i]).toISOString())
    if (sens) assert.equal(e.levier, sens < 0 ? 4 : my(i, 6) > my(i, 72) ? 3 : 1)
    vus.add(sens + '/' + (sens && e.levier))
  }
  assert.deepEqual([...vus].sort(), ['-1/4', '0/0', '1/1', '1/3'])
})

test('Les 24 places respectent exactement la part de chaque jeton', () => {
  const choix = Array.from({ length: 20 }, (_, i) => 'J' + i)
  for (const [c, m, p, attendu] of [[choix, [], 0, { J0: .05, J19: .05 }], [['B', 'E'], ['X', 'Y', 'Z'], .25, { B: .375, X: .25 / 3 }], [['B', 'E'], ['B', 'Y'], .25, { B: .5, E: .375, Y: .125 }], [['B', 'E'], [], .25, { B: .5 }]]) {
    const r = Object.entries(repartir(c, m, p))
    assert.equal(r.reduce((t, [, x]) => t + x.places, 0), 24)
    assert.ok(Math.abs(r.reduce((t, [, x]) => t + x.places * x.poids, 0) - 24) < 1e-9)
    for (const [s, v] of Object.entries(attendu)) { const x = Object.fromEntries(r)[s]; assert.ok(Math.abs(x.places * x.poids / 24 - v) < 1e-9, s) }
  }
})
