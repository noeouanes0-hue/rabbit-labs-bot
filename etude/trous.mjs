// node etude/trous.mjs <dossier> : que faire quand Turbo Max attend sans position ? Remplissage par une tendance BTC/ETH courte ou par le neutre 30 jours.
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer } from './turbo-plus.mjs'
import { nettoyer, cibles, classement, compte } from './neutre.mjs'
const m = charger(process.argv[2]), res = {}, med = l => l.sort((a, b) => a - b)[l.length >> 1]
nettoyer(m)
for (let d = 0; d < 6; d++) {
  const x = preparer(decaler(m, 4 * d)), t = cibles(x), rang = classement(x, 30), { my, jb, je } = x
  const vides = t.map((l, i) => l.length ? 0 : i).filter(Boolean), L = {}
  const remplir = f => { const r = t.slice(); let p = []; for (let i = 1080; i + 2 < x.N; i++) { if (t[i].length) { p = []; continue } p = f(i, p); r[i] = p } return r }
  L.actuel = t
  for (const [c, l] of [[6, 72], [24, 168], [24, 480]]) for (const w of [1, 2]) L[`tend${c}/${l} x${w}`] = remplir(i => { const s = Math.sign(my(i, c) - my(i, l)) * w / 2; return [jb, s, je, s] })
  for (const w of [1, 2]) L[`achat BTC x${w}`] = remplir(() => [jb, w / 2, je, w / 2])
  for (const w of [1, 2]) L[`neutre x${w}`] = remplir((i, p) => { if (p.length && i % 72) return p; const g = rang[i - (i - 1080) % 8]; return g?.length >= 10 ? g.slice(0, 5).flatMap(j => [j, w / 5]).concat(g.slice(-5).flatMap(j => [j, -w / 5])) : [] })
  const total = x.N - 1082
  for (const k in L) for (const [suf, cout] of [['', .0006], ['|2', .0012]]) (res[k + suf] ??= []).push({ ...compte(x, L[k], null, 0, 0, 0, cout, { bande: .35 }), v: 100 * vides.length / total })
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, R]) => [k, [med(R.map(r => r.r)), Math.min(...R.map(r => r.r)), med(R.map(r => r.creux)), R.filter(r => r.mort).length, med(R.map(r => r.v))]]))))
