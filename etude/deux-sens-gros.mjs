// node etude/deux-sens-gros.mjs <dossier> : les 8 grosses à l'achat ET à la vente selon la tendance, à plusieurs vitesses. Levier total 2 au plus.
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer } from './turbo-plus.mjs'
import { nettoyer, cibles, compte } from './neutre.mjs'
const m = charger(process.argv[2]), res = {}, med = l => l.sort((a, b) => a - b)[l.length >> 1]
nettoyer(m)
const V = { 'heures 6/24': [[6, 24]], '1j/3j': [[24, 72]], '1j/7j': [[24, 168]], '2j/14j': [[48, 336]], '3j/30j': [[72, 720]], '1j/44j': [[24, 1056]], 'mélange rapide': [[6, 24], [24, 72], [24, 168]], 'mélange lent': [[24, 168], [48, 336], [72, 720], [24, 1056]] }
for (let d = 0; d < 6; d++) {
  const x = preparer(decaler(m, 4 * d)), { N, jb, je } = x, t0 = cibles(x), L = {}
  const G = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK'].map(s => m.symboles.indexOf(s + 'USDT')).filter(j => j >= 0)
  const C = new Map(G.map(j => { const a = new Float64Array(N + 1), n = new Float64Array(N + 1), c = x.m.c[j]; for (let i = 0; i < N; i++) { const ok = c[i] > 0; a[i + 1] = a[i] + (ok ? c[i] : 0); n[i + 1] = n[i] + ok } return [j, { a, n }] }))
  const my = (j, i, h) => { const { a, n } = C.get(j), k = n[i + 1] - n[i + 1 - h]; return k === h ? (a[i + 1] - a[i + 1 - h]) / h : NaN }
  L['actuel (Grosses)'] = t0.map(l => !l.length ? l : l[1] < 0 ? G.flatMap(j => [j, -2 / G.length]) : (w => [jb, w, je, w])((l.filter((_, k) => k % 2).reduce((a, b) => a + b)) / 4))
  for (const k in V) for (const seul of [0, 1]) L[`${k} ${seul ? 'BTC décide' : 'chacune'}`] = t0.map((_, i) => {
    const s = j => { let z = 0; for (const [c, l] of V[k]) { const a = my(j, i, c), b = my(j, i, l); if (!(a > 0 && b > 0)) return 0; z += Math.sign(a - b) } return z / V[k].length }
    const g = seul ? s(jb) : 0, r = []; for (const j of G) { const z = seul ? g : s(j); if (z) r.push(j, 2 * z / G.length) } return r
  })
  for (const k in L) for (const [suf, cout] of [['', .0006], ['|2', .0012]]) (res[k + suf] ??= []).push(compte(x, L[k], null, 0, 0, 0, cout, { bande: .35 }))
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, R]) => [k, [med(R.map(r => r.r)), Math.min(...R.map(r => r.r)), med(R.map(r => r.creux)), R.filter(r => r.mort).length, 0]]))))
