import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { makeSea } from './water.js';

/* 좌표: 모델은 +X 함수 · +Y 좌현 · +Z 위(m). three.js 로는 (x, z, -y). */
const V = (x, y, z) => new THREE.Vector3(x, z, -y);
const $ = id => document.getElementById(id);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const DECK = 4.255, H = { x: -36.05, y: 0 };                          // 착륙 중심
const BEACONS = [[-26.35, 5.25], [-26.35, -5.25], [-46, 5.25], [-46, -5.25]];
const LINK = 60;                                                      // 비컨 연결 거리(m)
const FOV = { eo: 52, ir: 20 };                                       // 수평 시야각(°)
const HOME = { x: H.x, y: H.y, z: DECK + 4.2, yaw: THREE.MathUtils.degToRad(-142) };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 560;
const CYAN = 0x5fd8ff, AMBER = 0xffb84a;

const canvas = $('view');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
catch (e) { fail('이 브라우저에서는 3D 화면(WebGL)을 열 수 없습니다. 다른 브라우저나 기기에서 열어 주세요.'); throw e; }
function fail(msg) { $('loading').classList.add('error'); $('loadmsg').textContent = msg; }
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .90;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, .5, 12000);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, dampingFactor: .07, minDistance: 4, maxDistance: 420, maxPolarAngle: Math.PI * .497, zoomSpeed: .8, rotateSpeed: .7 });

// ── 하늘과 햇빛 ──
const sunDir = V(-.62, -.52, .62).normalize();
const sky = new Sky(); sky.scale.setScalar(9000); scene.add(sky);
sky.material.fragmentShader = sky.material.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = pow(gl_FragColor.rgb * .34, vec3(1.25));\n#include <tonemapping_fragment>');   // 태양에 견줘 하늘이 하얗게 뜨지 않게
const su = sky.material.uniforms;
su.sunPosition.value.copy(sunDir); su.rayleigh.value = 1.7; su.mieCoefficient.value = .004; su.mieDirectionalG.value = .8;
su.cloudCoverage.value = .34; su.cloudDensity.value = .42; su.cloudElevation.value = .5;
const sun = new THREE.DirectionalLight(0xffecd2, 3.3);
sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 2048 : 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035;
Object.assign(sun.shadow.camera, { left: -56, right: 56, top: 34, bottom: -34, near: 20, far: 320 });
sun.position.copy(sunDir).multiplyScalar(160); scene.add(sun, sun.target);
{
  const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  su.showSunDisc.value = 0; s.add(sky);
  const under = new THREE.Mesh(new THREE.CircleGeometry(4000, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a2c38 })); under.position.y = -30; s.add(under);
  scene.environment = pm.fromScene(s, 0, .1, 10000).texture; su.showSunDisc.value = 1; scene.add(sky);
  scene.environmentIntensity = .62;
}

// ── 바다 ──
const mgr = new THREE.LoadingManager(); const tl = new THREE.TextureLoader(mgr);
mgr.onProgress = (u, n, t) => { $('bar').style.width = Math.round(n / t * 100) + '%'; };
const tile = u => { const t = tl.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const fx = [];                                                         // 반사에 비치지 않을 표시용 물체
const sea = makeSea(new THREE.PlaneGeometry(16000, 16000), {
  textureWidth: small ? 384 : 768, textureHeight: small ? 384 : 768, waterNormals: tile('assets/water_normal.jpg'), foam: tile('assets/foam.jpg'),
  sunDirection: sunDir, sunColor: 0xfff1da, waterColor: new THREE.Color(.010, .040, .070), horizon: new THREE.Color(.27, .36, .45), clipBias: .003,
  sky: su, onMirror: on => { for (const o of fx) if (on) { o.userData.v = o.visible; o.visible = false; } else o.visible = o.userData.v; } });
sea.rotation.x = -Math.PI / 2; sea.receiveShadow = true; scene.add(sea);

// ── 모델 ──
const ship = new THREE.Group(), uav = new THREE.Group(); scene.add(ship, uav);
const props = []; let gimbal, heights;
const gl = new GLTFLoader(mgr);
function prep(root, cast = true) {
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = cast; o.receiveShadow = true;
    const m = o.material; for (const t of [m.map, m.aoMap]) if (t) t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (m.aoMap) m.aoMapIntensity = 1.15;
    if (m.name === 'net') { m.depthWrite = false; m.opacity = .16; o.castShadow = false; m.side = THREE.DoubleSide; }
    if (m.name === 'rail') o.castShadow = true;
    if (/^nav/.test(m.name)) m.emissiveIntensity = 1.4;
    if (m.name === 'glass') { m.envMapIntensity = 1.6; }
  });
}
function blurTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), a = g.createConicGradient(0, 128, 128);
  for (let i = 0; i <= 24; i++) { const u = i / 24; a.addColorStop(u, `rgba(18,20,23,${(.10 + .42 * Math.pow(Math.abs(Math.cos(u * Math.PI * 2)), 6)).toFixed(3)})`); }
  g.fillStyle = a; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); return new THREE.CanvasTexture(c);
}
const ready = Promise.all([gl.loadAsync('assets/ship.glb'), gl.loadAsync('assets/uav.glb'), fetch('assets/ship_heights.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })]).then(([a, b, h]) => {
  heights = h; prep(a.scene); prep(b.scene); ship.add(a.scene); uav.add(b.scene);
  const bt = blurTex();
  b.scene.traverse(o => { if (/^Prop/.test(o.name) && !props.some(p => p.node === o.parent)) props.push({ node: o, push: o.name === 'PropPush', dir: /[03]$/.test(o.name) ? 1 : -1 }); if (o.name === 'Gimbal') gimbal = o; });
  for (const p of props) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(p.push ? .40 : .42, 40), new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
    if (p.push) d.rotation.y = Math.PI / 2; else d.rotation.x = -Math.PI / 2;
    p.disc = d; p.hold = new THREE.Group(); p.hold.position.copy(p.node.position); p.hold.add(d); p.node.parent.add(p.hold);
    p.mats = []; p.node.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; p.mats.push(o.material); } });
  }
});

// ── 비컨 · 연결선 ──
const add = { blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false };
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.55)'); r.addColorStop(.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const res = new THREE.Vector2(1, 1), lineMats = [];
function line(color, width, o = {}) {
  const g = new LineGeometry(); g.setPositions([0, 0, 0, 0, 1, 0]);
  const m = new LineMaterial({ color, linewidth: width, ...add, ...o }); m.resolution = res; lineMats.push(m);
  const l = new Line2(g, m); l.frustumCulled = false; l.visible = false; scene.add(l); fx.push(l); return l;
}
function setLine(l, a, b) {
  const at = l.geometry.attributes.instanceStart.data; at.array.set([a.x, a.y, a.z, b.x, b.y, b.z]); at.needsUpdate = true;
  if (l.material.dashed) { const d = l.geometry.attributes.instanceDistanceStart?.data; const L = a.distanceTo(b); if (d) { d.array.set([0, L]); d.needsUpdate = true; } else l.computeLineDistances(); }
}
const arcMat = new THREE.ShaderMaterial({
  ...add, uniforms: { t: { value: 0 }, a: { value: 0 }, c: { value: new THREE.Color(CYAN) } }, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; vec4 m = modelViewMatrix * vec4(0., 0., 0., 1.); m.xy += position.xy; gl_Position = projectionMatrix * m; }',
  fragmentShader: `varying vec2 u; uniform float t, a; uniform vec3 c;
    void main(){ vec2 q = u + vec2(0., .75); float r = length(q) / 1.6, th = abs(atan(q.x, q.y)); float k = r * 5.; float i = floor(k), f = abs(fract(k) - .5);
      float s = smoothstep(.17, .05, f) * smoothstep(.75, .62, th) * step(1., i) * step(i, 4.); s *= .35 + .65 * smoothstep(.0, 1., 1. - fract(t * .9 - i * .2)); gl_FragColor = vec4(c, s * a); }` });
const beacons = BEACONS.map(([x, y], i) => {
  const p = V(x, y, DECK + .30), g = new THREE.Group(); g.position.copy(p); ship.add(g);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(.26, 24, 12, 0, 7, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffb648, emissive: 0xff9a1f, emissiveIntensity: 2.2, roughness: .25, transparent: true, opacity: .93 }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: AMBER, ...add })); glow.position.y = .15; glow.scale.setScalar(2.2);
  const am = arcMat.clone(); const arc = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), am); arc.position.y = 1.15; arc.frustumCulled = false;
  g.add(lens, glow, arc);
  return { g, glow, arc: am, arcMesh: arc, k: 0, core: line(0x9feaff, small ? 1.8 : 2.2, { dashed: true, dashSize: .34, gapSize: .2 }), halo: line(0x1f9dff, small ? 6 : 8, { opacity: .22 }) };
});
const drop = { core: line(0x9feaff, 2.4), halo: line(0x1f9dff, 11, { opacity: .3 }), k: 0 };
const ringMat = o => new THREE.MeshBasicMaterial({ color: 0x69dcff, side: THREE.DoubleSide, opacity: 0, ...add, ...o });
const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.62, .66, 64).rotateX(-Math.PI / 2), ringMat()); scene.add(m); fx.push(m); return m; });
const target = new THREE.Group(); ship.add(target); target.position.copy(V(H.x, H.y, DECK + .05));
{
  const m = ringMat(), m2 = ringMat(); target.userData.m = [m, m2];
  target.add(new THREE.Mesh(new THREE.RingGeometry(2.02, 2.10, 96).rotateX(-Math.PI / 2), m), new THREE.Mesh(new THREE.RingGeometry(1.75, 2.38, 96).rotateX(-Math.PI / 2), m2));
  for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(i % 2 ? .34 : .5, .07).rotateX(-Math.PI / 2), m); const a = i * Math.PI / 4; b.position.set(Math.cos(a) * 2.06, .002, -Math.sin(a) * 2.06); b.rotation.y = i % 2 ? a + Math.PI / 2 : a; target.add(b); }
}
for (const [y, c] of [[-2.51, 0x2bff6a], [2.51, 0xff3a30]]) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, ...add, opacity: .85 })); s.position.copy(V(.1, y, 1.085)); s.scale.setScalar(.42); uav.add(s); }   // 항법등 빛
const plumb = line(0xffffff, 1.4, { dashed: true, dashSize: .8, gapSize: .8, opacity: .5 });

// ── EO/IR 시야각 ──
function label(text, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.font = '600 52px "Noto Sans KR", sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.shadowColor = 'rgba(0,12,24,.95)'; g.shadowBlur = 12; g.fillStyle = color; g.fillText(text, 256, 48); g.fillText(text, 256, 48);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false, toneMapped: false, sizeAttenuation: false })); s.center.set(.5, 0); s.scale.set(.19, .0356, 1); s.renderOrder = 9; s.visible = false; scene.add(s); fx.push(s); return s;
}
function cone(hfov, aspect, color, css, text, op) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(15), 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: op, depthWrite: false, toneMapped: false })); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 5; scene.add(mesh);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); fg.setIndex([0, 1, 2, 0, 2, 3]);
  const foot = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: op * 1.6, depthWrite: false, toneMapped: false })); foot.frustumCulled = false; foot.visible = false; scene.add(foot); fx.push(mesh, foot);
  return { tan: [Math.tan(hfov * Math.PI / 360), Math.tan(hfov * Math.PI / 360) / aspect], mesh, foot, label: label(text, css), edges: Array.from({ length: 8 }, () => line(color, 1.6, { opacity: .85, blending: THREE.NormalBlending })) };
}
const cones = [cone(FOV.eo, 16 / 9, 0x46d3ff, '#8fe6ff', `EO ${FOV.eo}°`, .075), cone(FOV.ir, 5 / 4, 0xff9a3c, '#ffc58a', `IR ${FOV.ir}°`, .13)];

// ── 상태 ──
const pos = new THREE.Vector3(HOME.x, HOME.y, HOME.z), vel = new THREE.Vector3(), goal = pos.clone();   // 모델 좌표(x, y, z)
let yaw = HOME.yaw, tiltP = 0, tiltR = 0, rpm = 1, phase = 'HOVER', dragging = false, auto = null;
const landed = { on: false, x: 0, y: 0, yaw: 0 };
const show = { beacon: true, fov: false, cut: false, part: 'both' };
const part = () => show.cut ? show.part : 'both';                      // 배경 제거 때 보일 대상: both · ship · uav
const inDeck = (x, y) => Math.abs(y) < 3.4 && x > -44.6 && x < -28.4;
function floorAt(x, y) {
  if (inDeck(x, y)) return DECK;
  let m = 1.2;
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const a = Math.round(x + i) + 48, b = Math.round(y + j) + 8; if (a >= 0 && a < 97 && b >= 0 && b < 17) m = Math.max(m, heights[a][b] + (Math.abs(b - 8) >= 5 && a < 24 ? 1.4 : 0)); }
  return m + 1;
}
function setGoal(x, y, z) {
  const r = Math.hypot(x, y), k = r > 260 ? 260 / r : 1;
  goal.set(x * k, y * k, clamp(z, DECK, 80)); $('alt').value = Math.round((goal.z - DECK) * 10) / 10; $('altv').textContent = (goal.z - DECK).toFixed(0) + ' m';
}

// ── 마우스 · 터치 ──
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();
const proxy = new THREE.Group(); uav.add(proxy); proxy.visible = false;
for (const [sx, sy, sz, x, y, z] of [[.9, .4, 5.2, .05, 1.05, 0], [2.6, .8, .7, .1, .75, 0], [3.2, .5, 2.2, -.3, 1.05, 0], [.6, 1.2, 2.3, -1.7, 1.45, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz)); b.position.set(x, y, z); proxy.add(b); }
function screenOf(v) { tmp.copy(v).project(camera); return [(tmp.x * .5 + .5) * innerWidth, (-tmp.y * .5 + .5) * innerHeight, tmp.z]; }
const center = () => tmp3.set(0, .9, 0).applyMatrix4(uav.matrixWorld);
function hit(e) {
  if (!uav.visible) return false;
  const [sx, sy, sz] = screenOf(center()); if (sz < 1 && Math.hypot(e.clientX - sx, e.clientY - sy) < (e.pointerType === 'touch' ? 36 : 24)) return true;
  ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ptr, camera); return ray.intersectObjects(proxy.children, false).length > 0;
}
let last = null;
function stopGlide() { const p = camera.position.clone(), t = controls.target.clone(); controls.enableDamping = false; controls.update(); controls.enableDamping = true; camera.position.copy(p); controls.target.copy(t); controls.update(); }   // 시점 회전의 남은 관성을 없앤다
canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0 || dragging || !heights || !hit(e)) return;
  e.stopImmediatePropagation(); stopGlide(); flight = null; dragging = true; auto = null; last = [e.clientX, e.clientY, e.pointerId]; canvas.setPointerCapture(e.pointerId); document.body.classList.add('drag'); $('hint').classList.add('gone');
  if (landed.on) takeoff(3); setGoal(pos.x, pos.y, landed.on ? DECK + 3 : goal.z);
}, { capture: true });
canvas.addEventListener('pointermove', e => {
  if (!dragging) { if (e.pointerType === 'mouse' && !e.buttons && heights) document.body.classList.toggle('over', hit(e)); return; }
  if (e.pointerId !== last[2]) return;
  const dx = e.clientX - last[0], dy = e.clientY - last[1]; last[0] = e.clientX; last[1] = e.clientY;
  // 지금 고도의 수평면 위에서 커서를 그대로 따라간다. 화면이 수평에 가까워 교점이 불안정할 때만 화면 비율로 옮긴다.
  const onPlane = (x, y) => { ptr.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ptr, camera); const o = ray.ray.origin, d = ray.ray.direction, t = (Math.max(pos.z, goal.z) + .9 - o.y) / d.y; return Math.abs(d.y) > .05 && t > 0 && t < 700 ? [o.x + d.x * t, o.z + d.z * t] : null; };
  if (!e.shiftKey) { const a = onPlane(e.clientX - dx, e.clientY - dy), b = onPlane(e.clientX, e.clientY); if (a && b) return setGoal(goal.x + b[0] - a[0], goal.y - (b[1] - a[1]), goal.z); }
  const depth = camera.position.distanceTo(center()), px = 2 * depth * Math.tan(camera.fov * Math.PI / 360) / innerHeight;
  if (e.shiftKey) return setGoal(goal.x, goal.y, goal.z - dy * px);
  camera.getWorldDirection(tmp); const pitch = Math.max(.22, -tmp.y); tmp.y = 0; tmp.normalize(); tmp2.set(-tmp.z, 0, tmp.x);
  const mx = tmp2.x * dx * px - tmp.x * dy * px / pitch, mz = tmp2.z * dx * px - tmp.z * dy * px / pitch;
  setGoal(goal.x + mx, goal.y - mz, goal.z);
});
const endDrag = e => { if (!dragging || e.pointerId !== last[2]) return; dragging = false; document.body.classList.remove('drag'); };
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
controls.addEventListener('start', () => { flight = null; $('hint').classList.add('gone'); });

// ── 키보드: 화살표 = 화면 기준 앞뒤좌우, Shift+↑↓ = 고도 ──
const keys = new Set();
addEventListener('keydown', e => {
  if (!/^Arrow/.test(e.key) || e.metaKey || e.ctrlKey || e.altKey || !heights || document.activeElement === $('alt')) return;
  e.preventDefault(); $('hint').classList.add('gone'); keys.add(e.key);
  if (!e.repeat) { auto = null; if (landed.on && !(e.shiftKey && e.key === 'ArrowDown')) takeoff(e.shiftKey ? .5 : 3); }
  keys.shift = e.shiftKey;
});
addEventListener('keyup', e => { if (e.key === 'Shift') keys.shift = false; keys.delete(e.key); });
addEventListener('blur', () => keys.clear());
$('alt').addEventListener('pointerup', e => e.target.blur());            // 마우스로 고도를 바꾼 뒤에도 화살표가 무인기로 가게
let steering = false;
function steer(dt) {
  const r = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), f = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
  if (dragging || landed.on) return;
  if (keys.shift && f) setGoal(goal.x, goal.y, goal.z + f * 5 * dt);
  const fw = keys.shift ? 0 : f;
  if (r || fw) {
    camera.getWorldDirection(tmp); tmp.y = 0; tmp.normalize(); const x = tmp.x * fw - tmp.z * r, z = tmp.z * fw + tmp.x * r, k = (inDeck(pos.x, pos.y) ? 3 : 10) / Math.hypot(x, z);   // 갑판 위에서는 천천히
    setGoal(pos.x + x * k, pos.y - z * k, goal.z); steering = true;
  } else if (steering) { steering = false; setGoal(pos.x + vel.x * .35, pos.y + vel.y * .35, goal.z); }
}

// ── 버튼 ──
function toggle(id, key) { const b = $(id); b.addEventListener('click', () => { show[key] = !show[key]; b.setAttribute('aria-pressed', show[key]); }); }
toggle('bBeacon', 'beacon'); toggle('bFov', 'fov'); toggle('bCut', 'cut');
function applyCut() {
  sky.visible = sea.visible = !show.cut; ship.visible = part() !== 'uav'; uav.visible = part() !== 'ship'; document.body.classList.toggle('cut', show.cut);
  if (part() !== 'both') { drop.k = 0; for (const b of beacons) b.k = 0; }
  for (const b of document.querySelectorAll('[data-part]')) b.setAttribute('aria-pressed', b.dataset.part === show.part);
}
$('bCut').addEventListener('click', applyCut);
for (const b of document.querySelectorAll('[data-part]')) b.addEventListener('click', () => { show.part = b.dataset.part; applyCut(); });   // 배경 제거: 바다 · 하늘을 끄면 투명해진다
// 투명한 가장자리를 잘라낸다
function trim(c, pad = 16) {
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (d[i] > 4) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  if (x1 < 0) return null;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w, x1 + pad + 1); y1 = Math.min(h, y1 + pad + 1);
  const cw = x1 - x0, ch = y1 - y0, k = Math.min(1, 2560 / Math.max(cw, ch)), o = document.createElement('canvas'); o.width = Math.round(cw * k); o.height = Math.round(ch * k);
  const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, x0, y0, cw, ch, 0, 0, o.width, o.height); return o;
}
function takeoff(h = 5) { if (landed.on) { landed.on = false; vel.set(0, 0, 0); } setGoal(pos.x, pos.y, DECK + h); }
$('bLand').addEventListener('click', () => { if (landed.on) takeoff(); else if (auto) { auto = null; setGoal(pos.x, pos.y, pos.z); } else auto = 'transit'; });
$('bReset').addEventListener('click', () => { auto = null; if (landed.on) takeoff(); setGoal(HOME.x, HOME.y, HOME.z); yawGoal = HOME.yaw; fly('deck'); });
$('alt').addEventListener('input', e => { auto = null; if (landed.on && +e.target.value > .3) landed.on = false; setGoal(goal.x, goal.y, DECK + +e.target.value); });
// 스크린캡쳐: 버튼 · 상태판 없이 3D 장면만, 긴 변 2560 px 로 다시 그려 클립보드에 PNG 로 복사한다
let toastT = 0;
function toast(msg) { $('toast').textContent = msg; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2400); }
$('bShot').addEventListener('click', () => {
  if (!heights) return;
  const cut = show.cut;
  if (!navigator.clipboard?.write || !window.ClipboardItem) return toast('이 브라우저는 이미지 복사를 지원하지 않습니다.');
  const old = renderer.getPixelRatio(); let c = document.createElement('canvas');
  try {
    renderer.setPixelRatio((cut && !small ? 5120 : 2560) / Math.max(innerWidth, innerHeight));   // 잘라낼 때는 더 크게 그려 해상도를 남긴다
    renderer.render(scene, camera);
    c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0);
  } finally { renderer.setPixelRatio(old); renderer.render(scene, camera); }
  if (cut && !(c = trim(c))) return toast('화면에 함정이나 무인기가 없습니다.');
  // toBlob 은 브라우저가 한가할 때까지 변환을 미뤄, 계속 그리는 이 화면에서는 몇 초씩 걸린다(그동안 클립보드가 빈다). 그 자리에서 변환한다.
  const raw = atob(c.toDataURL('image/png').split(',')[1]), png = new Blob([Uint8Array.from(raw, ch => ch.charCodeAt(0))], { type: 'image/png' });
  navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]).then(
    () => toast(cut ? '배경 없이 클립보드에 복사했습니다. 붙여넣기 하세요.' : '클립보드에 복사했습니다. 붙여넣기 하세요.'),
    err => { console.warn(err); toast('복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요.'); });
});
let yawGoal = HOME.yaw, flight = null, follow = false;
const VIEWS = {
  deck: () => innerWidth < innerHeight ? [V(-60, 5.5, 17), V(-33, -.2, 6.6)] : [V(-58.5, 5.2, 13.6), V(-34.5, -.5, 5.9)],
  all: () => innerWidth < innerHeight ? [V(-150, -190, 85), V(0, 0, 6)] : [V(78, -112, 40), V(-3, 0, 7)],
  uav: () => { const c = V(pos.x, pos.y, pos.z + .9), d = V(Math.cos(yaw - .62), Math.sin(yaw - .62), .34).multiplyScalar(innerWidth < innerHeight ? 15 : 9); return [c.clone().add(d), c]; }
};
function fly(name, now) {
  stopGlide(); const [p, t] = VIEWS[name](); follow = name === 'uav'; for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', b.dataset.view === name);
  if (now) { camera.position.copy(p); controls.target.copy(t); controls.update(); return; }
  flight = { t: 0, p0: camera.position.clone(), q0: controls.target.clone(), p1: p, q1: t };
}
for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => fly(b.dataset.view));

// ── 비행 ──
function step(dt, T) {
  steer(dt);
  if (auto && !landed.on) {
    const lat = Math.hypot(pos.x - H.x, pos.y - H.y);
    if (auto === 'transit') { const far = lat > 14; setGoal(H.x, H.y, far ? Math.max(DECK + 9, Math.min(goal.z, 24)) : DECK + 6); if (lat < .35 && Math.abs(pos.z - goal.z) < .5) auto = 'descent'; }
    if (auto === 'descent') setGoal(H.x, H.y, goal.z - .95 * dt);
  }
  if (landed.on) { rpm += (0 - rpm) * (1 - Math.exp(-dt * .9)); if (rpm < .004) rpm = 0; phase = 'LANDED'; tiltP *= .9; tiltR *= .9; vel.set(0, 0, 0); return; }
  rpm += (1 - rpm) * (1 - Math.exp(-dt * 2.2));
  const dx = goal.x - pos.x, dy = goal.y - pos.y, D = Math.hypot(dx, dy), vmax = dragging ? 60 : 24;
  let sp = Math.min(vmax, D * (dragging ? 5 : 1.5)); const ux = D ? dx / D : 0, uy = D ? dy / D : 0;
  // 앞길의 가장 높은 구조물을 미리 보고, 아직 낮으면 늦추면서 먼저 올라간다
  const here = floorAt(pos.x, pos.y), reach = Math.min(D, 4 + Math.hypot(vel.x, vel.y) * .8); let look = here;
  for (let r = 1; r < reach + 1; r += 1) { const c = Math.min(r, reach); look = Math.max(look, floorAt(pos.x + ux * c, pos.y + uy * c)); }
  const floor = D > .3 ? look : here; if (pos.z < look - .15 && D > .3) sp *= .12;
  const k = 1 - Math.exp(-dt * (dragging ? 9 : 2.6)), px = vel.x, py = vel.y;
  vel.x += (ux * sp - vel.x) * k; vel.y += (uy * sp - vel.y) * k;
  const zg = Math.max(goal.z, floor), dz = zg - pos.z; const vz = clamp(dz * 2.4, auto === 'descent' ? -1.1 : -9, 14); vel.z += (vz - vel.z) * (1 - Math.exp(-dt * 6));
  if (pos.z < floorAt(pos.x + vel.x * dt, pos.y + vel.y * dt) - .25 && pos.z >= here - .3) { vel.x = vel.y = 0; }   // 벽 바로 앞에서는 멈춘다
  pos.addScaledVector(vel, dt); if (pos.z < here) { pos.z = Math.min(here, pos.z + 14 * dt); }
  if (inDeck(pos.x, pos.y) && pos.z <= DECK + .06 && goal.z <= DECK + .05 && D < .3) { landed.on = true; landed.x = pos.x; landed.y = pos.y; auto = null; setGoal(pos.x, pos.y, DECK); return; }
  const v = Math.hypot(vel.x, vel.y), dist = Math.hypot(pos.x - H.x, pos.y - H.y);
  if (v > 3 && dist > 32) yawGoal = Math.atan2(vel.y, vel.x);
  yaw += Math.atan2(Math.sin(yawGoal - yaw), Math.cos(yawGoal - yaw)) * (1 - Math.exp(-dt * 1.7));
  const ax = clamp((vel.x - px) / Math.max(dt, .004) * .02 + vel.x * .012, -.36, .36), ay = clamp((vel.y - py) / Math.max(dt, .004) * .02 + vel.y * .012, -.36, .36), c = Math.cos(yaw), s = Math.sin(yaw), e = 1 - Math.exp(-dt * 5);
  tiltP += ((ax * c + ay * s) - tiltP) * e; tiltR += ((-ax * s + ay * c) - tiltR) * e;
  phase = auto === 'descent' || (vel.z < -.35 && inDeck(pos.x, pos.y)) ? 'DESCENT' : auto ? 'APPROACH' : v > 1 ? 'TRANSIT' : 'HOVER';
}
const local = new THREE.Vector3(), q = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YZX');
function place(T) {
  const sw = calm ? 0 : 1;
  ship.position.y = Math.sin(T * .62) * .10 * sw; ship.rotation.set(Math.sin(T * .47) * .0065 * sw, 0, Math.sin(T * .55 + 1) * .0035 * sw); ship.updateMatrixWorld();
  if (landed.on) { local.copy(V(landed.x, landed.y, DECK)); uav.position.copy(ship.localToWorld(local)); uav.quaternion.copy(ship.quaternion).multiply(q.setFromAxisAngle(tmp.set(0, 1, 0), yaw)); }
  else {
    const n = clamp((pos.z - DECK) / 2, 0, 1) * sw; let zz = pos.z + Math.sin(T * 1.3) * .035 * n;
    uav.position.copy(V(pos.x + Math.sin(T * .9) * .05 * n, pos.y + Math.cos(T * .73) * .05 * n, zz));
    if (inDeck(pos.x, pos.y)) uav.position.y += (ship.localToWorld(local.copy(V(pos.x, pos.y, DECK))).y - DECK) * clamp(1 - (pos.z - DECK) / 1.5, 0, 1);
    eul.set(-tiltR + Math.sin(T * 1.7) * .006 * n, yaw, -tiltP + Math.sin(T * 1.45) * .006 * n); uav.quaternion.setFromEuler(eul);
  }
  uav.updateMatrixWorld();
}
const wH = new THREE.Vector3(), wU = new THREE.Vector3(), wB = new THREE.Vector3(), dirv = new THREE.Vector3(), rt = new THREE.Vector3(), upv = new THREE.Vector3(), gp = new THREE.Vector3(), m4 = new THREE.Matrix4();
let links = 0;
function effects(dt, T) {
  for (const p of props) {
    const r = p.push ? clamp((Math.hypot(vel.x, vel.y) - 3) / 6, 0, 1) * rpm : rpm; p.r = lerp(p.r ?? r, r, 1 - Math.exp(-dt * 3));
    p.a = (p.a || 0) + p.dir * dt * (p.r > .5 ? 34 : p.r * 68); if (p.push) p.node.rotation.x = p.a; else p.node.rotation.y = p.a;
    const b = clamp((p.r - .25) / .5, 0, 1); p.disc.material.opacity = b * .85; p.disc.rotation.z = p.a * .23; p.hold.visible = b > .01; for (const m of p.mats) { m.opacity = 1 - b * .72; m.depthWrite = b < .5; }
  }
  // 비컨
  wU.set(0, .72, 0).applyMatrix4(uav.matrixWorld); links = 0;
  beacons.forEach((b, i) => {
    b.g.getWorldPosition(wB); wB.y += .2; const d = wB.distanceTo(wU), near = d < LINK; if (near) links++;
    b.k = clamp(b.k + (near && show.beacon && part() === 'both' ? dt * 1.9 : -dt * 3), 0, 1); const e = b.k * b.k * (3 - 2 * b.k), pulse = .75 + .25 * Math.sin(T * 3.2 + i);
    b.glow.material.opacity = (near ? .75 : .42) * pulse; b.arc.uniforms.a.value = e; b.arc.uniforms.t.value = T; b.arcMesh.visible = e > .01;
    const on = e > .01; b.core.visible = b.halo.visible = on; if (!on) return;
    const s = [.55, .55, -.35, -.35][i], side = Math.sign(tmp.copy(wB).applyMatrix4(m4.copy(uav.matrixWorld).invert()).z) || 1;
    tmp2.set(s, .95, side * .75).applyMatrix4(uav.matrixWorld); tmp.copy(wB).lerp(tmp2, e);
    setLine(b.core, wB, tmp); setLine(b.halo, wB, tmp); b.core.material.dashOffset = -T * 1.5; b.core.material.opacity = .95 * e; b.halo.material.opacity = .2 * e;
  });
  wH.copy(V(H.x, H.y, DECK + .06)); ship.localToWorld(wH);
  const lat = Math.hypot(wU.x - wH.x, wU.z - wH.z), alt = wU.y - wH.y, over = inDeck(pos.x, pos.y) && alt < 32 && links > 2 && show.beacon && part() === 'both';
  drop.k = clamp(drop.k + (over ? dt * 2 : -dt * 3), 0, 1); const e = drop.k;
  const g = landed.on ? .55 : 1; target.userData.m[0].opacity = e * .95 * g; target.userData.m[1].opacity = e * .16 * g; target.visible = e > .01; const sc = 1 + .025 * Math.sin(T * 3); target.scale.set(sc, 1, sc);
  const beam = e * (landed.on ? 0 : clamp((alt - .9) / .8, 0, 1)); drop.core.visible = drop.halo.visible = beam > .01;
  if (beam > .01) { tmp.set(wU.x, wH.y, wU.z); setLine(drop.core, wU, tmp); setLine(drop.halo, wU, tmp); drop.core.material.opacity = beam * .9; drop.halo.material.opacity = beam * .26; }
  rings.forEach((r, i) => { const u = (T * .33 + i / 3) % 1; r.visible = beam > .01; r.position.set(wU.x, lerp(wU.y - .5, wH.y + .1, u), wU.z); const s = 1 + u * .35; r.scale.set(s, 1, s); r.material.opacity = beam * Math.sin(Math.PI * u) * .9; });
  // 끌 때 위치를 읽기 쉽게 하는 수직선
  plumb.visible = dragging && part() === 'both' && beam < .01; if (plumb.visible) setLine(plumb, wU, tmp.set(wU.x, inDeck(pos.x, pos.y) ? DECK : 0, wU.z));
  // 짐벌은 늘 갑판의 H 를 본다
  if (gimbal) {
    gimbal.getWorldPosition(gp); dirv.copy(wH).sub(gp); const hz = Math.hypot(dirv.x, dirv.z); if (hz < .05) { dirv.x += .05 * Math.cos(yaw); dirv.z -= .05 * Math.sin(yaw); }
    if (landed.on) dirv.copy(V(Math.cos(yaw), Math.sin(yaw), -.05)); dirv.normalize();
    rt.set(-dirv.z, 0, dirv.x).normalize(); upv.crossVectors(rt, dirv).normalize();
    m4.makeBasis(dirv, upv, rt); q.setFromRotationMatrix(m4); gimbal.parent.getWorldQuaternion(gimbal.quaternion).invert().multiply(q);
  }
  const ground = inDeck(pos.x, pos.y) ? wH.y + .02 : .15;
  for (const c of cones) {
    const v = show.fov && part() !== 'ship'; c.mesh.visible = c.label.visible = v; c.edges.forEach(l => l.visible = v); c.foot.visible = false; if (!v) continue;
    let all = true; const P = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => {
      const r = new THREE.Vector3().copy(dirv).addScaledVector(rt, a * c.tan[0]).addScaledVector(upv, b * c.tan[1]).normalize(); let L = r.y < -1e-3 ? (ground - gp.y) / r.y : 1e9; const cap = landed.on ? 14 : Math.max(26, gp.distanceTo(wH) * 1.35); if (L > cap) { L = cap; all = false; } return r.multiplyScalar(L).add(gp); });
    const A = c.mesh.geometry.attributes.position; A.setXYZ(0, gp.x, gp.y, gp.z); P.forEach((p, i) => A.setXYZ(i + 1, p.x, p.y, p.z)); A.needsUpdate = true;
    P.forEach((p, i) => { setLine(c.edges[i], gp, p); setLine(c.edges[i + 4], p, P[(i + 1) % 4]); });
    c.foot.visible = all; if (all) { const F = c.foot.geometry.attributes.position; P.forEach((p, i) => F.setXYZ(i, p.x, p.y + .02, p.z)); F.needsUpdate = true; }
    // 글자가 겹치지 않게 EO 는 화면에서 가장 왼쪽 모서리, IR 은 가장 오른쪽 모서리 바깥에 붙인다
    const left = c === cones[0], xs = P.map(p => { const [x, , z] = screenOf(p); return z < 1 ? x : left ? 1e9 : -1e9; });
    c.label.position.copy(P[xs.indexOf(left ? Math.min(...xs) : Math.max(...xs))]); c.label.center.set(left ? .80 : .20, .5);
  }
}

// ── 계기 표시 ──
const set = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
let hudT = 0, landTxt = '';
function hud(dt) {
  const [sx, sy, sz] = screenOf(center()), depth = camera.position.distanceTo(tmp3), pxs = 5 / (2 * depth * Math.tan(camera.fov * Math.PI / 360)) * innerHeight, r = $('reticle');
  const on = uav.visible && sz < 1 && (pxs < 70 || dragging); r.classList.toggle('on', on); if (on) { const s = clamp(pxs * 1.15, 48, 420); r.style.transform = `translate(${sx - s / 2}px, ${sy - s / 2}px)`; r.style.width = r.style.height = s + 'px'; }
  if ((hudT -= dt) > 0) return; hudT = .12;
  const lat = Math.hypot(pos.x - H.x, pos.y - H.y), alt = landed.on ? 0 : Math.max(0, pos.z - DECK), beacon = links > 2;
  set('hMode', beacon ? 'BEACON' : 'INS · EO/IR'); $('hud').classList.toggle('linked', beacon);
  set('hAlt', alt.toFixed(1) + ' m'); set('hVs', (Math.abs(vel.z) < .05 ? 0 : vel.z).toFixed(1) + ' m/s'); set('hLat', lat.toFixed(lat < 10 ? 2 : 0) + ' m'); set('hLink', `${links} / 4`); set('hSt', phase);
  const t = landed.on ? '이륙' : auto ? '착륙 취소' : '자동 착륙'; if (t !== landTxt) $('bLand').textContent = landTxt = t;
}

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 50 : 38; camera.updateProjectionMatrix(); res.set(w, h); }
addEventListener('resize', resize); resize();
let prev = 0, T = 0;
function frame(now) {
  const dt = Math.min(.05, (now - prev) / 1000 || .016); prev = now; T += dt; tick(dt); renderer.render(scene, camera);
}
function tick(dt) {
  const y0 = tmp.copy(uav.position).clone(); step(dt, T); place(T);
  if (follow && !flight && !dragging) { const d = uav.position.clone().sub(y0); camera.position.add(d); controls.target.add(d); }
  if (flight) { flight.t = Math.min(1, flight.t + dt / (calm ? .01 : 1.5)); const u = flight.t, e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; camera.position.lerpVectors(flight.p0, flight.p1, e); controls.target.lerpVectors(flight.q0, flight.q1, e); if (u >= 1) flight = null; }
  controls.enabled = !dragging; controls.update(); if (camera.position.y < 1.6) camera.position.y = 1.6;
  camera.updateMatrixWorld(); effects(dt, T); hud(dt);
  sea.material.uniforms.time.value = calm ? 0 : T; su.time.value = calm ? 0 : T;
}
ready.then(() => {
  setGoal(HOME.x, HOME.y, HOME.z); fly('deck', true); place(0); prev = performance.now();
  tick(.016); renderer.render(scene, camera); renderer.setAnimationLoop(frame); $('loading').classList.add('done'); document.body.classList.add('ready');
  window.demo = { pos, goal, landed, show, setGoal, fly, camera, controls, step: n => { for (let i = 0; i < n; i++) { T += .033; tick(.033); } }, state: () => ({ phase, links, auto, z: pos.z, x: pos.x, y: pos.y, landed: landed.on, rpm }), screen: () => screenOf(center()).slice(0, 2), lines: () => ({ beacon: beacons.filter(b => b.core.visible).length, fov: cones.filter(c => c.mesh.visible).length }), clear: () => { if (inDeck(pos.x, pos.y)) return pos.z - DECK + 1; const a = Math.round(pos.x) + 48, b = Math.round(pos.y) + 8; return pos.z - (a >= 0 && a < 97 && b >= 0 && b < 17 ? heights[a][b] : 0); }, info: () => ({ ...renderer.info.render }) };
}).catch(e => { console.error(e); fail('3D 모델을 불러오지 못했습니다. 새로 고침해 주세요.'); });
