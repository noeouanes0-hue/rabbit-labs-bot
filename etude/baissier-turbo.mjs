import { charger } from './rejeu.mjs'
import { jouer, decaler } from './concours.mjs'
import { robots as temoins } from './robots-regles.mjs'
import { fileURLToPath } from 'node:url'

const depart = 45*24
function donnees(m, cadence, vol) {
  const b = m.symboles.indexOf('BTCUSDT'), e = m.symboles.indexOf('ETHUSDT')
  const N=m.t.length, risque=new Float64Array(N), decisions=[]
  let somme=0
  const carre=i=>Math.log(m.c[b][i]/m.c[b][i-1])**2 || 0
  for(let i=1;i<N;i++){
    somme+=carre(i)
    if(i>vol*24) somme-=carre(i-vol*24)
    risque[i]=Math.sqrt(Math.max(0,somme)*365/vol)
    if(i<24 || (m.t[i]/3600000+1)%cadence) continue
    const ids=[], v=new Float64Array(m.c.length)
    for(let j=0;j<v.length;j++) if(m.v[j][i]>0 && m.v[j][i-24]>0){
      ids.push(j)
      for(let k=i-23;k<=i;k++) v[j]+=m.v[j][k]
    }
    ids.sort((u,w)=>v[w]-v[u])
    decisions.push({i,ids:ids.slice(0,20)})
  }
  return {b,e,risque,decisions}
}
function signaux(m,{b,e,decisions},{jours,mode}){
  const serie=Array(m.t.length)
  for(const {i,ids} of decisions){
    const r=(j,d=jours)=>m.c[j][i]/m.c[j][i-24*d]-1
    let liste=[], sens=1
    let signal=r(b)
    if(['lisse','moyenne','vote'].includes(mode)){
      let somme=0, n=0
      const rayon=mode==='moyenne'?jours:Math.round(jours/3)
      for(let d=jours-rayon;d<=jours+rayon;d++){
        somme+=mode==='vote'?Math.sign(r(b,d)):m.c[b][i-d*24]
        n++
      }
      signal=mode==='vote'?somme:m.c[b][i]/(somme/n)-1
    }
    if(mode==='court'){
      signal=m.c[b][i]/((m.c[b][i-24*jours-24]+m.c[b][i-24*jours]+m.c[b][i-24*jours+24])/3)-1
    }
    let taille=mode==='demi' && signal<0 ? .5 : 1
    if(mode.startsWith('net')){
      const rayon=Number(mode.slice(3))
      signal=0
      for(let d=jours-rayon;d<=jours+rayon;d++) signal+=Math.sign(r(b,d))
      taille=Math.abs(signal)/(2*rayon+1)
    }
    if(signal<0){ liste=ids; sens=-1 }
    else if(signal>0){
      if(mode==='BTC') liste=[b]
      if(mode.startsWith('net') || ['demi','court','duo','lisse','moyenne','vote'].includes(mode)) liste=[b,e]
      if(mode==='panier') liste=ids
      if(mode==='large' && ids.filter(j=>r(j)>0).length>ids.length/2) liste=[b]
      if(mode==='ETH' && r(e)>0) liste=[b]
      if(mode==='double' && r(b,jours/2)>0) liste=[b]
    }
    if(!liste.length) taille=0
    serie[i]={liste,w:taille*sens*.999999999999/(liste.length||1)}
  }
  let actuel={liste:[],w:0}
  for(let i=0;i<serie.length;i++) {
    actuel=serie[i]??actuel
    serie[i]=actuel.liste.every(j=>m.v[j][i]>0)?actuel:
      {liste:actuel.liste.filter(j=>m.v[j][i]>0),w:actuel.w}
  }
  return serie
}

// À la clôture i, les quantités en place ont été choisies à i-1.
// Valorisation à l'ouverture suivante seulement après fixation du levier.
function simuler(m,serie,risque,{cible,frein},fixe){
  const L=new Float64Array(m.t.length), q=new Float64Array(m.c.length)
  let cap=1, haut=1, creux=0, pic=1, actifs=[], maxL=0
  let bilan
  for(let i=depart;i<m.t.length;i++){
    pic=Math.max(pic,cap)
    const {liste,w}=serie[i], t=i+1
    // Kelly de modèle sous Sharpe unitaire : mu = sigma, mu/sigma² = 1/sigma.
    // La fraction cible donne aussi le budget de volatilité avant frein.
    const lev=fixe??Math.min(5,cible/risque[i])*(cap/pic)**frein
    L[i]=liste.length?lev:0
    if(t===m.t.length) break
    if(t<m.t.length-1) maxL=Math.max(maxL,L[i])
    let brut=0
    for(const j of actifs){
      if(!q[j]) continue
      const c=m.c[j][i], o=m.o[j][t]
      if(o>0){
        cap+=q[j]*(o-c)
        brut+=Math.abs(q[j]*o)
      } else {
        cap-=.0006*Math.abs(q[j]*c)
        q[j]=0
      }
    }
    if(cap<=.005*brut) return {r:-1,creux:1,L,maxL}
    haut=Math.max(haut,cap)
    creux=Math.max(creux,1-cap/haut)
    // Comme jouer(), arrêter le bilan à la dernière ouverture. Continuer
    // le calcul pour rendre le dernier signal utilisable sur un préfixe.
    if(t===m.t.length-1) bilan={r:cap-1,creux,L,maxL}
    const base=cap
    let perte=0, marge=0, gain=0
    for(const j of actifs) if(q[j]&&!liste.includes(j)){
      cap-=.0006*Math.abs(q[j]*m.o[j][t])
      q[j]=0
    }
    for(const j of liste){
      const o=m.o[j][t]
      if(!(o>0)) continue
      const x=base*lev*w/o
      cap-=.0006*Math.abs(x-q[j])*o
      q[j]=x
      cap-=x*o*(m.f[j][t]||0)
      const pire=x>0?m.l[j][t]:m.h[j][t]
      perte+=x*(o-pire)
      marge+=.005*Math.abs(x*pire)
      gain+=x*(m.c[j][t]-o)
    }
    if(cap-perte<=marge) return bilan??{r:-1,creux:1,L,maxL}
    creux=Math.max(creux,1-(cap-perte)/haut)
    cap+=gain
    haut=Math.max(haut,cap)
    actifs=liste
  }
  return bilan??{r:0,creux,L,maxL}
}

function grille(){
  const essais=[]
  for(const cadence of [12,24])
    for(const mode of ['off','BTC','duo','panier','large','ETH','double'])
      for(const cible of [0,.8])
        essais.push({cadence,mode,jours:30,vol:14,cible,frein:2})
  return essais
}

function mesurer(essais){
  const lignes=essais.map(p=>({p,ans:[],min:Infinity,dd:0,maxL:0,ruines:0}))
  for(const y of [2024,2025,2026]){
    const M=charger(fileURLToPath(new URL('./annees/'+y,import.meta.url)))
    const resultats=lignes.map(()=>[])
    for(let k=0;k<24;k+=2){
      const m=decaler(M,k), tables=new Map(), series=new Map()
      for(const [a,z] of lignes.entries()){
        const p=z.p, cle=p.cadence+'/'+p.vol, id=[p.cadence,p.mode,p.jours].join('/')
        if(!tables.has(cle)) tables.set(cle,donnees(m,p.cadence,p.vol))
        const d=tables.get(cle)
        if(!series.has(id)) series.set(id,signaux(m,d,p))
        const s=series.get(id)
        const {r,creux,maxL}=simuler(m,s,d.risque,p,p.cible?undefined:1)
        if(!p.cible && p.mode==='off' && p.cadence===12 &&
           Math.abs(jouer(m,temoins[0]).r-r)>1e-8) throw Error('Écart avec Baissier 30')
        if(!Number.isFinite(r+creux+maxL)) throw Error('Bilan invalide')
        if(!p.cible && p.mode==='net1'){
          for(const robot of robots) robot.preparer(m)
          if(Math.abs(jouer(m,robots[0]).r-r)>1e-8) throw Error('Écart avec jouer')
          if(k===0) verifier(m)
        }
        resultats[a].push(r)
        z.min=Math.min(z.min,r)
        z.dd=Math.max(z.dd,creux)
        z.maxL=Math.max(z.maxL,maxL)
        if(r===-1) z.ruines++
      }
    }
    for(const [a,z] of lignes.entries()){
      const tri=resultats[a].sort((a,b)=>a-b)
      z.ans.push([tri[6],tri[0],tri[11]])
    }
  }
  for(const z of lignes){
    z.pire=Math.min(...z.ans.map(a=>a[0]))
    z.geo=Math.cbrt(z.ans.reduce((v,a)=>v*(1+a[0]),1))-1
  }
  return lignes.sort((a,b)=>b.pire-a.pire||b.geo-a.geo)
}
function afficher(lignes){
  const pct=x=>(100*x).toFixed(1)
  for(const z of lignes){
    const {mode,cadence,jours,vol,cible,frein}=z.p
    console.log([mode,cadence,jours,vol,cible,frein].join('/'),
      ...z.ans.map(a=>a.map(pct).join('/')),pct(z.geo),pct(z.dd),z.maxL.toFixed(2),z.ruines)
  }
}
function voisins(){
  const essais=[]
  for(const cible of [.3,.4,.5,.6,.7,.8,.9,1])
    for(const [jours,vol,frein] of [[30,14,2],[28,14,2],[32,14,2],[30,12,2],[30,16,2],[30,14,1.5],[30,14,2.5]])
      essais.push({cadence:12,mode:'duo',jours,vol,cible,frein})
  return essais
}
function lissages(){
  const essais=[]
  for(const mode of ['lisse','moyenne','vote'])
    for(const jours of [24,26,28,30,32,34,36])
      essais.push({cadence:12,mode,jours,vol:14,cible:.8,frein:2})
  return essais
}
function proches(){
  return ['duo','demi','court'].flatMap(mode=>[27,28,29,30,31,32,33].map(jours=>
    ({cadence:12,mode,jours,vol:14,cible:.8,frein:2})))
}
function votes(){
  return ['net1','net2','net3'].flatMap(mode=>[29,30,31,32,33,34].map(jours=>
    ({cadence:12,mode,jours,vol:14,cible:.8,frein:2})))
}
function robustesse(){
  return [.3,.4,.5,.6,.7,.8,.9,1].flatMap(cible=>
    [[31,14,2],[30,14,2],[32,14,2],[31,12,2],[31,16,2],[31,14,1.5],[31,14,2.5]].map(
      ([jours,vol,frein])=>({cadence:12,mode:'net1',jours,vol,cible,frein})))
}

// Cache explicite sur le marché, non copié par decaler. Aucun curseur
// partagé entre appels. Refaire preparer après modification des cours.
function creer(nom,cible){
  const params=Object.freeze({jours:31,rayon:1,vol:14,cible,frein:2})
  const cle=Symbol(nom)
  function preparer(m){
    const d=donnees(m,12,params.vol)
    const serie=signaux(m,d,{jours:params.jours,mode:'net'+params.rayon})
    const {L}=simuler(m,serie,d.risque,params)
    Object.defineProperty(m,cle,{value:{serie,L},configurable:true})
    return m[cle]
  }
  const lire=m=>m[cle]??preparer(m)
  return Object.freeze({
    nom,famille:'Baissier Turbo',params,preparer,
    cibler(m,i){
      const poids=new Float64Array(m.c.length)
      if(i<depart) return poids
      const {liste,w}=lire(m).serie[i]
      for(const j of liste) poids[j]=w
      return poids
    },
    levier(m,i){return lire(m).L[i]??0}
  })
}
export const robots=Object.freeze([creer('Turbo prudent',.4),creer('Turbo rapide',.6)])

function verifier(m){
  for(const i of [6000,1080,3500]){
    const prefixe={symboles:m.symboles,t:m.t.subarray(0,i+1)}
    for(const champ of ['o','h','l','c','v','va','f'])
      prefixe[champ]=m[champ].map(x=>x.subarray(0,i+1))
    for(const robot of robots){
      const w=robot.cibler(prefixe,i), lev=robot.levier(prefixe,i)
      const complet=robot.cibler(m,i)
      if(!(lev>=0 && lev<=5) || lev!==robot.levier(m,i) ||
         w.some((x,j)=>x!==complet[j]) || w.reduce((s,x)=>s+Math.abs(x),0)>1)
        throw Error('Contrat ou causalité')
    }
  }
}

// À ×5, ces mèches laissent un capital positif mais insuffisant pour
// la maintenance. La clôture seule ne verrait aucune perte de cours.
function verifierMarge(){
  for(const sens of [1,-1]){
    const ligne=x=>[new Float64Array(depart+3).fill(x)]
    const m={o:ligne(100),c:ligne(100),l:ligne(100),h:ligne(100),f:ligne(.001),t:ligne(1)[0]}
    const s=Array(m.t.length).fill({liste:[0],w:sens})
    const run=()=>simuler(m,s,[],{},5)
    if(Math.abs(run().r+.003+sens*.005)>1e-10) throw Error('Frais ou financement')
    m[sens===1?'l':'h'][0][depart+1]=sens===1?80.5:119.6
    if(run().r!==-1) throw Error('Marge')
  }
}

if(import.meta.main){
  verifierMarge()
  const controle={cadence:12,mode:'net1',jours:31,vol:14,cible:0,frein:2}
  const tout=[...grille(),...voisins(),...lissages(),...proches(),...votes(),...robustesse(),controle]
  const id=p=>[p.mode,p.cadence,p.jours,p.vol,p.cible,p.frein].join('/')
  const uniques=[...new Map(tout.map(p=>[id(p),p])).values()]
  const selection=[grille()[0],controle,...robustesse().filter(p=>[.4,.6].includes(p.cible))]
  console.log(uniques.length,'configurations distinctes, témoins inclus')
  console.log('mode/cadence/jours/vol/cible(0=fixe×1)/frein 2024 2025 2026 (médiane/min/max %) géo% creux% Lmax liquidations')
  afficher(mesurer(process.argv.includes('--tout')?uniques:selection))
}
