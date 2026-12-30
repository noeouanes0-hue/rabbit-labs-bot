// Rabbit Labs sans écran : mêmes moteurs que l'app, en argent fictif, 24 h/24. Aucun ordre réel, aucune clé de plateforme.
// Réglages (environnement) : PORT, HOTE, DONNEES (dossier), NTFY (adresse de notification facultative).
import { createServer } from 'node:http'
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { readFileSync, writeFileSync, renameSync, mkdirSync, appendFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
// Mode économe de flux.js : relevé des cours toutes les 30 s au lieu d'un flux continu.
globalThis.rabbitReleve = 30000
globalThis.document = { hidden: true, addEventListener() {} }
const { creerSim, CAPITAL } = await import('../js/sim.js'), { ouvrirDirect } = await import('../js/flux.js')

const D = process.env.DONNEES || fileURLToPath(new URL('./donnees', import.meta.url)), MOTEURS = ['solide', 'turbo'], FRAIS = .0006
mkdirSync(D, { recursive: true, mode: 0o700 })
const chemin = f => `${D}/${f}`, lire = f => { try { return JSON.parse(readFileSync(chemin(f), 'utf8')) } catch { return null } }
// Écriture puis renommage : une coupure ne peut pas laisser un compte à moitié écrit.
const ecrire = (f, x) => { writeFileSync(chemin(f + '.tmp'), JSON.stringify(x), { mode: 0o600 }); renameSync(chemin(f + '.tmp'), chemin(f)) }
if (!existsSync(chemin('cle'))) writeFileSync(chemin('cle'), randomBytes(18).toString('base64url'), { mode: 0o600 })
const CLE = readFileSync(chemin('cle'), 'utf8').trim(), attendre = ms => new Promise(r => setTimeout(r, ms))
const journal = (...x) => console.log(new Date().toISOString(), ...x)
function prevenir(texte) {
  journal('ALERTE', texte)
  if (process.env.NTFY) fetch(process.env.NTFY, { method: 'POST', body: texte, signal: AbortSignal.timeout(10000) }).catch(() => journal('notification non envoyée'))
}

const labos = new Map()
async function ouvrir(id) {
  const etat = lire(id + '.json') ?? {}, suivis = {}
  for (const c of Object.values(etat.compte ?? {})) if (c.position) suivis[c.case] = c.symbole
  let marche, essais = 0
  while (!marche) try { marche = await ouvrirDirect(suivis, id) } catch (e) {
    journal(id, 'marché injoignable :', e.message)
    if (++essais === 20) prevenir('Marché injoignable depuis 10 min au démarrage')
    await attendre(30000)
  }
  const sim = creerSim({ marche, frais: FRAIS, compte: etat.compte, arret: !!etat.arret })
  let points = []
  try { points = readFileSync(chemin(id + '.csv'), 'utf8').trim().split('\n').map(l => l.split(',').map(Number)).filter(p => p.length === 2 && p.every(Number.isFinite)) } catch { /* premier démarrage */ }
  const l = { id, marche, sim, points, debut: etat.debut ?? Date.now(), sens: marche.moteur.sens, alerte: 0, muet: 0 }
  l.pot = () => CAPITAL + sim.pnlTotal
  l.sauver = () => ecrire(id + '.json', { debut: l.debut, arret: sim.pause, compte: sim.exporter() })
  l.point = () => { const p = [Date.now(), Math.round(l.pot() * 100) / 100]; points.push(p); appendFileSync(chemin(id + '.csv'), p.join(',') + '\n') }
  labos.set(id, l)
  l.sauver(); l.point()
  journal(marche.nom, 'démarré :', l.pot().toFixed(2), '€')
}
await Promise.all(MOTEURS.map(ouvrir))

setInterval(() => { for (const l of labos.values()) l.sim.avancer(.001) }, 1000)
setInterval(() => { for (const l of labos.values()) l.marche.entretenir(l.sim).catch(e => journal(l.id, e.message)) }, 15000)
setInterval(() => { for (const l of labos.values()) l.sauver() }, 10000)
setInterval(() => { for (const l of labos.values()) l.point() }, 300000)
setInterval(() => {
  const m = Date.now()
  for (const l of labos.values()) {
    const { sens, raison, nom } = l.marche.moteur
    if (sens !== l.sens) { l.sens = sens; if (!l.sim.pause) prevenir(`${nom} ${sens < 0 ? 'vend' : sens > 0 ? 'achète' : 'attend'} : ${raison}. Compte fictif : ${l.pot().toFixed(0)} €`) }
    const hier = l.points.find(p => p[0] >= m - 86400000)
    if (hier && l.pot() < hier[1] * .9 && m - l.alerte > 43200000) { l.alerte = m; prevenir(`${nom} a perdu plus de 10 % en 24 h. Compte fictif : ${l.pot().toFixed(0)} €`) }
    l.muet = l.marche.enLigne ? 0 : l.muet + 1
    if (l.muet === 10) prevenir(`${nom} : cours indisponibles depuis 10 min`)
  }
}, 60000)

function resume(l) {
  const jetons = {}
  for (const a of l.sim.agents) {
    if (!a.position) continue
    const s = l.sim.actif(a.actif).symbole, j = jetons[s] ??= { s, expo: 0, gain: 0, sens: a.position.sens === 'acheteuse' ? 1 : -1 }
    j.expo += a.position.expo; j.gain += a.latent
  }
  const pas = Math.max(1, Math.ceil(l.points.length / 300)), m = l.marche.moteur
  return { id: l.id, nom: m.nom, pot: l.pot(), debut: l.debut, arret: l.sim.pause, enLigne: l.marche.enLigne, sens: m.sens, levier: m.levier, raison: m.raison, prochaine: m.prochaine,
    jour: (l.points.find(p => p[0] >= Date.now() - 86400000) ?? [0, CAPITAL])[1], points: l.points.filter((_, i) => i % pas === 0), jetons: Object.values(jetons).sort((a, b) => b.gain - a.gain) }
}
const empreinte = x => createHash('sha256').update(String(x)).digest(), autorise = x => timingSafeEqual(empreinte(x), empreinte(CLE))
const page = readFileSync(new URL('./page.html', import.meta.url))
const serveur = createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), rendre = (code, type, corps) => { r.writeHead(code, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:" }); r.end(corps) }
  if (u.pathname === '/' && q.method === 'GET') return autorise(u.searchParams.get('cle')) ? rendre(200, 'text/html', page) : rendre(403, 'text/plain', 'Lien incomplet : ouvre l’adresse avec sa clé.')
  if (!autorise(q.headers['x-cle'] ?? '')) return rendre(403, 'text/plain', 'Refusé')
  if (u.pathname === '/api' && q.method === 'GET') return rendre(200, 'application/json', JSON.stringify([...labos.values()].map(resume)))
  const l = labos.get(u.searchParams.get('moteur'))
  if (q.method === 'POST' && l && u.pathname === '/arreter') { l.sim.fermerTout('Tout fermer demandé depuis le téléphone'); l.sim.pause = true }
  else if (q.method === 'POST' && l && u.pathname === '/reprendre') l.sim.pause = false
  else return rendre(404, 'text/plain', 'Inconnu')
  l.sauver(); l.point(); journal(l.id, u.pathname)
  rendre(200, 'application/json', JSON.stringify(resume(l)))
})
const PORT = +(process.env.PORT || 8080), HOTE = process.env.HOTE || '127.0.0.1'
serveur.listen(PORT, HOTE, () => journal(`Page : http://${HOTE}:${PORT}/ (clé dans ${chemin('cle')})`))
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { for (const l of labos.values()) l.sauver(); process.exit(0) })
