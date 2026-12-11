import { THREE, H } from "./kit/hd.js";
import { loadRocketbox } from "./kit/rocketbox.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
export const HR = { rx: 0, ry: 0, rz: 0, w: 0.255, ox: 0, oy: 0, oz: 0 };
let _helmet = null;

export async function helmetModel() {
  if (_helmet) return _helmet;
  const g = await new GLTFLoader().loadAsync("models/helmet.glb"); const inner = g.scene;
  inner.rotation.set(HR.rx, HR.ry, HR.rz); inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = HR.w / sz.x; inner.scale.setScalar(k); inner.position.copy(c).multiplyScalar(-k).add(new THREE.Vector3(HR.ox, HR.oy, HR.oz));
  const mats = new Set(); inner.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; mats.add(o.material); } });
  for (const m of mats) { m.transparent = false; m.depthWrite = true; m.alphaTest = 0; m.side = THREE.DoubleSide;
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader
      .replace("#include <map_fragment>", `#include <map_fragment>
        float glassK = 1.0 - smoothstep(0.55, 0.97, diffuseColor.a);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.04, 0.03), glassK); diffuseColor.a = 1.0;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.05, glassK);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1.0, glassK);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - glassK;"); };
    m.customProgramCacheKey = () => "visor"; m.needsUpdate = true; }
  _helmet = new THREE.Group(); _helmet.add(inner); console.log("helmet size " + JSON.stringify(sz.multiplyScalar(k))); return _helmet;
}
const { V, clamp, lerp } = H;


const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
export function rot(P, n, x = 0, y = 0, z = 0) {
  const b = P.bones[n] || P.bones[n.replace(/ /g, "_")]; if (!b) return;
  const rq = P.root.getWorldQuaternion(new THREE.Quaternion());
  const q = rq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ"))).multiply(rq.clone().invert());
  const pq = b.parent.getWorldQuaternion(_q).invert(); b.quaternion.copy(pq.multiply(q.multiply(b.getWorldQuaternion(_q2)))); b.updateMatrixWorld(true);
}


export const HX = { px: 0, py: 0.055, pz: 0.035 };
export async function pilot(suit = 0x55603f) {
  const P = await loadRocketbox("rocketbox-male16", "m019");
  const body = P.mats.body, prev = body.onBeforeCompile;
  body.onBeforeCompile = (sh, r) => { prev(sh, r); sh.uniforms.uSuit = { value: new THREE.Color(suit) };
    sh.fragmentShader = "uniform vec3 uSuit;\n" + sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
      { float l = dot(diffuseColor.rgb, vec3(0.3,0.59,0.11)); float shoe = 1.0 - smoothstep(0.05, 0.12, l);
        diffuseColor.rgb = mix(uSuit * (0.78 + 0.55 * l), vec3(0.035), shoe); }`); };
  body.customProgramCacheKey = () => "suit"; body.sheen = 0.5; body.sheenColor.set(0x9aa58a);
  const shell = (await helmetModel()).clone(true);
  const helmet = new THREE.Group(); helmet.add(shell); P.root.add(helmet); P.helmet = helmet;
  const hd = P.bones["Bip01_Head"]; P.pose({}); P.root.updateMatrixWorld(true);
  const restQ = hd.getWorldQuaternion(new THREE.Quaternion()).invert();
  const off = V(HX.px, HX.py, HX.pz);
  
  P.dress = () => { P.root.updateMatrixWorld(true);
    const wq = hd.getWorldQuaternion(new THREE.Quaternion()).multiply(restQ);
    const rq = P.root.getWorldQuaternion(new THREE.Quaternion());
    const lq = rq.clone().invert().multiply(hd.getWorldQuaternion(new THREE.Quaternion())).multiply(restQ);
    helmet.quaternion.copy(lq);
    const hp = P.root.worldToLocal(hd.getWorldPosition(V())); helmet.position.copy(hp.add(off.clone().applyQuaternion(lq))); };
  P.dress();
  
  P.sit = (k = 1, extra = {}) => {
    P.pose({});
    rot(P, "Bip01 L Thigh", -1.45 * k, 0.12 * k, 0); rot(P, "Bip01 R Thigh", -1.45 * k, -0.12 * k, 0);
    rot(P, "Bip01 L Calf", 1.55 * k, 0, 0); rot(P, "Bip01 R Calf", 1.55 * k, 0, 0);
    rot(P, "Bip01 L UpperArm", -0.55 * k, 0, -1.05 * k); rot(P, "Bip01 R UpperArm", -0.55 * k, 0, 1.05 * k);
    rot(P, "Bip01 L Forearm", -0.9 * k, 0, 0); rot(P, "Bip01 R Forearm", -0.9 * k, 0, 0);
    for (const [n, v] of Object.entries(extra)) rot(P, n, ...v);
    P.dress();
  };
  return P;
}


export function seat() {
  const g = new THREE.Group();
  const frame = H.metal(0x3b4148, 0.55), pad = H.matte(0x2f3a2a, 0.85), kit = H.matte(0x4a5238, 0.8), white = H.paint(0xe8e8e2, 0.4);
  const box = (w, h, d, m, x, y, z, r = 0.02) => { const o = new THREE.Mesh(new (H.RoundedBox || THREE.BoxGeometry)(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  box(0.48, 0.12, 0.46, kit, 0, -0.07, 0.02);
  box(0.46, 0.05, 0.44, pad, 0, 0.0, 0.03);
  box(0.46, 0.66, 0.16, kit, 0, 0.36, -0.2);
  box(0.42, 0.62, 0.04, pad, 0, 0.36, -0.11);
  box(0.3, 0.2, 0.14, kit, 0, 0.8, -0.19);
  for (const s of [-1, 1]) { box(0.035, 1.05, 0.05, frame, s * 0.21, 0.38, -0.3); box(0.03, 0.08, 0.5, frame, s * 0.25, -0.02, 0.0); }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 24), white); tube.position.set(0, 0.42, -0.33); tube.castShadow = true; g.add(tube);
  const handle = new THREE.Group(); g.add(handle); handle.position.set(0, 0.02, 0.27);
  const stripe = H.canvasTex(256, 32, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? "#111" : "#f2c200"; c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16 + 16, 0); c.lineTo(i * 16, h); c.lineTo(i * 16 - 16, h); c.fill(); } });
  stripe.wrapS = THREE.RepeatWrapping;
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 10, 28, Math.PI), new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.5 })); loop.rotation.x = -0.4; handle.add(loop);
  g.userData = { tube, handle };
  return g;
}


export function rocket() {
  const g = new THREE.Group(); const white = H.paint(0xeeeeea, 0.35), dark = H.metal(0x30343a, 0.4);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.82, 24), white); g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 24), white); nose.position.y = 0.47; g.add(nose);
  const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.08, 16, 1, true), dark); noz.position.y = -0.45; g.add(noz);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.55, 16, 1, true), H.glow(0xffb050, 4)); flame.rotation.x = Math.PI; flame.position.y = -0.77; g.add(flame);
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.3, 12, 1, true), H.glow(0xfff0c0, 6)); core.rotation.x = Math.PI; core.position.y = -0.64; g.add(core);
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  g.userData = { flame, core };
  return g;
}


export function chute(R = 3.2, L = 4.6, colA = 0xf1efe8, colB = 0xe8571e) {
  const g = new THREE.Group(), N = 24;
  const geo = new THREE.SphereGeometry(R, N * 2, 12, 0, Math.PI * 2, 0, Math.PI * 0.42);
  const pos = geo.attributes.position, col = [];
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(z, x), gore = Math.floor(((a + Math.PI) / (Math.PI * 2)) * N + 1e-4) % N;
    const ph = (((a + Math.PI) / (Math.PI * 2)) * N) % 1, sc = Math.sin(ph * Math.PI);
    const k = 1 - 0.035 * (1 - sc); pos.setXYZ(i, x * k, y, z * k);
    const c = new THREE.Color(gore % 2 ? colB : colA); col.push(c.r, c.g, c.b); }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const can = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide })); can.castShadow = true;
  const skirtY = R * Math.cos(Math.PI * 0.42);
  can.position.y = L - skirtY; g.add(can);
  const lp = new Float32Array(N * 6), lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.BufferAttribute(lp, 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xd8d6cc, transparent: true, opacity: 0.8 })); g.add(lines);
  g.set = (f, t = 0) => {
    const open = H.smooth(H.clamp((f - 0.35) / 0.65)), str = H.clamp(f / 0.35);
    const br = 1 + 0.03 * Math.sin(t * 3.1) * open;
    const sx = H.lerp(0.06, 1, open) * br, sy = H.lerp(2.4, 1, open) * H.lerp(0.4, 1, str);
    can.scale.set(sx, sy, sx); can.position.y = H.lerp(L * 0.6, L, open) - skirtY * sy;
    const rs = R * Math.sin(Math.PI * 0.42) * sx * 0.965, ys = can.position.y + skirtY * sy;
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; lp.set([Math.cos(a) * rs, ys, Math.sin(a) * rs, 0, 0, 0], i * 6); }
    lg.attributes.position.needsUpdate = true; g.visible = f > 0.01;
  };
  return g;
}


export function smokePool(n = 1400) {
  const tex = H.canvasTex(256, 256, (g, w, h) => { let q = 5; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) { const a = r() * 6.283, d = Math.pow(r(), 0.7) * 78, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * 0.85, rad = 16 + r() * 34;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad); const sh = 255 - Math.max(0, y - 128) * 0.5; gr.addColorStop(0, `rgba(${sh},${sh},${sh},0.22)`); gr.addColorStop(1, `rgba(${sh},${sh},${sh},0)`); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const pool = [], grp = new THREE.Group();
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: 0xdddddd, fog: true })); s.visible = false; grp.add(s); pool.push(s); }
  let used = 0;
  grp.reset = () => { for (let i = 0; i < used; i++) pool[i].visible = false; used = 0; };
  grp.puff = (p, size, a, c = 0xd9d9d6, rot = 0) => { if (used >= n || a <= 0.005) return; const s = pool[used++]; s.visible = true; s.position.copy(p); s.scale.setScalar(size); s.material.opacity = a; s.material.color.setHex(c); s.material.rotation = rot; };
  return grp;
}
