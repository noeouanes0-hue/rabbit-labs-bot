// node etude/neutre.mjs dossier [jours/nombre/heures ...]
// Sans paramètres, grille neutre seule. Sinon comparaison et mélanges par pas de 10 %.
// Un contrôle figé se lance avec un seul argument jours/nombre/heures/partEnPourcent.
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
import assert from 'node:assert/strict'

const DEP = 1080
const B = { sel:'vol', k:20, ls:4, lsb:4, ll:3, llb:1, cs:.03, cw:72, cc:6, hc:4, lb:'meneurs7', lk:3, lp:.25 }
const jours = [1,3,7,14,30]
const grille = jours.flatMap(d => [3,4,5,6].flatMap(k => [8,24,72].map(h => [d,k,h])))

// Variante causale de vote.mjs. On ignore si la cotation reprendra.
export function nettoyer(m) {
  for (let j=0; j<m.c.length; j++) {
    let age=0
    for (let i=1; i<m.t.length; i++) {
      if (m.c[j][i]>0) { age=0; continue }
      if (++age>72 || !(m.c[j][i-1]>0)) continue
      for (const ch of ['o','h','l','c']) m[ch][j][i]=m.c[j][i-1]
      m.v[j][i]=m.va[j][i]=m.f[j][i]=0
    }
  }
}

// Turbo Max x1, branche sans vote. Fusion des doublons BTC/ETH avec les meneurs.
export function cibles({N,S,P,b,jb,je,my}) {
  const t=[]
  let pause=0
  for (let i=DEP; i+2<N; i++) {
    if (b[i]/b[i-B.hc]-1>B.cs) pause=i+12
    const a=new Map()
    const ajouter=(j,w)=>a.set(j,(a.get(j)||0)+w)
    if (S[i]<0 && i>=pause) {
      for (const j of P[i].vol.slice(0,B.k)) ajouter(j,-B.ls/B.k)
    } else if (S[i]>0) {
      let lev=my(i,B.cc)>my(i,B.cw)?B.ll:B.llb
      const l=P[i].meneurs7.slice(0,B.lk)
      for (const j of l) ajouter(j,lev*B.lp/l.length)
      if (l.length) lev*=1-B.lp
      ajouter(jb,lev/2)
      ajouter(je,lev/2)
    }
    t[i]=[...a].flat()
  }
  return t
}

export function classement({m,N,n},d) {
  const rang=[]
  for (let i=DEP; i+2<N; i+=8) {
    const ids=[], volume=[], force=[]
    for (let j=0; j<n; j++) {
      const v=m.v[j]
      if (!(v[i]>0)) continue
      let q=0
      for (let u=i-23; u<=i; u++) q+=v[u]||0
      volume[j]=q
      ids.push(j)
    }
    // Top 20 avant exclusion des historiques insuffisants.
    const top=ids.sort((a,b)=>volume[b]-volume[a]).slice(0,20)
      .filter(j=>m.c[j][i-24*d]>0 && m.v[j][i-24*d]>0)
    for (const j of top) force[j]=m.c[j][i]/m.c[j][i-24*d]
    rang[i]=top.sort((a,b)=>force[b]-force[a])
  }
  return rang
}

// bande : la poche Turbo garde sa quantité tant qu'elle reste près de sa cible ; mise : multiplicateur de Turbo ; pt : part de Turbo.
export function compte({m,n,N},turbo,rang,k,h,p,cout,{bande=0,mise=1,pt=1-p}={}) {
  const qt=new Float64Array(n)
  const q=new Float64Array(n), neutre=q.slice(), prix=q.slice(), cible=q.slice()
  const vu=new Int32Array(n), liste=new Int32Array(n), panier=[]
  let cap=1, haut=1, creux=0, mort=false, nb=0, base=1
  const sem=[]
  for (let i=DEP; i+2<N; i++) {
    const ref=cap, u=i+1
    // Les anciennes lignes restent dans liste jusqu'au paiement des sorties.
    for (let a=0; a<nb; a++) { vu[liste[a]]=i; cible[liste[a]]=0 }
    if (p && (i-DEP)%h===0) {
      for (const j of panier) neutre[j]=0
      panier.length=0
      const l=rang[i]
      if (l.length>=2*k) {
        for (let a=0; a<k; a++) panier.push(l[a],l[l.length-1-a])
        // Ordre groupé, sans remplacement par une valeur choisie après la décision.
        if (panier.some(j=>!(m.o[j][u]>0))) panier.length=0
        for (let a=0; a<panier.length; a++) {
          const j=panier[a]
          neutre[j]=(a%2?-1:1)*p*ref/k/m.o[j][u]
        }
      }
    }
    for (const j of panier) {
      if (vu[j]!==i) { liste[nb++]=j; vu[j]=i }
      if (!(m.o[j][u]>0)) neutre[j]=0
      cible[j]=neutre[j]
    }
    if (p<1) {
      const t=turbo[i], vises=new Set()
      for (let a=0; a<t.length; a+=2) {
        const j=t[a]
        if (vu[j]!==i) { liste[nb++]=j; vu[j]=i; cible[j]=0 }
        vises.add(j)
        if (!(m.o[j][u]>0)) { qt[j]=0; continue }
        const v=t[a+1]*mise*pt*ref/m.o[j][u]
        if (!(v*qt[j]>0 && Math.abs(v-qt[j])<bande*Math.abs(v))) qt[j]=v
        cible[j]+=qt[j]
      }
      for (let j=0; j<n; j++) if (qt[j] && !vises.has(j)) qt[j]=0
    }
    let gain=0, pire=0, brut=0, actifs=0
    for (let a=0; a<nb; a++) {
      const j=liste[a], o=m.o[j][u], v=cible[j]
      cap-=Math.abs(v-q[j])*(o>0?o:prix[j])*cout
      q[j]=v
      if (!v) continue
      liste[actifs++]=j
      const fin=m.o[j][u+1]>0?m.o[j][u+1]:m.c[j][u], f=v*o*(m.f[j][u]||0)
      prix[j]=fin
      pire+=v*((v>0?m.l[j][u]:m.h[j][u])-o)-f
      gain+=v*(fin-o)-f
      brut+=Math.abs(v)*o
    }
    nb=actifs
    if (cap+pire<=brut*.01 || cap+gain<=.01) { cap=.0001; mort=true }
    else cap+=gain
    haut=Math.max(haut,cap)
    creux=Math.max(creux,1-cap/haut)
    if ((i-DEP)%168===167) { sem.push(cap/base-1); base=cap }
    if (mort) break
  }
  assert(Number.isFinite(cap+creux))
  return {r:cap,creux,mort,sem}
}

function corr(a,b) {
  const n=Math.min(a.length,b.length)
  let x=0,y=0,xx=0,yy=0,xy=0
  for (let i=0;i<n;i++) {
    x+=a[i]; y+=b[i]; xx+=a[i]**2; yy+=b[i]**2; xy+=a[i]*b[i]
  }
  return (n*xy-x*y)/Math.sqrt((n*xx-x*x)*(n*yy-y*y))
}
function bilan(R) {
  const med=k=>{
    const v=R.map(r=>r[k]).filter(Number.isFinite).sort((a,b)=>a-b)
    return v[v.length>>1]??null
  }
  return {x:med('r'),min:Math.min(...R.map(r=>r.r)),dd:med('creux'),rho:med('rho'),mort:R.filter(r=>r.mort).length}
}
function tester(m,options) {
  nettoyer(m)
  const configs=options.length?options.map(s=>s.split('/').map(Number)):grille
  const out={}
  for (let d=0; d<12; d++) {
    const x=preparer(decaler(m,2*d)), turbo=cibles(x)
    const cache=new Map()
    for (const cout of [.0006,.0012]) {
      const lignes=out[cout]??={}
      const max=jouer(x,{...B,cout})
      function noter(id,r) {
        r.rho=corr(r.sem,max.sem)
        ;(lignes[id]??=[]).push(r)
      }
      const seul=compte(x,turbo,null,0,0,0,cout)
      assert(Math.abs(seul.r/max.r-1)<1e-8 && Math.abs(seul.creux-max.creux)<1e-8 && seul.mort===max.mort)
      noter('MAX',max)
      for (const [j,k,h,part] of configs) {
        if (!cache.has(j)) cache.set(j,classement(x,j))
        const parts=part?[100,part]:options.length?[100,10,20,30,40,50]:[100]
        for (const p of parts) noter([j,k,h,p].join('/'),compte(x,turbo,cache.get(j),k,h,p/100,cout))
      }
    }
  }
  for (const lignes of Object.values(out)) for (const id in lignes) lignes[id]=bilan(lignes[id])
  return {debut:new Date(m.t[DEP+1]),fin:new Date(m.t.at(-1)),n:m.c.length,out}
}
if (import.meta.main) console.log(JSON.stringify(tester(charger(process.argv[2]),process.argv.slice(3))))
