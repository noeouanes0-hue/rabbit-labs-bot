import { fileURLToPath } from 'node:url'
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { jouerLevier } from './examen-levier.mjs'

// Même ordre de calcul que dans Agité, avant la sélection par volume.
function signal(b, i) {
  let recent = 0, variance = 0
  for (let k = 0; k < 24; k++) recent += b[i - k] / 24
  for (let k = i - 71; k <= i; k++) variance += (b[k] / b[k - 1] - 1) ** 2
  return { recent, v: variance / 3, ref: b[i - 720] }
}

function moyenne(b, i, h) {
  let s = 0
  for (let k = 0; k < h; k++) s += b[i - k]
  return s / h
}

function robot(mode, court, long, seuil) {
  return Object.freeze({
    nom: [mode, court, long, seuil].join('/'), famille: 'Majeurs',
    params: Object.freeze({ mode, court, long, seuil }),
    cibler(m, i) {
      const w = new Float64Array(m.c.length)
      const j = m.symboles.indexOf('BTCUSDT'), b = m.c[j]
      if (!b || i < Math.max(720, long - 1)) return w
      const { recent, v, ref } = signal(b, i)
      if (recent > 0 && recent < ref && v <= .025 ** 2) return w
      if (mode === 'temoin') { w[j] = 1; return w }
      if (!(ref > 0 && Number.isFinite(v))) return w

      const a = moyenne(b, i, court), z = moyenne(b, i, long)
      if (!(a > z && z > 0)) return w
      if (mode === 'calme' && !(v <= (seuil / 100) ** 2)) return w
      if (mode === 'repli' && !(b[i] <= a * (1 + seuil / 100))) return w
      if (mode === 'elan' && !(a > z * (1 + seuil / 100))) return w
      if (mode === 'mois' && !(recent > ref * (1 + seuil / 100))) return w
      w[j] = .5
      const e = m.symboles.indexOf('ETHUSDT')
      if (e >= 0 && m.c[e][i] > 0) w[e] = .5
      return w
    }
  })
}

export const robots = Object.freeze([robot('elan', 24, 1056, 0)])

const temoin = robot('temoin', 0, 0, 0)
const depart = 1080, cout = .0006

// Les autres contrats ont toujours un poids nul.
function chargerAn(an) {
  const m = charger(fileURLToPath(new URL('./annees/' + an, import.meta.url)))
  const symboles = ['BTCUSDT', 'ETHUSDT']
  const champs = ['o', 'h', 'l', 'c', 'v', 'va', 'f']
  return { ...m, symboles, ...Object.fromEntries(champs.map(x =>
    [x, symboles.map(s => m[x][m.symboles.indexOf(s)])])) }
}

function grille() {
  const essais = new Map()
  function ajouter(r) { essais.set(r.nom, r) }
  for (const [mode, seuils] of Object.entries({
    calme: [2.5,4,6], repli: [-1,0,1], elan: [0,2,5], mois: [0,5,10]
  })) {
    for (const h of [6,24,72]) for (const l of [168,360,720,1080]) {
      for (const s of seuils) ajouter(robot(mode,h,l,s))
    }
  }
  for (const l of [864,960,1008,1056,1080]) {
    for (const h of [12,18,24,30,36]) ajouter(robot('elan',h,l,0))
  }
  return [...essais.values(), temoin]
}

// Aucun signal ne dépend de l'horloge ni de données antérieures au départ
// de la fenêtre décalée. Les poids sont partagés uniquement dans le banc.
function mesurer(marches, r, retrait = -1) {
  const poids = []
  const base = marches[0]
  for (let i = depart; i+2 < base.t.length; i++) {
    const w = r.cibler(base,i)
    if (retrait >= 0) w[retrait] = 0
    poids[i] = w
  }
  return [1,2].map(L => {
    const runs = marches.map((m,d) => jouerLevier(m, {
      cibler: (_,i) => poids[i+2*d]
    }, L, {cout,depart})).sort((a,b) => a.r-b.r)
    return {
      med: runs[6].r, min: runs[0].r,
      dd: Math.max(...runs.map(x => x.creux)),
      liq: runs.filter(x => x.liquide).length,
      expo: runs[6].exposition/L
    }
  })
}

if (import.meta.main) {
  const ans = [2021,2023,2025]
  const marches = ans.map(an => {
    const m = chargerAn(an)
    return Array.from({length:12}, (_,d) => decaler(m,2*d))
  })
  const pct = x => (100*x).toFixed(2)
  const essais = grille()
  console.log(essais.length-1, 'configurations + témoin')
  const scores = essais.map(r => ({r, bilan:marches.map(ms => mesurer(ms,r))}))
  for (const k of [0,1]) {
    const classement = scores.map(({r,bilan}) => {
      const t = bilan.map(a => a[k])
      const pire = Math.min(...t.map(x => x.med))
      const ratio = pire / Math.max(...t.map(x => x.dd))
      return {r,t,pire,ratio}
    }).sort((a,b) => b.pire-a.pire || b.ratio-a.ratio)
    console.log('L',k+1,'rang nom pire% ratio puis par année méd% min% creuxMax% liq expo%')
    for (const [i,{r,t,pire,ratio}] of classement.entries()) {
      if (i<8 || r===temoin || r.params.mode==='elan' && !r.params.seuil || process.argv.includes('--tout'))
        console.log(i+1,r.nom,pct(pire),ratio.toFixed(3),...t.flatMap(x =>
          [pct(x.med),pct(x.min),pct(x.dd),x.liq,pct(x.expo)]))
    }
  }
  for (const r of robots) for (const [i,ms] of marches.entries()) {
    for (const j of [0,1]) {
      console.log(r.nom,ans[i],'sans',ms[0].symboles[j],...mesurer(ms,r,j).flatMap(x =>
        [pct(x.med),pct(x.min),pct(x.dd),x.liq]))
    }
  }
}
