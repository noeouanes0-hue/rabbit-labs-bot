// Rabbit Labs sur Cloudflare : un objet durable garde les comptes fictifs et se réveille toutes les 5 min. Aucun ordre réel.
import { DurableObject } from 'cloudflare:workers'
import page from '../serveur/page.html'
import { SOURCES, crypto as estCrypto } from './sources.js'
import { strategies, N_STRAT } from './strategies.js'
import { MOTEURS, GROSSES, H, N_OI, vides, completer, redecider, nouveau, valoriser, financer, decider, appliquer, fermer } from './coeur.js'
const PAS = 300000, N = 1080
// Clôtures horaires gardées en mémoire : seules les heures manquantes sont demandées.
async function bougies(st, src, cle, s, n, instant) {
  let k = await st.get(cle) ?? []
  const manque = Math.min(n, Math.round((instant - H - (k.at(-1)?.[0] ?? 0)) / H))
  if (manque > 0) k = [...(manque < n ? k : []), ...await src.clotures(s, manque, instant)].slice(-n)
  if (k.length < n || k.at(-1)[0] !== instant - H || k[0][0] !== instant - n * H) { await st.delete(cle); throw Error(`Bougies ${s} incomplètes`) }
  if (manque > 0) await st.put(cle, k)
  return k
}
export class Labo extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.file = Promise.resolve() }
  // Une seule opération à la fois : un réveil et un bouton ne peuvent pas se croiser.
  seul(f) { const r = this.file.then(f); this.file = r.catch(() => {}); return r }
  async etat() { return completer(await this.ctx.storage.get('etat') ?? { source: null, instant: 0, panier: null, erreur: null, vu: 0, c: {} }, Date.now()) }
  async reveiller() { if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(Date.now() + 1000) }
  async alarm() {
    // 25 s après chaque multiple de 5 min : la bougie de l'heure est alors publiée.
    await this.ctx.storage.setAlarm(Math.floor((Date.now() - 25000) / PAS) * PAS + PAS + 25000)
    await this.seul(() => this.tour())
  }
  async choisir(e) {
    const refus = []
    for (const nom of ['Bybit', 'OKX']) try { await SOURCES[nom].clotures('BTC', 2, Math.floor(Date.now() / H) * H); e.source = nom; return } catch (x) { refus.push(String(x.message)) }
    throw Error('Aucune source de cours : ' + refus.join(', '))
  }
  async tour() {
    const e = await this.etat(), st = this.ctx.storage
    try {
      if (!e.source) await this.choisir(e)
      const src = SOURCES[e.source], cours = await src.cours(), prix = Object.fromEntries(cours.map(x => [x.s, x.p])), t = Date.now(), instant = Math.floor(t / H) * H
      for (const c of Object.values(e.c)) valoriser(c, prix)
      if (instant !== e.instant) {
        const tenus = {}
        for (const c of Object.values(e.c)) for (const [s, p] of Object.entries(c.pos)) tenus[s] = Math.min(tenus[s] ?? Infinity, p.t)
        // Un versement manqué sera relu au tour suivant : p.t n'avance que s'il est compté.
        const v = Object.fromEntries((await Promise.all(Object.entries(tenus).map(async ([s, d]) => [s, await src.finance(s, d).catch(() => [])])))) 
        for (const c of Object.values(e.c)) financer(c, v)
        const k = await bougies(st, src, 'btc', 'BTC', N, instant)
        let permis = await st.get('permis')
        if (!permis || t - permis.t > 86400000) await st.put('permis', permis = { t, l: await src.permis() })
        const ok = new Set(permis.l), volumes = cours.filter(x => ok.has(x.s) && estCrypto(x.s) && x.p > 0).sort((a, b) => b.v - a.v).map(x => x.s)
        const d = await decider({ clotures: k.map(x => x[1]), instant, volumes, meneurs: async l => Object.fromEntries(await Promise.all(l.map(async s => { const h = await src.clotures(s, 169, instant); return [s, h.length === 169 ? h.at(-1)[1] / h[0][1] - 1 : 0] }))) }, e.panier)
        // Sans ce relevé, Turbo Flair garde la mise normale.
        try {
          let oi = await st.get('oi') ?? []
          const neufs = Math.min(N_OI, Math.round((instant - H - (oi.at(-1)?.[0] ?? 0)) / H))
          if (neufs > 0 && src.paris) await st.put('oi', oi = [...(neufs < N_OI ? oi : []), ...await src.paris(neufs, instant - H)].slice(-N_OI))
          d.vides = vides(oi, instant)
        } catch (x) { console.error('Positions ouvertes : ' + x.message) }
        for (const [id, c] of Object.entries(e.c)) if (MOTEURS[id] && !MOTEURS[id].strat) appliquer(c, id, d, t, prix)
        const { sens, levier, raison, variation30, volatilite } = d.gros
        e.panier = d.panier; e.instant = instant; e.base = { sens, levier, raison, variation30, volatilite }
        // Bancs d'essai dans un réveil à part : Cloudflare gratuit limite à 50 le nombre de requêtes par réveil.
        await st.setAlarm(Date.now() + 2000)
      } else if (e.instantStrat !== instant) try {
        const clo = Object.fromEntries(await Promise.all(GROSSES.map(async s => [s, (s === 'BTC' ? await bougies(st, src, 'btc', s, N, instant) : await bougies(st, src, 'k-' + s, s, N_STRAT, instant)).slice(-N_STRAT).map(x => x[1])])))
        // Juste après une mise à jour, la dernière décision commune est relue dans le compte Grosses Cryptos.
        const base = e.base ?? e.c.gros, d = strategies(clo, instant, base)
        // Achats et ventes en même temps : aucun sens unique à afficher.
        for (const x of Object.values(d)) { const p = Object.values(x.poids); if (p.some(v => v > 0) && p.some(v => v < 0)) x.sens = 0; x.variation30 = base.variation30; x.volatilite = base.volatilite }
        for (const [id, c] of Object.entries(e.c)) if (MOTEURS[id]?.strat) appliquer(c, id, d, t, prix)
        e.instantStrat = instant
      } catch (x) { console.error("Bancs d'essai : " + x.message) }
      for (const c of Object.values(e.c)) { c.points.push([t, Math.round(c.cap * 100) / 100]); if (c.points.length > 600) c.points = c.points.filter((p, i, l) => i % 2 === 0 || i > l.length - 300) }
      e.vu = t; e.erreur = null
    } catch (x) { e.erreur = String(x.message).slice(0, 200); console.error(e.erreur) }
    await st.put('etat', e)
    return e
  }
  resume(e, tous = false) {
    const t = Date.now()
    return Object.entries(e.c).filter(([id]) => MOTEURS[id] && (tous || !MOTEURS[id].cache)).map(([id, c]) => ({ id, nom: MOTEURS[id].nom, pot: c.cap, debut: c.debut, arret: c.arret, enLigne: t - e.vu < 3 * PAS, sens: c.sens, levier: c.levier, raison: c.raison, variation30: c.variation30, volatilite: c.volatilite, prochaine: e.instant + H, source: e.source, erreur: e.erreur, vu: e.vu,
      jour: (c.points.find(p => p[0] >= t - 86400000) ?? [0, 1000])[1], points: c.points, jetons: Object.entries(c.pos).map(([s, p]) => ({ s, sens: Math.sign(p.q), gain: p.g, prix: p.p, expo: Math.abs(p.q) * p.p })).sort((a, b) => b.gain - a.gain) }))
  }
  async lire(tous) {
    // Un moteur tout neuf ouvre ses positions tout de suite, sans attendre le prochain réveil.
    const garde = await this.ctx.storage.get('etat')
    if (garde && Object.keys(MOTEURS).some(id => !garde.c[id])) await this.ctx.storage.setAlarm(Date.now() + 200)
    await this.reveiller(); return this.seul(async () => this.resume(await this.etat(), tous)) }
  // Repart à 1 000 €. L'ancien compte est archivé, jamais effacé.
  recommencer(id) {
    return this.seul(async () => {
      const e = await this.etat(), t = Date.now()
      if (e.c[id]) await this.ctx.storage.put(`archive-${id}-${t}`, e.c[id])
      e.c[id] = nouveau(t); redecider(e, id)
      await this.ctx.storage.put('etat', e)
      await this.ctx.storage.setAlarm(t + 200)
      return this.resume(e)
    })
  }
  bouton(id, arret) {
    return this.seul(async () => {
      const e = await this.etat(), c = e.c[id]
      if (arret && Object.keys(c.pos).length) { const l = await SOURCES[e.source].cours(); fermer(c, Date.now(), Object.fromEntries(l.map(x => [x.s, x.p]))) }
      c.arret = arret
      if (!arret) redecider(e, id) // nouvelle décision au prochain réveil
      await this.ctx.storage.put('etat', e)
      if (!arret) await this.ctx.storage.setAlarm(Date.now() + 500)
      return this.resume(e)
    })
  }
}
const empreinte = async x => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)))
async function autorise(x, cle) { const [a, b] = await Promise.all([empreinte(x ?? ''), empreinte(cle)]); return !!cle && crypto.subtle.timingSafeEqual(a, b) }
const T = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex', 'Content-Security-Policy': "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:" }
const labo = env => env.LABO.get(env.LABO.idFromName('principal'), { locationHint: 'weur' })
export default {
  async fetch(q, env) {
    // L'app Mac lit le compte depuis son adresse interne ; la clé reste exigée.
    const app = q.headers.get('Origin') === 'rabbit://labo', C = { 'Access-Control-Allow-Origin': 'rabbit://labo', 'Access-Control-Allow-Headers': 'x-cle', 'Access-Control-Max-Age': '86400', Vary: 'Origin' }
    if (app && q.method === 'OPTIONS') return new Response(null, { status: 204, headers: C })
    const r = await this.repondre(q, env)
    if (app) for (const [k, v] of Object.entries(C)) r.headers.set(k, v)
    return r
  },
  async repondre(q, env) {
    const u = new URL(q.url), refus = new Response('Lien incomplet ou refusé', { status: 403, headers: T })
    if (u.pathname === '/' && q.method === 'GET') return await autorise(u.searchParams.get('cle'), env.CLE) ? new Response(page, { headers: { ...T, 'Content-Type': 'text/html; charset=utf-8' } }) : refus
    if (!await autorise(q.headers.get('x-cle'), env.CLE)) return refus
    if (u.pathname === '/api' && q.method === 'GET') return Response.json(await labo(env).lire(u.searchParams.has('tous')), { headers: T })
    const id = u.searchParams.get('moteur')
    if (q.method === 'POST' && Object.hasOwn(MOTEURS, id ?? '') && u.pathname === '/recommencer') return Response.json(await labo(env).recommencer(id), { headers: T })
    if (q.method === 'POST' && Object.hasOwn(MOTEURS, id ?? '') && ['/arreter', '/reprendre'].includes(u.pathname)) return Response.json(await labo(env).bouton(id, u.pathname === '/arreter'), { headers: T })
    return new Response('Inconnu', { status: 404, headers: T })
  },
  // Filet de sécurité : relance le réveil s'il s'est perdu.
  async scheduled(_, env) { await labo(env).reveiller() }
}
