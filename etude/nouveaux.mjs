// Exécuter depuis rabbit-labs : node etude/nouveaux.mjs MODE
// Modes successifs : index, status, audit, fetch, quality, reference, train, test.
// Les sorties JSON et le cache restent dans D. Contrôle unique sur le choix de fixe.json.
// Univers mensuel figé au 30 novembre 2026. Première bougie échangée comme origine.
// Sans transaction le 30 novembre, le symbole est présumé retiré. Aucune condition de survie.
// Les frais sont imputés sur chaque mouvement des deux jambes, sans compensation.
// Contrats exclus manuellement : hors crypto, indices, stablecoins, substitutions et migrations.
import fs from 'node:fs'
import {inflateRawSync} from 'node:zlib'
const D=process.env.S + '/gpt-new/', mode=process.argv[2]
fs.mkdirSync(D,{recursive:true})
const read=k=>fs.readFileSync(D+k), has=k=>fs.existsSync(D+k), save=(k,v)=>fs.writeFileSync(D+k,v)
const bucket='https://s3-ap-northeast-1.amazonaws.com/data.binance.vision?', base='data/futures/um/monthly/', site='https://data.binance.vision/'+base
let used=has('bytes')?+read('bytes'):2000000, stopped=false

async function get(k,url){
  if(has(k))return read(k)
  for(let i=0;i<3;i++){
    if(stopped||used>980e6)throw Error('arrêt')
    try{
      const r=await fetch(url,{signal:AbortSignal.timeout(30000),redirect:'error'})
      if([401,403,429,451].includes(r.status)){stopped=true;throw Error('refus '+r.status)}
      const b=Buffer.from(await r.arrayBuffer())
      used+=b.length+1500;save('bytes',String(used))
      if(r.status===404){save(k,'');return Buffer.alloc(0)}
      if(!r.ok)throw Error(String(r.status))
      save(k,b);return b
    }catch(e){if(stopped||i===2)throw e;console.error(k,e.message);await new Promise(r=>setTimeout(r,1500))}
  }
}

async function pool(arr,fn){
  let j=0,n=0
  await Promise.all(Array.from({length:8},async()=>{while(j<arr.length){await fn(arr[j++]);if(++n%100===0)console.log(n,arr.length,used)}}))
}

if(mode==='index'){
  let k='list',url=bucket+'delimiter=/&prefix='+base+'klines/',a=[]
  for(;;){
    const xml=String(await get(k,url))
    a.push(...Array.from(xml.matchAll(/klines\/([^/<_]+USDT)\/<\/Prefix>/g),m=>m[1]))
    const next=xml.match(/<NextMarker>(.*?)<\/NextMarker>/)
    if(!next)break
    k+='x';url=bucket+'delimiter=/&prefix='+base+'klines/&marker='+encodeURIComponent(next[1])
  }
  save('symbols',a.join('\n'))
  await pool(a,s=>get(s+'.xml',bucket+'prefix='+base+'klines/'+encodeURIComponent(s)+'/1h/'))
}
const exclude=new Set(`AGPU ALL ARTY BBX BNC BOT BSP CYPH DRAM EQT GIGADEV KSTR LYTE MOONSHOT MVLL OURA PAYP PENG QNTX RAM RUM SECZ SHAZ SNXX STXX USDEX V WEN ZCSH
AAOI AAPL ABBV ACN ADBE AKAM ALAB AMAT AMC AMDL AMD AMGN AMZN ANET ANTHROPIC APLD APP ARM ASML ASTS AVGO AXTI BABA BAC BE BITO BLUEBIRD BMNR BRKB BTCDOM BWET BX BYD BZ CAT CBRS CCJ CEG CIEN CL COHR COIN COPPER COST CRCL CRDO CRML CRM CRWD CRWV CSCO CSOPSAMSUNG2L CSOPSKHYNIX2L CVNA CXMT DDOG DEFI DELL DIS DJT DKNG DOTECO EBAY EIDO ETN EWJ EWT EWY EWZS EWZ FLEX FLNC FOOTBALL FRHC FWDI GDX GEV GLW GME GOOGL GPRO GS GTLB HANMI HD HIMS HK0625 HK0700 HK0992 HK1810 HK1888 HOOD HPE HUT HYUNDAI IBIT IBKR IBM IGV INTC INTW IONQ IREN IWM JNJ JPM KLAC KODEX200 KORU KO KUAISHOU LGELECTRONICS LITE LLY LRCX MARA MCD MDB MEITUAN MELI META MINIMAX MP MRK MRNA MRVL MSFT MSTR MSTU MU MUU NATGAS NAVER NBIS NET NFLX NIO NKE NOK NOW NVDA NVDL NVO OKLO ONDS OPENAI ORCL OXY PANW PATH PAXG PDD PFE PLTR POPMART PYPL QCOM QQQ RDDT RDW RIVN RKLB SAMSUNGEM SAMSUNG SHOP SKDD SKHYNIX SKHY SKUU SMCI SMH SMR SNDK SNOW SNPS SOFI SONY SOXL SOXS SOXX SPCX SPY SQQQ STM STRC TBT TEAM TEM TENCENT TER TMF TQQQ TSLA TSLL TSM TTWO TWST TXN TZA UBER UNH UNITREE URNM USAR USDBRL USDC UVXY VKTX VRT VST WDC WMT XAG XAUT XAU XBI XIAOMI XLE XOM XPD XPT ZHIPU ZHONGJI ZM ZS
A2Z ASTER HIFI T XCN ZKJ 1000CHEEMS AAVE EGLD A POL RENDER S KAIA SKY FORM HEI LUMIA VANRY VIC DODOX RAYSOL COMBO LEVER 1000LUNC 1000BTTC 1000XEC USTC FRAX G MANTRA SYRUP AWE GRAM NOM FLUID BEAMX AUCTION PUNDIX LUNA2 D STRAX REI`.split(/\s+/))
const H=3600000, hour=m=>Date.parse(m+'-01T00:00Z')/H, end=hour('2026-12'), cut=hour('2025-01')
const months=s=>Array.from(String(read(s+'.xml')).matchAll(/1h-(\d{4}-\d\d)\.zip</g),m=>m[1]).filter(x=>hour(x)<end)
const all=String(read('symbols')).split('\n').map(s=>({s,m:months(s)}))
const universe=all.filter(({s,m})=>m.length&&!exclude.has(s.slice(0,-4)))

function csv(k){
  const b=read(k);if(!b.length)return []
  const i=30+b.readUInt16LE(26)+b.readUInt16LE(28)
  return String(b.readUInt16LE(8)===8?inflateRawSync(b.subarray(i)):b.subarray(i,b.indexOf('PK\x01\x02'))).trim().split('\n').filter(l=>/^\d/.test(l)).map(l=>l.split(',').map(Number))
}

// Certains contrats retirés ont encore des fichiers mensuels remplis de volumes nuls.
if(mode==='status'){
  await pool(all.filter(x=>x.m.at(-1)==='2026-11'),({s})=>{
    const k=s+'-1h-2026-11.zip'
    return get(k,site+'klines/'+s+'/1h/'+k)
  })
  const gone=all.filter(x=>x.m.at(-1)!=='2026-11'||!csv(x.s+'-1h-2026-11.zip').some(([ms,,,,,v])=>ms/H>=end-24&&v>0)).map(x=>x.s)
  save('gone',gone.join('\n'))
}
const gone=new Set(has('gone')?String(read('gone')).split('\n'):[])
// Trois anciens tickers crypto repris par des actions en 2026.
for(const s of ['ANTUSDT','MDTUSDT','NUUSDT'])gone.add(s)

if(mode==='fetch'){
  const jobs=[]
  for(const {s,m} of universe){
    for(const month of m){
      if(s!=='BTCUSDT'&&hour(month)-hour(m[0])>24*69)break
      for(const t of ['1h','fundingRate']){
        const k=s+'-'+t+'-'+month+'.zip'
        jobs.push([k,site+(t==='1h'?'klines/'+s+'/1h/':'fundingRate/'+s+'/')+k])
      }
    }
  }
  await pool(jobs,([k,url])=>get(k,url))
}

if(mode==='audit'){
  console.log('brut, retirés, filtré, retirés',...[all,universe].flatMap(a=>[a.length,a.filter(x=>gone.has(x.s)).length]))
  for(const mo of [...new Set(universe.map(a=>a.m[0]))].sort())console.log(mo,universe.filter(a=>a.m[0]===mo).map(a=>a.s.slice(0,-4)).join(' '))
  console.log('exclus anciens',all.filter(a=>!universe.includes(a)&&a.m[0]<'2026').map(a=>a.s.slice(0,-4)))
}
const date=t=>new Date(t*H).toISOString().slice(0,13)

function load({s,m}){
  const long=s==='BTCUSDT',bars=new Map(),fund=new Map()
  for(const month of m){
    if(!long&&hour(month)-hour(m[0])>69*24)break
    for(const [ms,o,h,l,c,v] of csv(s+'-1h-'+month+'.zip')){
      if(ms%H||!(l>0&&h>=o&&h>=c&&l<=o&&l<=c))throw Error(s+' '+ms)
      bars.set(ms/H,{o,h,l,c,v,f:0})
    }
    for(const [ms,,f] of csv(s+'-fundingRate-'+month+'.zip'))fund.set(Math.floor(ms/H),f)
  }
  const t=[...bars.keys()].find(i=>bars.get(i).v>0)
  if(!t)return {s,reason:'vide'}
  const first=[...fund.keys()].find(i=>i>=t), early=[...fund.keys()].some(i=>i<t)
  const a=[], gaps=[],missing=[]
  let prev=t,zeros=0,last=null
  for(let i=t;i<=Math.min([...bars.keys()].at(-1),long?end-1:t+889);i++){
    let b=bars.get(i)
    if(!b){gaps.push(i);b={o:last.c,h:last.c,l:last.c,c:last.c,v:0}}
    if(!b.v)zeros++
    if(fund.has(i)){b.f=fund.get(i);if(i-prev>9)missing.push([date(i),i-prev]);prev=i}
    last=b;a.push(b)
  }
  const tail=t+a.length-1-prev
  return {s,t,a,gaps,zeros,missing,tail,early,first:first-t,removed:gone.has(s),last:m.at(-1)}
}

if(mode==='quality'){
  for(const x of universe){
    if(x.m.some(m=>(x.s==='BTCUSDT'||hour(m)-hour(x.m[0])<=69*24)&&['1h','fundingRate'].some(k=>!has(x.s+'-'+k+'-'+m+'.zip'))))continue
    const {s,t,a,gaps,zeros,missing,tail,early,first,reason}=load(x)
    if(reason||gaps.length||zeros>10||missing.length||tail>9||a.length<890||!Number.isFinite(first))
    console.log(s,reason||[date(t),a.length,gaps.length,zeros,early,first,missing.length,JSON.stringify(missing.slice(0,2)),tail].join(' '))
  }
}

// Portefeuille croisé. Une place par alt, BTC mutualisé. Chaque réduction paie ses frais.
// Les taux à h sont dus par les positions portées de h-1 à h. Prix de référence = ouverture.
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length

function median(a){
  if(!a.length)return null
  a=[...a].sort((a,b)=>a-b)
  return (a[a.length>>1]+a[(a.length-1)>>1])/2
}
const round=x=>Math.round(x*10000)/10000
const yr=y=>hour(y+'-01')

function simulate(data,c,lev,fee,detail=false){
  const {start,finish,coins,btc}=data,{side,delay,days,stop,hedge}=c
  const curve=new Float64Array(finish-start+1).fill(1),ret=[],annual={},log=[]
  let cap=1,peak=1,dd=0,active=[],next=0,liq=null,skipped=0,stops=0,removed=0
  let y=+date(start).slice(0,4),baseCap=1,boundary=yr(y+1)
  function charge(p,v){p.pnl+=v;cap+=v}
  function close(p,t){
    const r=p.pnl/p.initial
    ret.push(r);if(p.coin.removed)removed++
    if(detail)log.push([p.coin.s,date(p.in),date(t),r,p.stop])
  }
  for(let t=start;t<finish;t++){
    if(t===boundary){annual[y++]=cap/baseCap-1;baseCap=cap;boundary=yr(y+1)}
    const b=btc.a[t-btc.t]
    let gross=0
    for(const p of active){
      const x=p.coin.a[t-p.coin.t]
      charge(p,-p.q*x.o*x.f-p.b*b.o*b.f)
      p.value=Math.abs(p.q*x.o)+Math.abs(p.b*b.o)
      if(t>=p.out||p.stop){
        charge(p,-fee*p.value);close(p,t);p.done=true
      }else gross+=p.value
    }
    active=active.filter(p=>!p.done)
    const budget=()=>Math.max(0,lev*cap-gross)/(1+lev*fee)
    if(gross>lev*cap){
      const scale=Math.max(0,(lev*cap/gross-lev*fee)/(1-lev*fee))
      for(const p of active){
        charge(p,-p.value*(1-scale)*fee);p.q*=scale;p.b*=scale
      }
      gross*=scale
    }
    const slot=cap*lev/5
    while(next<coins.length&&coins[next].t+delay===t){
      const coin=coins[next++],x=coin.a[delay],size=Math.min(slot,budget())
      if(active.length>=5||size<slot*.01||!(size>0)||!x||!coin.a[delay-1].v){skipped++;continue}
      const q=side*size/(hedge?2:1)
      const p={coin,in:t,out:Math.min(t+days*24,coin.t+coin.a.length-1),entry:x.o,initial:size,q:q/x.o,b:hedge?-q/b.o:0,pnl:0,stop:false}
      if(t>=p.out){skipped++;continue}
      active.push(p);charge(p,-size*fee);gross+=size
    }
    let worst=cap,maint=0
    for(const p of active){
      const i=t-p.coin.t,x=p.coin.a[i],z=p.coin.a[i+1],u=p.q>0?x.l:x.h,v=p.b>0?b.l:b.h
      worst+=p.q*(u-x.o)+p.b*(v-b.o)
      maint+=.01*(Math.abs(p.q*u)+Math.abs(p.b*v))
      if(stop&&side*(u/p.entry-1)<=-stop){p.stop=true;stops++}
      charge(p,p.q*(z.o-x.o)+p.b*(btc.a[t+1-btc.t].o-b.o))
    }
    if(worst<=maint||cap<=0){
      liq=date(t)
      const total=active.reduce((a,p)=>a+p.initial,0)
      for(const p of active){p.pnl-=cap*p.initial/total;close(p,t)}
      cap=0;dd=1;curve.fill(0,t+1-start);break
    }
    peak=Math.max(peak,cap);dd=Math.max(dd,1-cap/peak);curve[t+1-start]=cap
  }
  if(!Number.isFinite(cap)||(!liq&&(next!==coins.length||ret.length+skipped!==coins.length)))throw Error('bilan incohérent')
  if(!liq&&active.length)throw Error('position restante')
  annual[y]=cap/baseCap-1
  const r={...c,lev,fee,n:ret.length,removed,skipped,stops,liq,avg:mean(ret),med:median(ret),worst:Math.min(...ret),net:cap-1,cagr:cap**(8766/(finish-start))-1,dd,annual}
  if(detail){
    r.targets=targets(curve);r.corr=correlation(curve,start,data.turbo)
    r.log=log
  }
  return r
}

// À partir de minuit UTC chaque jour, seuils sur fonds propres horaires, fenêtres entières.
function targets(a){
  const counts=[[],[],[]],levels=[1.2,1.5,2]
  let n=0,loss=0
  for(let i=0;i+1440<a.length&&a[i]>0;i+=24){
    n++;let k=0
    for(let j=1;j<=1440;j++){
      const ratio=a[i+j]/a[i]
      if(ratio<=.5){loss++;break}
      while(k<3&&ratio>=levels[k])counts[k++].push(j/24)
      if(k===3)break
    }
  }
  return {n,lossBeforeDouble:loss,hits:counts.map(v=>[v.length,v.length/n,median(v)])}
}

function correlation(a,start,ref){
  const x=[],y=[]
  for(let i=24;i<a.length&&a[i-24]>0;i+=24){
    const v=ref.get(start+i)
    if(v!==undefined){x.push(a[i]/a[i-24]-1);y.push(v)}
  }
  const m=mean(x),n=mean(y),ss=(a,m)=>a.reduce((s,v)=>s+(v-m)**2,0)
  return [x.length,x.reduce((s,v,i)=>s+(v-m)*(y[i]-n),0)/Math.sqrt(ss(x,m)*ss(y,n))]
}
import {charger} from './rejeu.mjs'
import {nettoyer} from './neutre.mjs'
import {preparer,jouer} from './turbo-plus.mjs'

function turbo(years){
  const ref=new Map()
  for(const y of years){
    const m=charger('etude/annees/'+y),trace=[]
    nettoyer(m)
    jouer(preparer(m),{sel:'vol',k:20,ls:4,lsb:4,ll:3,llb:1,cs:.03,cw:72,cc:6,hc:4,lb:'meneurs7',lk:3,lp:.25,bande:.35,cout:.0006,trace})
    for(let i=24;i<trace.length;i++){
      const h=m.t[1082+i]/H
      if(h%24===0)ref.set(h,trace[i]/trace[i-24]-1)
    }
  }
  return ref
}

if(mode==='reference'){
  for(const y of [2021,2022,2023,2024,2025,2026])save('ref'+y,JSON.stringify([...turbo([y])]))
}

function dataset(test){
  if(!has('gone'))throw Error('lancer status')
  const start=test?cut:yr(2020),finish=test?end-1:cut,coins=[],omit={},years=test?[2025,2026]:[2021,2022,2023,2024]
  const btc=load(all.find(x=>x.s==='BTCUSDT'))
  if(btc.gaps.length||btc.missing.length||btc.tail>9||btc.t+btc.a.length<end)throw Error('BTC incomplet')
  const ref=new Map(years.flatMap(y=>JSON.parse(read('ref'+y))))
  for(const x of universe){
    if((hour(x.m[0])>=cut)!==test)continue
    const p=x.s==='BTCUSDT'?btc:load(x)
    let reason=p.reason
    if(p.t===yr(2020))reason='origine incertaine'
    else if(p.t+888>=finish)reason='moins de 37 jours'
    else if(!Number.isFinite(p.first)||p.tail>9||p.missing.length)reason='financement incomplet'
    else if(p.gaps.length)reason='trou de prix'
    if(reason){(omit[reason]??=[]).push(x.s);continue}
    // En cas de suspension définitive à prix constant, dernier prix archivé.
    while(!p.a.at(-1).v)p.a.pop()
    coins.push(p)
  }
  coins.sort((a,b)=>a.t-b.t||a.s.localeCompare(b.s,'en'))
  const stats={omit,n:coins.length,removed:coins.filter(p=>p.removed).length,short:coins.filter(p=>p.a.length<889).map(p=>[p.s,p.a.length]),years:{}}
  for(let y=test?2025:2020;y<=(test?2026:2024);y++){
    const a=coins.filter(p=>p.t>=yr(y)&&p.t<yr(y+1))
    stats.years[y]=[a.length,a.filter(p=>p.removed).length]
  }
  return {start,finish,coins,btc,turbo:ref,stats}
}
const delays=[1,6,24,72,168],durations=[1,3,7,14,30]

function train(data){
  const rows=[]
  for(const side of [-1,1])for(const hedge of [false,true])for(const stop of [0,.2]){
    const grid=[]
    for(const delay of delays){
      const line=[]
      for(const days of durations){
        const c={side,hedge,stop,delay,days}
        const runs=[.0006,.0012,.003].flatMap(f=>[1,2].map(l=>simulate(data,c,l,f)))
        // Rendement logarithmique annuel pénalisé de la chute, même poids aux six scénarios.
        const score=mean(runs.map(r=>Math.log(Math.max(.0001,1+r.net))/5-r.dd/2))
        line.push({c,score,runs})
      }
      grid.push(line)
    }
    for(let i=0;i<5;i++)for(let j=0;j<5;j++){
      const near=grid.slice(Math.max(0,i-1),i+2).flatMap(a=>a.slice(Math.max(0,j-1),j+2))
      rows.push({...grid[i][j],plateau:median(near.map(a=>a.score)),positive:near.filter(a=>a.runs.every(r=>r.net>0)).length,total:near.length})
    }
  }
  rows.sort((a,b)=>b.plateau-a.plateau)
  save('grille.json',JSON.stringify(rows))
  // Même voisinage de neuf réglages pour chaque candidat central.
  const picked=[-1,1].map(s=>rows.find(r=>r.c.side===s&&r.total===9).c)
  save('fixe.json',JSON.stringify(picked))
  return picked
}

function report(data,picked){
  const rows=picked.flatMap(c=>[.0006,.0012,.003].flatMap(f=>[1,2].map(l=>simulate(data,c,l,f,true))))
  save(mode+'.json',JSON.stringify({stats:data.stats,rows}))
  console.log(data.stats)
  for(const {log,targets,corr,annual,...r} of rows)console.log(r.side,r.lev,r.fee,r.n,r.liq,...[r.avg,r.med,r.worst,r.net,r.dd,...Object.values(annual),corr[1]].map(round),targets.hits.map(v=>v[0]))
}

if(mode==='train'){if(has('test.json'))throw Error('contrôle effectué');const data=dataset(false);report(data,train(data))}

if(mode==='preflight')console.log(dataset(true).stats)

if(mode==='test'){
  const picked=JSON.parse(read('fixe.json'))
  if(has('test.json'))throw Error('contrôle déjà effectué')
  report(dataset(true),picked)
}

if(mode==='check'){
  const {default:assert}=await import('node:assert/strict')
  const bar=(o=1)=>({o,h:o,l:o,c:o,v:1,f:0})
  const start=yr(2020),finish=start+30
  const coin={s:'X',t:start,a:Array.from({length:31},()=>bar())}
  const data={start,finish,coins:[coin],btc:{t:start,a:Array.from({length:31},()=>bar())}}
  const c={delay:1,days:1,side:-1,stop:.2,hedge:false}
  const check=(v,w)=>assert(Math.abs(v-w)<1e-10,[v,w].join(' != '))
  coin.a[1].f=.5
  coin.a[2].f=.01
  coin.a[25]=bar(.8)
  check(simulate(data,c,1,.001).avg,.21-.0018)
  check(simulate(data,{...c,hedge:true},1,0).net,.021)
  coin.a[1].h=1.3
  coin.a[2]=bar(1.4)
  check(simulate(data,c,1,0).avg,-.4)
  coin.a[1].h=7
  assert(simulate(data,c,1,0).liq)
  const a=new Float64Array(1441).fill(1);a[1]=1.25;a[2]=.49;a[3]=3
  assert.deepEqual(targets(a).hits.map(x=>x[0]),[1,0,0])
  console.log('OK')
}

// Métadonnées publiques de classement uniquement, jamais de filtre sur le statut actuel.
if(mode==='classes'){
  const meta=JSON.parse(await get('classes.json','https://fapi.binance.com/fapi/v1/exchangeInfo')).symbols
  for(const x of universe){
    const a=meta.find(z=>z.symbol===x.s)
    if(a&&a.underlyingType!=='COIN')console.log(x.s,a.underlyingType,a.underlyingSubType)
  }
}

// Export sans rejouer le contrôle, rendements en fractions, délais en jours.
if(mode==='export'){
  const table=[]
  for(const period of ['train','test']){
    for(const {log,annual,corr,targets,...r} of JSON.parse(read(period+'.json')).rows){
      if(log.length!==r.n||Math.abs(Object.values(annual).reduce((a,b)=>a*(1+b),1)-1-r.net)>1e-8)throw Error('bilan')
      const row={period,...r,daysCorr:corr[0],corr:corr[1],windows:targets.n,lossBeforeDouble:targets.lossBeforeDouble}
      for(let y=2020;y<=2026;y++)row['r'+y]=annual[y]??''
      targets.hits.forEach(([n,p,d],i)=>{
        const k=['20','50','100'][i]
        row['n'+k]=n;row['p'+k]=p;row['days'+k]=d
      })
      table.push(row)
    }
  }
  save('synthese.csv',[Object.keys(table[0]),...table.map(Object.values)].map(line=>line.join(',')).join('\n')+'\n')
}

// Courbe horaire de la vente figée (frais 0,12 %, levier 1), pour l'assemblage avec Turbo Max. Aucun réglage.
if(mode==='courbe'){
  const c=JSON.parse(read('fixe.json'))[0],out={}
  for(const test of [false,true]){
    const data=dataset(test)
    let base=null
    const g=globalThis.Float64Array
    // simulate garde sa courbe en interne : on la récupère à sa création.
    globalThis.Float64Array=class extends g{constructor(...a){super(...a);base??=this}}
    const r=simulate(data,c,1,.0012)
    globalThis.Float64Array=g
    if(Math.abs(base.at(-1)-1-r.net)>1e-9)throw Error('courbe')
    console.log(test?'2025-26':'2020-24',r.n,r.net,r.dd)
    for(let i=0;i<base.length;i++)out[(data.start+i)*H]=base[i]
    if(test)save('courbe25.json',JSON.stringify(out));else{save('courbe20.json',JSON.stringify(out));for(const k in out)delete out[k]}
  }
}
