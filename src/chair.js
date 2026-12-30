// A real theatre chair: padded seat and curved, tufted back in velvet, wooden side standards and armrests,
// a back shell with a small brass seat-number plate. Plus a light version for seats far from the camera.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const nonIndexed = (g) => (g.index ? g.toNonIndexed() : g);
const merge = (list) => mergeGeometries(list.map((g) => { const n = nonIndexed(g); n.deleteAttribute("uv1"); return n; }));

// bend a part around the sitter: the sides come forward a little
function bend(g, amount, halfW) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / halfW; p.setZ(i, p.getZ(i) - amount * x * x); }
  g.computeVertexNormals();
  return g;
}
// puff up the top of a cushion
function puff(g, amount, hw, hd) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) <= 0) continue;
    const x = p.getX(i) / hw, z = p.getZ(i) / hd;
    p.setY(i, p.getY(i) + amount * Math.max(0, 1 - x * x) * Math.max(0, 1 - z * z));
  }
  g.computeVertexNormals();
  return g;
}

function standardShape() {
  // side profile of the wooden standard (x of the shape = depth towards the back, y = height)
  const s = new THREE.Shape();
  s.moveTo(-0.2, 0);
  s.lineTo(-0.24, 0.5);
  s.quadraticCurveTo(-0.27, 0.66, -0.16, 0.66);
  s.lineTo(0.22, 0.66);
  s.quadraticCurveTo(0.27, 0.66, 0.26, 0.58);
  s.lineTo(0.22, 0);
  s.closePath();
  return s;
}

export function chairGeometries() {
  // ---- velvet parts ----
  const cushion = puff(new RoundedBoxGeometry(0.5, 0.13, 0.47, 2, 0.055), 0.028, 0.25, 0.235);
  cushion.translate(0, 0.44, -0.03);
  const back = bend(new RoundedBoxGeometry(0.5, 0.66, 0.1, 2, 0.045), 0.05, 0.25);
  back.rotateX(-0.16); back.translate(0, 0.84, 0.22);
  const velvet = merge([cushion, back]);

  // ---- wood / shell parts ----
  const shell = bend(new RoundedBoxGeometry(0.52, 0.72, 0.035, 1, 0.015), 0.05, 0.26);
  shell.rotateX(-0.16); shell.translate(0, 0.85, 0.285);
  const std = new THREE.ExtrudeGeometry(standardShape(), { depth: 0.035, bevelEnabled: false, curveSegments: 5 });
  std.rotateY(Math.PI / 2);
  const stdL = std.clone(); stdL.translate(-0.3, 0, 0);
  const stdR = std.clone(); stdR.translate(0.265, 0, 0);
  const pan = new THREE.BoxGeometry(0.48, 0.05, 0.42); pan.translate(0, 0.355, -0.02);
  const frame = merge([shell, stdL, stdR, pan]);

  const armL = new RoundedBoxGeometry(0.075, 0.035, 0.48, 1, 0.014); armL.translate(-0.283, 0.678, 0.02);
  const armR = armL.clone(); armR.translate(0.566, 0, 0);
  const arms = merge([armL, armR]);

  // brass number plate on the back of the chair
  const plate = new THREE.PlaneGeometry(0.11, 0.045);
  plate.rotateX(-0.16); plate.translate(0, 1.07, 0.31);

  // ---- light version for far away ----
  const fc = new THREE.BoxGeometry(0.5, 0.14, 0.46); fc.translate(0, 0.44, -0.03);
  const fb = new THREE.BoxGeometry(0.5, 0.7, 0.12); fb.rotateX(-0.16); fb.translate(0, 0.85, 0.24);
  const fs = new THREE.BoxGeometry(0.04, 0.66, 0.48); fs.translate(-0.285, 0.33, 0.02);
  const fs2 = fs.clone(); fs2.translate(0.57, 0, 0);
  const simple = merge([fc, fb, fs, fs2]);

  const pick = new THREE.BoxGeometry(0.6, 1.1, 0.6); pick.translate(0, 0.55, 0.02);
  return { velvet, frame, arms, plate, simple, pick };
}

// Velvet: soft fibre noise, with stitched channels on the backrest drawn into a normal map.
export function velvetTextures() {
  const N = 256;
  const c = document.createElement("canvas"); c.width = c.height = N;
  const g = c.getContext("2d");
  const img = g.createImageData(N, N);
  const height = new Float32Array(N * N);
  let seed = 9; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const n = rnd();
    // 4 vertical channels across the texture (seams pulled in)
    const u = (x / N) * 4; const d = Math.abs(u - Math.round(u));
    const seam = d < 0.04 ? -1 + d * 25 : 0;
    height[y * N + x] = n * 0.15 + seam * 0.9;
    const v = 228 + n * 27 + (seam < 0 ? seam * 70 : 0);
    const i = (y * N + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping;
  // normal map from the height field
  const c2 = document.createElement("canvas"); c2.width = c2.height = N;
  const g2 = c2.getContext("2d"); const nimg = g2.createImageData(N, N);
  const H = (x, y) => height[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * 2.2, dy = (H(x, y + 1) - H(x, y - 1)) * 2.2;
    const len = Math.hypot(dx, dy, 1);
    const i = (y * N + x) * 4;
    nimg.data[i] = (-dx / len * 0.5 + 0.5) * 255; nimg.data[i + 1] = (-dy / len * 0.5 + 0.5) * 255; nimg.data[i + 2] = (1 / len * 0.5 + 0.5) * 255; nimg.data[i + 3] = 255;
  }
  g2.putImageData(nimg, 0, 0);
  const normal = new THREE.CanvasTexture(c2);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  return { map, normal };
}

// 8 x 8 grid of seat numbers 1..64 on a brass plate
export function numberAtlas() {
  const S = 64, c = document.createElement("canvas"); c.width = S * 8; c.height = (S / 2.4) * 8 * 2.4;
  c.height = S * 8;
  const g = c.getContext("2d");
  for (let n = 0; n < 64; n++) {
    const cx = (n % 8) * S, cy = Math.floor(n / 8) * S;
    const grd = g.createLinearGradient(cx, cy, cx, cy + S);
    grd.addColorStop(0, "#b8964f"); grd.addColorStop(1, "#8a6a32");
    g.fillStyle = grd; g.fillRect(cx, cy, S, S);
    g.fillStyle = "#2a1d0c"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "700 34px Inter, Arial, sans-serif";
    g.fillText(String(n + 1), cx + S / 2, cy + S / 2 + 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
