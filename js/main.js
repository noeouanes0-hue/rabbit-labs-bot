import * as THREE from 'three'
import { OrbitControls } from '../lib/jsm/controls/OrbitControls.js'
import { EffectComposer } from '../lib/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from '../lib/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from '../lib/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from '../lib/jsm/postprocessing/OutputPass.js'
import { ouvrirLabo } from './labo.js'
import { cours, euros, nombre } from './commun.js'
import { creerMonde } from './monde.js'
import { creerVille } from './ville.js'
import { creerSalle } from './salle.js'
import { creerReseau } from './reseau.js'

import { ShaderPass } from '../lib/jsm/postprocessing/ShaderPass.js'
import { animer, compteur, dernierCours, notifications, ouverture, panneau, tracer } from './effets.js'

const labo = await ouvrirLabo(m => { document.getElementById('chargement').textContent = m })
const sim = labo.sim
document.getElementById('chargement').remove()
const etat = { vue: 'monde', ville: 'PAR', salle: 'H12', agent: null, suivi: false }
const $ = id => document.getElementById(id)
const canvas = $('scene')
const reduit = matchMedia('(prefers-reduced-motion: reduce)')
const vues = { monde: 'Monde', ville: 'Ville', salle: 'Salle', reseau: 'Réseau' }
const ville = id => sim.villes.find(v => v.id === id)
const salle = id => sim.salles.find(s => s.id === id)
const format = options => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', ...options })
const date = format({ day: 'numeric', month: 'short' })
const annee = format({ day: 'numeric', month: 'long', year: 'numeric' })
const heure = format({ timeStyle: 'medium' })
const minute = format({ timeStyle: 'short' })
const montant = v => (v >= 0 ? '+' : '−') + nombre(Math.abs(v)) + ' €'
const pct = v => (v > 0 ? '+' : '') + nombre(v) + ' %'
const prix = (a, v = a.prix) => nombre(v, a.decimales)
const normaliser = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

function texte(el, valeur) {
  const cible = typeof el === 'string' ? $(el) : el
  if (cible.textContent !== String(valeur)) cible.textContent = valeur
}
function gain(el, valeur, afficher = euros) {
  const cible = typeof el === 'string' ? $(el) : el
  const solde = ['pnl','lab','latent'].includes(cible.id)
  if (solde || cible.id === 'global' || cible.closest('.carte,#meilleurs')) {
    const cle = solde ? etat.agent : cible.closest('.rangee')?.dataset.agent
    compteur(cible,valeur,afficher(valeur),cle)
  } else texte(cible, afficher(valeur))
  cible.classList.toggle('gain', valeur >= 0)
  cible.classList.toggle('perte', valeur < 0)
}
function ajouter(parent, balise, classe, libelle) {
  const el = document.createElement(balise)
  if (classe) el.className = classe
  if (libelle) texte(el, libelle)
  parent.append(el)
  return el
}
function svg(parent, balise, attributs) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', balise)
  for (const [k,v] of Object.entries(attributs)) el.setAttribute(k,v)
  parent.append(el)
  return el
}
const traces = {
  monde: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2Q3 12 12 22Q21 12 12 2',
  ville: 'M2 21V10h6V3h8v11h6v7H2M8 10v11m8-7v7M11 7h2m-2 4h2m-2 4h2',
  salle: 'M3 4h18v13H3zM12 17v4m-5 0h10M6 13l4-4 3 2 5-4',
  reseau: 'M5 5l14 14M5 19 19 5M3 3h4v4H3zM17 3h4v4h-4zM3 17h4v4H3zM17 17h4v4h-4z',
  trophee: 'M7 3h10v7a5 5 0 0 1-10 0zM7 5H3q0 7 4 7m10-7h4q0 7-4 7M12 15v6m-5 0h10',
  graphe: 'M3 4v16h18M6 15l5-6 4 3 6-7',
  groupe: 'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21a8 7 0 0 1 16 0M17 5q6 3 0 6m2 4q3 1 3 5',
  muet: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  son: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  photo: 'M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  plein: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  aide: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3v.2',
  cible: 'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12 2v5m0 10v5M2 12h5m10 0h5',
  plus: 'M5 12h14M12 5v14', moins: 'M5 12h14', fermer: 'M5 5l14 14M5 19 19 5',
  avant: 'M15 5l-7 7 7 7', apres: 'M9 5l7 7-7 7',
  pause: 'M7 5h2v14H7zM15 5h2v14h-2z', jouer: 'M6 4v16l14-8z'
}
function icone(el, nom) {
  const dessin = svg(el, 'svg', { viewBox:'0 0 24 24', fill:'none', stroke:'currentColor',
    'stroke-width':1.9, 'stroke-linecap':'round', 'stroke-linejoin':'round', 'aria-hidden':true })
  return svg(dessin, 'path', { d:traces[nom] })
}
function titre(el, nom) {
  el.title = nom
  el.setAttribute('aria-label', nom)
}
function presse(el, oui) { el.setAttribute('aria-pressed', String(oui)) }
function bouton(parent, nom, dessin, action, visible = false) {
  const b = ajouter($(parent), 'button')
  titre(b, nom)
  if (dessin) icone(b, dessin)
  if (visible) b.append(nom)
  b.onclick = action
  return b
}
for (const el of document.querySelectorAll('[data-icone]')) icone(el, el.dataset.icone)
const nav = new Map(Object.entries(vues).map(([id, nom]) =>
  [id, bouton('vues', nom, id, () => aller(id), true)]))

// Silhouettes des trois places financières.
const silhouettes = {
  PAR: 'M0 56V37h11v6h13v-8h8Q47 27 49 6V1h2v5q2 21 17 29h7v7h9V31h16v25ZM42 42h16q-8-17-16 0',
  NYC: 'M0 56V29h12v10h6V20h8v13h10V17h5v-6h3V2h2v9h3v6h4v25h8V24h8v-6h5v6h4v10h7V15h10v23h5v18Z',
  HKG: 'M0 56V33h12V17l18 11v9h7V8l16 11v24h7V25h7v9h7V13q6-17 13 0v23h13v20ZM40 16v17l10-9ZM50 28l-10 9 10 5Z'
}
const cartes = sim.villes.map(v => {
  const choix = ajouter($('choix'), 'option', '', v.nom + ' · ' + v.quartier)
  choix.value = v.id
  const b = ajouter($('villes'), 'button', 'carte')
  b.style.setProperty('--teinte', v.couleur)
  b.onclick = () => aller('ville', { ville:v.id })
  const panorama = svg(b,'svg',{ class:'skyline', viewBox:'0 0 100 56', preserveAspectRatio:'none', 'aria-hidden':true })
  svg(panorama,'circle',{ cx:23, cy:15, r:9, fill:'#fff9' })
  svg(panorama,'path',{ d:silhouettes[v.id], fill:'currentColor', 'fill-rule':'evenodd' })
  const nom = ajouter(b,'b','',v.nom)
  ajouter(nom,'small','',v.quartier)
  const h = ajouter(b,'small')
  ajouter(b,'span','',v.id + ' · ' + sim.agentsDe(v.id).length)
  return { v, h, pnl:ajouter(b,'span','montant') }
})
$('choix').onchange = e => aller('ville', { ville:e.target.value })
const salles = sim.salles.map(s => {
  const b = ajouter($('salles'),'button')
  ajouter(b,'i','point').style.setProperty('--teinte',s.couleur)
  b.append(s.nom)
  b.onclick = () => aller('salle', { salle:s.id })
  return b
})
texte('resume', sim.villes.length + ' villes · ' + sim.agents.length + ' traders simulés')
texte('effectif',' / ' + sim.agents.length)
texte('nombre',sim.agents.length)

function rangee(parent, cliquable = false) {
  const el = ajouter(parent, cliquable ? 'button' : 'div', 'ligne rangee')
  const gauche = ajouter(el,'span')
  const nom = ajouter(gauche,'b')
  const sous = ajouter(gauche,'span')
  const valeur = ajouter(el,'b','montant')
  if (cliquable) el.onclick = () => selection(el.dataset.agent)
  return { el, nom, sous, valeur }
}
const meilleurs = Array.from({length:5}, () => rangee($('meilleurs'),true))
function trader(l,a,detail) {
  l.el.dataset.agent = a.id
  texte(l.nom,a.nom)
  texte(l.sous,detail)
  gain(l.valeur,a.pnl)
}

const titres = { traders:'Traders', journal:'Journal des actions', marches:'Marchés', aide:'Aide' }
let volet = null
const listes = {}
for (const id of ['traders','journal','marches']) {
  $(id).onclick = () => ouvrir(id)
  listes[id] = ajouter($('liste'),'div')
}
const traders = sim.agents.map(a => ({
  a, ligne:rangee(listes.traders,true),
  recherche:normaliser([a.id,a.nom,ville(a.ville).nom,salle(a.salle).nom,a.strategie,sim.actif(a.actif).symbole,sim.actif(a.actif).nom].join(' '))
}))
const aucun = ajouter(listes.traders,'p','','Aucun trader trouvé.')
$('filtre').oninput = () => {
  const filtre = normaliser($('filtre').value)
  for (const t of traders) t.ligne.el.hidden = !t.recherche.includes(filtre)
  aucun.hidden = traders.some(t => !t.ligne.el.hidden)
}
const marches = sim.actifs.map(a => ({ a, ligne:rangee(listes.marches) }))
const journal = []
function consigner(a,d) {
  if (['Attendre','Conserver'].includes(d.action)) return
  journal.unshift({ a,d })
  if (journal.length > 60) journal.pop()
}
for (const a of sim.agents) consigner(a,a.decision)
sim.on('decision',consigner)
const actions = Array.from({length:60}, () => rangee(listes.journal,true))
const vide = ajouter(listes.journal,'p','','Aucune transaction pour le moment.')
function remplirTiroir() {
  if (volet === 'traders') {
    for (const { a,ligne } of traders) trader(ligne,a,a.id + ' · ' + a.strategie)
  } else if (volet === 'marches') {
    for (const { a,ligne } of marches) {
      texte(ligne.nom,a.nom)
      texte(ligne.sous,a.symbole + ' · ' + prix(a))
      gain(ligne.valeur,a.varPct,pct)
    }
  } else if (volet === 'journal') {
    vide.hidden = journal.length > 0
    actions.forEach((l,i) => {
      l.el.hidden = !journal[i]
      if (!journal[i]) return
      const { a,d } = journal[i]
      l.el.dataset.agent = a.id
      texte(l.nom,a.nom + ' · ' + d.action)
      texte(l.sous,heure.format(d.t) + ' · ' + sim.actif(a.actif).symbole)
      resultat(l.valeur,sim.actif(a.actif),d)
    })
  }
}

function resultat(el,actif,d) {
  if (d.gain != null) gain(el,d.gain,montant)
  else {
    el.className = 'montant'
    texte(el,prix(actif,d.prix))
  }
}
const recentes = Array.from({length:12}, () => rangee($('recentes')))
function fiche(a) {
  const actif = sim.actif(a.actif), d = a.decision, p = a.position
  texte('code',a.id.replace('-', ' · ').replace('-', ' '))
  texte('nom',a.nom)
  texte('strategie',a.strategie + (a.enSeance ? ' · En séance' : ' · Au repos'))
  compteur($('capital'),a.capital,nombre(a.capital) + ' €',a.id)
  texte('depart',nombre(a.capital0) + ' €')
  for (const [id,v] of Object.entries({ pnl:a.pnl, lab:a.pnl-a.latent, latent:a.latent })) {
    gain(id,v,montant)
  }
  gain('repli',-a.drawdown,pct)
  texte('instrument',actif.nom)
  texte('cours',prix(actif))
  gain('variation',actif.varPct,pct)
  texte('horodatage',heure.format(sim.temps) + ' Paris')
  texte('position',p ? 'Position ' + p.sens : 'Sans position')
  texte('instant',minute.format(d.t))
  texte('decision',d.action)
  texte('raison',d.raison)
  texte('entree',p ? 'Entrée à ' + prix(actif,p.entree) + ' · Exposition ' + nombre(p.expo) + ' €' : '')
  recentes.forEach((l,i) => {
    const decision = a.decisions.at(-1-i)
    l.el.hidden = !decision
    if (!decision) return
    texte(l.nom,minute.format(decision.t) + ' · ' + decision.action)
    texte(l.sous,decision.raison)
    resultat(l.valeur,actif,decision)
  })
  const g = $('graphique'), x = g.getContext('2d')
  const w = g.clientWidth, h = g.clientHeight, ratio = rendu.getPixelRatio()
  if (g.width !== Math.round(w*ratio)) g.width = Math.round(w*ratio)
  if (g.height !== Math.round(h*ratio)) g.height = Math.round(h*ratio)
  x.setTransform(ratio,0,0,ratio,0,0)
  x.clearRect(0,0,w,h)
  dernierCours(actif.hist,h)
  cours(x,actif,1,3,w-8,h-6,{ mode:'ligne', volumes:false, n:120, couleur:'#ff997f' })
}

function classement(top) {
  const change = top.some((a,i) => a.id !== meilleurs[i].el.dataset.agent)
  const glisser = change && !reduit.matches && etat.vue === 'monde' && $('meilleurs').offsetHeight
  const positions = new Map()
  if (glisser) for (const { el } of meilleurs) positions.set(el.dataset.agent,el.getBoundingClientRect().top)
  if (change) {
    const rang = new Map(top.map((a,i) => [a.id,i]))
    const libres = top.map((_,i) => i).filter(i => !meilleurs.some(l => l.el.dataset.agent === top[i].id))
    for (const l of meilleurs) {
      l.animation?.cancel()
      l.rang = rang.get(l.el.dataset.agent) ?? libres.shift()
    }
    meilleurs.sort((a,b) => a.rang-b.rang)
    meilleurs.forEach(({ el },i) => {
      const enfant = $('meilleurs').children[i]
      if (el !== enfant) $('meilleurs').insertBefore(el,enfant)
    })
  }
  top.forEach((a,i) => trader(meilleurs[i],a,a.ville + ' · ' + salle(a.salle).nom))
  if (!glisser) return
  const apres = meilleurs.map(l => l.el.getBoundingClientRect().top)
  meilleurs.forEach((l,i) => {
    const avant = positions.get(l.el.dataset.agent)
    const dy = avant == null ? 14 : avant-apres[i]
    if (dy) l.animation = animer(l.el,[{ transform:'translateY('+dy+'px)',opacity:avant == null ? 0 : 1 },
      { transform:'none',opacity:1 }],250)
  })
}

const moteur = $('moteur')
for (const { id, nom } of labo.moteurs ?? []) {
  const b = bouton('choixMoteur', nom.replace(/^Baissier /, ''), null, () => {
    if (id !== labo.moteur.id) labo.changerMoteur(id)
  }, true)
  presse(b, id === labo.moteur.id)
}
const compactMonde = matchMedia('(max-width:900px), (max-height:610px)')
moteur.open = !compactMonde.matches
compactMonde.addEventListener('change', () => { moteur.open = !compactMonde.matches })
// Réserver aux étiquettes l'espace sous le panneau mobile, même si le motif passe à la ligne.
new ResizeObserver(() => {
  $('etiquettes').style.setProperty('--hauteur-moteur', moteur.offsetHeight + 'px')
}).observe(moteur)

function afficherMoteur(m) {
  moteur.hidden = etat.vue !== 'monde' || !m
  if (moteur.hidden) return
  texte('nomMoteur',m.nom)
  texte('etatMoteur',m.sens === -1 ? 'VEND' : m.sens === 1 ? 'ACHÈTE' : m.levier > 0 ? 'ACHÈTE ET VEND' : 'ATTEND')
  moteur.classList.toggle('vente',m.sens === -1)
  moteur.classList.toggle('achat',m.sens === 1)
  texte('levier','×' + m.levier)
  texte('motif',(m.sens === 0 && !(m.levier > 0) ? 'Attente volontaire, sans position. ' : '') + (m.raison || ''))
  texte('btc30',Number.isFinite(m.variation30) ? pct(m.variation30 * 100) : '—')
  const vol = Number.isFinite(m.volatilite) && m.seuil > 0
  texte('volatilite',vol ? nombre(m.volatilite * 100) + ' % / ' + nombre(m.seuil * 100,1) + ' %' : '—')
  // Le repère central vaut le seuil, la jauge couvre jusqu'au double.
  $('echelle').style.setProperty('--niveau', (vol ? Math.min(100,50 * m.volatilite / m.seuil) : 0) + '%')
  $('echelle').classList.toggle('depasse',vol && m.volatilite > m.seuil)
  const reste = Math.max(0,Math.ceil((m.prochaine - sim.temps) / 1000))
  const duree = [Math.floor(reste / 3600), Math.floor(reste / 60) % 60, reste % 60]
  texte('decompte',Number.isFinite(reste) ? duree.map(n => String(n).padStart(2,'0')).join(':') : '—')
}

function rafraichir() {
  afficherMoteur(labo.moteur)
  const enLigne = labo.enLigne()
  texte(direct,enLigne ? labo.nuage ? 'CLOUDFLARE 24 H/24' : 'EN DIRECT' : 'HORS LIGNE')
  direct.classList.toggle('coupe',!enLigne)
  const n = sim.eveilles
  texte('periode','GAINS SUR 1 000 € · ' + date.format(sim.temps).toUpperCase())
  gain('global',sim.pnlTotal)
  texte('heure',heure.format(sim.temps))
  texte('date',annee.format(sim.temps))
  texte('heureVille',sim.heure(etat.ville))
  texte('actifs',n)
  $('jauge').style.transform = 'scaleX(' + n/sim.agents.length + ')'
  for (const { v,h,pnl } of cartes) {
    texte(h,sim.heure(v.id))
    gain(pnl,sim.pnlVille(v.id))
  }
  classement(sim.meilleurs(meilleurs.length))
  if (etat.agent && !volet) fiche(sim.agent(etat.agent))
  remplirTiroir()
}

function fermerMenus() {
  for (const el of document.querySelectorAll('#ui .ouvert')) panneau(el,false,false,true)
}
function menu(id) {
  const ouvrirMenu = $(id).inert || !$(id).classList.contains('ouvert')
  fermerMenus()
  if (ouvrirMenu) panneau($(id),true,false,true)
}
$('menu').onclick = () => menu(etat.vue === 'monde' ? 'monde' : 'local')
$('palmares').onclick = () => menu('classement')
let dernierAgent, dernierVolet
function panneaux() {
  fermerMenus()
  const monde = etat.vue === 'monde', local = ['ville','salle'].includes(etat.vue)
  for (const [id,b] of nav) presse(b,id === etat.vue)
  for (const id of ['monde','classement','total']) panneau($(id),monde)
  $('palmares').hidden = !monde
  $('menu').hidden = !(local || monde)
  texte('menu',monde ? 'Villes' : ville(etat.ville).nom)
  panneau($('local'),local)
  $('marches').hidden = monde
  $('choix').value = etat.ville
  salles.forEach((b,i) => {
    const actif = etat.vue === 'salle' && sim.salles[i].id === etat.salle
    presse(b,actif)
    b.style.backgroundColor = actif ? '#ffffff12' : ''
  })
  $('ui').classList.toggle('occupe',!!(volet || etat.agent))
  if (volet) {
    $('filtre').hidden = volet !== 'traders'
    $('aide').hidden = volet !== 'aide'
    for (const [id,el] of Object.entries(listes)) el.hidden = id !== volet
    texte('titre',titres[volet])
  }
  const agent = volet ? null : etat.agent
  panneau($('tiroir'),!!volet,volet !== dernierVolet)
  panneau($('fiche'),!!agent,agent !== dernierAgent)
  if (agent && agent !== dernierAgent) tracer()
  dernierAgent = agent
  dernierVolet = volet
  texte(libelleReseau,etat.vue === 'reseau' ? 'Salle' : 'Réseau')
  rafraichir()
}
function ouvrir(id) {
  if (plongeon) {
    interrompre()
    cadrer(plan.depart)
  }
  volet = volet === id ? null : id
  panneaux()
  if (volet) $('tiroir').scrollTop = 0
  if (volet === 'traders') {
    $('filtre').oninput()
    $('filtre').focus()
  }
}
function selection(agent) {
  aller(etat.vue === 'reseau' ? 'reseau' : 'salle', { agent })
}
notifications(sim,selection)
function voisin(pas) {
  const liste = sim.agentsDe(etat.ville,etat.salle)
  const i = liste.findIndex(a => a.id === etat.agent)
  selection(liste[(i+pas+liste.length)%liste.length].id)
}
for (const id of ['fermer','quitter','avant','apres']) icone($(id),id === 'quitter' ? 'fermer' : id)
$('quitter').onclick = () => ouvrir(null)
$('fermer').onclick = () => aller(etat.vue)
$('avant').onclick = () => voisin(-1)
$('apres').onclick = () => voisin(1)
icone($('suivre'),'cible')
ajouter($('suivre'),'span','','Suivre')
const libelleReseau = $('reseau').lastChild
$('reseau').onclick = () => aller(etat.vue === 'reseau' ? 'salle' : 'reseau', { agent:etat.agent })
function suivre(oui) {
  etat.suivi = oui
  presse($('suivre'),oui)
  texte($('suivre').lastChild,oui ? 'Arrêter' : 'Suivre')
}
$('suivre').onclick = () => {
  suivre(!etat.suivi)
  if (etat.suivi) cadrer(plan.focus(etat.agent))
}

const symbolePause = icone($('pause'),'pause')
function pause(valeur) {
  sim.pause = valeur
  // La pause fige tout l'écran : elle doit se voir immédiatement.
  $('reprendre').hidden = !valeur
  titre($('pause'),valeur ? 'Reprendre' : 'Pause')
  symbolePause.setAttribute('d',valeur ? traces.jouer : traces.pause)
  presse($('pause'),valeur)
}
pause(false)
$('pause').onclick = () => pause(!sim.pause)
$('reprendre').onclick = () => pause(false)
const direct = ajouter($('vitesses'),'span','direct','EN DIRECT')
// Deux clics pour repartir de zéro : le premier demande confirmation.
let confirmation
const recommencer = bouton('vitesses','Repartir à 1 000 €',null,() => {
  if (confirmation) return labo.recommencer()
  texte(recommencer,'Tout effacer ?')
  confirmation = setTimeout(() => { confirmation = null; texte(recommencer,'Repartir à 1 000 €') },3000)
},true)
if (labo.nuage) recommencer.hidden = true
window.addEventListener('keydown',e => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  if (e.key === 'Escape') {
    e.preventDefault()
    if (plongeon) aller(etat.vue,{ agent:etat.agent })
    else if (volet) ouvrir(null)
    else if (document.querySelector('.ouvert')) fermerMenus()
    else if (etat.agent) aller(etat.vue)
    else if (etat.vue !== 'monde') aller(etat.vue === 'salle' ? 'ville' : 'monde')
    return
  }
  if (e.target.matches('input,select,textarea,summary,#choixMoteur button')) return
  if (e.code === 'Space') {
    e.preventDefault()
    pause(!sim.pause)
  }
  const i = Number(e.key) || Number(e.code.match(/^Digit([1-4])$/)?.[1])
  if (i >= 1 && i <= 4) aller(Object.keys(vues)[i-1])
})

let audio, sonore = false, prochainSon = 0
function note(frequence) {
  if (!sonore) return
  const t = audio.currentTime
  const osc = audio.createOscillator(), volume = audio.createGain()
  osc.frequency.value = frequence
  volume.gain.setValueAtTime(.035,t)
  volume.gain.exponentialRampToValueAtTime(.0001,t+.22)
  osc.connect(volume).connect(audio.destination)
  osc.start(t)
  osc.stop(t+.23)
}
const son = bouton('options','Activer le son','muet',() => {
  audio ??= new AudioContext()
  audio.resume()
  sonore = !sonore
  presse(son,sonore)
  titre(son,sonore ? 'Couper le son' : 'Activer le son')
  son.querySelector('path').setAttribute('d',traces[sonore ? 'son' : 'muet'])
  note(660)
})
presse(son,false)
sim.on('decision', (a,d) => {
  if (!sonore || audio.currentTime < prochainSon || !['Acheter','Vendre','Clôturer'].includes(d.action)) return
  note(d.action === 'Acheter' ? 660 : 440)
  prochainSon = audio.currentTime + .45
})
let capture = false
bouton('options','Capturer la scène en PNG','photo',() => { capture = true })
function enregistrer() {
  capture = false
  canvas.toBlob(blob => {
    if (!blob) return
    const lien = document.createElement('a')
    lien.href = URL.createObjectURL(blob)
    lien.download = 'rabbit-labs-' + etat.vue + '.png'
    lien.click()
    setTimeout(() => URL.revokeObjectURL(lien.href),10000)
  })
}
const plein = bouton('options','Plein écran','plein',async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
})
plein.disabled = !document.fullscreenEnabled
document.addEventListener('fullscreenchange', () => {
  presse(plein,!!document.fullscreenElement)
  titre(plein,document.fullscreenElement ? 'Quitter le plein écran' : 'Plein écran')
})
bouton('options','Aide','aide',() => ouvrir('aide'))

// Les coordonnées des vues sont locales à chaque scène.
const cam = new THREE.PerspectiveCamera(36,1,.05,600)
const controles = new OrbitControls(cam,canvas)
controles.dampingFactor = .12
const cache = new Map()
const fabriques = { monde:creerMonde, ville:creerVille, salle:creerSalle, reseau:creerReseau }
let rendu, composer, passe, plan, mouvement, bloom, prisme
let plongeon, introduction, oscillation = null, eclair = -Infinity
const axe = new THREE.Vector3(0,1,0)
function taille() {
  const w = canvas.clientWidth, h = Math.max(1,canvas.clientHeight)
  const ratio = Math.min(2,devicePixelRatio)
  if (rendu.getPixelRatio() !== ratio) {
    rendu.setPixelRatio(ratio)
    composer.setPixelRatio(ratio)
  }
  if (cam.aspect !== w/h || canvas.width !== Math.floor(w*ratio) || canvas.height !== Math.floor(h*ratio)) {
    rendu.setSize(w,h,false)
    composer.setSize(w,h)
  }
  cam.aspect = w/h
  cam.fov = plan?.champ ?? 36
  // Sur téléphone, conserver la largeur utile malgré le format portrait.
  const largeur = etat.vue === 'salle' ? 1.4 : etat.vue === 'ville' ? 1.22 : 1
  if (cam.aspect < largeur) {
    cam.fov = THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(cam.fov*Math.PI/360)*largeur/cam.aspect))
  }
  cam.updateProjectionMatrix()
}
function placer({pos,cible}) {
  cam.position.copy(pos)
  controles.target.copy(cible)
  controles.update(0)
}
function interrompre() {
  oscillation = null
  plongeon = null
  mouvement = null
  if (etat.suivi) suivre(false)
}
controles.addEventListener('start',interrompre)
function cadrer(destination, duree = 680, arrivee = false) {
  if (!destination) return
  oscillation = null
  plongeon = null
  controles.enableDamping = false
  controles.update(0)
  if (reduit.matches) {
    mouvement = null
    return placer(destination)
  }
  const debut = new THREE.Spherical().setFromVector3(cam.position.clone().sub(controles.target))
  const fin = new THREE.Spherical().setFromVector3(destination.pos.clone().sub(destination.cible))
  const angle = fin.theta - debut.theta
  fin.theta = debut.theta + Math.atan2(Math.sin(angle),Math.cos(angle))
  mouvement = { debut, fin, origine:controles.target.clone(), cible:destination.cible.clone(), debutMs:performance.now(), duree, arrivee, globe:etat.vue === 'monde' && destination === plan.depart }
}
function camera(dt,ms) {
  if (plongeon) {
    const p = plongeon
    const u = reduit.matches ? 1 : THREE.MathUtils.clamp((ms-p.debut)/260,0,1)
    if (u === 1) {
      plongeon = null
      p.entrer()
    } else {
      const k = u*u*u
      cam.position.lerpVectors(p.pos,p.cible,k*.76)
      controles.target.lerpVectors(p.origine,p.cible,k)
    }
  }
  const intensite = reduit.matches ? 0 : plongeon ?
    THREE.MathUtils.smoothstep(ms-plongeon.debut,90,260) :
    1-THREE.MathUtils.smoothstep(ms-eclair,0,310)
  bloom.strength = .34 + intensite*1.35
  prisme.enabled = intensite > .001
  prisme.uniforms.force.value = intensite
  const m = mouvement
  if (m) {
    const t = reduit.matches ? 1 : THREE.MathUtils.clamp((ms-m.debutMs)/m.duree,0,1)
    const u = m.arrivee ? 1-(1-t)**3*Math.cos(t*3.1) : THREE.MathUtils.smoothstep(t,0,1)
    const valeur = cle => THREE.MathUtils.lerp(m.debut[cle],m.fin[cle],u)
    controles.target.lerpVectors(m.origine,m.cible,u)
    cam.position.setFromSphericalCoords(valeur('radius'),valeur('phi'),valeur('theta')).add(controles.target)
    if (t === 1) {
      mouvement = null
      if (m.globe) oscillation = 0
    }
  } else if (oscillation !== null && !reduit.matches && !sim.pause) {
    oscillation += dt
    const { pos,cible } = plan.depart
    cam.position.copy(pos).sub(cible).applyAxisAngle(axe,Math.sin(oscillation*.17)*Math.PI/60).add(cible)
  } else if (etat.suivi) {
    const vue = plan.focus(etat.agent)
    if (vue) {
      const k = reduit.matches ? 1 : 1-Math.exp(-dt*9)
      cam.position.lerp(vue.pos,k)
      controles.target.lerp(vue.cible,k)
    }
  }
  controles.enableDamping = !reduit.matches && !m && !plongeon
  controles.update(sim.pause ? 0 : dt)
  cam.updateMatrixWorld()
}
function zoom(facteur) {
  interrompre()
  const cible = controles.target
  const pos = cam.position.clone().sub(cible).multiplyScalar(facteur).add(cible)
  cadrer({ pos,cible })
}
bouton('outils','Recentrer','cible',() => {
  interrompre()
  cadrer(plan.depart)
})
bouton('outils','Zoom avant','plus',() => zoom(.78))
bouton('outils','Zoom arrière','moins',() => zoom(1/.78))

const alerte = ajouter(document.body,'p','verre')
alerte.setAttribute('role','alert')
alerte.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);padding:20px;z-index:5'
alerte.hidden = true
function erreur(message) {
  texte(alerte,message)
  alerte.hidden = false
}
function aller(vue, options = {}) {
  if (!Object.hasOwn(vues,vue)) return
  const a = ['salle','reseau'].includes(vue) && sim.agent(options.agent)
  const v = a?.ville ?? ville(options.ville)?.id ?? etat.ville
  const s = a?.salle ?? salle(options.salle)?.id ?? etat.salle
  const cle = vue === 'salle' ? [vue,v,s].join(':') : vue === 'ville' ? vue+':'+v : vue
  let prochaine = cache.get(cle)
  if (!prochaine) {
    try {
      prochaine = fabriques[vue](sim,v,s)
      cache.set(cle,prochaine)
    } catch (e) {
      console.error(e)
      erreur('Vue ' + vues[vue] + ' indisponible. Vérifiez le module ' + vue + '.js puis rechargez la page.')
      return
    }
  }
  alerte.hidden = true
  const changement = prochaine !== plan
  const fondu = !!plan && changement && !reduit.matches
  const garderSuivi = etat.suivi && !!a
  introduction?.()
  interrompre()
  if (fondu) {
    let id = a ? 'agent:'+a.id : null
    if (etat.vue === 'monde' && vue !== 'reseau') id = 'ville:'+v
    if (etat.vue === 'ville' && vue === 'salle') id = 'salle:'+v+'-'+s
    const point = plan.etiquettes(etat,cam).find(e => e.id === id)?.p
    controles.enableDamping = false
    controles.update(0)
    plongeon = { entrer, debut:performance.now(), pos:cam.position.clone(),
      origine:controles.target.clone(), cible:(point ?? controles.target).clone() }
  } else entrer()

  function entrer() {
    afficherVue(prochaine,vue,v,s,a,garderSuivi,fondu)
  }
}
function afficherVue(prochaine,vue,v,s,a,garderSuivi,fondu) {
  const changement = prochaine !== plan
  volet = null
  Object.assign(etat,{ vue, ville:v, salle:s, agent:a?.id ?? null })
  suivre(garderSuivi)
  if (changement) {
    plan = prochaine
    passe.scene = plan.scene
    controles.enableDamping = false
    controles.update(0)
    controles.minDistance = plan.min
    controles.maxDistance = plan.max
    controles.enablePan = plan.panoramique
    taille()
    placer(plan.depart)
    if (vue === 'monde') oscillation = 0
  }
  if (fondu && !reduit.matches) {
    eclair = performance.now()
    const destination = (a && plan.focus(a.id)) || plan.depart
    const { pos,cible } = destination
    const loin = pos.clone().sub(cible).multiplyScalar(1.42).applyAxisAngle(axe,-.105).add(cible)
    placer({ pos:loin,cible })
    cadrer(destination,530,true)
    animer($('etiquettes'),[{ opacity:.2 },{ opacity:1 }],270)
  } else if (a) cadrer(plan.focus(a.id))
  else if (!changement) {
    cadrer(plan.depart)
    if (reduit.matches && vue === 'monde') oscillation = 0
  }
  if (a) $('fiche').scrollTop = 0
  panneaux()
}
function clic(id) {
  const [type,code] = id.split(':')
  if (type === 'agent') selection(code)
  if (type === 'ville') aller('ville',{ ville:code })
  if (type === 'salle') {
    const [ville,salle] = code.split('-')
    aller('salle',{ ville,salle })
  }
}
const etiquettes = new Map()
const point = new THREE.Vector3()
let image = 0
function projeter(actualiser) {
  image++
  for (const e of plan.etiquettes(etat,cam)) {
    if (!e.ok) continue
    point.copy(e.p).project(cam)
    if (Math.abs(point.z)>1 || Math.abs(point.x)>1 || Math.abs(point.y)>1) continue
    let l = etiquettes.get(e.id)
    if (!l) {
      const b = ajouter($('etiquettes'),'button','etiquette')
      b.onclick = () => clic(e.id)
      l = { b, titre:ajouter(b,'b'), sous:ajouter(b,'span'), valeur:ajouter(b,'span') }
      l.sous.className = 'sous'
      etiquettes.set(e.id,l)
    }
    if (actualiser || l.image !== image-1 || l.plan !== plan) {
      l.plan = plan
      l.b.classList.toggle('petit',!!e.petit)
      l.b.style.setProperty('--teinte',e.couleur || 'var(--orange)')
      const compact = etat.vue === 'salle' && innerWidth < 960
      texte(l.titre,compact ? e.titre.split(' · ')[0] : e.titre)
      l.b.title = compact ? e.titre : ''
      texte(l.sous,e.sous ?? '')
      texte(l.valeur,e.valeur ?? '')
      l.valeur.className = e.ton || ''
    }
    l.image = image
    if (l.b.hidden) l.b.hidden = false
    const x = Math.round((1+point.x)*innerWidth/2), y = Math.round((1-point.y)*innerHeight/2)
    l.b.style.transform = `translate(clamp(var(--gauche,4px), calc(${x}px - 50%), calc(100vw - 100% - 4px)), max(var(--plancher,-100%), calc(${y-7}px - 100%)))`
  }
  for (const l of etiquettes.values()) if (l.image !== image && !l.b.hidden) l.b.hidden = true
}
const rayon = new THREE.Raycaster()
let appui
canvas.addEventListener('pointerdown',e => {
  fermerMenus()
  appui = e.isPrimary && e.button === 0 ? e : null
})
function glisse(e) {
  return !appui || appui.pointerId !== e.pointerId || Math.hypot(e.clientX-appui.clientX,e.clientY-appui.clientY)>5
}
canvas.addEventListener('pointermove',e => { if (glisse(e)) appui = null })
canvas.addEventListener('pointercancel',() => { appui = null })
canvas.addEventListener('pointerup',e => {
  if (glisse(e) || !plan) return
  appui = null
  rayon.setFromCamera({ x:2*e.clientX/innerWidth-1, y:1-2*e.clientY/innerHeight },cam)
  for (const impact of rayon.intersectObjects(plan.cibles,true)) {
    let o = impact.object
    while (o && !o.userData.clic) o = o.parent
    if (!o) continue
    if (etat.vue === 'monde' && etiquettes.get(o.userData.clic)?.image !== image) continue
    clic(o.userData.clic)
    break
  }
})

function demarrer() {
  try {
    rendu = new THREE.WebGLRenderer({ canvas, antialias:true })
  } catch {
    $('ui').hidden = true
    erreur('WebGL 2 est indisponible. Activez l’accélération graphique ou ouvrez Rabbit Labs dans un navigateur compatible.')
    return
  }
  composer = new EffectComposer(rendu)
  passe = new RenderPass(null,cam)
  composer.addPass(passe)
  bloom = new UnrealBloomPass(new THREE.Vector2(256,256),.34,.42,.78)
  composer.addPass(bloom)
  // Décalage radial des canaux uniquement au passage entre deux scènes.
  prisme = new ShaderPass({
    uniforms:{ tDiffuse:{ value:null },force:{ value:0 } },
    vertexShader:`varying vec2 v;
      void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform sampler2D tDiffuse;
      uniform float force;
      varying vec2 v;
      void main(){
        vec2 r=v-.5, d=r*force*.009;
        vec3 c=vec3(texture2D(tDiffuse,v+d).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v-d).b);
        gl_FragColor=vec4(c+vec3(.68,.46,.32)*force*exp(-dot(r,r)*6.),1.);
      }`
  })
  composer.addPass(prisme)
  composer.addPass(new OutputPass())
  window.labo = { sim, etat, aller, get moteur() { return labo.moteur }, mettreEnSecurite: labo.mettreEnSecurite }
  aller('monde')
  if (!plan) return
  window.addEventListener('resize',taille)
  if (!reduit.matches) {
    introduction = ouverture(() => {
      introduction = null
      if (plan === cache.get('monde')) {
        mouvement = null
        placer(plan.depart)
        oscillation = 0
      }
    })
    if (introduction) {
      const { pos,cible } = plan.depart
      placer({ pos:pos.clone().sub(cible).setLength(plan.max).applyAxisAngle(axe,-.27).add(cible),cible })
      cadrer(plan.depart,1220,true)
      mouvement.debutMs += 720
    }
  }
  let precedent = performance.now(), t = 0, dernier = -Infinity
  let derniereErreur = ''
  rendu.setAnimationLoop(ms => {
    // Une erreur sur une image ne doit jamais arrêter les suivantes.
    try { image(ms) } catch (e) {
      if (String(e) !== derniereErreur) console.error(e)
      derniereErreur = String(e)
    }
  })
  function image(ms) {
    const dt = THREE.MathUtils.clamp((ms-precedent)/1000,0,.1)
    precedent = ms
    sim.avancer(dt)
    const pas = reduit.matches || sim.pause ? 0 : dt
    t += pas
    camera(dt,ms)
    if (introduction && (!mouvement || reduit.matches)) introduction()
    // L'entrée des meubles et les écrans de la salle ont leur propre horloge.
    plan.maj(etat.vue === 'salle' ? dt : pas,t,cam,canvas.height)
    composer.render(dt)
    if (capture) enregistrer()
    const actualiser = ms-dernier >= 200
    if (actualiser) {
      dernier = ms
      rafraichir()
    }
    projeter(actualiser)
  }
}
demarrer()
