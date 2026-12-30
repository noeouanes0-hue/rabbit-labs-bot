// Fenêtres inclusives, en heures. Aucun état conservé entre deux marchés.
const semaine = 168
const borne = x => Math.max(-2.5, Math.min(2.5, x))
export const familles = [
  'Tendance', 'Force relative', 'Retour court', 'Cassure', 'Portage',
  'Flux acheteur', 'Pic de volume', 'Faible volatilité', 'Avance BTC',
  'Force sous régime', 'Retour moyen', 'Portage + retour court',
  'Force + cassure + flux', 'Portage + faible vol.', 'Portage + retour moyen'
]

function univers(m, i) {
  const candidats = []
  if (i < 719) return candidats
  for (let s = 0; s < m.symboles.length; ++s) {
    const p = m.c[s]
    if (!(p[i] > 0 && p[i-719] > 0)) continue
    let v = 0
    const volumes = m.v[s]
    for (let j = i-167; j <= i; ++j) v += volumes[j]
    if (v > 0 && Number.isFinite(v)) candidats.push({s, v})
  }
  candidats.sort((a,b) => b.v-a.v || a.s-b.s)
  const actifs = []
  for (const {s} of candidats) {
    let j = i-718
    for (; j < i && m.c[s][j] > 0; ++j) {}
    if (j === i) actifs.push(s)
    if (actifs.length === 40) break
  }
  return actifs
}

function normaliser(x) {
  let n = 0, somme = 0, carres = 0
  for (const a of x) if (Number.isFinite(a)) {
    n++
    somme += a
    carres += a*a
  }
  const mu = somme/n
  const sd = Math.sqrt(Math.max(0,carres/n-mu*mu))
  for (let j=0; j<x.length; j++)
    if (Number.isFinite(x[j])) x[j] = sd > 1e-12 ? borne((x[j]-mu)/sd) : 0
  return x
}

function risque(p, i) {
  let q = 0
  for (let j=i-167; j<=i; j++) {
    const r = Math.log(p[j]/p[j-1])
    q += r*r
  }
  return Math.max(1e-5, Math.sqrt(q/semaine))
}

function scorePortage(m,ids,i,h) {
  const taux = new Float64Array(ids.length)
  for (let a=0; a<ids.length; a++) {
    const f=m.f[ids[a]]
    for (let j=i-h+1; j<=i; j++) taux[a]-=f[j]
  }
  return normaliser(taux)
}

// Le banc partage le même univers et les mêmes volatilités entre variantes.
export function variantes(m, i, echelles = [1]) {
  const ids = univers(m,i)
  const risques = ids.map(s => risque(m.c[s],i))
  const btc = m.symboles.indexOf('BTCUSDT')
  const b = btc < 0 ? null : m.c[btc]
  const rb = b && i>=719 ? risque(b,i) : NaN
  return echelles.map(k => {
    const court = 12*k, long = 168*k
    const lignes = familles.map(() => new Float64Array(ids.length))
    const [tendance, force, retour, cassure, portage, flux, pic, calme, avance, regime, moyen] = lignes
    portage.set(scorePortage(m,ids,i,long))
    const lead = b ? borne(Math.log(b[i]/b[i-court])/(rb*Math.sqrt(court))) : NaN
    const hausse = b && b[i]>b[i-long]
    for (let a=0; a<ids.length; ++a) {
      const s=ids[a], p=m.c[s], vol=m.v[s], achats=m.va[s]
      const sigma=risques[a]
      const variation = h => Math.log(p[i]/p[i-h])/(sigma*Math.sqrt(h))
      tendance[a] = borne((variation(48*k)+variation(long)+variation(336*k))/3)
      force[a] = tendance[a]
      retour[a] = -variation(court)
      moyen[a] = -variation(long)
      let haut=-Infinity, bas=Infinity, v=0, va=0, total=0
      for (let j=i-long+1; j<=i; ++j) {
        haut=Math.max(haut,m.h[s][j])
        bas=Math.min(bas,m.l[s][j])
        total+=vol[j]
        if (j>i-court) {
          v+=vol[j]
          va+=achats[j]
        }
      }
      cassure[a] = haut>bas ? (2*p[i]-haut-bas)/(haut-bas) : 0
      flux[a] = v ? 2*va/v-1 : 0
      pic[a] = -Math.log1p(14*v/total)
      calme[a] = -Math.log(sigma)
      avance[a] = s===btc ? 0 : lead
    }
    for (const j of [1,2,3,5,6,7,10]) normaliser(lignes[j])
    for (let a=0; a<ids.length; a++) {
      regime[a] = hausse ? force[a] : 0
      lignes[11][a] = (portage[a]+retour[a])/2
      lignes[12][a] = (force[a]+cassure[a]+flux[a])/3
      lignes[13][a] = (portage[a]+calme[a])/2
      lignes[14][a] = (portage[a]+moyen[a])/2
    }
    return {ids,lignes}
  })
}

// Candidat de référence figé sur B1–B4. Échec sur B5–B6, voir SIGNAUX.md.
export function scoresPortageTemoin(m, i) {
  const scores = new Float64Array(m.symboles.length).fill(NaN)
  const ids = univers(m,i)
  const portage = scorePortage(m,ids,i,semaine)
  for (let a=0; a<ids.length; ++a) scores[ids[a]] = portage[a]
  return scores
}

// Aucun candidat validé. Préserver la distinction entre abstention et exclusion.
export function calculerScores(m, i) {
  const scores = new Float64Array(m.symboles.length).fill(NaN)
  for (const s of univers(m,i)) scores[s]=0
  return scores
}
