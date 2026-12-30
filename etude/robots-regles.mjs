import { charger, rejouer } from './rejeu.mjs'
import { fileURLToPath } from 'node:url'

const H = 3600000
const essais = []
function ajouter(famille, valeurs, cadence=12) {
  for (const x of valeurs) essais.push(Object.freeze({
    nom: famille+' '+x, famille, params:Object.freeze({x,cadence,phase:0}),
    cibler(m,i) { return cible(m,i,famille,x,cadence,0) }
  }))
}
ajouter('Krach',[.08,.15])
ajouter('Envol',[.08,.15])
ajouter('Jeunes',[7,30,90])
ajouter('Jour',['weekend','lundi','vendredi'])
ajouter('Session',[0,8,16],1)
ajouter('Échéance',[-1,0],1)
ajouter('Compression',[1,-1])
ajouter('Résidu',[12,48])
ajouter('Rotation',[1,-1])
ajouter('Filtre',[14,30,60])
ajouter('Dispersion',[1,-1])
ajouter('Stop',[.02,.04])
ajouter('Couverture',[1,2,3])
ajouter('Fragiles',[7,30])
ajouter('Panique',[.7,.85])
ajouter('Témoin',['panier','BTC'])

// Deuxième série exploratoire, après lecture de la première.

ajouter('Vente',['panier','weekend','tous'])
ajouter('Baissier',[14,30,60])
ajouter('Différentiel',[1,2,3])
ajouter('Euphorie',[.7,.85])
ajouter('Décrochage',[.5,.7])

function cible(m,i,f,x,p,phase) {
  const w=new Float64Array(m.c.length)
  if(i<0) return w
  const a=i-((m.t[i]/H+1-phase)%p+p)%p
  if(a<24) return w
  const b=m.symboles.indexOf('BTCUSDT'), e=m.symboles.indexOf('ETHUSDT')
  const r=(j,h,t=a)=>m.c[j][t]/m.c[j][t-h]-1
  const date=new Date(m.t[a]+H), h=date.getUTCHours(), d=date.getUTCDay()
  if(f==='Jour' && !(x==='weekend'?d===0||d===6:d===(x==='lundi'?1:5))) return w
  if(f==='Session' && Math.floor(h/8)*8!==x) return w
  if(f==='Échéance' && h%8!==(8+x)%8) return w
  if(f==='Filtre' && !(r(b,24*x)>0)) return w
  const ids=[], vol=new Float64Array(w.length)
  for(let j=0;j<w.length;j++){
    if(!(m.v[j][a]>0 && m.v[j][a-24]>0)) continue
    ids.push(j)
    for(let k=a-23;k<=a;k++) vol[j]+=m.v[j][k]
  }
  if(!ids.length) return w
  ids.sort((u,v)=>vol[v]-vol[u])
  const alts=ids.filter(j=>j!==b&&j!==e)
  const panier=ids.slice(0,20)
  function repartir(liste,poids,minimum=1){
    for(const j of liste) w[j]=poids/Math.max(minimum,liste.length)
  }
  function couvrir(liste){
    if(!liste.length || !ids.includes(b)||!ids.includes(e)) return
    repartir(liste,-.5,10)
    w[b]=w[e]=.25*Math.min(1,liste.length/10)
  }
  switch(f){
    case 'Vente':
      if(x!=='weekend'||d===0||d===6) repartir(x==='tous'?ids:panier,-1)
      break
    case 'Baissier':
      if(r(b,24*x)<0) repartir(panier,-1)
      break
    case 'Euphorie':
      if(alts.filter(j=>r(j,12)>.02).length>x*alts.length) repartir(panier,-1)
      break
    case 'Décrochage':
      if(alts.filter(j=>r(j,168)<-.05).length>x*alts.length) repartir(panier,-1)
      break
    case 'Krach': case 'Envol': {
      const sens=f==='Krach'?1:-1
      repartir(alts.filter(j=>sens*r(j,6)<-x),sens,10)
      break
    }
    case 'Jeunes':
      repartir(alts.filter(j=>a>=24*x && !Number.isFinite(m.c[j][a-24*x])),-1,10)
      break
    case 'Compression':
      for(const j of alts){
        if(!(m.v[j][a-72]>0)) continue
        let court=0,long=0
        for(let t=a-71;t<=a-4;t++){
          const z=(m.h[j][t]-m.l[j][t])/m.c[j][t]
          if(t>a-16) court+=z
          else long+=z
        }
        if(court/12<.65*long/56 && Math.abs(r(j,4))>3*long/56)
          w[j]=x*Math.sign(r(j,4))
      }
      break
    case 'Résidu': {
      const ref=(r(b,x)+r(e,x))/2
      for(const j of alts){
        const z=r(j,x)-ref
        if(Math.abs(z)>.05) w[j]=-Math.sign(z)
      }
      break
    }
    case 'Différentiel': case 'Rotation': case 'Couverture': {
      const n=Math.floor(alts.length/3)
      if(!n) break
      if(f!=='Rotation'){
        couvrir(alts.slice(-x*n))
        if(f==='Différentiel') for(const j of ids) w[j]*=-1
      }
      else {
        const petits=alts.slice(-n), grands=alts.slice(0,n)
        const somme=l=>l.reduce((s,j)=>s+r(j,24),0)
        const sens=x*Math.sign(somme(petits)-somme(grands))
        repartir(petits,.5*sens)
        repartir(grands,-.5*sens)
      }
      break
    }
    case 'Fragiles':
      couvrir(alts.filter(j=>r(j,24*x)<-.2))
      break
    case 'Panique':
      if(alts.filter(j=>r(j,12)<-.02).length>x*alts.length) repartir(panier,1)
      break
    case 'Dispersion': {
      const rs=alts.map(j=>r(j,24)).sort((u,v)=>u-v)
      const q=t=>rs[Math.floor(t*rs.length)]
      if(q(.75)-q(.25)>.05) repartir(panier,x)
      break
    }
    case 'Stop':
      repartir(alts.filter(j=>r(j,12)>.05),1,10)
      for(const j of alts) if(w[j]){
        for(let t=a+1;t<=i;t++)
          if(m.l[j][t]<=m.o[j][a+1]*(1-x)) { w[j]=0; break }
      }
      break
    default: repartir(x==='BTC'?[b]:panier,1)
  }
  let brut=0
  for(let j=0;j<w.length;j++){
    brut+=Math.abs(w[j])
    if(!(m.v[j][i]>0)) w[j]=0
  }
  const div=Math.max(1,brut,['Compression','Résidu'].includes(f)?10:1)
  for(let j=0;j<w.length;j++) w[j]*=.999999999999/div
  return w
}

export const robots=Object.freeze(['Baissier 30','Différentiel 2','Panique 0.85']
  .map(nom=>essais.find(r=>r.nom===nom)))

const mediane=l=>{
  const v=l.slice().sort((a,b)=>a-b)
  return (v[5]+v[6])/2
}
const pct=x=>(100*x).toFixed(2)
function etudier(m,robot){
  const {famille:f,params:{x,cadence:p}}=robot
  const N=m.t.length, n=m.c.length
  // Une table par date de décision, partagée entre les phases.
  const table=Array.from({length:N-1},(_,i)=>cible(m,i,f,x,1,0))
  const inactifs=Array.from({length:N},(_,i)=>{
    const ids=[]
    for(let j=0;j<n;j++) if(!(m.v[j][i]>0)) ids.push(j)
    return ids
  })
  const vide=new Float64Array(n)
  function tester(phase){
    const debut=25+phase
    const serie=Array.from({length:N-1},(_,i)=>{
      const a=i-((m.t[i]/H+1-phase)%p+p)%p
      if(a<debut-1) return vide
      if(f==='Stop') return cible(m,i,f,x,p,phase)
      // Ne pas rouvrir dès la reprise si le dernier volume observé est nul.
      let w=table[a]
      for(const j of inactifs[i]) if(w[j]){
        if(w===table[a]) w=w.slice()
        w[j]=0
      }
      return w
    })
    function lancer(sans=-1,cout=.0006){
      const portefeuille={cibler(m,i,w){return w}}
      const scores=sans<0?serie:serie.map(w=>{
        if(!w[sans]) return w
        const v=w.slice();v[sans]=0;return v
      })
      const {capital,stats}=rejouer(m,{debut,scores,portefeuille,cout,essais:0,initial:1})
      // Ajout de la vente terminale à la clôture. Reconstruction du
      // notionnel après dérive pour les contributions et le dernier ordre.
      const q=new Float64Array(n), gains=new Float64Array(n)
      let avant=1
      for(let t=debut;t<N;t++){
        const w=scores[t-1]
        let ref=avant
        for(let j=0;j<n;j++) if(q[j]){
          const o=m.o[j][t], c=m.c[j][t-1]
          const flux=o>0?q[j]*(o-c-o*m.f[j][t]):-Math.abs(q[j]*c)*cout
          gains[j]+=flux/avant
          ref+=flux
          if(!(o>0)) q[j]=0
        }
        for(let j=0;j<n;j++) if(q[j]||w[j]){
          const o=m.o[j][t]
          if(!(o>0)) continue
          const v=w[j]*ref/o
          gains[j]+=(v*(m.c[j][t]-o)-cout*Math.abs(v-q[j])*o)/avant
          q[j]=v
        }
        avant=capital[t-debut]
        if(!avant) break
      }
      for(let j=0;j<n;j++) if(q[j]&&avant){
        const frais=cout*Math.abs(q[j]*m.c[j][N-1])
        gains[j]-=frais/avant
        capital[capital.length-1]-=frais
      }
      return {capital,stats,gains,net:capital.at(-1)-1}
    }
    const {capital,stats,gains,net}=lancer()
    const j=gains.indexOf(Math.max(...gains))
    const sans=lancer(j).net
    const double=robots.includes(robot)?lancer(-1,.0012).net:0
    const blocs=Array(6).fill(1), mois={}
    let avant=1
    for(let t=debut;t<N;t++){
      const cle=new Date(m.t[t]).toISOString().slice(0,7)
      const facteur=avant?capital[t-debut]/avant:1
      blocs[Math.floor(6*t/N)]*=facteur
      mois[cle]=(mois[cle]??1)*facteur
      avant=capital[t-debut]
    }
    const meilleur=Math.max(...Object.values(mois))
    return {net,sans,double,reste:(1+net)/meilleur-1,dd:stats.pireBaisse,
      jeton:m.symboles[j],mois:Object.keys(mois).find(k=>mois[k]===meilleur),
      exp:stats.levierMoyen,blocs:blocs.map(v=>v-1)}
  }
  const lignes=Array.from({length:12},(_,k)=>tester(k))
  const med=k=>pct(mediane(lignes.map(l=>l[k])))
  const nets=lignes.map(l=>l.net)
  console.log(robot.nom,med('net'),pct(Math.min(...nets)),pct(Math.max(...nets)),nets.filter(v=>v>0).length,
    med('sans'),med('reste'),med('dd'),med('exp'),'|',
    ...Array.from({length:6},(_,k)=>pct(mediane(lignes.map(l=>l.blocs[k])))))
  if(robots.includes(robot)){
    console.log('Frais doubles',med('double'),'positifs sans jeton / mois / frais doubles',
      ...['sans','reste','double'].map(k=>lignes.filter(l=>l[k]>0).length))
    const temps=[]
    let actifs=0
    for(let i=0;i<N-1;i++){
      const t=performance.now(), w=robot.cibler(m,i)
      temps.push(performance.now()-t)
      const brut=w.reduce((s,v)=>s+Math.abs(v),0)
      if(!(brut<=1 && w.length===n)) throw Error('Cible invalide')
      if(brut) actifs++
      if(i>=24){
        const a=i-(m.t[i]/H+1)%p
        if(w.some((v,j)=>v!==(m.v[j][i]>0?table[a][j]:0))) throw Error('Phase incohérente')
      }
    }
    temps.sort((a,b)=>a-b)
    console.log('Heures actives phase 0',actifs,'ms p99/max',temps[Math.floor(.99*temps.length)],temps.at(-1))
  }
  if(process.argv.includes('--detail')) console.log(lignes.map(l=>[pct(l.net),l.jeton,l.mois].join('/')).join(' '))
}
if(import.meta.main){
  const m=charger(fileURLToPath(new URL('./annee',import.meta.url)))
  for(let j=0;j<m.c.length;j++)
    for(let t=0;t<m.t.length;t++) if(!m.v[j][t]) m.o[j][t]=NaN
  console.log(essais.length,'essais. Net min max nb+ sansJeton sansMois DD exposition | B1…B6 (%)')
  for(const robot of process.argv.includes('--finalistes')?robots:essais) etudier(m,robot)
}
