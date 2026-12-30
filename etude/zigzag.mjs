// node etude/zigzag.mjs <dossier> [noms ;] : retour à la moyenne (creux/pics) et écarts entre les 8 grosses (montant acheté = montant vendu), seuls puis mélangés au bot en ligne.
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer } from './turbo-plus.mjs'
import { nettoyer, cibles, compte } from './neutre.mjs'
const m = charger(process.argv[2]), choix = process.argv[3]?.split(';'), res = {}, med = l => l.sort((a, b) => a - b)[l.length >> 1]
nettoyer(m)
const plus = (a, b, p, q) => { const r = new Map(); for (const [l, w] of [[a, p], [b, q]]) for (let k = 0; k < l.length; k += 2) r.set(l[k], (r.get(l[k]) ?? 0) + w * l[k + 1]); return [...r].filter(x => Math.abs(x[1]) > 1e-9).flat() }
for (let d = 0; d < 6; d++) {
  const x = preparer(decaler(m, 4 * d)), { N, jb, je } = x, c = x.m.c, t0 = cibles(x), L = {}
  const G = (process.env.PANIER?.split(' ') ?? ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK']).map(s => m.symboles.indexOf(s + 'USDT')).filter(j => j >= 0)
  const act = L.actuel = t0.map(l => !l.length ? l : l[1] < 0 ? G.flatMap(j => [j, -2 / G.length]) : (w => [jb, w, je, w])((l.filter((_, k) => k % 2).reduce((a, b) => a + b)) / 4))
  // z : écart à la moyenne de h heures, en écarts-types.
  const Z = h => G.map(j => { const r = new Float64Array(N); let s = 0, q = 0, n = 0; for (let i = 0; i < N; i++) { const v = c[j][i], u = c[j][i - h]; if (v > 0) { s += v; q += v * v; n++ } if (u > 0) { s -= u; q -= u * u; n-- } const mu = s / n, sd = Math.sqrt(Math.max(0, q / n - mu * mu)); r[i] = n === h && v > 0 && sd > 0 ? (v - mu) / sd : 0 } return r })
  for (const h of [24, 72, 168]) {
    const z = Z(h)
    for (const seuil of [1.5, 2.5]) for (const calme of [0, 1]) {
      const e = new Int8Array(G.length); L[`creux/pics ${h}h ${seuil}${calme ? ' sans tendance' : ''}`] = t0.map((_, i) => G.flatMap((j, a) => { const v = z[a][i]; if (v > seuil) e[a] = -1; else if (v < -seuil) e[a] = 1; else if (e[a] * v > 0) e[a] = 0; return e[a] && !(calme && act[i]?.length) ? [j, 2 * e[a] / G.length] : [] }))
    }
  }
  for (const h of [6, 24, 72, 168, 720]) for (const [nom, sg] of [['suit', 1], ['contre', -1]]) for (const r of [8, 24]) {
    let p = []; L[`écarts ${nom} ${h}h /${r}h`] = t0.map((_, i) => { if ((i - 1080) % r) return p; const l = G.filter(j => c[j][i] > 0 && c[j][i - h] > 0).sort((a, b) => c[b][i] / c[b][i - h] - c[a][i] / c[a][i - h]), k = Math.min(3, l.length >> 1); return p = l.length < 4 ? [] : [...l.slice(0, k).flatMap(j => [j, sg / k]), ...l.slice(-k).flatMap(j => [j, -sg / k])] })
  }
  for (const k of Object.keys(L)) if (k !== 'actuel') { L[k + ' +50% actuel'] = act.map((a, i) => i in act ? plus(a, L[k][i] ?? [], .5, .5) : a); L[k + ' en plus'] = act.map((a, i) => plus(a, L[k][i] ?? [], 1, .5)) }
  for (const k in L) if (!choix || choix.includes(k)) for (const [suf, cout] of [['', .0006], ['|2', .0012]]) (res[k + suf] ??= []).push(compte(x, L[k], null, 0, 0, 0, cout, { bande: .35 }))
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, R]) => [k, [med(R.map(r => r.r)), Math.min(...R.map(r => r.r)), med(R.map(r => r.creux)), R.filter(r => r.mort).length, 0]]))))
