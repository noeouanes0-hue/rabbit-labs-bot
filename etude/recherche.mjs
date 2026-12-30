import {readFileSync, readdirSync, existsSync} from 'node:fs'
import {setTimeout as attendre} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {calculerScores, scoresPortageTemoin, familles, variantes} from '../js/signaux.js'

const dossier = new URL('./visibles/',import.meta.url)
const fichier = nom => new URL(nom,dossier)
const heure = 3600000, frais = 0.0006
const champs = ['o','h','l','c','v','va','f']
const noms = [...familles, ...familles.map(nom=>'Inverse · '+nom)]
const echelles = [0.5,1,2], essais = noms.length*echelles.length
const somme = x => x.reduce((a,b)=>a+b,0)
const date = t => new Date(t).toISOString().slice(0,10)
const pct = r => (100*r).toFixed(1)+' %'
const mediane = x => [...x].sort((a,b)=>a-b)[1]

async function charger() {
  while (!existsSync(fichier('_fini.json'))) await attendre(2000)
  const m = {symboles:[]}
  for (const nom of champs) m[nom]=[]
  const fichiers = readdirSync(dossier).filter(x=>!x.startsWith('_') && x.endsWith('.json')).sort()
  let debut=Infinity, fin=-Infinity, n=0
  // Une passe sur les JSON. Les données compactes sont libérées à l'alignement.
  const series=[]
  for (const nom of fichiers) {
    const {k,f}=JSON.parse(readFileSync(fichier(nom),'utf8'))
    if (!k.length) continue
    const a=k[0][0], b=k.at(-1)[0]
    debut=Math.min(debut,a)
    fin=Math.max(fin,b)
    const donnees=champs.map(()=>new Float64Array((b-a)/heure+1).fill(NaN))
    let precedent=-Infinity
    for (const ligne of k) {
      const t=ligne[0], j=(t-a)/heure
      assert(t>precedent && Number.isInteger(j) && t%heure===0)
      precedent=t
      for (let l=0;l<6;l++) donnees[l][j]=ligne[l+1]
      donnees[6][j]=0
    }
    for (const [t,r] of f) {
      const j=Math.floor((t-a)/heure)
      if (j>=0 && j<donnees[6].length) donnees[6][j]+=Number(r)
    }
    n+=k.length
    series.push({a,donnees})
    m.symboles.push(nom.slice(0,-5))
  }
  assert(m.symboles.includes('BTCUSDT'))
  m.t=Float64Array.from({length:1+(fin-debut)/heure},(_,j)=>debut+j*heure)
  for (const {a,donnees} of series) {
    for (const [l,nom] of champs.entries()) {
      const x=new Float64Array(m.t.length).fill(NaN)
      x.set(donnees[l],(a-debut)/heure)
      m[nom].push(x)
      donnees[l]=null
    }
  }
  console.log(m.symboles.length,'symboles',n,'bougies',date(debut),date(fin))
  return m
}

function tester(m,i) {
  // Copie courte avec 48 heures futures. Toutes les valeurs postérieures changent.
  const extrait = fin => {
    const x={symboles:m.symboles,t:m.t.slice(i-749,fin)}
    for (const nom of champs) x[nom]=m[nom].map(a=>a.slice(i-749,fin))
    return x
  }
  const x=extrait(i+49), attendu=calculerScores(m,i)
  assert.deepEqual(calculerScores(extrait(i+1),749),attendu)
  const avant=variantes(x,749,echelles)
  assert.equal(attendu.filter(Number.isFinite).length,avant[0].ids.length)
  const temoin=scoresPortageTemoin(m,i)
  assert(temoin.some(v=>v>0) && temoin.some(v=>v<0))
  assert.deepEqual(avant[0].ids.map(s=>temoin[s]), Array.from(avant[1].lignes[4]))
  assert.deepEqual(scoresPortageTemoin(extrait(i+1),749),temoin)
  assert(avant[0].ids.every(s=>attendu[s]===0))
  assert(avant[0].ids.length && avant[0].ids.length<=40)
  assert.deepEqual(calculerScores(x,749),attendu)
  for (const nom of champs) for (const a of x[nom]) a.fill(999999,750)
  x.t.fill(-1,750)
  assert.deepEqual(calculerScores(x,749),attendu)
  assert.deepEqual(scoresPortageTemoin(x,749),temoin)
  assert.deepEqual(variantes(x,749,echelles),avant)
  assert(calculerScores(x,718).every(Number.isNaN))
}

function compte() {
  return {poids:new Map(), jours:[], faillite:false}
}

// Une position fixe en unités de contrat entre deux ouvertures UTC.
// Le financement de l'ouverture de sortie revient à la position sortante.
function prix(m,s,j) {
  const origine=m.o[s][j]
  if (!(origine>0)) return null
  let financement=0, dernier=origine
  for (let h=j; h<j+24; h++) {
    if (!(m.c[s][h]>0 && m.o[s][h+1]>0))
      return {ratio:(m.c[s][h]>0 ? m.c[s][h] : dernier)/origine, financement, sortie:true}
    dernier=m.o[s][h+1]
    financement+=m.f[s][h+1]*dernier/origine
  }
  return {ratio:dernier/origine,financement,sortie:false}
}

function passer(c,ids,x,cours,fin) {
  const contributions=new Map(), futur=new Map()
  let rotation=0, pnl=0, portage=0
  let norme=0
  for (const a of x) if (Number.isFinite(a)) norme+=Math.abs(a)
  norme=Math.max(norme,0.25*x.length,1e-10)
  const anciens=c.poids
  for (let a=0;a<ids.length;a++) {
    const s=ids[a], p=cours[a]
    if (!p || !Number.isFinite(x[a])) continue
    const w=x[a]/norme
    const echange=Math.abs(w-(anciens.get(s)??0))
    anciens.delete(s)
    const liquidation=fin || p.sortie
    const volume=echange+(liquidation ? Math.abs(w*p.ratio) : 0)
    const r=w*(p.ratio-1-p.financement)-frais*volume
    contributions.set(s,r)
    rotation+=volume
    portage-=w*p.financement
    pnl+=r
    if (!liquidation && w) futur.set(s,w*p.ratio)
  }
  for (const [s,w] of anciens) {
    rotation+=Math.abs(w)
    pnl-=frais*Math.abs(w)
    contributions.set(s,-frais*Math.abs(w))
  }
  if (pnl<=-1 || !Number.isFinite(pnl)) c.faillite=true
  for (const [s,w] of futur) futur.set(s,w/(1+pnl))
  c.poids=futur
  c.jours.push({pnl,rotation,portage,contributions})
}

// Borne unilatérale simultanée par Bonferroni. Queue normale via erfc.
function seuil() {
  let a=0,b=8
  for (let i=0;i<50;i++) {
    const z=(a+b)/2, t=1/(1+0.2316419*z)
    const p=Math.exp(-z*z/2)/Math.sqrt(2*Math.PI)*t*
      (0.319381530+t*(-0.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))))
    if (p>0.05/essais) a=z
    else b=z
  }
  return b
}
const critique=seuil()

function stats(c,dates,a,b) {
  const jours=c.jours.slice(a,b), n=jours.length
  const mois=new Map(), actifs=new Map()
  let capital=1, haut=1, dd=0, rotation=0, portage=0
  for (const [j,d] of jours.entries()) {
    capital*=1+d.pnl
    haut=Math.max(haut,capital)
    dd=Math.min(dd,capital/haut-1)
    rotation+=d.rotation
    portage+=d.portage
    const cle=dates[a+j].slice(0,7)
    mois.set(cle,(mois.get(cle)??0)+d.pnl)
    for (const [s,r] of d.contributions) actifs.set(s,(actifs.get(s)??0)+r)
  }
  const r=jours.map(d=>d.pnl), total=somme(r), mu=total/n
  let x=r.map(v=>v-mu)
  const cov=h=>{
    let q=0
    for (let j=h;j<n;j++) q+=x[j]*x[j-h]
    return q/n
  }
  const v=cov(0)
  // Fonction d'influence du Sharpe journalier, en unités de rendement.
  if (v) x=x.map(y=>y-0.5*mu*(y*y/v-1))
  let hac=cov(0)
  for (let h=1;h<=7;h++) hac+=2*(1-h/8)*cov(h)
  const sr=v ? mu*Math.sqrt(365/v) : 0
  const corr=v ? sr-critique*Math.sqrt(365*Math.max(0,hac)/(n*v)) : 0
  const meilleur = m => [...m].sort((u,v)=>v[1]-u[1])[0]??['—',0]
  const [mo,rm]=meilleur(mois), [s,rs]=meilleur(actifs)
  const horsMois=jours.reduce((v,d,j)=>dates[a+j].startsWith(mo)?v:v*(1+d.pnl),1)-1
  const horsActif=jours.reduce((v,d)=>v*(1+d.pnl-(d.contributions.get(s)??0)),1)-1
  return {net:capital-1,dd,sr,corr,rotation:rotation/n,portage,mo,s,
    horsMois,horsActif, viable:total>Math.max(rm,rs) && capital>1 && horsMois>0 && horsActif>0}
}

const m=await charger()
const dates=[], indices=[]
for (let j=720;j+24<m.t.length;j++) if (m.t[j]%(24*heure)===0) {
  dates.push(date(m.t[j]))
  indices.push(j-1)
}
const N=dates.length
const bornes=Array.from({length:7},(_,j)=>Math.floor(N*j/6))
const comptes=Array.from({length:essais},compte)
let ruptures=0
for (const [j,i] of indices.entries()) {
  const jeux=variantes(m,i,echelles)
  const cours=jeux[0].ids.map(s=>prix(m,s,i+1))
  ruptures+=cours.filter(p=>!p || p.sortie).length
  for (const [k,{ids,lignes}] of jeux.entries())
    for (const [l,x] of lignes.entries()) {
      passer(comptes[3*l+k],ids,x,cours,bornes.includes(j+1))
      passer(comptes[3*(l+familles.length)+k],ids,x.map(v=>-v),cours,bornes.includes(j+1))
    }
}
for (const j of [2,Math.floor(N/2),N-3]) tester(m,indices[j])
const temps=[]
for (let j=0;j<1000;j++) {
  const t=performance.now()
  calculerScores(m,indices[j%N])
  temps.push(performance.now()-t)
}
temps.sort((a,b)=>a-b)
console.log('Tests OK, durée médiane/p99 en ms',temps[500],temps[990], 'ruptures',ruptures)
const mesure=(l,k,a,b)=>stats(comptes[3*l+k],dates,bornes[a],bornes[b])
function bilan(l,a,b) {
  const voisins=echelles.map((_,k)=>mesure(l,k,a,b))
  const centre=voisins[1]
  const blocs=Array.from({length:b-a},(_,j)=>mesure(l,1,a+j,a+j+1).net)
  const stable=voisins.every(x=>x.net>0) && centre.viable &&
    blocs.filter(v=>v>0).length>blocs.length/2
  return {...centre,l,blocs,stable,voisins:voisins.map(x=>x.net),
    rang:mediane(voisins.map(x=>x.net))}
}
function selection(b) {
  return familles.map((_,l)=>bilan(l,0,b)).filter(x=>x.stable)
    .sort((a,b)=>b.rang-a.rang)[0]
}
const retenu=selection(4)
const total=noms.map((_,l)=>bilan(l,0,6))
const apprentissage=noms.map((_,l)=>bilan(l,0,4))
const test=noms.map((_,l)=>bilan(l,4,6))
assert(!comptes.some(c=>c.faillite))
console.log(N,'jours',ruptures,'ruptures',essais,'essais, seuil',critique)
for (let b=0;b<6;b++)
  console.log('B'+(b+1),dates[bornes[b]],dates[bornes[b+1]-1])
console.log('Sélection initiale',retenu && noms[retenu.l])
let glissant=1
for (let b=2;b<6;b++) {
  const choix=selection(b)
  if (choix) glissant*=1+total[choix.l].blocs[b]
  console.log('Après B'+b,choix ? [noms[choix.l],pct(total[choix.l].blocs[b])] : 'liquidités')
}
console.log("Glissant",pct(glissant-1))
for (const x of [apprentissage[4],test[4],total[4]])
  console.log(noms[x.l],m.symboles[x.s],x)
const nombre = x=>x.toFixed(1)
console.log('|Signal|B1|B2|B3|B4|B5|B6|B1–4|B5–6|Net|SR|SR corrigé|')
console.log('|---|'+'---:|'.repeat(11))
for (const x of total) {
  const l=x.l
  const valeurs=[...x.blocs,apprentissage[l].net,test[l].net,x.net]
  console.log('|'+[noms[l],...valeurs.map(v=>nombre(100*v)),x.sr.toFixed(2),x.corr.toFixed(2)].join('|')+'|')
}
console.log()
console.log('|Signal|Appr. ×½|×1|×2|Contrôle ×½|×1|×2|Admis B1–4|')
console.log('|---|'+'---:|'.repeat(7))
for (const x of apprentissage) {
  const valeurs=[...x.voisins,...test[x.l].voisins]
  console.log('|'+[noms[x.l],...valeurs.map(v=>nombre(100*v)),x.stable?'oui':'non'].join('|')+'|')
}
const grille=noms.flatMap((nom,l)=>echelles.map((k,j)=>({
  nom,k,...mesure(l,j,0,6)
})))
for (const cle of ['net','corr']) {
  const x=grille.sort((a,b)=>b[cle]-a[cle])[0]
  console.log('Maximum',cle,x.nom,x.k,x.net,x.corr,x.horsMois,x.horsActif)
}
