/* Travelgate – interactive 3D device viewer (Three.js)
   Drag to rotate, scroll / pinch to zoom, disassemble the device step by step,
   X-ray the outer shell, and click a part to see what it does. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const DURATION = 2.6;   // seconds for a full disassemble
const STAGGER = 0.6;    // how spread out the parts are in time

export function createViewer(root, model) {
  // Any control that is missing (compact viewer) is replaced by an unused dummy element
  const q = (sel, tag) => root.querySelector(sel) || document.createElement(tag);
  const stage = root.querySelector(".v3d-stage");
  const tip = q(".v3d-tip", "div");
  const info = q(".v3d-info", "div");
  const list = q(".v3d-parts", "ol");
  const slider = q(".v3d-slider", "input");
  const btnToggle = q('[data-act="toggle"]', "button");
  const btnXray = q('[data-act="xray"]', "button");
  const btnRotate = q('[data-act="rotate"]', "button");
  const btnReset = q('[data-act="reset"]', "button");
  const opts = Object.assign({ autoplay: true, zoom: true, cycle: 0, fit: 0.72, lift: 0.84 }, model);

  // ---------- renderer / scene ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.3);
  key.position.set(3, 5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fd0ff, 0.6);
  rim.position.set(-4, 3, -3);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.35));

  const built = model.build();
  if (built.fit && !("fit" in model)) opts.fit = built.fit;   // each machine can ask for its own framing
  scene.add(built.group);
  scene.add(groundShadow(built.shadow));

  // real cast shadows on the floor
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.radius = 4;
  built.group.traverse((o) => { if (o.isMesh && !(o.material && o.material.transparent)) { o.castShadow = true; o.receiveShadow = true; } });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.18 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  scene.add(key.target);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 60);
  const home = { pos: new THREE.Vector3(...built.camera.pos), target: new THREE.Vector3(...built.camera.target) };
  camera.position.copy(home.pos);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(home.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 1.2;
  controls.maxDistance = 9;
  controls.maxPolarAngle = Math.PI * 0.52;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.7;
  if (!opts.zoom) {
    controls.enableZoom = false;
    controls.enablePan = false;
    renderer.domElement.style.touchAction = "pan-y";   // phones can still scroll the page
  }
  controls.update();

  // ---------- parts ----------
  const parts = built.parts.map((p, i) => {
    p.index = i;
    p.base = p.obj.position.clone();
    p.dir = new THREE.Vector3(...p.explode);
    p.meshes = [];
    p.obj.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();          // each part fades / glows on its own
      o.userData.part = i;
      o.userData.base = {
        opacity: o.material.opacity,
        transparent: o.material.transparent,
        depthWrite: o.material.depthWrite,
        emissive: o.material.emissive ? o.material.emissive.clone() : null,
        emissiveIntensity: o.material.emissiveIntensity
      };
      p.meshes.push(o);
    });
    return p;
  });
  const pickables = parts.flatMap((p) => p.meshes);

  // parts list
  list.innerHTML = "";
  parts.forEach((p, i) => {
    const li = document.createElement("li");
    li.innerHTML = '<button type="button"><span class="n">' + (i + 1) + "</span>" + p.name + "</button>";
    li.firstChild.addEventListener("click", () => select(selected === i ? null : i, true));
    list.appendChild(li);
  });

  // ---------- state ----------
  let t = 0, target = 0, xray = false, selected = null, hovered = null;
  let running = false, autoplayed = false;
  const focus = { active: false, target: new THREE.Vector3() };

  function applyExplode() {
    parts.forEach((p) => {
      const k = ease(clamp((t - p.delay * STAGGER) / (1 - STAGGER)));
      p.obj.position.copy(p.base).addScaledVector(p.dir, k);
    });
    slider.value = t.toFixed(3);
    btnToggle.innerHTML = target > 0.5 || (target === t && t > 0.5) ? "⟲ Assemble" : "✦ Take apart";
  }

  function refreshLook() {
    parts.forEach((p, i) => {
      p.meshes.forEach((m) => {
        const b = m.userData.base, mat = m.material;
        let opacity = b.opacity, ghost = false;
        if (selected !== null && i !== selected) { ghost = true; opacity = Math.min(b.opacity, 0.12); }
        else if (selected === null && xray && p.shell) { ghost = true; opacity = Math.min(b.opacity, 0.16); }
        mat.transparent = ghost || b.transparent;
        mat.opacity = opacity;
        mat.depthWrite = ghost ? false : b.depthWrite;
        if (mat.emissive) {
          if (i === selected) { mat.emissive.set(0x1f6feb); mat.emissiveIntensity = 0.45; }
          else if (i === hovered && selected === null) { mat.emissive.set(0x3fb4ff); mat.emissiveIntensity = 0.3; }
          else { mat.emissive.copy(b.emissive); mat.emissiveIntensity = b.emissiveIntensity; }
        }
        mat.needsUpdate = true;
      });
    });
    [...list.children].forEach((li, i) => li.classList.toggle("active", i === selected));
  }

  function select(i, fromList) {
    selected = i;
    if (i === null) {
      info.innerHTML = '<span class="v3d-info-hint">Click any part of the machine, or choose one from the list, to see what it does.</span>';
      focus.active = false;
    } else {
      const p = parts[i];
      info.innerHTML = '<b><span class="n">' + (i + 1) + "</span>" + p.name + "</b><p>" + p.info + "</p>";
      const box = new THREE.Box3().setFromObject(p.obj);
      box.getCenter(focus.target);
      focus.active = true;
      controls.autoRotate = false;
      btnRotate.classList.remove("on");
      if (fromList && t < 0.5 && !p.anchor) target = 1;   // open the device so the part is visible
    }
    refreshLook();
  }

  // ---------- controls ----------
  btnToggle.addEventListener("click", () => { target = t > 0.5 ? 0 : 1; });
  slider.addEventListener("input", () => { t = target = Number(slider.value); applyExplode(); });
  btnXray.addEventListener("click", () => { xray = !xray; btnXray.classList.toggle("on", xray); refreshLook(); });
  btnRotate.addEventListener("click", () => {
    controls.autoRotate = !controls.autoRotate;
    btnRotate.classList.toggle("on", controls.autoRotate);
  });
  btnReset.addEventListener("click", () => {
    camera.position.copy(home.pos); controls.target.copy(home.target);
    select(null); target = 0; xray = false; btnXray.classList.remove("on");
    refreshLook();
  });
  controls.addEventListener("start", () => {
    focus.active = false;
    if (controls.autoRotate) { controls.autoRotate = false; btnRotate.classList.remove("on"); }
  });

  // ---------- hover / click on parts ----------
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let down = null;
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    pointer.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const visible = pickables.filter((m) => m.material.opacity > 0.2 || selected === m.userData.part);
    const hit = ray.intersectObjects(visible, false)[0];
    return hit ? hit.object.userData.part : null;
  }
  renderer.domElement.addEventListener("pointermove", (ev) => {
    if (ev.pointerType === "touch") return;
    const i = pick(ev);
    if (i !== hovered) { hovered = i; refreshLook(); }
    if (i === null) { tip.hidden = true; renderer.domElement.style.cursor = "grab"; return; }
    renderer.domElement.style.cursor = "pointer";
    const r = stage.getBoundingClientRect();
    tip.hidden = false;
    tip.textContent = (i + 1) + ". " + parts[i].name;
    tip.style.left = ev.clientX - r.left + 14 + "px";
    tip.style.top = ev.clientY - r.top + 14 + "px";
  });
  renderer.domElement.addEventListener("pointerleave", () => { tip.hidden = true; if (hovered !== null) { hovered = null; refreshLook(); } });
  renderer.domElement.addEventListener("pointerdown", (ev) => { down = [ev.clientX, ev.clientY]; });
  renderer.domElement.addEventListener("pointerup", (ev) => {
    if (!down || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 6) return;
    const i = pick(ev);
    select(i === selected ? null : i, false);
  });

  // ---------- camera fit: whole machine visible, even fully taken apart ----------
  const fitSphere = (() => {
    const saved = t; t = 1; applyExplode();
    const s = new THREE.Box3().setFromObject(built.group).getBoundingSphere(new THREE.Sphere());
    t = saved; applyExplode();
    return s;
  })();
  // shadow camera covers the whole (taken apart) machine
  const sc = key.shadow.camera, r = fitSphere.radius * 1.3;
  sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 0.1; sc.far = r * 8;
  key.target.position.copy(fitSphere.center);
  key.position.copy(fitSphere.center).add(new THREE.Vector3(1.6, 3.2, 2.2).normalize().multiplyScalar(r * 3));
  sc.updateProjectionMatrix();
  const viewDir = new THREE.Vector3(...built.camera.pos).sub(new THREE.Vector3(...built.camera.target)).normalize();
  let userMoved = false;
  function fitCamera() {
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
    const dist = (fitSphere.radius / Math.sin(Math.min(vFov, hFov) / 2)) * opts.fit;
    home.target.copy(fitSphere.center).setY(fitSphere.center.y * opts.lift);
    home.pos.copy(home.target).addScaledVector(viewDir, dist);
    controls.maxDistance = dist * 1.8;
    if (!userMoved) { camera.position.copy(home.pos); controls.target.copy(home.target); }
  }
  const hint = root.querySelector(".v3d-hint");
  controls.addEventListener("start", () => { userMoved = true; if (hint) hint.classList.add("gone"); });
  btnReset.addEventListener("click", () => { userMoved = false; fitCamera(); });

  // ---------- size & visibility ----------
  function resize() {
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fitCamera();
  }
  new ResizeObserver(resize).observe(renderer.domElement);
  resize();

  new IntersectionObserver((entries) => {
    running = entries[0].isIntersecting;
    if (running) {
      last = performance.now();
      requestAnimationFrame(loop);
      if (!autoplayed && opts.autoplay) { autoplayed = true; setTimeout(() => { target = 1; }, 900); }
    }
  }, { threshold: 0.35 }).observe(stage);

  // ---------- loop ----------
  let last = performance.now();
  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (t !== target) {
      const step = dt / DURATION;
      t = target > t ? Math.min(target, t + step) : Math.max(target, t - step);
      applyExplode();
    }
    if (focus.active) {
      controls.target.lerp(focus.target, 0.08);
      if (controls.target.distanceTo(focus.target) < 0.005) focus.active = false;
    }
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  // Compact viewer: take apart and put back together on its own until the visitor touches it
  if (opts.cycle) {
    setInterval(() => {
      if (running && !userMoved && selected === null && t === target) target = t > 0.5 ? 0 : 1;
    }, opts.cycle * 1000);
  }

  select(null);
  applyExplode();
  root.classList.add("ready");
}

// soft round shadow under the device
function groundShadow({ x = 0, z = 0, w = 2, d = 1.6 } = {}) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grd.addColorStop(0, "rgba(15,44,76,0.45)");
  grd.addColorStop(0.55, "rgba(15,44,76,0.18)");
  grd.addColorStop(1, "rgba(15,44,76,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5, d * 1.6), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.002, z);
  m.renderOrder = -1;
  return m;
}
