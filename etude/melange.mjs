// node etude/melange.mjs <dossier> [départs=12] : poche neutre de 10 % (30 jours, 5 contre 5, 72 h) face à la version en ligne (bande 35 %).
import assert from 'node:assert/strict'
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
import { nettoyer, cibles, classement, compte } from './neutre.mjs'
const m = charger(process.argv[2]), nb = +(process.argv[3] ?? 12), res = {}, med = l => l.sort((a, b) => a - b)[l.length >> 1]
const B = { sel: 'vol', k: 20, ls: 4, lsb: 4, ll: 3, llb: 1, cs: .03, cw: 72, cc: 6, hc: 4, lb: 'meneurs7', lk: 3, lp: .25, bande: .35 }
nettoyer(m)
for (let d = 0; d < nb; d++) {
  const x = preparer(decaler(m, Math.round(d * 24 / nb))), t = cibles(x), rang = classement(x, 30)
  for (const [suf, cout] of [['', .0006], ['|2', .0012]]) for (const [nom, mise] of [['max', 1], ['solide', .5]]) {
    const n = (k, r) => (res[k + suf] ??= []).push(r), o = { bande: .35, mise }
    const seul = compte(x, t, null, 0, 0, 0, cout, o)
    if (mise === 1) { const ref = jouer(x, { ...B, cout }); assert(Math.abs(seul.r / ref.r - 1) < 1e-6, `${seul.r} ${ref.r}`) }
    n(nom, seul); n(nom + ' 10% cash', compte(x, t, null, 0, 0, 0, cout, { ...o, pt: .9 }))
    n(nom + ' 10% neutre', compte(x, t, rang, 5, 72, .1, cout, o)); n(nom + ' 100+10', compte(x, t, rang, 5, 72, .1, cout, { ...o, pt: 1 }))
  }
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, R]) => [k, [med(R.map(r => r.r)), Math.min(...R.map(r => r.r)), med(R.map(r => r.creux)), R.filter(r => r.mort).length, 0]]))))
