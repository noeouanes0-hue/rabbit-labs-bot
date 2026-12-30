import * as T from 'three'
import { boite, ecrit, hasard, lueur, matImmeuble, pose, toile } from './commun.js'

const V = T.Vector3, pi = Math.PI
const boule = new T.SphereGeometry(1, 12, 9)

const mouvementReduit = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
const progression = x => Math.max(0, Math.min(1, x))
const lisse = x => x * x * (3 - 2 * x)
const additif = { transparent: true, depthWrite: false, blending: T.AdditiveBlending }

// Les accessoires d'un même immeuble utilisent exactement la même transformation verticale.
function lot(scene, geo, mat) {
  const objets = [], o = new T.Object3D(), couleur = new T.Color()
  const lot = {
    groupe: null,
    ajouter(x, y, z, w, h, d, teinte, angle = 0) {
      o.position.set(x, y, z)
      o.scale.set(w, h, d)
      o.rotation.z = angle
      o.updateMatrix()
      objets.push({ m: o.matrix.clone(), groupe: lot.groupe, teinte: teinte === undefined ? null : new T.Color(teinte) })
    },
    finir() {
      const mesh = new T.InstancedMesh(geo, mat, objets.length)
      objets.forEach(({ m, teinte }, i) => {
        mesh.setMatrixAt(i, m)
        if (teinte) mesh.setColorAt(i, teinte)
      })
      mesh.computeBoundingSphere()
      scene.add(mesh)
      return () => {
        for (let i = 0; i < objets.length; i++) {
          const { m, groupe, teinte } = objets[i]
          if (!groupe) continue
          const a = o.matrix.copy(m).elements
          if (groupe.tour) {
            // Couper les deux volumes à la hauteur du dernier étage construit.
            const h = Math.abs(a[5]), bas = a[13] - h / 2
            const k = progression((groupe.haut - bas) / h)
            a[1] *= k
            a[5] *= k
            a[13] = k ? bas + h * k / 2 : -2
            if (teinte) mesh.setColorAt(i, couleur.copy(teinte).multiplyScalar(groupe.eclat))
          } else {
            a[1] *= groupe.k
            a[5] *= groupe.k
            a[13] *= groupe.k
          }
          mesh.setMatrixAt(i, o.matrix)
        }
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    }
  }
  return lot
}

function fondDeCiel(scene) {
  // Triangle de fond en coordonnées écran, indépendant du plan lointain.
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0], 3))
  const fond = new T.Mesh(geo, new T.ShaderMaterial({
    depthWrite: false,
    vertexShader: `varying vec2 p;
      void main(){p=position.xy;gl_Position=vec4(p,.99999,1.);}`,
    fragmentShader: `varying vec2 p;
      void main(){
        vec3 c=mix(vec3(.24,.13,.36),vec3(.036,.039,.155),smoothstep(.38,1.08,p.y));
        c+=vec3(.125,.043,.08)*exp(-4.*length(p-vec2(.55,.66)));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
  fond.frustumCulled = false
  fond.renderOrder = -10
  scene.add(fond)
}

function circulation(scene, alea, routes) {
  const voitures = []
  for (const [vertical, axe, debut, fin] of routes) {
    for (const sens of [-1, 1]) {
      const n = Math.floor((fin - debut) / 6)
      const vitesse = 1.7 + alea() * 1.5
      for (let i = 0; i < n; i++) voitures.push({
        vertical, axe: axe + sens * (vertical ? -.43 : .43), debut, longueur: fin - debut,
        phase: (i + alea() * .7) / n, vitesse: vitesse * sens, sens
      })
    }
  }
  const m = new T.InstancedMesh(boite, lueur(0xffffff), voitures.length * 5)
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.frustumCulled = false
  scene.add(m)
  const o = new T.Object3D()
  voitures.forEach((v, i) => {
    m.setColorAt(i * 5, new T.Color(alea() < .5 ? '#9197d5' : '#383770'))
    for (let j = 1; j <= 4; j++) m.setColorAt(i * 5 + j, new T.Color(j <= 2 ? '#fff7df' : '#ff3027').multiplyScalar(2))
  })
  return t => {
    for (let i = 0; i < voitures.length; i++) {
      const v = voitures[i], u = v.phase + t * v.vitesse / v.longueur
      const p = v.debut + (u - Math.floor(u)) * v.longueur
      for (let j = 0; j < 5; j++) {
        const a = p + (j ? (j <= 2 ? .29 : -.29) * v.sens : 0)
        const b = v.axe + (j ? (j % 2 ? .107 : -.107) : 0)
        o.position.set(v.vertical ? b : a, .135, v.vertical ? a : b)
        o.scale.set(j ? .083 : v.vertical ? .31 : .56, j ? .069 : .155, j ? .083 : v.vertical ? .56 : .31)
        o.updateMatrix()
        m.setMatrixAt(i * 5 + j, o.matrix)
      }
    }
    m.instanceMatrix.needsUpdate = true
  }
}

// Un appel de dessin par famille, même quand les trois salles passent des ordres ensemble.
function effets(scene, antennes) {
  const o = new T.Object3D(), teinte = new T.Color()
  const or = new T.Color('#ffcb58'), rouge = new T.Color('#ff172d'), menthe = new T.Color('#69ffce')
  const coque = new T.Color('#b6c4ee'), pale = new T.Color('#a5dbff')
  function instances(geo, n, mat = new T.MeshBasicMaterial(additif)) {
    const m = new T.InstancedMesh(geo, mat, n)
    m.frustumCulled = false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.setColorAt(0, teinte)
    m.instanceColor.setUsage(T.DynamicDrawUsage)
    scene.add(m)
    return m
  }
  function poser(m, x, y, z, w, h, d, c, force, rz = 0, rx = 0) {
    o.position.set(x, y, z)
    o.rotation.set(rx, 0, rz)
    o.scale.set(w, h, d)
    o.updateMatrix()
    m.setMatrixAt(m.count, o.matrix)
    m.setColorAt(m.count++, teinte.copy(c).multiplyScalar(force))
  }
  const ordres = Array.from({ length: 192 }, () => ({ age: 1 }))
  const cercles = instances(new T.RingGeometry(.978, 1, 64).rotateX(-pi / 2), ordres.length + 3,
    new T.MeshBasicMaterial({ ...additif, side: T.DoubleSide }))
  const drones = instances(boite, 24, lueur(0xffffff))
  const etincelles = instances(new T.OctahedronGeometry(1), ordres.length * 22)
  const faisceaux = instances(new T.CylinderGeometry(1.65, .075, 12, 16, 1, true).translate(0, 6, 0), 6,
    new T.ShaderMaterial({
      ...additif, side: T.BackSide,
      vertexShader: `varying vec3 c; varying float hauteur;
        void main(){
          hauteur=uv.y; c=instanceColor;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader: `varying float hauteur; varying vec3 c;
        void main(){gl_FragColor=vec4(c,.24*pow(max(0.,1.-hauteur),1.6));}`
    }))
  const lots = [cercles, drones, etincelles, faisceaux]
  let prochain = 0
  return {
    ordre(tour, d) {
      const f = ordres[prochain]
      prochain = (prochain + 1) % ordres.length
      f.tour = tour
      f.age = 0
      f.image = globalThis.document?.timeline?.currentTime
      f.gain = d.gain
      f.couleur = d.gain < 0 || d.action === 'Vendre' ? rouge : menthe
      f.angle = prochain * 2.4
    },
    vider() {
      for (let i = 0; i < ordres.length; i++) ordres[i].age = 1
    },
    maj(t, dt, entree, rapide, calme) {
      for (let i = 0; i < lots.length; i++) lots[i].count = 0
      for (let i = 0; i < antennes.length; i++) {
        const a = antennes[i], phase = (t * .38 + i * .33) % 1, r = 2.7 + phase * 2.6
        poser(cercles, a.x, .48, a.z, r, 1, r, a.couleur, 1.4 * (1 - phase))
        for (let s = -1; s <= 1; s += 2) {
          const phi = .63 * t + i * 2 + s
          poser(faisceaux, a.x + s * 1.62, a.h + .18, a.z, 1, 1, 1, a.couleur,
            progression((entree - 1.43) * 2), -s * (.52 + .4 * Math.sin(phi)), .47 * Math.cos(phi))
        }
      }
      for (let i = 0; i < 6; i++) {
        const u = t * (.14 + i * .013) + i * 2.4
        const x = 16 * Math.cos(u), z = 7 * Math.sin(u), y = 12.7 + i * .56 + .48 * Math.sin(u * 3)
        poser(drones, x, y, z, .6, .11, .23, coque, .62)
        poser(drones, x, y, z, .23, .19, .37, pale, 1.25)
        const feu = calme ? 1 : .35 + 4 * Math.max(0, Math.sin(t * 5 + i)) ** 6
        poser(drones, x - .31, y, z, .1, .1, .13, rouge, feu)
        poser(drones, x + .31, y, z, .1, .1, .13, menthe, feu)
      }
      // sim.avancer puis maj s'exécutent dans la même image. Ne pas rejouer
      // un ordre reçu juste après avoir quitté la vue, même en cas de retour rapide.
      const image = globalThis.document?.timeline?.currentTime
      for (let i = 0; i < ordres.length; i++) {
        const f = ordres[i]
        if (f.age >= 1) continue
        if (f.age === 0 && f.image !== image) {
          f.age = 1
          continue
        }
        const a = f.tour, u = f.age, r = 3.42 - .54 * u
        const force = rapide ? .37 : 1.9
        const toit = Math.max(.52, a.haut - 1.44)
        poser(cercles, a.x, .52 + u * toit, a.z, r, 1, r, f.couleur, force * (1 - u ** 4))
        if (f.gain > 0) {
          const rayon = 1.92 * (1 - (1 - u) ** 3)
          for (let k = 0; k < 22; k++) {
            const phi = k * 2.4 + f.angle, v = (k - 10.5) / 11
            const d = rayon * Math.sqrt(1 - v * v)
            poser(etincelles, a.x + d * Math.cos(phi), toit + 1.6 + rayon * v + u * (1.9 - 2.6 * u),
              a.z + d * Math.sin(phi), .058, .125, .058, k % 3 ? or : menthe, force * 3 * (1 - u), phi)
          }
        } else if (f.gain < 0 && u < .24) {
          const y = toit + 1.44, e = force * 4 * (1 - u / .24)
          poser(etincelles, a.x, y + .69, a.z, .16, .97, .15, rouge, e, -.58)
          poser(etincelles, a.x + .14, y + 1.42, a.z, .15, .55, .15, rouge, e, 1.52)
          poser(etincelles, a.x + .2, y + 2.13, a.z, .16, 1.08, .15, rouge, e, -.67)
        }
        f.age += dt / (rapide ? .53 : .92)
      }
      for (let i = 0; i < lots.length; i++) {
        const m = lots[i]
        if (m.count) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true
      }
    }
  }
}

export function creerVille(sim, villeId) {
  const scene = new T.Scene(), alea = hasard({ PAR: 12, NYC: 47, HKG: 98 }[villeId])
  fondDeCiel(scene)
  scene.fog = new T.Fog('#534b91', 43, 95)
  const cibles = [], labels = [], balises = [], trajets = []
  const fond = matImmeuble({ bas: '#1e2050', haut: '#635d99', fog: '#49417c', f0: 34, f1: 89,
    pas: [.32, .39], dens: .33, fen: '#ffdcad', fen2: '#aad2ff' })
  const verre = matImmeuble({ bas: '#182454', haut: '#384586', pas: [.252, .264], dens: .46,
    fen: '#a4ceff', fen2: '#fff3ba', f0: 55, f1: 100 })
  const groupes = [], antennes = [], parSalle = new Map()
  const blocs = lot(scene, boite, lueur(0xffffff)), b = blocs.ajouter
  const immeubles = lot(scene, boite, fond), tours = lot(scene, boite, verre)
  const arbres = lot(scene, boule, new T.MeshLambertMaterial())
  scene.add(new T.HemisphereLight('#e4faff', '#44317c', 1.85))
  const lune = new T.DirectionalLight('#f0eaff', 2)
  lune.position.set(-5, 6, 3)
  scene.add(lune)
  function arbre(x, y, z) {
    const h = .46 + .25 * alea()
    b(x, y + .25, z, .1, .5, .1, '#282655')
    const r = .22 + h * .21
    arbres.ajouter(x, y + h, z, r, r, r, alea() < .5 ? '#42b8b2' : '#32869f')
  }

  b(0, -.26, 0, 170, .5, 160, '#454473')
  // Quais, reflets discontinus et deux ponts.
  b(-37, .001, 14, 82, .016, 5, '#183e99')
  for (const z of [11.5, 16.5]) {
    b(-37, .06, z, 82, .12, .17, '#8585c5')
    for (let x = -31; x < 4; x += 1.26) if (Math.abs(x + 25) > 1.2 && Math.abs(x + 15) > 1.2 && Math.abs(x + 5) > 1.2) arbre(x, 0, z)
  }
  const reflets = { value: 0 }
  const eau = lot(scene, boite, new T.ShaderMaterial({
    uniforms: { temps: reflets },
    vertexShader: `uniform float temps; varying vec3 c;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        float phase=temps*1.6+instanceMatrix[3].x*1.7+p.z*7.;
        p.x+=.22*sin(phase);
        c=instanceColor*(1.+.8*cos(phase*1.7));
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader: `varying vec3 c;
      void main(){
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
  for (let i = 0; i < 390; i++) {
    const z = 11.6 + alea() * 4.8
    eau.ajouter(4 - alea() * 40, .018, z, .12 + alea() * .57, .01, .043,
      Math.abs(z - 14) > 2 ? '#679dda' : '#2857b5')
  }
  eau.finir()
  const routes = []
  function rue(vertical, axe, debut, fin) {
    routes.push([vertical, axe, debut, fin])
    const trait = (a, p, l, w, y, c) => vertical ? b(a, y, p, w, .012, l, c) : b(p, y, a, l, .012, w, c)
    const milieu = (debut + fin) / 2
    trait(axe, milieu, fin - debut, 2.08, vertical ? .026 : .02, '#262646')
    for (const s of [-1, 1]) trait(axe + s * .94, milieu, fin - debut, .043, .036, '#9493bb')
    for (let p = debut; p < fin; p += 1.25) trait(axe, p, .58, .048, .043, '#bbb6c7')
  }
  for (const z of [-17, -5, 5, 10.4]) rue(false, z, -45, 45)
  for (const x of [-25, -15, -5, 5, 15, 25]) {
    rue(true, x, -42, 30)
    if (x < 0) for (const s of [-1, 1]) b(x + s, .135, 14, .09, .2, 5.2, '#c5b7df')
  }
  const trafic = circulation(scene, alea, routes)

  function groupe(x, z) {
    const g = { retard: Math.hypot(x, z) * .014, k: 0 }
    groupes.push(g)
    blocs.groupe = immeubles.groupe = g
  }
  function immeuble(x, z, w, h, d) {
    groupe(x, z)
    immeubles.ajouter(x, h / 2, z, w, h, d)
    b(x - w * .1, h + .14, z, w * .37, .28, d * .4, '#474678')
    if (h > 8 && alea() < .42) {
      b(x, h + .72, z, .05, 1.1, .05, '#9897bb')
      b(x, h + 1.3, z, .1, .12, .1, '#ff546b')
    }
  }
  for (let i = -10; i <= 10; i++) {
    const x = Math.floor(i / 2) * 10 + (i % 2 ? 2 : -2)
    for (let j = 0; j < 13; j++) {
      const z = j < 2 ? -8.5 - j * 4 : -20 - (j - 2) * 4.6
      if (j < 2 && x > -14 && x < 0) continue
      const h = j < 2 ? 1 + alea() * 4 : 3 + alea() ** 1.7 * (villeId === 'NYC' ? 23 : 17)
      immeuble(x, z, 2 + alea() * 1.6, h, 2 + alea() * 1.6)
    }
    if (Math.abs(x) > 16) for (const z of [-2, 2]) immeuble(x, z, 3, 1 + alea() * 6, 3)
    for (let k = 0; k < 2; k++) immeuble(x + k * 1.85 - .92, 7.7, 1.38 + alea() * .34, .6 + alea() * 1.3, 2.46)
    if (x > 5) immeuble(x, 14, 3.3, 1 + alea() * 2, 3.9)
  }

  const mx = -7.5, mz = -11.1
  groupe(mx, mz)
  if (villeId === 'PAR') {
    for (const s of [-1, 1]) {
      b(mx + s * 3.42, 4.25, mz, 1.3, 8.5, 3.8, '#918abc')
      b(mx + s * 3.42, 4.25, mz + 1.91, 1.31, 8.5, .05, '#c6c5e1')
    }
    for (const y of [.68, 7.82]) b(mx, y, mz, 8.16, 1.37, 3.86, '#b7b6d6')
    for (let i = 0; i < 6; i++) b(mx, .1 + i * .2, mz + 3.3 - i * .24, 8.2, .2, .26, '#989ac0')
  } else if (villeId === 'NYC') {
    // Couronne en gradins et flèche de l'Empire State Building.
    for (const [y, h, w] of [[0, 6, 5], [6, 5, 3.6], [11, 1.3, 2.7], [12.3, 1, 1.7]]) {
      immeubles.ajouter(mx, y + h / 2, mz, w, h, w)
      b(mx, y + h, mz, w + .1, .16, w + .1, '#ffbe82')
      for (let k = -2; k <= 2; k++) b(mx + k * w / 5, y + h / 2, mz + w / 2, .085, h, .1, '#eed8be')
    }
    b(mx, 14.5, mz, .19, 2.5, .19, '#fff3da')
    b(mx, 15.8, mz, .18, .18, .18, '#ff594f')
  } else {
    // Volumes décalés et treillis de la Bank of China Tower.
    for (let i = 0; i < 2; i++) {
      const x = mx + i * 2.65
      immeubles.ajouter(x, 7 - i * 2, mz, 2.65, 14 - i * 4, 3)
      for (let j = 0; j < 7 - i * 2; j++) b(x, j * 2 + 1, mz + 1.52, .095, 3.32, .095, '#bbfaff', (j % 2 ? 1 : -1) * .924)
      b(x - 1.32, 7.8, mz + 1.52, .09, 15.6, .09, '#dbebff')
    }
  }

  const sommets = []
  for (const [i, salle] of sim.salles.entries()) {
    const x = (i - 1) * 10, h = [10, 12.1, 10.25][i]
    const z = villeId === 'PAR' ? 0 : (alea() - .5) * 1.35
    const code = salle.id, c = salle.couleur
    const id = 'salle:' + villeId + '-' + code
    blocs.groupe = null
    const neon = new T.Color(c).multiplyScalar(1.48)
    b(x, .12, z, 6.65, .24, 6.65, neon)
    b(x, .34, z, 6.48, .23, 6.48, '#626598')
    b(x, .26, z + 3.34, 3.45, .26, .08, '#fff3db')
    for (const s of [-1, 1]) for (const k of [-1, 1]) arbre(x + s * 2.84, .45, z + k * 2.57)
    const tour = { tour: true, x, h, z, couleur: new T.Color(c), haut: 0, eclat: 0 }
    blocs.groupe = tours.groupe = tour
    parSalle.set(code, tour)
    const milieu = h * .53
    for (const [bas, haut, w] of [[.45, milieu, 4.55], [milieu, h, 3.89]]) {
      const y = (haut + bas) / 2, dy = haut - bas
      tours.ajouter(x, y, z, w, dy, w)
      const cible = pose(scene, boite, new T.MeshBasicMaterial({ visible: false }), [x, y, z], [w, dy, w])
      cible.userData.clic = id
      cibles.push(cible)
      b(x, haut, z, w + .36, .19, w + .36, neon)
      b(x, haut + .11, z, w + .13, .055, w + .13, '#34305e')
      for (const s of [-1, 1]) {
        for (const k of [-1, 1]) b(x + s * w / 2, y, z + k * w / 2, .105, dy, .105, neon)
        if (i === 2) {
          const hauteur = dy - (bas === .45 ? 1 : .22)
          b(x, bas + hauteur / 2 + .08, z + w / 2 + .04, .125, Math.hypot(w, hauteur), .09, neon, s * Math.atan2(w, hauteur))
        }
      }
      for (let j = 1; j < 4; j++) b(x, bas + dy * j / 4, z, w + .04, .074, w + .04, '#47457d')
    }
    const panneau = toile(512, 96)
    panneau.x.fillStyle = '#171a42'
    panneau.x.fillRect(0, 0, 512, 96)
    ecrit(panneau.x, 'RL   /   ' + code, 256, 52, 70, c, 'center', 900)
    tour.panneau = pose(scene, new T.PlaneGeometry(4.44, .84), new T.MeshBasicMaterial({ map: panneau.t }), [x, milieu - .54, z + 2.32])
    b(x, h + .23, z, 2.05, .2, 2.05, c)
    b(x, h + .85, z, .068, 1.12, .068, neon)
    const p = new V(x, h + 1.44, z)
    sommets.push(p)
    tour.feu = pose(scene, boule, lueur(c, 3), p.toArray(), .115)
    const halo = new T.Sprite(new T.SpriteMaterial({ map: textureHalo(), color: c, blending: T.AdditiveBlending, depthWrite: false }))
    halo.position.copy(p)
    scene.add(halo)
    balises.push(halo)
    antennes.push(tour)
    labels.push({ id, p: new V(x, h + 2.04, z), ok: true, titre: salle.nom,
      sous: code + ' / ' + String(sim.agentsDe(villeId, code).length).padStart(2, '0') + ' TRADERS ›', couleur: c })
  }
  for (const [i, j, c] of [[0, 1, '#7ceaff'], [1, 2, '#ffbc77'], [2, 0, '#ac99ff']]) {
    const a = sommets[i].clone(), fin = sommets[j].clone()
    a.y = fin.y = i === 2 ? 2 : 4
    const centre = a.clone().lerp(fin, .5)
    centre.y += 3
    centre.z -= i === 2 ? 11 : 1
    const courbe = new T.QuadraticBezierCurve3(a, centre, fin)
    const tube = pose(scene, new T.TubeGeometry(courbe, 48, .024, 5), lueur(c), [0, 0, 0])
    trajets.push({ courbe, tube, point: pose(scene, boule, lueur(c, 3), [0, 0, 0], .092) })
  }
  const accessoires = blocs.finir(), facades = tours.finir(), quartier = immeubles.finir()
  arbres.finir()
  // Brume rose latérale, indépendante de l'exposition du moteur.
  const voile = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v; void main(){
      vec2 d=(v-vec2(1.,.32))*vec2(2.9,1.8);
      gl_FragColor=vec4(1.,.36,.27,.31*exp(-dot(d,d)));
    }`
  }))
  voile.frustumCulled = false
  voile.renderOrder = 20
  scene.add(voile)
  const animation = effets(scene, antennes)
  let vuLe = -Infinity, debut = 0, etaitCalme = false
  const detacher = sim.on('mouvement', (a, d) => {
    if (a.ville !== villeId || globalThis.document?.hidden || mouvementReduit?.matches || performance.now() - vuLe > 400 ||
        d.action === 'Conserver' || d.action === 'Attendre') return
    animation.ordre(parSalle.get(a.salle), d)
  })
  function construire() {
    for (let i = 0; i < groupes.length; i++) {
      const g = groupes[i]
      g.k = lisse(progression((debut - g.retard) / .77))
    }
    for (let i = 0; i < antennes.length; i++) {
      const a = antennes[i], temps = debut - (i === 1 ? 0 : i === 0 ? .13 : .21)
      const etage = progression((temps - .08) / 1.22) * 14
      const entier = Math.floor(etage), reste = etage - entier
      a.haut = .45 + (a.h + .99) * (entier + .55 * reste + .45 * lisse(reste)) / 14
      a.eclat = .2 + .8 * lisse(progression((temps - .85) * 2))
      const q = progression((temps - 1.36) / .43)
      a.panneau.visible = q > 0
      a.panneau.material.color.setScalar(q < .09 || q > .2 && q < .32 || q > .44 && q < .51 ? .08 : 1.26)
      a.feu.visible = balises[i].visible = temps > 1.29
      labels[i].p.y = a.haut + .6
      labels[i].ok = temps > .62
      for (let j = 0; j < 2; j++) {
        const cible = cibles[i * 2 + j], bas = j ? a.h * .53 : .45
        cible.scale.y = Math.max(.001, Math.min(a.haut, j ? a.h : a.h * .53) - bas)
        cible.position.y = bas + cible.scale.y / 2
      }
      const trajet = trajets[i], trace = progression((debut - .76 - .1 * i) / .72)
      trajet.tube.geometry.setDrawRange(0, Math.floor(trace * 48) * 30)
      trajet.point.visible = trace === 1
    }
    accessoires()
    facades()
    quartier()
  }
  return {
    scene, cibles, depart: { pos: new V(11, 24, 36), cible: new V(0, 5, 0) },
    min: 10, max: 64, panoramique: true, rotation: 0, champ: 36,
    dispose: detacher,
    maj(dt, t, cam, hauteurPx) {
      const maintenant = performance.now(), calme = mouvementReduit?.matches
      if (maintenant - vuLe > 700 || (calme && !etaitCalme)) {
        debut = 0
        animation.vider()
      }
      etaitCalme = calme
      vuLe = maintenant
      if (calme) t = 0
      if (debut < 2.1) {
        debut = calme || sim.pause ? 2.1 : debut + dt
        construire()
      }
      reflets.value = t
      animation.maj(t, dt, debut, sim.vitesse >= 300, calme)
      trafic(t)
      fond.uniforms.uT.value = verre.uniforms.uT.value = t * 3.4
      for (let i = 0; i < balises.length; i++) {
        balises[i].scale.setScalar(2.2 + .42 * Math.sin(t * 3 + i))
        const trajet = trajets[i]
        trajet.courbe.getPoint((t * .28 + i * .31) % 1, trajet.point.position)
      }
    },
    etiquettes() { return labels }
  }
}

let halo
function textureHalo() {
  if (halo) return halo
  const { x, t } = toile(128, 128)
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#fff')
  g.addColorStop(.24, '#ffffff70')
  g.addColorStop(1, '#ffffff00')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  return halo = t
}
