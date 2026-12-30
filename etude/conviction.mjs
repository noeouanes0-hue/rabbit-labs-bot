// node etude/conviction.mjs <dossier> <départs> [noms séparés par ;] : mise selon la force du signal, et coupures selon le résultat du trade.
import assert from 'node:assert/strict'
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
import { nettoyer, cibles } from './neutre.mjs'
const D = 1080, BANDE = .35, med = l => l.sort((a, b) => a - b)[l.length >> 1]
// force(i) : vrai quand le signal est fort. Tout est connu à la clôture i.
function forces(x, t) {
  const { b, my, V, N, SS, S } = x, age = new Int32Array(N), bas = new Uint8Array(N)
  for (let i = D; i < N; i++) { age[i] = S[i] && S[i] === S[i - 1] ? age[i - 1] + 1 : 0; let lo = Infinity, hi = 0; for (let k = i - 72; k < i; k++) { lo = Math.min(lo, b[k]); hi = Math.max(hi, b[k]) } bas[i] = S[i] < 0 ? b[i] <= lo * 1.01 : b[i] >= hi * .99 }
  return {
    moyennes: i => S[i] * (my(i, 6) - my(i, 72)) > 0, calme: i => V[i] < .018, jeune: i => age[i] < 120, cassure: i => bas[i], accord: i => SS.every(Z => Z[i] === S[i]),
    ample: i => Math.abs(b[i] / b[i - 720] - 1) > .1, jour: i => S[i] * (b[i] / b[i - 24] - 1) > 0
  }
}
// o : { f(i): multiplicateur, stop, prise (baisse depuis le plus haut du trade), repos (h), pyr (ajout par +10 % gagnés) }
function simuler({ m, n, N }, t, o, cout) {
  const q = new Float64Array(n), prix = new Float64Array(n), cible = new Float64Array(n), T = []
  let cap = 1, haut = 1, creux = 0, mort = false, sens = 0, ouv = 1, top = 1, pause = 0, act = new Set()
  for (let i = D; i + 2 < N; i++) {
    const l = t[i], s = l.length ? Math.sign(l[1]) : 0
    if (s !== sens) { sens = s; ouv = top = cap }
    top = Math.max(top, cap)
    if (s && i >= pause && ((o.stop && cap < ouv * (1 - o.stop)) || (o.prise && cap < top * (1 - o.prise)))) { pause = i + o.repos }
    if (i < pause) ouv = top = cap
    let f = i < pause ? 0 : o.f ? o.f(i) : 1
    if (o.pyr) f *= Math.min(1.75, Math.max(.6, 1 + o.pyr * (cap / ouv - 1) * 10))
    const ref = cap; let gain = 0, pire = 0, brut = 0
    for (let a = 0; a < l.length; a += 2) { cible[l[a]] += l[a + 1] * f; act.add(l[a]) }
    for (const j of act) {
      const p = m.o[j][i + 1], ok = p > 0; let v = ok ? cible[j] * ref / p : 0; cible[j] = 0
      if (v * q[j] > 0 && Math.abs(v - q[j]) < BANDE * Math.abs(v)) v = q[j]
      cap -= Math.abs(v - q[j]) * (ok ? p : prix[j]) * cout; q[j] = v
      if (!v) { act.delete(j); continue }
      const fin = m.o[j][i + 2] > 0 ? m.o[j][i + 2] : m.c[j][i + 1], fi = v * p * (m.f[j][i + 1] || 0)
      pire += v * ((v > 0 ? m.l[j][i + 1] : m.h[j][i + 1]) - p) - fi; gain += v * (fin - p) - fi; brut += Math.abs(v) * p; prix[j] = fin
    }
    if (cap + pire <= brut * .01 || cap + gain <= .01) { cap = .0001; mort = true } else cap += gain
    haut = Math.max(haut, cap); creux = Math.max(creux, 1 - cap / haut); T.push(cap)
    if (mort) break
  }
  const v = {}
  for (const but of [1.5, 2]) { const w = v[but] = [0, 0, 0, []]; for (let a = 0; a + 1440 < N - D - 2 && T[a] > .001; a += 24) { w[0]++; for (let h = 1; h <= 1440; h++) { const g = (T[a + h] ?? .0001) / T[a]; if (g >= but) { w[1]++; w[3].push(h / 24); break } if (g <= .5) { w[2]++; break } } } }
  return { r: cap, creux, mort, v }
}
const [, , dossier, nb, choix] = process.argv, m = charger(dossier), R = {}
nettoyer(m)
for (let d = 0; d < +nb; d++) {
  const x = preparer(decaler(m, Math.round(d * 24 / nb))), t = cibles(x), F = forces(x, t), L = { actuel: {}, 'x1.5': { f: () => 1.5 } }
  for (const k in F) { L[`${k} 1.5/1`] = { f: i => F[k](i) ? 1.5 : 1 }; L[`${k} 1.5/.5`] = { f: i => F[k](i) ? 1.5 : .5 } }
  for (const s of [.1, .2, .3]) for (const repos of [12, 48]) { L[`stop ${s} ${repos}h`] = { stop: s, repos }; L[`suiveur ${s} ${repos}h`] = { prise: s, repos } }
  for (const p of [.25, .5, -.25]) L[`pyramide ${p}`] = { pyr: p }
  for (const k in L) if (!choix || choix.split(';').includes(k)) for (const [suf, cout] of [['', .0006], ['|2', .0012]]) (R[k + suf] ??= []).push(simuler(x, t, L[k], cout))
  const ref = jouer(x, { sel: 'vol', k: 20, ls: 4, lsb: 4, ll: 3, llb: 1, cs: .03, cw: 72, cc: 6, hc: 4, lb: 'meneurs7', lk: 3, lp: .25, bande: BANDE })
  assert(Math.abs(R.actuel.at(-1).r / ref.r - 1) < 1e-6, R.actuel.at(-1).r + ' ' + ref.r)
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(R).map(([k, l]) => [k, { r: med(l.map(a => a.r)), min: Math.min(...l.map(a => a.r)), dd: med(l.map(a => a.creux)), mort: l.filter(a => a.mort).length, v: Object.fromEntries([1.5, 2].map(b => [b, [0, 1, 2].map(z => l.reduce((s, a) => s + a.v[b][z], 0)).concat([l.flatMap(a => a.v[b][3])])])) }]))))
