// node etude/frais.mjs <dossier> <départs> <configs.json> : { nom: options } appliquées à Turbo Max ; frais simples et doublés.
import { readFileSync } from 'node:fs'
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
const [, , dossier, nb, fic] = process.argv, m = charger(dossier)
for (let j = 0; j < m.c.length; j++) for (let i = 1; i < m.t.length; i++) if (Number.isNaN(m.c[j][i]) && m.c[j][i - 1] > 0) {
  let k = i; while (k < m.t.length && k < i + 72 && Number.isNaN(m.c[j][k])) k++
  if (k < m.t.length && !Number.isNaN(m.c[j][k])) for (let x = i; x < k; x++) { for (const ch of ['o', 'h', 'l', 'c']) m[ch][j][x] = m.c[j][i - 1]; m.v[j][x] = m.va[j][x] = m.f[j][x] = 0 }
}
const med = l => l.sort((a, b) => a - b)[l.length >> 1], out = {}, cfg = JSON.parse(readFileSync(fic))
for (const k in cfg) out[k] = {}
const B = { sel: 'vol', k: 20, cs: .03, cw: 72, cc: 6, hc: 4, lb: 'meneurs7', lk: 3, lp: .25, ls: 4, lsb: 4, ll: 3, llb: 1 }
const res = Object.fromEntries(Object.keys(cfg).flatMap(k => [[k, []], [k + '|2', []]]))
for (let d = 0; d < +nb; d++) { const x = preparer(decaler(m, Math.round(d * 24 / nb))); for (const k in cfg) for (const [suf, cout] of [['', .0006], ['|2', .0012]]) res[k + suf].push(jouer(x, { ...B, ...cfg[k], cout })) }
for (const k in res) { const R = res[k]; out[k] = [med(R.map(r => r.r)), Math.min(...R.map(r => r.r)), med(R.map(r => r.creux)), R.filter(r => r.mort).length, med(R.map(r => r.ech))] }
console.log(JSON.stringify(out))
