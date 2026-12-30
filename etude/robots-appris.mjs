// Les indices sont ceux des clôtures observées. Les caches sont propres à m.
const caches = new WeakMap()
const zeros = n => new Float64Array(n)
const clip = (x,b=3) => Math.min(b,Math.max(-b,x))
const D = 10
function cache(m) {
  if (!caches.has(m)) caches.set(m,{photos:[], modeles:new Map(), paires:new Map()})
  return caches.get(m)
}

// ACP de la matrice des corrélations horaires par itérations de puissance.
function photo(m,i) {
  const {photos}=cache(m)
  if (photos[i]) return photos[i]
  const lignes=[]
  let marche=0
  for (let j=0;j<m.c.length;j++) {
    const c=m.c[j], v=m.v[j], f=m.f[j]
    if (!(c[i-168]>0 && c[i]>0 && v[i]>0)) continue
    let s=0, vol=0,jour=0,flux=0,taux=0,hebdo=0,mu=0
    const r=zeros(168)
    for (let k=0;k<168;k++) {
      const t=i-k, a=r[k]=Math.log(c[t]/c[t-1])
      mu+=a
      s+=a*a
      vol+=v[t]
      hebdo+=f[t]
      if(k<24) { jour+=v[t]; flux+=m.va[j][t]; taux+=f[t] }
    }
    const sd=Math.sqrt(s/168-(mu/168)**2)
    if (!(sd>0.0003 && jour>0 && Number.isFinite(hebdo+flux+vol))) continue
    for(let k=0;k<168;k++) r[k]=(r[k]-mu/168)/sd
    const ret=h=>Math.log(c[i]/c[i-h])/(sd*Math.sqrt(h))
    marche+=ret(24)
    lignes.push({j,r,sd,x:[ret(4),ret(24),ret(72),ret(168),Math.log(sd),
      Math.asinh(taux*3000),Math.asinh(hebdo*500),Math.log(jour*7/vol),flux/jour,0]})
  }
  let u=zeros(168).fill(1)
  for(const a of lignes) for(let k=0;k<168;k++) u[k]+=a.r[k]
  for(let it=0;it<4;it++) {
    const z=zeros(168)
    for(const a of lignes) {
      let b=0
      for(let k=0;k<168;k++) b+=u[k]*a.r[k]
      for(let k=0;k<168;k++) z[k]+=b*a.r[k]
    }
    let norm=0
    for(const y of z) norm+=y*y
    for(let k=0;k<168;k++) u[k]=z[k]/(Math.sqrt(norm)||1)
  }
  for(const a of lignes) {
    let b=0
    for(let k=0;k<168;k++) b+=u[k]*a.r[k]
    for(let k=0;k<24;k++) a.x[9]+=(a.r[k]-b*u[k])/Math.sqrt(24)
    delete a.r
  }
  const n=lignes.length
  for(let d=0;d<D;d++) {
    let s=0,q=0
    for(const {x} of lignes) {s+=x[d]; q+=x[d]**2}
    const sd=Math.sqrt(Math.max(0,q/n-(s/n)**2))||1
    for(const {x} of lignes) x[d]=clip((x[d]-s/n)/sd)
  }
  return photos[i]={lignes,regime:marche/n>0}
}

function echantillon(m,t,h,seed) {
  const L=[]
  let sum=0
  for(const {j,x} of photo(m,t).lignes) {
    const base=m.o[j][t+1]
    if (!(base>0)) continue
    let fin=base, f=0
    for(let k=t+1;k<=t+h;k++) {
      if (!(m.o[j][k]>0)) break
      if(k>t+1) f+=m.f[j][k]*m.o[j][k]
      fin=m.c[j][k]
    }
    const y=clip((fin-f)/base-1,0.2)
    sum+=y
    L.push({x,y})
  }
  for(const a of L) a.y-=sum/L.length
  if(seed) {
    let state=(Math.imul(seed,2654435761)^t)>>>0
    for(let k=L.length-1;k>0;k--) {
      state=(Math.imul(state,1664525)+1013904223)>>>0
      const b=L[Math.floor((k+1)*state/4294967296)], y=b.y
      b.y=L[k].y
      L[k].y=y
    }
  }
  return L
}

function ridge(L,dims) {
  const A=Array.from({length:D},()=>zeros(D+1))
  for(const {x,y} of L) for(const d of dims) {
    for(const k of dims) A[d][k]+=x[d]*x[k]
    A[d][D]+=x[d]*y
  }
  for(const d of dims) A[d][d]+=L.length*0.5
  for(const d of dims) {
    const p=A[d][d]
    for(let k=0;k<=D;k++) A[d][k]/=p
    for(const a of dims) if(a!==d) {
      const v=A[a][d]
      for(let k=0;k<=D;k++) A[a][k]-=v*A[d][k]
    }
  }
  return x=>dims.reduce((s,d)=>s+x[d]*A[d][D],0)
}

// Boosting quadratique de souches, cinq coupures par variable.
function booster(L) {
  const arbres=[], r=Float64Array.from(L,a=>a.y)
  for(let it=0;it<12;it++) {
    let best=-1, arbre
    for(let d=0;d<D;d++) {
      const n=zeros(6), s=zeros(6)
      let total=0
      for(let k=0;k<L.length;k++) {
        const b=Math.max(0,Math.min(5,Math.floor(L[k].x[d]*2)+3))
        n[b]++; s[b]+=r[k]; total+=r[k]
      }
      let a=0,b=0
      for(let k=0;k<5;k++) {
        a+=n[k]; b+=s[k]
        const g=b/(a+50), v=(total-b)/(L.length-a+50), gain=b*g+(total-b)*v
        if(gain>best) {
          best=gain
          const seuil=(k-2)/2
          arbre=x=>0.2*(x[d]<seuil?g:v)
        }
      }
    }
    arbres.push(arbre)
    for(let k=0;k<L.length;k++) r[k]-=arbre(L[k].x)
  }
  return x=>arbres.reduce((s,f)=>s+f(x),0)
}

function experts(L) {
  // Deux experts par variable, sens opposés. Actualisation quotidienne.
  const s=zeros(D)
  for(const jour of L) {
    for(let d=0;d<D;d++) {
      let gain=0, brut=0
      for(const {x,y} of jour) {gain+=x[d]*y; brut+=Math.abs(x[d])}
      s[d]=0.95*s[d]+gain/(brut||1)
    }
  }
  const w=s.map(a=>Math.sinh(clip(40*a,6)))
  const z=s.reduce((v,a)=>v+Math.cosh(clip(40*a,6)),0)
  return x=>w.reduce((v,a,d)=>v+a*x[d],0)/z
}

function apprendre(m,i,p,seed,phase) {
  const {h,type}=p, regime=type==='regime'?photo(m,i).regime:null
  const date=i-(i-phase)% (type==='experts'?24:168)
  const cle=[date,h,type,regime,seed].join('/')
  const {modeles}=cache(m)
  if(!modeles.has(cle)) {
    const jours=[]
    // Dernière clôture de la cible t+h au plus à date.
    for(let t=date-h-24*55;t<=date-h;t+=24) {
      if(t<168 || (regime!==null && photo(m,t).regime!==regime)) continue
      jours.push(echantillon(m,t,h,seed))
    }
    const L=jours.flat()
    const f=L.length<150?()=>0:type==='arbres'?booster(L):type==='experts'?experts(jours):
      ridge(L,type==='acp'?[9]:Array.from({length:D},(_,d)=>d))
    modeles.set(cle,f)
  }
  return modeles.get(cle)
}

// Régression des log-prix sur 30 jours puis Dickey-Fuller sans retard
// sur le résidu. Le seuil sert de filtre, sans inférence multiple.
function couples(m,date) {
  const {paires}=cache(m)
  if(paires.has(date)) return paires.get(date)
  const L=[], N=121, candidats=[]
  for(let j=0;j<m.c.length;j++) {
    const x=Float64Array.from({length:N},(_,k)=>Math.log(m.c[j][date-720+k*6]))
    const mu=x.reduce((s,v)=>s+v,0)/N
    let q=0
    for(let k=0;k<N;k++) q+=(x[k]-=mu)**2
    if(q>0) L.push({j,x,q,mu})
  }
  for(const a of L) for(const b of L) {
    if(a.j>=b.j) continue
    let xy=0
    for(let k=0;k<N;k++) xy+=a.x[k]*b.x[k]
    const beta=xy/b.q
    if(xy<0.7*Math.sqrt(a.q*b.q)||beta<0.5||beta>2) continue
    let e=a.x[0]-beta*b.x[0], q=0,s=0,v=0
    for(let k=1;k<N;k++) {
      const next=a.x[k]-beta*b.x[k], d=next-e
      q+=e*e; s+=e*d; v+=d*d; e=next
    }
    const df=s/Math.sqrt(q*(v-s*s/q)/(N-2))
    if(df< -3.5) candidats.push({a,b,beta,df,sd:Math.sqrt(q/(N-1))})
  }
  candidats.sort((a,b)=>a.df-b.df)
  paires.set(date,candidats)
  return candidats
}

function cible(m,i,p,phase,seed) {
  const w=zeros(m.c.length)
  if(i<24*42+phase || (i-phase)%p.h) return w
  if(p.type==='paires') {
    for(const {a,b,beta,sd} of couples(m,i-(i-phase)%168)) {
      if(w[a.j]||w[b.j]) continue
      const z=(Math.log(m.c[a.j][i])-a.mu-beta*(Math.log(m.c[b.j][i])-b.mu))/sd
      if(Number.isFinite(z)&&Math.abs(z)>1.5) {
        w[a.j]=-Math.sign(z)
        w[b.j]=Math.sign(z)*beta
      }
    }
    const brut=w.reduce((s,v)=>s+Math.abs(v),0)
    return w.map(v=>v/Math.max(10,brut+1e-12))
  }
  const f=apprendre(m,i,p,seed,phase)
  const L=photo(m,i).lignes.map(({j,x,sd})=>({j,sd,y:f(x)}))
  const mu=L.reduce((s,a)=>s+a.y,0)/L.length
  L.sort((a,b)=>a.y-b.y)
  for(const signe of [-1,1]) {
    const panier=[]
    let somme=0
    for(let k=0;k<Math.min(12,L.length/2);k++) {
      const a=L[signe<0?k:L.length-1-k]
      if(signe*(a.y-mu)<=p.seuil) break
      const poids=1/Math.max(0.005,a.sd)
      panier.push([a.j,poids]); somme+=poids
    }
    for(const [j,v] of panier) w[j]=signe*0.499999*v/Math.max(somme,800)
  }
  return w
}

export function construire(type,h,seuil=0,phase=0,seed=0) {
  const params=Object.freeze({type,h,seuil})
  if(type==='echelon' || type==='equilibre') {
    const enfants=(type==='echelon'?[0,24,48]:[0]).map(d=>construire('arbres',h,seuil,phase+d,seed))
    return {nom:type+'-'+h+'-3x',famille:'arbres',params,
      preparer(m) {for(const r of enfants) r.preparer(m)},
      cibler(m,i) {
        const w=enfants[0].cibler(m,i)
        if(type==='equilibre') {
          let long=0,short=0
          for(const v of w) if(v>0) long+=v; else short-=v
          for(let j=0;j<w.length;j++) w[j]*=Math.min(long,short)/((w[j]>0?long:short)||1)
        } else {
          const a=enfants[1].cibler(m,i), b=enfants[2].cibler(m,i)
          for(let j=0;j<w.length;j++) w[j]=(w[j]+a[j]+b[j])/3
        }
        return w
      }}
  }
  let dernier=-1, poids, marche
  return {nom:type+'-'+h+(seuil?'-3x':''),famille:type,params,
    preparer(m) {marche=m; dernier=-1},
    cibler(m,i) {
      // Même poids cible chaque heure entre décisions, frais de maintien inclus.
      const t=i-((i-phase)%h+h)%h
      if(marche!==m||dernier!==t||!poids) {
        poids=cible(m,t,params,phase,seed)
        marche=m; dernier=t
      }
      return poids.slice()
    }}
}

export const robots=[construire('arbres',72,0.0036),construire('echelon',72,0.0036)]
