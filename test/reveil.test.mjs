// Le Worker entier, avec des cours inventés et sans réseau.
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
const H = 3600000, faux = {
  'cloudflare:workers': 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx } }',
  '../serveur/page.html': 'export default ""',
  './sources.js': 'export const crypto = () => true; export const SOURCES = { Bybit: globalThis.fausseSource }'
}
registerHooks({ resolve: (s, c, n) => faux[s] !== undefined && (s !== './sources.js' || c.parentURL.endsWith('nuage/index.js')) ? { url: 'data:text/javascript,' + encodeURIComponent(faux[s]), shortCircuit: true } : n(s, c) })
const noms = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK', ...Array.from({ length: 30 }, (_, i) => 'J' + i)]
let requetes = 0, panne = null
const prix = (s, t) => 100 * Math.exp((noms.indexOf(s) - 4) * (t / H % 2000) * 1e-5 + .02 * Math.sin(t / H / 9 + noms.indexOf(s)))
globalThis.fausseSource = {
  permis: async () => (requetes++, noms), cours: async () => (requetes++, noms.map((s, i) => ({ s, p: prix(s, Date.now()), v: 1e9 - i }))),
  clotures: async (s, n, fin) => { requetes++; if (s === panne) throw Error('panne ' + s); return Array.from({ length: n }, (_, i) => [fin - (n - i) * H, prix(s, fin - (n - i) * H)]) },
  finance: async () => (requetes++, []), paris: async () => (requetes++, [])
}
const { Labo } = await import('../nuage/index.js'), { MOTEURS } = await import('../nuage/coeur.js')
const NEUFS = Object.keys(MOTEURS).filter(id => MOTEURS[id].strat), VIEUX = Object.keys(MOTEURS).filter(id => !MOTEURS[id].strat)
function monter(etat) {
  const m = new Map(etat ? [['etat', etat]] : []), st = { alarme: null, get: async k => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)) }, delete: async k => m.delete(k), getAlarm: async () => st.alarme, setAlarm: async t => { st.alarme = t } }
  return { labo: new Labo({ storage: st }, {}), st, m }
}
const reveil = async x => { requetes = 0; x.st.alarme = null; await x.labo.alarm(); return x.m.get('etat') }
test('Les bancs d’essai s’ouvrent dans un second réveil proche, sous la limite de requêtes', async () => {
  panne = null
  const x = monter(); let e = await reveil(x)
  assert.equal(e.erreur, null); assert.ok(requetes < 50); assert.ok(x.st.alarme - Date.now() < 3000)
  assert.ok(NEUFS.every(id => !Object.keys(e.c[id].pos).length))
  const avant = JSON.stringify(VIEUX.map(id => [e.c[id].raison, Object.keys(e.c[id].pos)]))
  e = await reveil(x)
  assert.ok(requetes <= 9, requetes + ' requêtes'); assert.ok(x.st.alarme - Date.now() > 3000)
  assert.equal(e.instantStrat, e.instant); assert.ok(['neutre', 'chacun', 'cassure'].every(id => Object.keys(e.c[id].pos).length))
  assert.equal(JSON.stringify(VIEUX.map(id => [e.c[id].raison, Object.keys(e.c[id].pos)])), avant)
  await reveil(x); assert.equal(requetes, 1)
})
test('Une panne des bancs d’essai ne gêne pas les autres et se répare seule', async () => {
  const x = monter(); panne = 'ADA'; await reveil(x); let e = await reveil(x)
  assert.equal(e.erreur, null); assert.notEqual(e.instantStrat, e.instant); assert.ok(e.c.gros.cap > 900)
  panne = null; e = await reveil(x); assert.equal(e.instantStrat, e.instant)
})
test('Les comptes déjà ouverts restent intacts et remettre un banc à zéro ne touche que lui', async () => {
  panne = null
  const x = monter(); await reveil(x); let e = await reveil(x)
  for (const id of NEUFS) delete e.c[id]
  delete e.base; delete e.instantStrat; x.m.set('etat', e)
  const gros = structuredClone(e.c.gros.pos), debut = e.c.gros.debut
  await x.labo.lire(); assert.ok(x.st.alarme - Date.now() < 1000)
  e = await reveil(x); if (e.instantStrat !== e.instant) e = await reveil(x)
  assert.equal(e.instantStrat, e.instant); assert.equal(e.c.gros.debut, debut)
  for (const [s, p] of Object.entries(gros)) assert.equal(e.c.gros.pos[s].q, p.q)
  const q = JSON.stringify(Object.values(e.c.gros.pos).map(p => p.q)), i = e.instant
  await x.labo.recommencer('neutre'); e = x.m.get('etat'); assert.equal(e.instant, i); assert.equal(e.c.neutre.cap, 1000)
  e = await reveil(x); assert.ok(Object.keys(e.c.neutre.pos).length); assert.equal(JSON.stringify(Object.values(e.c.gros.pos).map(p => p.q)), q)
})
