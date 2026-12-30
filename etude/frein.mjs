// node etude/frein.mjs <dossier> : Grosses Cryptos dont la mise suit la santé du bot lui-même (repli depuis le plus haut, courbe au-dessus de sa moyenne).
// Rendements horaires de la version ×2, remis à l'échelle ; la mise de l'heure i ne dépend que des heures < i ; chaque changement de mise paie les frais.
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
import { nettoyer } from './neutre.mjs'
const m = charger(process.argv[2]), res = {}, med = l => l.sort((a, b) => a - b)[l.length >> 1]; nettoyer(m)
const G = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK'].map(s => m.symboles.indexOf(s + 'USDT')).filter(j => j >= 0)
const R = { 'x2 fixe': () => 1, 'x3 fixe': () => 1.5, 'x4 fixe': () => 2 }
for (const [h, b] of [[1.5, .5], [2, .5], [2, 1]]) {
  for (const s of [.1, .2, .3]) { R[`repli ${s} x${2 * h}/x${2 * b}`] = e => e.dd < s ? h : b; R[`contre ${s} x${2 * h}/x${2 * b}`] = e => e.dd < s ? b : h }
  for (const j of [10, 20, 40]) R[`moyenne ${j}j x${2 * h}/x${2 * b}`] = e => e.i < j * 24 ? 1 : e.v[e.i] > (e.s[e.i + 1] - e.s[e.i + 1 - j * 24]) / (j * 24) ? h : b
}
for (let d = 0; d < 6; d++) {
  const x = preparer(decaler(m, 4 * d)); for (const p of new Set(x.P.filter(Boolean))) p.g = G
  const T = []; jouer(x, { sel: 'g', k: G.length, cs: .03, cw: 72, cc: 6, hc: 4, lb: null, bande: .35, ls: 2, lsb: 2, ll: 1.5, llb: .5, trace: T })
  // v : courbe de la version ×2 (sert de signal), s : ses sommes cumulées
  const s = [0]; for (const v of T) s.push(s.at(-1) + v)
  const D = []; let hb = 1; for (const v of T) { hb = Math.max(hb, v); D.push(1 - v / hb) }
  for (const k in R) {
    let cap = 1, haut = 1, creux = 0, f = 1, ch = 0
    for (let i = 1; i < T.length; i++) {
      if (i % 8 === 0) { const g = R[k]({ i: i - 1, v: T, s, dd: D[i - 1] }); if (g !== f) { cap *= 1 - Math.abs(g - f) * 2 * .0006; f = g; ch++ } }
      cap *= Math.max(.0001, 1 + f * (T[i] / T[i - 1] - 1)); haut = Math.max(haut, cap); creux = Math.max(creux, 1 - cap / haut)
    }
    const o = res[k] ??= { r: [], dd: [], ch: [] }; o.r.push(cap); o.dd.push(creux); o.ch.push(ch)
  }
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, o]) => [k, [med(o.r), Math.min(...o.r), med(o.dd), med(o.ch)]]))))
