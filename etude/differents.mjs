// S=… node etude/differents.mjs : les 5 bancs d'essai et Grosses Cryptos, avec le code exact du nuage, en continu depuis que les 8 cryptos existent.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'
import { charger } from './rejeu.mjs'
import { nettoyer } from './neutre.mjs'
import { GROSSES, H, nouveau, valoriser, financer, decider, appliquer } from '../nuage/coeur.js'
import { strategies, N_STRAT } from '../nuage/strategies.js'
const m = charger(process.env.S + '/continu'); nettoyer(m)
const J = GROSSES.map(s => m.symboles.indexOf(s + 'USDT')), N = m.t.length, b = m.c[J[0]]
let i0 = 1080; while (!J.every(j => { for (let i = i0 - 721; i <= i0; i++) if (!(m.c[j][i] > 0)) return false; return true })) i0++
const IDS = ['gros', 'vite', 'forces', 'neutre', 'chacun', 'cassure', 'rebond']
if (!isMainThread) {
  const r = []
  for (let i = workerData.a; i < workerData.b; i++) {
    const t = m.t[i + 1], base = await decider({ clotures: b.subarray(i - 1079, i + 1), instant: t, volumes: [...GROSSES, ...Array.from({ length: 16 }, (_, k) => 'X' + k)], meneurs: async () => ({}) }, null)
    const clo = Object.fromEntries(GROSSES.map((s, k) => [s, Array.from(m.c[J[k]].subarray(i - N_STRAT + 1, i + 1))]))
    let st = null; try { st = strategies(clo, t, base.gros) } catch { }
    r.push({ ...base, ...st })
  }
  parentPort.postMessage(r)
} else {
  const W = 8, pas = Math.ceil((N - 2 - i0) / W)
  const D = (await Promise.all(Array.from({ length: W }, (_, k) => new Promise((ok, ko) => { const w = new Worker(new URL(import.meta.url), { workerData: { a: i0 + k * pas, b: Math.min(N - 2, i0 + (k + 1) * pas) } }); w.on('message', ok); w.on('error', ko) })))).flat()
  const c = Object.fromEntries(IDS.map(id => [id, nouveau(0)])), haut = {}, creux = {}, an = {}, der = {}; let prix = {}, manques = 0
  const px = (i, f) => Object.fromEntries(GROSSES.map((s, k) => [s, f(J[k], i)]).filter(p => p[1] > 0))
  for (let i = i0; i + 2 < N; i++) {
    const t = m.t[i + 1], d = D[i - i0], ouv = px(i + 1, (j, q) => m.o[j][q]); if (!d.forces) manques++
    const v = Object.fromEntries(GROSSES.map((s, k) => [s, [{ t: t + 1, taux: m.f[J[k]][i + 1] || 0 }]]))
    prix = px(i + 2, (j, q) => m.o[j][q])
    for (const id of IDS) { valoriser(c[id], ouv); if (d[id === 'vite' ? 'gros' : id]) appliquer(c[id], id, d, t, ouv); financer(c[id], v); valoriser(c[id], prix)
      haut[id] = Math.max(haut[id] ?? 1000, c[id].cap); creux[id] = Math.max(creux[id] ?? 0, 1 - c[id].cap / haut[id]); const y = new Date(t).getUTCFullYear(); (an[id] ??= {})[y] = c[id].cap }
  }
  console.log('depuis', new Date(m.t[i0]).toISOString(), 'jusqu’à', new Date(m.t[N - 1]).toISOString(), 'heures sans décision', manques)
  for (const id of IDS) { let p = 1000; console.log(id.padEnd(8), Object.entries(an[id]).map(([y, v]) => { const r = v / p; p = v; return y + ' ×' + r.toFixed(2) }).join('  '), ' final ×' + (c[id].cap / 1000).toFixed(2), 'pire baisse', (100 * creux[id]).toFixed(0) + '%', c[id].fini ? 'FINI' : '') }
}
