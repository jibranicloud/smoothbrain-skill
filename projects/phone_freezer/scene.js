// "Your phone is at 1%" — street-skit vertical short (1080x1920, 30 fps), deterministic: window.render(t).
// Low-poly, flat-shaded, bright saturated light. Stages: bedroom -> kitchen -> freezer interior.
// Beat times come from build/voice_turbo.wav (narrate_turbo --wpm 335, re-timed by retime.py).
import * as THREE from 'three';

const W = 1080, H = 1920, FPS = 30, DUR = 46.4;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);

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
  const eye = (x) => { const e = shadow(box(.09, .16, .05, '#141414')); e.position.set(x, .015, .27); f.add(e); return e; };
  const brow = (x, s) => { const b = shadow(box(.19, .06, .07, '#141414')); b.position.set(x, .125, .27); b.rotation.z = .42 * s; f.add(b); return b; };
  const mouth = shadow(box(.13, .04, .06, '#141414')); mouth.position.set(0, -.145, .27); f.add(mouth);
  const nose = shadow(box(.07, .07, .06, skinDark)); nose.position.set(0, -.03, .30); f.add(nose);
  return { f, eyes: [eye(-.13), eye(.13)], brows: [brow(-.13, 1), brow(.13, -1)], mouth };
}
function guy(o = {}) {
  const skin = o.skin || '#e8b483', skinDark = o.skinDark || '#d9a06e';
  const shirt = o.shirt || '#3b7dd8', pants = o.pants || '#2b3a55', hair = o.hair || '#5b3d26';
  const root = new THREE.Group();
  const parts = {};
  const hips = new THREE.Group(); hips.position.y = .96; root.add(hips); parts.hips = hips;
  const torso = shadow(box(.52, .62, .30, shirt)); torso.position.y = .30; hips.add(torso); parts.torso = torso;
  if (o.dress) { const skirt = shadow(box(.56, .70, .34, shirt)); skirt.position.y = -.28; hips.add(skirt); }
  const neck = shadow(box(.16, .14, .16, skin)); neck.position.y = .66; hips.add(neck);
  const headG = new THREE.Group(); headG.position.y = .78; hips.add(headG); parts.headG = headG;
  const head = shadow(new THREE.Mesh(new THREE.IcosahedronGeometry(.30, 1), mat(skin)));
  head.scale.set(1, 1.15, .95); headG.add(head); parts.headMesh = head;
  const face = faceOn(head, skinDark);
  const hairTop = shadow(new THREE.Mesh(new THREE.IcosahedronGeometry(.31, 1), mat(hair)));
  hairTop.scale.set(1.05, .55, .98); hairTop.position.y = .34; hairTop.position.z = -.04; headG.add(hairTop);
  if (o.longHair) { const back = shadow(box(.5, .55, .18, hair)); back.position.set(0, -.08, -.22); headG.add(back); }
  else { const bun = shadow(ball(.11, hair, 0)); bun.position.set(0, .56, -.04); headG.add(bun); }
  const arm = (side) => {
    const sh = new THREE.Group(); sh.position.set(.33 * side, .52, 0); hips.add(sh);
    const up = shadow(box(.15, .34, .15, shirt)); up.position.y = -.15; sh.add(up);
    const el = new THREE.Group(); el.position.y = -.32; sh.add(el);
    const fo = shadow(box(.13, .34, .13, skin)); fo.position.y = -.14; el.add(fo);
    const hand = shadow(ball(.09, skin, 0)); hand.position.y = -.34; el.add(hand);
    return { sh, el };
  };
  parts.armL = arm(-1); parts.armR = arm(1);
  const leg = (side) => {
    const hp = new THREE.Group(); hp.position.set(.14 * side, -.02, 0); hips.add(hp);
    const th = shadow(box(.17, .40, .17, o.dress ? skin : pants)); th.position.y = -.18; hp.add(th);
    const kn = new THREE.Group(); kn.position.y = -.40; hp.add(kn);
    const sh = shadow(box(.15, .38, .15, o.dress ? skin : pants)); sh.position.y = -.16; kn.add(sh);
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
  g.face.brows[0].rotation.z = .42; g.face.brows[1].rotation.z = -.42;
  g.face.brows.forEach(b => b.position.y = .125);
  g.face.mouth.scale.set(1, 1, 1);
  g.root.rotation.z = 0;
  g.parts.headMesh.material.color.set(g.skin0);
};
function walkCycle(g, t, sp = 8) {
  const p = g.parts, s = Math.sin(t * sp), c = Math.cos(t * sp);
  p.legL.hp.rotation.x = s * .7; p.legR.hp.rotation.x = -s * .7;
  p.legL.kn.rotation.x = Math.max(0, -c) * .8; p.legR.kn.rotation.x = Math.max(0, c) * .8;
  p.armL.sh.rotation.x = -s * .8; p.armR.sh.rotation.x = s * .8;
  p.hips.position.y = .96 + Math.abs(c) * .05;
}

// ---------- phone with canvas screen ----------
const SCREENS = {};
function drawScreen(name, fn) { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; fn(cv.getContext('2d')); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; SCREENS[name] = tx; }
drawScreen('low1', c => { c.fillStyle = '#0b0d12'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#e74c3c'; c.font = '900 150px sans-serif'; c.textAlign = 'center'; c.fillText('1%', 128, 250); c.fillStyle = '#e74c3c'; c.fillRect(60, 330, 136, 26); c.fillRect(60, 330, 5, 26); c.beginPath(); c.moveTo(200, 336); c.lineTo(226, 343); c.lineTo(200, 350); c.fill(); c.font = '900 44px sans-serif'; c.fillText('LOW', 128, 430); });
drawScreen('apps', c => { c.fillStyle = '#16233b'; c.fillRect(0, 0, 256, 512); for (let i = 0; i < 12; i++) { c.fillStyle = ['#e74c3c', '#2ecc71', '#f1c40f', '#3498db', '#9b59b6'][i % 5]; const x = 28 + (i % 3) * 78, y = 40 + Math.floor(i / 3) * 78; c.fillRect(x, y, 56, 56); } });
drawScreen('toggles', c => { c.fillStyle = '#101820'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#3498db'; c.font = '900 60px sans-serif'; c.textAlign = 'center'; c.fillText('BT', 80, 140); c.fillText('WiFi', 80, 300); c.fillStyle = '#e74c3c'; c.font = '900 90px sans-serif'; c.fillText('X', 190, 160); c.fillText('X', 190, 320); c.fillStyle = '#2c3e50'; c.fillRect(30, 380, 196, 60); c.fillStyle = '#f1c40f'; c.fillRect(30, 380, 60, 60); });
drawScreen('dim', c => { c.fillStyle = '#1b2430'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#555f6b'; c.fillRect(40, 200, 176, 40); c.fillStyle = '#cfd8e0'; c.beginPath(); c.arc(60, 220, 34, 0, 7); c.fill(); c.fillStyle = '#f1c40f'; c.beginPath(); c.arc(60, 220, 18, 0, 7); c.fill(); });
drawScreen('sad', c => { c.fillStyle = '#25303f'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#7f8c9b'; c.beginPath(); c.arc(128, 160, 55, 0, 7); c.fill(); c.fillStyle = '#10151c'; c.fillRect(95, 130, 14, 22); c.fillRect(147, 130, 14, 22); c.strokeStyle = '#10151c'; c.lineWidth = 9; c.beginPath(); c.arc(128, 200, 30, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); c.fillStyle = '#5d6d7e'; c.beginPath(); c.arc(70, 300, 26, 0, 7); c.fill(); c.beginPath(); c.arc(190, 330, 20, 0, 7); c.fill(); });
drawScreen('still1', c => { c.fillStyle = '#0b0d12'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#e74c3c'; c.font = '900 150px sans-serif'; c.textAlign = 'center'; c.fillText('1%', 128, 260); });
drawScreen('lowbat', c => { c.fillStyle = '#e74c3c'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#fff'; c.font = '900 58px sans-serif'; c.textAlign = 'center'; c.fillText('LOW', 128, 210); c.fillText('BATTERY', 128, 280); c.fillStyle = '#10151c'; c.fillRect(40, 340, 176, 30); });
drawScreen('snow', c => { c.fillStyle = '#dff0fa'; c.fillRect(0, 0, 256, 512); c.strokeStyle = '#5db4dd'; c.lineWidth = 12; for (let i = 0; i < 3; i++) { c.save(); c.translate(128, 256); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(0, -90); c.lineTo(0, 90); c.stroke(); c.restore(); } });
drawScreen('charging', c => { c.fillStyle = '#0b0d12'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#2ecc71'; c.beginPath(); c.moveTo(140, 120); c.lineTo(100, 260); c.lineTo(135, 260); c.lineTo(110, 380); c.lineTo(175, 220); c.lineTo(138, 220); c.fill(); c.fillStyle = '#2ecc71'; c.fillRect(60, 420, 136, 26); c.fillRect(60, 420, 90, 26); });
function phone(screenName, glow = .35) {
  const g = new THREE.Group();
  const body = shadow(box(.34, .62, .05, '#1a1f26')); g.add(body);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.28, .54), new THREE.MeshBasicMaterial({ map: SCREENS[screenName] }));
  scr.position.z = .028; g.add(scr);
  const light = new THREE.PointLight('#bcd9ff', glow, 3, 2); light.position.z = .4; g.add(light);
  g.userData.screen = n => { scr.material.map = SCREENS[n]; scr.material.needsUpdate = true; };
  g.userData.light = light;
  return g;
}

// ---------- gag prop: chicken nugget with googly eyes ----------
function nugget(s = 1) {
  const g = new THREE.Group();
  const body = shadow(new THREE.Mesh(new THREE.IcosahedronGeometry(.16, 1), mat('#e2a94f')));
  body.scale.set(1.25, .8, .75); g.add(body);
  const eye = (x) => {
    const w = ball(.055, '#ffffff', 0); w.position.set(x, .08, .11); g.add(w);
    const p = ball(.026, '#141414', 0); p.position.set(x + .01, .08, .155); g.add(p);
  };
  eye(-.055); eye(.055);
  const leg1 = shadow(box(.02, .1, .02, '#b57b2a')); leg1.position.set(-.05, -.12, 0); g.add(leg1);
  const leg2 = leg1.clone(); leg2.position.x = .05; g.add(leg2);
  g.scale.setScalar(s);
  return g;
}

// ---------- STAGES ----------
const STAGES = {};
function stage(name, build) { const g = new THREE.Group(); g.visible = false; scene.add(g); g.userData.lights = baseLight(); g.add(g.userData.lights); build(g); STAGES[name] = g; return g; }

// --- bedroom ---
stage('bedroom', g => {
  const fl = box(16, .2, 14, '#c89b62'); fl.position.y = -.1; fl.receiveShadow = true; g.add(fl);
  const rug = cyl(2.6, 2.6, .06, '#c9564a', 10); rug.position.set(0, .02, 1.5); rug.receiveShadow = true; g.add(rug);
  const wallB = box(16, 6, .3, '#efe3cf'); wallB.position.set(0, 3, -7); wallB.receiveShadow = true; g.add(wallB);
  const wallL = box(.3, 6, 14, '#e7d9c2'); wallL.position.set(-8, 3, 0); g.add(wallL);
  const wallR = box(.3, 6, 14, '#efe3cf'); wallR.position.set(8, 3, 0); g.add(wallR);
  const win = new THREE.Group(); win.position.set(4.4, 2.9, -6.8); g.add(win);
  win.add(box(2.6, 2.4, .1, '#9fd3ea'));
  win.add(box(.12, 2.4, .12, '#fff')); win.add(box(2.6, .12, .12, '#fff'));
  const frT = box(2.9, .18, .2, '#fff'); frT.position.y = 1.3; win.add(frT);
  const frB = box(2.9, .18, .2, '#fff'); frB.position.y = -1.3; win.add(frB);
  const sun = ball(.5, '#ffd95e', 1); sun.position.set(.6, .4, -.4); win.add(sun);
  const desk = new THREE.Group(); desk.position.set(-2.4, 0, -5.6); g.add(desk);
  desk.add(shadow(box(3.2, .14, 1.2, '#a8794c')));
  [[-1.45, -.5], [1.45, -.5], [-1.45, .5], [1.45, .5]].forEach(([x, z]) => { const l = shadow(box(.12, .8, .12, '#8a6238')); l.position.set(x, -.45, z); desk.add(l); });
  const mon = shadow(box(1.5, .95, .1, '#20242c')); mon.position.set(0, .75, -.2); desk.add(mon);
  const monScr = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .75), new THREE.MeshBasicMaterial({ color: '#7ec8e3' })); monScr.position.set(0, .75, -.13); desk.add(monScr);
  const mug = cyl(.09, .08, .18, '#e74c3c'); mug.position.set(.9, .17, .2); desk.add(mug);
  for (let i = 0; i < 5; i++) { const bk = box(.06, .28, .22, ['#c9564a', '#3b7dd8', '#e8b45f', '#47a86b', '#8a5a9a'][i]); bk.position.set(1.45, .21, -.4 + i * .1); bk.rotation.y = .2; desk.add(bk); }
  const bed = new THREE.Group(); bed.position.set(4.6, 0, -3.2); g.add(bed);
  bed.add(shadow(box(2.6, .5, 3.6, '#8a6238')));
  const matt = shadow(box(2.4, .3, 3.4, '#f2f2ee')); matt.position.y = .38; bed.add(matt);
  const bl = shadow(box(2.45, .18, 2.2, '#4f7fb0')); bl.position.set(0, .55, .5); bed.add(bl);
  const pil = shadow(box(.9, .22, .6, '#fff')); pil.position.set(0, .62, -1.2); bed.add(pil);
  const po = (x, y, c) => { const p = box(1.1, 1.5, .06, c); p.position.set(x, y, -6.82); g.add(p); };
  po(-4.8, 3.6, '#e8b45f'); po(-6.2, 3.4, '#9b59b6'); po(6.8, 3.4, '#47a86b');
  const shelf = box(2.4, .1, .6, '#a8794c'); shelf.position.set(-5.4, 3.2, -6.6); g.add(shelf);
  for (let i = 0; i < 6; i++) { const b = box(.3, .4, .25, ['#c9564a', '#3b7dd8', '#e8b45f', '#47a86b', '#f2c230', '#8a5a9a'][i]); b.position.set(-6.3 + i * .38, 3.45, -6.6); g.add(b); }
  const lamp = new THREE.Group(); lamp.position.set(-6.9, 0, -3.4); g.add(lamp);
  lamp.add(shadow(cyl(.05, .4, 1.4, '#444a52', 6)));
  const shd = cyl(.35, .5, .5, '#f2c230', 8); shd.position.y = 1.55; lamp.add(shd);
  [[1.2, 1.6, '#c9564a'], [1.7, 2.1, '#3b7dd8'], [.9, 2.4, '#f2f2ee']].forEach(([x, z, c], i) => { const l = ball(.28, c, 0); l.scale.y = .5; l.position.set(x, .14, z); l.rotation.y = i; g.add(l); });
  const door = box(1.3, 2.6, .08, '#8a6238'); door.position.set(7.85, 1.3, 3.2); g.add(door);
});

// --- kitchen ---
const kitchenProps = {};
stage('kitchen', g => {
  const fl = box(16, .2, 14, '#d8d3c6'); fl.position.y = -.1; fl.receiveShadow = true; g.add(fl);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) { const t = box(1.6, .02, 1.6, '#cfc8b8'); t.position.set(-5.6 + i * 1.6, .012, -4.8 + j * 1.6); t.receiveShadow = true; g.add(t); }
  const wallB = box(16, 6, .3, '#f4ead6'); wallB.position.set(0, 3, -7); g.add(wallB);
  const wallL = box(.3, 6, 14, '#eedfc8'); wallL.position.set(-8, 3, 0); g.add(wallL);
  const wallR = box(.3, 6, 14, '#f4ead6'); wallR.position.set(8, 3, 0); g.add(wallR);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const t = box(.9, .9, .04, j % 2 ? '#cfe3da' : '#dff0e8'); t.position.set(-6.4 + i * 1.05, .9 + j * .95, -6.78); g.add(t); }
  const counter = new THREE.Group(); counter.position.set(0, 0, -6.2); g.add(counter);
  const cbody = shadow(box(9, .9, 1.4, '#8a97a8')); cbody.position.y = .45; counter.add(cbody);
  const top = box(9.2, .12, 1.5, '#f2f2ee'); top.position.y = .95; counter.add(top);
  for (let i = 0; i < 6; i++) { const c = box(1.4, .8, .08, i % 2 ? '#4f9db8' : '#5fb0c9'); c.position.set(-3.9 + i * 1.55, .45, -.75); counter.add(c); const h = box(.5, .06, .05, '#f2f2ee'); h.position.set(-3.9 + i * 1.55, .55, -.78); counter.add(h); }
  for (let i = 0; i < 5; i++) { const c = shadow(box(1.5, 1.2, .8, i % 2 ? '#5fb0c9' : '#4f9db8')); c.position.set(-3.4 + i * 1.7, 3.3, -6.4); g.add(c); }
  const stove = shadow(box(1.6, .95, 1.4, '#4a525c')); stove.position.set(2.6, .48, -6.2); g.add(stove);
  for (let i = 0; i < 4; i++) { const b = cyl(.14, .14, .05, '#20242c', 10); b.position.set(2.2 + (i % 2) * .8, .97, -6.5 + Math.floor(i / 2) * .55); g.add(b); }
  const hood = box(1.8, .7, .9, '#c9564a'); hood.position.set(2.6, 3.2, -6.3); g.add(hood);
  const sink = box(1.2, .18, .9, '#b8c4cc'); sink.position.set(-4.4, .98, -6.2); g.add(sink);
  const tap = cyl(.05, .05, .5, '#8a97a8', 6); tap.position.set(-4.4, 1.3, -6.6); g.add(tap);
  // fridge: freezer compartment on top, the star of act one
  const fridge = new THREE.Group(); fridge.position.set(5.6, 0, -6.0); g.add(fridge); kitchenProps.fridge = fridge;
  const fbody = shadow(box(1.7, 3.4, 1.2, '#eef2f2')); fbody.position.y = 1.7; fridge.add(fbody);
  const cavity = box(1.3, 1.1, .08, '#3f545e'); cavity.position.set(0, 2.6, .56); fridge.add(cavity);
  const peas = box(.4, .25, .2, '#47a86b'); peas.position.set(-.25, 2.45, .62); fridge.add(peas);
  const icecream = cyl(.12, .1, .3, '#e67e22', 8); icecream.position.set(.3, 2.4, .62); fridge.add(icecream);
  const frostLight = new THREE.PointLight('#cfeaff', 0, 2.5, 2); frostLight.position.set(0, 2.6, 1.1); fridge.add(frostLight); kitchenProps.frostLight = frostLight;
  const fsplit = box(1.72, .08, 1.24, '#c8d4d4'); fsplit.position.y = 2.02; fridge.add(fsplit);
  const fdoor = new THREE.Group(); fdoor.position.set(-.85, 2.6, .6); fridge.add(fdoor); kitchenProps.freezerDoor = fdoor;
  const fd = shadow(box(1.68, 1.5, .12, '#f6f8f8')); fd.position.set(.84, 0, 0); fdoor.add(fd);
  const fh = box(.1, .5, .1, '#8a97a8'); fh.position.set(1.6, 0, .12); fdoor.add(fh);
  const rdoor = new THREE.Group(); rdoor.position.set(-.85, .95, .6); fridge.add(rdoor); kitchenProps.fridgeDoor = rdoor;
  const rd = shadow(box(1.68, 1.9, .12, '#e6ecec')); rd.position.set(.84, 0, 0); rdoor.add(rd);
  const rh = box(.1, .7, .1, '#8a97a8'); rh.position.set(1.6, .2, .12); rdoor.add(rh);
  for (let i = 0; i < 6; i++) { const m = ball(.07, ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#9b59b6', '#e67e22'][i], 0); m.position.set(-.5 + (i % 3) * .5, 1.1 + Math.floor(i / 3) * .45, .63); fridge.add(m); }
  const photo = box(.55, .4, .03, '#fff'); photo.position.set(.2, .45, .63); photo.rotation.z = .08; fridge.add(photo);
  const note = box(.35, .35, .03, '#f1c40f'); note.position.set(-.35, .55, .63); note.rotation.z = -.1; fridge.add(note);
  // microwave: hollow shell so the phone can spin inside
  const mw = new THREE.Group(); mw.position.set(.6, 1.32, -6.15); g.add(mw); kitchenProps.mw = mw;
  const mb = mat('#f2f2ee');
  const panel = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mb); m.position.set(x, y, z); m.castShadow = true; mw.add(m); return m; };
  panel(1.3, .06, .95, 0, -.37, 0); panel(1.3, .06, .95, 0, .37, 0);
  panel(1.3, .74, .06, 0, 0, -.45); panel(.06, .74, .95, -.62, 0, 0); panel(.22, .74, .95, .54, 0, 0);
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .68), new THREE.MeshBasicMaterial({ color: '#3f545e' })); inner.position.set(-.05, 0, -.4); mw.add(inner);
  const tray = cyl(.4, .4, .03, '#8a97a8', 12); tray.position.set(-.05, -.3, 0); mw.add(tray); kitchenProps.tray = tray;
  const win2 = new THREE.Mesh(new THREE.PlaneGeometry(.62, .5), new THREE.MeshStandardMaterial({ color: '#2c3440', transparent: true, opacity: .4 })); win2.position.set(-.15, -.03, .44); mw.add(win2);
  const led = new THREE.Mesh(new THREE.PlaneGeometry(.3, .14), new THREE.MeshBasicMaterial({ color: '#33ff66' })); led.position.set(.42, .22, .475); mw.add(led); kitchenProps.mwLed = led;
  const btn = box(.1, .3, .04, '#c9564a'); btn.position.set(.52, -.08, .47); mw.add(btn);
  const mwDoor = new THREE.Group(); mwDoor.position.set(-.62, 0, .47); mw.add(mwDoor); kitchenProps.mwDoor = mwDoor;
  const md = shadow(box(1.2, .74, .05, '#e6e6e2')); md.position.set(.6, 0, 0); mwDoor.add(md);
  // wall clock
  const clock = new THREE.Group(); clock.position.set(-2.2, 4.2, -6.7); g.add(clock); kitchenProps.clock = clock;
  const face = cyl(.5, .5, .08, '#fff', 16); face.rotation.x = Math.PI / 2; clock.add(face);
  const hand = (l, c) => { const h = box(.05, l, .03, c); h.position.y = l / 2 - .02; const p = new THREE.Group(); p.add(h); p.position.z = .06; clock.add(p); return p; };
  kitchenProps.handH = hand(.3, '#20242c'); kitchenProps.handM = hand(.42, '#c9564a');
  const bowl = cyl(.45, .3, .25, '#c9564a', 10); bowl.position.set(-6.6, 1.07, -6.2); g.add(bowl);
  [[0, 0, '#e8b45f'], [.2, .05, '#c9564a'], [-.18, .06, '#47a86b']].forEach(([x, z, c]) => { const f = ball(.14, c, 0); f.position.set(-6.6 + x, 1.28, -6.2 + z); g.add(f); });
  const pan = cyl(.3, .3, .1, '#20242c', 10); pan.position.set(4.2, 3.0, -6.2); g.add(pan);
  const pan2 = cyl(.26, .26, .1, '#8a97a8', 10); pan2.position.set(4.2, 2.6, -6.2); g.add(pan2);
  const poster = box(1.1, 1.5, .05, '#e8b45f'); poster.position.set(1.6, 3.3, -6.8); g.add(poster);
  const pstripe = box(.9, .18, .06, '#c9564a'); pstripe.position.set(1.6, 3.75, -6.77); g.add(pstripe);
  const wshelf = box(1.8, .08, .5, '#a8794c'); wshelf.position.set(-.6, 3.0, -6.75); g.add(wshelf);
  for (let i = 0; i < 4; i++) { const jar = cyl(.09, .08, .3, ['#47a86b', '#e8b45f', '#c9564a', '#3b7dd8'][i], 8); jar.position.set(-1.2 + i * .42, 3.2, -6.75); g.add(jar); }
  for (let i = 0; i < 3; i++) { const u2 = box(.05, .5, .05, '#8a97a8'); u2.position.set(3.9 + i * .3, 2.5, -6.6); u2.rotation.z = .3 - i * .3; g.add(u2); }
  const backwall = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.4, .2), new THREE.MeshStandardMaterial({ color: '#efe3cf', flatShading: true, roughness: .92, emissive: '#585044', emissiveIntensity: .85 })); backwall.position.set(3.6, 2.2, 1.9); g.add(backwall);
  const bwin = new THREE.Group(); bwin.position.set(4.6, 2.5, 1.78); g.add(bwin);
  bwin.add(box(1.4, 1.2, .08, '#9fd3ea')); bwin.add(box(.1, 1.2, .1, '#fff')); bwin.add(box(1.4, .1, .1, '#fff'));
  const bart = box(.8, 1.0, .05, '#9b59b6'); bart.position.set(2.2, 2.6, 1.78); bart.rotation.z = .06; g.add(bart);
  const plant = new THREE.Group(); plant.position.set(7.2, 0, -4.5); g.add(plant);
  plant.add(shadow(cyl(.22, .16, .4, '#c9564a', 8)));
  for (let i = 0; i < 5; i++) { const lf = ball(.16, '#47a86b', 0); lf.scale.set(1, .5, 1); lf.position.set(Math.sin(i * 2.2) * .2, .55 + i * .12, Math.cos(i * 2.2) * .2); plant.add(lf); }
  const kd = new THREE.Group(); kd.position.set(7.4, 0, 2.6); g.add(kd); kitchenProps.door = kd;
  kd.add(shadow(box(1.4, 2.7, .1, '#a8794c'))); kd.children[0].position.y = 1.35;
  const knob = ball(.06, '#f1c40f', 0); knob.position.set(-.5, 1.35, .1); kd.add(knob);
  const lamp2 = new THREE.Group(); lamp2.position.set(0, 4.6, -2.5); g.add(lamp2);
  lamp2.add(cyl(.02, .02, 1.0, '#444a52', 6));
  const shd2 = cyl(.4, .6, .5, '#e8b45f', 8); shd2.position.y = -.5; lamp2.add(shd2);
  const bulb = new THREE.PointLight('#ffe8b0', .8, 12, 2); bulb.position.y = -.8; lamp2.add(bulb);
  // charger + outlet on the counter (mom's fix)
  const outlet = box(.3, .4, .06, '#f2f2ee'); outlet.position.set(2.4, 1.35, -6.82); g.add(outlet);
  kitchenProps.outlet = outlet;
});

// --- freezer interior ---
stage('freezer', g => {
  const wallC = '#cfe6f2';
  const fl = box(6, .2, 6, '#dceef8'); fl.position.y = -.1; fl.receiveShadow = true; g.add(fl);
  const ceil = box(6, .2, 6, '#eaf6fc'); ceil.position.y = 4.2; g.add(ceil);
  const w1 = box(6, 4.4, .3, wallC); w1.position.set(0, 2.2, -3); g.add(w1);
  const w2 = box(.3, 4.4, 6, wallC); w2.position.set(-3, 2.2, 0); g.add(w2);
  g.userData.lights.userData.key.color = new THREE.Color('#dff4ff');
  g.userData.lights.userData.key.position.set(0, 8, 4);
  g.userData.lights.children[0].groundColor = new THREE.Color('#bcd8e8');
  const strip = new THREE.Mesh(new THREE.BoxGeometry(4.5, .08, .3), new THREE.MeshBasicMaterial({ color: '#ffffff' })); strip.position.set(0, 4.05, -2.4); g.add(strip);
  const stripLight = new THREE.PointLight('#dff4ff', 1.2, 10, 2); stripLight.position.set(0, 3.7, -2.2); g.add(stripLight);
  for (let s = 0; s < 3; s++) {
    const y = 1.0 + s * 1.05;
    const shelf = shadow(box(5.4, .12, 1.3, '#f2fafd')); shelf.position.set(0, y, -2.2); g.add(shelf);
    for (let i = 0; i < 7; i++) {
      const r = hash3(s, i, 1);
      if (r < .38) { const bag = box(.55, .7, .3, ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6'][Math.floor(hash3(s, i, 2) * 5)]); bag.position.set(-2.3 + i * .78, y + .41, -2.2); bag.rotation.y = hash3(s, i, 3) * .4 - .2; g.add(bag); const lbl = box(.3, .2, .02, '#fff'); lbl.position.set(0, .05, .16); bag.add(lbl); }
      else if (r < .62) { const tub = cyl(.22, .18, .5, ['#e67e22', '#c0392b', '#5db4dd'][Math.floor(hash3(s, i, 4) * 3)], 8); tub.position.set(-2.3 + i * .78, y + .31, -2.2); g.add(tub); const lid = cyl(.23, .23, .08, '#f2f2ee', 8); lid.position.y = .28; tub.add(lid); }
      else if (r < .8) { const pizza = box(.7, .12, .7, '#c8a25a'); pizza.position.set(-2.3 + i * .78, y + .12, -2.2); g.add(pizza); const pep = ball(.05, '#c0392b', 0); pep.position.y = .08; pizza.add(pep); }
      else { const bi = box(.5, .5, .5, '#dff0fa'); bi.position.set(-2.3 + i * .78, y + .31, -2.2); bi.rotation.y = .3; g.add(bi); }
    }
  }
  for (let i = 0; i < 5; i++) { const m = ball(.3 + hash3(i, 9, 9) * .25, '#ffffff', 0); m.scale.y = .4; m.position.set(-2 + i, .14, 1 + hash3(i, 3, 3) * 1.5); g.add(m); }
  for (let i = 0; i < 8; i++) { const ic = cyl(.02, .001, .25 + hash3(i, 5, 5) * .3, '#eaf6fc', 5); ic.position.set(-2.4 + i * .7, 4.0, -2.6 + hash3(i, 7, 7) * .8); ic.rotation.x = Math.PI; g.add(ic); }
  const nugHome = new THREE.Group(); nugHome.position.set(.05, 2.15, -1.9); g.add(nugHome);
  for (let i = 0; i < 6; i++) { const n = nugget(1 + hash3(i, 1, 1) * .5); n.position.set(-.5 + (i % 3) * .5, Math.floor(i / 3) * .2, hash3(i, 2, 2) * .3 - .15); n.rotation.y = hash3(i, 4, 4) * 3; nugHome.add(n); }
  for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .12, side: THREE.DoubleSide })); sp.position.set(-2 + hash3(i, 8, 8) * 4, 1 + hash3(i, 6, 6) * 2.5, -1 - hash3(i, 2, 2) * 1.5); sp.rotation.y = hash3(i, 5, 5); g.add(sp); }
});

// ---------- RIGS ----------
const hero = guy({}); hero.skin0 = '#e8b483'; scene.add(hero.root); hero.root.visible = false;
const mom = guy({ skin: '#eab68e', shirt: '#f2c230', dress: true, hair: '#b03a2e', longHair: true, shoes: '#c0392b' }); mom.skin0 = '#eab68e'; scene.add(mom.root); mom.root.visible = false;
const handPhone = phone('low1'); scene.add(handPhone); handPhone.visible = false;
const nuggetHero = nugget(1.4); scene.add(nuggetHero); nuggetHero.visible = false;
const freezerPhone = phone('snow', .2); scene.add(freezerPhone); freezerPhone.visible = false;
const mwPhone = phone('still1', .1); scene.add(mwPhone); mwPhone.visible = false;
// frost shell for the frozen phone
const frostShell = new THREE.Mesh(new THREE.BoxGeometry(.44, .72, .12), new THREE.MeshStandardMaterial({ color: '#eaf6fc', transparent: true, opacity: .55, roughness: .4 }));
frostShell.visible = false; scene.add(frostShell);

const K = kitchenProps;
let freezerOpen = 0, mwDoorOpen = 0;

// ---------- SHOTS ----------
const SHOTS = [
  // line1 0.00-3.76 hook: phone at 1%
  [0.00, 'bedroom', (u, t) => {
    place(hero, -1.2, -3.4); face(hero, -.6, 2.4); stand(hero);
    armPhone(hero, .55); holdPhoneInHand(handPhone, hero);
    hero.parts.headG.rotation.x = -.25;
    cam([0.18, 1.67, 0.19], [-1.0, 1.3, -3.4], 40, u, .1);
  }],
  [0.71, 'bedroom', (u, t) => {
    place(hero, -1.2, -3.4); face(hero, -.9, 2.6); stand(hero);
    armPhone(hero, .9); holdPhoneInHand(handPhone, hero);
    cam([-4.56, 1.95, -1.47], [-1.1, 1.45, -3.4], 38, u, .12);
  }],
  [1.58, 'bedroom', (u, t) => {
    place(hero, -1.2, -3.4); face(hero, -.9, 2.6); stand(hero); armPhone(hero, .9);
    holdPhoneInHand(handPhone, hero);
    browFurrow(hero, 1); mouthBig(hero, .5 + Math.sin(t * 9) * .3);
    camFaceECU(hero, 36, u, -.2);
  }],
  [2.50, 'bedroom', (u, t) => {
    place(hero, -1.2, -3.4); face(hero, -1.6, 1.6); stand(hero);
    armPhone(hero, 1.25); hero.parts.headG.rotation.x = -.4;
    holdPhoneInHand(handPhone, hero);
    cam([-3.4, 0.9, -0.81], [-1.2, 1.3, -3.4], 44, u, .1);
  }],
  // line2 3.76-9.60 panic montage
  [3.76, 'bedroom', (u, t) => {
    place(hero, -1.2, -3.4); face(hero, -.9, 2.6); stand(hero); armPhone(hero, .9);
    holdPhoneInHand(handPhone, hero); handPhone.userData.screen('apps');
    hero.parts.armR.el.rotation.x = -.8 * Math.max(0, Math.sin(t * 14));
    cam([-4.37, 2.05, -2.29], [-1.1, 1.45, -3.4], 36, u, .15);
  }],
  [4.74, 'bedroom', (u, t) => {
    place(hero, -1.2, -3.4); face(hero, -.9, 2.6); stand(hero); armPhone(hero, .95);
    holdPhoneInHand(handPhone, hero); handPhone.userData.screen('toggles');
    cam([-4.42, 1.97, -2.43], [-1.1, 1.45, -3.4], 36, u, -.1);
  }],
  [5.71, 'bedroom', (u, t) => {
    place(hero, -1.2, -3.4); face(hero, -.9, 2.6); stand(hero); armPhone(hero, .95);
    holdPhoneInHand(handPhone, hero); handPhone.userData.screen('dim');
    handPhone.userData.light.intensity = .35 * (1 - ease(u) * .8);
    cam([-4.4, 1.96, -2.36], [-1.1, 1.45, -3.4], 36, u, .08);
  }],
  [6.74, 'bedroom', (u, t) => {
    place(hero, -1.2, -3.4); face(hero, -.9, 2.6); stand(hero); armPhone(hero, .95);
    holdPhoneInHand(handPhone, hero); handPhone.userData.screen('sad');
    camFaceECU(hero, 40, u, .15); browSad(hero);
  }],
  [7.84, 'bedroom', (u, t) => {
    place(hero, -1.2, -3.4); face(hero, -1.4, 2.0); stand(hero); armPhone(hero, .95);
    holdPhoneInHand(handPhone, hero); handPhone.userData.screen('still1');
    hero.root.rotation.z = Math.sin(t * 7) * .05;
    cam([-3.5, 1.37, -1.1], [-1.2, 1.3, -3.4], 46, u, .12);
  }],
  // line3 10.00-11.86 still losing battery
  [10.00, 'bedroom', (u, t) => {
    place(hero, -1.2, -3.4); face(hero, -.9, 2.6); stand(hero); armPhone(hero, .9);
    holdPhoneInHand(handPhone, hero); handPhone.userData.screen('still1');
    shake(.5, t - 10.00);
    cam([-4.29, 1.91, -2.03], [-1.1, 1.45, -3.4], 36, u, 0);
  }],
  [11.05, 'bedroom', (u, t) => {
    place(hero, -1.2, -3.4); face(hero, -.9, 2.6); stand(hero); armPhone(hero, .7);
    holdPhoneInHand(handPhone, hero);
    browHigh(hero); mouthBig(hero, .8);
    camFaceECU(hero, 38, u, .1);
  }],
  // line4 12.26-13.65 run for a solution
  [12.26, 'bedroom', (u, t) => {
    const x = mix(-1.2, 5.5, ease(u)), z = mix(-3.4, 2.2, ease(u));
    place(hero, x, z); face(hero, x + 1, z + 1); walkCycle(hero, t, 13);
    hero.parts.armL.sh.rotation.x = -1.2;
    cam([-2.5, 1.7, .2], [x, 1.2, z], 46, u, .08);
  }],
  // line5 14.05-16.56 kitchen: freezer idea
  [14.05, 'kitchen', (u, t) => {
    place(hero, mix(1.2, 4.4, ease(u)), -3.6); face(hero, 5.6, -6.0); walkCycle(hero, t, 10);
    cam([-0.5, 1.6, -5.3], [hero.root.position.x, 1.4, hero.root.position.z], 44, u, .1);
  }],
  [14.87, 'kitchen', (u, t) => {
    place(hero, 4.55, -4.4); face(hero, 2.4, -1.8); stand(hero);
    reachOpen(hero, 1); freezerOpen = ease(u);
    cam([2.6, 1.6, -3.6], [4.55, 1.5, -4.5], 40, u, .12);
  }],
  [15.69, 'kitchen', (u, t) => {
    place(hero, 4.55, -4.4); face(hero, 5.6, -6.0); stand(hero);
    freezerOpen = 1; breath(hero, t);
    cam([4.2, 2.1, -3.4], [5.6, 2.55, -5.85], 40, u, -.08);
  }],
  // line6 16.96-18.98 cold logic
  [16.96, 'kitchen', (u, t) => {
    place(hero, 4.55, -4.4); face(hero, 3.4, -2.0); stand(hero); freezerOpen = 0;
    browFurrow(hero, 1); hero.parts.headG.rotation.x = .12;
    camFaceECU(hero, 36, u, .1);
  }],
  [17.84, 'kitchen', (u, t) => {
    place(hero, 4.55, -4.4); face(hero, 4.0, -2.4); stand(hero); freezerOpen = 0;
    armPhone(hero, .95); holdPhoneInHand(handPhone, hero); handPhone.userData.screen('snow');
    cam([2.38, 1.95, -0.8], [4.7, 1.5, -4.6], 34, u, .1);
  }],
  // line7 19.37-23.67 wrap + nuggets + strut
  [19.37, 'freezer', (u, t) => {
    place(hero, .6, -.9, .4); stand(hero);
    hero.parts.armL.sh.rotation.x = -1.2; hero.parts.armR.sh.rotation.x = -1.2;
    hero.parts.armL.el.rotation.x = -.7; hero.parts.armR.el.rotation.x = -.7;
    handPhone.visible = true; handPhone.position.set(.6, 1.45, -.55); handPhone.rotation.set(-.4, .35, 0);
    handPhone.scale.setScalar(.8);
    cam([2.9, 1.9, 1.1], [.6, 1.55, -.95], 40, u, .1);
  }],
  [20.31, 'freezer', (u, t) => {
    place(hero, .95, -.75, -.55); stand(hero);
    freezerPhone.visible = true; freezerPhone.position.set(.4, 2.42, -1.75); freezerPhone.rotation.set(-.2, .2, .25);
    cam([2.6, 2.5, 1.0], [.42, 2.3, -1.8], 38, u, .12);
  }],
  [21.30, 'freezer', (u, t) => {
    place(hero, .8, -.85, .1); stand(hero);
    freezerPhone.visible = true; freezerPhone.position.set(.4, 2.42, -1.75); freezerPhone.rotation.set(-.2, .2, .25);
    nuggetGag(t, 0);
    cam([3.0, 2.55, 1.35], [.5, 2.25, -1.75], 36, u, -.1);
  }],
  [22.24, 'freezer', (u, t) => {
    place(hero, .7, -.8, .5); stand(hero);
    hero.parts.armR.sh.rotation.x = -2.6; hero.parts.armR.el.rotation.x = -.2;
    freezerPhone.visible = true; freezerPhone.position.set(.4, 2.42, -1.75);
    browProud(hero); mouthBig(hero, .4);
    cam([2.9, .9, 1.6], [.7, 1.7, -.85], 42, u, .1);
  }],
  // line8 24.08-25.36 five minutes later
  [24.08, 'kitchen', (u, t) => {
    hideAllRigs();
    K.handH.rotation.z = -u * 9; K.handM.rotation.z = -u * 30;
    cam([-2.2, 4.2, -1.5], [-2.2, 4.2, -6.7], 30, u, .08);
  }],
  // line9 25.76-28.66 back to freezer: frozen
  [25.76, 'kitchen', (u, t) => {
    place(hero, 4.4, -4.2); face(hero, 5.6, -6.0); stand(hero);
    freezerOpen = ease(u * 2);
    cam([2.9, 1.8, -2.2], [4.4, 1.5, -4.2], 44, u, .12);
  }],
  [26.66, 'freezer', (u, t) => {
    place(hero, .55, -.85, .3); stand(hero); shiver(hero, t);
    freezerPhone.visible = true; freezerPhone.position.set(.4, 2.42, -1.75); freezerPhone.rotation.set(-.2, .2, .25);
    frostPhone(u);
    cam([2.7, 2.0, 1.15], [.55, 1.7, -1.0], 40, u, .1);
  }],
  [27.60, 'freezer', (u, t) => {
    place(hero, .55, -.85, .3); stand(hero); shiver(hero, t);
    freezerPhone.visible = true; freezerPhone.position.set(.4, 2.42, -1.75); frostPhone(1);
    camFaceECU(hero, 40, u, .05); blueFace(.35);
    breath(hero, t);
  }],
  // line10 29.05-30.52 LOW BATTERY notification
  [29.05, 'freezer', (u, t) => {
    place(hero, .55, -.85, .3); stand(hero); shiver(hero, t);
    freezerPhone.visible = true; freezerPhone.position.set(.42, 2.42, -1.72); freezerPhone.rotation.set(-.2, .2, .25);
    frostPhone(1); freezerPhone.userData.screen('lowbat');
    freezerPhone.userData.light.intensity = 1.2 + Math.sin(t * 18) * .8;
    cam([2.0, 2.6, .8], [.42, 2.4, -1.75], 36, u, 0);
    shake(.25, t - 29.05);
  }],
  // line11 30.92-33.67 BRO YOU'RE IN A FREEZER
  [30.92, 'freezer', (u, t) => {
    place(hero, .55, -.85, .3); stand(hero);
    freezerPhone.visible = true; freezerPhone.position.set(.42, 2.42, -1.72);
    browFurrow(hero, 1.2); mouthBig(hero, 1.4);
    hero.parts.armL.sh.rotation.x = -2.8; hero.parts.armR.sh.rotation.x = -2.8;
    camFaceECU(hero, 42, u, .1);
  }],
  [32.25, 'freezer', (u, t) => {
    place(hero, .5, -.8, .2); stand(hero);
    mouthBig(hero, 1.6);
    hero.parts.armL.sh.rotation.z = -2.6; hero.parts.armR.sh.rotation.z = 2.6;
    shake(.4, t - 32.25);
    nuggetGag(t - 32.25, 1);
    cam([1.8, 2.2, 2.6], [.5, 1.9, -1.2], 46, u, .12);
  }],
  // line12 34.08-36.77 microwave
  [34.08, 'kitchen', (u, t) => {
    place(hero, mix(3.4, .9, ease(u)), mix(-3.2, -4.6, ease(u))); face(hero, .6, -6.15); walkCycle(hero, t, 12);
    cam([2.21, 1.53, -2.44], [0.9, 1.3, -5.2], 46, u, .1);
  }],
  [34.97, 'kitchen', (u, t) => {
    place(hero, .7, -4.9); face(hero, .6, -6.15); stand(hero);
    mwDoorOpen = ease(u);
    handPhone.visible = true; handPhone.position.set(.55, 1.45, -5.9); handPhone.rotation.set(0, .4, .6);
    handPhone.userData.screen('still1');
    cam([3.0, 1.75, -3.4], [.8, 1.4, -6.0], 40, u, .1);
  }],
  [35.89, 'kitchen', (u, t) => {
    place(hero, .7, -4.9); face(hero, .6, -6.15); stand(hero);
    mwDoorOpen = 1; handPhone.visible = false;
    mwPhone.visible = true; mwPhone.position.set(.55, 1.28, -6.15); mwPhone.rotation.set(-.25, t * 3, .3);
    mwPhone.userData.screen('still1');
    cam([2.3, 1.75, -4.3], [.55, 1.35, -6.1], 34, u, .06);
  }],
  // line13 37.44-38.34 mom walks in
  [37.44, 'kitchen', (u, t) => {
    place(hero, .7, -4.9); face(hero, 4.0, 1.0); stand(hero);
    mwPhone.visible = true; mwPhone.position.set(.55, 1.28, -6.15); mwPhone.rotation.y = t * 4;
    place(mom, mix(6.4, 3.6, ease(u)), 1.2); face(mom, .7, -4.9); walkCycle(mom, t, 7);
    cam([2.2, 1.7, -.6], [mom.root.position.x, 1.3, 1.0], 46, u, .1);
  }],
  // line14 38.74-43.27 the tableau
  [38.74, 'kitchen', (u, t) => {
    place(hero, .7, -4.9); face(hero, 3.4, -.4); stand(hero);
    mwPhone.visible = true; mwPhone.position.set(.55, 1.28, -6.15); mwPhone.rotation.y = t * 4;
    place(mom, 6.5, 2.0); face(mom, 8, 2.5); stand(mom); browHigh(mom);
    nuggetHero.visible = true; nuggetHero.position.set(1.38, 1.4, -4.55); nuggetHero.rotation.z = -.4;
    hero.parts.armR.sh.rotation.x = -1.7; hero.parts.armR.el.rotation.x = -.5;
    cam([2.52, 1.78, -1.55], [0.6, 1.4, -5.0], 44, u, .08);
  }],
  [39.80, 'kitchen', (u, t) => {
    place(hero, .7, -4.9); face(hero, .6, -6.15); stand(hero);
    mwPhone.visible = true; mwPhone.position.set(.55, 1.28, -6.15); mwPhone.rotation.set(-.3, t * 3, .35);
    place(mom, 6.5, 2.0); face(mom, 8, 2.5); stand(mom);
    mwDoorOpen = 1;
    cam([1.9, 1.6, -4.6], [.55, 1.35, -6.15], 40, u, .05);
  }],
  [40.78, 'kitchen', (u, t) => {
    place(hero, .7, -4.9); face(hero, 3.4, -.4); stand(hero);
    mwPhone.visible = false;
    place(mom, 6.5, 2.0); face(mom, 8, 2.5); stand(mom);
    browHigh(mom); mouthBig(mom, .3);
    camFaceECU(mom, 38, u, .1);
  }],
  [41.76, 'kitchen', (u, t) => {
    place(hero, .7, -4.9); face(hero, 3.4, -.4); stand(hero);
    place(mom, 6.5, 2.0); face(mom, 8, 2.5); stand(mom);
    hero.parts.headG.rotation.y = Math.sin(u * Math.PI) * .5 - .25;
    nuggetHero.visible = true; nuggetHero.position.set(1.1, 1.55, -4.6); nuggetHero.rotation.z = .2;
    hero.parts.armR.sh.rotation.x = -1.9; hero.parts.armR.el.rotation.x = -.6;
    cam([2.69, 1.8, -1.55], [0.9, 1.45, -4.7], 42, u, .08);
  }],
  // line15 43.67-44.85 MOM: what the FUCK are you doing
  [43.67, 'kitchen', (u, t) => {
    place(hero, .7, -4.9); stand(hero);
    place(mom, 3.2, -.2); face(mom, .7, -4.9); stand(mom);
    browFurrow(mom, 1.3); mouthBig(mom, 1.3);
    mom.parts.armL.sh.rotation.z = .9; mom.parts.armR.sh.rotation.z = -.9;
    camFaceECU(mom, 40, u, -.1);
    shake(.3, t - 43.67);
  }],
  // line16 45.25-46.68 you explain
  [45.25, 'kitchen', (u, t) => {
    place(hero, .7, -4.9); face(hero, 3.2, -.2); stand(hero);
    place(mom, 3.2, -.2); face(mom, .7, -4.9); stand(mom);
    nuggetHero.visible = true; nuggetHero.position.set(1.38, 1.42, -4.5); nuggetHero.rotation.z = -.15;
    hero.parts.armR.sh.rotation.x = -1.6; hero.parts.armR.el.rotation.x = -.7;
    browProud(hero); mouthBig(hero, .7 + Math.sin(t * 10) * .2);
    cam([2.69, 1.68, -1.31], [0.9, 1.5, -4.7], 40, u, .1);
  }],
  // line17 47.36-49.51 mom plugs it in
  [47.36, 'kitchen', (u, t) => {
    place(hero, .7, -4.9); face(hero, 2.6, -.2); stand(hero);
    place(mom, 2.6, -.2); face(mom, 2.2, -5.2); stand(mom);
    mom.parts.armR.sh.rotation.x = -1.5; mom.parts.armR.el.rotation.x = -.9;
    handPhone.visible = true; handPhone.position.set(2.2, 1.5, -4.6); handPhone.rotation.set(0, -.5, .4);
    handPhone.userData.screen('still1');
    cam([3.33, 1.74, -2.03], [2.2, 1.35, -5.2], 42, u, .1);
  }],
  [48.31, 'kitchen', (u, t) => {
    place(hero, .7, -4.9); face(hero, 2.6, -.2); stand(hero);
    place(mom, 2.2, -.6); face(mom, 2.4, -6.0); stand(mom);
    mom.parts.armL.sh.rotation.x = -.6;
    handPhone.visible = true; handPhone.position.set(2.0, 1.14, -5.55); handPhone.rotation.set(-1.35, 0, 0);
    handPhone.userData.screen('charging');
    cable(u);
    cam([3.19, 1.69, -2.71], [2.0, 1.1, -5.6], 30, u, .08);
  }],
  // line18 49.91-50.65 it starts charging
  [49.91, 'kitchen', (u, t) => {
    hideAllRigs();
    handPhone.visible = true; handPhone.position.set(2.0, 1.14, -5.55); handPhone.rotation.set(-1.35, 0, 0);
    handPhone.userData.screen('charging');
    cable(1);
    handPhone.userData.light.intensity = .5 + Math.sin(t * 10) * .3;
    cam([2.28, 1.84, -3.36], [2.0, 1.12, -5.56], 22, u, .04);
  }],
  // line19 51.05-53.83 the burn
  [51.05, 'kitchen', (u, t) => {
    place(hero, .7, -4.9); face(hero, 3.0, -2.0); stand(hero);
    browHigh(hero, .4); mouthFlat(hero);
    camFaceECU(hero, 38, u, .06);
  }],
  [51.97, 'kitchen', (u, t) => {
    place(hero, .9, -4.4); face(hero, 3.0, -1.0); slouch(hero);
    place(mom, mix(3.4, 5.8, u), -2.6); face(mom, 8, 2.5); walkCycle(mom, t, 6);
    cam([-0.2, 1.7, -2.0], [1.5, 1.35, -4.2], 46, u, .08);
  }],
  [52.96, 'kitchen', (u, t) => {
    place(hero, .9, -4.4); face(hero, 3.0, -1.0); slouch(hero);
    browHigh(hero, .5);
    nuggetHero.visible = true; nuggetHero.position.set(1.35, 1.15, -4.2); nuggetHero.rotation.z = .5;
    hero.parts.armR.sh.rotation.x = -.6; hero.parts.armR.el.rotation.x = -1.1;
    camFaceECU(hero, 44, u, .12);
  }],
  // line20 54.51-55.31 + hold: MOM: fucking smoothbrain
  [54.51, 'kitchen', (u, t) => {
    place(hero, .9, -4.4); face(hero, 3.0, -1.0); slouch(hero);
    place(mom, 5.8, 1.4); face(mom, 3.0, -2.0); stand(mom);
    browFurrow(mom, .8); mouthFlat(mom);
    mom.parts.headG.rotation.z = -.12;
    camFaceECU(mom, 40, u, .05);
  }],
];

const LAST_END = 56.36;

// ---------- helpers ----------
function place(g, x, z, rotY) { g.root.position.set(x, 0, z); if (rotY !== undefined) g.root.rotation.y = rotY; }
function face(g, tx, tz) { g.root.rotation.y = Math.atan2(tx - g.root.position.x, tz - g.root.position.z); }
function stand(g) { resetPose(g); }
function armPhone(g, k) { g.parts.armR.sh.rotation.x = -1.35 * k - .2; g.parts.armR.el.rotation.x = -.9 * k; g.parts.armL.sh.rotation.z = .2; }
function holdPhoneInHand(ph, g) {
  const p = g.parts.armR, wp = new THREE.Vector3(); p.el.getWorldPosition(wp);
  ph.visible = true; ph.scale.setScalar(1);
  ph.position.copy(wp); ph.position.y -= .42;
  ph.rotation.set(-1.1, g.root.rotation.y, -.25);
}
function camFaceECU(g, fov, u, drift) {
  const f = g.face.f.getWorldPosition(new THREE.Vector3());
  const dir = new THREE.Vector3(Math.sin(g.root.rotation.y), 0, Math.cos(g.root.rotation.y));
  const p = f.clone().addScaledVector(dir, 2.6);
  cam(p.x, f.y + .04, p.z, f.x, f.y, f.z, fov, u, drift || 0);
}
function browFurrow(g, k = 1) { g.face.brows[0].rotation.z = .42 + .3 * k; g.face.brows[1].rotation.z = -.42 - .3 * k; g.face.brows.forEach(b => b.position.y = .125 - .02 * k); }
function browHigh(g, k = 1) { g.face.brows.forEach(b => b.position.y = .125 + .06 * k); g.face.brows[0].rotation.z = .42 - .35 * k; g.face.brows[1].rotation.z = -.42 + .35 * k; }
function browSad(g) { g.face.brows[0].rotation.z = .12; g.face.brows[1].rotation.z = -.12; g.face.brows.forEach(b => b.position.y = .165); }
function browProud(g) { browHigh(g, .6); }
function mouthBig(g, k) { g.face.mouth.scale.set(.7 + k * .9, .7 + k * 1.6, 1); }
function mouthFlat(g) { g.face.mouth.scale.set(1.25, .5, 1); }
function reachOpen(g, k) { g.parts.armR.sh.rotation.x = -1.9 * k; g.parts.armR.el.rotation.x = -.4; }
function shiver(g, t) { g.root.position.x += Math.sin(t * 34) * .015; g.root.rotation.z = Math.sin(t * 30) * .03; }
function slouch(g) { g.parts.hips.position.y = .82; g.parts.torso.rotation.x = .18; g.parts.headG.rotation.x = .3; g.parts.armL.sh.rotation.z = .35; g.parts.armR.sh.rotation.z = -.35; }
function breath(g, t) {
  if (!g.breathPuff) { const b = ball(.1, '#ffffff', 0); b.material.transparent = true; g.root.add(b); g.breathPuff = b; }
  const b = g.breathPuff, k = (t * .9) % 1;
  const dir = new THREE.Vector3(Math.sin(g.root.rotation.y), 0, Math.cos(g.root.rotation.y));
  b.position.copy(dir).multiplyScalar(.45 + k * .6).setY(1.35);
  b.scale.setScalar(.5 + k); b.material.opacity = .5 * (1 - k);
}
function blueFace(k) { hero.parts.headMesh.material.color.set(mixColor('#e8b483', '#bcd9ea', k)); }
function mixColor(a, b, k) { return '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString(); }
function frostPhone(k) {
  frostShell.visible = k > .05;
  frostShell.position.copy(freezerPhone.position); frostShell.rotation.copy(freezerPhone.rotation);
  frostShell.material.opacity = .2 + .25 * k;
}
let nugFly = null;
function nuggetGag(dt, launch = 0) {
  if (!nugFly) { nugFly = nugget(1.2); scene.add(nugFly); }
  nugFly.visible = true;
  if (launch) {
    const d = Math.max(0, dt);
    nugFly.position.set(.4, 2.3 + d * 1.2, -1.6 - d * .8);
    nugFly.rotation.x = d * 12; nugFly.rotation.y = d * 9;
  } else {
    nugFly.position.set(.78, 2.4 + Math.sin(tNow * 6) * .04, -1.55);
    nugFly.rotation.y = 2.2; nugFly.lookAt(camera.position);
  }
  return nugFly;
}
function cable(k) {
  if (!K.cable) {
    const c = new THREE.Group();
    const plug = box(.16, .1, .12, '#f2f2ee'); plug.position.set(2.28, 1.1, -6.0); c.add(plug);
    const w1 = box(.03, .03, .5, '#e74c3c'); w1.position.set(2.3, 1.08, -6.35); c.add(w1);
    const w2 = box(.03, .3, .03, '#e74c3c'); w2.position.set(2.35, 1.22, -6.6); c.add(w2);
    scene.add(c); K.cable = c;
  }
  K.cable.visible = true;
}
function hideAllRigs() { hero.root.visible = false; mom.root.visible = false; handPhone.visible = false; nuggetHero.visible = false; if (nugFly) nugFly.visible = false; }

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
  hero.root.visible = true;
  mom.root.visible = (stageName === 'kitchen');
  if (stageName !== 'kitchen' && K.cable) K.cable.visible = false;
  if (stageName !== 'freezer') { if (nugFly) nugFly.visible = false; frostShell.visible = false; }
  resetPose(hero); resetPose(mom);
  handPhone.userData.light.intensity = .35; handPhone.userData.screen('low1');
  freezerPhone.userData.screen('snow'); freezerPhone.userData.light.intensity = .2;
  freezerOpen = 0; mwDoorOpen = 0;
  K.freezerDoor.rotation.y = 0; K.mwDoor.rotation.y = 0; K.mwLed.material.color.set('#33ff66');
  K.frostLight.intensity = 0;
  K.handH.rotation.z = 0; K.handM.rotation.z = 0;
  if (K.cable) K.cable.visible = false;
  handPhone.visible = false; nuggetHero.visible = false; freezerPhone.visible = false; mwPhone.visible = false;
  frostShell.visible = false;
  if (hero.breathPuff) hero.breathPuff.material.opacity = 0;
  blueFace(0);
  if (nugFly) nugFly.visible = false;
  act(u, t);
  K.freezerDoor.rotation.y = -freezerOpen * 1.9;
  K.mwDoor.rotation.y = -mwDoorOpen * 1.7;
  K.frostLight.intensity = freezerOpen * 1.4;
  const sd = t - shakeT0;
  const s = shakeAmt * Math.exp(-Math.max(0, sd) * 6);
  camera.position.copy(camShot.pos);
  camera.position.x += Math.sin(t * 61) * s * .1; camera.position.y += Math.cos(t * 53) * s * .08;
  camera.lookAt(camShot.look);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
};
window.ready = true;
window.debug = () => ({
  cam: [camera.position.x, camera.position.y, camera.position.z],
  fov: camera.fov,
  info: renderer.info.render,
  stages: Object.entries(STAGES).map(([k, g]) => [k, g.visible, g.children.length]),
  heroVisible: hero.root.visible,
  heroWorld: hero.root.position.toArray(),
  breath: !!hero.breathPuff,
  nan: !isFinite(camera.position.x + camera.position.y + camera.position.z + camShot.look.x),
});
window.render(0);
