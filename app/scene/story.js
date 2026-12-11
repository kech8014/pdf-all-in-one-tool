import { THREE, H } from "./kit/hd.js";
import { Sky } from "./kit/lib/jsm/objects/Sky.js";
import { buildKa52 } from "./ka52.js";
import { pilot, seat, rocket, chute, smokePool, rot } from "./props.js";
const { V, clamp, lerp, smooth, ease, out, prog, win, at, end, fr, move, look, callout, callouts, title, hudEl, hudShow, flash } = H;
const scene = H.scene;
const D = Math.PI / 180, G = 9.81;
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
H.cam.far = 9000; H.cam.updateProjectionMatrix();

const K = await buildKa52(); scene.add(K.root);
{ const xr = K.xray; K.xray = (k, ...a) => { xr(k, ...a); if (k > 0.001 && typeof crewLight !== 'undefined') crewLight.intensity = 60 * k; }; }
const R = K.rotors;
const SEATS = [V(2.35, 1.42, -0.5), V(2.35, 1.42, 0.27)];
const crewLight = new THREE.SpotLight(0xe8f0ff, 0, 14, 0.5, 0.6); crewLight.position.set(7, 5.5, 2); crewLight.target.position.set(2.4, 1.8, -0.1); scene.add(crewLight, crewLight.target);
const crew = [];
for (let i = 0; i < 2; i++) { const P = await pilot(); const S = seat(); const Rk = rocket(); const C = chute();
  K.body.add(S); scene.add(P.root, Rk, C); crew.push({ P, S, Rk, C, home: SEATS[i], side: i === 0 ? -1 : 1 }); }
const discMat = () => new THREE.MeshBasicMaterial({ color: 0x2b2f33, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
  alphaMap: H.canvasTex(256, 256, (g, w, h) => { const r = g.createRadialGradient(128, 128, 10, 128, 128, 127); r.addColorStop(0, "#000"); r.addColorStop(0.12, "#666"); r.addColorStop(0.95, "#999"); r.addColorStop(1, "#000"); g.fillStyle = r; g.fillRect(0, 0, w, h); }) });
for (const lv of ["lower", "upper"]) { const d = new THREE.Mesh(new THREE.CircleGeometry(7.25, 96), discMat()); d.rotation.x = -Math.PI / 2; d.position.y = R[lv].y + 0.05; K.root.add(d); R[lv].disc = d; }
const slab = new THREE.Mesh(new THREE.CircleGeometry(7.25, 96), new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
slab.rotation.x = -Math.PI / 2; slab.position.y = R.lower.y; K.root.add(slab);

const ALT = 55;
const OUT = new THREE.Group(), LAB = new THREE.Group(); scene.add(OUT, LAB);
const sky = new Sky(); sky.scale.setScalar(8000); OUT.add(sky);
sky.material.fragmentShader = sky.material.fragmentShader.replace("#include <tonemapping_fragment>", "gl_FragColor.rgb *= 0.2;\n#include <tonemapping_fragment>"); sky.material.needsUpdate = true;
const su = sky.material.uniforms; su.turbidity.value = 2.6; su.rayleigh.value = 1.4; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.8;
const SUN = V().setFromSphericalCoords(1, 48 * D, 205 * D); su.sunPosition.value.copy(SUN);
const fieldTex = H.canvasTex(4096, 4096, (g, w, h) => {
  const crops = ["#6e8b3d", "#86a046", "#a3a05c", "#b8ad6e", "#5f7f39", "#93a85a", "#c2b47a", "#78914a", "#9aa361"];
  g.fillStyle = "#7b8f4a"; g.fillRect(0, 0, w, h);
  let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let fx = 0; fx < 9; fx++) for (let fy = 0; fy < 9; fy++) {
    const x0 = (fx / 9) * w + (r() - 0.5) * 60, y0 = (fy / 9) * h + (r() - 0.5) * 60, fw = w / 9 + 40, fh = h / 9 + 40;
    g.save(); g.beginPath(); g.rect(x0, y0, fw, fh); g.clip(); g.fillStyle = crops[Math.floor(r() * crops.length)]; g.fillRect(x0, y0, fw, fh);
    const ang = r() < 0.5 ? 0 : Math.PI / 2, sp = 6 + r() * 8; g.translate(x0 + fw / 2, y0 + fh / 2); g.rotate(ang + (r() - 0.5) * 0.2);
    g.strokeStyle = `rgba(${r() < 0.5 ? "40,55,20" : "235,230,190"},0.16)`; g.lineWidth = sp * 0.4;
    for (let k = -fw; k < fw; k += sp) { g.beginPath(); g.moveTo(-fw, k); g.lineTo(fw, k); g.stroke(); }
    for (let k = 0; k < 120; k++) { g.fillStyle = `rgba(${r() < 0.5 ? "30,45,15" : "220,215,170"},0.08)`; g.beginPath(); g.ellipse((r() - 0.5) * fw, (r() - 0.5) * fh, 20 + r() * 90, 10 + r() * 40, r() * 3, 0, 7); g.fill(); }
    g.restore();
    g.strokeStyle = "rgba(210,200,165,0.75)"; g.lineWidth = 5; g.strokeRect(x0, y0, fw, fh);
    if (r() < 0.35) { g.strokeStyle = "rgba(45,62,28,0.85)"; g.lineWidth = 14; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + fw, y0); g.stroke(); }
  }
});
fieldTex.wrapS = fieldTex.wrapT = THREE.RepeatWrapping; fieldTex.repeat.set(5, 5); fieldTex.anisotropy = 16;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000), new THREE.MeshStandardMaterial({ map: fieldTex, roughness: 0.96 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -ALT; ground.receiveShadow = true; OUT.add(ground);
const cloudTex = H.canvasTex(256, 256, (g, w, h) => { let s = 9; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 40; i++) { const x = 50 + r() * 156, y = 90 + r() * 90 - (x - 128) ** 2 / 400, rad = 18 + r() * 40; const gr = g.createRadialGradient(x, y, 1, x, y, rad); gr.addColorStop(0, "rgba(255,255,255,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  const sh = g.createLinearGradient(0, 100, 0, 220); sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(60,70,90,0.25)"); g.globalCompositeOperation = "source-atop"; g.fillStyle = sh; g.fillRect(0, 0, w, h); });
const clouds = []; for (let i = 0; i < 46; i++) { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false, opacity: 0.95 }));
  const a = rnd(i) * Math.PI * 2, d = 700 + rnd(i + 9) * 2600; c.position.set(Math.cos(a) * d, 180 + rnd(i + 3) * 360, Math.sin(a) * d); c.scale.set(420 + rnd(i + 5) * 500, 240 + rnd(i + 6) * 240, 1); OUT.add(c); clouds.push(c); }
scene.fog = null;
const fogOut = new THREE.Fog(0xb7c6d6, 600, 7000);
const gridTex = H.canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = "#0a0f16"; g.fillRect(0, 0, w, h);
  for (let i = 0; i <= 32; i++) { g.strokeStyle = i % 4 ? "rgba(90,150,210,0.22)" : "rgba(120,180,240,0.5)"; g.lineWidth = i % 4 ? 1.5 : 3; g.beginPath(); g.moveTo((i * w) / 32, 0); g.lineTo((i * w) / 32, h); g.stroke(); g.beginPath(); g.moveTo(0, (i * h) / 32); g.lineTo(w, (i * h) / 32); g.stroke(); } });
gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping; gridTex.repeat.set(12, 12);
const labFloor = new THREE.Mesh(new THREE.CircleGeometry(140, 96), new THREE.MeshStandardMaterial({ map: gridTex, roughness: 0.5, metalness: 0.2, transparent: true }));
labFloor.material.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vQ;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvQ = position.xy;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vQ;").replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a *= 1.0 - smoothstep(18.0, 60.0, length(vQ));"); };
labFloor.rotation.x = -Math.PI / 2; labFloor.position.y = -0.02; labFloor.receiveShadow = true; LAB.add(labFloor);
let world = "";
function setWorld(w) {
  if (w === world) return; world = w;
  OUT.visible = w === "out"; LAB.visible = w === "lab";
  H.backdrop.visible = w === "lab"; H.floor.visible = false;
  scene.fog = w === "out" ? fogOut : null;
  if (w === "out") { H.key.position.copy(SUN).multiplyScalar(80); H.key.intensity = 3.4; H.key.color.set(0xfff0dc); H.hemi.intensity = 1.0; H.hemi.color.set(0xcfe0ff); H.hemi.groundColor.set(0x5d6b3c);
    H.rimA.intensity = 0.6; H.rimB.intensity = 0.4; H.envK.value = 0.7; Object.assign(H.key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 200 }); }
  else { H.key.position.set(6, 12, 8); H.key.intensity = 2.4; H.key.color.set(0xfff1e2); H.hemi.intensity = 0.35; H.hemi.color.set(0xbfd4ff); H.hemi.groundColor.set(0x1a1410);
    H.rimA.intensity = 1.6; H.rimB.intensity = 0.5; H.envK.value = 0.8; Object.assign(H.key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, far: 60 }); }
  H.key.shadow.camera.updateProjectionMatrix();
  const bu = H.backdrop.material.uniforms; bu.top.value.set(0x0f1724); bu.bot.value.set(0x05070b); bu.hl.value.set(0x1b2a3d);
}

const smoke = smokePool(1400); scene.add(smoke);
const glowTex = H.canvasTex(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,220,150,0.8)"); r.addColorStop(1, "rgba(255,140,40,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h); });
const glows = []; for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.visible = false; scene.add(s); glows.push(s); }
let gUsed = 0;
const glowAt = (p, size, a, col = 0xffd9a0) => { if (gUsed >= glows.length || a <= 0.01) return; const s = glows[gUsed++]; s.visible = true; s.position.copy(p); s.scale.setScalar(size); s.material.opacity = Math.min(1, a); s.material.color.setHex(col); };

function trail(path, tau0, tau, { dt = 0.025, life = 3, size0 = 0.4, grow = 2.0, a0 = 0.45, seed = 1, c = 0xe2e2de, rise = 0.3 } = {}) {
  for (let b = tau0, i = 0; b <= tau; b += dt, i++) { const age = tau - b; if (age > life) continue;
    const p = path(b).add(V((rnd(seed + i) - 0.5) * 0.3 * age, rise * age, (rnd(seed + i * 3) - 0.5) * 0.3 * age));
    smoke.puff(p, size0 + grow * Math.sqrt(age), a0 * (1 - age / life) ** 1.5, c, rnd(i + seed) * 6); }
}

function burst(p, tau, { n = 10, speed = 3, size = 0.35, life = 1.6, seed = 1, flashSize = 1.2, c = 0xd8d8d4 } = {}) {
  if (tau < 0) return;
  if (tau < 0.12) glowAt(p, flashSize * (1 - tau / 0.12 * 0.5), 1 - tau / 0.12);
  for (let i = 0; i < n; i++) { const d = V(rnd(seed + i) - 0.5, rnd(seed + i * 7) - 0.3, rnd(seed + i * 13) - 0.5).normalize();
    const s = speed * (1 - Math.exp(-3 * tau)) / 3; const age = tau;
    if (age < life) smoke.puff(p.clone().addScaledVector(d, s * (0.6 + rnd(i) * 0.8)).add(V(0, 0.25 * age, 0)), size * (0.9 + 2.2 * Math.sqrt(age)), 0.5 * (1 - age / life) ** 1.3, c, i); }
}

const TB = 0.0, TC = 0.32, TR = 0.62;
const OMEGA = 27;
const DISP = 2 * Math.PI * 1.05;

let rotorAng = { lower: 0, upper: 0 };

const _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
function bladeFly(bg, dirSign, tau, slowSpin = 1) {
  const c = bg.userData.cg, w = OMEGA * dirSign;
  const v = V(c.z, 0, -c.x).multiplyScalar(w);
  const kd = 0.35, f = tau > 0 ? (1 - Math.exp(-kd * tau)) / kd : 0;
  const cg = c.clone().addScaledVector(v, f).add(V(0, 1.5 * tau - 0.5 * G * tau * tau, 0));
  const spin = w * f * slowSpin, tumble = 2.2 * tau * (rnd(c.x * 10) - 0.5);
  _q.setFromEuler(new THREE.Euler(tumble, spin, tumble * 0.6, "YXZ"));
  bg.quaternion.copy(_q); bg.position.copy(cg).sub(c.clone().applyQuaternion(_q));
}

function extract(i, tau, diverge = 0) {
  const c = crew[i], s = c.side;
  const dir = V(0, 1, s * Math.tan(diverge)).normalize();
  const t1 = tau - TR;
  const top = c.home.clone().add(V(-0.33, 0.9, 0));
  const aR = 120, Lc = 3.2, tTaut = Math.sqrt((2 * Lc) / aR);
  const burn = 0.85;
  const sR = (x) => (x <= 0 ? 0 : x < burn ? 0.5 * aR * x * x : 0.5 * aR * burn * burn + aR * burn * (x - burn) - 0.5 * G * (x - burn) ** 2);
  const rocketS = sR(t1);
  const tp = t1 - tTaut, aP = 60, bP = burn - tTaut;
  let pS = 0, pV = 0;
  if (tp > 0) { if (tp < bP) { pS = 0.5 * aP * tp * tp; pV = aP * tp; } else { const v0 = aP * bP, x0 = 0.5 * aP * bP * bP, u = tp - bP; const kd = 2.0;
    pS = x0 + (v0 / kd) * (1 - Math.exp(-kd * u)) - 0.35 * G * u * u * clamp(u / 2); pV = v0 * Math.exp(-kd * u); } }
  const chuteT = t1 - 1.35;
  let chuteF = clamp(chuteT / 0.9), descend = chuteT > 1.4 ? (chuteT - 1.4) * 6 : 0;
  const pilotPos = c.home.clone().addScaledVector(dir, pS).add(V(0, -descend, 0));
  const rocketPos = top.clone().addScaledVector(dir, rocketS);
  return { dir, t1, rocketS, rocketPos, pilotPos, pS, pV, chuteF: tau > TR ? chuteF : 0, released: t1 > burn + 0.15, burning: t1 > 0 && t1 < burn };
}

callouts({
  mast: ["Two rotors, one mast", "#3dff8c", "turning opposite ways"], notail: ["No tail rotor", "#3dff8c"],
  blade: ["Rotor blade", "#ffd166", "composite, 7.25 m from the centre"], root: ["Explosive bolts", "#ff6b4a", "one at every blade root"],
  cord: ["Canopy charge", "#ff6b4a", "runs round the glass frame"], rkt: ["Extraction rocket", "#ffffff", "pulls on a cable"],
  cable: ["Cable to the seat", "#ffd166"], pack: ["Parachute pack", "#3dff8c", "in the seat back"], disc: ["Lower rotor disc", "#ff6b4a", "just over the crew"],
  handle: ["Ejection handle", "#ffd166"], crewL: ["Pilot", "#9fd3ff"], crewR: ["Weapons officer", "#9fd3ff"],
});
const css = `position:absolute;left:0;right:0;text-align:center;color:#fff;font:800 64px/1 "D";text-transform:uppercase;letter-spacing:0.02em;text-shadow:0 4px 20px rgba(0,0,0,.6)`;
hudEl("tag", `<div style="display:inline-block;padding:18px 30px;background:rgba(10,12,16,.78);border:2px solid #ff4a3d;border-radius:10px;text-align:left">
  <div style="font:800 64px/1 'D';color:#ff4a3d;letter-spacing:.03em">KA-52 ALLIGATOR</div><div style="font:700 26px/1.4 'M';color:#e9eef3;letter-spacing:.12em;margin-top:8px">KAMOV · RUSSIAN ATTACK HELICOPTER</div></div>`, { position: "absolute", left: "0", right: "0", top: "250px", textAlign: "center" });
hudEl("count", `<div id="cnt" style="font:800 150px/1 'D';color:#ffd166"></div><div style="font:700 30px/1 'M';color:#e9eef3;letter-spacing:.2em">BLADES</div>`, { position: "absolute", left: "0", right: "0", top: "230px", textAlign: "center" });
hudEl("dim", `<svg width="1080" height="1920" style="position:absolute;left:0;top:0"><g id="dimg"></g></svg>`, { position: "absolute", left: "0", top: "0", width: "1080px", height: "1920px" });
hudEl("seq", `<div id="seqv" style="font:800 46px/1.25 'D';color:#fff;text-transform:uppercase"></div>`, { position: "absolute", left: "70px", top: "220px" });
hudEl("timer", `<div style="font:700 26px/1 'M';color:#9fb0c0;letter-spacing:.2em">SINCE THE HANDLE</div><div id="tmr" style="font:700 96px/1.1 'M';color:#ffd166"></div>`, { position: "absolute", right: "70px", top: "210px", textAlign: "right" });
hudEl("whatif", `<div style="display:inline-block;padding:14px 26px;background:rgba(255,59,48,.9);border-radius:10px;font:800 48px/1 'D';color:#fff">WHAT IF…</div><div style="font:700 28px/1.5 'M';color:#fff;margin-top:12px;letter-spacing:.08em;text-shadow:0 2px 10px #000">A NORMAL SEAT FIRED</div>`, { position: "absolute", left: "0", right: "0", top: "240px", textAlign: "center" });
hudEl("x", `<svg width="300" height="300" viewBox="0 0 100 100"><path d="M18 18 L82 82 M82 18 L18 82" stroke="#ff3b30" stroke-width="13" stroke-linecap="round"/></svg>`, { position: "absolute", left: "390px", top: "560px" });
hudEl("split", `<div style="position:absolute;left:0;top:0;width:539px;height:1920px;border-right:3px solid rgba(255,255,255,.35)"></div>
  <div style="position:absolute;left:0;width:540px;top:250px;text-align:center"><div style="font:800 50px/1.05 'D';color:#9fd3ff">FIGHTER JET</div><div style="font:700 26px/1.5 'M';color:#e9eef3;letter-spacing:.08em">PUSHED FROM BELOW</div></div>
  <div style="position:absolute;left:540px;width:540px;top:250px;text-align:center"><div style="font:800 50px/1.05 'D';color:#ffd166">KA-52</div><div style="font:700 26px/1.5 'M';color:#e9eef3;letter-spacing:.08em">PULLED FROM ABOVE</div></div>`, { position: "absolute", inset: "0" });
hudEl("split2", `<div style="position:absolute;left:0;top:0;width:539px;height:1920px;border-right:3px solid rgba(255,255,255,.35)"></div>
  <div style="position:absolute;left:0;width:540px;top:250px;text-align:center"><div style="font:800 50px/1.05 'D';color:#9fd3ff">FIGHTER JET</div><div style="font:700 26px/1.5 'M';color:#e9eef3;letter-spacing:.08em">NOTHING ABOVE YOU</div></div>
  <div style="position:absolute;left:540px;width:540px;top:250px;text-align:center"><div style="font:800 50px/1.05 'D';color:#ff6b4a">HELICOPTER</div><div style="font:700 26px/1.5 'M';color:#e9eef3;letter-spacing:.08em">BLADES ABOVE YOU</div></div>`, { position: "absolute", inset: "0" });
hudEl("name", `<div style="display:inline-block;padding:16px 28px;background:rgba(10,12,16,.8);border:2px solid #ffd166;border-radius:10px"><div style="font:800 56px/1 'D';color:#ffd166">ROCKET EXTRACTION</div><div style="font:700 28px/1.5 'M';color:#e9eef3;letter-spacing:.12em;margin-top:6px">ZVEZDA K-37-800M</div></div>`, { position: "absolute", left: "0", right: "0", top: "250px", textAlign: "center" });
hudEl("env", `<svg width="860" height="640" viewBox="0 0 860 640">
  <rect x="0" y="0" width="860" height="640" rx="18" fill="rgba(10,14,20,.82)" stroke="rgba(255,255,255,.25)"/>
  <text x="40" y="66" fill="#fff" font-family="D" font-weight="800" font-size="40">WHERE IT WORKS</text>
  <g transform="translate(130,110)"><rect id="envbox" x="0" y="0" width="0" height="420" fill="rgba(61,255,140,.22)" stroke="#3dff8c" stroke-width="3"/>
   <line x1="0" y1="420" x2="660" y2="420" stroke="#9fb0c0" stroke-width="2"/><line x1="0" y1="0" x2="0" y2="420" stroke="#9fb0c0" stroke-width="2"/>
   <text x="0" y="462" fill="#9fb0c0" font-family="M" font-size="24">0</text><text x="560" y="462" fill="#e9eef3" font-family="M" font-size="24">350 km/h</text>
   <text x="-18" y="428" fill="#9fb0c0" font-family="M" font-size="24" text-anchor="end">0</text><text x="-18" y="10" fill="#e9eef3" font-family="M" font-size="24" text-anchor="end">5 km</text>
   <text x="330" y="500" fill="#9fb0c0" font-family="M" font-size="24" text-anchor="middle">SPEED</text>
   <text x="-92" y="210" fill="#9fb0c0" font-family="M" font-size="24" transform="rotate(-90 -92 210)" text-anchor="middle">HEIGHT</text></g></svg>`, { position: "absolute", left: "110px", top: "230px" });
hudEl("alt", `<div style="font:700 26px/1 'M';color:#e9eef3;letter-spacing:.2em">HEIGHT</div><div id="altv" style="font:700 84px/1.1 'M';color:#fff"></div>`, { position: "absolute", left: "70px", top: "230px" });
hudEl("date", `<div style="display:inline-block;padding:14px 26px;background:rgba(10,12,16,.8);border-radius:10px;border:2px solid #fff"><div style="font:800 52px/1 'D';color:#fff">MARCH 2022</div><div style="font:700 26px/1.5 'M';color:#e9eef3;letter-spacing:.12em;margin-top:6px">OVER UKRAINE</div></div>`, { position: "absolute", left: "0", right: "0", top: "250px", textAlign: "center" });
hudEl("first", `<div style="font:800 64px/1.05 'D';color:#fff;text-shadow:0 4px 24px rgba(0,0,0,.6)">FIRST EVER</div><div style="font:700 30px/1.5 'M';color:#ffd166;letter-spacing:.12em">COMBAT EJECTION FROM A HELICOPTER</div>`, { position: "absolute", left: "0", right: "0", top: "250px", textAlign: "center" });
hudEl("note", `<div style="font:600 22px/1 'M';color:rgba(255,255,255,.7);letter-spacing:.1em">RECONSTRUCTION · NOT ACTUAL FOOTAGE</div>`, { position: "absolute", left: "0", right: "0", top: "1830px", textAlign: "center" });
hudEl("slow", `<div style="font:700 24px/1 'M';color:#ffd166;letter-spacing:.2em">◉ SLOW MOTION</div>`, { position: "absolute", left: "70px", top: "1500px" });
hudEl("credit", `<div style="font:600 20px/1.3 'M';color:rgba(255,255,255,.65)">Ka-52 model: Immersive3D, CC BY 4.0</div>`, { position: "absolute", left: "40px", top: "1860px" });
const $ = (id) => document.getElementById(id);

function dimLine(id, a, b, label, k, col = "#ffd166") {
  if (k <= 0) return; hudShow("dim", 1);
  const [ax, ay] = H.project(a), [bx, by] = H.project(b);
  const ex = lerp(ax, bx, out(clamp(k * 1.3)));
  const ey = lerp(ay, by, out(clamp(k * 1.3)));
  $("dimg").insertAdjacentHTML("beforeend", `<g opacity="${clamp(k * 3)}"><line x1="${ax}" y1="${ay}" x2="${ex}" y2="${ey}" stroke="${col}" stroke-width="5"/>
    <circle cx="${ax}" cy="${ay}" r="9" fill="${col}"/><circle cx="${ex}" cy="${ey}" r="9" fill="${col}"/>
    <text x="${(ax + ex) / 2}" y="${(ay + ey) / 2 - 26}" fill="#fff" font-family="D" font-weight="800" font-size="52" text-anchor="middle" style="paint-order:stroke" stroke="#000" stroke-width="8">${label}</text></g>`);
}

function dashPath(a, b, k, col = "#ffffff") {
  if (k <= 0) return; hudShow("dim", 1); const [ax, ay] = H.project(a), [bx, by] = H.project(b);
  $("dimg").insertAdjacentHTML("beforeend", `<line x1="${ax}" y1="${ay}" x2="${lerp(ax, bx, k)}" y2="${lerp(ay, by, k)}" stroke="${col}" stroke-width="5" stroke-dasharray="18 14"/>`);
}

function arrow(a, b, k, col = "#3dff8c") {
  if (k <= 0) return; hudShow("dim", 1); const [ax, ay] = H.project(a), [bx0, by0] = H.project(b); const bx = lerp(ax, bx0, k), by = lerp(ay, by0, k);
  const an = Math.atan2(by - ay, bx - ax), h = 26;
  $("dimg").insertAdjacentHTML("beforeend", `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="${col}" stroke-width="7" stroke-linecap="round"/>
    <path d="M${bx},${by} L${bx - h * Math.cos(an - 0.45)},${by - h * Math.sin(an - 0.45)} L${bx - h * Math.cos(an + 0.45)},${by - h * Math.sin(an + 0.45)} Z" fill="${col}"/>`);
}
function torqueArrow(color) { const g = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.07, 10, 64, Math.PI * 1.4), m); arc.rotation.x = Math.PI / 2; g.add(arc);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 16), m); tip.position.set(1.6 * Math.cos(Math.PI * 1.4), 0, -1.6 * Math.sin(Math.PI * 1.4)); tip.rotation.set(0, -Math.PI * 1.4, Math.PI / 2); tip.rotateZ(Math.PI); g.add(tip);
  g.mat = m; g.visible = false; K.root.add(g); return g; }
const tqL = torqueArrow(0x3dff8c), tqU = torqueArrow(0xffd166);
tqL.position.y = R.lower.y + 0.35; tqU.position.y = R.upper.y + 0.35; tqU.scale.x = -1;

function reset(t) {
  smoke.reset(); for (let i = 0; i < gUsed; i++) glows[i].visible = false; gUsed = 0;
  $("dimg").innerHTML = "";
  K.root.position.set(0, 0, 0); K.root.rotation.set(0, 0, 0); K.root.visible = true; K.xray(0);
  for (const lv of ["lower", "upper"]) { const r = R[lv]; r.group.visible = true; r.group.rotation.set(0, 0, 0); r.disc.material.opacity = 0; r.disc.visible = true;
    for (const b of r.blades) { b.position.set(0, 0, 0); b.quaternion.identity(); b.visible = true; if (b.children[0].userData.solid) b.children[0].material = b.children[0].userData.solid; } }
  placed[0] = placed[1] = false;
  for (const m of K.canopy) { m.position.copy(m.userData.home); m.rotation.set(0, 0, 0); m.visible = true; }
  slab.material.opacity = 0; tqL.visible = tqU.visible = false; crewLight.intensity = 0;
  for (const c of crew) { c.S.visible = true; c.S.position.copy(c.home); c.S.rotation.set(0, Math.PI / 2, 0); c.Rk.visible = false; c.C.visible = false; c.P.root.visible = true; }
  H.bloom.strength = 0.32; H.grade.uniforms.uVig.value = 0.32;
}

function spin(t, k = 1, blur = 0.35) { rotorAng.lower = t * DISP * k; rotorAng.upper = -t * DISP * k;
  R.lower.group.rotation.y = rotorAng.lower; R.upper.group.rotation.y = rotorAng.upper;
  R.lower.disc.material.opacity = blur * k; R.upper.disc.material.opacity = blur * k; }

const placed = [false, false];
function placeCrew(i, tau = -1, diverge = 0) {
  const c = crew[i]; placed[i] = true; K.root.updateMatrixWorld(true);
  const W = (p) => p.clone().applyMatrix4(K.root.matrixWorld);
  const rq = K.root.getWorldQuaternion(new THREE.Quaternion());
  if (tau < TR) { c.P.root.position.copy(W(c.home.clone().add(V(-0.02, -0.95, 0)))); c.P.root.quaternion.copy(rq).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0))); c.P.sit(1); return null; }
  const e = extract(i, tau, diverge);
  const lean = Math.atan2(e.dir.z, e.dir.y);
  c.P.root.position.copy(W(e.pilotPos.clone().add(V(-0.02, -0.95, 0))));
  c.P.root.quaternion.copy(rq).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, Math.PI / 2, 0)));
  const relax = clamp(e.pS / 6); c.P.sit(lerp(1, 0.55, relax), { "Bip01 L UpperArm": [0.4 * relax, 0, 0.5 * relax], "Bip01 R UpperArm": [0.4 * relax, 0, -0.5 * relax] });
  c.S.position.copy(e.pilotPos); c.S.visible = !e.released;
  c.Rk.visible = e.t1 > -0.05 && !(e.released && e.t1 > 2.5);
  c.Rk.position.copy(W(e.rocketPos)); c.Rk.quaternion.copy(rq).multiply(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), e.dir));
  c.Rk.userData.flame.visible = c.Rk.userData.core.visible = e.burning;
  if (e.burning) { c.Rk.userData.flame.scale.set(1, 0.8 + 0.4 * rnd(Math.floor(e.t1 * 60)), 1); glowAt(W(e.rocketPos).add(V(0, -0.8, 0)), 1.1, 0.9); }
  if (e.t1 > 0) trail((b) => { const ee = extract(i, b + TR, diverge); return W(ee.rocketPos.clone().addScaledVector(ee.dir, -0.75)); }, Math.max(0, e.t1 - 2.2), Math.min(e.t1, 0.85), { dt: 0.0045, life: 2.2, size0: 0.3, grow: 0.9, seed: 40 + i * 100, a0: 0.28 });
  c.C.visible = e.chuteF > 0.01;
  if (c.C.visible) { c.C.position.copy(W(e.pilotPos.clone().add(V(0, 0.55, 0)))); c.C.quaternion.copy(rq); c.C.set(e.chuteF, tau); }
  return e;
}

const cableGeo = new THREE.BufferGeometry(); cableGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
const cables = new THREE.LineSegments(cableGeo, new THREE.LineBasicMaterial({ color: 0xf2f2ea })); scene.add(cables);
function setCables(es) { const a = cableGeo.attributes.position.array; a.fill(0); let n = 0;
  es.forEach((e, i) => { if (!e || e.released || e.t1 < 0) return; const c = crew[i]; const top = c.Rk.position.clone().addScaledVector(V(0, 1, 0).applyQuaternion(c.Rk.quaternion), -0.45);
    const sh = c.P.root.position.clone().add(V(0, 1.45, 0)); a.set([top.x, top.y, top.z, sh.x, sh.y, sh.z], n * 6); n++; });
  cableGeo.attributes.position.needsUpdate = true; cableGeo.setDrawRange(0, n * 2); cables.visible = n > 0; }

function bladesOff(tau, frozenAt, spinAfter = 0) {
  R.lower.group.rotation.y = frozenAt * DISP; R.upper.group.rotation.y = -frozenAt * DISP;
  R.lower.disc.material.opacity = R.upper.disc.material.opacity = 0;
  if (tau <= 0) return;
  for (const [lv, sgn] of [["lower", 1], ["upper", -1]]) for (const b of R[lv].blades) bladeFly(b, sgn, tau);
}

function bladePaths(tau, k) { if (tau <= 0 || k <= 0) return; hudShow("dim", 1); K.root.updateMatrixWorld(true);
  for (const [lv, sgn] of [["lower", 1], ["upper", -1]]) for (const b of R[lv].blades) { const c = b.userData.cg, w = OMEGA * sgn, v = V(c.z, 0, -c.x).multiplyScalar(w); let dd = "";
    for (let i = 0; i <= 24; i++) { const x = (tau * i) / 24, f = (1 - Math.exp(-0.35 * x)) / 0.35; const p = c.clone().addScaledVector(v, f).add(V(0, 1.5 * x - 0.5 * G * x * x, 0)).applyMatrix4(R[lv].group.matrixWorld);
      const [px, py] = H.project(p); dd += (i ? "L" : "M") + px.toFixed(1) + "," + py.toFixed(1); }
    $("dimg").insertAdjacentHTML("beforeend", `<path d="${dd}" fill="none" stroke="${sgn > 0 ? "#3dff8c" : "#ffd166"}" stroke-width="4" stroke-dasharray="14 10" opacity="${k}"/>`); } }

function roots() { K.root.updateMatrixWorld(true); const out = []; for (const lv of ["lower", "upper"]) for (const b of R[lv].blades) { const c = b.userData.cg.clone(); c.setLength(0.85); c.y = R[lv].y; out.push(c.applyMatrix4(R[lv].group.matrixWorld)); } return out; }

const cabinC = V(2.6, 2.1, -0.12);
function canopyOff(tau) { if (tau <= 0) return; for (let j = 0; j < K.canopy.length; j++) { const m = K.canopy[j], h = m.userData.home;
  const d = h.clone().sub(cabinC).setY(0.0).normalize().add(V(0, 1.4, 0)).normalize(); const sp = 11 + 3 * rnd(j);
  const f = (1 - Math.exp(-0.4 * tau)) / 0.4; m.position.copy(h).addScaledVector(d, sp * f).add(V(0, -0.5 * G * tau * tau, 0)); m.rotation.set(tau * 6 * (rnd(j) - 0.5), tau * 4 * (rnd(j + 3) - 0.5), tau * 7 * (rnd(j + 7) - 0.5)); } }

const W0 = (x, y, z) => V(x, y, z);
const SHOTS = {
  l1(t, s, d) {
    setWorld("out"); spin(t); K.root.position.y = 0;
    const k = prog(s, 0.6, d - 0.6); const rise = smooth(k) * 0.92;
    const c = crew[0]; placeCrew(1); placeCrew(0);
    c.P.root.position.y += rise; c.S.position.y = c.home.y + rise; c.P.sit(1);
    const frz = k >= 1;
    if (frz) { R.lower.group.rotation.y = (at("l1") + d - 0.6) * DISP; R.upper.group.rotation.y = -(at("l1") + d - 0.6) * DISP; slab.material.opacity = 0.35 + 0.1 * Math.sin(t * 20); }
    hudShow("whatif", win(s, 0.2, d + 0.2));
    if (frz) { hudShow("x", clamp((s - (d - 0.6)) / 0.15)); flash(t, at("l1") + d - 0.6, 0.35, 4, "#ff3b30"); }
    move(t, at("l1"), end("l1"), [W0(9, 3.6, 9.5), W0(1.8, 3.0, -0.2), 40], [W0(7.2, 3.3, 7.4), W0(2.0, 3.1, -0.2), 40]);
    hudShow("credit", 1);
  },
  l2(t, s, d) {
    setWorld("out"); spin(t);
    K.root.position.x = lerp(-30, 30, s / d) ; K.root.rotation.z = -0.12;
    look(V(-6, -2.5, 34), K.root.position.clone().add(V(0, 2.2, 0)), 38);
  },
  l3(t, s, d) {
    setWorld("out"); spin(t); K.root.rotation.z = -0.06; placeCrew(0); placeCrew(1);
    move(t, at("l3"), end("l3"), [W0(10, 3.4, 7), W0(2.4, 2.4, -0.1), 34], [W0(4.6, 2.6, 2.0), W0(2.3, 2.05, -0.12), 34]);
    callout("crewL", t, at("l3") + d * 0.45, end("l3"), crew[0].P.root.position.clone().add(V(0, 1.4, 0)), 300, 900);
    callout("crewR", t, at("l3") + d * 0.55, end("l3"), crew[1].P.root.position.clone().add(V(0, 1.4, 0)), 780, 1060);
  },
  l4(t, s, d) {
    setWorld("out"); placeCrew(0); placeCrew(1);
    const t0 = at("l4") + 1.1, tau = Math.max(0, (t - t0) * 0.16);
    const rew = prog(s, d - 0.9, d - 0.1), tauR = tau * (1 - smooth(rew));
    if (t < t0) spin(t); else bladesOff(tauR, t0);
    if (t >= t0 && rew < 0.05) roots().forEach((p, j) => burst(p, tau * 6, { n: 6, speed: 2, size: 0.22, seed: j * 20, flashSize: 0.9 }));
    hudShow("slow", win(s, 1.2, d - 0.9));
    if (rew > 0) flash(t, at("l4") + d - 0.5, 0.25, 3, "#cfe3ff");
    move(t, at("l4"), end("l4"), [W0(-14, 9, 17), W0(0, 3.2, 0), 40], [W0(-17, 12, 20), W0(0, 3.5, 0), 42]);
  },
  l5(t, s, d) {
    setWorld("out"); spin(t); K.root.rotation.z = -0.05;
    const a = lerp(-0.35, 0.35, ease(s / d));
    look(V(Math.sin(a) * 17 + 2, 1.5, Math.cos(a) * 17), V(0.8, 2.4, 0), 36);
    hudShow("tag", win(s, 0.1, d + 0.6));
  },
  l6(t, s, d) {
    setWorld("out"); spin(t, 0.55, 0.15); placeCrew(0); placeCrew(1);
    move(t, at("l6"), end("l6"), [W0(-12, 1.4, 9), W0(-3, 2.2, 0), 36], [W0(-6.5, 6.2, 11), W0(-0.5, 3.6, 0), 38]);
    callout("notail", t, at("l6") + 0.2, at("l6") + d * 0.45, W0(-6.6, 2.4, 0), 300, 1100);
    callout("mast", t, at("l6") + d * 0.5, end("l6") + 0.2, W0(0, 3.9, 0), 700, 820);
    tqL.visible = tqU.visible = s > d * 0.5; tqL.mat.opacity = tqU.mat.opacity = clamp((s - d * 0.5) / 0.4);
    tqL.rotation.y = rotorAng.lower; tqU.rotation.y = rotorAng.upper;
  },
  l6b(t, s, d) {
    setWorld("lab"); spin(t, 0.55, 0.12); K.xray(1); placeCrew(0); placeCrew(1);
    tqL.visible = tqU.visible = true; tqL.mat.opacity = tqU.mat.opacity = 1; tqL.rotation.y = rotorAng.lower; tqU.rotation.y = rotorAng.upper;
    const net = prog(s, d * 0.45, d * 0.65);
    tqL.scale.setScalar(lerp(1, 0.001, net)); tqU.scale.set(-lerp(1, 0.001, net), lerp(1, 0.001, net), lerp(1, 0.001, net));
    move(t, at("l6b"), end("l6b"), [W0(-9, 7, 12), W0(-0.5, 2.8, 0), 38], [W0(-12, 9, 14), W0(-1, 2.4, 0), 40]);
    hudShow("seq", win(s, d * 0.62, d + 0.3)); $("seqv").innerHTML = `TWIST <span style="color:#3dff8c">↺</span> + <span style="color:#ffd166">↻</span> = <span style="color:#fff">0</span><br><span style="font:700 26px 'M';letter-spacing:.1em;color:#9fb0c0">NO TAIL ROTOR NEEDED</span>`;
  },
  l7(t, s, d) {
    setWorld("out"); placeCrew(0); placeCrew(1); spin(at("l7"), 1, 0);
    const n = Math.min(6, Math.floor(prog(s, 0.1, d - 0.2) * 6.99));
    let j = 0; for (const lv of ["lower", "upper"]) for (const b of R[lv].blades) { const m = b.children[0]; m.material = j < n ? hiMat : m.userData.solid ?? m.material; j++; }
    hudShow("count", 1); $("cnt").textContent = n;
    look(W0(-3, 15, 9), W0(0, 3.6, 0), 52);
  },
  l8(t, s, d) {
    setWorld("out"); placeCrew(0); placeCrew(1); spin(at("l7"), 1, 0);
    const b = R.upper.blades[0]; const dir = b.userData.cg.clone().setY(0).normalize().applyAxisAngle(V(0, 1, 0), R.upper.group.rotation.y);
    const a = W0(0, R.upper.y + 0.3, 0), tip = dir.clone().multiplyScalar(7.25).setY(R.upper.y + 0.3);
    look(W0(-2, 14, 7).add(dir.clone().multiplyScalar(3.6)), dir.clone().multiplyScalar(3.6).setY(R.upper.y), 50);
    dimLine("r", a, tip, "23.8 FT · 7.25 M", prog(s, 0.2, 1.2));
  },
  l9(t, s, d) {
    SHOTS.l8(t, d, d);
    const b = R.upper.blades[0]; const dir = b.userData.cg.clone().setY(0).normalize().applyAxisAngle(V(0, 1, 0), R.upper.group.rotation.y);
    const perp = V(-dir.z, 0, dir.x).multiplyScalar(-1.1);
    const a = W0(0, R.upper.y + 0.3, 0).add(perp), tip = dir.clone().multiplyScalar(5.9).setY(R.upper.y + 0.3).add(perp);
    dimLine("p", a, tip, "PICKUP 19.3 FT", prog(s, 0.2, 1.0), "#9fd3ff");
  },
  l10(t, s, d) {
    setWorld("lab"); K.xray(1); spin(t, 0.8, 0.0); placeCrew(0); placeCrew(1);
    slab.material.opacity = 0.07 * prog(s, 0.4, 1.2) + 0.015 * Math.sin(t * 9);
    move(t, at("l10"), end("l10"), [W0(2.2, 3.0, 13), W0(1.2, 2.9, -0.1), 32], [W0(2.2, 3.1, 11.5), W0(1.4, 2.9, -0.1), 32]);
    callout("disc", t, at("l10") + 0.6, end("l10") + 0.3, W0(-1.5, R.lower.y, 0.2), 700, 700);
  },
  l11(t, s, d) {
    SHOTS.l10(t, d, d);
    for (const c of crew) { const hp = c.P.root.position.clone().add(V(0, 1.55, 0)); dashPath(hp, hp.clone().add(V(0, 3.2, 0)), prog(s, 0.2, 1.2)); }
    if (s > 1.2) { slab.material.opacity = 0.2 + 0.06 * Math.sin(t * 16); hudShow("x", clamp((s - 1.2) / 0.2), { left: "390px", top: "620px" }); }
  },
  l11b(t, s, d) { split(t, s, d, "split2"); },
  l12(t, s, d) {
    setWorld("lab"); K.xray(1); spin(t, 0.8, 0.1); placeCrew(0); placeCrew(1);
    const pull = smooth(prog(s, d * 0.35, d * 0.7)), reach = smooth(prog(s, 0, d * 0.35));
    for (const c of crew) { c.S.userData.handle.position.y = 0.02 + 0.1 * pull; c.S.userData.handle.rotation.x = -0.5 * pull;
      rot(c.P, "Bip01 L UpperArm", 0.5 * reach + 0.25 * pull, 0, 0.3 * reach); rot(c.P, "Bip01 R UpperArm", 0.5 * reach + 0.25 * pull, 0, -0.3 * reach);
      rot(c.P, "Bip01 L Forearm", -0.6 * reach - 0.4 * pull, 0, 0); rot(c.P, "Bip01 R Forearm", -0.6 * reach - 0.4 * pull, 0, 0); c.P.dress(); }
    callout("handle", t, at("l12") + 0.2, end("l12"), crew[1].S.userData.handle.getWorldPosition(V()), 760, 1180);
    move(t, at("l12"), end("l12"), [W0(5.0, 1.9, 2.2), W0(2.6, 1.6, 0.1), 32], [W0(4.4, 1.8, 1.8), W0(2.6, 1.6, 0.1), 30]);
  },
  l13(t, s, d) { ejectLab(t, s, d, { from: "l13", slow: 0.012, cam: "root" }); },
  l14(t, s, d) { ejectLab(t, s, d, { from: "l13", slow: 0.012, cam: "top" }); },
  l14b(t, s, d) { ejectLab(t, s, d, { from: "l14b", slow: 0.012, cam: "top2", arrows: true }); },
  l16(t, s, d) { ejectLab(t, s, d, { from: "l16", slow: 0.12, cam: "canopy", start: TC - 0.08 }); },
  l17(t, s, d) { ejectLab(t, s, d, { from: "l17", slow: 0.14, cam: "rocket", start: TR - 0.1, only: 0 }); },
  l18(t, s, d) { split(t, s, d, "split"); },
  l19(t, s, d) { ejectLab(t, s, d, { from: "l17", slow: 0.14, cam: "rocketWide", start: TR - 0.1, only: 0 }); hudShow("name", win(s, 0.1, d + 0.4)); },
  l20(t, s, d) { ejectLab(t, s, d, { from: "l20", slow: 0.45, cam: "chute", start: TR + 0.7, only: 0 }); },
  l21(t, s, d) {
    setWorld("lab"); K.xray(1); spin(t, 0.6, 0.1); placeCrew(0); placeCrew(1);
    move(t, at("l21"), end("l21"), [W0(8.5, 2.5, 0.0), W0(2.5, 2.05, -0.12), 26], [W0(6.6, 2.35, 0.0), W0(2.5, 2.0, -0.12), 26]);
    callout("crewL", t, at("l21") + 0.4, end("l21"), crew[0].P.root.position.clone().add(V(0, 1.2, 0)), 250, 1500);
    callout("crewR", t, at("l21") + 0.6, end("l21"), crew[1].P.root.position.clone().add(V(0, 1.2, 0)), 800, 1500);
  },
  l22(t, s, d) {
    setWorld("lab"); K.xray(1); bladesOff(5, at("l22")); for (const lv of ["lower", "upper"]) for (const b of R[lv].blades) b.visible = false;
    for (const m of K.canopy) m.visible = false;
    const tau = TR + 1.9 + s * 0.45; const es = [placeCrew(0, tau, 0), placeCrew(1, tau, 0)]; setCables(es);
    const tang = smooth(prog(s, d * 0.45, d * 0.9));
    for (const c of crew) { c.C.position.z += -c.side * 0.9 * tang; c.C.rotation.x = -c.side * 0.25 * tang; c.C.traverse((o) => o.isMesh && o.material.color && o.material.color.setRGB(1, lerp(1, 0.35, tang), lerp(1, 0.3, tang))); }
    hudShow("whatif", win(s, 0.1, d + 0.2));
    { const y = K.root.localToWorld(extract(0, tau).pilotPos.clone()).y; look(W0(24, y + 2, 0), W0(2.4, y + 3.5, -0.1), 40); }
  },
  l23(t, s, d) {
    setWorld("lab"); K.xray(1); bladesOff(5, at("l23")); for (const lv of ["lower", "upper"]) for (const b of R[lv].blades) b.visible = false;
    for (const m of K.canopy) m.visible = false;
    for (const c of crew) c.C.traverse((o) => o.isMesh && o.material.color && o.material.color.setRGB(1, 1, 1));
    const tau = TR - 0.05 + s * 0.62; const es = [placeCrew(0, tau, 22 * D), placeCrew(1, tau, 22 * D)]; setCables(es);
    { const y = Math.max(4, K.root.localToWorld(extract(0, tau, 22 * D).pilotPos.clone()).y); look(W0(30, y * 0.6 + 2, 0), W0(2.4, y * 0.6 + 1, -0.1), 44); }
    for (const c of crew) { const hp = K.root.localToWorld(c.home.clone()); dashPath(hp.clone().add(V(0, 1.6, 0)), hp.clone().add(V(0, 1.6 + 14, c.side * 14 * Math.tan(22 * D))), prog(s, 0, 0.8), "#3dff8c"); }
  },
  l23b(t, s, d) {
    setWorld("lab"); K.xray(0.6); spin(t, 0.4, 0.12); placeCrew(0); placeCrew(1);
    look(V(Math.sin(t * 0.1) * 18 + 4, 7, Math.cos(t * 0.1) * 18), W0(0, 2.2, 0), 36);
    hudShow("env", win(s, 0.1, d + 0.3)); $("envbox").setAttribute("width", 600 * ease(prog(s, 0.4, 1.6)));
  },
  l24(t, s, d) {
    setWorld("out"); spin(t);
    const th = d - 1.4, hit = s - th;
    const tail = W0(-6.4, 2.2, 0);
    const mStart = V(-60, -ALT, 160), mp = (x) => mStart.clone().lerp(tail, clamp(x));
    if (s > th - 2.4 && hit < 0) { const k = (s - (th - 2.4)) / 2.4; trail((b) => mp(b), 0, k, { dt: 0.012, life: 4, size0: 0.6, grow: 2.2, seed: 7, a0: 0.8 }); glowAt(mp(k), 2.2, 1); }
    if (hit > 0) { trail((b) => mp(b), 0, 1, { dt: 0.012, life: 4, size0: 0.6, grow: 2.2, seed: 7, a0: 0.8 * (1 - hit / 3) }); burst(tail, hit, { n: 24, speed: 9, size: 1.2, life: 3, seed: 5, flashSize: 9, c: 0x5a5651 }); flash(t, at("l24") + th, 0.5, 3); }
    K.root.rotation.z = hit > 0 ? 0.15 * smooth(clamp(hit / 1.2)) : -0.08; K.root.rotation.x = hit > 0 ? 0.08 * Math.sin(hit * 9) * Math.exp(-hit) : 0;
    hudShow("date", win(s, 0.2, th - 0.2)); hudShow("note", 1);
    move(t, at("l24"), end("l24"), [W0(-26, -6, 30), W0(-1, 1.5, 0), 36], [W0(-30, -10, 34), W0(-2, 1.0, 0), 34]);
  },
  l25(t, s, d) {
    setWorld("out"); spin(t, 0.9);
    const fall = s / d; K.root.rotation.z = 0.15 + 0.45 * smooth(fall); K.root.position.y = -0.9 * s * s; K.root.position.x = -1.2 * s;
    trail((b) => V(-6.4 - 1.2 * b, 2.2 - 0.9 * b * b, 0), 0, s, { dt: 0.05, life: 5, size0: 1, grow: 1.6, seed: 9, c: 0x4f4b47, a0: 0.7 });
    hudShow("alt", 1); $("altv").textContent = `${Math.round(100 + K.root.position.y)} M · ${Math.round((100 + K.root.position.y) * 3.281)} FT`;
    hudShow("note", 1);
    { const tg = K.root.position.clone().add(V(0, 2, 0)); look(tg.clone().add(V(-10, -6, 34)), tg, 38); }
  },
  l26(t, s, d) {
    setWorld("out"); const t0 = at("l26") + 0.25, tau = Math.max(0, (t - t0) * 0.5);
    const s25 = at("l26") - at("l25"); K.root.rotation.z = 0.6 + 0.08 * s; K.root.position.set(-1.2 * (s25 + s), -0.9 * (s25 + s) ** 2 * 0.5, 0); K.root.updateMatrixWorld(true);
    if (tau <= 0) spin(t, 0.9); else { bladesOff(tau, t0); roots().forEach((p, j) => burst(p, tau, { n: 5, speed: 2, size: 0.25, seed: j * 7, flashSize: 0.9 })); }
    canopyOff(tau - TC);
    const es = [placeCrew(0, tau, 22 * D), placeCrew(1, tau, 22 * D)]; setCables(es);
    hudShow("timer", 1); $("tmr").textContent = `${tau.toFixed(2)} S`; hudShow("slow", tau > 0 ? 1 : 0); hudShow("note", 1);
    { const mid = es[0] ? crew[0].P.root.position.clone().lerp(crew[1].P.root.position, 0.5) : K.root.position.clone().add(V(1, 3, 0)); const tg = K.root.position.clone().add(V(1, 3, 0)).lerp(mid, 0.55); look(tg.clone().add(V(-14, 2, 46)), tg, 46); }
  },
  l27(t, s, d) {
    setWorld("out"); K.root.visible = false; for (const c of crew) { c.S.visible = false; }
    const tau = TR + 3.2 + (t - at("l27")) * 0.8; K.root.position.set(-30, -ALT + 1, 40); K.root.updateMatrixWorld(true);
    placeCrew(0, tau, 22 * D); placeCrew(1, tau, 22 * D); setCables([null, null]);
    trail((b) => V(-90 + b * 0.3, -ALT + 1, -20), 0, 30 + s, { dt: 0.25, life: 18, size0: 3, grow: 3.5, seed: 3, c: 0x55514c, a0: 0.55, rise: 2.2 });
    hudShow("first", win(s, 0.3, d + 0.4));
    { const mid = crew[0].C.position.clone().lerp(crew[1].C.position, 0.5); const k = ease(s / d); look(mid.clone().add(V(lerp(8, 20, k), lerp(-6, 0, k), lerp(52, 62, k))), mid.clone().add(V(0, -2, 0)), 46); }
  },
  l28(t, s, d) {
    setWorld("out"); const t0 = at("l28") + 0.3, tau = Math.max(0, (t - t0) * 0.22);
    if (tau <= 0) spin(t); else bladesOff(tau, t0);
    canopyOff(tau - TC); const es = [placeCrew(0, tau, 0), placeCrew(1, tau, 0)]; setCables(es);
    if (tau > 0) roots().forEach((p, j) => burst(p, tau * 3, { n: 5, speed: 2, size: 0.22, seed: j * 11, flashSize: 0.9 }));
    move(t, at("l28"), end("l28"), [W0(-0.8, 4.2, 6.2), W0(2.3, 3.0, -0.2), 40], [W0(-4, 8, 12), W0(2.3, 6.5, -0.2), 44]);
  },
  end(t, s, d) { SHOTS.l28(t, s + (end("l28") - at("l28")), d); },
};
const hiMat = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffa400, emissiveIntensity: 0.6, roughness: 0.4 });


function ejectLab(t, s, d, o) {
  setWorld("lab"); K.xray(1);
  const t0 = at(o.from) + (o.lead ?? 0.5);
  const tau = (o.start ?? 0) + Math.max(0, (t - t0) * o.slow);
  const tauB = tau - TB;
  if (t < t0 && !o.start) spin(t, 0.9, 0.2); else bladesOff(tauB, Math.min(t, t0));
  if (tauB > 0 && tauB < 1.5) roots().forEach((p, j) => burst(p, tauB, { n: 7, speed: 1.8, size: 0.16, seed: j * 31, flashSize: 0.7, life: 1.3 }));
  if (o.start) for (const lv of ["lower", "upper"]) for (const b of R[lv].blades) b.visible = tau < 1.6;
  canopyOff(tau - TC);
  if (tau - TC > 0 && tau - TC < 0.2) for (const m of K.canopy) glowAt(m.getWorldPosition(V()), 0.6, 1 - (tau - TC) / 0.2);
  const es = [placeCrew(0, tau, 0), placeCrew(1, o.only === 0 ? Math.min(tau, TR - 0.01) : tau, 0)]; setCables(es);
  hudShow("slow", tau > 0.001 ? 1 : 0);
  hudShow("timer", 1); $("tmr").textContent = `${Math.max(0, tau).toFixed(3)} S`;
  const C = o.cam;
  if (C === "root") { move(t, at(o.from), end(o.from), [W0(-5, 6.5, 8), W0(0, 3.8, 0), 40], [W0(-6.5, 7.5, 10), W0(0, 3.8, 0), 44]); callout("root", t, at(o.from) + 0.1, t0 + 0.2, roots()[0], 300, 780); }
  if (C === "top") look(W0(0.01, 62, 5), W0(0, 3, 0), 52);
  if (C === "top2") { look(W0(0.01, 34, 3), W0(0, 3, 0), 50);
    if (o.arrows && tauB > 0) for (const [lv, sgn] of [["lower", 1], ["upper", -1]]) for (const b of R[lv].blades) { const c = b.userData.cg.clone().applyMatrix4(R[lv].group.matrixWorld);
      const cl = b.userData.cg; const v = V(cl.z, 0, -cl.x).multiplyScalar(sgn).normalize().multiplyScalar(4.5).applyQuaternion(R[lv].group.quaternion);
      arrow(c, c.clone().add(v), prog(s, 0.3, 1.2), sgn > 0 ? "#3dff8c" : "#ffd166"); } }
  if (C === "canopy") { move(t, at(o.from), end(o.from), [W0(6.5, 4.5, 6), W0(2.5, 2.4, -0.1), 38], [W0(8, 6.5, 7.5), W0(2.5, 3.2, -0.1), 42]); callout("cord", t, at(o.from) + 0.1, t0 + 0.1, K.canopy[0].userData.home.clone(), 300, 760); }
  if (C === "rocket") { const e = extract(0, tau); move(t, at(o.from), end(o.from), [W0(6, 3.5, 5), W0(2.2, 2.8, -0.3), 40], [W0(9, 8, 8), W0(2.2, 2.4 + Math.min(8, e.pS), -0.3), 44]);
    callout("rkt", t, at(o.from) + 0.1, end(o.from), crew[0].Rk.visible ? crew[0].Rk.position : K.root.localToWorld(crew[0].home.clone().add(V(-0.33, 0.9, 0))), 300, 700);
    callout("cable", t, t0 + 0.8, end(o.from), crew[0].P.root.position.clone().add(V(0, 2.2, 0)), 780, 1050); }
  if (C === "top" || C === "top2") bladePaths(tauB, prog(s, 0, 0.6));
  if (C === "rocketWide") look(W0(16, 9, 12), W0(2.2, 7, -0.2), 44);
  if (C === "chute") { const e = extract(0, tau); const p = K.root.localToWorld(e.pilotPos.clone()); look(p.clone().add(V(12, 1, 9)), p.clone().add(V(0, 2.5, 0)), 44);
    callout("pack", t, at(o.from) + 0.1, at(o.from) + 1.4, p.clone().add(V(0, 1.2, 0)), 760, 1080); }
}

let splitMode = null;
function split(t, s, d, hud) {
  setWorld("lab"); K.xray(1); placeCrew(0); placeCrew(1);
  splitMode = { t, s, d, hud };
  hudShow(hud, win(s, 0.05, d + 0.3));
}
const jetSeat = seat(); const jetPilot = await pilot(); scene.add(jetSeat, jetPilot.root); jetSeat.visible = jetPilot.root.visible = false;
const origRender = H.comp.render.bind(H.comp);
H.comp.render = () => {
  if (!splitMode) return origRender();
  const { s, d, hud } = splitMode; const r = H.r; const W2 = H.r.domElement.width / 2, HH = H.r.domElement.height;
  jetSeat.visible = jetPilot.root.visible = false; K.root.visible = true;
  const tauR = hud === "split" ? TR - 0.05 + Math.max(0, s - 0.6) * 0.35 : -1;
  if (hud === "split") { bladesOff(4, 0); for (const lv of ["lower", "upper"]) for (const b of R[lv].blades) b.visible = false; for (const m of K.canopy) m.visible = false; const es = [placeCrew(0, tauR), placeCrew(1, -1)]; setCables(es); }
  else { spin(splitMode.t, 0.8, 0.1); slab.material.opacity = 0.25 + 0.1 * Math.sin(splitMode.t * 9); }
  look(V(11, 5, 13), V(1.5, hud === "split" ? 4.2 : 3, 0), 46);
  H.cam.aspect = (W2) / HH; H.cam.updateProjectionMatrix();
  r.setScissorTest(true); r.setViewport(W2, 0, W2, HH); r.setScissor(W2, 0, W2, HH); r.render(scene, H.cam);
  K.root.visible = false; slab.material.opacity = 0; smoke.reset(); for (const c of crew) { c.P.root.visible = false; c.Rk.visible = false; c.C.visible = false; c.S.visible = false; } cables.visible = false;
  jetSeat.visible = jetPilot.root.visible = true;
  const up = (hud === "split" ? Math.max(0, s - 0.6) : Math.max(0, s - 1.2)) * 0.12;
  const h = up > 0 ? 0.5 * 140 * Math.min(up, 0.25) ** 2 + 35 * Math.max(0, up - 0.25) : 0;
  jetSeat.position.set(0, 1 + h, 0); jetSeat.rotation.set(0, 0, 0); jetPilot.root.position.set(0, 1 + h - 0.95, 0.02); jetPilot.root.rotation.set(0, 0, 0); jetPilot.sit(1);
  if (up > 0) { trail((b) => V(0, 1 + (b < 0.25 ? 0.5 * 140 * b * b : 0.5 * 140 * 0.0625 + 35 * (b - 0.25)) - 0.3, 0), 0, Math.min(up, 1.2), { dt: 0.01, life: 1.5, size0: 0.3, grow: 1.0, seed: 77, a0: 0.4 }); glowAt(V(0, 1 + h - 0.35, 0), 1.0, up < 0.25 ? 1 : 0); }
  look(V(7, 3.5 + h, 11), V(0, 3.2 + h, 0), 46);
  r.setViewport(0, 0, W2, HH); r.setScissor(0, 0, W2, HH); r.render(scene, H.cam);
  r.setScissorTest(false); r.setViewport(0, 0, W2 * 2, HH); H.cam.aspect = (W2 * 2) / HH; H.cam.updateProjectionMatrix();
  jetSeat.visible = jetPilot.root.visible = false;
};
for (const lv of ["lower", "upper"]) for (const b of R[lv].blades) b.children[0].userData.solid = b.children[0].material;

const KEYS = H.LINES.lines.map((l) => l.key);
H.frame("", async (t) => {
  splitMode = null; reset(t);
  let key = KEYS[0]; for (const k of KEYS) if (t >= at(k) - 0.12) key = k;
  const s = t - at(key), d = end(key) - at(key) + (H.LINES.lines[KEYS.indexOf(key) + 1] ? at(KEYS[KEYS.indexOf(key) + 1]) - end(key) : 0);
  (SHOTS[key] || SHOTS.l28)(t, s, d);
  for (let i = 0; i < 2; i++) if (!placed[i]) placeCrew(i);
  K.root.updateMatrixWorld(true);
  if (!["l22", "l23", "l26", "l27", "l28", "end"].includes(key) && !splitMode) setCables([null, null]);
  for (const c of OUT.children) if (c.isSprite) c.material.rotation = 0;
});
await H.ready();
