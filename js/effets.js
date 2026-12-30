const $ = id => document.getElementById(id)
const reduit = matchMedia('(prefers-reduced-motion: reduce)')
const animations = new Set()
const souple = 'cubic-bezier(.18,.8,.24,1)'

export function animer(el, images, duration, delay = 0, easing = souple) {
  if (reduit.matches || !el?.animate) return
  try {
    const a = el.animate(images,{ duration, delay, easing, fill:'backwards' })
    animations.add(a)
    a.finished.then(() => animations.delete(a), () => animations.delete(a))
    return a
  } catch { /* L'état final est déjà dans le DOM. */ }
}
reduit.addEventListener('change',() => {
  if (reduit.matches) for (const a of animations) a.cancel()
})

function cascade(elements, delai = 0, x = 0) {
  for (const [i,el] of Array.from(elements).entries()) {
    animer(el,[{ opacity:0,transform:`translate(${x}px,12px)` },{ opacity:1,transform:'none' }],340,delai+i*38)
  }
}

const sorties = new WeakMap()
export function panneau(el, visible, changer = false, menu = false) {
  const sortie = sorties.get(el)
  // En mode compact la fermeture du menu est déjà lancée par fermerMenus.
  if (!menu && sortie?.menu) {
    sortie.masquer = !visible
    return
  }
  const ouvert = menu ? el.classList.contains('ouvert') : !el.hidden
  if (visible === (ouvert && !sortie) && !(visible && changer)) return
  sorties.delete(el)
  sortie?.animation.cancel()
  el.inert = false
  function afficher(oui) {
    if (menu) el.classList.toggle('ouvert',oui)
    else el.hidden = !oui
  }
  // Conserver le centrage des panneaux positionnés par translate.
  const base = el.matches('#monde,#classement') && !menu &&
    matchMedia('(min-width:901px) and (min-height:611px)').matches ? 'translateY(-50%)' :
    el.id === 'total' ? 'translateX(-50%)' : ''
  const dx = el.matches('#monde,#local') ? -26 : el.id === 'total' ? 0 : 32
  const repos = { opacity:1,transform:base || 'none' }
  const retrait = { opacity:0,transform:base + ` translate(${dx}px,8px) scale(.98)` }
  if (visible) {
    afficher(true)
    animer(el,[retrait,repos],310)
    cascade(el.querySelectorAll('.carte,#salles button,.soldes,.detail,section,.duo,#liste > :not([hidden]) > :nth-child(-n+7),#aide p'),45,dx/2)
  } else {
    const a = animer(el,[repos,retrait],165,0,'ease-in')
    if (!a) return afficher(false)
    for (const carte of el.querySelectorAll('.carte')) {
      animer(carte,[{ transform:'none' },{ transform:'translateX(-12px)' }],145)
    }
    el.inert = true
    const fermeture = { animation:a, menu, masquer:false }
    sorties.set(el,fermeture)
    const finir = () => {
      if (sorties.get(el) !== fermeture) return
      sorties.delete(el)
      afficher(false)
      if (fermeture.masquer) el.hidden = true
      el.inert = false
    }
    a.finished.then(finir,finir)
  }
}

const valeurs = new WeakMap()
export function compteur(el, valeur, libelle, cle = '') {
  const avant = valeurs.get(el)
  if (avant?.cle === cle && avant.libelle === libelle) return
  valeurs.set(el,{ valeur,libelle,cle })
  if (avant?.cle !== cle || reduit.matches) {
    el.textContent = libelle
    return
  }
  const monte = valeur > avant.valeur

  el.classList.toggle('hausse',monte)
  el.classList.toggle('baisse',!monte)
  const chiffre = document.createElement('span')
  chiffre.dataset.ancien = avant.libelle
  chiffre.textContent = libelle
  el.replaceChildren(chiffre)
}

// Le conteneur et son contenu se déplacent en sens opposés pour révéler le cours.
const graphe = $('graphique')
const cadre = document.createElement('div')
cadre.className = 'cadre-graphe'
const fenetre = document.createElement('div')
const trace = document.createElement('div')
const spot = document.createElement('span')
fenetre.className = 'fenetre'
trace.className = 'trace'
spot.className = 'spot'
graphe.before(cadre)
cadre.append(fenetre)
fenetre.append(trace)
trace.append(graphe,spot)
export function tracer() {
  for (const [el,x] of [[fenetre,-100],[trace,100]]) {
    animer(el,[{ transform:`translateX(${x}%)` },{ transform:'none' }],540,90,'ease-in-out')
  }
}
export function dernierCours(hist,h) {
  const serie = hist.slice(-120)
  const bas = Math.min(...serie.map(b => b.l)), haut = Math.max(...serie.map(b => b.h))
  if (serie.length) spot.style.transform = `translateY(${h-3-(serie.at(-1).c-bas)/(haut-bas || 1)*(h-6)}px)`
}

export function notifications(sim,selection) {
  const pile = document.createElement('div')
  pile.id = 'clotures'
  document.body.append(pile)
  let prochaine = 0
  sim.on('decision',(a,d) => {
    if (d.action !== 'Clôturer' || d.gain == null || document.hidden) return
    const t = performance.now()
    if (t < prochaine) return
    prochaine = t + (sim.vitesse >= 300 ? 1600 : sim.vitesse > 1 ? 850 : 0)
    const b = document.createElement('button')
    b.className = 'verre'
    const gain = document.createElement('b')
    gain.className = d.gain >= 0 ? 'gain' : 'perte'
    gain.textContent = d.gain.toLocaleString('fr-FR',{ signDisplay:'always',minimumFractionDigits:2,maximumFractionDigits:2 }) + ' €'
    b.append(a.nom + ' · ' + sim.actif(a.actif).symbole,gain)
    b.onclick = () => { b.remove(); selection(a.id) }
    if (pile.childElementCount >= 3) pile.firstChild.remove()
    pile.append(b)
    cascade([b])
    setTimeout(() => {
      const fin = animer(b,[{ opacity:1 },{ opacity:0,transform:'translateX(-15px)' }],220)
      const enlever = () => b.remove()
      if (fin) fin.finished.then(enlever,enlever)
      else enlever()
    },4200)
  })
}

const lapin = $('lapin')
const contour = lapin.firstElementChild.cloneNode()
function oreilles() {
  const tete = lapin.firstElementChild
  tete.setAttribute('d','M10 21Q20 15 30 21c6 4 9 12 5 19-5 9-25 9-30 0-4-7-1-15 5-19Z')
  lapin.children[1].remove()
  for (const droite of [false,true]) {
    const g = document.createElementNS(lapin.namespaceURI,'g')
    if (droite) g.setAttribute('transform','translate(40 0) scale(-1 1)')
    g.innerHTML = '<g class="oreille"><path fill="currentColor" d="M10 21C6 13 5 1 10 1c5 0 8 11 9 17v4Z"/><path d="M14 18 10 6" stroke="#fd9879" stroke-width="3" stroke-linecap="round"/></g>'
    lapin.prepend(g)
  }
}
oreilles()

export function ouverture(terminer) {
  if (reduit.matches || !lapin.animate) return
  const fond = document.createElement('div')
  fond.id = 'ouverture'
  fond.setAttribute('aria-hidden','true')
  const logo = lapin.cloneNode(true)
  logo.removeAttribute('id')
  fond.append(logo)
  document.body.append(fond)
  const ecoute = new AbortController()
  const groupe = []
  function passer(e) {
    if (e?.type === 'keydown') e.preventDefault()
    ecoute.abort()
    fond.remove()
    for (const a of groupe) a.cancel()
    terminer()
  }
  for (const type of ['pointerdown','keydown','wheel']) {
    window.addEventListener(type,passer,{ capture:true,signal:ecoute.signal })
  }
  const fin = animer(fond,[{ opacity:1 },{ opacity:0 }],440,760)
  if (!fin) return passer()
  fin.finished.then(() => fond.remove(),() => fond.remove())
  const existantes = new Set(animations)
  for (const el of [...logo.children]) animer(el,[{ opacity:0 },{ opacity:1 }],190,395)
  for (const oeil of logo.querySelectorAll('ellipse')) {
    animer(oeil,[{ transform:'none' },{ transform:'scaleY(.08)' },{ transform:'none' }],165,610)
  }
  // Segments fixes du contour, révélés successivement sans animer le tireté.
  for (let i=0;i<48;i++) {
    const segment = contour.cloneNode()
    segment.setAttribute('pathLength',48)
    segment.setAttribute('stroke-dasharray','1.1 48')
    segment.setAttribute('stroke-dashoffset',-i)
    logo.append(segment)
    animer(segment,[{ opacity:0 },{ opacity:1 }],65,i*9)
  }
  animer(logo,[{ transform:'scale(.82)' },{ transform:'scale(1)' },{ transform:'scale(1.13)' }],1150)
  cascade(document.querySelectorAll('header,#monde > :not(#villes),.carte,#classement > *,#temps > *,#acces,#outils,#menu,#palmares'),870)
  for (const id of ['total','etiquettes']) animer($(id),[{ opacity:0 },{ opacity:1 }],360,1020)
  for (const a of animations) if (!existantes.has(a) || a === fin) groupe.push(a)
  setTimeout(() => { ecoute.abort(); fond.remove() },2000)
  return passer
}
