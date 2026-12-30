// node etude/evenements.mjs grille|mises|test dossier...
// grille : deux phases pour le tri initial. mises : sensibilité de la taille.
// test : uniquement BTC -3,5 % / 4 h, 32 h, exposition initiale totale x1.
// Sortie JSON par terrain. Suffixe 1/2 = frais simples/doubles.
// T Turbo, L Turbo x1,5, E événements, A ajout. Valeurs par ligne :
// capital médian, minimum, DD médian, [jours si succès, fréquence, effectif]
// pour chacun des trois seuils, entrées et heures actives sans cible Turbo.
import assert from 'node:assert/strict'
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer, jouer } from './turbo-plus.mjs'
import { nettoyer, cibles } from './neutre.mjs'

const DEP=1080, B={ sel:'vol', k:20, ls:4, lsb:4, ll:3, llb:1, cs:.03, cw:72, cc:6, hc:4, lb:'meneurs7', lk:3, lp:.25, bande:.35 }
const sens={chute:1,leger:1,fort:1,marche:1,suivi:1,vente:-1,rebond:-1}
function signaux(m) {
  const b=m.c[m.symboles.indexOf('BTCUSDT')], R=[]
  for(let i=DEP;i+2<m.t.length;i++){
    const ids=[], vol=[], chute=[], marche=[], suivi=[], rebond=[]
    for(let j=0;j<m.v.length;j++){
      const v=m.v[j]
      if(!(v[i]>0)) continue
      let q=0
      for(let k=i-23;k<=i;k++) q+=v[k]||0
      vol[j]=q
      ids.push(j)
    }
    const baisse=b[i]<b[i-720], ratio=b[i]/b[i-4]
    for(const j of ids.sort((a,b)=>vol[b]-vol[a]).slice(0,30)){
      const c=m.c[j],v=m.v[j]
      if(!(v[i-24]>0)) continue
      const r=c[i]/c[i-4]-1
      if(r<=-.06) chute.push(j)
      if(r<0) marche.push(j)
      if(c[i]/c[i-1]>=1.03 && v[i]>=4*(vol[j]-v[i]+v[i-24])/24) suivi.push(j)
      if(baisse && c[i]<c[i-168] && r>=.04) rebond.push(j)
    }
    R[i]={chute,leger:ratio<=.975?marche:[],fort:ratio<=.965?marche:[],marche:ratio<=.97?marche:[],suivi,vente:suivi,rebond}
  }
  return R
}

// Quatre places, quantité fixe jusqu'à échéance, une heure de carence sur le même titre.
function simuler({m,n,N},turbo,R,offset,type,h,mise,cout){
  const q=new Float64Array(n), qt=q.slice(), qe=q.slice(), prix=q.slice(), fin=new Int32Array(n)
  let cap=1, haut=1, dd=0, places=0, ordres=0, libres=0
  const T=[]
  for(let i=DEP;i+2<N;i++){
    const u=i+1, ref=cap
    if(mise){
      for(let j=0;j<n;j++) if(qe[j] && fin[j]<=i){qe[j]=0; places--}
      for(const j of R[i+offset][type]){
        if(places>=4) break
        if(fin[j]>=i || !(m.o[j][u]>0)) continue
        qe[j]=sens[type]*ref*mise/4/m.o[j][u]
        fin[j]=i+h
        places++
        ordres++
      }
    }
    const t=turbo?.[i]??[]
    for(let a=0;a<t.length;a+=2){
      const j=t[a], o=m.o[j][u], v=o>0?t[a+1]*ref/o:0
      if(!(v*qt[j]>0 && Math.abs(v-qt[j])<B.bande*Math.abs(v))) qt[j]=v
    }
    let pire=0,gain=0,brut=0
    for(let j=0;j<n;j++){
      if(!(qt[j]||qe[j]||q[j])) continue
      const o=m.o[j][u]
      if(qe[j] && !(o>0)){qe[j]=0; places--}
      if(qt[j]){
        let a=0
        while(a<t.length && t[a]!==j) a+=2
        if(a===t.length) qt[j]=0
      }
      const v=qt[j]+qe[j]
      cap-=Math.abs(v-q[j])*(o>0?o:prix[j])*cout
      q[j]=v
      if(!v) continue
      prix[j]=m.o[j][u+1]>0?m.o[j][u+1]:m.c[j][u]
      const f=v*o*(m.f[j][u]||0)
      pire+=v*((v>0?m.l[j][u]:m.h[j][u])-o)-f
      gain+=v*(prix[j]-o)-f
      brut+=Math.abs(v)*o
    }
    if(places && !t.length) libres++
    const mort=cap+pire<=brut*.01 || cap+gain<=.01
    cap=mort ? .0001 : cap+gain
    haut=Math.max(haut,cap)
    dd=Math.max(dd,1-cap/haut)
    T.push(cap)
    if(mort) break
  }
  assert(Number.isFinite(cap+dd))
  return {r:cap,dd,T,ordres,libres}
}

const mediane=a=>{
  a.sort((a,b)=>a-b)
  return a.length?(a[(a.length-1)>>1]+a[a.length>>1])/2:null
}
function bilan(L,N){
  const buts=[1.2,1.5,2].map(b=>{
    let n=0
    const succes=[]
    for(const {T,offset} of L){
      for(let a=0;a+1440<N-offset-DEP-2 && T[a]>.001;a+=24){
        n++
        for(let h=1;h<=1440;h++){
          const v=T[a+h]/T[a]
          if(v<=.5) break
          if(v>=b){succes.push(h/24);break}
        }
      }
    }
    return [mediane(succes),n?succes.length/n:null,n]
  })
  const med=k=>mediane(L.map(x=>x[k]))
  return [med('r'),Math.min(...L.map(x=>x.r)),med('dd'),...buts,med('ordres'),med('libres')]
}
function etudier(dir,mode){
  assert(['grille','mises','test'].includes(mode))
  const grille=mode==='grille'
  const m=charger(dir), res={}
  nettoyer(m)
  const R=signaux(m)
  for(let offset=0;offset<24;offset+=grille?12:2){
    const y=decaler(m,offset)
    const x=grille?{m:y,n:y.c.length,N:y.t.length}:preparer(y)
    const t=grille?null:cibles(x)
    for(const cout of [.0006,.0012]){
      const noter=(id,r)=> (res[id+(cout>.001?'2':'1')]??=[]).push({...r,offset})
      if(grille){
        for(const type in sens) for(const h of (type==="marche"?[8,16,24,32,40]:["leger","fort"].includes(type)?[24,32,40]:[8,16,32]))
          noter(type+h+'/',simuler(x,null,R,offset,type,h,1,cout))
        continue
      }
      for(const mise of (mode==='mises'?[.5,1,1.5,2]:[1])){
        for(const [nom,base] of [['E',null],['A',t]])
          noter(nom+mise+'/',simuler(x,base,R,offset,'fort',32,mise,cout))
      }
      for(const f of [1,1.5]){
        const T=[], z=jouer(x,{...B,ls:4*f,lsb:4*f,ll:3*f,llb:f,cout,trace:T})
        if(f===1){
          const a=simuler(x,t,R,offset,null,0,0,cout)
          assert(a.T.length===T.length && T.every((v,k)=>Math.abs(a.T[k]/v-1)<1e-6))
        }
        noter(f===1?'T':'L',{r:z.r,dd:z.creux,T})
      }
    }
  }
  return {dir,debut:new Date(m.t[DEP+1]),fin:new Date(m.t.at(-1)),res:Object.fromEntries(Object.entries(res).map(([k,L])=>[k,bilan(L,m.t.length)]))}
}
if(import.meta.main) for(const dir of process.argv.slice(3)) console.log(JSON.stringify(etudier(dir,process.argv[2])))
