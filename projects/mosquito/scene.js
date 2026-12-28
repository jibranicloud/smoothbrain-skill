// "The ping-pong ball you cannot catch" — street-skit vertical short (1080x1920, 30 fps),
// deterministic: window.render(t). Low-poly, flat-shaded, bright saturated light.
// Stages: living room -> hallway -> stairs -> dog corner. Beat times come from
// build/voice_turbo.wav (narrate_turbo --wpm 335, re-timed by retime.py).
import * as THREE from 'three';

const W = 1080, H = 1920, FPS = 30, DUR = 48.64;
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

// ---------- STAGES ----------
const STAGES = {};
function stage(name, build) { const g = new THREE.Group(); g.visible = false; scene.add(g); g.userData.lights = baseLight(); g.add(g.userData.lights); build(g); STAGES[name] = g; return g; }

// patterned wallpaper texture (skill: surfaces carry pattern, never flat colour)
function wallpaperTexture(base, motif, n = 8) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c2 = cv.getContext('2d');
  c2.fillStyle = base; c2.fillRect(0, 0, 256, 256);
  c2.fillStyle = motif;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * (256 / n) + ((j % 2) * 256 / n) / 2, y = j * (256 / n);
    c2.beginPath(); c2.moveTo(x + 256 / n / 2, y + 4); c2.lineTo(x + 256 / n - 4, y + 256 / n / 2); c2.lineTo(x + 256 / n / 2, y + 256 / n - 4); c2.lineTo(x + 4, y + 256 / n / 2); c2.closePath(); c2.fill();
  }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(9, 5);
  return tx;
}

// --- bedroom at night (the war zone) ---
const bedProps = {};
stage('bedroom', g => {
  const fl = box(16, .2, 14, '#8a6f52'); fl.position.y = -.1; fl.receiveShadow = true; g.add(fl);
  const wallB = box(16, 9, .3, '#5b4a6b'); wallB.position.set(0, 4.5, -7); wallB.receiveShadow = true; g.add(wallB);
  {
    const tx = wallpaperTexture('#5b4a6b', '#463854', 8);
    wallB.material = new THREE.MeshStandardMaterial({ map: tx, flatShading: true, roughness: .92 });
  }
  const wallL = box(.3, 9, 14, '#524360'); wallL.position.set(-8, 4.5, 0); g.add(wallL);
  const wallR = box(.3, 9, 14, '#5b4a6b'); wallR.position.set(8, 4.5, 0); g.add(wallR);
  // window: deep blue night + moon (skill: night is blue + warm, never black)
  const win = new THREE.Group(); win.position.set(-4.4, 2.9, -6.8); g.add(win);
  win.add(box(2.6, 2.4, .1, '#1d3355'));
  win.add(box(.12, 2.4, .12, '#fff')); win.add(box(2.6, .12, .12, '#fff'));
  const moon = ball(.34, '#f4ead2', 1); moon.position.set(.6, .5, -.35); win.add(moon);
  const moonGlow = glowSprite('#fff3c4', 1.6); moonGlow.position.set(.6, .5, -.2); win.add(moonGlow);
  // bed
  const bed = new THREE.Group(); bed.position.set(-4.6, 0, -2.2); g.add(bed);
  bed.add(shadow(box(2.6, .5, 3.6, '#6e5642')));
  const matt = shadow(box(2.4, .3, 3.4, '#e8e4da')); matt.position.y = .38; bed.add(matt);
  const bl = shadow(box(2.45, .2, 2.2, '#7a4a8a')); bl.position.set(0, .55, .5); bed.add(bl);
  const pil = shadow(box(.9, .24, .6, '#f2f2ee')); pil.position.set(0, .62, -1.2); bed.add(pil);
  // desk with keyboard + lava lamp (the mosquito's favourite hangout)
  const desk = new THREE.Group(); desk.position.set(2.8, 0, -5.6); g.add(desk);
  desk.add(shadow(box(3.4, .14, 1.3, '#a8794c')));
  [[-1.55, -.5], [1.55, -.5], [-1.55, .5], [1.55, .5]].forEach(([x, z]) => { const l = shadow(box(.12, .8, .12, '#8a6238')); l.position.set(x, -.45, z); desk.add(l); });
  const kb = shadow(box(1.1, .06, .4, '#2a2e36')); kb.position.set(-.3, .1, .1); desk.add(kb);
  for (let i = 0; i < 12; i++) { const k = box(.07, .03, .07, '#454b56'); k.position.set(-.78 + (i % 6) * .19, .13, -.02 + Math.floor(i / 6) * .17); desk.add(k); }
  const mon = shadow(box(1.5, .95, .1, '#20242c')); mon.position.set(1.1, .75, -.25); desk.add(mon);
  const monScr = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .75), new THREE.MeshBasicMaterial({ color: '#264a63' })); monScr.position.set(1.1, .75, -.18); desk.add(monScr);
  // lava lamp
  const lava = new THREE.Group(); lava.position.set(.9, .07, .35); g.add(lava); bedProps.lava = lava;
  lava.add(shadow(cyl(.16, .22, .12, '#8a6238', 8)));
  const glass = cyl(.13, .2, .55, '#ff8c3a', 8, { transparent: true, opacity: .55, emissive: new THREE.Color('#ff7a2a'), emissiveIntensity: .8 }); glass.position.y = .42; lava.add(glass);
  const blob = ball(.06, '#ffd23a', 0); blob.position.y = .35; lava.add(blob); bedProps.lavaBlob = blob;
  const lavaLight = new THREE.PointLight('#ff8c3a', .8, 4, 2); lavaLight.position.y = .5; lava.add(lavaLight);
  const lavaGlow = glowSprite('#ffb04a', 1.3); lavaGlow.position.set(0, .45, 0); lava.add(lavaGlow);
  // posters, shelf, lamp, door
  const po = (x, y, c) => { const p = box(1.0, 1.4, .06, c); p.position.set(x, y, -6.82); g.add(p); };
  po(4.8, 3.4, '#e8b45f'); po(6.4, 3.2, '#9b59b6', .05);
  const poster = box(1.2, 1.7, .05, '#264a63'); poster.position.set(-1.2, 3.3, -6.82); g.add(poster);
  const lamp = new THREE.Group(); lamp.position.set(6.6, 0, -3.4); g.add(lamp);
  lamp.add(shadow(cyl(.05, .4, 1.4, '#444a52', 6)));
  const shd = cyl(.35, .5, .5, '#f2c230', 8); shd.position.y = 1.55; lamp.add(shd);
  const lampBulb = new THREE.PointLight('#ffe8b0', .9, 8, 2); lampBulb.position.y = 1.5; lamp.add(lampBulb);
  const lampGlow = glowSprite('#ffdf8a', 1.8); lampGlow.position.set(0, 1.6, 0); lamp.add(lampGlow);
  const door = new THREE.Group(); door.position.set(7.7, 0, 2.2); door.rotation.y = -Math.PI / 2; g.add(door); bedProps.door = door;
  const dd = shadow(box(1.4, 2.7, .1, '#8a6238')); dd.position.y = 1.35; door.add(dd);
  const knob = ball(.06, '#f1c40f', 0); knob.position.set(-.5, 1.3, .1); door.add(knob);
  for (let i = 0; i < 5; i++) { const cl = box(.5, .4, .3, ['#c9564a', '#3b7dd8', '#e8b45f', '#47a86b', '#8a5a9a'][i]); cl.position.set(-6.5 + hash3(i, 1, 1) * 1.5, .2, -1 + hash3(i, 2, 2) * 4); g.add(cl); }
  const ceil = box(16, .2, 14, '#4a3d58', { emissive: '#8a8272', emissiveIntensity: .6 }); ceil.position.y = 4.55; g.add(ceil);
  const cl2 = new THREE.Group(); cl2.position.set(0, 4.5, 0); g.add(cl2);
  cl2.add(cyl(.02, .02, .7, '#444a52', 6));
  const shd2 = cyl(.4, .58, .45, '#e8b45f', 8); shd2.position.y = -.45; cl2.add(shd2);
  const bulb = new THREE.PointLight('#ffe8b0', .0, 12, 2); bulb.position.y = -.7; cl2.add(bulb); bedProps.ceilBulb = bulb;
  const clGlow = glowSprite('#ffdf8a', 0.001); clGlow.position.set(0, 3.9, 0); g.add(clGlow); bedProps.ceilGlow = clGlow;
});

// --- hallway (chemical refuge) ---
stage('hall', g => {
  const fl = box(8, .2, 16, '#d8c49a'); fl.position.y = -.1; fl.receiveShadow = true; g.add(fl);
  const wallL = box(.3, 9, 16, '#e7ddc4'); wallL.position.set(-4, 4.5, 0); g.add(wallL);
  const wallR = box(.3, 9, 16, '#efe6d2'); wallR.position.set(4, 4.5, 0); g.add(wallR);
  const wallEnd = box(8, 9, .3, '#efe6d2'); wallEnd.position.set(0, 4.5, -8); g.add(wallEnd);
  const run = box(1.6, .04, 14, '#4f7fb0'); run.position.set(0, .02, .5); run.receiveShadow = true; g.add(run);
  for (let i = 0; i < 9; i++) { const st = box(1.6, .045, .5, '#e8b45f'); st.position.set(0, .025, -6 + i * 1.5); g.add(st); }
  const door = (x, z, ry) => { const d = new THREE.Group(); d.position.set(x, 0, z); d.rotation.y = ry || 0; g.add(d); const dd = shadow(box(.1, 2.6, 1.3, '#8a6238')); dd.position.y = 1.3; d.add(dd); const kn = ball(.06, '#f1c40f', 0); kn.position.set(-.12, 1.25, .4); d.add(kn); };
  door(-3.9, -2, Math.PI / 2); door(3.9, .8, -Math.PI / 2);
  for (let i = 0; i < 4; i++) { const f = box(.7, .9, .05, '#8a6238'); f.position.set(3.82, 2.6, -4.5 + i * 2.2); g.add(f); const p = box(.5, .7, .06, ['#9fd3ea', '#e8b45f', '#47a86b', '#c9564a'][i]); p.position.set(3.83, 2.6, -4.5 + i * 2.2); g.add(p); }
  const cl = new THREE.Group(); cl.position.set(0, 4.5, 0); g.add(cl);
  cl.add(cyl(.02, .02, .7, '#444a52', 6));
  const shd = cyl(.4, .58, .45, '#e8b45f', 8); shd.position.y = -.45; cl.add(shd);
  const bulb = new THREE.PointLight('#ffe8b0', .7, 12, 2); bulb.position.y = -.7; cl.add(bulb);
  const gl = glowSprite('#ffdf8a', 1.8); gl.position.set(0, 3.9, 0); g.add(gl);
  const st = steamPlume(4); st.position.set(0, .3, -1); g.add(st); g.userData.steam = st;
});

// --- desk ECU set (the keyboard) ---
stage('desk', g => {
  const fl = box(10, .2, 10, '#8a6f52'); fl.position.y = -.1; fl.receiveShadow = true; g.add(fl);
  const wallB = box(10, 9, .3, '#5b4a6b'); wallB.position.set(0, 4.5, -5); g.add(wallB);
  {
    const tx = wallpaperTexture('#5b4a6b', '#463854', 8);
    wallB.material = new THREE.MeshStandardMaterial({ map: tx, flatShading: true, roughness: .92 });
  }
  const desk = new THREE.Group(); desk.position.set(0, 0, -1.6); g.add(desk);
  desk.add(shadow(box(3.4, .16, 1.5, '#a8794c')));
  const kb = shadow(box(1.6, .08, .55, '#2a2e36')); kb.position.set(0, .12, .1); desk.add(kb);
  const keys = ['#454b56', '#4a515c', '#3e444e'];
  for (let i = 0; i < 24; i++) { const k = box(.1, .04, .1, keys[i % 3]); k.position.set(-.68 + (i % 8) * .195, .17, -.09 + Math.floor(i / 8) * .19); desk.add(k); }
  const mug = cyl(.1, .09, .2, '#e74c3c'); mug.position.set(1.2, .18, .2); desk.add(mug);
  const chips = box(.5, .1, .35, '#e8b45f'); chips.position.set(-1.2, .13, .25); desk.add(chips);
  const lava = new THREE.Group(); lava.position.set(1.0, .08, -.3); g.add(lava);
  lava.add(shadow(cyl(.16, .22, .12, '#8a6238', 8)));
  const glass = cyl(.13, .2, .55, '#ff8c3a', 8, { transparent: true, opacity: .55, emissive: new THREE.Color('#ff7a2a'), emissiveIntensity: .8 }); glass.position.y = .42; lava.add(glass);
  const lavaGlow = glowSprite('#ffb04a', 1.2); lavaGlow.position.set(0, .45, 0); lava.add(lavaGlow);
  const win = new THREE.Group(); win.position.set(-2.8, 2.9, -4.8); g.add(win);
  win.add(box(2.2, 2.0, .1, '#1d3355'));
  const moon = ball(.3, '#f4ead2', 1); moon.position.set(.4, .4, -.3); win.add(moon);
  const cl = new THREE.Group(); cl.position.set(0, 4.5, 0); g.add(cl);
  cl.add(cyl(.02, .02, .7, '#444a52', 6));
  const shd2 = cyl(.4, .58, .45, '#e8b45f', 8); shd2.position.y = -.45; cl.add(shd2);
  const bulb = new THREE.PointLight('#ffe8b0', .8, 10, 2); bulb.position.y = -.7; cl.add(bulb);
  const gl = glowSprite('#ffdf8a', 1.8); gl.position.set(0, 3.9, 0); g.add(gl);
  const st = steamPlume(4); st.position.set(0, .3, -2.2); g.add(st); g.userData.steam = st;
});

// ---------- RIGS ----------
const hero = guy({}); scene.add(hero.root); hero.root.visible = false;

// the googly-eyed mosquito (recurring gag prop)
function mosquito(s = 1) {
  const g = new THREE.Group();
  const body = shadow(ball(.055, '#2a2622', 0)); body.scale.set(1.25, .8, 1.5); g.add(body);
  const eye = (x) => { const w = ball(.028, '#ffffff', 0); w.position.set(x, .03, .06); g.add(w); const p = ball(.014, '#141414', 0); p.position.set(x + .005, .03, .085); g.add(p); };
  eye(-.03); eye(.03);
  const wing = (x) => { const w = new THREE.Mesh(new THREE.BoxGeometry(.09, .015, .05), new THREE.MeshStandardMaterial({ color: '#dfe8f2', transparent: true, opacity: .55 })); w.position.set(x, .05, -.02); g.add(w); return w; };
  g.userData.wings = [wing(-1), wing(1)];
  g.scale.setScalar(s);
  return g;
}
function flyBuzz(m, t, cx, cy, cz, rad = .8, sp = 9) {
  m.position.set(cx + Math.sin(t * sp) * rad, cy + Math.sin(t * 13.7) * .25, cz + Math.cos(t * sp * 1.13) * rad * .7);
  m.userData.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (Math.sin(t * 90) * .7 + .3); });
  m.lookAt(camera.position);
}
const mozzy = mosquito(1.2); scene.add(mozzy); mozzy.visible = false;
const mozzy2 = mosquito(1.0); scene.add(mozzy2); mozzy2.visible = false;
const mozzy3 = mosquito(1.0); scene.add(mozzy3); mozzy3.visible = false;

// vacuum cleaner
const vacuum = new THREE.Group();
{
  const body = shadow(box(.5, .7, .5, '#c0392b')); body.position.y = .35; vacuum.add(body);
  const base = shadow(box(.55, .12, .6, '#2a2e36')); base.position.y = .06; vacuum.add(base);
  const handle = shadow(box(.09, 1.0, .09, '#4a4a52')); handle.position.set(-.2, .95, -.18); handle.rotation.x = -.25; vacuum.add(handle);
  const hose = cyl(.05, .05, 1.0, '#3a3f48', 6); hose.position.set(.3, .75, .1); hose.rotation.z = -.7; vacuum.add(hose);
  const nozzle = shadow(cyl(.07, .05, .3, '#2a2e36', 8)); nozzle.position.set(.62, .35, .12); nozzle.rotation.z = 1.2; vacuum.add(nozzle);
}
scene.add(vacuum); vacuum.visible = false;

// spray can + duct tape roll
const sprayCan = new THREE.Group();
{
  const body = shadow(cyl(.09, .09, .34, '#e8618c', 10)); body.position.y = .17; sprayCan.add(body);
  const cap = shadow(cyl(.05, .05, .08, '#f2f2ee', 8)); cap.position.y = .38; sprayCan.add(cap);
}
scene.add(sprayCan); sprayCan.visible = false;
const tape = new THREE.Group();
{
  const ring = shadow(cyl(.14, .14, .09, '#8a8f98', 12)); tape.add(ring);
  const hole = cyl(.06, .06, .095, '#d8d3c6', 10); tape.add(hole);
}
scene.add(tape); tape.visible = false;

// spray cloud puffs
const gas = new THREE.Group();
for (let i = 0; i < 6; i++) { const p = ball(.2 + hash3(i, 1, 1) * .15, '#d8e4ee', 0); p.material.transparent = true; p.material.opacity = .5; gas.add(p); }
gas.visible = false; scene.add(gas);

// ---------- FX HELPERS ----------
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
const LAST_END = 48.59;
const SHOTS = [
  // line1 0.00-3.04 hook: the mosquito owns the night
  [0.00, 'bedroom', (u, t) => {
    place(hero, -4.4, -1.7); face(hero, 3.7, -5.3); lieBed(hero);
    mozzy.visible = true; flyBuzz(mozzy, t, -3.8, 1.8, -1.9, .5, 9);
    cam([-2.0, 2.3, 1.8], [-3.8, 1.5, -1.9], 50, u, .1);
  }],
  [0.65, 'bedroom', (u, t) => {
    hideAllRigs();
    mozzy.visible = true; flyBuzz(mozzy, t, 0, 1.6, 0, .5, 11);
    cam([1.1, 1.75, 0.9], [-0.48, 1.78, 0.32], 26, u, .05);
  }],
  [1.30, 'bedroom', (u, t) => {
    place(hero, -4.4, -1.7); face(hero, 1.0, -3.0); lieBed(hero);
    hero.parts.armR.sh.rotation.x = -2.6; hero.parts.armR.sh.rotation.z = -.6;
    mozzy.visible = true; flyBuzz(mozzy, t, -3.2, 2.0, -1.9, .5, 10);
    cam([-1.4, 2.2, 3.0], [-3.8, 1.5, -1.8], 48, u, .12);
  }],
  [1.90, 'bedroom', (u, t) => {
    place(hero, -4.4, -1.7); face(hero, 1.0, -3.0); lieBed(hero);
    hero.parts.armR.sh.rotation.x = -2.2;
    shake(.4, t - 2.75);
    cam([-0.6, 1.7, 1.4], [-4.4, 1.87, -1.7], 26, u, .08);
  }],
  [2.50, 'bedroom', (u, t) => {
    place(hero, -4.4, -1.7); face(hero, 1.0, -3.0); lieBed(hero);
    browHigh(hero, .8); mouthFlat(hero);
    camFaceECU(hero, 40, u, .06);
  }],
  // line2 3.04-5.73 pillow swing -> hole in the wall
  [3.10, 'bedroom', (u, t) => {
    place(hero, -2.6, -1.4); face(hero, 3.7, -5.3); stand(hero);
    hero.parts.armR.sh.rotation.x = -2.8; hero.parts.armR.sh.rotation.z = -.7; hero.parts.armR.el.rotation.x = -.3;
    hero.parts.armL.sh.rotation.x = 1.0;
    const k = ease(u);
    hero.root.position.y = 0; hero.parts.hips.position.y = .96 - k * .05;
    cam([-4.6, 1.8, 0.6], [-2.6, 1.6, -1.6], 46, u, .12);
  }],
  [3.70, 'bedroom', (u, t) => {
    hideAllRigs();
    const k = ease(u);
    cam([-1.0, 2.4, -2.4], [4.8, 3.4, -6.8], 40, u, .06);
    shake(.35, t - 5.35);
  }],
  [4.43, 'bedroom', (u, t) => {
    place(hero, -2.6, -1.0); face(hero, 4.8, -6.8); stand(hero);
    browFurrow(hero, 1.1); mouthBig(hero, .5);
    hero.parts.headG.rotation.x = .12;
    camFaceECU(hero, 38, u, .1);
  }],
  // line3 6.13-8.23 lights on: vanished
  [6.13, 'bedroom', (u, t) => {
    place(hero, 0, -1.0); face(hero, 0, -7); stand(hero);
    hero.parts.armR.sh.rotation.x = -1.9; hero.parts.armR.el.rotation.x = -.3;
    bedProps.ceilBulb.intensity = .9 * ease(Math.min(1, u * 2.5));
    bedProps.ceilGlow.scale.setScalar(2.2 * ease(Math.min(1, u * 2.5)) + .001);
    cam([2.2, 1.7, 1.4], [0.2, 1.3, -1.2], 46, u, .08);
  }],
  [6.92, 'bedroom', (u, t) => {
    place(hero, 0, .6); face(hero, 0, -7); stand(hero);
    hero.parts.headG.rotation.y = Math.sin(u * 6.6) * .5;
    bedProps.ceilBulb.intensity = .9;
    cam([-3.3, 2, 3.2], [0, 1.88, 0.6], 26, u, .12);
  }],
  [7.62, 'bedroom', (u, t) => {
    hideAllRigs();
    bedProps.ceilBulb.intensity = .9;
    mozzy.visible = true; flyBuzz(mozzy, t, 3.7, 1.15, -5.25, .22, 14);
    cam([4.6, 1.5, -4.0], [3.7, 1.0, -5.25], 30, u, .06);
  }],
  // line4 8.62-11.85 dark: BZZZZ closing in
  [8.62, 'bedroom', (u, t) => {
    place(hero, -4.4, -1.7); face(hero, 3.7, -5.3); lieBed(hero);
    bedProps.ceilBulb.intensity = .9 * (1 - ease(Math.min(1, u * 1.8)));
    bedProps.ceilGlow.scale.setScalar(2.2 * (1 - ease(Math.min(1, u * 1.8))) + .001);
    cam([-2, 2.2, 1.8], [-4.4, 1.87, -1.7], 26, u, .08);
  }],
  [9.43, 'bedroom', (u, t) => {
    place(hero, -4.4, -1.7); face(hero, 3.7, -5.3); lieBed(hero);
    mozzy.visible = true; flyBuzz(mozzy, t, mix(-3.4, -4.3, ease(u)), mix(2.0, 1.75, u), mix(-2.0, -1.9, u), .25, 16);
    cam([-2.6, 2.1, 0.2], [-4.1, 1.4, -1.8], 50, u, .1);
  }],
  [10.15, 'bedroom', (u, t) => {
    place(hero, -4.4, -1.7); face(hero, 3.7, -5.3); lieBed(hero);
    mozzy.visible = true; flyBuzz(mozzy, t, mix(-3.9, -4.6, u), mix(1.75, 1.7, u), mix(-2.0, -1.75, u), .18, 22);
    cam([-2.9, 1.8, -.7], [-4.5, 1.7, -1.8], 38, u, .08);
  }],
  [10.86, 'bedroom', (u, t) => {
    place(hero, -4.4, -1.7); face(hero, 3.7, -5.3); lieBed(hero);
    mozzy.visible = true; flyBuzz(mozzy, t, -4.55, 1.78, -1.62, .09, 30);
    cam([-3.6, 1.78, -1.1], [-4.5, 1.76, -1.7], 32, u, .04);
  }],
  // line5 12.25-15.35 the self-slap
  [11.58, 'bedroom', (u, t) => {
    place(hero, -4.4, -1.7); face(hero, 3.7, -5.3); lieBed(hero);
    sitUp(hero, Math.min(1, u * 2.2));
    hero.parts.armR.sh.rotation.x = 1.2;
    cam([-2.8, 1.8, -.6], [-4.4, 1.2, -1.8], 44, u, .1);
  }],
  [12.25, 'bedroom', (u, t) => {
    place(hero, -4.4, -1.7); face(hero, 3.7, -5.3); sitUp(hero, 1);
    hero.parts.armR.sh.rotation.x = -2.4; hero.parts.armR.sh.rotation.z = .3;
    hero.parts.headG.rotation.z = -.25;
    shake(.4, t - 15.0);
    cam([-2.7, 1.75, -.5], [-4.4, 1.35, -1.8], 44, u, .1);
  }],
  [12.87, 'bedroom', (u, t) => {
    place(hero, -4.4, -1.7); face(hero, 3.7, -5.3); sitUp(hero, 1);
    browHigh(hero, .6); mouthFlat(hero);
    camFaceECU(hero, 40, u, .05);
  }],
  [13.58, 'bedroom', (u, t) => {
    hideAllRigs();
    mozzy.visible = true; mozzy.position.set(-4.5, .75, -1.35); flyBuzz(mozzy, t, -4.5, .78, -1.35, .06, 3);
    cam([-3.9, 1.1, -.7], [-4.5, .8, -1.35], 30, u, .05);
  }],
  [14.29, 'bedroom', (u, t) => {
    place(hero, -4.4, -1.7); face(hero, 3.7, -5.3); sitUp(hero, 1);
    browFurrow(hero, 1.3); mouthBig(hero, .8);
    hero.parts.armR.sh.rotation.x = -1.4; hero.parts.armR.sh.rotation.z = -.4;
    camFaceECU(hero, 42, u, .1);
  }],
  // line6 15.76-20.60 the bug bomb + duct tape
  [15.35, 'bedroom', (u, t) => {
    place(hero, .4, -1.4); face(hero, 7.7, 2.2); stand(hero);
    sprayCan.visible = true; sprayCan.position.set(.62, 1.28, -.5);
    hero.parts.armR.sh.rotation.x = -1.5; hero.parts.armR.el.rotation.x = -.8;
    hero.parts.headG.rotation.x = .1;
    sprayCan.rotation.z = Math.sin(t * 18) * .2;
    cam([1.9, 1.4, 0.3], [0.4, 1.88, -1.4], 26, u, .08);
  }],
  [16.12, 'bedroom', (u, t) => {
    place(hero, .4, -1.2); face(hero, 0, -7); stand(hero);
    sprayCan.visible = true; sprayCan.position.set(.62, 1.28, -.45); sprayCan.rotation.x = -.5;
    gas.visible = true;
    gas.children.forEach((p, i) => { const k = (t * .5 + i * .17) % 1; p.position.set(-1.5 + i * .9 + Math.sin(k * 8 + i) * .3, .4 + k * 2.2, -1.5 - (i % 3) * 1.6); p.scale.setScalar(.7 + k * 2.2); p.material.opacity = .5 * (1 - k); });
    cam([-3.1, 2.1, 2.8], [.6, 1.4, -3.4], 48, u, .1);
  }],
  [17.10, 'bedroom', (u, t) => {
    place(hero, 6.6, 1.2); face(hero, 7.7, 2.2); stand(hero); kneel(hero);
    tape.visible = true; tape.position.set(7.3, 1.15, 1.6); tape.rotation.z = u * 2;
    hero.parts.armR.sh.rotation.x = -1.3; hero.parts.armR.el.rotation.x = -.5;
    cam([5.2, 1.35, .3], [7.0, 1.1, 1.9], 42, u, .1);
  }],
  [17.82, 'bedroom', (u, t) => {
    hideAllRigs();
    tape.visible = true; tape.position.set(7.35, 1.18, 1.62);
    cam([6.9, 1.3, 1.0], [7.35, 1.18, 1.62], 30, u, .05);
  }],
  [18.54, 'bedroom', (u, t) => {
    place(hero, 5.8, .2); face(hero, 7.7, 2.2); stand(hero); slouch(hero);
    hero.parts.armL.sh.rotation.x = .6; hero.parts.armR.sh.rotation.x = .6;
    cam([4.0, 1.7, 2.4], [5.9, 1.0, .3], 46, u, .1);
  }],
  [19.43, 'hall', (u, t) => {
    place(hero, -.8, 2.0); face(hero, 0, -7); stand(hero); slouch(hero);
    cam([-2.6, 1.8, 4.2], [-0.8, 1.74, 2], 26, u, .1);
  }],
  // line7 20.99-24.39 chemical nap in the hallway
  [20.60, 'hall', (u, t) => {
    place(hero, -.6, 1.6); face(hero, 0, 7); stand(hero); slouch(hero);
    hero.parts.hips.position.y = .45; hero.parts.torso.rotation.x = 1.1; hero.parts.headG.rotation.x = .5;
    hero.root.rotation.z = .12;
    cam([-2.4, 1.5, 3.6], [-.5, .8, 1.2], 44, u, .08);
  }],
  [21.56, 'hall', (u, t) => {
    hideAllRigs();
    cam([-2.5, .7, -5.0], [3.9, 1.2, -1.8], 44, u, .1);
  }],
  [22.69, 'hall', (u, t) => {
    place(hero, -.4, 1.8); face(hero, 0, 7); stand(hero);
    hero.parts.torso.rotation.x = .35; hero.parts.headG.rotation.x = .5;
    hero.parts.armL.sh.rotation.x = -2.2; hero.parts.armL.sh.rotation.z = .4; hero.parts.armL.el.rotation.x = -1.6;
    hero.parts.armR.sh.rotation.x = -2.2; hero.parts.armR.sh.rotation.z = -.4; hero.parts.armR.el.rotation.x = -1.6;
    cam([-2.5, 1.7, 3.6], [-.3, 1.2, 1.4], 44, u, .1);
  }],
  // line8 24.80-27.13 reopen the door
  [24.39, 'bedroom', (u, t) => {
    place(hero, 5.4, 1.4); face(hero, 7.7, 2.2); stand(hero);
    hero.parts.armR.sh.rotation.x = -1.2; hero.parts.armR.el.rotation.x = -.5;
    bedProps.door.rotation.y = -.9 * ease(u);
    cam([4.0, 1.6, .2], [6.6, 1.4, 2.0], 44, u, .08);
  }],
  [25.12, 'bedroom', (u, t) => {
    hideAllRigs();
    bedProps.door.rotation.y = -1.3;
    gas.visible = true;
    gas.children.forEach((p, i) => { const k = (t * .4 + i * .16) % 1; p.position.set(6.2 + Math.sin(k * 7 + i * 2) * .7, .6 + k * 1.6, 1.6 - k * 2.4); p.scale.setScalar(.8 + k * 2.0); p.material.opacity = .45 * (1 - k); });
    cam([4.6, 1.5, 3.4], [7.2, 1.2, 1.4], 40, u, .06);
  }],
  [25.76, 'bedroom', (u, t) => {
    place(hero, mix(6.4, 4.6, u), mix(1.8, .6, u)); face(hero, 0, -7); stand(hero);
    hero.parts.armL.sh.rotation.x = -1.1; hero.parts.armL.el.rotation.x = -1.4; hero.parts.armL.sh.rotation.z = .5;
    bedProps.door.rotation.y = -1.5;
    gas.visible = true;
    gas.children.forEach((p, i) => { const k = (t * .45 + i * .16) % 1; p.position.set(2 + Math.sin(k * 6 + i * 2) * 1.1, .5 + k * 2.0, -.5 - (i % 3) * 1.7); p.scale.setScalar(.8 + k * 2.3); p.material.opacity = .4 * (1 - k); });
    cam([6.4, 1.8, 3.2], [5.5, 1.88, 1.2], 26, u, .1);
  }],
  [26.41, 'bedroom', (u, t) => {
    place(hero, 3.4, .2); face(hero, 3.7, -5.3); stand(hero);
    bedProps.door.rotation.y = -1.5;
    gas.visible = true;
    gas.children.forEach((p, i) => { const k = (t * .4 + i * .18) % 1; p.position.set(1 + Math.sin(k * 5 + i * 2) * 1.4, .4 + k * 2.4, -2 - (i % 3) * 1.5); p.scale.setScalar(.9 + k * 2.6); p.material.opacity = .35 * (1 - k); });
    cam([-0.2, 2.1, 2.2], [3.4, 1.88, 0.2], 26, u, .1);
  }],
  // line9 27.53-30.11 lava lamp laps: unaffected
  [27.13, 'bedroom', (u, t) => {
    hideAllRigs();
    bedProps.lavaBlob.position.y = .35 + Math.sin(t * 2.2) * .06;
    mozzy.visible = true; flyBuzz(mozzy, t, 3.7, 1.05, -5.25, .28, 13);
    cam([4.5, 1.35, -4.2], [3.7, 1.0, -5.25], 30, u, .05);
  }],
  [27.93, 'bedroom', (u, t) => {
    hideAllRigs();
    bedProps.lavaBlob.position.y = .35 + Math.sin(t * 2.2) * .06;
    mozzy.visible = true; flyBuzz(mozzy, t, 3.7, .95, -5.25, .34, 10);
    cam([2.78, 1.27, -4], [3.86, 0.7, -5.03], 26, u, .06);
  }],
  [28.72, 'bedroom', (u, t) => {
    place(hero, 2.2, -.4); face(hero, 3.7, -5.3); stand(hero);
    browHigh(hero, 1.2); mouthFlat(hero);
    mozzy.visible = true; flyBuzz(mozzy, t, 3.7, 1.1, -5.25, .3, 12);
    cam([1.2, 1.9, 1.6], [3.4, 1.2, -4.8], 44, u, .06);
  }],
  [29.51, 'bedroom', (u, t) => {
    hideAllRigs();
    mozzy.visible = true; flyBuzz(mozzy, t, 3.7, 1.2, -5.25, .4, 15);
    cam([3.0, 1.7, -4.1], [3.7, 1.2, -5.25], 34, u, .08);
  }],
  // line10 30.50-34.04 the vacuum
  [30.11, 'bedroom', (u, t) => {
    place(hero, 1.0, -1.2); face(hero, 2.6, -3.0); stand(hero);
    vacuum.visible = true; vacuum.position.set(2.3, 0, -2.9); vacuum.rotation.y = 2.6;
    hero.parts.armR.sh.rotation.x = -1.2; hero.parts.armR.el.rotation.x = -.5;
    cam([-1.21, 1.58, 0.05], [1.65, 1.19, -2.05], 37, u, .1);
  }],
  [30.85, 'bedroom', (u, t) => {
    place(hero, 1.6, -3.1); face(hero, 3.6, -5.0); stand(hero);
    vacuum.visible = true; vacuum.position.set(1.0, 0, -3.9); vacuum.rotation.y = 2.2;
    hero.parts.armR.sh.rotation.x = -1.35; hero.parts.armR.el.rotation.x = -.35;
    hero.parts.torso.rotation.x = .18;
    mozzy.visible = true; flyBuzz(mozzy, t, 3.7, 1.3, -5.0, .3, 11);
    cam([4.6, 2.0, 0.2], [2.9, 1.0, -3.6], 55, u, .1);
  }],
  [31.54, 'bedroom', (u, t) => {
    place(hero, 1.6, -3.1); face(hero, 3.6, -5.0); stand(hero);
    vacuum.visible = true; vacuum.position.set(1.0, 0, -3.9); vacuum.rotation.y = 2.2;
    hero.parts.armR.sh.rotation.x = -1.35; hero.parts.armR.el.rotation.x = -.35;
    browFurrow(hero, 1.2); mouthBig(hero, 1.3);
    camFaceECU(hero, 42, u, .08);
  }],
  [32.23, 'bedroom', (u, t) => {
    place(hero, 1.6, -3.1); face(hero, 3.6, -5.0); stand(hero);
    vacuum.visible = true; vacuum.position.set(1.0, 0, -3.9); vacuum.rotation.y = 2.2;
    hero.parts.armR.sh.rotation.x = -1.35; hero.parts.armR.el.rotation.x = -.35;
    hero.parts.torso.rotation.x = .22;
    shake(.18, t - 36.95);
    cam([3.03, 1.51, -1.89], [1.3, 1.19, -3.5], 51, u, .1);
  }],
  [32.92, 'bedroom', (u, t) => {
    place(hero, 1.6, -3.1); face(hero, 3.6, -5.0); stand(hero);
    vacuum.visible = true; vacuum.position.set(1.0, 0, -3.9); vacuum.rotation.y = 2.2;
    hero.parts.armR.sh.rotation.x = -1.35; hero.parts.armR.el.rotation.x = -.35;
    const k = ease(u);
    mozzy.visible = true;
    mozzy.position.set(mix(3.6, 1.75, k), mix(1.25, .45, k), mix(-5.0, -3.6, k));
    mozzy.userData.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (Math.sin(t * 130) * .8 + .2); });
    mozzy.lookAt(1.62, .42, -3.55);
    cam([2.63, 1.18, -1.83], [2.15, 0.78, -4.05], 55, u, .08);
  }],
  [33.52, 'bedroom', (u, t) => {
    place(hero, 1.6, -3.1); face(hero, 3.6, -5.0); stand(hero);
    vacuum.visible = true; vacuum.position.set(1.0, 0, -3.9); vacuum.rotation.y = 2.2;
    hero.parts.armR.sh.rotation.x = -1.35; hero.parts.armR.el.rotation.x = -.35;
    const k = ease(u);
    mozzy.visible = true;
    mozzy.position.set(mix(1.75, 1.66, k), mix(.45, .4, k), mix(-3.6, -3.56, k));
    mozzy.scale.setScalar(1.2 * (1 - k * .5));
    mozzy.lookAt(1.62, .42, -3.55);
    cam([2.56, 1.18, -2.46], [1.71, 0.43, -3.58], 26, u, .05);
  }],
  // line11 34.44-36.12 got him
  [34.12, 'bedroom', (u, t) => {
    hideAllRigs();
    vacuum.visible = true; vacuum.position.set(1.0, 0, -3.9); vacuum.rotation.y = 2.2;
    mozzy.visible = true; mozzy.position.set(1.62, .42, -3.56); mozzy.lookAt(camera.position);
    cam([2.43, 1.23, -2.44], [1.62, 0.42, -3.56], 34, u, .04);
  }],
  [34.79, 'bedroom', (u, t) => {
    place(hero, 1.6, -3.1); face(hero, 3.0, -4.6); stand(hero);
    vacuum.visible = true; vacuum.position.set(1.0, 0, -3.9); vacuum.rotation.y = 2.2;
    hero.parts.armL.sh.rotation.x = -2.3; hero.parts.armL.sh.rotation.z = .3;
    browProud(hero); mouthBig(hero, .8);
    camFaceECU(hero, 40, u, .08);
  }],
  [35.50, 'bedroom', (u, t) => {
    place(hero, 1.4, -2.9); face(hero, 3.2, -4.8); stand(hero);
    strut(hero, t);
    vacuum.visible = true; vacuum.position.set(1.0, 0, -3.9); vacuum.rotation.y = 2.2;
    cam([3.6, 0.9, -1.2], [1.35, 1.05, -3.35], 55, u, .1);
  }],
  // line12 36.52-37.56 Smooth. Wait, fuck.
  [36.12, 'bedroom', (u, t) => {
    place(hero, 1.5, -3.0); face(hero, 2.8, -4.4); stand(hero);
    browProud(hero); mouthFlat(hero);
    camFaceECU(hero, 36, u, .04);
  }],
  [36.91, 'bedroom', (u, t) => {
    place(hero, 1.5, -3.0); face(hero, 2.8, -4.4); stand(hero);
    browHigh(hero, 1.3); mouthBig(hero, .35);
    camFaceECU(hero, 40, u, -.06);
  }],
  // line13 37.96-40.83 the bag splits
  [37.96, 'bedroom', (u, t) => {
    hideAllRigs();
    vacuum.visible = true; vacuum.position.set(1.0, 0, -3.9); vacuum.rotation.y = 2.2;
    const k = ease(u);
    mozzy.visible = true; mozzy.position.set(1.5, .55, -3.8); mozzy.lookAt(camera.position);
    mozzy.scale.setScalar(1.2 * (1 - k * .3));
    cam([2.32, 1.29, -2.65], [1.5, 0.55, -3.8], 44, u, .05);
    shake(.2, t - 43.1);
  }],
  [38.56, 'bedroom', (u, t) => {
    place(hero, 1.5, -3.0); face(hero, 1.2, -3.8); stand(hero);
    vacuum.visible = true; vacuum.position.set(1.0, 0, -3.9); vacuum.rotation.y = 2.2;
    hero.parts.torso.rotation.x = .3; hero.parts.headG.rotation.x = .4;
    mozzy.visible = true; mozzy.position.set(1.55, .62, -3.75); mozzy.lookAt(camera.position);
    cam([3.31, 0.99, -2.39], [1.52, 1.25, -3.38], 48, u, .06);
  }],
  [39.24, 'desk', (u, t) => {
    hideAllRigs();
    mozzy.visible = true;
    const k = ease(u);
    mozzy.position.set(mix(-.4, .05, k), mix(1.8, .55, k), mix(-1.3, -1.35, k));
    mozzy.lookAt(.05, .35, -1.45);
    eggPile.visible = true; eggPile.scale.setScalar(.6 + k * .4);
    cam([1.3, 1.35, -0.3], [0, 0.7, -1.35], 44, u, .05);
  }],
  [39.95, 'desk', (u, t) => {
    hideAllRigs();
    mozzy.visible = true; flyBuzz(mozzy, t, .05, .75, -1.35, .18, 12);
    eggPile.visible = true;
    cam([.9, 1.15, -.5], [.05, .45, -1.45], 34, u, .05);
  }],
  // line14 41.50-43.83 two hundred eggs
  [40.83, 'desk', (u, t) => {
    hideAllRigs();
    mozzy.visible = true; mozzy.position.set(.15, .5, -1.4); mozzy.lookAt(camera.position);
    mozzy.userData.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (Math.sin(t * 100) * .6 + .3); });
    eggPile.visible = true;
    cam([.8, 1.0, -.6], [.1, .42, -1.45], 30, u, .04);
  }],
  [42.00, 'desk', (u, t) => {
    hideAllRigs();
    mozzy.visible = true; flyBuzz(mozzy, t, .05, .6, -1.35, .14, 9);
    eggPile.visible = true; eggPile.scale.setScalar(1.15);
    cam([0.98, 1.14, -0.3], [0, 0.6, -1.4], 44, u, .04);
  }],
  [42.75, 'desk', (u, t) => {
    place(hero, .9, -.7); face(hero, 0, -1.38); stand(hero);
    hero.parts.armR.sh.rotation.x = -.9; hero.parts.armR.el.rotation.x = -.9;
    hero.parts.headG.rotation.x = .3;
    eggPile.visible = true;
    mozzy.visible = true; flyBuzz(mozzy, t, 0, .8, -1.35, .2, 10);
    cam([2.2, 1.6, 0.8], [0.6, 1.2, -0.95], 50, u, .08);
  }],
  // line15 44.23-46.34 single father
  [43.83, 'desk', (u, t) => {
    place(hero, .9, -.7); face(hero, 0, -1.38); stand(hero);
    browSad(hero); mouthFlat(hero);
    eggPile.visible = true;
    cam([2.2, 1.6, 0.8], [0.6, 1.2, -0.95], 50, u, .05);
  }],
  [45.00, 'desk', (u, t) => {
    place(hero, .9, -.7); face(hero, 0, -1.38); stand(hero);
    hero.parts.armL.sh.rotation.x = -1.1; hero.parts.armR.sh.rotation.x = -1.1;
    hero.parts.armL.sh.rotation.z = .9; hero.parts.armR.sh.rotation.z = -.9;
    hero.parts.headG.rotation.x = .1;
    eggPile.visible = true;
    mozzy.visible = true; flyBuzz(mozzy, t, .1, 1.5, -.9, .35, 13);
    mozzy2.visible = true; flyBuzz(mozzy2, t, -.4, 1.2, -.6, .3, 16);
    mozzy3.visible = true; flyBuzz(mozzy3, t, .45, 1.3, -1.1, .3, 14);
    cam([2.6, 1.7, 0.9], [0.5, 1.3, -0.9], 44, u, .12);
  }],
  // line16 46.74-47.54 fucking smoothbrain + hold
  [46.34, 'desk', (u, t) => {
    place(hero, .9, -.7); face(hero, 0, -1.38); stand(hero); slouch(hero);
    browSad(hero); mouthFlat(hero);
    eggPile.visible = true;
    mozzy.visible = true; flyBuzz(mozzy, t, .1, 1.35, -.9, .3, 12);
    cam([2.2, 1.5, 0.6], [0.6, 1.2, -0.9], 38, u, .05);
  }],
  [47.54, 'desk', (u, t) => {
    place(hero, .9, -.7); face(hero, 0, -1.38); stand(hero); slouch(hero);
    eggPile.visible = true;
    mozzy.visible = true; flyBuzz(mozzy, t, .1, 1.3, -.9, .3, 10);
    cam([2.6, 1.8, 1.0], [0.5, 1.0, -1.0], 44, u, .04);
  }],
];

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
let splashAt = -9;



// mosquito-scene helpers
function lieBed(g) { g.parts.hips.position.y = .95; g.root.position.y = 0; g.parts.legL.hp.rotation.x = .05; g.parts.legR.hp.rotation.x = .05; g.parts.armL.sh.rotation.x = -.2; g.parts.armR.sh.rotation.x = -.2; }
function sitUp(g, k) { g.parts.hips.position.y = mix(.95, .62, ease(k)); g.parts.torso.rotation.x = mix(1.25, .15, ease(k)); g.parts.headG.rotation.x = mix(.4, 0, ease(k)); }
const eggPile = new THREE.Group(); eggPile.position.set(0, .25, -1.38);
for (let i = 0; i < 22; i++) {
  const e = ball(.028, '#f2ead8', 0); e.scale.y = 1.4;
  e.position.set(-.5 + hash3(i, 1, 1) * .95, -.06 + (i % 3) * .045, -.17 + hash3(i, 2, 2) * .34);
  e.rotation.y = hash3(i, 3, 3) * 3;
  eggPile.add(e);
}
eggPile.visible = false; scene.add(eggPile);
function hideAllRigs() {
  hero.root.visible = false;
  mozzy.visible = false; mozzy2.visible = false; mozzy3.visible = false;
  vacuum.visible = false; sprayCan.visible = false; tape.visible = false; gas.visible = false;
  eggPile.visible = false;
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
  bedProps.ceilBulb.intensity = 0;
  bedProps.ceilGlow.scale.setScalar(.001);
  bedProps.door.rotation.y = 0;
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
    if (mozzy.visible) pts.push(['moz', mozzy.position.clone()]);
    if (vacuum.visible) { const v = new THREE.Vector3(); vacuum.getWorldPosition(v); pts.push(['vac', v]); }
    if (eggPile.visible) pts.push(['egg', eggPile.position.clone()]);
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

window.__frame = intent => {
  const out = [];
  for (const [idx, names] of Object.entries(intent)) {
    const i = +idx;
    const a = SHOTS[i][0], b = (i + 1 < SHOTS.length ? SHOTS[i + 1][0] : LAST_END);
    window.render(a + (b - a) * .5);
    const pts = [];
    if (hero.root.visible) { const v = new THREE.Vector3(); hero.parts.headG.getWorldPosition(v); pts.push(['hero', v]); }
    if (mozzy.visible) pts.push(['moz', mozzy.position.clone()]);
    if (vacuum.visible) { const v = new THREE.Vector3(); vacuum.getWorldPosition(v); v.y += .5; pts.push(['vac', v]); }
    if (eggPile.visible) pts.push(['egg', eggPile.position.clone()]);
    const want = names.filter(n => pts.some(q => q[0] === n));
    if (!want.length) { out.push({ i, err: 'none', have: pts.map(q => q[0]) }); continue; }
    const P = want.map(n => pts.find(q => q[0] === n)[1]);
    const cen = P.reduce((s, v) => s.add(v.clone()), new THREE.Vector3()).multiplyScalar(1 / P.length);
    let pos = camera.position.clone();
    const dir0 = pos.clone().sub(cen); let dist = dir0.length();
    const span = Math.max(...P.map(v => v.distanceTo(cen)));
    if (dist < Math.max(1.2, span * 2.6)) { dir0.normalize(); pos = cen.clone().addScaledVector(dir0, Math.max(1.6, span * 2.8)); dist = pos.distanceTo(cen); }
    const lk = cen.clone().sub(pos).normalize();
    const az = v => Math.atan2(v.z, v.x), el = v => Math.asin(v.y / Math.max(1e-6, v.length()));
    const laz = az(lk), lel = el(lk);
    let maxOff = 0;
    for (const v of P) {
      const d = v.clone().sub(pos);
      const dh = Math.abs(((az(d) - laz + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const dv = Math.abs(el(d) - lel);
      maxOff = Math.max(maxOff, Math.max(dh, dv));
    }
    let fovV = 2 * maxOff / .8 * 180 / Math.PI + 4;
    fovV = Math.min(55, Math.max(26, fovV));
    out.push({ i, pos: pos.toArray().map(x => +x.toFixed(2)), look: cen.toArray().map(x => +x.toFixed(2)), fov: +fovV.toFixed(0), subj: want });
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
