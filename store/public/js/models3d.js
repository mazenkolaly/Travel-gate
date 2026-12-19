/* Travelgate – 3D models of Station A and Station B.
   Each part: name, info (what it does), obj (Three.js object),
   explode [x,y,z] (where it moves when the device is taken apart),
   delay 0..1 (order of coming apart), shell (outer panel: fades in X-ray mode). */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// ---------- materials ----------
function materials() {
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const P = (o) => new THREE.MeshPhysicalMaterial(o);
  return {
    white: P({ color: 0xf1f4f7, roughness: 0.28, metalness: 0.02, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    panel: P({ color: 0x3b4553, roughness: 0.42, metalness: 0.25, clearcoat: 0.3 }),
    black: P({ color: 0x0f141b, roughness: 0.2, metalness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
    steel: S({ color: 0xc8d0d8, roughness: 0.22, metalness: 0.95 }),
    brushed: S({ color: 0xb7c0ca, roughness: 0.38, metalness: 0.9 }),
    steelDark: S({ color: 0x77828f, roughness: 0.4, metalness: 0.8 }),
    frame: S({ color: 0x9aa5b2, roughness: 0.35, metalness: 0.85 }),
    pc: S({ color: 0x252b33, roughness: 0.45, metalness: 0.4 }),
    fins: S({ color: 0x5b6573, roughness: 0.35, metalness: 0.8 }),
    psu: S({ color: 0xb4bcc6, roughness: 0.35, metalness: 0.85 }),
    switchBlue: S({ color: 0x1c3d6e, roughness: 0.45, metalness: 0.3 }),
    port: S({ color: 0x07090c, roughness: 0.6 }),
    printer: S({ color: 0x4a5260, roughness: 0.5, metalness: 0.2 }),
    paper: S({ color: 0xffffff, roughness: 0.8 }),
    tag: S({ color: 0xf2b134, roughness: 0.7 }),
    rubber: S({ color: 0x1d2228, roughness: 0.75, metalness: 0.1 }),
    roller: S({ color: 0xb3bcc6, roughness: 0.2, metalness: 0.95 }),
    cableY: S({ color: 0xf2c230, roughness: 0.6 }),
    cableB: S({ color: 0x2f7de1, roughness: 0.6 }),
    cableK: S({ color: 0x20252c, roughness: 0.6 }),
    lens: P({ color: 0x0a2a55, roughness: 0.05, metalness: 0.2, clearcoat: 1 }),
    glow: S({ color: 0x3fb4ff, emissive: 0x3fb4ff, emissiveIntensity: 1.8, roughness: 0.3 }),
    glowWhite: S({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.4 }),
    ledGreen: S({ color: 0x29d07b, emissive: 0x29d07b, emissiveIntensity: 1.5 }),
    sensorEye: S({ color: 0x12b5a6, emissive: 0x12b5a6, emissiveIntensity: 1.6 }),
    beam: S({ color: 0xff3b3b, emissive: 0xff3b3b, emissiveIntensity: 1.5, transparent: true, opacity: 0.45, depthWrite: false }),
    glass: P({ color: 0xdff0ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.25, depthWrite: false, clearcoat: 1 })
  };
}

// ---------- shape helpers ----------
const rbox = (w, h, d, r, m) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)), m);
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (r, h, m, seg = 32) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const group = (...items) => { const g = new THREE.Group(); items.forEach((i) => g.add(i)); return g; };

function canvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function plane(w, h, tex, glow = 0) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, transparent: true, emissive: glow ? 0xffffff : 0x000000, emissiveMap: glow ? tex : null, emissiveIntensity: glow });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// ---------- textures ----------
function screenTex(kind) {
  return canvasTex(600, 760, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, "#0b2a57"); grd.addColorStop(1, "#1f6feb");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.arc(w * 0.9, h * 0.95, 260, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.font = "bold italic 34px Arial"; g.fillText("Travelgate", 34, 60);
    g.font = "22px Arial"; g.textAlign = "right"; g.fillText("EN  |  عربي", w - 30, 58);
    g.textAlign = "center";
    if (kind === "A") {
      g.font = "bold 54px Arial"; g.fillText("Self Check-in", w / 2, 210); g.fillText("& Baggage Drop", w / 2, 274);
      [["✈  Check-in", 380], ["🧳  Check-in & Drop a Bag", 490]].forEach(([t, y]) => {
        g.fillStyle = "rgba(255,255,255,0.96)"; roundRect(g, 70, y, w - 140, 80, 18); g.fill();
        g.fillStyle = "#0f2c4c"; g.font = "bold 32px Arial"; g.fillText(t, w / 2, y + 52);
      });
      g.fillStyle = "rgba(255,255,255,.7)"; g.font = "22px Arial"; g.fillText("Touch the screen to start", w / 2, 680);
    } else {
      g.strokeStyle = "#fff"; g.lineWidth = 7;
      g.beginPath(); g.arc(w / 2, 230, 74, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(w / 2, 212, 28, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(w / 2, 300, 52, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      g.fillStyle = "#fff"; g.font = "bold 58px Arial"; g.fillText("Self-Immigration", w / 2, 400);
      g.font = "26px Arial"; g.fillText("Identity and immigration verification", w / 2, 448);
      g.fillStyle = "#cfe6ff"; roundRect(g, w / 2 - 130, 520, 260, 80, 40); g.fill();
      g.fillStyle = "#0f2c4c"; g.font = "bold 34px Arial"; g.fillText("Start  →", w / 2, 572);
    }
  });
}
const logoTex = () => canvasTex(512, 128, (g, w, h) => {
  g.fillStyle = "#1f6feb"; g.font = "bold italic 76px Arial"; g.textAlign = "center"; g.fillText("Travelgate", w / 2, 92);
});
const labelTex = (text) => canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = "#cfd8e3"; g.font = "bold 24px Arial"; g.textAlign = "center"; g.fillText(text, w / 2, 40);
});
const signTex = () => canvasTex(1024, 180, (g, w, h) => {
  g.fillStyle = "#26303c"; g.fillRect(0, 0, w, h);
  g.strokeStyle = "#fff"; g.lineWidth = 7; roundRect(g, 40, 50, 100, 80, 10); g.stroke();
  g.beginPath(); g.moveTo(70, 50); g.lineTo(70, 34); g.lineTo(110, 34); g.lineTo(110, 50); g.stroke();
  g.fillStyle = "#fff"; g.font = "bold 80px Arial"; g.fillText("Baggage Drop", 175, 120);
  g.fillStyle = "#9fd0ff"; g.font = "bold italic 52px Arial"; g.fillText("Travelgate", 740, 112);
});
const bagHintTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#3a4452"; g.lineWidth = 8; g.strokeStyle = "#3a4452";
  roundRect(g, 78, 60, 100, 80, 10); g.stroke();
  g.beginPath(); g.moveTo(108, 60); g.lineTo(108, 42); g.lineTo(148, 42); g.lineTo(148, 60); g.stroke();
  g.font = "bold 24px Arial"; g.textAlign = "center"; g.fillText("Place your bag", w / 2, 185); g.fillText("on the scale", w / 2, 214);
  g.beginPath(); g.moveTo(108, 228); g.lineTo(128, 248); g.lineTo(148, 228); g.stroke();
});

// ---------- kiosk shell (curved side profile, like the reference images) ----------
// o: w (width), back (rear z), top (height), topZ (front z at top), scrY (bottom of screen face),
//    scrZ (front z at bottom of screen), kneeY / kneeZ (under-screen corner), footZ (front z at floor)
function kioskGeometry(o) {
  const s = new THREE.Shape();
  s.moveTo(o.back, 0.06);
  s.lineTo(o.back, o.top - 0.1);
  s.quadraticCurveTo(o.back, o.top, o.back + 0.1, o.top);
  s.lineTo(o.topZ - 0.06, o.top);
  s.quadraticCurveTo(o.topZ, o.top, o.topZ, o.top - 0.06);
  s.lineTo(o.scrZ, o.scrY);
  s.quadraticCurveTo(o.scrZ + 0.01, o.kneeY + 0.03, o.kneeZ, o.kneeY);
  s.lineTo(o.footZ, 0.06);
  s.lineTo(o.back, 0.06);
  return new THREE.ExtrudeGeometry(s, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 3, curveSegments: 24 });
}
function kioskSide(M, o, side) {
  const m = new THREE.Mesh(kioskGeometry(o), M.white);
  m.rotation.y = -Math.PI / 2;
  m.position.x = side > 0 ? o.w / 2 : -o.w / 2 + 0.032;
  const g = group(m);
  // blue light strip following the front edge
  const curve = new THREE.CatmullRomCurve3([
    [o.topZ, o.top - 0.08], [o.scrZ, o.scrY], [o.kneeZ, o.kneeY], [o.footZ + (o.kneeZ - o.footZ) * 0.15, 0.16]
  ].map(([z, y]) => new THREE.Vector3(side * (o.w / 2 - 0.016), y, z + 0.012)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.0065, 8, false), M.glow));
  return g;
}
// a flat panel placed on a slanted line from (z0,y0) to (z1,y1) (y0 > y1)
function slanted(obj, z0, y0, z1, y1, inset = 0.02) {
  const a = Math.atan2(z1 - z0, y0 - y1);
  obj.rotation.x = -a;
  obj.position.set(0, (y0 + y1) / 2, (z0 + z1) / 2 - inset * Math.cos(a));
  return { len: Math.hypot(z1 - z0, y0 - y1), a };
}
const zOn = (z0, y0, z1, y1, y) => z0 + ((z1 - z0) * (y0 - y)) / (y0 - y1);
// dark panel that closes the gap between the bottom of the screen and the lower front shell
function chin(M, K, inner, scrBottom) {
  const z0 = zOn(K.topZ, K.top - 0.06, K.scrZ, K.scrY, scrBottom);
  const len = Math.hypot(K.kneeZ - z0, scrBottom - K.kneeY) + 0.03;
  const m = rbox(inner, len, 0.03, 0.012, M.black);
  slanted(m, z0, scrBottom + 0.015, K.kneeZ, K.kneeY - 0.015, 0.02);
  return m;
}

// ---------- reusable internal modules ----------
function steelFrame(M, w, d, z, y0, y1, rails) {
  const g = new THREE.Group(), p = 0.028;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => g.add(at(box(p, y1 - y0, p, M.frame), (sx * w) / 2, (y0 + y1) / 2, z + (sz * d) / 2)));
  rails.forEach((y) => {
    g.add(at(box(w, 0.022, 0.022, M.frame), 0, y, z + d / 2));
    g.add(at(box(w, 0.022, 0.022, M.frame), 0, y, z - d / 2));
    g.add(at(box(0.022, 0.022, d, M.frame), -w / 2, y, z));
    g.add(at(box(0.022, 0.022, d, M.frame), w / 2, y, z));
  });
  return g;
}
function rearPanel(M, w, h, z, y) {
  const g = group(rbox(w, h, 0.026, 0.012, M.panel));
  for (let r = 0; r < 8; r++) for (let c = 0; c < 3; c++)
    g.add(at(box(w * 0.22, 0.012, 0.006, M.black), (c - 1) * w * 0.28, h * 0.34 - r * 0.034, -0.016));
  for (let r = 0; r < 6; r++) g.add(at(box(w * 0.7, 0.012, 0.006, M.black), 0, -h * 0.28 - r * 0.034, -0.016));
  const lock = cyl(0.012, 0.01, M.steel); lock.rotation.x = Math.PI / 2;
  g.add(at(lock, w * 0.36, 0, -0.018));
  return at(g, 0, y, z);
}
function industrialPC(M) {
  const g = group(rbox(0.3, 0.08, 0.22, 0.01, M.pc));
  for (let i = 0; i < 11; i++) g.add(at(box(0.006, 0.03, 0.2, M.fins), -0.13 + i * 0.026, 0.055, 0));
  g.add(at(box(0.012, 0.012, 0.004, M.ledGreen), 0.12, 0.0, 0.112));
  [-0.08, -0.04, 0].forEach((x) => g.add(at(box(0.024, 0.014, 0.006, M.port), x, 0, 0.112)));
  return g;
}
function powerSupply(M) {
  const g = group(rbox(0.2, 0.06, 0.15, 0.006, M.psu));
  g.add(at(box(0.14, 0.04, 0.004, M.black), -0.02, 0, 0.077));
  g.add(at(box(0.02, 0.02, 0.004, M.ledGreen), 0.075, 0, 0.077));
  return g;
}
function networkSwitch(M) {
  const g = group(rbox(0.28, 0.045, 0.14, 0.006, M.switchBlue));
  for (let i = 0; i < 8; i++) {
    g.add(at(box(0.022, 0.016, 0.006, M.port), -0.1 + i * 0.026, -0.002, 0.071));
    g.add(at(box(0.006, 0.006, 0.004, M.ledGreen), -0.1 + i * 0.026, 0.015, 0.071));
  }
  return g;
}
function printer(M, paperMat) {
  const g = group(rbox(0.2, 0.12, 0.2, 0.014, M.printer));
  const roll = cyl(0.045, 0.16, M.paper); roll.rotation.z = Math.PI / 2;
  g.add(at(roll, 0, 0.07, -0.04));
  g.add(at(box(0.15, 0.012, 0.01, M.black), 0, 0.02, 0.102));
  g.add(at(box(0.12, 0.004, 0.08, paperMat), 0, 0.02, 0.14));
  return g;
}
function fan(M) {
  const g = group(box(0.14, 0.14, 0.03, M.black));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.006, 8, 32), M.steelDark);
  g.add(at(ring, 0, 0, -0.017));
  for (let i = 0; i < 7; i++) {
    const b = box(0.05, 0.016, 0.004, M.steelDark);
    b.position.set(Math.cos((i / 7) * Math.PI * 2) * 0.03, Math.sin((i / 7) * Math.PI * 2) * 0.03, -0.018);
    b.rotation.z = (i / 7) * Math.PI * 2 + 0.6;
    g.add(b);
  }
  const hub = cyl(0.016, 0.01, M.panel); hub.rotation.x = Math.PI / 2;
  g.add(at(hub, 0, 0, -0.02));
  return g;
}
function cables(pts, mat, r = 0.008) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 60, r, 8, false), mat);
}
function screenAssembly(M, w, h, kind) {
  const g = group(rbox(w, h, 0.045, 0.025, M.black));
  g.add(at(plane(w - 0.05, h - 0.06, screenTex(kind), 0.6), 0, 0, 0.0232));
  return g;
}
function ovalBase(M, rx, rz, z) {
  const top = cyl(1, 0.03, M.steel, 64); top.scale.set(rx, 1, rz);
  const foot = cyl(1, 0.012, M.rubber, 64); foot.scale.set(rx * 0.96, 1, rz * 0.96);
  return group(at(top, 0, 0.027, z), at(foot, 0, 0.006, z));
}
const part = (name, info, obj, explode, delay, extra = {}) => Object.assign({ name, info, obj, explode, delay }, extra);

// =====================================================================
// STATION A – Integrated Self Check-in & Baggage Drop
// =====================================================================
export function buildStationA() {
  const M = materials();
  const root = new THREE.Group();
  const P = [];
  const add = (p) => { root.add(p.obj); P.push(p); };
  const K = { w: 0.64, back: -0.25, top: 1.86, topZ: 0.17, scrY: 1.02, scrZ: 0.26, kneeY: 0.9, kneeZ: 0.24, footZ: 0.2 };
  const inner = K.w - 0.07;

  add(part("Base plinth", "Heavy steel base that keeps the kiosk stable on the terminal floor.",
    ovalBase(M, 0.44, 0.36, 0.0), [0, 0, 0], 0, { anchor: true }));
  add(part("Internal steel frame", "Welded steel frame that carries every module inside the kiosk.",
    steelFrame(M, 0.5, 0.34, -0.03, 0.06, 1.8, [0.12, 0.42, 0.74, 1.08, 1.42, 1.78]), [0, 0, 0], 0, { anchor: true }));

  // front: screen assembly on the slanted face
  const scr = screenAssembly(M, inner - 0.01, 0.7, "A");
  slanted(scr, zOn(K.topZ, K.top - 0.06, K.scrZ, K.scrY, 1.78), 1.78, zOn(K.topZ, K.top - 0.06, K.scrZ, K.scrY, 1.06), 1.06, 0.024);
  add(part("Large touchscreen", "Passengers type the booking reference and surname (or scan the ticket barcode), answer if they checked in online, then follow each step.",
    scr, [0, 0.12, 0.6], 0.12));

  // lower front shell with printer outlets
  const lower = group(rbox(inner, 0.86, 0.028, 0.014, M.white));
  lower.add(at(rbox(inner - 0.04, 0.3, 0.012, 0.01, M.panel), 0, 0.2, 0.016));
  lower.add(at(box(0.15, 0.014, 0.01, M.black), -0.12, 0.25, 0.024), at(box(0.15, 0.014, 0.01, M.black), 0.12, 0.25, 0.024));
  lower.add(at(plane(0.14, 0.035, labelTex("Boarding pass")), -0.12, 0.3, 0.0232), at(plane(0.14, 0.035, labelTex("Bag tag")), 0.12, 0.3, 0.0232));
  lower.add(at(plane(0.3, 0.075, logoTex()), 0, -0.2, 0.0152));
  slanted(lower, K.kneeZ, K.kneeY, K.footZ, 0.06, 0.016);
  add(part("Front shell", "Outer front cover with the boarding-pass and bag-tag outlets.",
    group(lower, chin(M, K, inner, 1.06)), [0, 0, 0.75], 0, { shell: true }));

  add(part("Left side panel", "Curved side cover with the blue status light strip.",
    kioskSide(M, K, -1), [-0.55, 0, 0], 0.04, { shell: true }));
  add(part("Right side panel", "Curved side cover facing the baggage area.",
    kioskSide(M, K, 1), [0.3, 0.15, 0.55], 0.07, { shell: true }));
  add(part("Rear service panel", "Ventilated rear door used by technicians for maintenance.",
    rearPanel(M, inner, 1.72, K.back + 0.014, 0.94), [0, 0, -0.65], 0.1, { shell: true }));
  const cap = group(rbox(inner, 0.03, K.topZ - K.back - 0.04, 0.012, M.white), at(box(inner - 0.1, 0.01, 0.01, M.glow), 0, -0.006, (K.topZ - K.back) / 2 - 0.02));
  add(part("Top cap & status light", "Top cover with a light bar that shows when the station is ready or needs help.",
    at(cap, 0, K.top - 0.03, (K.topZ + K.back) / 2), [0, 0.45, 0], 0.18, { shell: true }));

  const f = at(fan(M), 0, 1.25, -0.2); f.rotation.y = Math.PI;
  add(part("Cooling fan", "Keeps the computer and printers at a safe temperature.", f, [0, 0, -0.38], 0.34));
  add(part("Industrial computer", "Runs the Travelgate station software and talks to the airline system.",
    at(industrialPC(M), 0, 1.02, -0.03), [-0.4, 0.05, 0.32], 0.42));
  add(part("Power supply", "Converts mains power for all the modules inside the station.",
    at(powerSupply(M), 0.08, 0.84, -0.06), [0.36, 0.04, 0.34], 0.48));
  add(part("Network switch", "Connects the station securely (VPN / TLS) to the Travelgate platform.",
    at(networkSwitch(M), -0.04, 0.68, -0.06), [-0.36, 0, 0.34], 0.54));
  add(part("Cable harness", "Power and data cables between the modules, neatly routed along the frame.",
    group(
      cables([[-0.2, 0.2, -0.15], [-0.21, 0.7, -0.16], [-0.2, 1.1, -0.15], [-0.05, 1.3, -0.15], [0.1, 1.42, -0.12]], M.cableY),
      cables([[-0.18, 0.2, -0.17], [-0.17, 0.66, -0.17], [-0.1, 1.0, -0.16], [0.05, 1.15, -0.14]], M.cableB),
      cables([[0.2, 0.15, -0.16], [0.19, 0.8, -0.17], [0.15, 1.2, -0.15]], M.cableK)
    ), [0, 0, -0.25], 0.6));
  add(part("Boarding pass & receipt printer", "Prints the boarding pass and the baggage receipt.",
    at(printer(M, M.paper), -0.12, 0.62, 0.05), [-0.22, -0.04, 0.55], 0.66));
  add(part("Baggage tag printer", "Dedicated printer for the bag tag with each bag's unique Baggage ID.",
    at(printer(M, M.tag), 0.12, 0.62, 0.05), [0.22, -0.04, 0.55], 0.7));

  // ----- baggage area -----
  const BX = 0.86;   // centre of the weighing bay
  const bay = group(
    at(rbox(0.9, 0.14, 0.82, 0.02, M.panel), BX, 0.07, 0),
    at(box(0.9, 0.012, 0.012, M.glow), BX, 0.1, 0.415)
  );
  add(part("Scale housing", "Low housing around the weighing module, with a light line at the front.", bay, [0, 0, 0], 0, { anchor: true }));
  const cells = new THREE.Group();
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => cells.add(at(box(0.08, 0.04, 0.08, M.steel), BX + sx * 0.32, 0.16, sz * 0.28)));
  add(part("Load cells (×4)", "Measure the weight of each bag so it can be checked against the airline's per-bag limit.",
    cells, [0, 0.15, 0], 0.78));
  const plate = group(rbox(0.84, 0.03, 0.76, 0.012, M.brushed));
  for (let i = 0; i < 9; i++) plate.add(at(box(0.8, 0.002, 0.006, M.steel), 0, 0.016, -0.32 + i * 0.08));
  add(part("Weighing platform", "Brushed-steel plate where the passenger places each bag.",
    at(plate, BX, 0.195, 0), [0, 0.38, 0], 0.72));
  const back = group(rbox(0.9, 0.7, 0.05, 0.022, M.white), at(plane(0.26, 0.26, bagHintTex()), 0, 0.08, 0.026));
  add(part("Bag-drop back panel", "Guide panel behind the scale with the 'place your bag' instruction.",
    at(back, BX, 0.49, -0.41), [0, 0, -0.42], 0.24, { shell: true }));

  const CX = 1.82, CL = 0.98;   // conveyor centre & length
  add(part("Conveyor frame", "Frame of the manual roller conveyor.", group(
    at(rbox(CL, 0.14, 0.78, 0.02, M.panel), CX, 0.07, 0),
    at(rbox(CL, 0.1, 0.04, 0.012, M.white), CX, 0.25, 0.37),
    at(rbox(CL, 0.1, 0.04, 0.012, M.white), CX, 0.25, -0.37)
  ), [0, 0, 0], 0, { anchor: true }));
  const rollers = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const r = cyl(0.028, 0.68, M.roller, 24); r.rotation.x = Math.PI / 2;
    rollers.add(at(r, CX - CL / 2 + 0.05 + i * 0.068, 0.25, 0));
  }
  add(part("Manual roller conveyor", "The passenger pushes the tagged bag along these rollers towards the baggage area.",
    rollers, [0, 0.32, 0], 0.82));
  const sensors = new THREE.Group();
  [-0.42, 0.42].forEach((z) => {
    sensors.add(at(rbox(0.05, 0.42, 0.05, 0.012, M.panel), CX - CL / 2 + 0.03, 0.42, z));
    sensors.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 12), M.sensorEye), CX - CL / 2 + 0.03, 0.56, z - Math.sign(z) * 0.026));
  });
  sensors.add(at(box(0.005, 0.005, 0.8, M.beam), CX - CL / 2 + 0.03, 0.56, 0));
  add(part("Movement sensors", "Detect and confirm that each bag moved along the conveyor.", sensors, [0, 0.3, 0], 0.88));
  const glass = group(at(box(0.94, 0.52, 0.012, M.glass), 0, 0, 0), at(box(0.96, 0.02, 0.03, M.steel), 0, 0.27, 0));
  add(part("Glass side guard", "Safety glass along the conveyor.", at(glass, CX, 0.56, -0.39), [0, 0.08, -0.4], 0.3, { shell: true }));

  const header = group(
    at(rbox(1.98, 0.2, 0.28, 0.04, M.panel), 0, 0, 0),
    at(plane(1.0, 0.176, signTex(), 0.25), -0.4, 0, 0.1415),
    at(box(1.86, 0.012, 0.012, M.glow), 0, -0.102, 0.12)
  );
  add(part("Header & signage", "Illuminated 'Baggage Drop' sign that guides passengers to the station.",
    at(header, 1.33, 1.68, -0.26), [0, 0.5, 0], 0.15, { shell: true }));
  add(part("Rear support column", "Column that carries the header over the baggage area.",
    at(rbox(0.12, 1.6, 0.22, 0.03, M.panel), CX + CL / 2 - 0.04, 0.8, -0.28), [0.4, 0, 0], 0.27, { shell: true }));

  return { group: root, parts: P, camera: { pos: [3.0, 1.9, 4.0], target: [1.0, 0.8, 0] }, shadow: { x: 1.0, z: 0, w: 3.0, d: 1.4 } };
}

// =====================================================================
// STATION B – Self-Immigration
// =====================================================================
export function buildStationB() {
  const M = materials();
  const root = new THREE.Group();
  const P = [];
  const add = (p) => { root.add(p.obj); P.push(p); };
  const K = { w: 0.58, back: -0.2, top: 1.9, topZ: 0.15, scrY: 1.02, scrZ: 0.24, kneeY: 0.88, kneeZ: 0.22, footZ: 0.14 };
  const inner = K.w - 0.07;
  const zs = (y) => zOn(K.topZ, K.top - 0.06, K.scrZ, K.scrY, y);

  add(part("Base plinth", "Brushed-steel oval base that keeps the kiosk stable.",
    ovalBase(M, 0.42, 0.34, 0.02), [0, 0, 0], 0, { anchor: true }));
  add(part("Internal steel frame", "Steel frame that carries every module inside the kiosk.",
    steelFrame(M, 0.44, 0.28, -0.03, 0.05, 1.84, [0.1, 0.32, 0.52, 0.7, 0.95, 1.2, 1.5, 1.82]), [0, 0, 0], 0, { anchor: true }));

  const camBar = group(rbox(inner - 0.01, 0.14, 0.05, 0.022, M.black));
  const lensRing = cyl(0.034, 0.02, M.steelDark); lensRing.rotation.x = Math.PI / 2;
  const lens = cyl(0.024, 0.024, M.lens); lens.rotation.x = Math.PI / 2;
  camBar.add(at(lensRing, 0, 0, 0.026), at(lens, 0, 0, 0.028));
  camBar.add(at(rbox(0.12, 0.018, 0.008, 0.004, M.glowWhite), -0.16, 0, 0.026), at(rbox(0.12, 0.018, 0.008, 0.004, M.glowWhite), 0.16, 0, 0.026));
  slanted(camBar, zs(1.84), 1.84, zs(1.7), 1.7, 0.024);
  add(part("HD camera & illumination", "Takes a live photo of the passenger for government face verification, with LED lights for an even image.",
    camBar, [0, 0.38, 0.3], 0.24));

  const scr = screenAssembly(M, inner - 0.01, 0.66, "B");
  slanted(scr, zs(1.69), 1.69, zs(1.04), 1.04, 0.024);
  add(part("Large touchscreen", "Shows the eligibility rules and guides the passenger: journey, boarding pass, passport reader, visa, photo and declaration. The result is not shown; a QR slip is printed for the passport officer.",
    scr, [0, 0.08, 0.6], 0.18));

  const lower = group(rbox(inner, 0.84, 0.028, 0.014, M.white));
  lower.add(at(rbox(inner, 0.15, 0.03, 0.014, M.black), 0, 0.33, 0.004));
  lower.add(at(box(0.2, 0.014, 0.01, M.steelDark), 0, 0.33, 0.022));
  lower.add(at(plane(0.14, 0.035, labelTex("QR slip")), 0.17, 0.33, 0.0202));
  lower.add(at(plane(0.3, 0.075, logoTex()), 0, -0.08, 0.0152));
  slanted(lower, K.kneeZ, K.kneeY, K.footZ, 0.06, 0.016);
  add(part("Front shell", "Outer front cover with the QR slip outlet.",
    group(lower, chin(M, K, inner, 1.04)), [0, 0, 0.7], 0, { shell: true }));
  add(part("Left side panel", "Curved side cover with the blue status light strip.",
    kioskSide(M, K, -1), [-0.52, 0, 0], 0.05, { shell: true }));
  add(part("Right side panel", "Curved side cover with the blue status light strip.",
    kioskSide(M, K, 1), [0.52, 0, 0], 0.08, { shell: true }));
  add(part("Rear service panel", "Ventilated rear door used by technicians for maintenance.",
    rearPanel(M, inner, 1.78, K.back + 0.014, 0.96), [0, 0, -0.6], 0.1, { shell: true }));
  const cap = rbox(inner, 0.03, K.topZ - K.back - 0.04, 0.012, M.white);
  add(part("Top cap", "Top cover of the kiosk.", at(cap, 0, K.top - 0.03, (K.topZ + K.back) / 2), [0, 0.42, 0], 0.2, { shell: true }));

  const f = at(fan(M), 0, 1.18, -0.16); f.rotation.y = Math.PI;
  add(part("Cooling fan", "Keeps the computer and printer at a safe temperature.", f, [0, 0, -0.35], 0.36));
  add(part("QR slip printer", "Prints the QR slip that the passenger hands to the passport officer.",
    at(printer(M, M.paper), 0, 0.8, 0.04), [0, -0.04, 0.5], 0.46));
  add(part("Industrial computer", "Runs the station software and connects to the authorized government services.",
    at(industrialPC(M), 0, 0.6, -0.03), [-0.4, 0, 0.3], 0.52));
  add(part("Power supply", "Converts mains power for all the modules inside the station.",
    at(powerSupply(M), 0, 0.42, -0.04), [0.38, 0, 0.32], 0.58));
  add(part("Network module", "Secure network connection (VPN / TLS) to the Travelgate platform.",
    at(networkSwitch(M), 0, 0.22, -0.03), [0, 0, 0.4], 0.64));
  add(part("Cable harness", "Power and data cables between the modules, neatly routed along the frame.",
    group(
      cables([[-0.18, 0.15, -0.13], [-0.19, 0.6, -0.14], [-0.18, 1.1, -0.13], [-0.05, 1.5, -0.1], [0, 1.7, -0.05]], M.cableY),
      cables([[0.18, 0.15, -0.13], [0.19, 0.7, -0.14], [0.12, 1.2, -0.12], [0.04, 1.65, -0.06]], M.cableB),
      cables([[-0.15, 0.2, -0.14], [-0.12, 0.6, -0.12], [0, 0.8, -0.05]], M.cableK)
    ), [0, 0, -0.24], 0.7));

  return { group: root, parts: P, fit: 0.92, camera: { pos: [2.1, 1.4, 2.9], target: [0, 0.95, 0] }, shadow: { x: 0, z: 0, w: 1.2, d: 1.0 } };
}
