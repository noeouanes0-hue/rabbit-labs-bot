import {charger,rejouer} from './rejeu.mjs'
import {construire,robots} from './robots-appris.mjs'
import {fileURLToPath} from 'node:url'

const m=charger(process.argv[2]||fileURLToPath(new URL('annee',import.meta.url)))
const debut=42*24+1, fin=m.t.length, cout=0.0006
const mois=Array.from(m.t,t=>new Date(t).toISOString().slice(0,7))
const med=x=>{const a=x.slice().sort((a,b)=>a-b);return (a[a.length/2-1]+a[a.length/2])/2}
const pct=x=>(100*x).toFixed(2)
const essais=[]
for(const h of [4,24,72]) for(const type of ['ridge','arbres']) {
  essais.push([type,h],[type,h,6*cout])
}
for(const type of ['regime','experts','acp','paires']) essais.push([type,24])

function mesurer(robot,detail=false,gratuit=false,exclu=-1) {
  const q=new Float64Array(m.c.length), pnl=q.slice()
  let actifs=[]
  const portefeuille={cibler(m,i,_,__,p) {
    const w=robot.cibler(m,i)
    if(exclu>=0) w[exclu]=0
    if(detail) {
      // Comptabilité parallèle, uniquement pour désigner le premier contributeur.
      const t=i+1
      let ref=p
      for(const j of actifs) {
        const o=m.o[j][t], c=m.c[j][i]
        const flux=o>0?q[j]*(o-c-o*m.f[j][t]):-cout*Math.abs(q[j]*c)
        ref+=flux; pnl[j]+=flux
        if(!(o>0)) q[j]=0
      }
      actifs=[]
      for(let j=0;j<w.length;j++) {
        if(!w[j]&&!q[j]) continue
        const o=m.o[j][t]
        if(!(o>0)) continue
        const pos=w[j]*ref/o
        pnl[j]+=pos*(m.c[j][t]-o)-cout*Math.abs(pos-q[j])*o
        q[j]=pos
        if(pos) actifs.push(j)
      }
    }
    return w
  }}
  const {capital,stats}=rejouer(m,{debut,portefeuille,scores:[],essais:0,cout:gratuit?0:cout})
  const net=stats.final/10000-1
  if(exclu>=0) return {net,capital}
  if(!detail) return net
  if(Math.abs(pnl.reduce((s,v)=>s+v,0)-10000*net)>1e-5) throw Error('Attribution incohérente')
  const best=pnl.indexOf(Math.max(...pnl))
  const sansJeton=mesurer(robot,false,false,best)
  const blocs=Array(6).fill(1), calendrier={}
  for(let k=0;k<capital.length;k++) {
    const r=capital[k]/(k?capital[k-1]:10000)
    blocs[Math.floor(k*6/capital.length)]*=r
    const cle=mois[debut+k]
    calendrier[cle]=(calendrier[cle]??1)*r
  }
  const top=Math.max(...Object.values(calendrier))
  const meilleurMois=Object.keys(calendrier).find(k=>calendrier[k]===top)
  let double=1
  const courbe=sansJeton.capital
  for(let k=0;k<courbe.length;k++) if(mois[debut+k]!==meilleurMois)
    double*=courbe[k]/(k?courbe[k-1]:10000)
  return {net,sans:sansJeton.net,double:double-1,ampute:(1+net)/top-1,dd:stats.pireBaisse,jeton:m.symboles[best],
    mois:meilleurMois,blocs:blocs.map(v=>v-1),
    frais:stats.frais/10000,financement:-stats.financement/10000}
}

for(const type of ['experts','regime']) essais.push([type,72],[type,168])
for(const type of ['ridge','arbres']) essais.push([type,168],[type,168,6*cout])
for(const type of ['echelon','equilibre']) essais.push([type,72,6*cout])
const decalage=(p,h)=>h<12?p:p*h/12
const phases=Array.from({length:12},(_,k)=>k)
console.log(essais.length,'essais | net min max gagnants sans jeton sans mois sans les deux DD frais financement B1..6 | dominants')
for(const [type,h,seuil=0] of essais) {
  const res=phases.map(p=>mesurer(construire(type,h,seuil,decalage(p,type==='echelon'?24:h)),true))
  const nets=res.map(r=>r.net)
  const mode=k=>res.map(r=>r[k]).sort((a,b)=>res.filter(r=>r[k]===b).length-res.filter(r=>r[k]===a).length)[0]
  console.log(construire(type,h,seuil).nom,pct(med(nets)),pct(Math.min(...nets)),pct(Math.max(...nets)),nets.filter(x=>x>0).length,
    ...['sans','ampute','double','dd','frais','financement'].map(k=>pct(med(res.map(r=>r[k])))),
    ...res[0].blocs.map((_,k)=>pct(med(res.map(r=>r.blocs[k])))),mode('jeton'),mode('mois'))
}
for(const {nom,params:{type,h,seuil}} of robots) {
  const gains=[0,12,24].flatMap(b=>phases.map(p=>
    mesurer(construire(type,h,seuil,decalage(p,type==='echelon'?24:h),b+p+1),false,true)))
  console.log(nom,'net phase 0',pct(mesurer(construire(type,h,seuil))),
    'dispersion brute témoin',pct(Math.sqrt(gains.reduce((s,x)=>s+x*x,0)/gains.length)))
  console.log(nom,'permuté brut médiane et moyenne',pct(med(gains)),pct(gains.reduce((s,x)=>s+x,0)/gains.length))
}
console.log('secondes',process.uptime())
