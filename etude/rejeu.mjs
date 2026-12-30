import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { creerPortefeuille } from '../js/portefeuille.js'

const H = 3600000
export function charger(dossier) {
  const symboles = readdirSync(dossier).filter(x => !x.startsWith('_') && x.endsWith('.json'))
    .sort().map(x => x.slice(0,-5))
  const donnees = symboles.map(s => JSON.parse(readFileSync(join(dossier,s+'.json'),'utf8')))
  const min = Math.min(...donnees.map(d => d.k[0]?.[0] ?? Infinity))
  const max = Math.max(...donnees.map(d => d.k.at(-1)?.[0] ?? -Infinity))
  if (!Number.isFinite(min)) throw Error('Aucun cours')
  const t = Float64Array.from({length: 1+(max-min)/H}, (_,i) => min+i*H)
  const m = { t, symboles }
  const champs = ['o','h','l','c','v','va','f']
  for (const champ of champs) m[champ] = []
  donnees.forEach(({k,f}, j) => {
    const colonnes = champs.map(champ => m[champ][j] = new Float64Array(t.length).fill(NaN))
    for (const ligne of k) {
      const i = (ligne[0]-min)/H
      for (let a=0; a<6; a++) colonnes[a][i] = ligne[a+1]
      colonnes[6][i] = 0
    }
    for (const [ms,taux] of f) {
      const i = Math.floor((ms-min)/H)
      if (Number.isFinite(colonnes[6][i])) colonnes[6][i] += taux
    }
    donnees[j] = null
  })
  return m
}

export function provisoire(m,i) {
  const s = new Float64Array(m.c.length).fill(NaN)
  const ids = []
  for (let j=0; j<s.length; j++) {
    const r = m.c[j][i]/m.c[j][i-24]-1
    if (Number.isFinite(r)) { ids.push(j); s[j]=r }
  }
  ids.sort((a,b) => s[a]-s[b])
  for (let a=0; a<ids.length;) {
    let b=a+1
    while (b<ids.length && s[ids[b]]===s[ids[a]]) b++
    const rang = (a+b-ids.length)/Math.max(1,ids.length-1)
    while (a<b) s[ids[a++]]=rang
  }
  return s
}

// Blocs circulaires de 7 jours sur la durée observée. Ruine économique
// dès -80 % du plus-haut, y compris en séance. Graine fixe pour comparer.
function bootstrap(jours, essais) {
  if (!jours.length || !essais) return NaN
  let graine=12345, pertes=0
  for (let b=0; b<essais; b++) {
    let p=1, haut=1, k=0
    for (let i=0; i<jours.length; i++) {
      if (i%7===0) {
        graine=(Math.imul(graine,1664525)+1013904223)>>>0
        k=Math.floor(graine/4294967296*jours.length)
      }
      const j=jours[k++ % jours.length]
      if (p*j.bas <= haut*0.2 || j.dd>=0.8) { pertes++; break }
      haut=Math.max(haut,p*j.haut)
      p*=j.facteur
    }
  }
  return pertes/essais
}

// [debut, fin[ en indices de bougies exécutées. Le premier signal est à debut-1.
// Fonds en USDT, quantités linéaires. Les frais portent sur le delta de notionnel.
export function rejouer(m, { scores=provisoire, portefeuille=creerPortefeuille(),
  debut=0, fin=m.t.length, cout=0.0006, maintien=0.005, initial=10000, essais=1000 }={}) {
  if (!(Number.isInteger(debut) && Number.isInteger(fin) && initial>0 && debut>=0 && fin>debut && fin<=m.t.length && cout>=0 && maintien>=0))
    throw new RangeError('Plage ou capital invalide')
  const n=m.c.length, capital=new Float64Array(fin-debut)
  const q=new Float64Array(n), entree=new Float64Array(n), poids=new Float64Array(n)
  const sorties=new Float64Array(n), jours=[]
  let p=initial, sommet=p, pireBaisse=0, rotation=0, frais=0, financement=0
  let liquidation=null, stops=0, disparitions=0, exposition=0
  let base=p, haut=p, bas=p, dd=0
  function marquer(x) {
    haut=Math.max(haut,x)
    bas=Math.min(bas,x)
    dd=Math.max(dd,1-x/haut)
    sommet=Math.max(sommet,x)
    pireBaisse=Math.max(pireBaisse,1-x/sommet)
  }
  function negocier(montant, reference) {
    rotation+=montant/reference
    frais+=montant*cout
    p-=montant*cout
  }
  for (let i=debut; i<fin; i++) {
    if (i>0 && p>0) {
      for (let j=0; j<n; j++) poids[j]=q[j] ? q[j]*m.c[j][i-1]/p : 0
      const signal=typeof scores==='function' ? scores(m,i-1) : scores[i-1]
      const cible=portefeuille.cibler(m,i-1,signal,poids,p,sommet)
      const precedent=p
      let marge=0
      sorties.fill(0)
      for (let j=0; j<n; j++) {
        if (!q[j]) continue
        const o=m.o[j][i], dernier=m.c[j][i-1]
        if (!(o>0)) {
          // Faute de cotation, règlement au dernier cours connu avec frais.
          negocier(Math.abs(q[j]*dernier),precedent)
          q[j]=0
          disparitions++
          continue
        }
        const flux=q[j]*o*(m.f[j][i] || 0)
        financement+=flux
        p+=q[j]*(o-dernier)-flux
        marge+=Math.abs(q[j]*o)*maintien
        if (portefeuille.stop && Math.sign(q[j])*(o/entree[j]-1)<=-portefeuille.stop)
          sorties[j]=o
      }
      if (p<=marge) p=0
      marquer(p)
      const reference=p
      let perte=0, brut=0, fraisStop=0, nbStops=0
      marge=0
      for (let j=0; j<n && p>0; j++) {
        const o=m.o[j][i]
        if (!(o>0)) continue
        if (!Number.isFinite(cible[j])) throw Error('Poids invalide')
        if (sorties[j]) stops++
        const nouvelle=sorties[j] ? 0 : cible[j]*reference/o
        const delta=nouvelle-q[j]
        if (delta) negocier(Math.abs(delta)*o,reference)
        if (nouvelle*q[j]<=0) entree[j]=o
        else if (nouvelle*delta>0) entree[j]+=(o-entree[j])*delta/nouvelle
        q[j]=nouvelle
        if (!nouvelle) continue
        brut+=Math.abs(nouvelle*o)
        const sens=Math.sign(nouvelle)
        let adverse=sens>0 ? m.l[j][i] : m.h[j][i]
        if (!(adverse>0 && m.c[j][i]>0)) {
          sorties[j]=adverse=o
          disparitions++
        }
        if (portefeuille.stop) {
          const seuil=entree[j]*(1-sens*portefeuille.stop)
          if (sens*(adverse-seuil)<=0) {
            adverse=sorties[j]=seuil
            nbStops++
          }
        }
        perte+=nouvelle*(o-adverse)
        marge+=Math.abs(nouvelle*adverse)*maintien
        if (sorties[j]) fraisStop+=Math.abs(nouvelle*adverse)*cout
      }
      // Scénario prudent : tous les extrêmes défavorables simultanés.
      if (p-perte<=marge || p-perte<=fraisStop) { p=0; liquidation=i }
      else {
        stops+=nbStops
        exposition+=brut/reference
        marquer(p-perte-fraisStop)
        for (let j=0; j<n; j++) {
          if (!q[j]) continue
          p+=q[j]*((sorties[j] || m.c[j][i])-m.o[j][i])
          if (sorties[j]) {
            negocier(Math.abs(q[j]*sorties[j]),reference)
            q[j]=0
          }
        }
        if (p<=0) { p=0; liquidation=i }
      }
      marquer(p)
    }
    capital[i-debut]=p
    if ((i-debut+1)%24===0 || i===fin-1) {
      if (base>0) jours.push({facteur:p/base, haut:haut/base, bas:bas/base, dd})
      haut=bas=base=p
      dd=0
    }
  }
  const duree=capital.length/24
  let somme=0, carres=0, gagnants=0
  for (const {facteur} of jours) {
    somme+=facteur-1
    carres+=(facteur-1)**2
    if (facteur>1) gagnants++
  }
  const N=jours.length
  const volatilite=Math.sqrt(365*Math.max(0,carres-somme*somme/N)/Math.max(1,N-1))
  const stats={ final:p, croissanceJour:Math.expm1(Math.log(p/initial)/duree), volatilite,
    sharpe:volatilite ? 365*somme/N/volatilite : null, pireBaisse,
    joursGagnants:gagnants/N, rotationJour:rotation/duree, frais, financement,
    levierMoyen:exposition/capital.length, liquidation, stops, disparitions,
    ruine:bootstrap(jours,essais) }
  return {capital,stats}
}

if (import.meta.main) {
  const m=charger(process.argv[2])
  const url=new URL('../js/signaux.js',import.meta.url)
  const scores=existsSync(url) && !process.argv.includes('--provisoire')
    ? (await import(url)).calculerScores : provisoire
  console.log(scores.name, m.symboles.length, m.t.length)
  if (process.argv.includes('--courbe')) {
    const serie=Array.from({length:m.t.length-1},(_,i)=>scores(m,i).slice())
    console.table([0.2,0.4,0.8,1.2,1.6].map(volCible=>{
      const portefeuille=creerPortefeuille({volCible})
      const {stats:s}=rejouer(m,{scores:serie,portefeuille,essais:10000})
      const blocs=Array.from({length:5},(_,k)=>{
        const debut=Math.floor(k*m.t.length/5), fin=Math.floor((k+1)*m.t.length/5)
        const {stats}=rejouer(m,{scores:serie,portefeuille,debut,fin,essais:0})
        return (100*(stats.final/10000-1)).toFixed(1)
      })
      return { volCible, levier:s.levierMoyen, final:s.final, croissanceJour:s.croissanceJour,
        vol:s.volatilite, pireBaisse:s.pireBaisse, ruine:s.ruine, blocs:blocs.join(' ') }
    }))
  } else {
    const {stats}=rejouer(m,{scores})
    console.log(stats)
    if (!stats.rotationJour && scores!==provisoire)
      console.warn("Aucun ordre avec ces signaux. Option --provisoire pour le classement à 24 h.")
  }
}
