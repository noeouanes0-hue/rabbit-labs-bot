// node etude/cassure-vol.mjs grille | reglage | controle
// Sortie JSON par année. « grille » ne lit que les données de réglage.
import assert from 'node:assert/strict'
import { charger } from './rejeu.mjs'
import { decaler } from './concours.mjs'
import { preparer } from './turbo-plus.mjs'
import { nettoyer, cibles, compte } from './neutre.mjs'

const racine = process.env.S
const dossiers = {2018:racine+'/partout/2018',2019:racine+'/partout/2019',
  2020:racine+'/avant6c',2026:racine+'/tout/liste'}
const debut = 1081
const grille = []
for (const h of [4,8,24]) for (const k of [.4,.6,.8])
  for (const calme of [false,true]) for (const suivi of [false,true])
    grille.push({h,k,calme,suivi})
const retenu = {h:24,k:.8,calme:true,suivi:false}
const nom = p => [p.h,p.k,p.calme?'calme':'tous',p.suivi?'suivi':'fixe'].join('/')

function grosses(x,G) {
  return cibles(x).map(l => {
    if (!l.length) return l
    if (l[1]<0) return G.flatMap(j=>[j,-2/G.length])
    const w=l.filter((_,k)=>k%2).reduce((a,b)=>a+b)/4
    return [x.jb,w,x.je,w]
  })
}

// Ordres indépendants du capital. Une entrée au plus par fenêtre.
// La phase UTC suit l'horloge de decaler. Amplitude moyenne des 6 fenêtres
// closes, compression si la dernière est sous 75 % de cette moyenne.
function signaux(m,j,{h,k,calme,suivi}) {
  const N=m.t.length, sens=new Int8Array(N), sortie=new Float64Array(N)
  const o=m.o[j], c=m.c[j], haut=m.h[j], bas=m.l[j]
  const phase=m.t[0]/3600000 % h
  for (let a=debut-(debut+phase)%h; a<N-2; a+=h) {
    let somme=0, amplitude=0
    for (let b=a-6*h;b<a;b+=h) {
      let hi=0, lo=Infinity
      for (let i=b;i<b+h;i++) { hi=Math.max(hi,haut[i]); lo=Math.min(lo,bas[i]) }
      amplitude=hi-lo
      somme+=amplitude
    }
    const r=somme/6
    if (!(r>0 && o[a]>0) || (calme && amplitude>=.75*r)) continue
    let s=0, stop=0
    for (let u=Math.max(a+1,debut);u<a+h && u<N-1;u++) {
      if (!(o[u]>0)) break
      if (!s) {
        const ecart=c[u-1]-o[a]
        if (!(Math.abs(ecart)>k*r)) continue
        s=Math.sign(ecart)
        stop=o[u]-s*.6*r
      }
      sens[u]=s
      if (s>0 ? bas[u]<=stop : haut[u]>=stop) {
        sortie[u]=s>0 ? Math.min(o[u],stop) : Math.max(o[u],stop)
        break
      }
      // Le nouveau stop n'est actif qu'à partir de l'ouverture suivante.
      if (suivi) stop=s>0 ? Math.max(stop,haut[u]-.6*r) : Math.min(stop,bas[u]+.6*r)
    }
  }
  return {sens,sortie}
}

// Deux poches sur le même capital, sans compensation des frais ou du risque.
// Bande historique pour Grosses, quantité fixe pour la cassure jusqu'à sortie.
// Réduction proportionnelle par poche si nécessaire, frais d'ajustement inclus.
function jouer({m,N,n},G,T,signaux,part,frais,original=false) {
  const q=new Float64Array(2*n), cible=q.slice(), prix=q.slice()
  let cap=1, pic=1, dd=0, achat=0, vente=0, mort=false, levMax=0
  let base=1, mois=-1, depart=1, verts=0, total=0
  const sem=[]
  for (let u=debut;u<N-1;u++) {
    const mm=new Date(m.t[u]+m.decalage*3600000).getUTCMonth()
    if (mm!==mois) {
      if (mois>=0) { verts+=cap>depart; total++ }
      mois=mm
      depart=cap
    }
    const ref=cap
    let gain=0, pire=0, brut=0
    for (let p=0;p<2;p++) {
      const poids=p?part:1-part
      if (!poids) continue
      const offset=p*n
      let expo=0, ancienne=0
      if (!p) {
        for (const j of G) cible[j]=0
        const l=T[u-1]
        for (let i=0;i<l.length;i+=2) {
          const j=l[i], o=m.o[j][u]
          if (!(o>0)) continue
          const v=l[i+1]*poids*ref/o
          cible[j]=v*q[j]>0 && Math.abs(v-q[j])<.35*Math.abs(v)?q[j]:v
        }
      }
      for (const j of G) {
        const a=offset+j, o=m.o[j][u]
        if (p) {
          const s=signaux[j].sens[u]
          cible[a]=!s?0:q[a]*s>0?q[a]:s*2*poids*ref/G.length/o
        }
        ancienne+=Math.abs(q[a])*(o>0?o:prix[a])
        if (cible[a]) expo+=Math.abs(cible[a])*o
      }
      // Frais bornés par frais*(ancienne + nouvelle exposition).
      const limite=Math.max(0,2*(poids*ref-frais*ancienne)/(1+2*frais))
      const facteur=original||expo<=limite?1:limite/expo
      for (const j of G) {
        const a=offset+j, o=m.o[j][u], v=cible[a]*facteur, old=q[a]
        if (!v && !old) continue
        const cout=Math.abs(v-old)*(o>0?o:prix[a])*frais
        cap-=cout
        const ca=old*v<0 ? Math.max(old,v)*o*frais : old>0||v>0?cout:0
        achat-=ca
        vente-=cout-ca
        q[a]=v
        if (!v) continue
        const stop=p && signaux[j].sortie[u]
        const fin=stop || (m.o[j][u+1]>0?m.o[j][u+1]:m.c[j][u])
        prix[a]=fin
        const f=v*o*(m.f[j][u]||0)
        const g=v*(fin-o)-f-(stop?Math.abs(v)*fin*frais:0)
        if (stop) q[a]=0
        if (v>0) achat+=g
        else vente+=g
        gain+=g
        // Test conservateur, extrêmes simultanés avant d'accorder le stop.
        pire+=v*((v>0?m.l[j][u]:m.h[j][u])-o)-f
        brut+=Math.abs(v)*o
      }
    }
    levMax=Math.max(levMax,brut/cap)
    if (!original) assert(brut<=2*cap+1e-9)
    if (cap+pire<=brut*.01 || cap+gain<=.01) { cap=.0001; mort=true }
    else cap+=gain
    pic=Math.max(pic,cap)
    dd=Math.max(dd,1-cap/pic)
    if ((u-debut+1)%168===0) { sem.push(cap/base-1); base=cap }
    if (mort) break
  }
  if (!mort) assert(Math.abs(1+achat+vente-cap)<1e-7)
  return {cap,dd,achat,vente,mois:(verts+(cap>depart))/(total+1),mort,sem,levMax}
}
function correlation(a,b) {
  const n=Math.min(a.length,b.length)
  let x=0,y=0,xx=0,yy=0,xy=0
  for (let i=0;i<n;i++) {
    x+=a[i]; y+=b[i]; xx+=a[i]**2; yy+=b[i]**2; xy+=a[i]*b[i]
  }
  return (n*xy-x*y)/Math.sqrt((n*xx-x*x)*(n*yy-y*y))
}
function bilan(R) {
  R.sort((a,b)=>a.cap-b.cap)
  const med=k=>R.map(r=>r[k]).sort((a,b)=>a-b)[3]
  // Médiane haute comme deux-sens-gros. Contributions du même départ.
  const {cap,achat,vente}=R[3]
  return {cap,min:R[0].cap,dd:med('dd'),mois:med('mois'),achat,vente,rho:med('rho'),
    morts:R.filter(r=>r.mort).length,levMax:Math.max(...R.map(r=>r.levMax))}
}
function annee(an,recherche) {
  const m=charger(dossiers[an]??'etude/annees/'+an)
  nettoyer(m)
  const G='BTC ETH SOL XRP BNB DOGE ADA LINK'.split(' ').map(s=>m.symboles.indexOf(s+'USDT')).filter(j=>j>=0)
  const res={}
  for (let d=0;d<6;d++) {
    const x=preparer(decaler(m,4*d)), T=grosses(x,G)
    x.m.decalage=4*d // Mois civils réels, indépendamment de la phase de décision.
    const refs={}
    for (const f of [.0006,.0012]) {
      const r=refs[f]=jouer(x,G,T,null,0,f,true)
      const verif=compte(x,T,null,0,0,0,f,{bande:.35})
      assert(Math.abs(verif.r-r.cap)<1e-7 && Math.abs(verif.creux-r.dd)<1e-7 && verif.mort===r.mort)
      noter(f,'Grosses',r)
      noter(f,'plafond',jouer(x,G,T,null,0,f))
    }
    function noter(f,id,r) {
      r.rho=correlation(r.sem,refs[f].sem)
      ;(res[f+' '+id]??=[]).push(r)
    }
    for (const p of recherche?grille:[retenu]) {
      const S=[]
      for (const j of G) S[j]=signaux(x.m,j,p)
      for (const f of [.0006,.0012]) for (const part of recherche?[1]:[1,.25,.5])
        noter(f,nom(p)+' '+part,jouer(x,G,T,S,part,f))
    }
  }
  for (const k in res) res[k]=bilan(res[k])
  return {an,debut:new Date(m.t[debut]),fin:new Date(m.t.at(-1)),n:G.length,res}
}
const mode=process.argv[2]
assert(['grille','reglage','controle'].includes(mode))
for (const an of mode==='controle'?[2018,2019,2025,2026]:[2020,2021,2022,2023,2024])
  console.log(JSON.stringify(annee(an,mode==='grille')))
