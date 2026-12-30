// node etude/turbo-plus.mjs <dossier année> [départs=4] [configs.json] : variantes de Turbo (sélection, coupures, neutre pendant les pauses).
// Signal à la clôture i, exécution à l'ouverture i+1, frais 0,06 % sur l'échangé, financement, liquidation sur extrêmes horaires simultanés.
import { readFileSync } from 'node:fs'
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { robots as gardes } from './baissier-garde.mjs'
import { robots as majeurs } from './hausse-majeurs.mjs'
const DEP = 1080, COUT = +(process.env.COUT ?? .0006)
export const SEL = ['vol', 'faible3', 'faible7', 'faible30', 'fort7', 'finance', 'faible7fin']
export function preparer(m) {
  const n = m.c.length, N = m.t.length, jb = m.symboles.indexOf('BTCUSDT'), je = m.symboles.indexOf('ETHUSDT'), b = m.c[jb], S = new Int8Array(N), V = new Float64Array(N), P = []
  let dernier = null
  // Volume cumulé, pour classer aussi sur 30 jours (sel : 'lent').
  const CV = m.v.map(v => { const a = new Float64Array(N + 1); for (let i = 0; i < N; i++) a[i + 1] = a[i] + (v[i] || 0); return a })
  for (let i = DEP; i + 2 < N; i++) {
    let v = 0; for (let k = i - 71; k <= i; k++) v += (b[k] / b[k - 1] - 1) ** 2
    V[i] = Math.sqrt(v / 3)
    const g = gardes[0].cibler(m, i); S[i] = g.some(x => x) ? -1 : majeurs[0].cibler(m, i).some(x => x) ? 1 : 0
    if (!dernier || (m.t[i] / 3600000 + 1) % 8 === 0) {
      const c = []
      for (let j = 0; j < n; j++) {
        if (!(m.v[j][i] > 0 && m.v[j][i - 24] > 0)) continue
        let q = 0, f = 0; for (let k = i - 23; k <= i; k++) { q += m.v[j][k]; f += m.f[j][k] || 0 }
        const r = h => m.c[j][i - h] > 0 ? m.c[j][i] / m.c[j][i - h] - 1 : 0
        c.push({ j, q, f, r3: r(72), r7: r(168), r30: r(720) })
      }
      c.sort((x, y) => y.q - x.q); const u = c.slice(0, 40).filter(x => x.j !== jb), tri = (l, k) => [...l].sort((x, y) => x[k] - y[k]), sain = u.filter(x => x.f > -.0006)
      const brut = { vol: c.slice(0, 40), lent: c.map(x => ({ j: x.j, q: CV[x.j][i + 1] - CV[x.j][i - 719] })).filter(x => m.c[x.j][i - 720] > 0).sort((x, y) => y.q - x.q).slice(0, 40), faible3: tri(u, 'r3'), faible7: tri(u, 'r7'), faible30: tri(u, 'r30'), fort7: tri(u, 'r7').reverse(), finance: sain, faible7fin: tri(sain, 'r7') }
      const gros = c.slice(0, 12).filter(x => x.r30 > 0); brut.meneurs = tri(gros, 'r30').reverse(); brut.meneurs7 = tri(c.slice(0, 12).filter(x => x.r7 > 0), 'r7').reverse()
      dernier = Object.fromEntries(Object.entries(brut).map(([k, l]) => [k, l.map(x => x.j)]))
    }
    P[i] = dernier
  }
  const C = new Float64Array(N + 1); for (let i = 0; i < N; i++) C[i + 1] = C[i] + b[i]
  const my = (i, h) => (C[i + 1] - C[i + 1 - h]) / h
  // Vote : mêmes règles sur trois durées (baisse 20/30/40 jours, hausse 30/37/44 jours).
  const SS = [[480, 720], [720, 888], [960, 1056]].map(([hb, hh]) => {
    const Z = new Int8Array(N); let garde = 0
    for (let i = DEP; i + 2 < N; i++) {
      if (i === DEP || (m.t[i] / 3600000 + 1) % 8 === 0) garde = b[i] < b[i - hb] && V[i] <= .025 ? 1 : 0
      const court = my(i, 24), bloque = court < b[i - hb] && V[i] <= .025
      Z[i] = garde ? -1 : !bloque && court > my(i, hh) ? 1 : 0
    }
    return Z
  })
  return { m, n, N, jb, je, b, S, V, P, my, SS }
}
// c : { sel, k, ls, ll, ns (vente d'altcoins, BTC en face, pendant les pauses), al (vente d'altcoins pendant la hausse), cs, cl (coupures : variation BTC), hc }
export function jouer(x, c) {
  const { m, n, N, jb, je, b, S, P, my } = x, q = new Float64Array(n), prix = new Float64Array(n), w = new Float64Array(n), sem = []
  let cap = 1, haut = 1, creux = 0, ech = 0, base = 1, mort = false, actifs = [], pauseS = 0, pauseL = 0, tenus = [], vu = null, vp = null, sains = [], vj = new Float64Array(n), ent = new Float64Array(n), bloque = new Uint8Array(n)
  for (let i = DEP; i + 2 < N; i++) {
    // ret : heures de retard entre la décision et l'ordre.
    const e = Math.max(DEP, i - (c.ret || 0)), s = S[e], d = b[e] / b[e - (c.hc || 6)] - 1
    if (c.cs && d > c.cs) pauseS = i + 12
    if (c.cl && d < -c.cl) pauseL = i + 12
    let alt = 0, maj = 0, cb = 0
    // Confirmation : moyenne courte (cc h) du bon côté de la moyenne longue (cw h) ; sinon levier réduit (lsb, llb).
    const conf = !c.cw || s * (my(e, c.cc) - my(e, c.cw)) > 0
    if (c.vote) {
      const f = c.mult ?? 1, monte = my(e, c.cc) > my(e, c.cw)
      for (const Z of x.SS) { if (Z[e] < 0 && i >= pauseS) alt += c.ls * f / 3; if (Z[e] > 0) maj += (monte ? c.ll : c.llb) * f / 3 }
    } else if (s < 0) alt = i < pauseS ? 0 : conf ? c.ls : c.lsb
    else if (s > 0) { if (i >= pauseL) maj = conf ? c.ll : c.llb; alt = c.al || 0 } else if (c.ns) { alt = c.ns; cb = c.ns }
    let l = P[e][s < 0 || !c.selN ? c.sel : c.selN]; w.fill(0); const nv = []
    // colle : une crypto du panier y reste tant qu'elle est dans les « colle » plus échangées.
    if (c.colle) { if (P[e] !== vu) { vu = P[e]; const ok = new Set(l.slice(0, c.colle)), g = tenus.filter(j => ok.has(j)); tenus = [...g, ...l.filter(j => !g.includes(j)).slice(0, c.k - g.length)] } l = tenus }
    // Protection contre les petites cryptos explosives, revue avec le panier. vj : volatilité journalière sur 72 h.
    // vmax : exclues au-delà ; inv : poids en 1/volatilité ; stopj : une vente en perte de stopj est fermée jusqu'au panier suivant.
    if ((c.vmax || c.inv || c.stopj) && P[e] !== vp) {
      vp = P[e]; bloque.fill(0)
      for (const j of new Set([...P[e].vol, ...P[e].lent])) { let a = 0, k = 0; for (let h = e - 71; h <= e; h++) { const z = m.c[j][h] / m.c[j][h - 1] - 1; if (z === z) { a += z * z; k++ } } vj[j] = k > 24 ? Math.sqrt(a / k * 24) : 1 }
      sains = c.vmax ? P[e][c.sel].filter(j => vj[j] <= c.vmax) : P[e][c.sel]
    }
    if (c.vmax && s < 0) l = sains
    // fm(instant de décision) : multiplicateur extérieur de la mise.
    if (c.fm) { const f = c.fm(m.t[e] + 3600000); alt *= f; maj *= f }
    // vc : mise réduite (ou augmentée jusqu'à vm) selon la volatilité du BTC.
    if (c.vc) { const f = Math.min(c.vm ?? 1, Math.max(.4, c.vc / x.V[e])); alt *= f; maj *= f }
    if (alt) {
      const g = Math.min(c.k, l.length); let som = 0
      if (c.inv) for (let k = 0; k < g; k++) som += 1 / Math.max(.03, vj[l[k]])
      for (let k = 0; k < g; k++) {
        const j = l[k]
        if (c.stopj && q[j] < 0 && m.c[j][e] > ent[j] * (1 + c.stopj)) bloque[j] = 1
        if (c.stopj && bloque[j]) continue
        w[j] -= c.inv ? alt * g / c.k / Math.max(.03, vj[j]) / som : alt / c.k; nv.push(j)
      }
    }
    if (cb) { w[jb] += cb; nv.push(jb) }
    // lb : part des achats confiée aux meneurs du marché (lk jetons), le reste sur BTC et ETH.
    if (maj && c.lb) { const t = P[e][c.lb].slice(0, c.lk), p = c.lp ?? 1; if (t.length) { for (const j of t) { w[j] += maj * p / t.length; nv.push(j) } maj *= 1 - p } }
    if (maj) { w[jb] += maj / 2; w[je] += maj / 2; nv.push(jb, je) }
    // App ouverte dur heures par jour dès h0 (UTC). Fermée : tout vendre, ou garder les positions figées (gel).
    const dehors = c.dur && ((m.t[i] / 3600000 + 1 - c.h0) % 24 + 24) % 24 >= c.dur
    if (dehors && !c.gel) { w.fill(0); nv.length = 0 }
    const tous = new Set([...actifs, ...nv]), ref = cap; let pire = 0, gain = 0, not = 0; actifs = []
    for (const j of tous) {
      const o = m.o[j][i + 1], cote = o > 0; let v = dehors && c.gel ? (cote ? q[j] : 0) : cote ? w[j] * ref / o : 0
      // bande : pas d'ordre tant que l'écart à la cible reste petit.
      if (c.bande && v * q[j] > 0 && Math.abs(v - q[j]) < c.bande * Math.abs(v)) v = q[j]
      if (v < 0 && !(q[j] < 0)) ent[j] = o
      ech += Math.abs(v - q[j]) * (cote ? o : prix[j]) / ref
      if (c.ordres && cote && v !== q[j]) c.ordres.push([j, i + 1, (v - q[j]) * o / ref])
      cap -= Math.abs(v - q[j]) * (cote ? o : prix[j]) * (c.cout ?? COUT); q[j] = v; if (!v) continue
      actifs.push(j)
      const fin = m.o[j][i + 2] > 0 ? m.o[j][i + 2] : m.c[j][i + 1], f = v * o * (m.f[j][i + 1] || 0)
      pire += v * ((v > 0 ? m.l[j][i + 1] : m.h[j][i + 1]) - o) - f; gain += v * (fin - o) - f; not += Math.abs(v) * o; prix[j] = fin
    }
    if (cap + pire <= not * .01 || cap + gain <= .01) { cap = .0001; mort = true } else cap += gain
    haut = Math.max(haut, cap); creux = Math.max(creux, 1 - cap / haut)
    if (c.trace) c.trace.push(cap)
    if ((i - DEP) % 168 === 167 || mort) { sem.push(cap / base - 1); base = cap }
    if (mort) break
  }
  return { r: cap, creux, mort, sem, ech }
}
export function grille2() {
  const L = [{ sel: 'vol', k: 20, ls: 4, ll: 2, cw: 0, ref: 1 }]
  for (const [ls, lsb] of [[4, 4], [4, 2], [5, 2], [5, 3], [6, 2], [6, 3], [4, 0], [5, 0], [6, 0]]) for (const [ll, llb] of [[2, 2], [3, 1], [3, 2], [4, 1], [4, 2], [3, 0], [4, 0]])
    for (const cs of [0, .03]) for (const cw of [72, 120, 168, 240]) for (const cc of [6, 24]) L.push({ sel: 'vol', k: 20, ls, lsb, ll, llb, cs, cw, cc })
  return L
}
export function grille() {
  const L = []
  for (const sel of SEL) for (const k of [10, 20]) for (const [cs, cl, hc] of [[0, 0, 6], [.02, .02, 6], [.03, .03, 6], [.03, .03, 12], [.03, 0, 6], [0, .03, 6]]) for (const ns of [0, 1, 2]) for (const al of [0, 1]) L.push({ sel, k, ls: 4, ll: 2, ns, al, cs, cl, hc })
  return L
}
if (import.meta.main) {
  const [, , dossier, nb = 4, fic] = process.argv, base = charger(dossier), X = Array.from({ length: +nb }, (_, d) => preparer(decaler(base, d * 24 / nb)))
  const med = l => [...l].sort((a, b) => a - b)[l.length >> 1]
  console.log(JSON.stringify((fic ? JSON.parse(readFileSync(fic)) : process.env.G2 ? grille2() : grille()).map(c => {
    const R = X.map(x => jouer(x, c)), sem = R.flatMap(x => x.sem).sort((a, b) => a - b)
    return { c, x: med(R.map(x => x.r)), min: Math.min(...R.map(x => x.r)), dd: med(R.map(x => x.creux)), mort: R.filter(x => x.mort).length, s90: sem[Math.floor(sem.length * .9)], s10: sem[Math.floor(sem.length * .1)] }
  })))
}
