// node etude/vote.mjs <dossier> : un signal ou un vote de trois, pour plusieurs mises.
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
const m = charger(process.argv[2])
for (let j = 0; j < m.c.length; j++) for (let i = 1; i < m.t.length; i++) if (Number.isNaN(m.c[j][i]) && m.c[j][i - 1] > 0) {
  let k = i; while (k < m.t.length && k < i + 72 && Number.isNaN(m.c[j][k])) k++
  if (k < m.t.length && !Number.isNaN(m.c[j][k])) for (let x = i; x < k; x++) { for (const ch of ['o', 'h', 'l', 'c']) m[ch][j][x] = m.c[j][i - 1]; m.v[j][x] = m.va[j][x] = m.f[j][x] = 0 }
}
const X = Array.from({ length: 12 }, (_, d) => preparer(decaler(m, 2 * d))), med = l => l.sort((a, b) => a - b)[6], out = {}
const B = { sel: 'vol', k: 20, cs: .03, cw: 72, cc: 6, hc: 4, lb: 'meneurs7', lk: 3, lp: .25 }
for (const vote of [0, 1]) for (const f of [.5, .75, 1, 1.25, 1.5, 2, 2.5]) for (const cout of [.0006, .0012]) {
  const R = X.map(x => jouer(x, { ...B, vote, cout, ls: 4 * f, lsb: 4 * f, ll: 3 * f, llb: f }))
  out[`${vote ? 'vote' : 'seul'} x${f}${cout > .001 ? ' frais2' : ''}`] = [med(R.map(r => r.r)), Math.min(...R.map(r => r.r)), med(R.map(r => r.creux)), R.filter(r => r.mort).length]
}
console.log(JSON.stringify(out))
