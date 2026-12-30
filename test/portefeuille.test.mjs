import { test } from 'node:test'
import assert from 'node:assert/strict'
import { creerPortefeuille, risque } from '../js/portefeuille.js'
import { rejouer } from '../etude/rejeu.mjs'

function marche(lignes) {
  const m={t:Float64Array.from(lignes,(_,i)=>i*3600000), symboles:['X']}
  for (const [j,champ] of ['o','h','l','c','f','v','va'].entries())
    m[champ]=[Float64Array.from(lignes,l=>l[j] ?? 0)]
  return m
}

const constant=[100,100,100,100]
function simuler(lignes, positions, options={}) {
  return rejouer(marche(lignes),{scores:(_,i)=>Float64Array.of(positions[i]),
    portefeuille:{cibler:(_,i,s)=>s,stop:options.stop},...options})
}

test('achat à ouverture suivante, écart de cours, financement puis vente au centime',()=>{
  const {capital,stats}=simuler([[80,80,80,80],[100,115,95,110,0.02],[112,130,100,125,0.001]],[1,0])
  // 100 unités, 6 de frais à l’achat. 11200 - 6 - 11.20 - 6.72 à la vente.
  assert.deepEqual(Array.from(capital,x=>Math.round(x*100)),[1000000,1099400,1117608])
  assert.equal(Math.round(stats.frais*100),1272)
  assert.equal(Math.round(stats.financement*100),1120)
})

test('le short reçoit le financement positif avant clôture',()=>{
  const {stats}=simuler([constant,constant,[...constant,0.001]],[-2,0],{cout:0})
  assert.equal(stats.final,10020)
  assert.equal(stats.financement,-20)
})

test('liquidation au seuil de maintenance même si la clôture se redresse',()=>{
  for (const sens of [1,-1]) {
    const {capital,stats}=simuler([constant,[100,109.6,90.4,100],constant],[10*sens,0],{cout:0})
    assert.equal(stats.liquidation,1)
    assert.deepEqual([...capital],[10000,0,0])
    assert.equal(stats.ruine,1)
  }
})

test('stops longs et courts sur extrêmes, exécution au prix ouvert en cas de saut',()=>{
  for (const sens of [1,-1]) {
    const options={stop:0.05,cout:0}
    const {stats}=simuler([constant,[100,108,92,100]],[sens],options)
    assert.equal(stats.final,9500)
    assert.equal(stats.stops,1)
    const saut=Array(4).fill(100-10*sens)
    assert.equal(simuler([constant,constant,saut],[sens,sens],options).stats.final,9000)
  }
})

test('disparition du contrat, règlement unique au cours précédent',()=>{
  const {stats}=simuler([constant,constant,Array(4).fill(NaN),constant],[1,1,0])
  assert.equal(stats.final,9988)
  assert.equal(stats.disparitions,1)
})

function panier() {
  const m=marche(Array(101).fill(constant))
  m.symboles=['X','Y','Z','W']
  m.c=m.symboles.map((_,j)=>Float64Array.from(m.t,(_,i)=>100+Math.sin(i*(j+1))*(1+j)))
  return m
}
test('aucune lecture future, limites de levier et neutralité',()=>{
  const m=panier(), i=80
  m.c=m.c.map(x=>new Proxy(x,{get(t,k){
    if (+k>i) assert.fail('lecture future '+k)
    return t[k]
  }}))
  const p=creerPortefeuille({levierMax:0.5,plafond:0.15,volCible:1})
  const w=p.cibler(m,i,Float64Array.of(2,1,-1,-2),new Float64Array(4),100,100)
  assert.ok(risque(m,i,w)>0)
  assert.ok(w.every(x=>Math.abs(x)<=0.15))
  assert.ok(w.reduce((a,b)=>a+Math.abs(b),0)<=0.50000001)
  assert.ok(Math.abs(w.reduce((a,b)=>a+b))<1e-10)
})

test('modifier les bougies futures ne change pas le passé du rejeu',()=>{
  const lignes=Array.from({length:100},(_,i)=>Array(4).fill(100+Math.sin(i)))
  const options={scores:()=>Float64Array.of(1),portefeuille:creerPortefeuille({neutralite:0})}
  const avant=rejouer(marche(lignes),options)
  lignes[70]=[200,300,1,60]
  const apres=rejouer(marche(lignes),options)
  assert.deepEqual(avant.capital.slice(0,70),apres.capital.slice(0,70))
})

test('volatilité cible, fraction de Kelly et frein au sommet',()=>{
  const m=panier(), scores=Float64Array.of(1,1,-1,-1)
  const p=creerPortefeuille({volCible:0.8, fractionKelly:0.25, sharpeAttendu:1,
    plafond:5, inverseVol:true, frein:0.5})
  const cible=capital=>p.cibler(m,80,scores,new Float64Array(4),capital,100)
  assert.ok(Math.abs(p.risque(m,80,cible(100))-0.25)<1e-10)
  assert.ok(Math.abs(p.risque(m,80,cible(75))-0.1875)<1e-10)
  assert.ok(cible(100)[0]>cible(100)[1])
})

test('bande morte et sortie immédiate si le symbole devient inéligible',()=>{
  const m=panier(), s=Float64Array.of(1,1,-1,-1)
  const p=creerPortefeuille({cadence:2,bande:0.2,plafond:2})
  const w=p.cibler(m,80,s,new Float64Array(4),100,100).map(x=>x*0.9)
  assert.deepEqual(p.cibler(m,80,s,w,100,100),w)
  s[0]=NaN
  assert.equal(p.cibler(m,81,s,w,100,100)[0],0)
})

test('un stop ne sauve pas une position liquidée avant son seuil',()=>{
  const {stats}=simuler([constant,[100,101,70,100]],[10],{stop:0.15})
  assert.equal(stats.liquidation,1)
  assert.equal(stats.final,0)
  assert.equal(stats.stops,0)
})
