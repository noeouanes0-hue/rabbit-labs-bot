// node etude/vitesse.mjs <dossier> : départ chaque jour ; délai pour atteindre un gain avant de perdre la moitié, selon la mise.
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
import { nettoyer } from './neutre.mjs'
const m = charger(process.argv[2]), out = {}
nettoyer(m)
for (const d of [0, 12]) {
  const x = preparer(decaler(m, d))
  for (const f of [.5, 1, 1.25, 1.5, 2, 2.5]) {
    const T = []; jouer(x, { sel: 'vol', k: 20, cs: .03, cw: 72, cc: 6, hc: 4, lb: 'meneurs7', lk: 3, lp: .25, bande: .35, ls: 4 * f, lsb: 4 * f, ll: 3 * f, llb: f, trace: T })
    const o = out[f] ??= { j7: [], j30: [], but: { 1.2: [], 1.5: [], 2: [] } }
    // Au plus 60 jours pour conclure ; après une liquidation, plus de départ.
    for (let a = 0; a + 1440 < x.N - 1082; a += 24) {
      if (!(T[a] > .001)) break
      const v = h => (T[Math.min(T.length - 1, a + h)]) / T[a] - 1
      o.j7.push(v(168)); o.j30.push(v(720))
      for (const b in o.but) { let r = [0, 0]; for (let h = 1; h <= 1440; h++) { const g = v(h) + 1; if (g >= +b) { r = [1, h / 24]; break } if (g <= .5) { r = [-1, h / 24]; break } } o.but[b].push(r) }
    }
  }
}
console.log(JSON.stringify(out))
