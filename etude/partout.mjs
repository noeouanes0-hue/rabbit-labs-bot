// node etude/partout.mjs <dossier> <nom> : Turbo Max et Deux Sens dans des conditions jamais utilisées pour les régler.
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
const [, , dossier, nom] = process.argv, m = charger(dossier)
// Pannes de plateforme : prolonger le dernier cours, volume nul.
for (let j = 0; j < m.c.length; j++) for (let i = 1; i < m.t.length; i++) if (Number.isNaN(m.c[j][i]) && m.c[j][i - 1] > 0) {
  let k = i; while (k < m.t.length && k < i + 72 && Number.isNaN(m.c[j][k])) k++
  if (k < m.t.length && !Number.isNaN(m.c[j][k])) for (let x = i; x < k; x++) { for (const ch of ['o', 'h', 'l', 'c']) m[ch][j][x] = m.c[j][i - 1]; m.v[j][x] = m.va[j][x] = m.f[j][x] = 0 }
}
const MAX = { sel: 'vol', k: 20, ls: 4, lsb: 4, ll: 3, llb: 1, cs: .03, cw: 72, cc: 6, hc: 4, lb: 'meneurs7', lk: 3, lp: .25 }, DUO = { sel: 'vol', k: 20, ls: 2, ll: 1, cw: 0 }, DEMI = { ...MAX, ls: 2, lsb: 2, ll: 1.5, llb: .5 }
const med = l => [...l].sort((a, b) => a - b)[l.length >> 1], out = {}
const bilan = (X, c) => { const R = X.map(x => jouer(x, c)); return { x: med(R.map(r => r.r)), min: Math.min(...R.map(r => r.r)), dd: med(R.map(r => r.creux)), mort: R.filter(r => r.mort).length, n: R.length } }
const X = Array.from({ length: 12 }, (_, d) => preparer(decaler(m, 2 * d)))
for (const [n, B] of Object.entries({ MAX, DEMI, DUO })) {
  out[n] = bilan(X, B)
  for (const [k, o] of Object.entries({ 'retard 1h': { ret: 1 }, 'retard 3h': { ret: 3 }, 'frais x1,5': { cout: .0009 }, 'frais x2': { cout: .0012 } })) out[`${n} ${k}`] = bilan(X, { ...B, ...o })
}
// Dix moitiés de cryptos tirées au hasard, BTC et ETH toujours présents.
let g = 7; const alea = () => (g = (g * 1103515245 + 12345) % 2147483648) / 2147483648, moities = []
for (let t = 0; t < 10; t++) {
  const ids = m.symboles.map((s, j) => j).filter(j => ['BTCUSDT', 'ETHUSDT'].includes(m.symboles[j]) || alea() < .5)
  moities.push(preparer({ ...m, symboles: ids.map(j => m.symboles[j]), ...Object.fromEntries(['o', 'h', 'l', 'c', 'v', 'va', 'f'].map(k => [k, ids.map(j => m[k][j])])) }))
}
for (const [n, B] of Object.entries({ MAX, DEMI, DUO })) out[n + ' moitiés'] = bilan(moities, B)
const b = X[0].b; out.BTC = { x: b[X[0].N - 1] / b[1080] }
console.log(JSON.stringify({ nom, cryptos: m.c.length, out }))
