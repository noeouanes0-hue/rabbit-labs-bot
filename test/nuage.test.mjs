import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { charger } from '../etude/rejeu.mjs'
import { preparer, jouer } from '../etude/turbo-plus.mjs'
import { readFileSync } from 'node:fs'
import { GROSSES } from '../nuage/coeur.js'
import { crypto as autorisee } from '../nuage/sources.js'
import { vides, completer, nouveau, valoriser, financer, decider, appliquer, fermer } from '../nuage/coeur.js'

const MAX = { sel: 'vol', k: 20, ls: 4, lsb: 4, ll: 3, llb: 1, cs: .03, cw: 72, cc: 6, hc: 4, lb: 'meneurs7', lk: 3, lp: .25, bande: .35 }
for (const an of [2023, 2025]) test(`Le bot du nuage retrouve le résultat de l'étude sur ${an}`, async () => {
  const m = charger(fileURLToPath(new URL(`../etude/annees/${an}/`, import.meta.url))), x = preparer(m), ref = jouer(x, MAX), refE = jouer(x, { ...MAX, ls: 6, lsb: 6, ll: 4.5, llb: 1.5 }), vif = nouveau(0), deux = nouveau(0), huit = nouveau(0), rapide = nouveau(0), g8 = GROSSES.map(s => m.symboles.indexOf(s + 'USDT')).filter(j => j >= 0), refD = jouer(x, { sel: 'vol', k: 24, ls: 2, ll: 1, llb: 1, lsb: 2, bande: .35 }), nom = m.symboles.map(s => s.slice(0, -4)), c = nouveau(0), demi = nouveau(0)
  let panier = null, prix = {}, debut = 0
  for (let i = 1080; i + 2 < x.N; i++) {
    const t = m.t[i + 1], ouv = Object.fromEntries(nom.map((s, j) => [s, m.o[j][i + 1]]).filter(p => p[1] > 0)), suite = Object.fromEntries(nom.map((s, j) => [s, m.o[j][i + 2] > 0 ? m.o[j][i + 2] : m.c[j][i + 1]]).filter(p => p[1] > 0))
    for (const k of [c, demi, vif, deux, huit, rapide]) valoriser(k, prix)
    // L'étude classe les meneurs au début du bloc de 8 h ; le bot, au premier achat du bloc.
    if (!debut || t / 3600000 % 8 === 0) debut = i
    const volumes = x.P[i].vol.map(j => nom[j])
    const d = await decider({ clotures: x.b.subarray(i - 1079, i + 1), instant: t, volumes, meneurs: async l => Object.fromEntries(l.map(s => { const j = nom.indexOf(s); return [s, m.c[j][debut - 168] > 0 ? m.c[j][debut] / m.c[j][debut - 168] - 1 : 0] })) }, panier)
    panier = d.panier
    appliquer(c, 'turbo', d, t, ouv); appliquer(demi, 'solide', d, t, ouv); appliquer(vif, 'eclair', d, t, ouv); appliquer(deux, 'duo', d, t, ouv); appliquer(huit, 'gros', d, t, ouv); appliquer(rapide, 'vite', d, t, ouv)
    const v = Object.fromEntries(nom.map((s, j) => [s, [{ t: t + 1, taux: m.f[j][i + 1] || 0 }]])); financer(c, v); financer(demi, v); financer(vif, v); financer(deux, v); financer(huit, v); financer(rapide, v)
    prix = suite
  }
  for (const k of [c, demi, vif, deux, huit, rapide]) valoriser(k, prix)
  assert.ok(Math.abs(c.cap / 1000 / ref.r - 1) < .002, `${c.cap / 1000} contre ${ref.r}`)
  assert.ok(Math.abs(vif.cap / 1000 / refE.r - 1) < .01, `éclair ${vif.cap / 1000} contre ${refE.r}`)
  assert.ok(Math.abs(deux.cap / 1000 / refD.r - 1) < .01, `deux sens ${deux.cap / 1000} contre ${refD.r}`)
  for (const p of new Set(x.P.filter(Boolean))) p.g8 = g8
  const refG = jouer(x, { ...MAX, sel: 'g8', k: 8, lb: null, ls: 2, lsb: 2, ll: 1.5, llb: .5 })
  assert.ok(Math.abs(huit.cap / 1000 / refG.r - 1) < .01, `grosses ${huit.cap / 1000} contre ${refG.r}`)
  const refV = jouer(x, { ...MAX, sel: 'g8', k: 8, lb: null })
  assert.ok(Math.abs(rapide.cap / 1000 / refV.r - 1) < .01, `rapide ${rapide.cap / 1000} contre ${refV.r}`)
  assert.ok(demi.cap > 0 && !demi.fini)
  c.arret = true; fermer(c, 1, prix); assert.equal(Object.keys(c.pos).length, 0)
})
test('Turbo Flair repère les mêmes heures que l’étude et mise ×1,5 seulement alors', () => {
  const O = JSON.parse(readFileSync(new URL('../etude/oi_bybit.json', import.meta.url))), H = 3600000, T = Object.keys(O).map(Number).sort((a, b) => a - b)
  let oui = 0, total = 0
  for (let i = 1000; i < T.length; i += 97) {
    const t = T[i], g = k => Math.log(O[t - k * H]?.[0] / O[t - (k + 168) * H]?.[0]), l = Array.from({ length: 720 }, (_, k) => g(k + 2)).filter(x => x === x), z = g(1)
    const attendu = z === z && l.length > 300 && l.filter(x => x < z).length / l.length < .2, oi = T.slice(i - 889, i).map(x => [x, O[x][0]])
    assert.equal(vides(oi, t), attendu); total++; oui += attendu
  }
  assert.ok(oui / total > .1 && oui / total < .4, `${oui}/${total}`)
  assert.equal(vides([], T[2000]), false)
  const d = { sens: -1, levier: 4, raison: 'x', poids: { BTC: -4 } }, q = (id, v) => { const c = nouveau(0); appliquer(c, id, { ...d, vides: v }, 1, { BTC: 100 }); return [c.pos.BTC.q, c.levier] }
  assert.deepEqual([q('flair', true), q('flair', false), q('turbo', true)], [[-60, 6], [-40, 4], [-40, 4]])
  assert.deepEqual([q('ultra', true), q('ultra', false)], [[-70, 7], [-50, 5]])
})
test('Un nouveau moteur s’ajoute sans toucher aux comptes en cours', () => {
  const e = { instant: 5, c: { solide: { cap: 990 }, turbo: { cap: 980, pos: { BTC: 1 } } } }
  completer(e, 7)
  assert.deepEqual([e.c.solide.cap, e.c.turbo.cap, e.c.turbo.pos.BTC, e.c.eclair.cap, e.instant], [990, 980, 1, 1000, 0])
  e.instant = 9; completer(e, 8); assert.equal(e.instant, 9)
})
test('Une crypto jamais testée ne peut pas entrer dans le panier, et un ancien panier est refait', async () => {
  assert.ok(['BTC', 'ETH', 'SOL', 'XRP', 'DOGE'].every(autorisee) && !['MAGMA', 'HOME', 'BTW', 'AAPL', 'COIN'].some(autorisee))
  const clotures = Array.from({ length: 1080 }, (_, i) => 200 - i * .05), volumes = Array.from({ length: 30 }, (_, i) => 'J' + i)
  const d = await decider({ clotures, instant: 0, volumes, meneurs: async () => ({}) }, { bloc: 0, vente: Array(20).fill('MAGMA'), douze: [], meneurs: null })
  assert.ok(d.sens < 0 && !d.poids.MAGMA && !d.duo.poids.MAGMA)
})
