// node etude/limites.mjs <dossier> [n=500] : coût réel d'un ordre limite de Turbo Max, rejoué sur les bougies 1 min de Binance.
// Tirage proportionnel à la taille des ordres. Limite posée au cours d'ouverture ; exécutée si le cours la DÉPASSE d'au moins « marge » ; sinon ordre au marché après M minutes.
import { charger } from './rejeu.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
import { nettoyer } from './neutre.mjs'
const [, , dossier, nb = 500] = process.argv, m = charger(dossier), O = []
nettoyer(m)
jouer(preparer(m), { sel: 'vol', k: 20, ls: 4, lsb: 4, ll: 3, llb: 1, cs: .03, cw: 72, cc: 6, hc: 4, lb: 'meneurs7', lk: 3, lp: .25, bande: .35, ordres: O })
let g = 7; const alea = () => (g = (Math.imul(g, 1664525) + 1013904223) >>> 0) / 4294967296
const cum = []; let tot = 0; for (const o of O) cum.push(tot += Math.abs(o[2]))
const T = Array.from({ length: +nb }, () => { const z = alea() * tot; return O[cum.findIndex(c => c >= z)] }), L = []
let k = 0, rates = 0
await Promise.all(Array.from({ length: 6 }, async () => {
  while (k < T.length) {
    const [j, i, w] = T[k++]
    try {
      const r = await fetch(`https://fapi.binance.com/fapi/v1/klines?symbol=${m.symboles[j]}&interval=1m&startTime=${m.t[i]}&limit=60`, { signal: AbortSignal.timeout(15000) })
      if (r.status === 429 || r.status === 418) { console.error('limite de débit : arrêt'); k = T.length; break }
      const b = r.ok ? await r.json() : []
      if (b.length < 60 || +b[0][0] !== m.t[i]) { rates++; continue }
      L.push({ s: Math.sign(w), o: +b[0][1], h: b.map(x => +x[2]), l: b.map(x => +x[3]), c: b.map(x => +x[4]) })
    } catch { rates++ }
  }
}))
const res = { ordres: O.length, echange: +tot.toFixed(0), n: L.length, rates }
for (const marge of [.0001, .0005]) for (const M of [5, 15, 30, 59]) {
  const C = L.map(x => { for (let a = 0; a < M; a++) if (x.s > 0 ? x.l[a] <= x.o * (1 - marge) : x.h[a] >= x.o * (1 + marge)) return [.0002, 1]; return [.0006 + x.s * (x.c[M - 1] / x.o - 1), 0] })
  const moy = C.reduce((a, c) => a + c[0], 0) / C.length, sd = Math.sqrt(C.reduce((a, c) => a + (c[0] - moy) ** 2, 0) / C.length / C.length)
  res[`marge${marge * 1e4}bp ${M}min`] = `${(moy * 100).toFixed(4)}% ±${(200 * sd).toFixed(4)} exécuté ${(100 * C.filter(c => c[1]).length / C.length).toFixed(0)}%`
}
console.log(dossier, JSON.stringify(res, null, 1))
