import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";


function parts(geo) {
  const P = geo.attributes.position, idx = geo.index.array, n = P.count;
  const key = new Map(), wid = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 50)},${Math.round(P.getY(i) * 50)},${Math.round(P.getZ(i) * 50)}`; if (!key.has(k)) key.set(k, key.size); wid[i] = key.get(k); }
  const par = new Int32Array(key.size).map((_, i) => i);
  const f = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let t = 0; t < idx.length; t += 3) { const a = f(wid[idx[t]]); par[f(wid[idx[t + 1]])] = a; par[f(wid[idx[t + 2]])] = a; }
  const out = new Map();
  for (let t = 0; t < idx.length; t += 3) { const r = f(wid[idx[t]]); if (!out.has(r)) out.set(r, []); out.get(r).push(t); }
  return [...out.values()];
}

function subGeo(geo, tris) {
  const g = new THREE.BufferGeometry(), map = new Map(), ix = [];
  const att = Object.keys(geo.attributes), arr = Object.fromEntries(att.map((a) => [a, []]));
  for (const t of tris) for (let k = 0; k < 3; k++) {
    const v = geo.index.array[t + k];
    if (!map.has(v)) { map.set(v, map.size); for (const a of att) { const A = geo.attributes[a]; for (let c = 0; c < A.itemSize; c++) arr[a].push(A.array[v * A.itemSize + c]); } }
    ix.push(map.get(v));
  }
  for (const a of att) g.setAttribute(a, new THREE.Float32BufferAttribute(arr[a], geo.attributes[a].itemSize));
  g.setIndex(ix); g.computeBoundingBox(); return g;
}

export async function loadKa52(url = "models/ka52.glb") {
  const gltf = await new GLTFLoader().loadAsync(url);
  const src = gltf.scene; src.updateMatrixWorld(true);
  const meshes = []; src.traverse((o) => o.isMesh && meshes.push(o));
  const geos = meshes.map((m) => { const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); return { g, mat: m.material, name: m.name }; });
  const box = new THREE.Box3(); geos.forEach(({ g }) => { g.computeBoundingBox(); box.union(g.boundingBox); });
  return { geos, box };
}


export async function buildKa52() {
  const { geos } = await loadKa52();
  const main = geos.find((g) => g.name === "Object_10");
  const P = main.g.attributes.position, ix = main.g.index.array;
  const info = parts(main.g).map((tris) => { const b = new THREE.Box3(); const v = new THREE.Vector3();
    for (const t of tris) for (let k = 0; k < 3; k++) b.expandByPoint(v.fromBufferAttribute(P, ix[t + k])); return { tris, b }; });
  const rot = { lower: [], upper: [] }, bodyTris = [];
  for (const p of info) { if (p.b.min.y > 5.75) (p.b.getCenter(new THREE.Vector3()).y < 7.6 ? rot.lower : rot.upper).push(p); else bodyTris.push(...p.tris); }
  const all = new THREE.Box3(); [...rot.lower, ...rot.upper].forEach((p) => all.union(p.b));
  const ac = all.getCenter(new THREE.Vector3());
  const span = Math.max(all.max.x - all.min.x, all.max.z - all.min.z), k = 14.5 / span;
  const toReal = new THREE.Matrix4().makeRotationY(-Math.PI / 2).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-ac.x, 0, -ac.z));
  const bodyMat = main.mat;
  const mk = (g, mat) => { g.applyMatrix4(toReal); g.computeBoundingBox(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const solid = new Map();
  const add = (parent, m) => { parent.add(m); solid.set(m, m.material); return m; };
  for (const { g, mat, name } of geos) if (name !== "Object_10" && name !== "Object_8") add(body, mk(g, mat));
  add(body, mk(subGeo(main.g, bodyTris), bodyMat));
  const glassG = geos.find((g) => g.name === "Object_8");
  const canopy = parts(glassG.g).map((tris) => { const m = add(body, mk(subGeo(glassG.g, tris), glassG.mat)); const c = m.geometry.boundingBox.getCenter(new THREE.Vector3());
    m.geometry.translate(-c.x, -c.y, -c.z); m.position.copy(c); m.userData.home = c.clone(); return m; });
  const rotors = {};
  for (const lv of ["lower", "upper"]) {
    const group = new THREE.Group(); root.add(group);
    const hubT = [], bl = [[], [], []];
    const ang = (p) => { const c = p.b.getCenter(new THREE.Vector3()).applyMatrix4(toReal); return [Math.atan2(c.z, c.x), Math.hypot(c.x, c.z)]; };
    const longest = [...rot[lv]].sort((a, b) => b.b.getSize(new THREE.Vector3()).length() - a.b.getSize(new THREE.Vector3()).length()).slice(0, 3).map((p) => ang(p)[0]);
    for (const p of rot[lv]) { const [a, r] = ang(p); if (r < 0.75) { hubT.push(...p.tris); continue; }
      let bi = 0, bd = 9; longest.forEach((la, i) => { const d = Math.abs(Math.atan2(Math.sin(a - la), Math.cos(a - la))); if (d < bd) { bd = d; bi = i; } }); bl[bi].push(...p.tris); }
    const hub = add(group, mk(subGeo(main.g, hubT), bodyMat));
    const blades = bl.map((tris, i) => { const g = new THREE.Group(); group.add(g); add(g, mk(subGeo(main.g, tris), bodyMat)); g.userData.dir = longest[i];
      const bb = new THREE.Box3().setFromObject(g); g.userData.cg = bb.getCenter(new THREE.Vector3()); return g; });
    rotors[lv] = { group, hub, blades, y: hub.geometry.boundingBox.getCenter(new THREE.Vector3()).y };
  }
  const xk = { value: 0 };
  const xmat = new THREE.MeshBasicMaterial({ color: 0x2a6fb0, transparent: true, depthWrite: false, side: THREE.DoubleSide, map: bodyMat.map, toneMapped: false, blending: THREE.AdditiveBlending });
  xmat.onBeforeCompile = (sh) => { sh.uniforms.uK = xk;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vN; varying vec3 vV;").replace("#include <project_vertex>", "#include <project_vertex>\nvN = normalize(normalMatrix * normal); vV = -mvPosition.xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uK; varying vec3 vN; varying vec3 vV;").replace("#include <map_fragment>", `vec4 tx = texture2D(map, vMapUv); float pl = dot(tx.rgb, vec3(0.33));`).replace("#include <opaque_fragment>", `
      float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
      vec3 col = mix(vec3(0.05,0.16,0.32) * (0.5 + 0.9 * pl), vec3(0.55,0.85,1.0), f);
      gl_FragColor = vec4(col * (0.05 + 0.45 * f) * uK, 1.0); return;`); };
  const xray = (kk, keepRotor = true) => { xk.value = kk; for (const [m, mat] of solid) { if (keepRotor && !body.getObjectById(m.id)) continue; m.material = kk > 0.001 ? xmat : mat; m.castShadow = kk < 0.5; } };
  return { root, body, canopy, rotors, xray, k };
}
