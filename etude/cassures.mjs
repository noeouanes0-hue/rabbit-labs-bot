// node etude/cassures.mjs dossier [seul7|mix25_7|mix50_7|filtre7]
// Sans argument de stratégie : grille de réglage. Avec : une variante et les deux témoins.
import assert from 'node:assert/strict'
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
import { nettoyer, cibles } from './neutre.mjs'

const DEP = 1080
const B = { sel:'vol', k:20, ls:4, lsb:4, ll:3, llb:1, cs:.03, cw:72, cc:6, hc:4, lb:'meneurs7', lk:3, lp:.25, bande:.35 }
const grille = [1,3,7,20].flatMap(d => ['seul','mix25_','mix50_','filtre'].map((nom,k) =>
  ({ id:nom+d, h:24*d, part:[1,.25,.5,0][k] })))

// Données communes aux décalages, indexées par heure réelle. Top 40 refait
// à chaque clôture. Les budgets sans signal restent disponibles en espèces.
function marche(m) {
  const N=m.t.length, volume=new Float64Array(m.c.length), top=[]
  const inv=m.c.map((c,j)=>{
    const a=new Float64Array(N)
    let suite=0, somme=0
    const carre=i=>(c[i]/c[i-1]-1)**2
    for(let i=1;i<N;i++){
      if(!(c[i]>0 && c[i-1]>0)){ suite=somme=0; continue }
      somme+=carre(i)
      if(++suite>72) somme-=carre(i-72)
      if(suite>=72 && m.v[j][i]>0) a[i]=1/Math.max(.01,Math.sqrt(Math.max(0,somme)/3))
    }
    return a
  })
  for(let i=DEP;i+2<N;i++){
    const ids=[]
    for(let j=0;j<m.c.length;j++){
      const v=m.v[j]
      if(!(v[i]>0)) continue
      let s=0
      for(let k=i-23;k<=i;k++) s+=v[k]||0
      volume[j]=s
      ids.push(j)
    }
    top[i]=ids.sort((a,b)=>volume[b]-volume[a]).slice(0,40)
  }
  return {inv,top}
}

// Files monotones des extrêmes précédents. Stop sur clôture, distance
// fixée à deux volatilités journalières à l'entrée, jamais desserrée.
function cassures(m,{inv,top},h){
  const sens=m.c.map((c,j)=>{
    const s=new Int8Array(c.length), hauts=[], bas=[], H=m.h[j], L=m.l[j]
    let suite=0, pos=0, stop=0, distance=0
    for(let i=0;i<c.length;i++){
      if(!(c[i]>0)){ hauts.length=bas.length=suite=pos=0; continue }
      if(hauts[0]<i-h) hauts.shift()
      if(bas[0]<i-h) bas.shift()
      if(suite++>=h && inv[j][i]){
        const entree=c[i]>H[hauts[0]]?1:c[i]<L[bas[0]]?-1:0
        if(entree && entree!==pos){
          pos=entree
          distance=2/inv[j][i]
          stop=c[i]*(1-pos*distance)
        } else if(pos){
          if(pos*(c[i]-stop)<=0) pos=0
          else stop=pos*Math.max(pos*stop,pos*c[i]*(1-pos*distance))
        }
        s[i]=pos
      }
      while(hauts.length && H[hauts.at(-1)]<=H[i]) hauts.pop()
      while(bas.length && L[bas.at(-1)]>=L[i]) bas.pop()
      hauts.push(i); bas.push(i)
    }
    return s
  })
  const poids=[]
  for(let i=DEP;i+2<m.t.length;i++){
    let total=0
    for(const j of top[i]) total+=inv[j][i]
    const a=[]
    for(const j of top[i]) if(sens[j][i]) a.push(j,4*sens[j][i]*inv[j][i]/total)
    poids[i]=a
  }
  return poids
}

function simuler({m,n,N},turbo,poids,offset,{part,h},cout,trace){
  const q=new Float64Array(n), prix=q.slice(), w=q.slice(), ordre=q.slice()
  let cap=1, haut=1, creux=0, mort=false
  for(let i=DEP;i+2<N;i++){
    const u=i+1
    w.fill(0)
    if(part<1){
      const a=turbo[i]
      for(let k=0;k<a.length;k+=2){
        const j=a[k], v=a[k+1]
        if(!part && v<0 && !(m.c[j][i]<m.c[j][i-h] && m.c[j][i]>0 && m.v[j][i]>0 && m.v[j][i-h]>0)) continue
        w[j]=(1-part)*v
      }
    }
    if(part){
      const a=poids[i+offset]
      for(let k=0;k<a.length;k+=2) w[a[k]]+=part*a[k+1]
    }
    let brut=0, frais=0
    for(let j=0;j<n;j++){
      if(!w[j] && !q[j]) continue
      const o=m.o[j][u]
      let v=o>0?w[j]*cap/o:0
      if(v*q[j]>0 && Math.abs(v-q[j])<B.bande*Math.abs(v)) v=q[j]
      ordre[j]=v
      brut+=v?Math.abs(v)*o:0
      frais+=cout*Math.abs(v-q[j])*(o>0?o:prix[j])
    }
    // Une réduction de notionnel D ajoute au plus cout*D aux frais.
    const D=Math.max(0,(brut-4*(cap-frais))/(1-4*cout))
    const facteur=D?Math.max(0,1-D/brut):1
    let gain=0, pire=0
    for(let j=0;j<n;j++){
      if(!w[j] && !q[j]) continue
      const o=m.o[j][u], v=ordre[j]*facteur
      cap-=Math.abs(v-q[j])*(o>0?o:prix[j])*cout
      q[j]=v
      if(!v) continue
      const fin=m.o[j][u+1]>0?m.o[j][u+1]:m.c[j][u], f=v*o*(m.f[j][u]||0)
      prix[j]=fin
      pire+=v*((v>0?m.l[j][u]:m.h[j][u])-o)-f
      gain+=v*(fin-o)-f
    }
    assert(brut*facteur<=4*Math.max(0,cap)+1e-9*Math.max(1,cap))
    if(cap+pire<=brut*facteur*.01 || cap+gain<=.01){ cap=.0001; mort=true }
    else cap+=gain
    haut=Math.max(haut,cap)
    creux=Math.max(creux,1-cap/haut)
    trace?.push(cap)
    if(mort) break
  }
  assert(Number.isFinite(cap+creux))
  return {r:cap,creux,mort}
}

const buts=[1.2,1.5,2]
function noter(o,r,T,N){
  o.r.push(r.r); o.dd.push(r.creux); o.morts+=+r.mort
  if(!T) return
  for(let a=0;a+1440<N-DEP-2 && T[a]>.001;a+=24){
    o.nb++
    let k=0
    for(let h=1;h<=1440 && a+h<T.length;h++){
      const ratio=T[a+h]/T[a]
      if(ratio<=.5) break
      while(k<buts.length && ratio>=buts[k]) o.delais[k++].push(h/24)
      if(k===buts.length) break
    }
  }
}
function bilan(o){
  // Médiane supérieure, convention de melange.mjs.
  const med=a=>a.sort((x,y)=>x-y)[a.length>>1]??null
  return {x:med(o.r),min:Math.min(...o.r),dd:med(o.dd),morts:o.morts,nb:o.nb,
    buts:o.delais.map(a=>({jours:med(a),taux:o.nb?a.length/o.nb:null}))}
}
function tester(m,id){
  const choix=grille.filter(c=>!id || c.id===id)
  assert(choix.length,'variante inconnue')
  nettoyer(m)
  const data=choix.some(c=>c.part)?marche(m):null, poids={}, res={}
  for(const c of choix) if(c.part) poids[c.h]??=cassures(m,data,c.h)
  for(let d=0;d<24;d+=2){
    const x=preparer(decaler(m,d)), t=cibles(x)
    for(const cout of [.0006,.0012]){
      const lancer=(nom,fn)=>{
        const T=d%12===0?[]:undefined
        const o=res[nom+(cout===.0006?'':'|2')]??={r:[],dd:[],morts:0,nb:0,delais:[[],[],[]]}
        noter(o,fn(T),T,x.N)
      }
      for(const f of [1,1.5]) lancer('max'+f,trace=>jouer(x,{...B,cout,trace,ls:4*f,lsb:4*f,ll:3*f,llb:f}))
      for(const c of choix) lancer(c.id,T=>simuler(x,t,poids[c.h],d,c,cout,T))
    }
  }
  return {debut:new Date(m.t[DEP+1]),fin:new Date(m.t.at(-1)),n:m.c.length,
    res:Object.fromEntries(Object.entries(res).map(([k,o])=>[k,bilan(o)]))}
}
if(import.meta.main) console.log(JSON.stringify(tester(charger(process.argv[2]),process.argv[3])))
