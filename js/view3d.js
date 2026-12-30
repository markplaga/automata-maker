// 3D view built from the very same outlines that are cut.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { poseOf } from './mechanism.js';

const AXES = { // u, v, normal for each cutting plane
  XZ: [[1, 0, 0], [0, 0, 1], [0, -1, 0]], YZ: [[0, 1, 0], [0, 0, 1], [1, 0, 0]], XY: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
};
function woodTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#ecd2a4'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 230; i++) {
    const y = r() * 512, a = 2 + r() * 7, p = r() * 6;
    g.strokeStyle = `rgba(${150 + r() * 40 | 0},${100 + r() * 30 | 0},50,${0.05 + r() * 0.16})`; g.lineWidth = 0.5 + r() * 2.2; g.beginPath();
    for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + a * Math.sin(x / 512 * Math.PI * 2 + p));
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 130, 1 / 130); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function ribbon(e, w, z) {
  const p = e.pts, n = p.length, pos = [], idx = [];
  for (let i = 0; i < n; i++) {
    const a = p[e.closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = p[e.closed ? (i + 1) % n : Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w;
    pos.push(p[i][0] + nx, p[i][1] + ny, z, p[i][0] - nx, p[i][1] - ny, z);
    if (i < n - 1 || e.closed) { const q = i * 2, r = ((i + 1) % n) * 2; idx.push(q, q + 1, r, q + 1, r + 1, r); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.r.setPixelRatio(Math.min(2, devicePixelRatio)); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 10, 4000); this.cam.up.set(0, 0, 1);
    this.ctl = new OrbitControls(this.cam, canvas); this.ctl.enableDamping = false; this.ctl.maxPolarAngle = 1.75; this.ctl.minDistance = 150; this.ctl.maxDistance = 3500; this.ctl.enablePan = false;
    this.ctl.addEventListener('change', () => this.render());
    canvas.style.touchAction = 'pan-y';
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xc9b094, 2.5));
    const sun = this.sun = new THREE.DirectionalLight(0xfff3df, 3); sun.position.set(190, -330, 470); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
    Object.assign(sun.shadow.camera, { left: -230, right: 230, top: 260, bottom: -200, near: 50, far: 1200 }); this.scene.add(sun);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.ShadowMaterial({ opacity: 0.3 })); floor.position.z = -0.3; floor.receiveShadow = true; this.scene.add(floor); this.floor = floor;
    this.tex = woodTexture(); this.mats = new Map(); this.group = new THREE.Group(); this.scene.add(this.group);
    this.ink = new THREE.MeshBasicMaterial({ color: 0x2a190d, side: THREE.DoubleSide }); this.explode = 0; this.xray = false; this.painted = true;
  }
  mat(color, box) {
    const key = color + '|' + box;
    if (!this.mats.has(key)) {
      const face = new THREE.MeshStandardMaterial({ color: color || 0xffffff, map: color ? null : this.tex, roughness: 0.72 }), side = new THREE.MeshStandardMaterial({ color: 0x8a5b34, roughness: 0.9 });
      if (box) for (const m of [face, side]) m.transparent = true;
      this.mats.set(key, [face, side]);
    }
    return this.mats.get(key);
  }
  load(M, refit) {
    this.M = M;
    this.group.traverse(o => o.geometry?.dispose()); this.group.clear(); this.items = [];
    for (const p of M.parts) {
      const V = pts => pts.map(([x, y]) => new THREE.Vector2(x, y)), shape = new THREE.Shape(V(p.outline));
      shape.holes = p.holes.map(h => new THREE.Path(V(h)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: M.t, bevelEnabled: false, curveSegments: 1 });
      const eng = p.eng.map(e => { if (!e.fill) return ribbon(e, 0.35, M.t + 0.06); const g = new THREE.ShapeGeometry(new THREE.Shape(V(e.pts))); g.translate(0, 0, M.t + 0.06); return g; });
      const [U, W, N] = AXES[p.plane].map(a => new THREE.Vector3(...a)), basis = new THREE.Matrix4().makeBasis(U, W, N);
      for (const place of p.places) {
        const g = new THREE.Group(), m = new THREE.Mesh(geo, this.mat(this.painted ? p.color : null, p.group === 'Box')); m.castShadow = m.receiveShadow = true; g.add(m);
        for (const e of eng) g.add(new THREE.Mesh(e, this.ink));
        g.matrixAutoUpdate = false; this.group.add(g); this.items.push({ g, place, basis, ex: place.ex || p.ex });
      }
    }
    const dm = new THREE.MeshStandardMaterial({ color: 0xe2bf86, roughness: 0.7 });
    this.rods = M.dowels.map(d => {
      const geo = new THREE.CylinderGeometry(d.d / 2, d.d / 2, d.len, 20); if (!d.pin) geo.rotateZ(Math.PI / 2);
      const m = new THREE.Mesh(geo, dm); m.castShadow = m.receiveShadow = true; this.group.add(m); return { m, d };
    });
    this.setXray(this.xray);
    const R = Math.max(230, M.W * 1.5 + 60); Object.assign(this.sun.shadow.camera, { left: -R, right: R, top: R + 30, bottom: -R }); this.sun.shadow.camera.updateProjectionMatrix();
    if (refit || !this.fitted) this.fit();
  }
  setXray(on) { this.xray = on; for (const [k, ms] of this.mats) if (k.endsWith('true')) for (const m of ms) { m.opacity = on ? 0.16 : 1; m.depthWrite = !on; } }
  fit(view = 'front') {
    const M = this.M, top = M.top, half = Math.tan(this.cam.fov * Math.PI / 360), wide = view === 'side' ? 190 : M.xr - M.xl + 45;
    const d = Math.max((top * 1.24 + 30) / 2 / half, wide / 2 / half / this.cam.aspect) + (view === 'side' ? M.W : 60);
    const dir = { front: [M.W > 100 ? 0.36 : 0.5, -1, 0.3], side: [1, -0.12, 0.08], back: [-0.55, 1, 0.35] }[view], l = Math.hypot(...dir);
    this.ctl.target.set(view === 'side' ? 0 : (M.xl + M.xr) / 2 + 16, 0, top * 0.53); this.cam.position.set(...dir.map((v, i) => this.ctl.target.getComponent(i) + v / l * d)); this.ctl.update(); this.fitted = true; this.zoomed = 1; this.zoomFor();
  }
  zoomFor() { // step back as the parts spread out
    const z = 1 + 0.45 * this.explode, t = this.ctl.target; this.cam.position.sub(t).multiplyScalar(z / this.zoomed).add(t); this.zoomed = z; this.ctl.update();
  }
  resize(w, h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.M) this.fit(); }
  pose(st) {
    const M = this.M, x = this.explode, T = new THREE.Matrix4(), R = new THREE.Matrix4();
    for (const { g, place, basis, ex } of this.items) {
      const { o, a } = poseOf(place, st);
      g.matrix.copy(T.makeTranslation(o[0] + ex[0] * x, o[1] + ex[1] * x, o[2] + ex[2] * x)).multiply(basis).multiply(R.makeRotationZ(a));
    }
    for (const { m, d } of this.rods) {
      if (d.pin) { m.position.set(d.x, 0, d.up ? d.up + st.lifts[d.rod] : d.z); m.position.y = M.t / 2 - d.len / 2 - x * 15; m.position.z += x * 40; }
      else { const { o } = poseOf({ o: [d.x + d.len / 2, ...d.c], turn: d.turn, arm: d.arm }, st), e = d.ex || [0, 0, 0]; m.position.set(o[0] + e[0] * x, o[1], o[2]); }
    }
    this.floor.position.z = -0.3 - 18 * x; this.render();
  }
  render() { this.r.render(this.scene, this.cam); }
}
