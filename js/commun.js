import * as THREE from 'three';
export const hasard = g => () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const VERT = '#3df08a', ROUGE = '#ff5a5a';
export const nombre = (v, d = 2) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const euros = v => (v >= 0 ? '+' : '−') + nombre(Math.abs(v), Math.abs(v) < 1000 ? 2 : 0) + ' €';
export const ton = v => v >= 0 ? 'gain' : 'perte';
export function toile(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, x, t, w, h }; }
export function ecrit(x, s, px, py, taille, couleur, align = 'left', gras = 700) { x.font = `${gras} ${taille}px -apple-system,"Helvetica Neue",Arial,sans-serif`; x.fillStyle = couleur; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(s, px, py); }
// dessine le cours d'un actif dans un rectangle ; mode 'bougies' ou 'ligne'
export function cours(x, a, X, Y, W, H, { mode = 'bougies', n = 60, couleur, volumes = true } = {}) {
  const h = a.hist.slice(-n); if (!h.length) return; const hv = volumes ? H * .2 : 0, hp = H - hv - (volumes ? 6 : 0);
  let lo = Infinity, hi = -Infinity, vm = 1e-9; for (const b of h) { lo = Math.min(lo, b.l); hi = Math.max(hi, b.h); vm = Math.max(vm, b.v); }
  const e = (hi - lo) || 1, py = v => Y + hp - (v - lo) / e * hp, pas = W / n, tr = a.varPct >= 0 ? VERT : ROUGE, c = couleur || tr;
  x.strokeStyle = 'rgba(150,160,255,.12)'; x.lineWidth = 1; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(X, Y + hp * i / 3); x.lineTo(X + W, Y + hp * i / 3); x.stroke(); }
  if (mode === 'ligne') {
    x.beginPath(); h.forEach((b, i) => x[i ? 'lineTo' : 'moveTo'](X + i * W / (h.length - 1), py(b.c))); x.strokeStyle = c; x.lineWidth = Math.max(2, H / 70); x.lineJoin = 'round'; x.stroke();
    x.lineTo(X + W, Y + hp); x.lineTo(X, Y + hp); const g = x.createLinearGradient(0, Y, 0, Y + hp); g.addColorStop(0, c + '88'); g.addColorStop(1, c + '05'); x.fillStyle = g; x.fill();
  } else h.forEach((b, i) => { const k = b.c >= b.o ? VERT : ROUGE, px = X + i * pas; x.fillStyle = k; x.fillRect(px + pas * .44, py(b.h), Math.max(1, pas * .14), py(b.l) - py(b.h)); x.fillRect(px + pas * .14, Math.min(py(b.o), py(b.c)), pas * .72, Math.max(1.5, Math.abs(py(b.o) - py(b.c)))); });
  if (volumes) h.forEach((b, i) => { x.fillStyle = (b.c >= b.o ? VERT : ROUGE) + 'aa'; const k = b.v / vm * hv; x.fillRect(X + i * pas + pas * .14, Y + H - k, pas * .72, k); });
}
// immeubles instancies aux fenetres allumees
export const matImmeuble = (o = {}) => new THREE.ShaderMaterial({
  uniforms: { uBas: { value: new THREE.Color(o.bas || '#2b2b62') }, uHaut: { value: new THREE.Color(o.haut || '#6a5aa8') }, uFen: { value: new THREE.Color(o.fen || '#ffd9a0') }, uFen2: { value: new THREE.Color(o.fen2 || '#8fb4ff') }, uFog: { value: new THREE.Color(o.fog || '#1a1a48') }, uF: { value: new THREE.Vector2(o.f0 ?? 40, o.f1 ?? 130) }, uDens: { value: o.dens ?? .34 }, uPas: { value: new THREE.Vector2(...(o.pas || [.5, .62])) }, uT: { value: 0 } },
  vertexShader: `varying vec3 vP,vN,vS;varying float vD,vR;void main(){mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
  m=modelMatrix*instanceMatrix;
  #endif
  vS=vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz));vP=(position+.5)*vS;vN=normal;vR=fract(sin(dot(m[3].xz,vec2(12.98,78.23)))*43758.5);vec4 w=viewMatrix*m*vec4(position,1.);vD=-w.z;gl_Position=projectionMatrix*w;}`,
  fragmentShader: `uniform vec3 uBas,uHaut,uFen,uFen2,uFog;uniform vec2 uF,uPas;uniform float uDens,uT;varying vec3 vP,vN,vS;varying float vD,vR;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  void main(){float t=clamp(vP.y/max(vS.y,.01),0.,1.);vec3 c;if(abs(vN.y)>.5){c=mix(uBas,uHaut,.75)*(1.05+.25*vR);vec2 b=min(vP.xz,vS.xz-vP.xz);if(min(b.x,b.y)<.12)c*=1.35;}else{c=mix(uBas,uHaut,t*.35+.12*vR)*(abs(vN.x)>.5?.72:1.);vec2 q=vec2(abs(vN.x)>.5?vP.z:vP.x,vP.y)/uPas;vec2 i=floor(q),f=fract(q);float r=h(i+vR*91.+vN.xz*17.),aa=clamp(1.6-fwidth(q.x)*1.4,0.,1.);float w=step(.2,f.x)*step(f.x,.8)*step(.28,f.y)*step(f.y,.74)*step(q.y+.6,vS.y/uPas.y);float on=step(1.-uDens,r);vec3 l=mix(uFen,uFen2,step(.72,h(i.yx+vR*7.)))*(.55+.55*h(i+3.));l*=.92+.08*sin(uT*.6+r*60.);vec3 d=c*.62;c=mix(c,mix(d,l,on),w*mix(.45,1.,aa));}
  c=mix(c,uFog,smoothstep(uF.x,uF.y,vD));gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` });
export const boite = new THREE.BoxGeometry(1, 1, 1);
export function pose(parent, geo, mat, p, s, r) { const m = new THREE.Mesh(geo, mat); m.position.set(...p); if (s) Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s); if (r) m.rotation.set(...r); parent.add(m); return m; }
export const lueur = (c, i = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) });
export function ciel(scene, haut, bas) { const m = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color(haut) }, b: { value: new THREE.Color(bas) } }, vertexShader: 'varying float y;void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);y=p.y/p.w;gl_Position=p.xyww;}', fragmentShader: 'uniform vec3 a,b;varying float y;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(-1.,1.,y)),1.);\n#include <colorspace_fragment>\n}' })); m.renderOrder = -10; m.frustumCulled = false; scene.add(m); return m; }
