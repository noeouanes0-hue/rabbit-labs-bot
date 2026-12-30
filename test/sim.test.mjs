import test from 'node:test'
import assert from 'node:assert/strict'
import { creerSim, UNITE } from '../js/sim.js'

const debut = Date.parse('2026-03-29T00:59:58.500Z')
const centimes = n => Math.round(n * UNITE)
const total = agents => agents.reduce((s, a) => s + centimes(a.pnl), 0)

test('72 lapins uniques, répartis en neuf groupes de huit', () => {
  const s = creerSim({ debut })
  assert.equal(s.agents.length, 72)
  assert.equal(new Set(s.agents.map(a => a.nom)).size, 72)
  assert.equal(new Set(s.agents.map(a => a.strategie)).size, 6)
  assert.equal(s.actifs.length, 9)
  for (const v of s.villes) {
    for (const r of s.salles) {
      const groupe = s.agentsDe(v.id, r.id)
      assert.equal(groupe.length, 8)
      for (const a of groupe) {
        assert.equal(s.agent(a.id), a)
        assert.equal(s.actif(a.actif).salle, r.id)
      }
    }
  }
  const nox = s.agent('PAR-H12-03')
  assert.deepEqual([nox.nom, nox.strategie, s.actif(nox.actif).nom], ['Nox', 'Cassure', 'Bitcoin'])
  assert.equal(s.pnlTotal, 0)
  for (const a of s.agents) assert.deepEqual([a.capital, a.pnl], [a.capital0, 0])
  assert.equal(s.agents.reduce((t, a) => t + centimes(a.capital0), 0), 1000 * UNITE)
})

test('horloges locales, passage à l’heure d’été et rotation des séances', () => {
  const s = creerSim({ debut })
  assert.equal(s.heure('PAR'), '01:59')
  s.avancer(1.5)
  assert.equal(s.heure('PAR'), '03:00')
  assert.equal(s.heure('NYC'), '21:00')
  assert.equal(s.heure('HKG'), '09:00')
  const repos = new Set()
  for (let h = 0; h < 24; h++) {
    assert.equal(s.eveilles, 48)
    for (const v of s.villes) {
      const actifs = s.agentsDe(v.id).filter(a => a.enSeance).length
      assert.ok(actifs === 0 || actifs === 24)
      if (!actifs) repos.add(v.id)
    }
    s.avancer(3600)
  }
  assert.equal(repos.size, 3)
})

test('pause, cotations à la seconde et une nouvelle bougie par minute', () => {
  const s = creerSim({ debut })
  const a = s.actif('BTC')
  const initial = a.prix
  const ancienne = a.hist.at(-1)
  s.pause = true
  s.avancer(100)
  assert.equal(s.temps, debut)
  s.pause = false
  for (let i = 0; i < 60; i++) s.avancer(1 / 60)
  assert.equal(s.temps, debut + 1000)
  assert.notEqual(a.prix, initial)
  assert.equal(a.hist.at(-1), ancienne)
  s.avancer(59)
  assert.equal(a.hist.at(-2), ancienne)
  assert.equal(a.hist.at(-1).o, ancienne.c)
})

test('même graine et même durée, quels que soient la vitesse et le découpage', () => {
  const a = creerSim({ debut })
  const b = creerSim({ debut })
  a.avancer(7200)
  b.avancer(1.5)
  b.vitesse = 1200
  b.avancer(0.01542)
  b.avancer((7200 - 1.5 - 1200 * 0.01542) / 1200)
  assert.equal(a.temps, b.temps)
  assert.deepEqual(a.actifs, b.actifs)
  assert.deepEqual(a.agents, b.agents)
  assert.notDeepEqual(a.actifs, creerSim({ debut, graine: 8 }).actifs.map(x => x))
})

test('réalisé indépendant, latent et agrégats au centime près', () => {
  const s = creerSim({ debut })
  const realises = new Map(s.agents.map(a => [a, 0]))
  const positions = new Map(s.agents.map(a => [a, a.position]))
  const actions = new Set()
  function gain(p, prix) {
    if (!p) return 0
    return Math.round((p.sens === 'acheteuse' ? 1 : -1) * p.expo * UNITE * (prix / p.entree - 1)) + 0
  }
  let appels = 0
  const retirer = s.on('decision', (a, d) => {
    appels++
    assert.equal(d, a.decision)
    assert.equal(d.t, s.temps)
    assert.equal(d.prix, s.actif(a.actif).prix)
    assert.ok(d.raison.length)
    actions.add(d.action)
    if (d.action === 'Clôturer') {
      assert.ok(positions.get(a))
      assert.equal(centimes(d.gain), gain(positions.get(a), d.prix))
      realises.set(a, realises.get(a) + centimes(d.gain))
      assert.equal(a.position, null)
    }
    positions.set(a, a.position)
  })
  for (let i = 0; i < 120; i++) {
    s.avancer(37)
    for (const a of s.agents) {
      const latent = gain(a.position, s.actif(a.actif).prix)
      assert.equal(centimes(a.latent), latent)
      assert.equal(centimes(a.pnl), realises.get(a) + latent)
      assert.equal(centimes(a.capital), centimes(a.capital0) + centimes(a.pnl))
    }
    assert.equal(centimes(s.pnlTotal), total(s.agents))
    for (const v of s.villes) {
      assert.equal(centimes(s.pnlVille(v.id)), total(s.agentsDe(v.id)))
      for (const r of s.salles) {
        assert.equal(centimes(s.pnlSalle(v.id, r.id)), total(s.agentsDe(v.id, r.id)))
      }
    }
  }
  assert.deepEqual(actions, new Set(['Acheter', 'Vendre', 'Conserver', 'Clôturer', 'Attendre']))
  retirer()
  const avant = appels
  s.avancer(60)
  assert.equal(appels, avant)
  assert.deepEqual(s.meilleurs(5), [...s.agents].sort((a, b) => b.pnl - a.pnl).slice(0, 5))
})

test('une journée à 1200×, données finies et budget de 4 ms par image', t => {
  const s = creerSim({ debut })
  s.vitesse = 1200
  const couts = []
  for (let i = 0; i < 4320; i++) {
    const depart = performance.now()
    s.avancer(1 / 60)
    couts.push(performance.now() - depart)
  }
  const moyenne = couts.reduce((x, y) => x + y) / couts.length
  const p99 = couts.sort((x, y) => x - y)[Math.floor(couts.length * 0.99)]
  t.diagnostic(`Moyenne ${moyenne.toFixed(3)} ms, 99e centile ${p99.toFixed(3)} ms, maximum ${couts.at(-1).toFixed(3)} ms`)
  assert.ok(moyenne < 4 && p99 < 4)
  assert.equal(s.temps, debut + 86400000)
  function verifier(x) {
    if (typeof x === 'number') assert.ok(Number.isFinite(x))
    if (x && typeof x === 'object') Object.values(x).forEach(verifier)
  }
  verifier(s)
  for (const a of s.agents) {
    assert.equal(a.decisions.length, 12)
    assert.equal(a.decision, a.decisions.at(-1))
    if (!a.enSeance) assert.equal(a.position, null)
  }
  for (const a of s.actifs) {
    assert.equal(a.hist.length, 120)
    assert.equal(a.hist.at(-1).c, a.prix)
    for (const [i, b] of a.hist.entries()) {
      if (i) assert.equal(b.o, a.hist[i - 1].c)
      assert.ok(b.l > 0 && b.l <= Math.min(b.o, b.c) && b.h >= Math.max(b.o, b.c) && b.v > 0)
    }
  }
})
