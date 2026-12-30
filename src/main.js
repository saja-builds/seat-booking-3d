import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EVENT, TIERS, buildSeatMap } from "./data.js";
import { buildScene } from "./scene.js";

const $ = (id) => document.getElementById(id);
const money = (n) => `${EVENT.currency}${n}`;
const TOUCH = window.matchMedia("(hover: none) and (pointer: coarse)").matches;

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
let pixelRatio = 1;
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.86;
renderer.shadowMap.enabled = false; // plain, direct drawing: runs well on every laptop
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // the hall doesn't move, so shadows are drawn once, not every frame
$("stage").appendChild(renderer.domElement);

const seatMap = buildSeatMap();
const { seats, sections } = seatMap;
const world = buildScene(seatMap, renderer);
const { scene, seatMesh } = world;

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.05, 400);
const STAGE_LOOK = new THREE.Vector3(0, 7, -9);
const OVERVIEW = { pos: new THREE.Vector3(0, 30, 39), target: new THREE.Vector3(0, 4, 0) };
const BASE_OVERVIEW = OVERVIEW.pos.clone();
let baseFov = 50;
function fitToScreen() {
  const aspect = window.innerWidth / window.innerHeight;
  baseFov = aspect < 1 ? Math.min(80, 50 + (1 - aspect) * 55) : 50;
  if (state.mode !== "seat") camera.fov = baseFov;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
}
camera.position.set(0, 8, 6);
camera.lookAt(STAGE_LOOK);


// ---------- camera controls: full 360 turning, zoom, touch ----------
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.enablePan = false;
controls.enabled = false;
controls.autoRotateSpeed = 0.35;
let lastTouch = performance.now();
controls.addEventListener("start", () => { controls.autoRotate = false; lastTouch = performance.now(); });

function setControls(mode, target) {
  controls.target.copy(target);
  controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity;
  if (mode === "overview") {
    Object.assign(controls, { enableZoom: true, minDistance: 12, maxDistance: 46, minPolarAngle: 0.12, maxPolarAngle: 1.5, rotateSpeed: 0.6, zoomSpeed: 0.9 });
  } else if (mode === "section") {
    Object.assign(controls, { enableZoom: true, minDistance: 4, maxDistance: 34, minPolarAngle: 0.15, maxPolarAngle: 1.5, rotateSpeed: 0.6, zoomSpeed: 0.9 });
  } else if (mode === "seat") {
    // turn the head on the spot: orbit a point a few cm in front of the eyes
    Object.assign(controls, { enableZoom: false, minDistance: 0.12, maxDistance: 0.12, minPolarAngle: 0.55, maxPolarAngle: 2.35, rotateSpeed: -0.32 });
  }
  controls.enabled = true;
  controls.update();
}

// zoom from the seat changes the lens, like binoculars
renderer.domElement.addEventListener("wheel", (e) => {
  if (state.mode !== "seat" || state.flying) return;
  e.preventDefault();
  camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.03, 22, baseFov + 15);
  camera.updateProjectionMatrix();
}, { passive: false });
let pinch = null;
renderer.domElement.addEventListener("touchmove", (e) => {
  if (state.mode !== "seat" || e.touches.length !== 2) { pinch = null; return; }
  const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  if (pinch) { camera.fov = THREE.MathUtils.clamp(camera.fov * (pinch / d), 22, baseFov + 15); camera.updateProjectionMatrix(); }
  pinch = d;
}, { passive: true });

// ---------- state ----------
const state = {
  mode: "intro", // intro | overview | section | seat | ticket
  hoverSection: null, hoverSeat: null, focusSection: null, selectedSeat: null,
  flying: false, bookings: [],
};
fitToScreen();
OVERVIEW.pos.copy(OVERVIEW.target).addScaledVector(BASE_OVERVIEW.clone().sub(OVERVIEW.target), window.innerWidth < window.innerHeight ? 1.12 : 1);

// ---------- seat colours: red velvet; the section you look at lights up in its price colour ----------
const VELVET = new THREE.Color("#6e1019");
const BLACK = new THREE.Color(0, 0, 0);
const tierColor = Object.fromEntries(TIERS.map((t) => [t.id, new THREE.Color(t.color)]));
const baseCol = seats.map((s) => VELVET.clone().multiplyScalar(0.9 + (Math.sin(s.index * 7.31) * 0.5 + 0.5) * 0.2));
const tC = new Float32Array(seats.length * 3), tG = new Float32Array(seats.length * 3);
const col = new THREE.Color(), glw = new THREE.Color();
let colorsMoving = false;

function paintSeats() {
  for (const s of seats) {
    col.copy(baseCol[s.index]); glw.copy(BLACK);
    const tc = tierColor[s.tier.id];
    if (state.focusSection) {
      if (s.section === state.focusSection) {
        if (s === state.selectedSeat || s === state.hoverSeat) { col.set("#fff4de"); glw.set("#ffffff").multiplyScalar(0.3); }
        else if (!s.sold) { col.copy(tc); glw.copy(tc).multiplyScalar(0.12); }
        else col.multiplyScalar(0.7);
      } else col.multiplyScalar(0.55);
    } else if (state.hoverSection === s.section && !s.sold) {
      col.copy(tc); glw.copy(tc).multiplyScalar(0.14);
    }
    const i = s.index * 3;
    tC[i] = col.r; tC[i + 1] = col.g; tC[i + 2] = col.b;
    tG[i] = glw.r; tG[i + 1] = glw.g; tG[i + 2] = glw.b;
  }
  colorsMoving = true;
}
function stepColors(dt) {
  if (!colorsMoving) return;
  const c = seatMesh.instanceColor.array, g = world.glow.array;
  const k = 1 - Math.exp(-dt * 12);
  let still = true;
  for (let i = 0; i < c.length; i++) {
    let d = tC[i] - c[i]; if (Math.abs(d) > 0.002) { c[i] += d * k; still = false; } else c[i] = tC[i];
    d = tG[i] - g[i]; if (Math.abs(d) > 0.002) { g[i] += d * k; still = false; } else g[i] = tG[i];
  }
  seatMesh.instanceColor.needsUpdate = true; world.glow.needsUpdate = true;
  world.syncDetailColors();
  if (still) colorsMoving = false;
}
paintSeats();
seatMesh.instanceColor.array.set(tC);
world.updateLOD(camera.position, true);

// ---------- UI ----------
$("ev-title").textContent = EVENT.title;
$("ev-sub").textContent = `${EVENT.subtitle} · ${EVENT.venue}, ${EVENT.city}`;
$("ev-date").textContent = `${EVENT.dateShort} · ${EVENT.time}`;

function renderLegend() {
  $("legend-list").innerHTML = TIERS.map((t) => {
    const left = sections.filter((s) => s.tier === t).reduce((a, s) => a + s.left, 0);
    return `<button class="tier" data-tier="${t.id}">
      <span class="dot" style="background:${t.color};color:${t.color}"></span>
      <span class="tname">${t.name}</span>
      <span class="tprice">${money(t.price)}</span>
      <span class="tleft">${left} left</span></button>`;
  }).join("");
  const total = sections.reduce((a, s) => a + s.left, 0);
  $("legend-total").textContent = `${total} of ${seats.length} seats still free`;
}
renderLegend();
$("legend-list").addEventListener("click", (e) => {
  const b = e.target.closest(".tier");
  if (!b || state.flying || state.mode === "intro" || state.mode === "ticket") return;
  const tierSecs = sections.filter((s) => s.tier.id === b.dataset.tier);
  openSection(tierSecs[Math.floor(tierSecs.length / 2)]);
});

const tip = $("tip");
function showTip(html, x, y) {
  tip.innerHTML = html;
  tip.style.display = "block";
  requestAnimationFrame(() => tip.classList.add("on"));
  const w = tip.offsetWidth, h = tip.offsetHeight;
  const px = Math.min(window.innerWidth - w - 12, x + 18);
  const py = Math.max(12, Math.min(window.innerHeight - h - 12, y - h - 14));
  tip.style.transform = `translate(${px}px, ${py}px)`;
}
function hideTip() { tip.classList.remove("on"); tip.style.display = "none"; }
function setHint(text) { $("hint").textContent = text; }
function setCrumb() {
  document.body.dataset.mode = state.mode;
  const parts = [`<span>${EVENT.venue}</span>`];
  if (state.focusSection) parts.push(`<span>Section ${state.focusSection.id}</span>`);
  if (state.mode === "seat" && state.selectedSeat) parts.push(`<span>Row ${state.selectedSeat.row}, Seat ${state.selectedSeat.number}</span>`);
  $("crumbs").innerHTML = parts.join("<i>›</i>");
  $("back").hidden = !(state.mode === "section" || state.mode === "seat");
}

// ---------- camera flights ----------
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
let flight = null;
const lookDir = new THREE.Vector3();
function getLookTarget() { camera.getWorldDirection(lookDir); return camera.position.clone().add(lookDir.multiplyScalar(20)); }
function flyTo(pos, target, duration = 1.6, lift = 6, fov = baseFov) {
  controls.enabled = false;
  return new Promise((resolve) => {
    flight = { from: { pos: camera.position.clone(), target: getLookTarget(), fov: camera.fov }, to: { pos: pos.clone(), target: target.clone(), fov },
      t0: performance.now(), duration: duration * 1000, lift, resolve };
    state.flying = true;
    document.body.classList.add("flying");
  });
}
function stepFlight(now) {
  const k = Math.min(1, (now - flight.t0) / flight.duration);
  const e = ease(k);
  camera.position.lerpVectors(flight.from.pos, flight.to.pos, e);
  camera.position.y += Math.sin(Math.PI * e) * flight.lift;
  camera.lookAt(new THREE.Vector3().lerpVectors(flight.from.target, flight.to.target, e));
  camera.fov = flight.from.fov + (flight.to.fov - flight.from.fov) * e;
  camera.updateProjectionMatrix();
  if (k >= 1) {
    const r = flight.resolve; flight = null; state.flying = false;
    document.body.classList.remove("flying");
    r();
  }
}
function sectionView(sec) {
  const c = new THREE.Vector3(sec.center.x, sec.center.y, sec.center.z);
  const dir = new THREE.Vector3(Math.sin(sec.midAngle), 0, Math.cos(sec.midAngle));
  const depth = sec.tier.rows * sec.tier.depth;
  const width = (sec.seats.length / sec.tier.rows) * 0.66;
  const dist = Math.max(10, (width * 0.9 + depth * 0.4) * 1.2) * (camera.aspect < 1 ? 1.4 : 1);
  const pos = c.clone().addScaledVector(dir, -dist).add(new THREE.Vector3(0, dist * 0.7 + 2, 0));
  return { pos, target: c.clone().add(new THREE.Vector3(0, 0.6, 0)) };
}
function eyeOf(seat) {
  const dir = new THREE.Vector3(Math.sin(seat.theta), 0, Math.cos(seat.theta));
  return new THREE.Vector3(seat.x, seat.y + 1.58, seat.z).addScaledVector(dir, 0.15);
}

// ---------- modes ----------
async function goOverview(duration = 1.6) {
  state.mode = "overview";
  state.focusSection = null; state.selectedSeat = null; state.hoverSeat = null; state.hoverSection = null;
  $("panel").classList.remove("open");
  paintSeats(); setCrumb();
  setHint(TOUCH ? "Tap a section for its price · drag to turn, pinch to zoom" : "Hover a section for its price · drag to turn 360°, scroll to zoom");
  await flyTo(OVERVIEW.pos, OVERVIEW.target, duration, 6);
  setControls("overview", OVERVIEW.target);
  lastTouch = performance.now();
}
async function openSection(sec) {
  hideTip();
  state.mode = "section";
  state.focusSection = sec; state.hoverSection = null; state.hoverSeat = null; state.selectedSeat = null;
  $("panel").classList.remove("open");
  paintSeats(); setCrumb();
  setHint(`Section ${sec.id} · ${TOUCH ? "tap" : "click"} a lit seat to see the stage from it`);
  const v = sectionView(sec);
  await flyTo(v.pos, v.target, 1.5, 4);
  setControls("section", v.target);
}
async function openSeat(seat) {
  hideTip();
  state.mode = "seat";
  state.selectedSeat = seat; state.hoverSeat = null;
  paintSeats(); setCrumb(); fillPanel(seat);
  setHint(TOUCH ? "Your view of the stage · drag to look all around, pinch to zoom" : "Your view of the stage · drag to look all around, scroll to zoom");
  const eye = eyeOf(seat);
  await flyTo(eye, STAGE_LOOK, 1.9, 2.5, baseFov);
  setControls("seat", eye.clone().add(STAGE_LOOK.clone().sub(eye).normalize().multiplyScalar(0.12)));
  $("panel").classList.add("open");
}
function fillPanel(seat) {
  const sec = seat.section;
  $("p-tier-name").textContent = seat.tier.name;
  $("p-sec").textContent = `Section ${sec.id}`;
  $("p-row").textContent = seat.row;
  $("p-seat").textContent = seat.number;
  $("p-price").textContent = money(seat.tier.price);
  $("p-left").textContent = `${sec.left} seat${sec.left === 1 ? "" : "s"} left in this section`;
  $("p-dist").textContent = `${Math.round(Math.hypot(seat.x, seat.z))} m from the stage`;
  $("book").textContent = `Book seat · ${money(seat.tier.price)}`;
}

// ---------- booking ----------
function ticketCode(seat) {
  let h = 2166136261;
  const str = `${seat.section.id}-${seat.row}-${seat.number}-${state.bookings.length}-${Date.now()}`;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  const tail = (h >>> 0).toString(36).toUpperCase().slice(0, 5).padStart(5, "0");
  return `LH27-${seat.section.id}${seat.row}${String(seat.number).padStart(2, "0")}-${tail}`;
}
function barcodeSVG(code) {
  // stripes made from the code; for show only, it does not scan
  let bits = "";
  for (const ch of code) bits += ch.charCodeAt(0).toString(2).padStart(8, "0");
  let x = 0, bars = "";
  for (let i = 0; i < bits.length; i++) {
    const w = bits[i] === "1" ? 2.4 : 1.2;
    if (i % 2 === 0) bars += `<rect x="${x.toFixed(1)}" y="0" width="${w}" height="54"/>`;
    x += w + 0.8;
  }
  return `<svg viewBox="0 0 ${x.toFixed(1)} 54" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
}
function book() {
  const seat = state.selectedSeat;
  if (!seat || seat.sold) return;
  seat.sold = true; seat.section.left--;
  world.addPerson(seat);
  const code = ticketCode(seat);
  state.bookings.push({ seat, code });
  renderLegend(); paintSeats();
  $("t-event").textContent = EVENT.title;
  $("t-sub").textContent = `${EVENT.subtitle} · ${EVENT.venue}, ${EVENT.city}`;
  $("t-date").textContent = EVENT.dateLong;
  $("t-time").textContent = `${EVENT.time} (doors ${EVENT.doors})`;
  $("t-sec").textContent = seat.section.id;
  $("t-row").textContent = seat.row;
  $("t-seat").textContent = seat.number;
  $("t-tier").textContent = seat.tier.name;
  $("t-price").textContent = money(seat.tier.price);
  $("t-code").textContent = code;
  $("t-bar").innerHTML = barcodeSVG(code);
  $("ticket-wrap").classList.add("open");
  $("panel").classList.remove("open");
  state.mode = "ticket"; document.body.dataset.mode = "ticket";
  controls.enabled = false;
}
$("book").addEventListener("click", book);
$("another").addEventListener("click", () => { if (!state.flying && state.focusSection) openSection(state.focusSection); });
$("t-done").addEventListener("click", () => { $("ticket-wrap").classList.remove("open"); goOverview(2); });
$("t-again").addEventListener("click", () => { $("ticket-wrap").classList.remove("open"); openSection(state.selectedSeat.section); });
$("back").addEventListener("click", goBack);
function goBack() {
  if (state.flying) return;
  if (state.mode === "seat") openSection(state.focusSection);
  else if (state.mode === "section") goOverview();
}
window.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.mode !== "ticket") goBack(); });

// ---------- pointer ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let pointer = null, down = null, dragging = false;
function hitSeat(x, y) {
  ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const h = ray.intersectObject(world.pickMesh, false)[0];
  return h ? seats[h.instanceId] : null;
}
function handleHover() {
  if (!pointer || state.flying || down) return;
  const { x, y } = pointer;
  if (state.mode === "overview") {
    const s = hitSeat(x, y);
    const sec = s ? s.section : null;
    if (sec !== state.hoverSection) { state.hoverSection = sec; paintSeats(); }
    document.body.style.cursor = sec ? "pointer" : "";
    if (sec) showTip(`<b>Section ${sec.id}</b><em>${sec.tier.name}</em>
        <div class="row"><span class="big">${money(sec.tier.price)}</span><span>each</span></div>
        <div class="left ${sec.left < 20 ? "low" : ""}">${sec.left} seats left</div>`, x, y);
    else hideTip();
  } else if (state.mode === "section") {
    let s = hitSeat(x, y);
    if (s && s.section !== state.focusSection) s = null;
    if (s !== state.hoverSeat) { state.hoverSeat = s; paintSeats(); }
    document.body.style.cursor = s && !s.sold ? "pointer" : "";
    if (s) showTip(`<b>Row ${s.row} · Seat ${s.number}</b>
        <div class="row"><span class="big">${money(s.tier.price)}</span></div>
        <div class="left ${s.sold ? "sold" : "free"}">${s.sold ? "Taken" : "Available · click to see the view"}</div>`, x, y);
    else hideTip();
  } else { document.body.style.cursor = ""; hideTip(); }
}
const cvs = renderer.domElement;
let hoverQueued = false;
cvs.addEventListener("pointermove", (e) => {
  pointer = { x: e.clientX, y: e.clientY }; hoverQueued = true;
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { dragging = true; hideTip(); }
});
cvs.addEventListener("pointerleave", () => {
  pointer = null; hideTip();
  if (state.hoverSection || state.hoverSeat) { state.hoverSection = null; state.hoverSeat = null; paintSeats(); }
});
cvs.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY }; dragging = false; lastTouch = performance.now(); });
window.addEventListener("pointerup", (e) => {
  if (!down) return;
  const wasDrag = dragging; down = null; dragging = false;
  if (wasDrag || state.flying || e.target !== cvs) return;
  const s = hitSeat(e.clientX, e.clientY);
  if (!s) return;
  if (state.mode === "overview") openSection(s.section);
  else if (state.mode === "section") {
    if (s.section !== state.focusSection) openSection(s.section);
    else if (!s.sold) openSeat(s);
  }
});

// ---------- resize ----------
window.addEventListener("resize", () => {
  fitToScreen();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// if the graphics card resets, reload instead of showing a black screen
renderer.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); setTimeout(() => location.reload(), 800); });

// ---------- loop ----------
const clock = new THREE.Clock();
let lastNow = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
  world.update(clock.getElapsedTime());
  stepColors(dt);
  world.updateLOD(camera.position, false);
  if (flight) stepFlight(now);
  else if (controls.enabled) {
    if (state.mode === "overview" && !down && now - lastTouch > 9000) controls.autoRotate = true;
    controls.update(dt);
  }
  if (state.mode === "section" && state.hoverSeat && !state.hoverSeat.sold && !state.flying) {
    const s = state.hoverSeat; world.marker.visible = true; world.marker.position.set(s.x, s.y, s.z);
  } else world.marker.visible = false;
  if (hoverQueued) { hoverQueued = false; handleHover(); }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

setTimeout(() => { $("loader").classList.add("gone"); goOverview(2.6); }, 400);

// small hook for automated checks
window.__demo = { scene: world.scene, state, seats, sections, seatMesh, openSection, openSeat, book, goOverview, camera, controls, renderer,
  project(seat) {
    const p = new THREE.Vector3(seat.x, seat.y + 0.5, seat.z).project(camera);
    return { x: ((p.x + 1) / 2) * window.innerWidth, y: ((1 - p.y) / 2) * window.innerHeight };
  } };
