// Builds the 3D hall: walls, ceiling, stage, curtains, screen, lights, tiers, seats and audience.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CENTER, TIERS, EVENT } from "./data.js";
import { woodTexture, noiseTexture, dotTexture } from "./textures.js";
import { chairGeometries, velvetTextures, numberAtlas } from "./chair.js";

const UP = new THREE.Vector3(0, 1, 0);
const DEG = Math.PI / 180;
const HALL_R = 45;

function ringSlab(r0, r1, a0, a1, yBottom, yTop, seg = 64) {
  const shape = new THREE.Shape();
  const pt = (r, a) => [CENTER.x + r * Math.sin(a), -(CENTER.z + r * Math.cos(a))];
  shape.moveTo(...pt(r0, a0));
  for (let i = 1; i <= seg; i++) shape.lineTo(...pt(r0, a0 + ((a1 - a0) * i) / seg));
  for (let i = seg; i >= 0; i--) shape.lineTo(...pt(r1, a0 + ((a1 - a0) * i) / seg));
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.01, yTop - yBottom), bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, yBottom, 0);
  return g;
}

// a curve that follows the hall's rings, for rails and light strips
function arcCurve(r, a0, a1, y) {
  const pts = [];
  for (let i = 0; i <= 80; i++) {
    const a = a0 + ((a1 - a0) * i) / 80;
    pts.push(new THREE.Vector3(CENTER.x + r * Math.sin(a), y, CENTER.z + r * Math.cos(a)));
  }
  return new THREE.CatmullRomCurve3(pts);
}

function seatParts() {
  const cushion = new RoundedBoxGeometry(0.54, 0.17, 0.5, 1, 0.06); cushion.translate(0, 0.43, -0.02);
  const back = new RoundedBoxGeometry(0.54, 0.68, 0.12, 1, 0.05); back.rotateX(-0.14); back.translate(0, 0.84, 0.25);
  const velvet = mergeGeometries([cushion, back]);
  const sideL = new THREE.BoxGeometry(0.045, 0.62, 0.52); sideL.translate(-0.3, 0.31, 0.02);
  const sideR = sideL.clone(); sideR.translate(0.6, 0, 0);
  const armL = new THREE.BoxGeometry(0.07, 0.05, 0.5); armL.translate(-0.3, 0.64, 0.0);
  const armR = armL.clone(); armR.translate(0.6, 0, 0);
  const frame = mergeGeometries([sideL, sideR, armL, armR]);
  return { velvet, frame };
}

function personParts() {
  const body = new THREE.CapsuleGeometry(0.18, 0.34, 1, 7); body.scale(1.22, 1, 0.78); body.translate(0, 0.98, 0.1);
  const head = new THREE.SphereGeometry(0.105, 8, 6); head.scale(0.95, 1.08, 1); head.translate(0, 1.44, 0.05);
  const hair = new THREE.SphereGeometry(0.115, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.56); hair.translate(0, 1.465, 0.07);
  return { body, head, hair };
}

function makeScreen() {
  const canvas = document.createElement("canvas");
  canvas.width = 768; canvas.height = 336;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const bands = ["#f2c166", "#ff7a59", "#c2a8ff", "#72c6ff", "#ffd9a0"];
  const sparks = Array.from({ length: 70 }, () => [Math.random() * 768, Math.random() * 336, Math.random() * 1.8 + 0.4, Math.random() * 6]);
  function draw(t) {
    const w = canvas.width, h = canvas.height;
    ctx.globalCompositeOperation = "source-over";
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#07040a"); bg.addColorStop(1, "#160a10");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    bands.forEach((c, k) => {
      const base = h * (0.34 + k * 0.12);
      const grd = ctx.createLinearGradient(0, base - 100, 0, base + 52);
      grd.addColorStop(0, "rgba(0,0,0,0)"); grd.addColorStop(0.62, c + "55"); grd.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 16) {
        const y = base + Math.sin(x * 0.0067 + t * 0.5 + k * 1.3) * 34 + Math.sin(x * 0.017 - t * 0.9 + k * 2.1) * 12;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    });
    for (const [sx, sy, sr, ph] of sparks) {
      const y = (sy - t * 12 * sr) % h, yy = y < 0 ? y + h : y;
      ctx.fillStyle = `rgba(255,230,190,${0.25 + 0.3 * Math.sin(t * 2 + ph)})`;
      ctx.beginPath(); ctx.arc(sx, yy, sr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(255,190,120,0.25)"; ctx.shadowBlur = 14;
    ctx.fillStyle = "rgba(255,244,228,0.9)";
    const cs = getComputedStyle(document.body);
    const tf = cs.getPropertyValue("--f-title").trim() || "Arial", bf = cs.getPropertyValue("--f-body").trim() || "Arial";
    const up = cs.getPropertyValue("--t-tt").trim() === "uppercase";
    ctx.font = `${up ? 500 : 700} 60px ${tf}`;
    if ("letterSpacing" in ctx) ctx.letterSpacing = "10px";
    ctx.fillText(EVENT.title.toUpperCase(), w / 2, h * 0.5);
    ctx.shadowBlur = 8;
    ctx.font = `700 17px ${bf}`;
    if ("letterSpacing" in ctx) ctx.letterSpacing = "7px";
    ctx.fillStyle = "rgba(236,226,210,0.8)";
    ctx.fillText(`${EVENT.subtitle.toUpperCase()}  ·  ${EVENT.dateShort.toUpperCase()}`, w / 2, h * 0.6);
    ctx.shadowBlur = 0;
    tex.needsUpdate = true;
  }
  draw(0);
  return { tex, draw };
}

function curtain(width, height, folds, color) {
  const g = new THREE.PlaneGeometry(width, height, folds * 8, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setZ(i, Math.sin((x / width) * folds * Math.PI * 2) * 0.22 + Math.sin((x / width) * folds * 5.3) * 0.05);
  }
  g.computeVertexNormals();
  const tex = noiseTexture({ base: [96, 14, 24], amount: 18, seed: 11 });
  tex.repeat.set(4, 8);
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, map: tex, roughness: 0.8, side: THREE.DoubleSide }));
}

export function buildScene(seatMap, renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#050304");
  scene.fog = new THREE.FogExp2("#070405", 0.0075);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;

  const updaters = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);

  // ---------- materials ----------
  const wallWood = woodTexture({ base: [58, 30, 18], slats: 16, seed: 5 }); wallWood.repeat.set(26, 2.5);
  const panelWood = woodTexture({ base: [70, 36, 20], seed: 9 }); panelWood.repeat.set(30, 1);
  const stageWood = woodTexture({ base: [42, 24, 15], slats: 8, seed: 13 }); stageWood.repeat.set(5, 3); stageWood.rotation = Math.PI / 2;
  const carpet = noiseTexture({ base: [52, 14, 18], amount: 22, seed: 2 }); carpet.repeat.set(60, 60);
  const mats = {
    wall: new THREE.MeshStandardMaterial({ map: wallWood, roughness: 0.62, metalness: 0.0, side: THREE.BackSide, emissive: "#ffb070", emissiveMap: wallWood, emissiveIntensity: 0.55 }),
    wallFront: new THREE.MeshStandardMaterial({ map: wallWood, roughness: 0.62, emissive: "#ffb070", emissiveMap: wallWood, emissiveIntensity: 0.55 }),
    panel: new THREE.MeshStandardMaterial({ map: panelWood, roughness: 0.45, metalness: 0.05 }),
    carpet: new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.95 }),
    gold: new THREE.MeshStandardMaterial({ color: "#c9a253", metalness: 1, roughness: 0.28, emissive: "#3a2808", emissiveIntensity: 0.6 }),
    dark: new THREE.MeshStandardMaterial({ color: "#120b0a", roughness: 0.8 }),
    plaster: new THREE.MeshStandardMaterial({ color: "#241713", roughness: 0.9 }),
    stage: new THREE.MeshStandardMaterial({ map: stageWood, roughness: 0.32, metalness: 0.1 }),
    warm: new THREE.MeshBasicMaterial({ color: "#ffcf8a", toneMapped: false }),
    warmSoft: new THREE.MeshBasicMaterial({ color: "#b8742e", toneMapped: false }),
  };

  // ---------- room ----------
  const envelope = new THREE.Mesh(new THREE.BoxGeometry(104, 60, 116), new THREE.MeshStandardMaterial({ color: "#080506", roughness: 1, side: THREE.BackSide }));
  envelope.position.set(0, 29.5, 10);
  scene.add(envelope);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(104, 116), mats.carpet);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.02, 10); floor.receiveShadow = true;
  scene.add(floor);

  // curved wood wall around the audience (inside face only, so the camera can look in from outside)
  const WALL_H = 32;
  const wallA0 = -100 * DEG, wallLen = 200 * DEG;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(HALL_R, HALL_R, WALL_H, 160, 1, true, wallA0, wallLen), mats.wall);
  wall.position.set(CENTER.x, WALL_H / 2, CENTER.z); wall.receiveShadow = true;
  scene.add(wall);
  // splayed side walls joining the curved wall to the stage frame
  for (const sx of [-1, 1]) {
    const a = 100 * DEG;
    const p1 = new THREE.Vector3(CENTER.x + sx * HALL_R * Math.sin(a), 0, CENTER.z + HALL_R * Math.cos(a));
    const p2 = new THREE.Vector3(sx * 20, 0, -1.5);
    const len = p1.distanceTo(p2);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(len, WALL_H), mats.wallFront.clone());
    side.material.map = wallWood.clone(); side.material.map.repeat.set(len / 5, 2.5); side.material.map.needsUpdate = true;
    side.position.set((p1.x + p2.x) / 2, WALL_H / 2, (p1.z + p2.z) / 2);
    side.lookAt(side.position.x + sx * (p2.z - p1.z), WALL_H / 2, side.position.z - sx * (p2.x - p1.x));
    scene.add(side);
  }
  // wall sconces: small warm lights in two rows
  const sconceGeo = new RoundedBoxGeometry(0.35, 0.9, 0.18, 2, 0.06);
  const sconceSpots = [];
  for (let a = -96; a <= 96; a += 9) for (const y of [4.2, 21.5]) sconceSpots.push([a * DEG, y]);
  const sconces = new THREE.InstancedMesh(sconceGeo, new THREE.MeshBasicMaterial({ color: "#ffc47a", toneMapped: false }), sconceSpots.length);
  sconceSpots.forEach(([a, y], i) => {
    q.setFromAxisAngle(UP, a);
    sconces.setMatrixAt(i, m.compose(v.set(CENTER.x + (HALL_R - 0.15) * Math.sin(a), y, CENTER.z + (HALL_R - 0.15) * Math.cos(a)), q, one));
  });
  scene.add(sconces);
  // soft glow halos on the wall behind each sconce
  const halo = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(
    sconceSpots.flatMap(([a, y]) => [CENTER.x + (HALL_R - 0.4) * Math.sin(a), y, CENTER.z + (HALL_R - 0.4) * Math.cos(a)]), 3)),
    new THREE.PointsMaterial({ size: 4.2, map: dotTexture(), color: "#ff9c4a", transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  scene.add(halo);
  // gold band along the top of the wall
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(arcCurve(HALL_R - 0.25, wallA0 + 0.02, wallA0 + wallLen - 0.02, WALL_H - 0.6), 160, 0.12, 6), mats.gold));

  // ceiling with warm cove rings and downlights
  // a flat ceiling that faces down only, so it hides itself when the camera is above it
  const ceiling = new THREE.Mesh(new THREE.CircleGeometry(HALL_R + 0.5, 120, -10 * DEG, 200 * DEG).rotateX(Math.PI / 2), mats.plaster);
  ceiling.position.set(CENTER.x, WALL_H, CENTER.z);
  scene.add(ceiling);
  for (const [r, y] of [[14, WALL_H - 0.1], [24, WALL_H - 0.1], [34, WALL_H - 0.1]]) {
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(arcCurve(r, -80 * DEG, 80 * DEG, y), 120, 0.07, 6), mats.warmSoft));
  }
  const downs = [];
  for (let r = 10; r < 42; r += 4) for (let a = -84; a <= 84; a += 360 / (r * 1.1)) downs.push(CENTER.x + r * Math.sin(a * DEG), WALL_H - 0.05, CENTER.z + r * Math.cos(a * DEG));
  scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(downs, 3)),
    new THREE.PointsMaterial({ size: 0.55, map: dotTexture(), color: "#ffd9a6", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));

  // ---------- stage ----------
  const stage = new THREE.Mesh(new THREE.BoxGeometry(36, 1.6, 18), mats.stage);
  stage.position.set(0, 0.8, -9); stage.receiveShadow = true; stage.castShadow = true;
  scene.add(stage);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(36.1, 1.5, 0.15), mats.panel);
  apron.position.set(0, 0.76, 0.02); scene.add(apron);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(36.2, 0.08, 0.2), mats.gold);
  lip.position.set(0, 1.6, 0.05); scene.add(lip);
  // footlights
  const footGeo = new THREE.BoxGeometry(0.5, 0.06, 0.06);
  const foot = new THREE.InstancedMesh(footGeo, mats.warm, 30);
  for (let i = 0; i < 30; i++) foot.setMatrixAt(i, m.compose(v.set(-17 + i * (34 / 29), 1.0, 0.12), q.identity(), one));
  scene.add(foot);
  // back wall of the stage
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(40, 26, 1), mats.dark);
  backWall.position.set(0, 13, -18.6); scene.add(backWall);

  // proscenium: wood columns with gold edges, and a header
  for (const sx of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(3, 25, 3), mats.panel);
    col.position.set(sx * 19.5, 12.5, -1.5); scene.add(col);
    for (const dx of [-1.5, 1.5]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 25, 0.1), mats.gold);
      edge.position.set(sx * 19.5 + dx, 12.5, 0.02); scene.add(edge);
    }
  }
  const header = new THREE.Mesh(new THREE.BoxGeometry(42, 3.2, 3), mats.panel);
  header.position.set(0, 23.4, -1.5); scene.add(header);
  for (const dy of [-1.6, 1.6]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(42, 0.1, 0.1), mats.gold);
    e.position.set(0, 23.4 + dy, 0.02); scene.add(e);
  }
  // red velvet curtains and valance
  for (const sx of [-1, 1]) {
    const c = curtain(4.2, 21.6, 6, "#7a1220");
    c.position.set(sx * 16.0, 1.6 + 10.8, -1.2); scene.add(c);
  }
  const valance = curtain(36, 3.4, 22, "#7a1220");
  valance.position.set(0, 20.1, -1.0); scene.add(valance);

  // LED screen
  const screen = makeScreen();
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(25, 11), new THREE.MeshBasicMaterial({ map: screen.tex, toneMapped: false }));
  scr.position.set(0, 9.8, -16.4);
  scene.add(scr);
  const scrFrame = new THREE.Mesh(new THREE.BoxGeometry(25.8, 11.8, 0.3), mats.dark);
  scrFrame.position.set(0, 9.8, -16.6); scene.add(scrFrame);
  let lastDraw = -1;
  updaters.push((t) => { if (t - lastDraw > 1 / 20) { screen.draw(t); lastDraw = t; } });

  // orchestra: seated players with chairs, stands with little lamps, a grand piano
  const pp = personParts();
  const playerMat = new THREE.MeshStandardMaterial({ color: "#0d0d12", roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: "#c08a64", roughness: 0.6 });
  const chairGeo = mergeGeometries([new THREE.BoxGeometry(0.5, 0.06, 0.5).translate(0, 0.46, 0), new THREE.BoxGeometry(0.5, 0.5, 0.05).translate(0, 0.72, 0.24),
    new THREE.CylinderGeometry(0.02, 0.02, 0.46, 6).translate(0.2, 0.23, 0.2), new THREE.CylinderGeometry(0.02, 0.02, 0.46, 6).translate(-0.2, 0.23, 0.2),
    new THREE.CylinderGeometry(0.02, 0.02, 0.46, 6).translate(0.2, 0.23, -0.2), new THREE.CylinderGeometry(0.02, 0.02, 0.46, 6).translate(-0.2, 0.23, -0.2)]);
  const standGeo = mergeGeometries([new THREE.CylinderGeometry(0.015, 0.015, 1.1, 6).translate(0, 0.55, 0), new THREE.BoxGeometry(0.5, 0.36, 0.02).rotateX(-0.45).translate(0, 1.15, 0)]);
  const metal = new THREE.MeshStandardMaterial({ color: "#1b1b1f", metalness: 0.8, roughness: 0.35 });
  const players = [];
  for (const [r, n, a] of [[7, 9, 62], [10, 11, 58], [13, 9, 46]]) for (let i = 0; i < n; i++) players.push([r, -a + (2 * a * i) / (n - 1)]);
  const lampSpots = [], playerMats = [];
  for (const [r, aDeg] of players) {
    const a = aDeg * DEG;
    const x = r * Math.sin(a), z = -14.5 + r * Math.cos(a) * 0.62;
    if (z > -1.5 || Math.abs(x) > 15.5) continue;
    const gm = new THREE.Matrix4().compose(new THREE.Vector3(x, 1.6, z), new THREE.Quaternion().setFromAxisAngle(UP, Math.PI + a * 0.8), one);
    playerMats.push(gm);
    lampSpots.push(new THREE.Vector3(0, 1.36, -0.9).applyMatrix4(gm));
  }
  // the whole orchestra in a few draw calls
  const standOffset = new THREE.Matrix4().makeTranslation(0, 0, -0.85);
  const bodyOffset = new THREE.Matrix4().makeTranslation(0, -0.02, 0);
  for (const [geo, mat, off] of [[chairGeo, metal, null], [pp.body, playerMat, bodyOffset], [pp.head, skinMat, bodyOffset], [pp.hair, playerMat, bodyOffset], [standGeo, metal, standOffset]]) {
    const im = new THREE.InstancedMesh(geo, mat, playerMats.length);
    playerMats.forEach((gm, k) => im.setMatrixAt(k, off ? gm.clone().multiply(off) : gm));
    im.castShadow = true;
    scene.add(im);
  }
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), mats.warm, lampSpots.length);
  lampSpots.forEach((p, i) => lamps.setMatrixAt(i, m.compose(p, q.identity(), one)));
  scene.add(lamps);
  const pianoMat = new THREE.MeshStandardMaterial({ color: "#060607", roughness: 0.14, metalness: 0.2 });
  const piano = new THREE.Group();
  const shape = new THREE.Shape(); shape.moveTo(-0.75, 0); shape.lineTo(0.75, 0); shape.lineTo(0.75, 1.4); shape.bezierCurveTo(0.75, 2.4, 0.1, 2.6, -0.2, 2.3); shape.lineTo(-0.75, 1.6); shape.closePath();
  const pbody = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }).rotateX(Math.PI / 2), pianoMat);
  pbody.position.y = 1.05;
  const lid = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }).rotateX(Math.PI / 2), pianoMat);
  lid.position.set(0.75, 1.07, 0); lid.rotation.z = 0.55; lid.position.x = 0.0;
  const keys = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.18), new THREE.MeshStandardMaterial({ color: "#efe9dd", roughness: 0.4 }));
  keys.position.set(0, 0.95, -0.1);
  const legs = [[-0.6, 0.2], [0.6, 0.2], [0, 2.0]].map(([x, z]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 8), pianoMat); l.position.set(x, 0.42, z); return l; });
  piano.add(pbody, lid, keys, ...legs);
  piano.position.set(-12.5, 1.6, -4.2); piano.rotation.y = 2.2;
  piano.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(piano);

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight("#ffd7b0", "#1a0c0a", 0.35));
  // stage wash from the front of house
  for (const [x, c, i] of [[-10, "#ffd2a0", 1100], [10, "#ffd2a0", 1100]]) {
    const s = new THREE.SpotLight(c, i, 80, 0.48, 0.7, 1.5);
    s.position.set(x, 26, 16); s.target.position.set(x * 0.4, 1.6, -7);
    scene.add(s, s.target);
  }
  // soft warm house light over the seats; this one draws the shadows
  const house = new THREE.SpotLight("#ffb46e", 880, 120, 0.85, 0.9, 1.5);
  house.position.set(0, 31, 12); house.target.position.set(0, 0, 18);
  house.castShadow = true; house.shadow.mapSize.set(1024, 1024); house.shadow.bias = -0.0004; house.shadow.radius = 4;
  house.shadow.camera.near = 5; house.shadow.camera.far = 70;
  scene.add(house, house.target);
  // warm grazing light on the walls
  const screenGlow = new THREE.PointLight("#ffb98a", 260, 60, 1.6);
  screenGlow.position.set(0, 9, -11); scene.add(screenGlow);
  updaters.push((t) => { screenGlow.intensity = 230 + 50 * Math.sin(t * 0.8); });

  // gentle haze beams from the stage truss
  const truss = new THREE.Mesh(new THREE.BoxGeometry(32, 0.45, 0.45), metal);
  truss.position.set(0, 18.6, -7); scene.add(truss);
  const beamGeo = new THREE.ConeGeometry(2.6, 15, 24, 6, true); beamGeo.translate(0, -7.5, 0);
  const beamMat = (c, strength) => new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(c) }, uStrength: { value: strength } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vView;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vView = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength; varying vec2 vUv; varying vec3 vN; varying vec3 vView;
      void main(){ float along = pow(vUv.y, 1.8); float edge = pow(abs(dot(normalize(vN), normalize(vView))), 1.6);
        gl_FragColor = vec4(uColor * uStrength * along * edge, 1.0); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  ["#ffd2a0", "#c2a8ff", "#ffe8c8", "#ff9a6a", "#ffe8c8", "#c2a8ff", "#ffd2a0"].forEach((c, i) => {
    const x = -13.5 + i * 4.5;
    const beam = new THREE.Mesh(beamGeo, beamMat(c, 0.09));
    beam.position.set(x, 18.4, -7); scene.add(beam);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
    head.position.set(x, 18.3, -7); scene.add(head);
    updaters.push((t) => { beam.rotation.z = Math.sin(t * 0.35 + i * 0.9) * 0.4; beam.rotation.x = 0.4 + Math.sin(t * 0.27 + i) * 0.2; });
  });

  // ---------- seat tiers ----------
  const riserMat = new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.95, color: "#d9c3c3" });
  const aisleSpots = [];
  for (const tier of TIERS) {
    const a0 = (-tier.spread - 1.5) * DEG, a1 = (tier.spread + 1.5) * DEG;
    const geos = [];
    for (let r = 0; r < tier.rows; r++) {
      const r0 = tier.rStart + r * tier.depth, r1 = r0 + tier.depth;
      const yTop = tier.y0 + r * tier.rise;
      const yBottom = tier.floating ? tier.y0 - 1.3 : -0.01;
      geos.push(ringSlab(r0, r1, a0, a1, yBottom, yTop));
      // little step lights along each aisle
      const secW = (2 * tier.spread - (tier.sections - 1) * 2.2) / tier.sections;
      for (let s = 1; s < tier.sections; s++) {
        const a = (-tier.spread + s * secW + (s - 0.5) * 2.2) * DEG;
        aisleSpots.push([CENTER.x + (r0 + 0.08) * Math.sin(a), yTop + 0.03, CENTER.z + (r0 + 0.08) * Math.cos(a), a]);
      }
    }
    const risers = new THREE.Mesh(mergeGeometries(geos), riserMat);
    risers.receiveShadow = true;
    scene.add(risers);
    const rr = tier.rStart;
    if (tier.floating) {
      // balcony front: wood panel, gold rail on top, warm light strip underneath
      const front = new THREE.Mesh(ringSlab(rr - 0.35, rr - 0.05, a0, a1, tier.y0 - 1.6, tier.y0 + 0.95), mats.panel);
      front.castShadow = true;
      scene.add(front);
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(arcCurve(rr - 0.2, a0, a1, tier.y0 + 1.0), 120, 0.07, 8), mats.gold));
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(arcCurve(rr - 0.38, a0, a1, tier.y0 + 0.2), 120, 0.035, 6), mats.gold));
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(arcCurve(rr - 0.3, a0, a1, tier.y0 - 1.62), 120, 0.05, 6), mats.warm));
      for (let k = -3; k <= 3; k++) {
        const a = (k / 3) * tier.spread * 0.85 * DEG;
        const r2 = tier.rStart + tier.rows * tier.depth - 0.6;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, tier.y0 - 1.3, 16), mats.panel);
        col.position.set(CENTER.x + r2 * Math.sin(a), (tier.y0 - 1.3) / 2, CENTER.z + r2 * Math.cos(a));
        scene.add(col);
      }
    } else {
      scene.add(new THREE.Mesh(ringSlab(rr - 0.12, rr - 0.02, a0, a1, 0, tier.y0 + 0.5), mats.panel));
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(arcCurve(rr - 0.07, a0, a1, tier.y0 + 0.52), 120, 0.04, 6), mats.gold));
    }
  }
  const aisle = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.04, 0.05), mats.warm, aisleSpots.length);
  aisleSpots.forEach(([x, y, z, a], i) => { q.setFromAxisAngle(UP, a); aisle.setMatrixAt(i, m.compose(v.set(x, y, z), q, one)); });
  scene.add(aisle);

  // ---------- seats ----------
  // Every seat has a light far-away version; the seats near the camera swap to the detailed chair.
  const { seats } = seatMap;
  const cg = chairGeometries();
  const vt = velvetTextures();
  const glowPatch = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aGlow;\nvarying vec3 vGlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = aGlow;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGlow;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow;\n{ float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.5); totalEmissiveRadiance += diffuseColor.rgb * rim * 0.45; }");
  };
  const velvet = new THREE.MeshStandardMaterial({ color: "#ffffff", map: vt.map, normalMap: vt.normal, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.86 });
  velvet.onBeforeCompile = glowPatch;
  const velvetFar = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.86 });
  velvetFar.onBeforeCompile = glowPatch;
  const walnut = new THREE.MeshStandardMaterial({ color: "#5a3a26", map: panelWood, roughness: 0.48, metalness: 0.02 });
  const armWood = new THREE.MeshStandardMaterial({ color: "#8a5a36", map: panelWood, roughness: 0.38 });
  const brass = new THREE.MeshStandardMaterial({ map: numberAtlas(), metalness: 0.75, roughness: 0.35 });
  brass.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aNum;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = (vMapUv + vec2(mod(aNum, 8.0), 7.0 - floor(aNum / 8.0))) / 8.0;");
  };

  const N = seats.length, MAXD = 380;
  const seatMatrices = seats.map((s) => { q.setFromAxisAngle(UP, s.theta); return new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y, s.z), q, one); });
  const seatMesh = new THREE.InstancedMesh(cg.simple, velvetFar, N);
  const glow = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
  seatMesh.geometry.setAttribute("aGlow", glow);
  seats.forEach((s, i) => { seatMesh.setMatrixAt(i, seatMatrices[i]); seatMesh.setColorAt(i, new THREE.Color("#6e1019")); });
  seatMesh.castShadow = true; seatMesh.receiveShadow = true;
  const pickMesh = new THREE.InstancedMesh(cg.pick, new THREE.MeshBasicMaterial(), N);
  pickMesh.visible = false;
  seats.forEach((s, i) => pickMesh.setMatrixAt(i, seatMatrices[i]));
  pickMesh.computeBoundingSphere();

  const dVelvet = new THREE.InstancedMesh(cg.velvet, velvet, MAXD);
  const dGlow = new THREE.InstancedBufferAttribute(new Float32Array(MAXD * 3), 3);
  dVelvet.geometry.setAttribute("aGlow", dGlow);
  dVelvet.setColorAt(0, new THREE.Color());
  const dFrame = new THREE.InstancedMesh(cg.frame, walnut, MAXD);
  const dArms = new THREE.InstancedMesh(cg.arms, armWood, MAXD);
  const dPlate = new THREE.InstancedMesh(cg.plate, brass, MAXD);
  const aNum = new THREE.InstancedBufferAttribute(new Float32Array(MAXD), 1);
  dPlate.geometry.setAttribute("aNum", aNum);
  const detail = [dVelvet, dFrame, dArms, dPlate];
  detail.forEach((m) => { m.count = 0; m.receiveShadow = true; m.frustumCulled = false; });
  scene.add(seatMesh, pickMesh, ...detail);

  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  let near = [];
  const lodPos = new THREE.Vector3(1e9, 0, 0);
  function syncDetailColors() {
    const c = seatMesh.instanceColor.array, g = glow.array, dc = dVelvet.instanceColor.array, dg = dGlow.array;
    for (let k = 0; k < near.length; k++) {
      const i = near[k] * 3, j = k * 3;
      dc[j] = c[i]; dc[j + 1] = c[i + 1]; dc[j + 2] = c[i + 2];
      dg[j] = g[i]; dg[j + 1] = g[i + 1]; dg[j + 2] = g[i + 2];
    }
    dVelvet.instanceColor.needsUpdate = true; dGlow.needsUpdate = true;
  }
  function updateLOD(camPos, force) {
    if (!force && camPos.distanceToSquared(lodPos) < 1.5 * 1.5) return;
    lodPos.copy(camPos);
    const R2 = 14 * 14;
    const list = [];
    for (let i = 0; i < N; i++) {
      const s = seats[i];
      const d = (s.x - camPos.x) ** 2 + (s.y - camPos.y) ** 2 + (s.z - camPos.z) ** 2;
      if (d < R2) list.push([d, i]);
    }
    list.sort((a, b) => a[0] - b[0]);
    const next = list.slice(0, MAXD).map((e) => e[1]);
    for (const i of near) seatMesh.setMatrixAt(i, seatMatrices[i]);
    for (let k = 0; k < next.length; k++) {
      const i = next[k];
      seatMesh.setMatrixAt(i, ZERO);
      for (const m of detail) m.setMatrixAt(k, seatMatrices[i]);
      aNum.array[k] = Math.min(63, seats[i].number - 1);
    }
    near = next;
    for (const m of detail) { m.count = near.length; m.instanceMatrix.needsUpdate = true; }
    aNum.needsUpdate = true;
    seatMesh.instanceMatrix.needsUpdate = true;
    syncDetailColors();
  }

  // ---------- audience ----------
  const clothes = ["#1b1d24", "#2a2e38", "#3b2f2a", "#1e2a33", "#4a3c33", "#5a1e24", "#2d3a2f", "#cfc8bb", "#76675a", "#141519", "#3d3550", "#6b5137"].map((c) => new THREE.Color(c));
  const skins = ["#f0c8a4", "#dfab83", "#c58a5f", "#a66e48", "#7a4e32", "#583724"].map((c) => new THREE.Color(c));
  const hairs = ["#17120e", "#2a1c13", "#4a301f", "#6b4a2e", "#0e0c0b", "#8a6a4a", "#b5ada4", "#1d1612"].map((c) => new THREE.Color(c));
  const bodyMesh = new THREE.InstancedMesh(pp.body, new THREE.MeshStandardMaterial({ roughness: 0.85 }), seats.length);
  const headMesh = new THREE.InstancedMesh(pp.head, new THREE.MeshStandardMaterial({ roughness: 0.55 }), seats.length);
  const hairMesh = new THREE.InstancedMesh(pp.hair, new THREE.MeshStandardMaterial({ roughness: 0.75 }), seats.length);
  const v2 = new THREE.Vector3();
  let crowd = 0;
  function addPerson(seat) {
    const h = Math.abs(Math.sin(seat.index * 12.9898) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin(seat.index * 78.233) * 12345.678) % 1;
    q.setFromAxisAngle(UP, seat.theta + (h - 0.5) * 0.35);
    const sc = 0.92 + h2 * 0.14;
    m.compose(v.set(seat.x, seat.y, seat.z), q, v2.set(sc * (0.95 + h * 0.1), sc, sc));
    bodyMesh.setMatrixAt(crowd, m); headMesh.setMatrixAt(crowd, m); hairMesh.setMatrixAt(crowd, m);
    bodyMesh.setColorAt(crowd, clothes[Math.floor(h * clothes.length)]);
    headMesh.setColorAt(crowd, skins[Math.floor(h2 * skins.length)]);
    hairMesh.setColorAt(crowd, hairs[Math.floor(((h + h2) % 1) * hairs.length)]);
    crowd++;
    for (const mesh of [bodyMesh, headMesh, hairMesh]) {
      mesh.count = crowd; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    }
  }
  for (const mesh of [bodyMesh, headMesh, hairMesh]) { mesh.count = 0; mesh.castShadow = true; mesh.receiveShadow = true; }
  for (const s of seats) if (s.sold) addPerson(s);
  scene.add(bodyMesh, headMesh, hairMesh);

  // marker over the seat under the pointer
  const marker = new THREE.Group();
  const pin = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 20).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: "#fff3dc", toneMapped: false }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.03, 8, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#f2c166", toneMapped: false }));
  pin.position.y = 1.9; ring.position.y = 1.2;
  marker.add(pin, ring); marker.visible = false;
  scene.add(marker);
  updaters.push((t) => { pin.position.y = 1.9 + Math.sin(t * 4) * 0.1; ring.scale.setScalar(1 + 0.12 * Math.sin(t * 4)); });

  return { scene, seatMesh, pickMesh, glow, house, addPerson, marker, updateLOD, syncDetailColors, update: (t) => updaters.forEach((f) => f(t)) };
}
