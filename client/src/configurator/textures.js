import * as THREE from "three";

// Procedural floor textures (no image downloads). scaleM = how many metres one texture covers.
const SPEC = {
  oak: { scaleM: 1.2, rough: 0.55 },
  walnut: { scaleM: 1.2, rough: 0.5 },
  marble: { scaleM: 1.6, rough: 0.2 },
  tile: { scaleM: 0.6, rough: 0.4 },
  concrete: { scaleM: 2.0, rough: 0.75 },
  lightoak: { scaleM: 1.2, rough: 0.55 },
  herringbone: { scaleM: 1.0, rough: 0.5 },
  beige: { scaleM: 0.8, rough: 0.28 },
  granite: { scaleM: 1.2, rough: 0.22 },
  terrazzo: { scaleM: 1.4, rough: 0.35 },
  grass: { scaleM: 2.2, rough: 1 },
  paving: { scaleM: 1.8, rough: 0.85 },
  gravel: { scaleM: 1.6, rough: 1 },
  deck: { scaleM: 1.4, rough: 0.7 },
  water: { scaleM: 3, rough: 0.06 },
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
  else if (type === "lightoak") planks(ctx, S, [226, 204, 168], 18, r);
  else if (type === "herringbone") {
    ctx.fillStyle = "#b88a5a";
    ctx.fillRect(0, 0, S, S);
    const bw = 64,
      bh = 16;
    for (let row = -2; row < S / bh + 2; row++) {
      for (let col = -2; col < S / bw + 2; col++) {
        const k = (r() - 0.5) * 30;
        ctx.save();
        ctx.translate(col * bw + (row % 2 ? bw / 2 : 0), row * bh);
        ctx.fillStyle = `rgb(${176 + k},${134 + k * 0.8},${92 + k * 0.6})`;
        ctx.fillRect(0, 0, bw - 1, bh - 1);
        ctx.strokeStyle = "rgba(0,0,0,0.18)";
        ctx.strokeRect(0, 0, bw - 1, bh - 1);
        ctx.restore();
      }
    }
  } else if (type === "beige") {
    ctx.fillStyle = "#e3d8c4";
    ctx.fillRect(0, 0, S, S);
    noise(ctx, S, r, 0.06, 3);
    ctx.strokeStyle = "#bfb39b";
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, S, S);
  } else if (type === "granite") {
    ctx.fillStyle = "#24262a";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "120,125,135"},${r() * 0.35})`;
      ctx.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2);
    }
  } else if (type === "terrazzo") {
    ctx.fillStyle = "#ece7de";
    ctx.fillRect(0, 0, S, S);
    const chips = ["#c9a98a", "#8f9a8b", "#b9c7d3", "#d8b9a6", "#5b5f66", "#e6c987"];
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = chips[Math.floor(r() * chips.length)];
      ctx.beginPath();
      const x = r() * S,
        y = r() * S,
        rr = 3 + r() * 9;
      ctx.moveTo(x + rr, y);
      for (let a = 1; a < 6; a++)
        ctx.lineTo(x + Math.cos(a * 1.05) * rr * (0.6 + r() * 0.6), y + Math.sin(a * 1.05) * rr * (0.6 + r() * 0.6));
      ctx.fill();
    }
  } else if (type === "grass") {
    ctx.fillStyle = "#7a9560";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 5200; i++) {
      const g = 90 + r() * 90;
      ctx.strokeStyle = `rgba(${g * 0.55},${g},${g * 0.35},${0.3 + r() * 0.5})`;
      ctx.lineWidth = 1 + r();
      const x = r() * S,
        y = r() * S;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 5, y - 3 - r() * 7);
      ctx.stroke();
    }
  } else if (type === "paving") {
    ctx.fillStyle = "#8f8a80";
    ctx.fillRect(0, 0, S, S);
    const n = 4,
      cell = S / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const k = (r() - 0.5) * 30;
        ctx.fillStyle = `rgb(${186 + k},${178 + k},${164 + k})`;
        ctx.fillRect(i * cell + 3, j * cell + 3, cell - 6, cell - 6);
      }
    noise(ctx, S, r, 0.09, 3);
  } else if (type === "gravel") {
    ctx.fillStyle = "#b9ae98";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) {
      const k = 120 + r() * 110;
      ctx.fillStyle = `rgb(${k},${k * 0.94},${k * 0.82})`;
      ctx.beginPath();
      ctx.arc(r() * S, r() * S, 1.5 + r() * 3.2, 0, 6.3);
      ctx.fill();
    }
  } else if (type === "deck") planks(ctx, S, [150, 108, 72], 22, r);
  else if (type === "water") {
    const gr = ctx.createLinearGradient(0, 0, S, S);
    gr.addColorStop(0, "#5fc3df");
    gr.addColorStop(1, "#2b95c2");
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = `rgba(255,255,255,${0.08 + r() * 0.18})`;
      ctx.lineWidth = 1 + r() * 2;
      const x = r() * S,
        y = r() * S;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 20, y - 8, x + 40, y + 8, x + 60 + r() * 30, y);
      ctx.stroke();
    }
  } else if (type === "walnut") planks(ctx, S, [105, 72, 48], 20, r);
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

// ---- wallpaper ----
// Drawn from the wall colour: the pattern ink is a shade lighter or darker than the base.
const wpCache = new Map();
export const wallpaperScaleM = 0.6;
function ink(base, amt) {
  const c = new THREE.Color(base),
    hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + (hsl.l > 0.55 ? -amt : amt))));
  return "#" + c.getHexString();
}
export function wallpaperCanvas(type, base, S = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d"),
    r = rng(type.length * 131 + type.charCodeAt(0));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);
  const dark = ink(base, 0.14),
    soft = ink(base, 0.07);
  if (type === "pinstripe") {
    ctx.fillStyle = dark;
    for (let x = 6; x < S; x += 16) ctx.fillRect(x, 0, 2, S);
  } else if (type === "stripe") {
    ctx.fillStyle = soft;
    for (let x = 0; x < S; x += 64) ctx.fillRect(x, 0, 32, S);
    ctx.fillStyle = dark;
    for (let x = 31; x < S; x += 64) ctx.fillRect(x, 0, 2, S);
  } else if (type === "lattice") {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    const n = 64;
    for (let i = -S; i < S * 2; i += n) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + S, S);
      ctx.moveTo(i, S);
      ctx.lineTo(i + S, 0);
      ctx.stroke();
    }
    ctx.fillStyle = soft;
    for (let x = 0; x < S; x += n)
      for (let y = 0; y < S; y += n) {
        ctx.beginPath();
        ctx.arc(x + n / 2, y + n / 2, 5, 0, 7);
        ctx.fill();
      }
  } else if (type === "dots") {
    ctx.fillStyle = dark;
    for (let y = 0; y < S; y += 32)
      for (let x = (y / 32) % 2 ? 16 : 0; x < S; x += 32) {
        ctx.beginPath();
        ctx.arc(x + 8, y + 8, 5, 0, 7);
        ctx.fill();
      }
  } else if (type === "leaf") {
    ctx.fillStyle = soft;
    for (let y = 0; y < S; y += 64)
      for (let x = (y / 64) % 2 ? 32 : 0; x < S; x += 64) {
        ctx.save();
        ctx.translate(x + 16, y + 16);
        ctx.rotate(0.7);
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 7, 0, 0, 7);
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();
        ctx.restore();
      }
  } else if (type === "linen") {
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = r() > 0.5 ? dark : soft;
      ctx.globalAlpha = 0.25;
      if (r() > 0.5) ctx.fillRect(r() * S, r() * S, 14 + r() * 24, 1);
      else ctx.fillRect(r() * S, r() * S, 1, 14 + r() * 24);
    }
    ctx.globalAlpha = 1;
  } else if (type === "slat") {
    for (let x = 0; x < S; x += 32) {
      const k = (r() - 0.5) * 0.06;
      ctx.fillStyle = ink(base, 0.03 + Math.abs(k));
      ctx.fillRect(x, 0, 30, S);
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fillRect(x + 30, 0, 2, S);
    }
  } else {
    // wash: soft cloudy veining
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = r() > 0.5 ? soft : dark;
      ctx.globalAlpha = 0.07 + r() * 0.08;
      ctx.beginPath();
      ctx.arc(r() * S, r() * S, 30 + r() * 80, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = dark;
    for (let i = 0; i < 6; i++) {
      ctx.globalAlpha = 0.18;
      ctx.lineWidth = 0.7 + r() * 1.4;
      ctx.beginPath();
      let x = r() * S,
        y = 0;
      ctx.moveTo(x, y);
      while (y < S) {
        x += (r() - 0.5) * 50;
        y += 22 + r() * 30;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  return c;
}
export function wallpaperTexture(type, base) {
  const key = type + base;
  if (wpCache.has(key)) return wpCache.get(key);
  const t = new THREE.CanvasTexture(wallpaperCanvas(type, base));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  wpCache.set(key, t);
  return t;
}
export const floorThumb = (type, size = 72) => {
  const src = floorTexture(type).image,
    c = document.createElement("canvas");
  c.width = c.height = size;
  c.getContext("2d").drawImage(src, 0, 0, size, size);
  return c.toDataURL("image/jpeg", 0.8);
};
export const paperThumb = (type, base, size = 72) => {
  const src = wallpaperCanvas(type, base, 256),
    c = document.createElement("canvas");
  c.width = c.height = size;
  c.getContext("2d").drawImage(src, 0, 0, size, size);
  return c.toDataURL("image/jpeg", 0.8);
};

// ---- exterior textures: roof tiles and facade cladding. UVs are in tiles (see exterior.js). ----
const extCache = new Map();
export const FACADE_TILE_M = 1.2;
function extTexture(key, draw, S = 256) {
  if (extCache.has(key)) return extCache.get(key);
  const c = document.createElement("canvas");
  c.width = c.height = S;
  draw(c.getContext("2d"), S, rng(key.length * 331 + key.charCodeAt(0)));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  extCache.set(key, t);
  return t;
}
export function roofTexture(base) {
  return extTexture("roof" + base, (ctx, S, r) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, S, S);
    const rows = 10,
      rh = S / rows,
      cw = S / 8;
    for (let y = 0; y < rows; y++)
      for (let x = -1; x < 9; x++) {
        const k = (r() - 0.5) * 26,
          ox = (y % 2) * (cw / 2);
        ctx.fillStyle = `rgba(${k > 0 ? 255 : 0},${k > 0 ? 255 : 0},${k > 0 ? 255 : 0},${Math.abs(k) / 255})`;
        ctx.fillRect(x * cw + ox, y * rh, cw, rh);
        ctx.strokeStyle = "rgba(0,0,0,0.35)";
        ctx.strokeRect(x * cw + ox, y * rh, cw, rh);
      }
    const g = ctx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.10)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  });
}
export function facadeTexture(kind) {
  return extTexture("facade" + kind, (ctx, S, r) => {
    if (kind === "brick") {
      ctx.fillStyle = "#cdbfae";
      ctx.fillRect(0, 0, S, S);
      const rows = 16,
        rh = S / rows,
        bw = S / 4;
      for (let y = 0; y < rows; y++)
        for (let x = -1; x < 5; x++) {
          const k = (r() - 0.5) * 36;
          ctx.fillStyle = `rgb(${150 + k},${84 + k * 0.6},${62 + k * 0.5})`;
          ctx.fillRect(x * bw + (y % 2) * (bw / 2) + 2, y * rh + 2, bw - 4, rh - 4);
        }
    } else if (kind === "stone") {
      // coursed ashlar: long blocks in staggered rows with thin mortar joints
      ctx.fillStyle = "#8a857c";
      ctx.fillRect(0, 0, S, S);
      const rows = 8,
        rh = S / rows;
      for (let y = 0; y < rows; y++) {
        let x = -(r() * 60);
        while (x < S) {
          const w = 60 + r() * 70,
            k = 150 + r() * 36;
          ctx.fillStyle = `rgb(${k},${k * 0.97},${k * 0.9})`;
          ctx.fillRect(x + 2, y * rh + 2, w - 4, rh - 4);
          ctx.fillStyle = "rgba(0,0,0,0.06)";
          ctx.fillRect(x + 2, y * rh + rh * 0.6, w - 4, rh * 0.4 - 2);
          x += w;
        }
      }
    } else {
      // timber cladding: vertical boards
      const n = 10,
        bw = S / n;
      for (let i = 0; i < n; i++) {
        const k = (r() - 0.5) * 30;
        ctx.fillStyle = `rgb(${138 + k},${88 + k * 0.7},${56 + k * 0.5})`;
        ctx.fillRect(i * bw, 0, bw, S);
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.fillRect(i * bw, 0, 2, S);
        for (let j = 0; j < 14; j++) {
          ctx.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.06})`;
          ctx.fillRect(i * bw + r() * bw, r() * S, 1, 20 + r() * 60);
        }
      }
    }
  });
}

// Neutral grain used to give furniture a wood or fabric surface (multiplied by the item's colour).
export function grainTexture(kind) {
  return extTexture("grain" + kind, (ctx, S, r) => {
    ctx.fillStyle = "#f2f2f2";
    ctx.fillRect(0, 0, S, S);
    if (kind === "wood") {
      for (let i = 0; i < 260; i++) {
        const k = 150 + r() * 90;
        ctx.strokeStyle = `rgba(${k - 60},${k - 70},${k - 85},${0.12 + r() * 0.2})`;
        ctx.lineWidth = 0.6 + r() * 1.6;
        const y = r() * S;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(S * 0.3, y + (r() - 0.5) * 10, S * 0.6, y + (r() - 0.5) * 10, S, y + (r() - 0.5) * 6);
        ctx.stroke();
      }
    } else {
      for (let y = 0; y < S; y += 3) {
        ctx.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`;
        ctx.fillRect(0, y, S, 1);
      }
      for (let x = 0; x < S; x += 3) {
        ctx.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`;
        ctx.fillRect(x, 0, 1, S);
      }
    }
  });
}
