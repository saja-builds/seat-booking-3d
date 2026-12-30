// Small textures drawn in code, so the page needs no image files.
import * as THREE from "three";

function canvas(w, h) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  return [c, c.getContext("2d")];
}
function rnd(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

export function woodTexture({ base = [74, 40, 24], slats = 0, seed = 7 } = {}) {
  const [c, g] = canvas(512, 512);
  const r = rnd(seed);
  g.fillStyle = `rgb(${base.join(",")})`; g.fillRect(0, 0, 512, 512);
  // long grain lines
  for (let i = 0; i < 260; i++) {
    const x = r() * 512, w = 0.5 + r() * 2.5, k = (r() - 0.5) * 0.5;
    g.strokeStyle = `rgba(${k > 0 ? "255,220,180" : "20,8,2"},${Math.abs(k) * 0.35})`;
    g.lineWidth = w; g.beginPath(); g.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 32) g.lineTo(x + Math.sin(y * 0.02 + i) * 3, y);
    g.stroke();
  }
  // a few knots
  for (let i = 0; i < 4; i++) {
    const x = r() * 512, y = r() * 512;
    const rg = g.createRadialGradient(x, y, 0, x, y, 14);
    rg.addColorStop(0, "rgba(20,8,2,0.45)"); rg.addColorStop(1, "rgba(20,8,2,0)");
    g.fillStyle = rg; g.fillRect(x - 16, y - 16, 32, 32);
  }
  if (slats) {
    const sw = 512 / slats;
    for (let i = 0; i < slats; i++) {
      g.fillStyle = "rgba(0,0,0,0.75)"; g.fillRect(i * sw, 0, sw * 0.18, 512);
      g.fillStyle = "rgba(255,210,160,0.06)"; g.fillRect(i * sw + sw * 0.18, 0, sw * 0.06, 512);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

export function noiseTexture({ base = [60, 14, 20], amount = 26, seed = 3, size = 256 } = {}) {
  const [c, g] = canvas(size, size);
  const img = g.createImageData(size, size); const r = rnd(seed);
  for (let i = 0; i < size * size; i++) {
    const n = (r() - 0.5) * amount;
    img.data[i * 4] = base[0] + n; img.data[i * 4 + 1] = base[1] + n * 0.5; img.data[i * 4 + 2] = base[2] + n * 0.5; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// soft round dot used for small lights
export function dotTexture() {
  const [c, g] = canvas(64, 64);
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(0.2, "rgba(255,226,180,0.85)"); rg.addColorStop(1, "rgba(255,226,180,0)");
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
