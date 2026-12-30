import * as THREE from "three";

// Procedural floor textures (no image downloads). scaleM = how many metres one texture covers.
const SPEC = {
  oak: { scaleM: 1.2, rough: 0.55 },
  walnut: { scaleM: 1.2, rough: 0.5 },
  marble: { scaleM: 1.6, rough: 0.2 },
  tile: { scaleM: 0.6, rough: 0.4 },
  concrete: { scaleM: 2.0, rough: 0.75 },
};
export const floorRough = (t) => (SPEC[t] || SPEC.oak).rough;

function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function noise(ctx, size, r, amount, step = 2) {
  for (let i = 0; i < (size * size) / 60; i++) {
    const v = r() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${r() * amount})`;
    ctx.fillRect(r() * size, r() * size, step, step);
  }
}
function planks(ctx, S, base, vary, r) {
  const rows = 6,
    h = S / rows;
  for (let row = 0; row < rows; row++) {
    const joint = r() * S;
    for (const [x0, x1] of [
      [0, joint],
      [joint, S],
    ]) {
      const k = (r() - 0.5) * vary;
      ctx.fillStyle = `rgb(${base[0] + k},${base[1] + k * 0.8},${base[2] + k * 0.6})`;
      ctx.fillRect(x0, row * h, x1 - x0, h);
      ctx.strokeStyle = "rgba(0,0,0,0.16)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x0, row * h, x1 - x0, h);
      for (let g = 0; g < 9; g++) {
        const y = row * h + r() * h;
        ctx.strokeStyle = `rgba(${r() > 0.5 ? "60,35,10" : "255,235,200"},${0.04 + r() * 0.08})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.bezierCurveTo(x0 + (x1 - x0) * 0.3, y + (r() - 0.5) * 4, x0 + (x1 - x0) * 0.7, y + (r() - 0.5) * 4, x1, y);
        ctx.stroke();
      }
    }
  }
}
const cache = new Map();
export function floorTexture(type) {
  if (cache.has(type)) return cache.get(type);
  const S = 512,
    c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d"),
    r = rng(type.length * 977 + type.charCodeAt(0));
  if (type === "oak") planks(ctx, S, [196, 160, 112], 26, r);
  else if (type === "walnut") planks(ctx, S, [105, 72, 48], 20, r);
  else if (type === "marble") {
    ctx.fillStyle = "#f0eeea";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 14; i++) {
      ctx.strokeStyle = `rgba(110,115,125,${0.08 + r() * 0.18})`;
      ctx.lineWidth = 0.6 + r() * 2.2;
      ctx.beginPath();
      let x = r() * S,
        y = 0;
      ctx.moveTo(x, y);
      while (y < S) {
        x += (r() - 0.5) * 70;
        y += 30 + r() * 40;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    noise(ctx, S, r, 0.05);
  } else if (type === "tile") {
    ctx.fillStyle = "#b9bbbb";
    ctx.fillRect(0, 0, S, S);
    noise(ctx, S, r, 0.1, 3);
    ctx.strokeStyle = "#7d7f80";
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, S, S);
  } else {
    // concrete
    ctx.fillStyle = "#aaa8a3";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "0,0,0"},${r() * 0.05})`;
      ctx.beginPath();
      ctx.arc(r() * S, r() * S, 20 + r() * 80, 0, 7);
      ctx.fill();
    }
    noise(ctx, S, r, 0.1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = (SPEC[type] || SPEC.oak).scaleM;
  t.repeat.set(1 / m, 1 / m);
  cache.set(type, t);
  return t;
}
