import * as T from 'three'
import { ciel, hasard, euros, ton, VERT, ROUGE, lueur, pose } from './commun.js'

const V = T.Vector3, tau = Math.PI * 2
const mouvementReduit = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
const progression = x => Math.max(0, Math.min(1, x))
const additif = { transparent: true, depthWrite: false, blending: T.AdditiveBlending }

// Un seul dessin pour les halos ou pour les impulsions, quelle que soit la vitesse.
function particules(scene, n) {
  const geo = new T.BufferGeometry()
  function attribut(nom, dim) {
    const a = new T.BufferAttribute(new Float32Array(n * dim), dim).setUsage(T.DynamicDrawUsage)
    geo.setAttribute(nom, a)
    return a
  }
  const pos = attribut('position', 3), col = attribut('teinte', 3), taille = attribut('diametre', 1)
  const mat = new T.ShaderMaterial({
    ...additif, uniforms: { hauteur: { value: 1 } },
    vertexShader: `attribute vec3 teinte; attribute float diametre;
      uniform float hauteur; varying vec3 c;
      void main(){
        c=teinte;
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(diametre*hauteur*.5*projectionMatrix[1][1]/max(.1,-p.z),1.,256.);
      }`,
    fragmentShader: `varying vec3 c;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float r=dot(d,d);
        gl_FragColor=vec4(c,exp(-5.*r)*(1.-smoothstep(.65,1.,r)));
        #include <colorspace_fragment>
      }`
  })
  const points = new T.Points(geo, mat)
  points.frustumCulled = false
  scene.add(points)
  return {
    placer(i, p, c, d) {
      pos.setXYZ(i, p.x, p.y, p.z)
      col.setXYZ(i, c.r, c.g, c.b)
      taille.setX(i, d)
    },
    afficher(nombre, h) {
      geo.setDrawRange(0, nombre)
      mat.uniforms.hauteur.value = h
      pos.needsUpdate = col.needsUpdate = taille.needsUpdate = true
    }
  }
}

export function creerReseau(sim) {
  const scene = new T.Scene(), alea = hasard(72)
  ciel(scene, '#080922', '#272659')
  const cielProfond = new T.BufferGeometry(), poussiere = new Float32Array(5400)
  for (let i = 0; i < poussiere.length; i++) poussiere[i] = (alea() - .5) * 100
  cielProfond.setAttribute('position', new T.BufferAttribute(poussiere, 3))
  const etoiles = new T.Points(cielProfond, new T.ShaderMaterial({
    ...additif, uniforms: { temps: { value: 0 } },
    vertexShader: `uniform float temps; varying float e;
      void main(){
        e=.55+.35*sin(position.x*73.+temps*(1.+fract(position.y)));
        gl_PointSize=1.+1.6*e;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying float e;
      void main(){gl_FragColor=vec4(.54,.65,1.,e*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));}`
  }))
  scene.add(etoiles)
  const orbites = []

  const cibles = [], poles = [], noeuds = [], index = new Map()
  const sphere = new T.SphereGeometry(1, 18, 12), invisible = new T.MeshBasicMaterial({ visible: false })
  const halos = particules(scene, sim.agents.length + sim.villes.length)
  const positions = [new V(0, 3.65, -2), new V(-6, -2.35, 1.4), new V(6, -2.35, 1.4)]
  function anneau(p, rayon, couleur, opacity) {
    return pose(scene, new T.RingGeometry(rayon - .018, rayon + .018, 80),
      new T.MeshBasicMaterial({ ...additif, color: couleur, opacity, side: T.DoubleSide }), p.toArray())
  }
  for (const [i, ville] of sim.villes.entries()) {
    const p = positions[i], id = 'ville:' + ville.id
    const centre = pose(scene, sphere, lueur(ville.couleur, 2), p.toArray(), .26)
    centre.userData.clic = id
    cibles.push(centre)
    const bord = anneau(p, .42, ville.couleur, .85)
    const onde = anneau(p, .6, ville.couleur, .5)
    poles.push({ p, centre, bord, onde, couleur: new T.Color(ville.couleur),
      label: { id, p: p.clone().add(new V(0, .45, 0)), ok: true, titre: ville.nom, couleur: ville.couleur, sous: '24 TRADERS' } })
    for (const [j, salle] of sim.salles.entries()) {
      const angle = tau * (j / 3 + .25) + (i - 1) * .19
      const centreSalle = p.clone().add(new V(2.23 * Math.cos(angle), 2.12 * Math.sin(angle), (j - 1) * .73))
      const orbite = anneau(centreSalle, 1.17, salle.couleur, .58)
      orbite.rotation.set(.45 * Math.cos(angle), .54 * Math.sin(angle), 0)
      orbites.push({ orbite, angle, z: centreSalle.z, sens: j === 1 ? -1 : 1 })
      for (const a of sim.agentsDe(ville.id, salle.id)) {
        const theta = tau * a.num / 8 + angle
        const point = new V(1.17 * Math.cos(theta), 1.17 * Math.sin(theta), 0).applyQuaternion(orbite.quaternion).add(centreSalle)
        const cible = pose(scene, sphere, invisible, point.toArray(), .32)
        cible.userData.clic = 'agent:' + a.id
        cibles.push(cible)
        const n = { a, p: point, cible, orbite, origine: p, theta, choc: 1,
          retard: .12 + i * .12 + j * .075 + a.num * .026, liens: [], couleur: new T.Color(salle.couleur),
          focus: { pos: point.clone().add(new V(0, 1.3, 8)), cible: point.clone() },
          label: { id: cible.userData.clic, titre: a.nom, ok: true, petit: true,
            p: point.clone().add(new V(0, .32, 0)), couleur: salle.couleur } }
        noeuds.push(n)
        index.set(a.id, n)
      }
    }
  }

  // Une courbe par paire, parcourue dans les deux sens selon l'émetteur.
  const liens = [], indices = [], abscisses = [], pas = 20, v = new V()
  for (const a of noeuds) for (const b of noeuds) {
    if (a.a.id >= b.a.id || a.a.actif !== b.a.actif) continue
    const local = a.a.ville === b.a.ville
    const courbe = new T.QuadraticBezierCurve3(a.p, new V(), b.p)
    const lien = { a, b, courbe, local, debut: abscisses.length,
      dz: local ? .48 : (a.a.num - 4.5) * .73, dy: local ? .16 : (b.a.num - 4.5) * .45 }
    liens.push(lien)
    a.liens.push(lien)
    b.liens.push(lien)
    for (let k = 0; k <= pas; k++) {
      if (k) indices.push(lien.debut + k - 1, lien.debut + k)
      abscisses.push(k / pas)
    }
  }
  const geo = new T.BufferGeometry()
  const couleurs = new T.BufferAttribute(new Float32Array(abscisses.length * 4), 4)
  const sommets = new T.Float32BufferAttribute(abscisses.length * 3, 3).setUsage(T.DynamicDrawUsage)
  geo.setIndex(indices)
  geo.setAttribute('position', sommets)
  geo.setAttribute('teinte', couleurs)
  geo.setAttribute('u', new T.Float32BufferAttribute(abscisses, 1))
  const fils = new T.LineSegments(geo, new T.ShaderMaterial({
    ...additif, uniforms: { trace: { value: 0 }, temps: { value: 0 } },
    vertexShader: `attribute vec4 teinte; attribute float u;
      varying vec4 c; varying float abscisse;
      void main(){
        c=teinte; abscisse=u;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `uniform float trace, temps; varying vec4 c; varying float abscisse;
      void main(){
        float onde=fract(abscisse*c.w-temps*.55);
        float force=1.+abs(c.w)*(2.8*pow(onde,5.)-.46);
        gl_FragColor=vec4(c.rgb*force,.58*(1.-smoothstep(trace,trace+.03,abscisse)));
        #include <colorspace_fragment>
      }`
  }))
  fils.frustumCulled = false
  scene.add(fils)
  const chocs = new T.InstancedMesh(new T.RingGeometry(.93, 1, 48),
    new T.MeshBasicMaterial(additif), noeuds.length)
  chocs.frustumCulled = false
  chocs.instanceMatrix.setUsage(T.DynamicDrawUsage)
  chocs.setColorAt(0, new T.Color())
  scene.add(chocs)
  const billes = new T.InstancedMesh(sphere, new T.MeshPhongMaterial({ shininess: 45 }), noeuds.length)
  billes.instanceMatrix.setUsage(T.DynamicDrawUsage)
  billes.frustumCulled = false
  scene.add(billes, new T.AmbientLight(0xffffff, 1.6))
  const lumiere = new T.DirectionalLight('#fffaff', 2.6)
  lumiere.position.set(-4, 8, 6)
  scene.add(lumiere)
  const selection = anneau(new V(), .39, '#ffffff', .96)
  const vert = new T.Color(VERT), rouge = new T.Color(ROUGE), couleur = new T.Color(), matrice = new T.Matrix4()
  let choisi, changer = true
  function teinter() {
    for (let i = 0; i < liens.length; i++) {
      const l = liens[i], fort = choisi === l.a || choisi === l.b
      const actif = l.a.a.enSeance && l.b.a.enSeance
      const intensite = fort ? 2 : choisi ? .001 : (l.local ? .22 : .031) * (actif ? 1 : .35)
      couleur.copy(l.a.couleur).multiplyScalar(intensite)
      for (let k = l.debut; k < l.debut + pas + 1; k++) couleurs.setXYZW(k, couleur.r, couleur.g, couleur.b, fort ? (choisi === l.a ? 1 : -1) : 0)
    }
    couleurs.needsUpdate = true
    changer = false
  }

  // Un train par émetteur à grande vitesse, trois en parallèle à vitesse normale.
  const file = noeuds.flatMap((n, i) => {
    n.premier = i * 3
    n.prochain = 0
    return Array.from({ length: 3 }, () => ({ source: n, age: 1 }))
  })
  const impulsions = particules(scene, liens.length * (2 * 3 + 1) * 5)
  function trainer(total, l, u, inverse, intensite, taille) {
    couleur.copy(l.a.couleur).multiplyScalar(intensite)
    for (let j = 0; j < 5; j++) {
      const q = u - j * (l.local ? .022 : .011)
      if (q < 0) break
      l.courbe.getPoint(inverse ? 1 - q : q, v)
      impulsions.placer(total++, v, couleur, taille * (1 - j * .14))
      couleur.multiplyScalar(.67)
    }
    return total
  }
  let vuLe = -Infinity, debut = 0, etaitCalme = false
  const detacher = sim.on('mouvement', (a, d) => {
    if (globalThis.document?.hidden || mouvementReduit?.matches || performance.now() - vuLe > 400) return
    const n = index.get(a.id)
    if (!n) return
    // Seule la vue affichée reçoit maj dans l'image de la décision.
    n.image = globalThis.document?.timeline?.currentTime
    n.emettre = true
    if (d.action === 'Clôturer') {
      n.fermeture = n.image
      n.resultatOrdre = d.gain < 0 ? rouge : vert
    }
  })

  const labels = poles.map(p => p.label), meilleurs = new Array(5)
  // En cas d'égalité, les cinq premiers peuvent être voisins sur la même orbite.
  const ecran = Array.from({ length: 9 }, () => new V())
  const rappels = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array(6 * 6), 3)
  rappels.setAttribute('position', points)
  const traits = new T.LineSegments(rappels, new T.LineBasicMaterial({ ...additif, color: '#b7caff', opacity: .58 }))
  traits.frustumCulled = false
  scene.add(traits)
  const decalages = [[0,0],[-1,0],[1,0],[0,1],[-1,1],[1,1],[0,-1],[-1,-1],[1,-1],[-2,0],[2,0],[0,-2]]
  function espacer(cam) {
    const dx = 154 / (globalThis.innerWidth || 1280), dy = 94 / (globalThis.innerHeight || 800)
    let nb = 0
    for (let i = 0; i < labels.length; i++) {
      const p = labels[i].p, q = ecran[i].copy(p).project(cam)
      if (i < poles.length || Math.abs(q.x) > 1 || Math.abs(q.y) > 1 || Math.abs(q.z) > 1) continue
      for (let k = 0; k < decalages.length; k++) {
        const x = q.x + decalages[k][0] * dx, y = q.y + decalages[k][1] * dy
        if (Math.abs(x) > 1 - dx / 2 || y > 1 - dy || y < -.94) continue
        let libre = true
        for (let j = 0; j < i; j++) {
          const marge = j < poles.length || !labels[j].petit ? 1.24 : .99
          if (Math.abs(x - ecran[j].x) < dx * marge && Math.abs(y - ecran[j].y) < dy * marge) {
            libre = false
            break
          }
        }
        if (!libre) continue
        if (k) {
          points.setXYZ(nb++, p.x, p.y - .32, p.z)
          q.set(x, y, q.z)
          p.copy(q).unproject(cam)
          points.setXYZ(nb++, p.x, p.y, p.z)
        }
        break
      }
    }
    rappels.setDrawRange(0, nb)
    points.needsUpdate = true
  }
  function ajouterLabel(n) {
    const l = n.label, resultat = Math.round(Math.abs(n.a.pnl)) * (n.a.pnl < 0 ? -1 : 1)
    if (!Object.is(n.resultat, resultat)) {
      n.resultat = resultat
      l.valeur = euros(n.a.pnl)
      l.ton = ton(n.a.pnl)
    }
    l.petit = n !== choisi
    l.sous = n === choisi ? sim.actif(n.a.actif).symbole : ''
    l.p.copy(n.p).y += .32
    labels.push(l)
  }
  return {
    scene, cibles, depart: { pos: new V(0, 2.9, 29), cible: new V(0, .5, 0) },
    min: 3, max: 42, panoramique: true, rotation: 0, champ: 36,
    dispose: detacher,
    focus(agentId) {
      return index.get(agentId)?.focus ?? null
    },
    maj(dt, t, cam, hauteurPx) {
      const maintenant = performance.now(), calme = mouvementReduit?.matches
      if (maintenant - vuLe > 700 || (calme && !etaitCalme)) {
        debut = 0
        for (let i = 0; i < file.length; i++) file[i].age = 1
        for (let i = 0; i < noeuds.length; i++) {
          noeuds[i].choc = 1
          noeuds[i].emettre = false
          noeuds[i].resultatOrdre = null
        }
      }
      etaitCalme = calme
      vuLe = maintenant
      if (calme) t = 0
      debut = calme || sim.pause ? 3 : debut + dt
      etoiles.material.uniforms.temps.value = t
      etoiles.rotation.y = t * .009
      for (let i = 0; i < orbites.length; i++) {
        const o = orbites[i], phi = t * .46 + i
        o.orbite.position.z = o.z + .25 * Math.sin(phi)
        o.orbite.rotation.set(.45 * Math.cos(o.angle) + .19 * Math.sin(phi),
          .54 * Math.sin(o.angle) + .22 * Math.cos(phi), o.sens * t * .105)
        o.orbite.material.opacity = .58 * progression((debut - .48 - i * .04) * 2)
      }
      const image = globalThis.document?.timeline?.currentTime
      let nbChocs = 0
      selection.visible = !!choisi
      if (choisi) {
        selection.quaternion.copy(cam.quaternion)
        selection.scale.setScalar(1 + .09 * Math.sin(4 * t))
      }
      for (let i = 0; i < poles.length; i++) {
        const pole = poles[i], phase = (t * .46 + i / 3) % 1
        const e = progression((debut - i * .12) * 3.5)
        pole.label.ok = e > .4
        pole.centre.scale.setScalar(.26 * Math.max(.001, e))
        pole.bord.scale.setScalar(e)
        pole.onde.scale.setScalar(1 + phase * 1.25)
        pole.onde.material.opacity = .68 * e * (1 - phase)
        halos.placer(i, pole.p, pole.couleur, e * (3.6 + 4 * (1 - e)))
      }
      for (let i = 0; i < noeuds.length; i++) {
        const n = noeuds[i], a = n.a
        const u = progression((debut - n.retard) / .86)
        const vol = 1 + (u - 1) ** 2 * (2.55 * u - 1)
        n.p.set(1.17 * Math.cos(n.theta), 1.17 * Math.sin(n.theta), 0)
          .applyQuaternion(n.orbite.quaternion).add(n.orbite.position).lerp(n.origine, 1 - vol)
        n.p.z += 2.8 * u * (1 - u)
        n.cible.position.copy(n.p)
        n.cible.scale.setScalar(.32 * Math.max(.001, u))
        n.label.ok = u > .52
        n.focus.cible.copy(n.p)
        n.focus.pos.set(0, 1.3, 8).add(n.p)
        if (n.emettre) {
          if (!calme && n.image === image) {
            if (n.resultatOrdre && n.fermeture === image) {
              n.choc = 0
              n.teinte = n.resultatOrdre
            }
            const f = file[n.premier + (sim.vitesse >= 300 ? 0 : n.prochain)]
            if (f.age >= .8) {
              f.age = 0
              n.prochain = (n.prochain + 1) % 3
            }
          }
          n.emettre = false
          n.resultatOrdre = null
        }
        if (n.choc < 1) {
          const r = .14 + n.choc * .91
          matrice.makeRotationFromQuaternion(cam.quaternion).scale(v.setScalar(r)).setPosition(n.p)
          chocs.setMatrixAt(nbChocs, matrice)
          chocs.setColorAt(nbChocs++, couleur.copy(n.teinte).multiplyScalar(2 * (1 - n.choc) ** 2))
          n.choc += dt / .66
        }
        if (n.seance !== a.enSeance) {
          n.seance = a.enSeance
          changer = true
        }
        const rayon = progression(u * 2) * (.107 + .153 * Math.tanh(Math.sqrt(Math.abs(a.pnl) / (a.capital0 ?? 1000))))
        const force = choisi === n ? 2 : (a.enSeance ? 1.25 : .32) * (choisi && choisi.a.actif !== a.actif ? .34 : 1)
        couleur.copy(a.pnl >= 0 ? vert : rouge).multiplyScalar(force)
        billes.setMatrixAt(i, matrice.makeScale(rayon, rayon, rayon).setPosition(n.p))
        billes.setColorAt(i, couleur)
        halos.placer(i + poles.length, n.p, couleur, rayon * 6.7)
      }
      billes.instanceMatrix.needsUpdate = billes.instanceColor.needsUpdate = true
      halos.afficher(noeuds.length + poles.length, hauteurPx)
      if (choisi) {
        selection.visible = choisi.label.ok
        selection.position.copy(choisi.p)
      }
      chocs.count = nbChocs
      if (nbChocs) chocs.instanceMatrix.needsUpdate = chocs.instanceColor.needsUpdate = true
      let total = 0
      for (let i = 0; i < liens.length; i++) {
        const l = liens[i], m = l.courbe.v1.copy(l.a.p).lerp(l.b.p, .5)
        m.z += l.dz
        m.y += l.dy
        // Pulsations de fond, même entre deux décisions à vitesse réelle.
        if (!calme && debut >= 1.7) {
          const fort = choisi === l.a || choisi === l.b
          const u = (t * .49 + i * .618) % 1
          if (fort || (!choisi && i % 13 === 0)) {
            total = trainer(total, l, u, choisi === l.b, fort ? 2.6 : .88, fort ? .43 : .25)
          }
        }
        for (let k = 0; k <= pas; k++) {
          l.courbe.getPoint(k / pas, v)
          sommets.setXYZ(l.debut + k, v.x, v.y, v.z)
        }
      }
      sommets.needsUpdate = true
      fils.material.uniforms.trace.value = (debut - .85) * 1.2
      fils.material.uniforms.temps.value = t
      if (changer) teinter()
      for (let i = 0; i < file.length; i++) {
        const f = file[i]
        if (f.age >= .8) continue
        if (debut < 1.65) {
          f.age += dt
          continue
        }
        const sortants = f.source.liens
        for (let k = 0; k < sortants.length; k++) {
          const l = sortants[k], u = f.age * (l.local ? 2.6 : 1.25)
          if (u >= 1) continue
          const fort = choisi === l.a || choisi === l.b
          const intensite = sim.vitesse >= 300 ? .35 : 1.65
          total = trainer(total, l, u, l.b === f.source, fort ? 3 : choisi ? .045 : intensite, fort ? .43 : .265)
        }
        f.age += dt
      }
      impulsions.afficher(total, hauteurPx)
    },
    etiquettes(etat, cam) {
      const agent = index.get(etat.agent)
      if (agent !== choisi) {
        choisi = agent
        changer = true
      }
      meilleurs.fill(null)
      for (let i = 0; i < noeuds.length; i++) {
        const n = noeuds[i]
        let j = 4
        if (meilleurs[j] && meilleurs[j].a.pnl >= n.a.pnl) continue
        while (j > 0 && (!meilleurs[j - 1] || meilleurs[j - 1].a.pnl < n.a.pnl)) {
          meilleurs[j] = meilleurs[j - 1]
          j--
        }
        meilleurs[j] = n
      }
      labels.length = poles.length
      if (choisi) ajouterLabel(choisi)
      for (let i = 0; i < 5; i++) if (meilleurs[i] !== choisi) ajouterLabel(meilleurs[i])
      if (cam) espacer(cam)
      return labels
    }
  }
}
