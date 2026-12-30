// node etude/grosses-vite.mjs <dossier> : vitesse et casse de Grosses Cryptos selon la mise.
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
import { nettoyer } from './neutre.mjs'
const m = charger(process.argv[2]), out = {}, med = l => l.sort((a, b) => a - b)[l.length >> 1]; nettoyer(m)
const G = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK'].map(s => m.symboles.indexOf(s + 'USDT')).filter(j => j >= 0)
for (let d = 0; d < 6; d++) {
  const x = preparer(decaler(m, 4 * d)); for (const p of new Set(x.P.filter(Boolean))) p.g = G
  for (const f of [.5, .75, 1, 1.25, 1.5, 2]) for (const cout of [.0006, .0012]) {
    const T = [], r = jouer(x, { sel: 'g', k: G.length, cs: .03, cw: 72, cc: 6, hc: 4, lb: null, bande: .35, ls: 4 * f, lsb: 4 * f, ll: 3 * f, llb: f, cout, trace: T })
    const o = out[f + (cout > .001 ? '|2' : '')] ??= { r: [], dd: [], mort: 0, n: 0, b: { 1.2: [0, 0, []], 1.5: [0, 0, []], 2: [0, 0, []] } }
    o.r.push(r.r); o.dd.push(r.creux); o.mort += r.mort
    for (let a = 0; a + 1440 < x.N - 1082 && T[a] > .001; a += 24) { o.n++; for (const b in o.b) for (let h = 1; h <= 1440; h++) { const g = (T[a + h] ?? .0001) / T[a]; if (g >= +b) { o.b[b][0]++; o.b[b][2].push(h / 24); break } if (g <= .5) { o.b[b][1]++; break } } }
  }
}
for (const k in out) { const o = out[k]; o.min = Math.min(...o.r); o.r = med(o.r); o.dd = med(o.dd) }
console.log(JSON.stringify(out))
