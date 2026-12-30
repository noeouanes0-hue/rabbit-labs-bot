// node etude/retournement.mjs <dossier> : pendant une vente, passer en attente ou à l'achat dès que BTC a repris z depuis son plus bas de h heures.
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer } from './turbo-plus.mjs'
import { nettoyer, cibles, compte } from './neutre.mjs'
const m = charger(process.argv[2]), res = {}, med = l => l.sort((a, b) => a - b)[l.length >> 1]
nettoyer(m)
for (let d = 0; d < 8; d++) {
  const x = preparer(decaler(m, 3 * d)), t = cibles(x), { b, S, N, jb, je, P, my } = x, L = { actuel: t }
  const achat = (i, w) => { const l = P[i].meneurs7.slice(0, 3), p = l.length ? .25 : 0, a = new Map([[jb, w * (1 - p) / 2], [je, w * (1 - p) / 2]]); for (const j of l) a.set(j, (a.get(j) ?? 0) + w * p / l.length); return [...a].flat() }
  for (const h of [72, 168, 336]) {
    const bas = new Float64Array(N); for (let i = 1080; i < N; i++) { let lo = Infinity; for (let k = i - h; k <= i; k++) lo = Math.min(lo, b[k]); bas[i] = lo }
    for (const z of [.06, .1, .15]) for (const w of [0, 1, 3]) L[`${h}h +${z * 100}% ${w ? 'achat x' + w : 'attente'}`] = t.map((l, i) => S[i] < 0 && b[i] / bas[i] - 1 > z ? (w ? achat(i, w) : []) : l)
  }
  for (const [c, l] of [[24, 168], [24, 336]]) for (const w of [0, 1, 3]) L[`moy ${c}/${l} ${w ? 'achat x' + w : 'attente'}`] = t.map((q, i) => S[i] < 0 && my(i, c) > my(i, l) * 1.01 ? (w ? achat(i, w) : []) : q)
  for (const k in L) for (const [suf, cout] of [['', .0006], ['|2', .0012]]) (res[k + suf] ??= []).push(compte(x, L[k], null, 0, 0, 0, cout, { bande: .35 }))
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, R]) => [k, [med(R.map(r => r.r)), Math.min(...R.map(r => r.r)), med(R.map(r => r.creux)), R.filter(r => r.mort).length, 0]]))))
