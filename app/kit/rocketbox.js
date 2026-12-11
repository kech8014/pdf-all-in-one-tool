import { THREE, H } from "./hd.js";
import { FBXLoader } from "./lib/jsm/loaders/FBXLoader.js";
const texL = new THREE.TextureLoader();
const T = (u, srgb) => { const t = texL.load(u); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = true; return t; };

export async function loadRocketbox(dir, code, { facial = false, file = "Male_Adult_16", opacity = false } = {}) {
  const base = `kit/models/${dir}/`;
  const fbx = await new Promise((ok, no) => new FBXLoader().load(base + file + (facial ? "_facial.fbx" : ".fbx"), ok, undefined, no));
  const mats = {
    body: new THREE.MeshPhysicalMaterial({ map: T(base + `${code}_body_color.jpg`, true), normalMap: T(base + `${code}_body_normal.png`), roughnessMap: T(base + `${code}_body_specular.jpg`), roughness: 1, sheen: 0.25, sheenRoughness: 0.8, sheenColor: new THREE.Color(0x8899bb) }),
    head: new THREE.MeshPhysicalMaterial({ map: T(base + `${code}_head_color.jpg`, true), normalMap: T(base + `${code}_head_normal.png`), roughnessMap: T(base + `${code}_head_specular.jpg`), roughness: 1, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffc8b0) }),
  };
  if (opacity) mats.opacity = new THREE.MeshStandardMaterial({ map: T(base + `${code}_opacity_color.png`, true), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75 });
  for (const m of [mats.body, mats.head]) m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <roughnessmap_fragment>", `float roughnessFactor = roughness; { vec4 sp = texture2D(roughnessMap, vRoughnessMapUv); roughnessFactor = mix(0.92, 0.38, sp.g); }`); };
  const glass = new THREE.MeshStandardMaterial({ color: 0x1a4c80, roughness: 0.2, transparent: true, depthWrite: false, side: THREE.FrontSide });
  glass.userData.k = { value: 0 };
  glass.onBeforeCompile = (sh) => { sh.uniforms.uK = glass.userData.k; sh.fragmentShader = "uniform float uK;\n" + sh.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
    { float f = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2); gl_FragColor.rgb = mix(gl_FragColor.rgb * 0.6, vec3(0.55, 0.85, 1.2), f); gl_FragColor.a = (0.06 + 0.8 * f) * uK; }`); };
  const meshes = [], bones = {};
  fbx.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isMesh) { meshes.push(o); o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      const nm = ms.map((m) => (mats.opacity && /opacity|hair|lash|brow/i.test(m.name) ? mats.opacity : /head|face|eye|lash|teeth/i.test(m.name + o.name) ? mats.head : mats.body));
      o.material = Array.isArray(o.material) ? nm : nm[0];
      o.userData.matNames = ms.map((m) => m.name); o.userData.solid = o.material; }
  });
  const box = new THREE.Box3().setFromObject(fbx); const h = box.max.y - box.min.y; const s = h > 10 ? 0.01 : 1;
  fbx.scale.multiplyScalar(s); const root = new THREE.Group(); root.add(fbx);
  const b2 = new THREE.Box3().setFromObject(fbx); fbx.position.y -= b2.min.y;
  const rest = {}; for (const [n, b] of Object.entries(bones)) rest[n] = b.quaternion.clone();
  const e = new THREE.Euler(), q = new THREE.Quaternion(), D = Math.PI / 180;
  const P = {
    root, fbx, meshes, bones, mats, height: b2.max.y - b2.min.y,
    
    pose(p = {}) { for (const [n, b] of Object.entries(bones)) b.quaternion.copy(rest[n]); for (const [n, r] of Object.entries(p)) { const b = bones[n] || bones[n.replace(/ /g, "_")]; if (!b) { console.log("no bone", n); continue; } e.set(r[0] * D, r[1] * D, r[2] * D); q.setFromEuler(e); b.quaternion.multiply(q); } },
    
    xray(k) { const on = k > 0.001; if (on !== P._x) { P._x = on; for (const m of meshes) m.material = on ? (Array.isArray(m.material) ? m.material.map(() => glass) : glass) : m.userData.solid; }
      glass.userData.k.value = k; },
  };
  console.log("rocketbox", dir, "h", P.height.toFixed(3), "meshes", meshes.map((m) => m.name + ":" + m.userData.matNames.join("/")).join(" "), "bones", Object.keys(bones).length);
  return P;
}
