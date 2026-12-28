// "The ping-pong ball you cannot catch" — street-skit vertical short (1080x1920, 30 fps),
// deterministic: window.render(t). Low-poly, flat-shaded, bright saturated light.
// Stages: living room -> hallway -> stairs -> dog corner. Beat times come from
// build/voice_turbo.wav (narrate_turbo --wpm 335, re-timed by retime.py).
import * as THREE from 'three';

const W = 1080, H = 1920, FPS = 30, DUR = 46.50;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d8cdb8');
const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
scene.add(camera);
const faceFill = new THREE.PointLight('#fff2d8', .4, 9, 2); camera.add(faceFill); faceFill.position.set(0, 0, -1.2);

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const lin = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const mix = (a, b, k) => a + (b - a) * k;
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const mat = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .92, metalness: 0, ...extra });
const box = (w, h, d, c, extra = {}) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, extra));
const cyl = (r1, r2, h, c, seg = 8, extra = {}) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat(c, extra));
const ball = (r, c, det = 1, extra = {}) => new THREE.Mesh(new THREE.IcosahedronGeometry(r, det), mat(c, extra));
const shadow = m => { m.castShadow = true; m.receiveShadow = true; return m; };

const baseLight = () => {
  const g = new THREE.Group();
  const hemi = new THREE.HemisphereLight('#e8f4ff', '#b0a08a', 1.15); g.add(hemi);
  const key = new THREE.DirectionalLight('#fff2d8', 2.2); key.position.set(6, 12, 8); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
  g.add(key); g.userData.key = key;
  const rim = new THREE.DirectionalLight('#cfe0ff', .7); rim.position.set(-8, 6, -9); g.add(rim);
  return g;
};

// ---------- character factory ----------
function faceOn(head, skinDark) {
  const f = new THREE.Group(); head.add(f);
  // reference (Semigenius): small TALL rounded-rect eyes, centers ~16% of head width apart,
  // NO permanent brows; mouth is a tiny line at rest and opens to a rounded O.
  const eye = (x) => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(.048, .075, .05), new THREE.MeshStandardMaterial({ color: '#191512', roughness: .55 }));
    e.position.set(x, -.005, .275); f.add(e); return e;
  };
  const brow = (x, s) => { const b = shadow(box(.09, .025, .04, '#191512')); b.position.set(x, .07, .28); b.rotation.z = .12 * s; f.add(b); return b; };
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(.085, .028, .05), new THREE.MeshStandardMaterial({ color: '#191512', roughness: .55 }));
  mouth.position.set(0, -.175, .275); f.add(mouth);
  const nose = shadow(box(.10, .09, .09, skinDark)); nose.position.set(0, -.045, .305); f.add(nose);
  return { f, eyes: [eye(-.095), eye(.095)], brows: [brow(-.095, 1), brow(.095, -1)], mouth };
}
function guy(o = {}) {
  const skin = o.skin || '#eeb98d', skinDark = o.skinDark || '#d9a06e';
  const shirt = o.shirt || '#3b7dd8', pants = o.pants || '#2b3a55', hair = o.hair || '#754c28';
  const root = new THREE.Group();
  const parts = {};
  const hips = new THREE.Group(); hips.position.y = .96; root.add(hips); parts.hips = hips;
  const torso = shadow(new THREE.Mesh(new THREE.CylinderGeometry(.44, .30, .60, 4, 1), mat(shirt)));
  torso.rotation.y = Math.PI / 4; torso.position.y = .30; hips.add(torso); parts.torso = torso;
  const neck = shadow(box(.18, .30, .18, skin)); neck.position.y = .52; hips.add(neck);
  const headG = new THREE.Group(); headG.position.y = .92; hips.add(headG); parts.headG = headG;
  const head = shadow(new THREE.Mesh(new THREE.IcosahedronGeometry(.30, 1), mat(skin)));
  head.scale.set(.98, 1.15, .92); headG.add(head); parts.headMesh = head;
  headG.scale.setScalar(.70);   // reference head ≈ 1/5 of standing height (measured 16-22%)
  const face = faceOn(head, skinDark);
  // bowl cap: shell hugs the skull, straight fringe across the forehead, no bun
  const hairTop = shadow(new THREE.Mesh(new THREE.IcosahedronGeometry(.31, 1), mat(hair)));
  hairTop.scale.set(1.03, .62, .985); hairTop.position.y = .185; hairTop.position.z = .01; headG.add(hairTop);
  const fringe = shadow(box(.5, .06, .07, hair)); fringe.position.set(0, .155, .21); fringe.rotation.x = -.08; headG.add(fringe);
  const sideL = shadow(box(.04, .15, .15, hair)); sideL.position.set(-.255, .12, -.03); headG.add(sideL);
  const sideR = sideL.clone(); sideR.position.x = .255; headG.add(sideR);
  const back = shadow(box(.46, .24, .07, hair)); back.position.set(0, .14, -.24); headG.add(back);
  const arm = (side) => {
    const sh = new THREE.Group(); sh.position.set(.34 * side, .52, 0); hips.add(sh);
    const sleeve = shadow(box(.155, .19, .155, shirt)); sleeve.position.y = -.09; sh.add(sleeve);   // hem at mid-bicep
    const up = shadow(box(.13, .2, .13, skin)); up.position.y = -.25; sh.add(up);
    const el = new THREE.Group(); el.position.y = -.36; sh.add(el);
    const fo = shadow(box(.12, .32, .12, skin)); fo.position.y = -.13; el.add(fo);
    const hand = shadow(ball(.095, skin, 0)); hand.position.y = -.33; el.add(hand);
    return { sh, el };
  };
  parts.armL = arm(-1); parts.armR = arm(1);
  const leg = (side) => {
    const hp = new THREE.Group(); hp.position.set(.14 * side, -.02, 0); hips.add(hp);
    const th = shadow(box(.17, .40, .17, pants)); th.position.y = -.18; hp.add(th);
    const kn = new THREE.Group(); kn.position.y = -.40; hp.add(kn);
    const sh = shadow(box(.15, .38, .15, pants)); sh.position.y = -.16; kn.add(sh);
    const shoe = shadow(box(.17, .12, .30, o.shoes || '#f5f5f2')); shoe.position.set(0, -.38, .06); kn.add(shoe);
    return { hp, kn };
  };
  parts.legL = leg(-1); parts.legR = leg(1);
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { root, parts, face };
}
const resetPose = g => {
  const p = g.parts;
  p.armL.sh.rotation.set(0, 0, .12); p.armL.el.rotation.set(0, 0, 0);
  p.armR.sh.rotation.set(0, 0, -.12); p.armR.el.rotation.set(0, 0, 0);
  p.legL.hp.rotation.set(0, 0, 0); p.legL.kn.rotation.set(0, 0, 0);
  p.legR.hp.rotation.set(0, 0, 0); p.legR.kn.rotation.set(0, 0, 0);
  p.headG.rotation.set(0, 0, 0); p.hips.rotation.set(0, 0, 0); p.hips.position.y = .96;
  p.torso.rotation.set(0, 0, 0);
  g.face.brows[0].rotation.z = .1; g.face.brows[1].rotation.z = -.1;
  g.face.brows.forEach(b => { b.position.y = .07; b.scale.y = 1; b.visible = false; });
  g.face.mouth.scale.set(1, 1, 1);
  g.root.rotation.z = 0;
};
function walkCycle(g, t, sp = 8) {
  const p = g.parts, s = Math.sin(t * sp), c = Math.cos(t * sp);
  p.legL.hp.rotation.x = s * .7; p.legR.hp.rotation.x = -s * .7;
  p.legL.kn.rotation.x = Math.max(0, -c) * .8; p.legR.kn.rotation.x = Math.max(0, c) * .8;
  p.armL.sh.rotation.x = -s * .8; p.armR.sh.rotation.x = s * .8;
  p.hips.position.y = .96 + Math.abs(c) * .05;
}

// ---------- gag prop: googly-eyed ping-pong ball ----------
function pball(s = 1) {
  const g = new THREE.Group();
  const b = shadow(ball(.10, '#ff8c1a', 1)); g.add(b);
  const eye = (x) => {
    const w = ball(.035, '#ffffff', 0); w.position.set(x, .05, .085); g.add(w);
    const p = ball(.016, '#141414', 0); p.position.set(x + .006, .05, .115); g.add(p);
  };
  eye(-.032); eye(.032);
  g.scale.setScalar(s);
  return g;
}

// ---------- shoebox (hole in the bottom) ----------
function shoebox(c = '#e8618c') {
  const g = new THREE.Group();
  const wall = (w, h, d, x, y, z) => { const m = shadow(box(w, h, d, c)); m.position.set(x, y, z); g.add(m); return m; };
  wall(1.0, .5, .05, 0, .25, .35); wall(1.0, .5, .05, 0, .25, -.35);
  wall(.05, .5, .75, -.5, .25, 0); wall(.05, .5, .75, .5, .25, 0);
  const bot = shadow(box(.95, .04, .68, '#a83458')); bot.position.y = .02; g.add(bot);
  const hole = cyl(.13, .13, .05, '#170d16', 10); hole.position.y = .015; g.add(hole);  // THE hole
  const label = box(.42, .3, .02, '#fff'); label.position.set(-.2, .28, .375); g.add(label);
  const stripe = box(.42, .07, .025, '#4a90d9'); stripe.position.set(-.2, .2, .375); g.add(stripe);
  const lid = new THREE.Group(); lid.position.y = .52; g.add(lid);
  const ld = shadow(box(1.08, .07, .8, '#d14f7d')); lid.add(ld);
  g.userData.lid = lid;
  return g;
}

// ---------- the dog ----------
function dogBuild() {
  const fur = '#a9743c', furD = '#8f5f30', cream = '#e6cfa3';
  const root = new THREE.Group(); const parts = {};
  const haunchL = shadow(ball(.20, fur)); haunchL.position.set(-.15, .26, -.22); haunchL.scale.set(1, 1.25, 1.15); root.add(haunchL);
  const haunchR = haunchL.clone(); haunchR.position.x = .15; root.add(haunchR);
  const chest = shadow(box(.40, .38, .55, fur)); chest.position.set(0, .55, .05); chest.rotation.x = .22; root.add(chest);
  const belly = shadow(box(.34, .18, .45, cream)); belly.position.set(0, .40, .10); belly.rotation.x = .22; root.add(belly);
  const legF = (x) => { const l = shadow(box(.10, .46, .10, fur)); l.position.set(x, .23, .30); root.add(l); const p = shadow(box(.12, .08, .16, cream)); p.position.set(x, .04, .34); root.add(p); };
  legF(-.14); legF(.14);
  const paws = (x) => { const l = shadow(box(.12, .30, .13, fur)); l.position.set(x, .15, -.30); root.add(l); const p = shadow(box(.14, .08, .16, cream)); p.position.set(x, .04, -.34); root.add(p); };
  paws(-.18); paws(.18);
  const collar = shadow(cyl(.17, .19, .07, '#c0392b', 10)); collar.rotation.x = Math.PI / 2; collar.position.set(0, .76, .24); root.add(collar);
  const tag = ball(.04, '#f1c40f', 0); tag.position.set(0, .70, .30); root.add(tag);
  const headG = new THREE.Group(); headG.position.set(0, .88, .30); root.add(headG); parts.headG = headG;
  const head = shadow(ball(.21, fur, 1)); head.scale.set(1, .95, 1); headG.add(head);
  const snout = shadow(box(.17, .13, .20, cream)); snout.position.set(0, -.05, .22); headG.add(snout);
  const nose = shadow(ball(.05, '#232323', 0)); nose.position.set(0, -.01, .33); headG.add(nose);
  const eye = (x) => { const w = ball(.055, '#ffffff', 0); w.position.set(x, .07, .17); headG.add(w); const p = ball(.026, '#141414', 0); p.position.set(x, .07, .215); headG.add(p); };
  eye(-.09); eye(.09);
  const brow = (x) => { const b = box(.09, .03, .03, furD); b.position.set(x, .14, .19); headG.add(b); };
  brow(-.09); brow(.09);
  const ear = (x) => { const e = shadow(box(.08, .24, .05, furD)); e.position.set(x * .19, .18, -.02); e.rotation.z = x * .5; headG.add(e); };
  ear(-1); ear(1);
  const tongue = box(.08, .17, .025, '#e86a8a'); tongue.position.set(0, -.16, .24); tongue.rotation.x = .25; headG.add(tongue);
  const tail = new THREE.Group(); tail.position.set(0, .62, -.42); root.add(tail); parts.tail = tail;
  const t1 = shadow(box(.07, .07, .30, fur)); t1.position.z = -.15; tail.add(t1);
  const t2 = ball(.06, cream, 0); t2.position.z = -.32; tail.add(t2);
  tail.rotation.x = -.6;
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { root, parts };
}

// ---------- STAGES ----------
const STAGES = {};
function stage(name, build) { const g = new THREE.Group(); g.visible = false; scene.add(g); g.userData.lights = baseLight(); g.add(g.userData.lights); build(g); STAGES[name] = g; return g; }

// --- living room ---
stage('living', g => {
  const fl = box(16, .2, 14, '#c89b62'); fl.position.y = -.1; fl.receiveShadow = true; g.add(fl);
  const rug = cyl(2.8, 2.8, .06, '#4f9db8', 12); rug.position.set(0, .02, .6); rug.receiveShadow = true; g.add(rug);
  const rug2 = cyl(1.9, 1.9, .07, '#6fb4cc', 12); rug2.position.set(0, .03, .6); g.add(rug2);
  const wallB = box(16, 9, .3, '#e8d9b8'); wallB.position.set(0, 4.5, -7); wallB.receiveShadow = true;
  {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c2 = cv.getContext('2d');
    c2.fillStyle = '#c9a86a'; c2.fillRect(0, 0, 256, 256);
    c2.fillStyle = '#8a6838';
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const x = i * 32 + (j % 2 ? 16 : 0), y = j * 32;
      c2.beginPath(); c2.moveTo(x + 16, y + 4); c2.lineTo(x + 27, y + 16); c2.lineTo(x + 16, y + 28); c2.lineTo(x + 5, y + 16); c2.closePath(); c2.fill();
    }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(10, 6);
    wallB.material = new THREE.MeshStandardMaterial({ map: tx, flatShading: true, roughness: .92 });
  } g.add(wallB);
  const wallL = box(.3, 9, 14, '#e7d9c2'); wallL.position.set(-8, 4.5, 0); g.add(wallL);
  const wallR = box(.3, 9, 14, '#efe3cf'); wallR.position.set(8, 4.5, 0); g.add(wallR);
  const win = new THREE.Group(); win.position.set(-4.6, 2.9, -6.8); g.add(win);
  win.add(box(2.6, 2.4, .1, '#9fd3ea'));
  win.add(box(.12, 2.4, .12, '#fff')); win.add(box(2.6, .12, .12, '#fff'));
  const sun = ball(.5, '#ffd95e', 1); sun.position.set(.6, .4, -.4); win.add(sun);
  // couch
  const couch = new THREE.Group(); couch.position.set(0, 0, -4.6); g.add(couch);
  couch.add(shadow(box(3.2, .55, 1.2, '#c9564a'))).children;
  couch.children[0].position.y = .35;
  const cb = shadow(box(3.2, .95, .3, '#b04a40')); cb.position.set(0, .75, -.62); couch.add(cb);
  const ca = (x) => { const a = shadow(box(.3, .85, 1.2, '#b04a40')); a.position.set(x, .5, 0); couch.add(a); };
  ca(-1.55); ca(1.55);
  [[-.9, '#e8b45f'], [0, '#8a5a9a'], [.9, '#47a86b']].forEach(([x, c]) => { const p = shadow(box(.7, .55, .2, c)); p.position.set(x, .85, -.35); p.rotation.z = hash3(x, 1, 2) * .3 - .15; couch.add(p); });
  // coffee table
  const ct = new THREE.Group(); ct.position.set(0, 0, -2.4); g.add(ct);
  ct.add(shadow(box(1.9, .1, .9, '#a8794c')));
  [[-.8, -.35], [.8, -.35], [-.8, .35], [.8, .35]].forEach(([x, z]) => { const l = shadow(box(.1, .5, .1, '#8a6238')); l.position.set(x, -.3, z); ct.add(l); });
  const mug = cyl(.08, .07, .16, '#e74c3c'); mug.position.set(.6, .18, .1); ct.add(mug);
  const mag = box(.5, .03, .35, '#f2c230'); mag.position.set(-.4, .08, 0); mag.rotation.y = .3; ct.add(mag);
  // TV
  const tvs = new THREE.Group(); tvs.position.set(0, 0, -6.3); g.add(tvs);
  tvs.add(shadow(box(2.6, .5, .9, '#4a4a52'))).children;
  tvs.children[0].position.y = .25;
  const tv = shadow(box(2.8, 1.7, .15, '#14181e')); tv.position.set(0, 1.4, -.1); tvs.add(tv);
  const tvScr = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.4), new THREE.MeshBasicMaterial({ color: '#7ec8e3' })); tvScr.position.set(0, 1.4, -.015); tvs.add(tvScr);
  // bookshelf
  const bs = new THREE.Group(); bs.position.set(-6.8, 0, -5.2); g.add(bs);
  const bsB = shadow(box(2.4, 3.2, .7, '#8a6238')); bsB.position.y = 1.6; bs.add(bsB);
  for (let s = 0; s < 3; s++) { const sh = box(2.1, .07, .55, '#a8794c'); sh.position.set(0, .8 + s * .95, .1); bs.add(sh); for (let i = 0; i < 7; i++) { const b = box(.2, .5, .3, ['#c9564a', '#3b7dd8', '#e8b45f', '#47a86b', '#8a5a9a', '#f2c230', '#e67e22'][Math.floor(hash3(s, i, 1) * 7)]); b.position.set(-.9 + i * .27, 1.1 + s * .95, .1); b.rotation.y = hash3(s, i, 2) * .2; bs.add(b); } }
  // posters + shelf + lamp + plant + toys
  const po = (x, y, c, rz) => { const p = box(1.0, 1.4, .06, c); p.position.set(x, y, -6.82); if (rz) p.rotation.z = rz; g.add(p); };
  po(3.4, 3.4, '#e8b45f'); po(5.2, 3.2, '#9b59b6', .06); po(6.6, 3.5, '#47a86b', -.05);
  const shelf = box(2.2, .1, .55, '#a8794c'); shelf.position.set(5.4, 2.0, -6.7); g.add(shelf);
  for (let i = 0; i < 5; i++) { const t = cyl(.07, .06, .26, ['#47a86b', '#e8b45f', '#c9564a', '#3b7dd8', '#8a5a9a'][i], 8); t.position.set(4.6 + i * .4, 2.2, -6.7); g.add(t); }
  const lamp = new THREE.Group(); lamp.position.set(6.6, 0, -3.2); g.add(lamp);
  lamp.add(shadow(cyl(.05, .4, 1.4, '#444a52', 6)));
  const shd = cyl(.35, .5, .5, '#f2c230', 8); shd.position.y = 1.55; lamp.add(shd);
  const plant = new THREE.Group(); plant.position.set(-6.8, 0, 2.4); g.add(plant);
  plant.add(shadow(cyl(.24, .18, .45, '#c9564a', 8)));
  for (let i = 0; i < 5; i++) { const lf = ball(.17, '#47a86b', 0); lf.scale.set(1, .5, 1); lf.position.set(Math.sin(i * 2.2) * .22, .6 + i * .13, Math.cos(i * 2.2) * .22); plant.add(lf); }
  for (let i = 0; i < 7; i++) { const ty = box(.22, .12, .22, ['#c9564a', '#3b7dd8', '#f1c40f', '#47a86b'][i % 4]); ty.position.set(-2.5 + hash3(i, 4, 4) * 5.5, .06, -.2 + hash3(i, 5, 5) * 3.2); ty.rotation.y = hash3(i, 6, 6) * 3; g.add(ty); }
  const ceil = box(16, .2, 14, '#f4efe4'); ceil.position.y = 4.55; g.add(ceil);
  const cl = new THREE.Group(); cl.position.set(0, 4.6, 0); g.add(cl);
  cl.add(cyl(.02, .02, .8, '#444a52', 6));
  const shd2 = cyl(.45, .65, .5, '#e8b45f', 8); shd2.position.y = -.5; cl.add(shd2);
  const bulb = new THREE.PointLight('#ffe8b0', .7, 14, 2); bulb.position.y = -.8; cl.add(bulb);
  const gl = glowSprite('#ffdf8a', 2.2); gl.position.set(0, 4.0, 0); g.add(gl);
  const st = steamPlume(5); st.position.set(0, .25, -2.0); g.add(st); g.userData.steam = st;
});

// --- hallway (runner rug, doors, console; opens toward the stairs) ---
stage('hall', g => {
  const fl = box(8, .2, 16, '#d8c49a'); fl.position.y = -.1; fl.receiveShadow = true; g.add(fl);
  const wallL = box(.3, 9, 16, '#efe6d2'); wallL.position.set(-4, 4.5, 0); g.add(wallL);
  const wallR = box(.3, 9, 16, '#e9dfc8'); wallR.position.set(4, 4.5, 0); g.add(wallR);
  const wallEnd = box(8, 9, .3, '#efe6d2'); wallEnd.position.set(0, 4.5, -8); g.add(wallEnd);
  // striped runner
  const run = box(1.6, .04, 14, '#c9564a'); run.position.set(0, .02, .5); run.receiveShadow = true; g.add(run);
  for (let i = 0; i < 9; i++) { const st = box(1.6, .045, .5, '#e8b45f'); st.position.set(0, .025, -6 + i * 1.5); g.add(st); }
  // doors
  const door = (x, z, ry) => { const d = new THREE.Group(); d.position.set(x, 0, z); d.rotation.y = ry || 0; g.add(d); const dd = shadow(box(.1, 2.6, 1.3, '#8a6238')); dd.position.y = 1.3; d.add(dd); const kn = ball(.06, '#f1c40f', 0); kn.position.set(-.12, 1.25, .4); d.add(kn); };
  door(-3.9, -2, Math.PI / 2); door(3.9, .8, -Math.PI / 2); door(-3.9, 3.4, Math.PI / 2);
  // framed photos
  for (let i = 0; i < 4; i++) { const f = box(.7, .9, .05, i % 2 ? '#8a6238' : '#4a4a52'); f.position.set(3.82, 2.6, -4.5 + i * 2.2); g.add(f); const p = box(.5, .7, .06, ['#9fd3ea', '#e8b45f', '#47a86b', '#c9564a'][i]); p.position.set(3.83, 2.6, -4.5 + i * 2.2); g.add(p); }
  // console table with keys + vase
  const con = new THREE.Group(); con.position.set(-3.4, 0, 1.4); g.add(con);
  con.add(shadow(box(.8, .08, 1.8, '#a8794c')));
  [[-.3, -.7], [.3, -.7], [-.3, .7], [.3, .7]].forEach(([x, z]) => { const l = shadow(box(.07, .75, .07, '#8a6238')); l.position.set(x, -.42, z); con.add(l); });
  const vase = cyl(.12, .16, .45, '#4f9db8', 8); vase.position.set(0, .55, -.5); con.add(vase);
  for (let i = 0; i < 3; i++) { const fl2 = ball(.09, ['#e8618c', '#f1c40f', '#fff'][i], 0); fl2.position.set(Math.sin(i * 2) * .1, .85 + i * .08, -.5 + Math.cos(i * 2) * .1); con.add(fl2); }
  const keys = box(.14, .03, .2, '#f1c40f'); keys.position.set(0, .11, .5); keys.rotation.y = .7; con.add(keys);
  // coat rack
  const rack = new THREE.Group(); rack.position.set(-3.4, 0, -4.6); g.add(rack);
  rack.add(shadow(cyl(.05, .18, 1.8, '#8a6238', 6)));
  const coat = shadow(box(.5, .9, .2, '#4f7fb0')); coat.position.set(.2, 1.25, 0); rack.add(coat);
  const hat = cyl(.22, .26, .22, '#c9564a', 8); hat.position.set(-.15, 1.85, 0); rack.add(hat);
  const ceil = box(8, .2, 16, '#f4efe4'); ceil.position.y = 4.55; g.add(ceil);
  // ceiling lamps
  [3, -3].forEach(z => { const cl = new THREE.Group(); cl.position.set(0, 4.6, z); g.add(cl); cl.add(cyl(.02, .02, .7, '#444a52', 6)); const shd = cyl(.35, .5, .45, '#e8b45f', 8); shd.position.y = -.45; cl.add(shd); const bl = new THREE.PointLight('#ffe8b0', .55, 10, 2); bl.position.y = -.7; cl.add(bl); });
  // stair opening glow at the far end (leads to the stairs set)
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.2), new THREE.MeshBasicMaterial({ color: '#fdf3d8' })); glow.position.set(1.6, 1.6, -7.85); g.add(glow);
});

// --- stairs landing ---
stage('stairs', g => {
  const fl = box(10, .2, 10, '#d8c49a'); fl.position.y = -.1; fl.receiveShadow = true; g.add(fl);
  const wallB = box(10, 9, .3, '#efe6d2'); wallB.position.set(0, 4.5, -5); g.add(wallB);
  const wallL = box(.3, 9, 10, '#e9dfc8'); wallL.position.set(-5, 4.5, 0); g.add(wallL);
  const wallR = box(.3, 9, 10, '#efe6d2'); wallR.position.set(5, 4.5, 0); g.add(wallR);
  // staircase ascending to the right along the back wall
  for (let i = 0; i < 8; i++) {
    const st = shadow(box(1.0, .38, 3.0, i % 2 ? '#b99a68' : '#c8a878')); st.position.set(2.0 + i * 1.0, .19 + i * .38, -3.2); g.add(st);
    const carp = box(.95, .06, 2.6, '#c9564a'); carp.position.set(2.0 + i * 1.0, .41 + i * .38, -3.2); g.add(carp);
  }
  // banister
  const post = (x, h) => { const p = shadow(box(.12, h, .12, '#8a6238')); p.position.set(x, h / 2, -1.9); g.add(p); };
  post(2.2, 1.1); post(4.6, 1.85); post(7.0, 2.6);
  const rail = shadow(box(5.4, .12, .16, '#a8794c')); rail.position.set(4.6, 2.85, -1.9); rail.rotation.z = Math.atan2(.78, 4.8) * 1.0; g.add(rail);
  for (let i = 0; i < 9; i++) { const b = shadow(box(.07, .8, .07, '#8a6238')); b.position.set(2.4 + i * .55, .55 + i * .09, -1.9); g.add(b); }
  // window with sun on the left wall
  const win = new THREE.Group(); win.position.set(-4.8, 2.9, 1.0); win.rotation.y = Math.PI / 2; g.add(win);
  win.add(box(2.4, 2.2, .1, '#9fd3ea'));
  win.add(box(.12, 2.2, .12, '#fff')); win.add(box(2.4, .12, .12, '#fff'));
  const sun = ball(.45, '#ffd95e', 1); sun.position.set(.5, .3, -.4); win.add(sun);
  // photos, plant, console
  for (let i = 0; i < 3; i++) { const f = box(.6, .8, .05, '#4a4a52'); f.position.set(-1.5 + i * 1.3, 3.1, -4.82); g.add(f); const p = box(.42, .6, .06, ['#9fd3ea', '#e8b45f', '#e8618c'][i]); p.position.set(-1.5 + i * 1.3, 3.1, -4.8); g.add(p); }
  const plant = new THREE.Group(); plant.position.set(-4.2, 0, -3.6); g.add(plant);
  plant.add(shadow(cyl(.22, .16, .4, '#c9564a', 8)));
  for (let i = 0; i < 5; i++) { const lf = ball(.16, '#47a86b', 0); lf.scale.set(1, .5, 1); lf.position.set(Math.sin(i * 2.2) * .2, .55 + i * .12, Math.cos(i * 2.2) * .2); plant.add(lf); }
  const sidet = shadow(box(1.4, .9, .8, '#a8794c')); sidet.position.set(-4.2, .45, 3.2); g.add(sidet);
  const lamp = new THREE.Group(); lamp.position.set(-4.2, .9, 3.2); g.add(lamp);
  lamp.add(shadow(cyl(.04, .3, 1.1, '#444a52', 6)));
  const shd = cyl(.3, .42, .42, '#f2c230', 8); shd.position.y = 1.25; lamp.add(shd);
  const ceil = box(10, .2, 10, '#f4efe4'); ceil.position.y = 4.55; g.add(ceil);
  const cl = new THREE.Group(); cl.position.set(0, 4.6, 1); g.add(cl);
  cl.add(cyl(.02, .02, .7, '#444a52', 6));
  const shd2 = cyl(.4, .58, .45, '#e8b45f', 8); shd2.position.y = -.45; cl.add(shd2);
  const bulb = new THREE.PointLight('#ffe8b0', .6, 12, 2); bulb.position.y = -.7; cl.add(bulb);
});

// --- dog corner (kitchen nook: bed, water bowl, food, toys) ---
const dogProps = {};
stage('dogzone', g => {
  const fl = box(12, .2, 12, '#d8d3c6'); fl.position.y = -.1; fl.receiveShadow = true; g.add(fl);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) { const t = box(1.5, .02, 1.5, '#cfc8b8'); t.position.set(-4.5 + i * 1.5, .012, -4.5 + j * 1.5); t.receiveShadow = true; g.add(t); }
  const wallB = box(12, 9, .3, '#f4ead6'); wallB.position.set(0, 4.5, -6); g.add(wallB);
  const wallL = box(.3, 9, 12, '#eedfc8'); wallL.position.set(-6, 4.5, 0); g.add(wallL);
  const wallR = box(.3, 9, 12, '#f4ead6'); wallR.position.set(6, 4.5, 0); g.add(wallR);
  // cabinets + counter
  const counter = new THREE.Group(); counter.position.set(-1.5, 0, -5.3); g.add(counter);
  const cbody = shadow(box(7, .9, 1.4, '#8a97a8')); cbody.position.y = .45; counter.add(cbody);
  const top = box(7.2, .12, 1.5, '#f2f2ee'); top.position.y = .95; counter.add(top);
  for (let i = 0; i < 5; i++) { const c = box(1.3, .8, .08, i % 2 ? '#4f9db8' : '#5fb0c9'); c.position.set(-2.9 + i * 1.45, .45, -.75); counter.add(c); }
  for (let i = 0; i < 4; i++) { const c = shadow(box(1.4, 1.1, .8, i % 2 ? '#5fb0c9' : '#4f9db8')); c.position.set(-2.6 + i * 1.75, 3.35, -5.6); g.add(c); }
  for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { const t = box(.85, .85, .04, j % 2 ? '#cfe3da' : '#dff0e8'); t.position.set(-5.2 + i * 1.0, 1.0 + j * .95, -5.78); g.add(t); }
  // dog bed
  const bed = new THREE.Group(); bed.position.set(2.6, 0, -3.6); g.add(bed); dogProps.bed = bed;
  const brim = cyl(1.05, 1.05, .3, '#4f7fb0', 12); brim.position.y = .15; bed.add(brim);
  const bcush = cyl(.85, .85, .18, '#e8b45f', 12); bcush.position.y = .28; bed.add(bcush);
  // THE water bowl
  const bowl = new THREE.Group(); bowl.position.set(.2, 0, -1.2); g.add(bowl); dogProps.bowl = bowl;
  const bouter = cyl(.42, .32, .22, '#4a90d9', 12); bouter.position.y = .11; bowl.add(bouter);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .04, 12), new THREE.MeshStandardMaterial({ color: '#9fd3ea', flatShading: true, roughness: .3, transparent: true, opacity: .9 })); water.position.y = .19; bowl.add(water); dogProps.water = water;
  // food bowl + bag
  const fb = cyl(.34, .26, .18, '#e8618c', 10); fb.position.set(-1.4, .09, -1.2); g.add(fb);
  for (let i = 0; i < 5; i++) { const k = ball(.07, '#8a5a3a', 0); k.scale.y = .6; k.position.set(-1.4 + hash3(i, 1, 1) * .3 - .15, .19, -1.2 + hash3(i, 2, 2) * .3 - .15); g.add(k); }
  const bag = shadow(box(.9, 1.3, .5, '#e67e22')); bag.position.set(-4.6, .65, -1.6); bag.rotation.y = .3; g.add(bag);
  const bagP = box(.6, .5, .03, '#f2c230'); bagP.position.set(-4.6, .75, -1.33); bagP.rotation.y = .3; g.add(bagP);
  // leash hooks + scattered toys + bone
  const board = box(1.2, .5, .05, '#a8794c'); board.position.set(3.2, 2.6, -5.7); g.add(board);
  for (let i = 0; i < 2; i++) { const h = cyl(.03, .03, .18, '#8a97a8', 6); h.rotation.x = Math.PI / 2; h.position.set(2.9 + i * .6, 2.6, -5.6); g.add(h); const ls = box(.08, 1.3, .03, ['#c9564a', '#3b7dd8'][i]); ls.position.set(2.9 + i * .6, 1.9, -5.6); g.add(ls); }
  const bone = new THREE.Group(); bone.position.set(3.4, .1, 1.2); bone.rotation.y = .7; g.add(bone);
  bone.add(box(.5, .09, .09, '#f2f2ee'));
  [[-.25], [.25]].forEach(([x]) => { const k1 = ball(.08, '#f2f2ee', 0); k1.position.x = x; bone.add(k1); const k2 = ball(.08, '#f2f2ee', 0); k2.position.set(x, 0, 0); bone.add(k2); });
  for (let i = 0; i < 5; i++) { const ty = box(.24, .14, .24, ['#c9564a', '#3b7dd8', '#f1c40f', '#47a86b', '#9b59b6'][i]); ty.position.set(1.2 + hash3(i, 3, 3) * 2.4, .07, -.4 + hash3(i, 4, 4) * 2.2); ty.rotation.y = hash3(i, 5, 5) * 3; g.add(ty); }
  // window + lamp
  const win = new THREE.Group(); win.position.set(3.6, 2.9, -5.8); g.add(win);
  win.add(box(2.2, 2.2, .1, '#9fd3ea'));
  win.add(box(.12, 2.2, .12, '#fff')); win.add(box(2.2, .12, .12, '#fff'));
  const sun = ball(.45, '#ffd95e', 1); sun.position.set(.5, .3, -.4); win.add(sun);
  const ceil = box(12, .2, 12, '#f4efe4'); ceil.position.y = 4.55; g.add(ceil);
  const cl = new THREE.Group(); cl.position.set(0, 4.6, -1); g.add(cl);
  cl.add(cyl(.02, .02, .7, '#444a52', 6));
  const shd2 = cyl(.4, .58, .45, '#e8b45f', 8); shd2.position.y = -.45; cl.add(shd2);
  const bulb = new THREE.PointLight('#ffe8b0', .6, 12, 2); bulb.position.y = -.7; cl.add(bulb);
});

// ---------- RIGS ----------
const hero = guy({}); scene.add(hero.root); hero.root.visible = false;
const dog = dogBuild(); scene.add(dog.root); dog.root.visible = false;
const bb = pball(1.15); scene.add(bb); bb.visible = false;
const boxP = shoebox(); scene.add(boxP); boxP.visible = false;
// splash crown + droplets for the water-bowl landing
const splash = new THREE.Group();
const crown = new THREE.Mesh(new THREE.CylinderGeometry(.3, .18, .3, 10, 1, true), new THREE.MeshStandardMaterial({ color: '#cfe9f7', flatShading: true, transparent: true, opacity: .85, side: THREE.DoubleSide }));
splash.add(crown);
const drops = [];
for (let i = 0; i < 6; i++) { const d = ball(.045, '#cfe9f7', 0); splash.add(d); drops.push(d); }
splash.visible = false; scene.add(splash);
// dust puff for the box slam
const puff = new THREE.Group();
for (let i = 0; i < 5; i++) { const p = ball(.14 + hash3(i, 1, 1) * .1, '#efe6d2', 0); p.material.transparent = true; puff.add(p); }
puff.visible = false; scene.add(puff);

const BALL_EYE = () => { bb.lookAt(camera.position); };
function glowSprite(color = '#ffd76a', s = 1) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c2 = cv.getContext('2d');
  const gr = c2.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(255,200,80,0)');
  c2.fillStyle = gr; c2.fillRect(0, 0, 128, 128);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: .8, depthWrite: false }));
  sp.scale.setScalar(s);
  return sp;
}
function steamPlume(n = 5) {
  const g = new THREE.Group(); g.userData.puffs = [];
  for (let i = 0; i < n; i++) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c2 = cv.getContext('2d');
    const gr = c2.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c2.fillStyle = gr; c2.fillRect(0, 0, 64, 64);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
    sp.userData.o = i / n; g.add(sp); g.userData.puffs.push(sp);
  }
  return g;
}
function animateSteam(g, t, h = 1.6) {
  g.userData.puffs.forEach(sp => {
    const k = ((t * .35 + sp.userData.o) % 1);
    sp.position.set(Math.sin(k * 9 + sp.userData.o * 7) * .12, k * h, Math.cos(k * 7) * .08);
    sp.scale.setScalar(.25 + k * .8); sp.material.opacity = .55 * (1 - k);
  });
}

// ---------- SHOTS ----------
const SHOTS = [
  // line1 0.00-2.69 hook: the ball will not stay still
  [0.00, 'living', (u, t) => {
    place(hero, -.6, 1.2); face(hero, .4, -1.4);
    hero.parts.armR.sh.rotation.x = -1.5; hero.parts.armR.sh.rotation.z = -.6; hero.parts.armR.el.rotation.x = -.4;
    hero.parts.armL.sh.rotation.x = -1.1; hero.parts.armL.sh.rotation.z = .7;
    hero.parts.headG.rotation.x = -.15;
    bb.visible = true; bb.position.set(.5, .8 + Math.sin(t * 16) * .35, -.9); BALL_EYE();
    cam([5.7, 1.5, 3.1], [-.05, 1.0, -.15], 50, u, .1);
  }],
  [0.90, 'living', (u, t) => {
    hideAllRigs();
    const k = (t * 5.5) % 1;
    bb.visible = true; bb.position.set(.4, .12 + 4 * .4 * k * (1 - k) * .8, -.6); BALL_EYE();
    cam([1.1, .55, .3], [.4, .32, -.6], 30, u, .06);
  }],
  [1.70, 'living', (u, t) => {
    place(hero, mix(-.9, -.2, u), mix(1.6, .8, u)); face(hero, 1.2, -1.2);
    prone(hero, Math.min(1, u * 2));
    browFurrow(hero, 1.2); mouthBig(hero, 1.2);
    bb.visible = true; bb.position.set(1.2, .2 + Math.abs(Math.sin(t * 13)) * .25, -1.6); BALL_EYE();
    cam([6.8, 1.2, 3.6], [.33, .6, -.2], 50, u, .1);
  }],
  // line2 2.69-4.80 throw: floor -> BOING -> ceiling
  [2.69, 'living', (u, t) => {
    place(hero, -.2, 1.0); face(hero, .5, -1.8); stand(hero);
    hero.parts.armR.sh.rotation.x = -2.4; hero.parts.armR.el.rotation.x = -.3;
    hero.parts.headG.rotation.x = -.2;
    bb.visible = true; bb.position.set(.18, 1.6, -1.15);
    cam([0.7, 1.5, -2.3], [-.2, 1.15, 1.0], 44, u, .1);
  }],
  [3.29, 'living', (u, t) => {
    place(hero, -.2, 1.0); face(hero, .5, -1.8); stand(hero);
    hero.parts.armR.sh.rotation.x = .6; hero.parts.armR.el.rotation.x = -.2;
    hero.parts.torso.rotation.x = -.25;
    bb.visible = true; bb.position.set(.4, .22, -1.5);
    shake(.4, t - 3.5);
    cam([3.9, .85, 4.9], [.1, .5, -.25], 46, u, .1);
  }],
  [4.10, 'living', (u, t) => {
    hideAllRigs();
    const k = ease(u);
    bb.visible = true; bb.position.set(mix(.4, -.2, k), mix(.3, 4.1, k), mix(-1.5, -2.6, k)); BALL_EYE();
    cam([1.6, 1.6, .9], [mix(.4, -.2, ease(u)), mix(.3, 4.0, ease(u)), mix(-1.5, -2.5, ease(u))], 46, u, .05);
  }],
  // line3 5.20-6.91 it bounces off your hand
  [5.20, 'living', (u, t) => {
    place(hero, -.2, .4); face(hero, -.1, -2.4); stand(hero);
    hero.parts.armL.sh.rotation.x = -2.9; hero.parts.armR.sh.rotation.x = -2.9;
    hero.parts.headG.rotation.x = -.5;
    const k = ease(Math.min(1, u * 1.8));
    bb.visible = true; bb.position.set(-.15, mix(3.2, 2.35, k), .55); BALL_EYE();
    hero.parts.headG.rotation.x = -.4;
    cam([2.3, 1.5, 3.3], [-.15, 1.55, .6], 44, u, .1);
  }],
  [6.00, 'living', (u, t) => {
    place(hero, -.2, .4); face(hero, -.1, -2.4); stand(hero);
    hero.parts.armL.sh.rotation.x = -2.2; hero.parts.armR.sh.rotation.x = -2.2;
    hero.parts.armL.sh.rotation.z = .9; hero.parts.armR.sh.rotation.z = -.9;
    const k = ease(u);
    bb.visible = true; bb.position.set(mix(-.15, 1.3, k), mix(2.2, 1.0, k), mix(.55, -.1, k)); BALL_EYE();
    shake(.2, t - 6.05);
    cam([3.8, 1.55, 3.0], [.45, 1.35, .1], 46, u, .1);
  }],
  // line4 7.31-10.78 the chase
  [6.91, 'living', (u, t) => {
    const x = mix(-2.6, 2.0, u), z = mix(1.8, -1.6, u);
    place(hero, x, z); face(hero, x + .9, z - .9); walkCycle(hero, t, 15);
    hero.parts.torso.rotation.x = .3;
    bb.visible = true; bb.position.set(x + 1.5, .14 + Math.abs(Math.sin(t * 14)) * .9, z - 1.5); BALL_EYE();
    cam([-3.5, 2.0, 4.1], [.1, 1.0, -.4], 48, u, .12);
  }],
  [7.95, 'living', (u, t) => {
    place(hero, .8, -2.2); face(hero, 2.2, -4.0);
    hero.parts.armL.sh.rotation.x = -1.8; hero.parts.armR.sh.rotation.x = -1.4;
    hero.parts.torso.rotation.x = .35; hero.parts.hips.position.y = .8;
    bb.visible = true; bb.position.set(mix(2.0, 2.9, u), mix(.5, 1.25, Math.sin(u * Math.PI)) + .3, mix(-3.4, -4.3, u)); BALL_EYE();
    cam([5.5, 1.3, .9], [1.6, .95, -3.0], 46, u, .1);
  }],
  [8.75, 'living', (u, t) => {
    place(hero, 1.4, .4); face(hero, 2.6, -1.4);
    prone(hero, Math.min(1, u * 2.5));
    bb.visible = true; bb.position.set(2.7, .14 + Math.abs(Math.sin(t * 13)) * .8, mix(-1.2, -.2, u)); BALL_EYE();
    cam([5.2, 1.1, 3.65], [2.05, .5, -.15], 46, u, .1);
  }],
  [9.65, 'living', (u, t) => {
    place(hero, 1.4, .4); face(hero, 4.0, 1.2); prone(hero, 1);
    bb.visible = true; bb.position.set(4.2, 1.72, 1.1); BALL_EYE();
    cam([4.5, 2.0, -6.0], [2.8, 1.0, .75], 50, u, .1);
  }],
  [10.78, 'living', (u, t) => {
    place(hero, .6, 1.2); face(hero, -.6, -1.0); stand(hero);
    browHigh(hero, 1.2); mouthBig(hero, .5);
    hero.parts.headG.rotation.y = .3;
    camFaceECU(hero, 36, u, .1);
  }],
  // line5 11.18-13.71 the shoebox plan
  [11.58, 'hall', (u, t) => {
    const z = mix(4.6, 2.6, u);
    place(hero, .0, z); face(hero, 0, -7);
    sneak(hero, t); holdBoxOverhead(hero);
    boxP.visible = true; boxP.position.set(0, 2.15, z - .55); boxP.rotation.z = Math.sin(t * 5) * .04;
    bb.visible = true; bb.position.set(.1, .16 + Math.abs(Math.sin(t * 12)) * .7, mix(-1.4, -3.0, u)); BALL_EYE();
    cam([1.2, 2.3, 7.4], [.05, 1.2, -1.0], 44, u, .12);
  }],
  [12.58, 'hall', (u, t) => {
    const z = mix(2.2, .6, u);
    place(hero, 0, z); face(hero, 0, -7); sneak(hero, t); holdBoxOverhead(hero);
    boxP.visible = true; boxP.position.set(0, 2.15, z - .55);
    bb.visible = true; bb.position.set(.1, .16 + Math.abs(Math.sin(t * 11)) * .6, mix(-3.0, -3.9, u)); BALL_EYE();
    cam([2.3, 2.2, 6.6], [.05, 1.1, -1.6], 44, u, -.1);
  }],
  [13.41, 'hall', (u, t) => {
    place(hero, 0, mix(.4, -.3, ease(u))); face(hero, 0, -7); stand(hero);
    holdBoxOverhead(hero);
    boxP.visible = true; boxP.position.set(0, 2.2 + (1 - ease(u)) * .2, mix(-.9, -1.3, ease(u)));
    bb.visible = true; bb.position.set(.1, .16, -1.35); BALL_EYE();
    cam([2.3, 2.0, 4.6], [.05, 1.3, -1.0], 44, u, .1);
  }],
  // line6 14.11-16.08 drop the box: you've won
  [14.11, 'hall', (u, t) => {
    place(hero, 0, -.35); face(hero, 0, -7); stand(hero);
    hero.parts.armR.sh.rotation.x = -.5; hero.parts.armL.sh.rotation.x = -.5;
    boxP.visible = true; boxP.position.set(0, mix(1.6, .06, ease(Math.min(1, u * 2.6))), -1.35);
    bb.visible = false;
    puff.visible = u < .8;
    puff.children.forEach((p, i) => { p.position.set(boxP.position.x + Math.sin(i * 2.1) * .55, .18, boxP.position.z + Math.cos(i * 2.4) * .5); p.scale.setScalar(.6 + u * 1.6); p.material.opacity = .8 * (1 - u); });
    shake(.45, t - 14.3);
    cam([3.6, 1.1, -.85], [0, .7, -.85], 44, u, .1);
  }],
  [14.71, 'hall', (u, t) => {
    place(hero, 0, -.35); face(hero, 1.4, -.8); stand(hero);
    browProud(hero); mouthBig(hero, .9);
    hero.parts.armL.sh.rotation.x = -2.4; hero.parts.armL.sh.rotation.z = .8;
    camFaceECU(hero, 38, u, .1);
  }],
  [15.31, 'hall', (u, t) => {
    place(hero, .3, -.2); face(hero, 1.2, .4); stand(hero);
    strut(hero, t);
    boxP.visible = true; boxP.position.set(0, .06, -1.35);
    cam([2.7, .55, 2.1], [.45, 1.1, -.9], 44, u, .1);
  }],
  // line7 16.48-17.55 you slowly lift the box
  [16.08, 'hall', (u, t) => {
    place(hero, .55, -.75); face(hero, 0, -1.4); stand(hero); kneel(hero);
    hero.parts.armR.sh.rotation.x = -1.3; hero.parts.armR.el.rotation.x = -.2;
    browFurrow(hero, .6);
    boxP.visible = true; boxP.position.set(0, mix(.06, .3, u), -1.35); boxP.rotation.x = mix(0, .06, u);
    cam([-2.3, 1.2, 1.35], [.28, .6, -1.05], 40, u, .06);
  }],
  [16.88, 'hall', (u, t) => {
    place(hero, .55, -.75); face(hero, 0, -1.4); stand(hero); kneel(hero);
    hero.parts.armR.sh.rotation.x = -1.5; hero.parts.armR.el.rotation.x = -.1;
    hero.parts.headG.rotation.x = .15;
    boxP.visible = true; boxP.position.set(0, mix(.3, .75, ease(u)), -1.35); boxP.rotation.x = .12;
    cam([-2.5, 1.35, 1.5], [.2, .7, -1.1], 44, u, .1);
  }],
  // line8 17.95-18.85 the ball is still there
  [17.95, 'hall', (u, t) => {
    hideAllRigs();
    boxP.visible = true; boxP.position.set(0, 1.05, -1.35); boxP.rotation.x = .25;
    bb.visible = true; bb.position.set(.05, .16, -1.3); BALL_EYE();
    cam([1.6, .8, -.5], [.05, .5, -1.3], 46, u, .06);
  }],
  // line9 19.25-20.29 "Smooth. Wait, fuck."
  [18.85, 'hall', (u, t) => {
    place(hero, .55, -.6); face(hero, .05, -1.3); stand(hero); kneel(hero);
    hero.parts.headG.rotation.x = .3; browFurrow(hero, .8);
    boxP.visible = true; boxP.position.set(.9, 1.3, -1.15); boxP.rotation.x = .3;
    bb.visible = true; bb.position.set(.05, .16, -1.3); BALL_EYE();
    cam([-2.5, 1.5, 1.6], [.2, .7, -1.2], 46, u, .08);
  }],
  [19.65, 'hall', (u, t) => {
    place(hero, .55, -.6); face(hero, .05, -1.3); stand(hero);
    browProud(hero); mouthFlat(hero);
    camFaceECU(hero, 36, u, .05);
  }],
  // line10 20.69-23.52 THE HOLE IN THE BOTTOM
  [20.69, 'hall', (u, t) => {
    place(hero, .55, -.6); face(hero, .05, -1.3); stand(hero);
    browHigh(hero, 1.3); mouthBig(hero, .35);
    sweat(hero, t, .9);
    camFaceECU(hero, 44, u, -.08);
  }],
  [21.55, 'hall', (u, t) => {
    hideAllRigs();
    boxP.visible = true; boxP.position.set(.4, 1.35, -1.05); boxP.rotation.set(-1.15, .2, .15);
    bb.visible = true; bb.position.set(.05, .16, -1.3); BALL_EYE();
    cam([2.0, .55, .2], [.55, .85, -1.05], 40, u, .08);
  }],
  [22.45, 'hall', (u, t) => {
    place(hero, .55, -.6); face(hero, .1, -1.2); stand(hero);
    hero.parts.torso.rotation.x = .3; hero.parts.headG.rotation.x = .35;
    const k = ease(Math.min(1, u * 1.6));
    boxP.visible = true; boxP.position.set(.9, 1.5, -1.15); boxP.rotation.x = .35;
    bb.visible = true; bb.position.set(mix(.35, .75, k), mix(.6, .16, k), mix(-1.2, -1.0, k)); BALL_EYE();
    cam([2.6, 1.6, .9], [.5, .7, -1.1], 46, u, .08);
  }],
  // line11 24.20-27.99 hallway -> stairs -> water bowl
  [23.52, 'hall', (u, t) => {
    place(hero, mix(.4, -.2, u), mix(-.9, -2.8, ease(u))); face(hero, -.3, -4.0); lunge(hero, t);
    const k = ease(u);
    bb.visible = true; bb.position.set(mix(.1, -.6, k), mix(1.0, 1.4, Math.sin(k * Math.PI)), mix(-2.6, -5.2, k)); BALL_EYE();
    cam([2.2, 1.6, 1.2], [-.2, .95, -3.4], 46, u, .12);
  }],
  [24.20, 'hall', (u, t) => {
    const z = mix(-2.2, -5.8, u);
    place(hero, .5, mix(-1.0, -4.4, u)); face(hero, 0, -7); walkCycle(hero, t, 17);
    bb.visible = true; bb.position.set(Math.sin(u * 9) * .8, .8 + Math.abs(Math.sin(u * 16)) * 1.6, z); BALL_EYE();
    cam([3.4, 1.6, -.4], [.4, 1.0, -3.35], 46, u, .12);
  }],
  [25.00, 'stairs', (u, t) => {
    hideAllRigs();
    const k = ease(u);
    bb.visible = true; bb.position.set(mix(3.6, 4.6, k), mix(2.2, 1.6, k) + Math.sin(k * Math.PI) * .5, mix(-1.6, -2.4, k)); BALL_EYE();
    cam([2.3, 2.1, .7], [4.1, 1.8, -2.3], 40, u, .08);
  }],
  [25.80, 'stairs', (u, t) => {
    hideAllRigs();
    const k = u;
    const step = Math.floor(k * 2.6);
    bb.visible = true;
    bb.position.set(2.4 + step * 1.0 + (k * 2.6 - step) * 1.0, .55 + step * .38 + Math.abs(Math.sin(k * 2.6 * Math.PI)) * .55, mix(-1.8, -2.8, k)); BALL_EYE();
    cam([3.3, 2.4, 1.1], [3.7, .95, -3.2], 44, u, .1);
  }],
  [26.60, 'dogzone', (u, t) => {
    hero.root.visible = false;
    place(dog, 2.2, -.6); faceDog(1.2, -1.2);
    dog.parts.headG.rotation.x = .25;
    splash.visible = u < .85;
    const k = Math.min(1, u * 1.4);
    splash.position.set(.2, .22, -1.2);
    crown.scale.setScalar(.6 + (1 - k) * 1.3); crown.material.opacity = .85 * (1 - k * .9);
    drops.forEach((d, i) => { d.position.set(.2 + Math.sin(i * 2.2) * (.25 + k * .5), .3 + (1 - k) * .5, -1.2 + Math.cos(i * 2.2) * (.25 + k * .4)); });
    bb.visible = true; bb.position.set(.2, .28, -1.2); BALL_EYE();
    cam([-.54, 1.5, 4.86], [1.2, .6, -.9], 46, u, .06);
  }],
  [27.60, 'dogzone', (u, t) => {
    place(dog, 1.5, -.7); faceDog(.2, -1.2);
    dog.parts.tail.rotation.y = Math.sin(t * 18) * .4;
    bb.visible = true; bb.position.set(1.17, .95, -.83); BALL_EYE();
    splash.visible = false;
    place(hero, mix(4.5, 3.0, u), mix(1.8, .8, u)); face(hero, .4, -1.0); skid(hero, t);
    cam([-2.7, 1.6, 6.3], [2.6, .8, .3], 54, u, .1);
  }],
  // line12 28.39-29.56 you finally catch the little bastard
  [28.39, 'dogzone', (u, t) => {
    place(dog, 1.5, -.7); faceDog(3.2, -.2);
    place(hero, mix(2.9, 2.2, ease(u)), .0); face(hero, 1.5, -.7); stand(hero);
    hero.parts.torso.rotation.x = -.25;
    tug(hero, u, .55);
    bb.visible = true; bb.position.set(mix(2.0, 1.85, ease(u)), 1.0, -.55); BALL_EYE();
    dog.parts.headG.rotation.z = Math.sin(t * 20) * .12;
    cam([-.1, 1.5, 1.5], [1.9, 1.0, -.3], 50, u, .12);
    shake(.15, t - 28.45);
  }],
  // line13 29.96-32.65 the dog claims it
  [29.96, 'dogzone', (u, t) => {
    place(dog, 1.5, -.7); faceDog(3.4, -.2);
    dog.parts.headG.rotation.z = Math.sin(t * 26) * .2;
    dog.parts.tail.rotation.y = Math.sin(t * 24) * .5;
    place(hero, 2.4, .1); face(hero, 1.5, -.7); stand(hero);
    hero.parts.armR.sh.rotation.x = -1.2; hero.parts.armR.sh.rotation.z = -.8;
    browSad(hero);
    bb.visible = true; bb.position.set(1.75, .95, -.5); BALL_EYE();
    cam([-1.0, 1.5, -2.9], [2.0, .9, -.3], 46, u, .1);
  }],
  [30.81, 'dogzone', (u, t) => {
    const k = ease(u);
    place(dog, mix(1.5, 2.6, k), mix(-.7, -3.0, k)); faceDog(2.6, -3.6); trotDog(t);
    bb.visible = true; bb.position.set(dog.root.position.x + .1, 1.0, dog.root.position.z + .5); BALL_EYE();
    place(hero, 1.2, -.4); face(hero, 2.0, -2.0); stand(hero);
    hero.parts.armL.sh.rotation.x = -1.3;
    cam([-3.8, 1.8, -.6], [2.2, .85, -1.5], 46, u, .1);
  }],
  [31.71, 'dogzone', (u, t) => {
    place(dog, 2.6, -3.0); faceDog(2.6, -4.2);
    dog.parts.tail.rotation.y = Math.sin(t * 20) * .5;
    bb.visible = true; bb.position.set(2.7, 1.02, -2.5); BALL_EYE();
    place(hero, 1.0, -.8); face(hero, 2.6, -3.0); stand(hero);
    hero.parts.armL.sh.rotation.x = -2.8; hero.parts.armR.sh.rotation.x = -2.8;
    browFurrow(hero, .7);
    cam([-3.5, 1.7, -5.7], [1.8, .9, -1.9], 54, u, .1);
  }],
  // line14 33.05-33.85 fucking smoothbrain + quiet hold
  [32.65, 'dogzone', (u, t) => {
    place(hero, 1.0, -.8); face(hero, 2.4, -2.6); stand(hero);
    place(dog, 4.2, -.6); faceDog(2.6, -2.4);
    browSad(hero); mouthFlat(hero);
    camFaceECU(hero, 38, u, .06);
  }],
  [33.65, 'dogzone', (u, t) => {
    place(hero, 1.0, -.8); face(hero, 2.4, -2.6); stand(hero); slouch(hero);
    place(dog, 2.6, -3.0); faceDog(3.4, -2.2);
    dog.parts.tail.rotation.y = Math.sin(t * 14) * .4;
    bb.visible = true; bb.position.set(2.75, 1.0, -2.45); BALL_EYE();
    cam([-2.7, 1.8, -5.15], [1.8, .8, -1.9], 54, u, .04);
  }],
];

const LAST_END = 34.90;

// ---------- helpers ----------
function place(g, x, z, rotY) { g.root.position.set(x, 0, z); if (rotY !== undefined) g.root.rotation.y = rotY; }
function face(g, tx, tz) { g.root.rotation.y = Math.atan2(tx - g.root.position.x, tz - g.root.position.z); }
function stand(g) { resetPose(g); }
function camFaceECU(g, fov, u, drift) {
  const f = g.face.f.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3(Math.sin(g.root.rotation.y), 0, Math.cos(g.root.rotation.y));
  const p = f.clone().addScaledVector(dir, 1.7);
  cam(p.x, f.y + .04, p.z, f.x, f.y, f.z, fov, u, drift || 0);
}
function browFurrow(g, k = 1) { g.face.brows.forEach(b => { b.visible = true; b.position.y = .055; b.scale.y = 1.6; }); g.face.brows[0].rotation.z = .3 * k; g.face.brows[1].rotation.z = -.3 * k; }
function browHigh(g, k = 1) { g.face.brows.forEach(b => { b.visible = true; b.position.y = .075 + .035 * k; }); g.face.brows[0].rotation.z = -.18 * k; g.face.brows[1].rotation.z = .18 * k; }
function browSad(g) { g.face.brows.forEach(b => { b.visible = true; b.position.y = .095; b.rotation.z = .25 * (b.position.x < 0 ? 1 : -1); }); }
function browProud(g) { browHigh(g, .6); }
function mouthBig(g, k) { g.face.mouth.scale.set(.7 + k * .9, .7 + k * 1.6, 1); }
function mouthFlat(g) { g.face.mouth.scale.set(1.25, .5, 1); }
function sweat(g, t, k = 1) {   // stress drops at the temple; k scales intensity
  if (!g.sweat) {
    g.sweat = [];
    for (let i = 0; i < 3; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(.045, 8, 6), new THREE.MeshStandardMaterial({ color: '#dff2fc', roughness: .15, transparent: true }));
      g.root.add(d); g.sweat.push(d);
    }
  }
  g.sweat.forEach((d, i) => {
    const kk = ((t * .7 + i * .33) % 1);
    d.visible = k > .05;
    d.position.set((i % 2 ? .30 : -.30) * 1.02, .32 - kk * .22, .14 + (i % 2 ? -.02 : .02));
    d.scale.setScalar(k * (0.7 + i * .18) * (1 - kk * .3));
    d.material.opacity = k * (1 - kk);
  });
}
function slouch(g) { g.parts.hips.position.y = .82; g.parts.torso.rotation.x = .18; g.parts.headG.rotation.x = .3; g.parts.armL.sh.rotation.z = .35; g.parts.armR.sh.rotation.z = -.35; }
function kneel(g) { g.parts.hips.position.y = .62; g.parts.legL.hp.rotation.x = -1.5; g.parts.legR.hp.rotation.x = -1.5; g.parts.legL.kn.rotation.x = 1.5; g.parts.legR.kn.rotation.x = 1.5; g.parts.torso.rotation.x = .12; }
function prone(g, k) { g.parts.hips.position.y = mix(.96, .35, ease(k)); g.parts.torso.rotation.x = mix(0, 1.25, ease(k)); g.parts.headG.rotation.x = mix(0, -.6, ease(k)); g.parts.armL.sh.rotation.x = mix(0, -.5, k); g.parts.armR.sh.rotation.x = mix(0, -1.3, k); g.parts.legL.hp.rotation.x = .1; g.parts.legR.hp.rotation.x = .1; g.root.position.y = 0; }
function grab(g, k, reach) { g.parts.armR.sh.rotation.x = -1.5 * k - .3; g.parts.armR.el.rotation.x = -.6 * k; g.parts.armL.sh.rotation.x = -1.1 * k - .2; g.parts.headG.rotation.x = -.2; }
function sneak(g, t) { g.parts.hips.position.y = .78; g.parts.torso.rotation.x = .28; g.parts.legL.hp.rotation.x = Math.sin(t * 7) * .5; g.parts.legR.hp.rotation.x = -Math.sin(t * 7) * .5; g.parts.legL.kn.rotation.x = .7; g.parts.legR.kn.rotation.x = .7; }
function holdBoxOverhead(g) { g.parts.armL.sh.rotation.x = -2.7; g.parts.armL.el.rotation.x = -.15; g.parts.armR.sh.rotation.x = -2.7; g.parts.armR.el.rotation.x = -.15; g.parts.headG.rotation.x = -.35; }
function strut(g, t) { g.parts.armL.sh.rotation.x = -2.2 + Math.sin(t * 8) * .2; g.parts.armL.sh.rotation.z = .8; g.parts.armR.sh.rotation.x = -2.2 + Math.sin(t * 8 + 1) * .2; g.parts.armR.sh.rotation.z = -.8; g.parts.hips.position.y = .96 + Math.abs(Math.sin(t * 5)) * .06; g.parts.headG.rotation.x = -.25; }
function lunge(g, t) { g.parts.hips.position.y = .84; g.parts.torso.rotation.x = .45; g.parts.headG.rotation.x = -.2; g.parts.armR.sh.rotation.x = -1.2; g.parts.armL.sh.rotation.x = .8; g.parts.legL.hp.rotation.x = -1.1; g.parts.legR.hp.rotation.x = .7; g.parts.legL.kn.rotation.x = 1.0; }
function skid(g, t) { g.parts.hips.position.y = .8; g.parts.legL.hp.rotation.x = -.9; g.parts.legR.hp.rotation.x = .3; g.parts.legL.kn.rotation.x = .8; g.parts.torso.rotation.x = -.2; g.parts.armL.sh.rotation.x = 1.0; g.parts.armR.sh.rotation.x = 1.0; g.parts.armL.sh.rotation.z = .8; g.parts.armR.sh.rotation.z = -.8; }
function tug(g, u, k) { g.parts.armR.sh.rotation.x = -1.6; g.parts.armR.el.rotation.x = -.2; g.parts.armR.sh.rotation.z = -.3; g.parts.torso.rotation.x = -.15 - Math.sin(u * Math.PI) * .1; }
function sitDog() { /* dog is built sitting */ }
function trotDog(t) { dog.root.position.y = Math.abs(Math.sin(t * 9)) * .12; dog.parts.tail.rotation.y = Math.sin(t * 18) * .5; }
function faceDog(tx, tz) { dog.root.rotation.y = Math.atan2(tx - dog.root.position.x, tz - dog.root.position.z); }
const dogRoot = dog.root;
let splashAt = -9;
function hideAllRigs() {
  hero.root.visible = false; dog.root.visible = false;
  bb.visible = false; boxP.visible = false; splash.visible = false; puff.visible = false;
}

// ---------- camera ----------
let camShot = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 50 };
function cam(px, py, pz, lx, ly, lz, fov, u, drift = 0) {
  if (Array.isArray(px)) { const a = px, b = py, f = pz, uu = lx, dd = ly; px = a[0]; py = a[1]; pz = a[2]; lx = b[0]; ly = b[1]; lz = b[2]; fov = f; u = uu; drift = dd === undefined ? 0 : dd; }
  const d = drift * (u - .5);
  camShot.pos.set(px + d * 1.4, py + d * .4, pz + d);
  camShot.look.set(lx, ly, lz);
  camera.fov = fov;
}
let shakeAmt = 0, shakeT0 = -9;
function shake(amt, dt) { if (dt >= 0 && dt < .55) { shakeAmt = Math.max(shakeAmt, amt); shakeT0 = tNow - dt; } }
let tNow = 0;

// ---------- render ----------
function shotAt(t) { for (let i = 0; i < SHOTS.length; i++) { const a = SHOTS[i][0], b = i + 1 < SHOTS.length ? SHOTS[i + 1][0] : LAST_END; if (t >= a && t < b) return i; } return SHOTS.length - 1; }
window.state = () => ({ shot: shotAt(tNow), t: tNow, cam: camShot.pos.toArray(), hero: hero.root.position.toArray() });
window.setCam = (px, py, pz, lx, ly, lz, fov) => { camShot.pos.set(px, py, pz); camShot.look.set(lx, ly, lz); camera.fov = fov; };
window.redraw = () => { camera.position.copy(camShot.pos); camera.lookAt(camShot.look); camera.updateProjectionMatrix(); renderer.render(scene, camera); };
window.caminfo = () => ({ pos: camera.position.toArray(), look: camShot.look.toArray(), fov: camera.fov, m11: camera.projectionMatrix.elements[0], m22: camera.projectionMatrix.elements[5] });
window.render = t => {
  tNow = t; shakeAmt = 0;
  const i = shotAt(t), [a, stageName, act] = SHOTS[i];
  const b = i + 1 < SHOTS.length ? SHOTS[i + 1][0] : LAST_END;
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  for (const k in STAGES) STAGES[k].visible = (k === stageName);
  hideAllRigs();
  hero.root.visible = true;
  dog.root.visible = (stageName === 'dogzone');
  resetPose(hero);
  if (hero.sweat) hero.sweat.forEach(d => d.visible = false);
  act(u, t);
  if (STAGES[stageName].userData.steam) animateSteam(STAGES[stageName].userData.steam, t);
  const sd = t - shakeT0;
  const s = shakeAmt * Math.exp(-Math.max(0, sd) * 6);
  camera.position.copy(camShot.pos);
  camera.position.x += Math.sin(t * 61) * s * .1; camera.position.y += Math.cos(t * 53) * s * .08;
  camera.lookAt(camShot.look);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
};

window.aim = () => {
  const out = [];
  for (let i = 0; i < SHOTS.length; i++) {
    const a = SHOTS[i][0], b = (i + 1 < SHOTS.length ? SHOTS[i + 1][0] : LAST_END);
    window.render(a + (b - a) * .5);
    const pts = [];
    if (hero.root.visible) { const v = new THREE.Vector3(); hero.parts.headG.getWorldPosition(v); pts.push(['hero', v]); }
    if (bb.visible) pts.push(['ball', bb.position.clone()]);
    if (boxP.visible) { const v = new THREE.Vector3(); boxP.getWorldPosition(v); pts.push(['box', v]); }
    if (dog.root.visible) { const v = new THREE.Vector3(); dog.parts.headG.getWorldPosition(v); pts.push(['dog', v]); }
    const c = camShot.pos.clone(), lk = camShot.look.clone();
    const ld = lk.clone().sub(c).normalize();
    const fovV = camera.fov * Math.PI / 180, fovH = 2 * Math.atan(Math.tan(fovV / 2) * (W / H));
    const az = v => Math.atan2(v.z, v.x), el = v => Math.asin(v.y / v.length());
    const laz = Math.atan2(ld.z, ld.x), lel = Math.asin(ld.y);
    const bad = [];
    for (const [n, p] of pts) {
      const d = p.clone().sub(c);
      if (d.length() < .05 || d.dot(ld) < 0) { bad.push(n + ':BEHIND'); continue; }
      const dh = Math.abs(((az(d) - laz + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const dv = Math.abs(el(d) - lel);
      if (dh > fovH / 2 * .92 || dv > fovV / 2 * .92) bad.push(`${n}:h${(dh * 180 / Math.PI).toFixed(0)}/v${(dv * 180 / Math.PI).toFixed(0)}`);
    }
    if (bad.length) out.push(`#${i}@${a.toFixed(2)} fov${camera.fov} ${bad.join(' ')}`);
  }
  return out;
};
window.ready = true;
window.debug = () => ({
  cam: [camera.position.x, camera.position.y, camera.position.z],
  fov: camera.fov,
  info: renderer.info.render,
  stages: Object.entries(STAGES).map(([k, g]) => [k, g.visible, g.children.length]),
  heroVisible: hero.root.visible,
  heroWorld: hero.root.position.toArray(),
  nan: !isFinite(camera.position.x + camera.position.y + camera.position.z + camShot.look.x),
});
window.render(0);
