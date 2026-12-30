import * as THREE from 'three';
import { hasard, VERT, ROUGE, nombre, euros, ton, toile, ecrit, cours, matImmeuble, boite, pose, lueur, ciel } from './commun.js';

const calme = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const borne = v => Math.min(1, Math.max(0, v));
const rebond = k => { k = borne(k) - 1; return 1 + 2.7 * k ** 3 + 1.7 * k ** 2; };
const doux = (de, vers, dt, v = 8) => de + (vers - de) * (1 - Math.exp(-v * dt));

// Numéro du lapin -> place. Nox (03) est au fond, à droite de l'hologramme.
const PLACES = [[9.6, 3], [5, 3], [5, -2.6], [9.6, -2.6], [-5, -2.6], [-9.6, -2.6], [-9.6, 3], [-5, 3]];
const IRIS = [['#ffb52e', '#ffb52e'], ['#5ad1ff', '#5ad1ff'], ['#ffc21a', '#ff4f8b'], ['#b48cff', '#b48cff'], ['#3df08a', '#3df08a'], ['#ff6a4d', '#ff6a4d'], ['#5ad1ff', '#ffb52e'], ['#ff7fc4', '#ff7fc4']];

const sphere = new THREE.SphereGeometry(1, 28, 20);
const tube = new THREE.CapsuleGeometry(.5, 1, 6, 14);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 40);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .62, metalness: .05, ...o });

function creerLapin(num, mats) {
  const g = new THREE.Group(), corps = new THREE.Group(), tete = new THREE.Group();
  g.add(corps); corps.add(tete); tete.position.y = 1.72;
  pose(corps, sphere, mats.veste, [0, .72, 0], [.6, .78, .48]);
  pose(corps, sphere, mats.chemise, [0, 1, .27], [.24, .36, .25]);
  pose(corps, boite, mats.cravate, [0, .86, .51], [.1, .42, .04], [-.12, 0, 0]);
  pose(corps, sphere, mats.cravate, [0, 1.09, .5], .075);
  pose(tete, sphere, mats.poil, [0, 0, 0], [.86, .75, .74]);
  pose(tete, sphere, mats.rose, [0, -.12, .74], [.055, .04, .03]);
  for (const s of [-1, 1]) pose(tete, sphere, mats.joue, [s * .52, -.2, .55], [.13, .065, .04], [0, s * .7, 0]);
  const oreilles = [], yeux = [], bras = [];
  for (const [i, s] of [-1, 1].entries()) {
    const o = new THREE.Group(); o.position.set(s * .36, .56, -.05); o.rotation.z = -s * .16; tete.add(o); oreilles.push(o);
    pose(o, tube, mats.poil, [0, .6, 0], [.36, .72, .22]);
    pose(o, tube, mats.rose, [0, .6, .075], [.2, .56, .12]);
    const y = new THREE.Group(); y.position.set(s * .31, -.02, .655); y.rotation.y = s * .4; tete.add(y); yeux.push(y);
    pose(y, sphere, mats.noir, [0, 0, 0], [.155, .175, .06]);
    pose(y, sphere, lueur(IRIS[num - 1][i], 1.15), [0, 0, .03], [.105, .12, .05]);
    pose(y, sphere, mats.noir, [0, 0, .065], [.045, .06, .025]);
    pose(y, sphere, mats.reflet, [.04, .05, .085], .022);
    const b = new THREE.Group(); b.position.set(s * .5, 1.02, .08); corps.add(b); bras.push(b);
    pose(b, tube, mats.veste, [0, -.3, 0], [.25, .32, .25]);
    pose(b, sphere, mats.poil, [0, -.66, 0], .15);
  }
  return { g, corps, tete, oreilles, yeux, bras };
}

function creerPlante(mats, alea) {
  const g = new THREE.Group(), feuilles = [];
  pose(g, new THREE.CylinderGeometry(.5, .4, .8, 20), mats.pot, [0, .4, 0]);
  for (let i = 0; i < 8; i++) {
    const f = new THREE.Group(), a = i / 8 * 6.283; f.position.y = .75; f.rotation.set(Math.cos(a) * .42, 0, Math.sin(a) * .42); g.add(f);
    pose(f, sphere, mats.feuille, [0, .6, 0], [.17, .62 + .3 * alea(), .1], [0, a, 0]); feuilles.push(f);
  }
  return { g, feuilles };
}

// Réserve commune aux confettis, pièces et impulsions : un seul appel de dessin.
function creerParticules(scene, n = 480) {
  const mesh = new THREE.InstancedMesh(boite, new THREE.MeshBasicMaterial(), n), o = new THREE.Object3D(), c = new THREE.Color();
  const p = Array.from({ length: n }, () => ({ vie: 0, duree: 1, pos: new THREE.Vector3(), v: new THREE.Vector3(), but: null, de: new THREE.Vector3(), s: .1, r: 0 }));
  mesh.frustumCulled = false; o.scale.setScalar(0); o.updateMatrix();
  for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c); }
  scene.add(mesh); let k = 0;
  const suivante = couleur => { const i = k; k = (k + 1) % n; mesh.setColorAt(i, c.set(couleur)); mesh.instanceColor.needsUpdate = true; return p[i]; };
  return {
    gerbe(pos, couleurs, nb = 36, force = 1) {
      for (let i = 0; i < nb; i++) {
        const q = suivante(couleurs[i % couleurs.length]), a = Math.random() * 6.283, h = Math.random();
        q.pos.copy(pos); q.v.set(Math.cos(a) * (1 + 2 * h), 4.5 + 4 * Math.random(), Math.sin(a) * (1 + 2 * h)).multiplyScalar(force);
        q.but = null; q.duree = q.vie = 1.4 + Math.random() * .8; q.s = .11 + .12 * Math.random(); q.r = 4 + 8 * Math.random();
      }
    },
    flux(de, but, couleur, nb = 12) {
      for (let i = 0; i < nb; i++) { const q = suivante(couleur); q.de.copy(de); q.but = but; q.duree = 1; q.vie = 1 + i * .05; q.s = .1; q.r = 5; }
    },
    maj(dt) {
      let actif = false;
      p.forEach((q, i) => {
        if (q.vie <= 0) return; actif = true; q.vie -= dt; const e = borne(1 - q.vie / q.duree);
        if (q.but) { q.pos.lerpVectors(q.de, q.but, e * e * (3 - 2 * e)); q.pos.y += Math.sin(e * Math.PI) * 2.4; }
        else { q.v.y -= 9.8 * dt; q.v.multiplyScalar(1 - .8 * dt); q.pos.addScaledVector(q.v, dt); if (q.pos.y < .05) { q.pos.y = .05; q.v.set(0, 0, 0); } }
        o.position.copy(q.pos); o.rotation.set(q.vie * q.r, q.vie * q.r * .7, 0);
        o.scale.setScalar(q.vie <= 0 || q.vie > q.duree ? 0 : q.s * Math.min(1, q.vie * 3)); if (!q.but) o.scale.z *= .25;
        o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      });
      if (actif) mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

function dessinerEcran(T, sim, a, actifs, tableau) {
  const { x, w, h } = T, haut = a.varPct >= 0, mode = a === actifs.at(-1) ? 'ligne' : 'bougies', L = w * .68;
  const f = x.createLinearGradient(0, 0, w, h); f.addColorStop(0, '#0b0d24'); f.addColorStop(1, '#191c4a'); x.fillStyle = f; x.fillRect(0, 0, w, h);
  ecrit(x, a.nom.toUpperCase(), 32, 58, 46, '#ffffff', 'left', 800);
  const larg = x.measureText(a.nom.toUpperCase()).width;
  ecrit(x, nombre(a.prix, a.decimales), 56 + larg, 60, 38, haut ? VERT : ROUGE);
  ecrit(x, 'EN DIRECT', w - 32, 40, 20, '#a9b2e6', 'right');
  cours(x, a, 32, 112, L - 48, h - 144, { mode });
  if (tableau) {
    // Variation réelle de chaque jeton de la salle sur les deux dernières heures.
    ecrit(x, 'VARIATION 2 H', L + 12, 100, 20, '#a9b2e6');
    const max = Math.max(.2, ...actifs.map(b => Math.abs(b.varPct))), pas = (h - 146) / actifs.length;
    [...actifs].sort((p, q) => q.varPct - p.varPct).forEach((b, i) => {
      const y = 122 + i * pas, c = b.varPct >= 0 ? VERT : ROUGE;
      x.fillStyle = c + '44'; x.fillRect(L + 10, y, (w - L - 38) * Math.abs(b.varPct) / max, pas - 8);
      ecrit(x, b.symbole, L + 18, y + pas / 2 - 4, 21, '#ffffff');
      ecrit(x, (b.varPct >= 0 ? '+' : '−') + nombre(Math.abs(b.varPct)) + ' %', w - 34, y + pas / 2 - 4, 21, c, 'right');
    });
  } else actifs.filter(b => b !== a).slice(0, 3).forEach((b, i) => {
    const y = 96 + i * (h - 116) / 3; ecrit(x, b.nom, L + 14, y + 12, 21, '#dfe3ff');
    cours(x, b, L + 14, y + 32, w - L - 44, (h - 116) / 3 - 48, { mode: 'ligne', volumes: false, couleur: ['#ff7d6b', '#7f8cff', '#3fe0d8'][i] });
  });
  T.t.needsUpdate = true;
}

export function creerSalle(sim, villeId, salleId) {
  const scene = new THREE.Scene(), alea = hasard(villeId.charCodeAt(0) * 31 + salleId.charCodeAt(0));
  const salle = sim.salles.find(s => s.id === salleId), agents = sim.agentsDe(villeId, salleId);
  const actifs = sim.actifs.filter(a => a.salle === salleId), C = salle.couleur, cibles = [], entrees = [];
  ciel(scene, '#0b0c2c', '#3a2f78');
  scene.add(new THREE.HemisphereLight('#c3c6ff', '#6a4288', 1.75));
  const soleil = new THREE.DirectionalLight('#ffe3d6', .95); soleil.position.set(6, 16, 14); scene.add(soleil);
  const rose = new THREE.PointLight('#ff4d6a', 60, 34); rose.position.set(12, 6, 1); scene.add(rose);
  const bleu = new THREE.PointLight('#4a5cff', 75, 34); bleu.position.set(-12, 6, 1); scene.add(bleu);
  const holoLum = new THREE.PointLight('#8a5cff', 40, 12); holoLum.position.set(0, 3, .6); scene.add(holoLum);

  const mats = {
    poil: std('#fff0d2', { emissive: '#ffdca8', emissiveIntensity: .1, roughness: .9 }), rose: std('#ff8f97'), joue: std('#ffb3ab'), noir: std('#15132a', { roughness: .25 }), reflet: lueur('#ffffff', 1.2),
    veste: std('#2c3a7c'), chemise: std('#ffffff'), cravate: std(C), pot: std('#8d97cf'), feuille: std('#1fae70'),
    bureau: std('#93a0dc'), pied: std('#ff8078', { emissive: '#ff4a48', emissiveIntensity: .35 }), coque: std('#1b1d42'), mur: std('#23255a'), poutre: std(C, { emissive: C, emissiveIntensity: .5 }), store: std('#c9c4ea')
  };
  const neon = lueur(C, 1.25);
  // Ajoute un élément qui surgit du sol à chaque arrivée dans la salle.
  const surgir = (o, d) => { entrees.push({ o, d, y: o.position.y }); scene.add(o); return o; };

  // Sol : dalles, dégradé bleu vers rose, onde qui part de l'hologramme.
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(27, 18), new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, onde: { value: 99 }, teinte: { value: new THREE.Color(C) }, accent: { value: new THREE.Color(C) } },
    vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,onde;uniform vec3 teinte,accent;varying vec2 p;void main(){
      vec3 c=mix(vec3(.085,.105,.36),vec3(.36,.11,.27),smoothstep(-9.,11.,p.x));
      vec2 g=abs(fract(p/1.5)-.5)*1.5;c*=1.-.28*smoothstep(.71,.75,max(g.x,g.y));
      float r=length(p-vec2(0.,-.6));
      c+=vec3(.25,.16,.75)*exp(-r*.55)*.6;
      c+=teinte*.55*smoothstep(.5,0.,abs(r-fract(t*.12)*18.))*exp(-r*.16)*.35;
      c+=accent*smoothstep(.7,0.,abs(r-onde))*exp(-r*.13);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` }));
  sol.rotation.x = -Math.PI / 2; scene.add(sol);
  for (const x of [-2.9, 2.9]) pose(scene, boite, neon, [x, .02, 0], [.05, .03, 18]);
  for (const x of [-13.5, 13.5]) { pose(scene, boite, mats.mur, [x, .25, 0], [.35, .8, 18]); pose(scene, boite, neon, [x, .68, 0], [.4, .07, 18]); for (let z = -8.5; z <= 9; z += 3.5) pose(scene, boite, mats.store, [x, 4.4, z], [.08, 8, .08]); }
  pose(scene, boite, mats.mur, [0, -.5, 9.2], [27.4, 1.1, .4]); pose(scene, boite, neon, [0, .06, 9.25], [27.4, .07, .45]);
  const enseigne = toile(2048, 96); ecrit(enseigne.x, `RABBIT LABS / ${villeId}`, 1024, 50, 78, '#f4efff', 'center', 900); enseigne.t.needsUpdate = true;
  pose(scene, new THREE.PlaneGeometry(14, .66), new THREE.MeshBasicMaterial({ map: enseigne.t, transparent: true }), [0, -.46, 9.42]);

  // Mur du fond : trois écrans, bandeau défilant, poutres.
  pose(scene, boite, mats.mur, [0, .55, -8.8], [27, 1.1, .3]);
  const ecrans = actifs.map(a => ({ a, T: toile(1024, 576) })), central = { a: actifs[0], T: toile(1024, 576) };
  const matEcran = e => new THREE.MeshBasicMaterial({ map: e.T.t });
  const matMini = ecrans.map(matEcran), plan = new THREE.PlaneGeometry(1, 1);
  for (const [e, x, y, l, ry, d] of [[ecrans[1], -8.4, 5, 7, .24, .25], [central, 0, 5.5, 9, 0, .1], [ecrans.at(-1), 8.4, 5, 7, -.24, .4]]) {
    const g = new THREE.Group(), hh = l * .5625; g.position.set(x, y, -8.4 + Math.abs(ry) * 3); g.rotation.y = ry;
    pose(g, boite, mats.coque, [0, 0, -.12], [l + .3, hh + .3, .2]); pose(g, plan, matEcran(e), [0, 0, .01], [l, hh, 1]); pose(g, boite, neon, [0, hh / 2 + .22, 0], [l + .5, .16, .3]);
    surgir(g, d);
  }
  const titre = toile(1024, 128); ecrit(titre.x, `RABBIT / ${villeId}`, 512, 66, 92, C, 'center', 900); titre.t.needsUpdate = true;
  pose(scene, new THREE.PlaneGeometry(5.6, .7), new THREE.MeshBasicMaterial({ map: titre.t, transparent: true }), [0, 8.75, -8.2]);
  const bande = toile(4096, 128); bande.t.wrapS = THREE.RepeatWrapping; bande.t.repeat.x = .62;
  pose(scene, plan, new THREE.MeshBasicMaterial({ map: bande.t }), [0, 1.9, -8], [26, 1.3, 1]);
  for (const y of [1.18, 2.62]) pose(scene, boite, neon, [0, y, -8.05], [26.6, .12, .3]);
  for (const x of [-12.9, 12.9]) pose(scene, boite, mats.poutre, [x, 4.4, -8.6], [.35, 8.8, .35]);
  pose(scene, boite, mats.poutre, [13.6, 8.8, -2.5], [1, .4, 13]);
  for (let i = 0; i < 9; i++) pose(scene, boite, mats.store, [14.5 + i * .5, 8.9 - i * .03, -5], [.26, .06, 7]);

  // Ville derrière les vitres.
  const im = new THREE.InstancedMesh(boite, matImmeuble({ bas: '#1b1c50', haut: '#4c3d92', dens: .4, f0: 30, f1: 100, fog: '#2a2462' }), 130), o = new THREE.Object3D();
  for (let i = 0; i < 130; i++) {
    const cote = i % 3, h = 12 + 26 * alea(); o.position.set(cote === 0 ? -20 - 34 * alea() : cote === 1 ? 22 + 34 * alea() : -45 + 90 * alea(), h / 2 - 16, cote === 2 ? -22 - 36 * alea() : -34 + 38 * alea());
    o.scale.set(3 + 3 * alea(), h, 3 + 3 * alea()); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
  }
  im.frustumCulled = false; scene.add(im);

  // Hologramme central.
  const socle = new THREE.Group(); socle.position.set(0, 0, .6);
  pose(socle, cyl, mats.mur, [0, .2, 0], [2.1, .4, 2.1]); pose(socle, cyl, neon, [0, .42, 0], [2.02, .05, 2.02]); pose(socle, cyl, mats.coque, [0, .6, 0], [1.65, .4, 1.65]); pose(socle, cyl, lueur('#8f7bff', 1.3), [0, .82, 0], [1.3, .05, 1.3]);
  const anneaux = [1.5, 1.75, 2.0].map((r, i) => pose(socle, new THREE.TorusGeometry(r, .018, 6, 80), new THREE.MeshBasicMaterial({ color: ['#a58bff', C, '#6aa8ff'][i], transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }), [0, 2.3, 0], null, [1.2 + i * .5, i, 0]));
  const globe = pose(socle, new THREE.SphereGeometry(1.08, 26, 18), new THREE.MeshBasicMaterial({ color: '#8d74ff', wireframe: true, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false }), [0, 2.3, 0]);
  const noyau = pose(socle, sphere, std('#3a22b8', { emissive: '#5b35ff', emissiveIntensity: .8, transparent: true, opacity: .75 }), [0, 2.3, 0], 1.03);
  const faisceau = pose(socle, new THREE.CylinderGeometry(1.1, 1.25, 1.6, 40, 1, true), new THREE.MeshBasicMaterial({ color: '#7a5cff', transparent: true, opacity: .16, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), [0, 1.6, 0]);
  surgir(socle, 0); const coeur = new THREE.Vector3(0, 2.3, .6);

  const plantes = [[-12.6, -6.8], [-12.6, -.2], [-12.6, 7], [12.6, -6.8], [12.6, -.2], [12.6, 7]].map(([x, z], i) => { const p = creerPlante(mats, alea); p.g.position.set(x, 0, z); surgir(p.g, .5 + i * .07); return p; });

  // Projecteurs qui balaient la salle et poussières en suspension.
  const geoP = new THREE.ConeGeometry(1.5, 11, 28, 1, true).translate(0, -5.5, 0);
  const projecteurs = [[-9, '#6a7bff'], [-3.2, C], [3.2, '#9b7bff'], [9, '#ff6f9c']].map(([x, col], i) => {
    const m = new THREE.Mesh(geoP, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(col) }, f: { value: .2 } }, vertexShader: 'varying float y;void main(){y=-position.y/11.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;uniform float f;varying float y;void main(){gl_FragColor=vec4(c*f*pow(1.-y,1.6),1.);}' }));
    m.position.set(x, 9.6, -7.4); m.userData.i = i; scene.add(m); return m;
  });
  const grains = new Float32Array(260 * 3); for (let i = 0; i < 260; i++) grains.set([-13 + 26 * alea(), 8 * alea(), -8 + 16 * alea()], i * 3);
  const geoG = new THREE.BufferGeometry(); geoG.setAttribute('position', new THREE.BufferAttribute(grains, 3));
  const matG = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, h: { value: 900 } }, vertexShader: 'uniform float t,h;varying float a;void main(){vec3 q=position;float r=fract(sin(dot(q.xz,vec2(12.9,78.2)))*43758.5);q.y=mod(q.y+t*(.12+.25*r),8.);q.x+=sin(t*.4+r*40.)*.5;a=(.25+.55*r)*sin(q.y/8.*3.1416);vec4 p=modelViewMatrix*vec4(q,1.);gl_PointSize=h*.045*(.5+r)/-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(vec3(.8,.7,1.)*smoothstep(.5,0.,length(gl_PointCoord-.5))*a,1.);}' });
  const poussiere = new THREE.Points(geoG, matG); poussiere.frustumCulled = false; scene.add(poussiere);

  const particules = creerParticules(scene);
  // Montants qui s'envolent et « Z » des lapins endormis.
  const bulles = Array.from({ length: 12 }, () => { const T = toile(256, 96), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.t, transparent: true, depthWrite: false, depthTest: false })); s.visible = false; scene.add(s); return { T, s, vie: 0, duree: 1 }; });
  let prochaine = 0;
  function bulle(pos, texte, couleur, taille = 1, duree = 2) {
    const b = bulles[prochaine]; prochaine = (prochaine + 1) % bulles.length; b.T.x.clearRect(0, 0, 256, 96); if (texte !== 'z Z') { b.T.x.fillStyle = '#0b0e24e0'; b.T.x.beginPath(); b.T.x.roundRect(3, 9, 250, 80, 24); b.T.x.fill(); b.T.x.strokeStyle = couleur; b.T.x.lineWidth = 3; b.T.x.stroke(); } ecrit(b.T.x, texte, 128, 51, texte.length > 7 ? 42 : 52, couleur, 'center', 900); b.T.t.needsUpdate = true;
    b.s.position.copy(pos); b.s.position.y += .7; b.s.renderOrder = 5; b.s.scale.set(2.2 * taille, .83 * taille, 1); b.s.visible = true; b.vie = b.duree = duree;
  }

  const lapins = agents.map((agent, i) => {
    const [x, z] = PLACES[i], poste = new THREE.Group(), L = creerLapin(agent.num, mats); poste.position.set(x, 0, z); poste.rotation.y = -x * .018;
    L.g.position.set(0, .28, -.95); poste.add(L.g); pose(poste, cyl, mats.coque, [0, .16, -.95], [.5, .32, .5]);
    pose(poste, boite, mats.bureau, [0, 1.02, .25], [3.5, .13, 1.25]); pose(poste, boite, neon, [0, .93, .87], [3.5, .04, .03]);
    for (const s of [-1, 1]) for (const zz of [-.2, .7]) pose(poste, boite, mats.pied, [s * 1.55, .48, zz], [.1, .96, .1]);
    // L'écran du milieu montre l'actif suivi par le lapin.
    const suivi = actifs.findIndex(a => a.id === agent.actif);
    [-1, 0, 1].forEach(k => { const m = new THREE.Group(); m.position.set(k * 1.1, 1.42, .5 + Math.abs(k) * .14); m.rotation.set(-.2, -k * .24, 0); pose(m, boite, mats.coque, [0, 0, -.03], [1.09, .64, .05]); pose(m, plan, matMini[(suivi + k + actifs.length) % actifs.length], [0, 0, .002], [1.04, .59, 1]); poste.add(m); });
    const zone = pose(poste, boite, new THREE.MeshBasicMaterial({ visible: false }), [0, 1.6, -.3], [3.4, 3.2, 2.4]); zone.userData.clic = 'agent:' + agent.id; cibles.push(zone);
    surgir(poste, .35 + i * .08);
    return { agent, L, poste, phase: alea() * 20, humeur: null, h: 0, dernier: -9, veille: agent.enSeance ? 0 : 1, zzz: alea() * 3, tete: new THREE.Vector3(x, 3.7, z - .95), etiquette: new THREE.Vector3(x, 4.2, z - .95) };
  });
  const parId = new Map(lapins.map(l => [l.agent.id, l]));

  let horloge = 0, vuLe = -9, debut = 0, visible = false, prochainDessin = 0, rangEcran = 0;
  sim.on('mouvement', (agent, d) => {
    const l = parId.get(agent.id);
    // Aux grandes vitesses, une réaction au plus toutes les 1,6 s par lapin.
    if (!l || !visible || performance.now() - vuLe > 400 || d.action === 'Conserver' || d.action === 'Attendre' || horloge - l.dernier < 1.6) return;
    l.dernier = horloge; l.h = 0;
    const gagne = d.gain > 0, couleur = d.action === 'Vendre' || (d.gain !== null && !gagne) ? ROUGE : VERT;
    l.humeur = d.gain === null ? 'ordre' : gagne ? 'joie' : 'peine';
    bulle(l.tete, d.gain === null ? d.action.toUpperCase() : euros(d.gain), couleur, d.gain === null ? .85 : 1.1);
    if (calme) return;
    particules.flux(l.tete, coeur, couleur);
    if (gagne) particules.gerbe(l.tete, ['#ffc02e', VERT, C, '#ffffff', '#9b7bff'], 44);
    sol.material.uniforms.accent.value.set(couleur); sol.material.uniforms.onde.value = 0;
  });

  function dessinerBande() {
    const { x, w, h } = bande, pas = w / actifs.length; x.fillStyle = '#0a0b22'; x.fillRect(0, 0, w, h);
    actifs.forEach((a, i) => { const k = a.varPct >= 0 ? VERT : ROUGE, X = i * pas + 14; ecrit(x, a.nom.toUpperCase(), X, 40, a.nom.length > 10 ? 38 : 46, '#fff6df', 'left', 900); ecrit(x, `${nombre(a.prix, a.decimales)}  ${a.varPct >= 0 ? '+' : '−'}${nombre(Math.abs(a.varPct))} %`, X, 94, 40, k, 'left', 800); });
    bande.t.needsUpdate = true;
  }

  function animer(l, dt, t) {
    const { L, agent } = l, p = t + l.phase; l.h += dt; l.veille = doux(l.veille, agent.enSeance ? 0 : 1, dt, 2.5);
    if (l.h > 1.7) l.humeur = null;
    const v = l.veille, e = l.humeur, k = borne(l.h / 1.7), env = Math.sin(k * Math.PI), a = calme ? .25 : 1;
    const saut = e === 'joie' ? Math.abs(Math.sin(l.h * 7.4)) * .75 * (1 - k) * a : e === 'ordre' ? Math.sin(borne(l.h * 2.6) * Math.PI) * .28 * a : 0;
    L.corps.position.y = saut; L.corps.scale.set(1 + .012 * Math.sin(p * 2.1) - saut * .05, 1 + .02 * Math.sin(p * 2.1) + saut * .1, 1);
    L.corps.rotation.y = e === 'joie' && !calme ? k * k * (3 - 2 * k) * 6.283 : 0;
    const regard = Math.sin(p * .55) * .32 + Math.sin(p * 1.3) * .1;
    L.tete.rotation.set((.06 + .035 * Math.sin(p * 2.1)) * (1 - v) + v * (.5 + .04 * Math.sin(p * 1.2)) + (e === 'peine' ? .42 * env : 0), regard * (1 - v) + (e === 'peine' ? Math.sin(l.h * 13) * .22 * env : 0), .05 * Math.sin(p * .8) * (1 - v) + v * .16);
    const cligne = p % 3.7 < .13 ? .08 : 1, oeil = Math.max(.07, Math.min(cligne, 1 - v) * (e === 'peine' ? .5 : 1)); for (const y of L.yeux) y.scale.y = oeil;
    L.oreilles.forEach((o, i) => { const s = i ? 1 : -1, tic = Math.max(0, Math.sin(p * 1.7 + i * 2.4) - .93) * 5 * a; o.rotation.z = -s * (.16 + .85 * v + (e === 'peine' ? .95 * env : 0) - .1 * saut) + tic * .3 * s; o.rotation.x = -.05 + .05 * Math.sin(p * 1.4 + i) - saut * .45; });
    L.bras.forEach((b, i) => { const s = i ? 1 : -1, frappe = Math.sin(p * 17 + i * 2.2) * (Math.sin(p * .9) > -.3 ? .1 : .01) * a; const base = -.95 + frappe * (1 - v); b.rotation.x = e === 'joie' ? doux(base, -2.9, 1, 9 * env) : e === 'ordre' && i ? base - 1.5 * env : e === 'peine' ? base - 1.1 * env : base; b.rotation.z = s * (e === 'joie' ? .35 * env : -.12); });
    if (v > .8 && (l.zzz -= dt) < 0) { l.zzz = 2.4 + l.phase % 1.5; bulle(l.tete, 'z Z', '#b9c2ff', .7, 2.2); }
  }

  const uT = im.material.uniforms.uT, uS = sol.material.uniforms;
  return {
    scene, cibles, depart: { pos: new THREE.Vector3(0, 16.4, 24.6), cible: new THREE.Vector3(0, 1.5, -.4) }, min: 4, max: 34, panoramique: true, rotation: 0, champ: 38,
    maj(dt, t, cam, hauteur = 900) {
      const maintenant = performance.now(); if (maintenant - vuLe > 700) { debut = 0; prochainDessin = 0; } // nouvelle arrivée : rejouer l'entrée
      vuLe = maintenant; visible = true; horloge += dt; debut += dt;
      if ((prochainDessin -= dt) <= 0) { prochainDessin = .3; const n = debut === dt ? ecrans.length : 2; for (let i = 0; i < n; i++) { const e = ecrans[rangEcran++ % ecrans.length]; dessinerEcran(e.T, sim, e.a, actifs); } dessinerEcran(central.T, sim, central.a, actifs, true); dessinerBande(); }
      bande.t.offset.x = (bande.t.offset.x + dt * .022) % 1;
      if (debut < 3) for (const e of entrees) { const k = calme ? 1 : rebond((debut - e.d) / .75); e.o.scale.setScalar(Math.max(.001, k)); e.o.position.y = e.y - (1 - k) * 1.5; }
      uT.value = t; uS.t.value = calme ? 0 : t; uS.onde.value = Math.min(99, uS.onde.value + dt * 13);
      globe.rotation.y += dt * .5; anneaux.forEach((r, i) => { r.rotation.x += dt * (.35 + i * .2); r.rotation.y += dt * (.5 - i * .3); }); noyau.scale.setScalar(1.03 + .025 * Math.sin(t * 2.4)); faisceau.material.opacity = .15 + .05 * Math.sin(t * 5); holoLum.intensity = 40 + 10 * Math.sin(t * 2.4);
      plantes.forEach((p, i) => p.feuilles.forEach((f, j) => { f.rotation.y = .09 * Math.sin(t * 1.1 + i + j); }));
      for (const l of lapins) animer(l, dt, t);
      for (const m of projecteurs) { const q = m.userData.i * 1.7; m.rotation.set(-.75 + .22 * Math.sin(t * .5 + q), 0, .42 * Math.sin(t * .7 + q)); m.material.uniforms.f.value = .13 + .05 * Math.sin(t * 1.9 + q); }
      matG.uniforms.t.value = t; matG.uniforms.h.value = hauteur;
      particules.maj(dt);
      for (const b of bulles) if (b.vie > 0) { b.vie -= dt; b.s.position.y += dt * .95; b.s.material.opacity = borne(b.vie / b.duree * 2.4); if (b.vie <= 0) b.s.visible = false; }
    },
    focus(id) {
      const l = parId.get(id); if (!l) return null; const { x, z } = l.poste.position;
      return { pos: new THREE.Vector3(x - 1.3, 3.3, z + 4.5), cible: new THREE.Vector3(x + .7, 2.15, z - .6) };
    },
    etiquettes(etat, cam) {
      return lapins.map(l => ({ id: 'agent:' + l.agent.id, p: l.etiquette, ok: cam.position.distanceTo(l.etiquette) > 9, titre: `${l.agent.nom} · ${sim.actif(l.agent.actif).nom}`, valeur: euros(l.agent.pnl), ton: ton(l.agent.pnl), couleur: C, petit: true }));
    }
  };
}
