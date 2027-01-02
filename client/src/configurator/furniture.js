import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CATALOG } from "./catalog.js";
import { grainTexture } from "./textures.js";

// Low-poly furniture built from boxes. Local origin = centre of the footprint on the floor.
// The "front" of every piece faces local +z; rotation turns it in the plan.
function shade(hex, l) {
  return new THREE.Color(hex).offsetHSL(0, 0, l);
}
export function buildItem(it, wallH = 2.7) {
  const g = new THREE.Group();
  const { w, d, h } = it;
  const tint = CATALOG[it.type]?.tint;
  const grain = tint === "wood" || tint === "fabric" ? grainTexture(tint) : null;
  const mat = (c, rough = 0.7) =>
    new THREE.MeshStandardMaterial(
      grain ? { color: c, roughness: tint === "fabric" ? 0.95 : rough, map: grain } : { color: c, roughness: rough },
    );
  const box = (bw, bh, bd, c, x, y, z, rough) => {
    const X = Math.max(bw, 0.005),
      Y = Math.max(bh, 0.005),
      Z = Math.max(bd, 0.005);
    // softly rounded edges read as real furniture instead of hard cubes
    const rad = Math.min(0.035, Math.min(X, Y, Z) / 2.4);
    const m = new THREE.Mesh(
      rad > 0.004 ? new RoundedBoxGeometry(X, Y, Z, 2, rad) : new THREE.BoxGeometry(X, Y, Z),
      mat(c, rough),
    );
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const cyl = (r, ch, col, x, y, z, rough = 0.7) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, Math.max(ch, 0.005), 24), mat(col, rough));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const ball = (r, col, x, y, z) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(col, 0.9));
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const c = it.color,
    dark = shade(c, -0.12),
    light = shade(c, 0.1);
  switch (it.type) {
    case "bed":
    case "singleBed": {
      box(w, 0.3, d, dark, 0, 0.15, 0);
      box(w - 0.06, 0.2, d - 0.1, "#f2eee6", 0, 0.4, 0.02);
      box(w - 0.06, 0.05, d * 0.55, c, 0, 0.53, d * 0.2);
      box(w, h, 0.08, dark, 0, h / 2, -d / 2 + 0.04);
      if (w < 1.2) box(Math.min(0.55, w - 0.2), 0.12, 0.35, "#fbfaf6", 0, 0.56, -d / 2 + 0.36);
      else {
        const pw = Math.min(0.55, (w - 0.2) / 2 - 0.05);
        box(pw, 0.12, 0.35, "#fbfaf6", -w / 4, 0.56, -d / 2 + 0.36);
        box(pw, 0.12, 0.35, "#fbfaf6", w / 4, 0.56, -d / 2 + 0.36);
      }
      break;
    }
    case "sofa":
    case "outdoorSofa":
    case "armchair": {
      if (it.type === "sofa" && it.variant === "lshape") {
        // long body along the back wall plus a chaise at the right-hand end
        const bd = 0.9,
          chw = 0.95,
          chl = d - bd,
          cz = -d / 2 + bd / 2;
        box(w, 0.35, bd, dark, 0, 0.175, cz);
        box(chw, 0.35, chl, dark, w / 2 - chw / 2, 0.175, -d / 2 + bd + chl / 2);
        const n = Math.max(2, Math.round((w - chw) / 0.7)),
          cw = (w - chw - 0.3) / n;
        for (let i = 0; i < n; i++) box(cw - 0.02, 0.16, bd - 0.3, c, -w / 2 + 0.15 + cw * (i + 0.5), 0.43, cz + 0.1);
        box(chw - 0.2, 0.16, chl + 0.05, c, w / 2 - chw / 2, 0.43, -d / 2 + bd + chl / 2);
        box(w, h - 0.35, 0.25, c, 0, 0.35 + (h - 0.35) / 2, -d / 2 + 0.125);
        box(0.15, 0.55, bd, light, -w / 2 + 0.075, 0.275, cz);
        box(0.15, 0.5, chl, light, w / 2 - 0.075, 0.25, -d / 2 + bd + chl / 2);
        break;
      }
      box(w, 0.35, d, dark, 0, 0.175, 0);
      const n = w > 1.7 ? 3 : w > 1.1 ? 2 : 1,
        cw = (w - 0.3) / n;
      for (let i = 0; i < n; i++) box(cw - 0.02, 0.16, d - 0.3, c, -w / 2 + 0.15 + cw * (i + 0.5), 0.43, 0.1);
      box(w, h - 0.35, 0.25, c, 0, 0.35 + (h - 0.35) / 2, -d / 2 + 0.125);
      box(0.15, 0.55, d, light, -w / 2 + 0.075, 0.275, 0);
      box(0.15, 0.55, d, light, w / 2 - 0.075, 0.275, 0);
      break;
    }
    case "bookshelf": {
      box(w, h, 0.02, dark, 0, h / 2, -d / 2 + 0.01);
      box(0.03, h, d, c, -w / 2 + 0.015, h / 2, 0);
      box(0.03, h, d, c, w / 2 - 0.015, h / 2, 0);
      const rows = Math.max(3, Math.round(h / 0.4)),
        palette = ["#b5533c", "#3d5a80", "#e0b24f", "#5b7f5a", "#8d6a9f"];
      for (let i = 0; i <= rows; i++) {
        const y = 0.02 + ((h - 0.04) / rows) * i;
        box(w - 0.06, 0.025, d, c, 0, y, 0);
        if (i < rows)
          for (let k = 0; k < Math.floor((w - 0.1) / 0.07); k++)
            if ((k * 7 + i * 3) % 5 !== 0)
              box(
                0.05,
                0.22 + ((k + i) % 3) * 0.03,
                d * 0.7,
                palette[(k + i) % 5],
                -w / 2 + 0.07 + k * 0.07,
                y + 0.13,
                0.02,
              );
      }
      break;
    }
    case "fridge": {
      box(w, h, d, c, 0, h / 2, 0, 0.35);
      box(w - 0.02, 0.012, 0.01, "#666", 0, h * 0.64, d / 2 + 0.002);
      box(0.025, 0.5, 0.03, "#777", w / 2 - 0.08, h * 0.8, d / 2 + 0.02);
      box(0.025, 0.35, 0.03, "#777", w / 2 - 0.08, h * 0.35, d / 2 + 0.02);
      break;
    }
    case "toilet": {
      box(w, 0.2, 0.18, c, 0, 0.55, -d / 2 + 0.09, 0.3);
      box(w * 0.9, 0.38, d * 0.62, c, 0, 0.19, -d / 2 + 0.18 + d * 0.31 - 0.18 + 0.1, 0.3);
      box(w * 0.92, 0.03, d * 0.55, shade(c, -0.03), 0, 0.4, 0.12, 0.3);
      break;
    }
    case "basin": {
      box(w, h - 0.12, d, c, 0, (h - 0.12) / 2, 0);
      box(w + 0.02, 0.05, d + 0.02, "#f6f6f4", 0, h - 0.095, 0, 0.25);
      box(w * 0.65, 0.02, d * 0.6, "#dfe4e6", 0, h - 0.065, 0.02, 0.2);
      cyl(0.015, 0.2, "#aaa", 0, h + 0.03, -d / 2 + 0.06, 0.3);
      break;
    }
    case "roundTable": {
      cyl(w / 2, 0.05, c, 0, h - 0.025, 0);
      cyl(0.06, h - 0.05, dark, 0, (h - 0.05) / 2, 0);
      cyl(0.28, 0.03, dark, 0, 0.015, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4,
          cx = Math.sin(a) * (w / 2 + 0.22),
          cz = Math.cos(a) * (w / 2 + 0.22);
        cyl(0.2, 0.04, light, cx, 0.45, cz);
        cyl(0.02, 0.43, dark, cx, 0.215, cz);
      }
      break;
    }
    case "tree": {
      cyl(0.13, h * 0.5, "#6b4a30", 0, h * 0.25, 0, 0.95);
      const r = w * 0.34;
      ball(r, c, 0, h * 0.68, 0);
      ball(r * 0.8, shade(c, 0.07), r * 0.75, h * 0.6, r * 0.2);
      ball(r * 0.75, shade(c, -0.06), -r * 0.7, h * 0.62, -r * 0.3);
      ball(r * 0.7, shade(c, 0.03), r * 0.1, h * 0.88, -r * 0.2);
      break;
    }
    case "palm": {
      cyl(0.1, h * 0.82, "#8b6b4a", 0, h * 0.41, 0, 0.95);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const f = box(
          w * 0.46,
          0.03,
          0.2,
          shade(c, (i % 2) * 0.05),
          Math.sin(a) * w * 0.22,
          h * 0.84,
          Math.cos(a) * w * 0.22,
        );
        f.rotation.y = a + Math.PI / 2;
        f.rotation.z = 0.35;
      }
      ball(0.16, "#7a5a3a", 0, h * 0.82, 0);
      break;
    }
    case "shrub": {
      const r = Math.min(w, d) * 0.42;
      ball(r, c, 0, r * 0.9, 0);
      ball(r * 0.75, shade(c, 0.07), r * 0.6, r * 0.7, r * 0.2);
      ball(r * 0.7, shade(c, -0.05), -r * 0.5, r * 0.65, -r * 0.3);
      break;
    }
    case "flowerbed": {
      box(w, 0.18, d, "#7a5b3e", 0, 0.09, 0);
      box(w - 0.1, 0.06, d - 0.1, "#4a3224", 0, 0.2, 0);
      const n = Math.max(4, Math.round(w * d * 9));
      for (let i = 0; i < n; i++) {
        const fx = ((i * 0.6180339) % 1) - 0.5,
          fz = ((i * 0.7548776) % 1) - 0.5;
        ball(0.07, i % 3 ? c : shade(c, 0.25), fx * (w - 0.2), 0.3 + (i % 3) * 0.04, fz * (d - 0.2));
      }
      break;
    }
    case "hedge": {
      box(w, h, d, c, 0, h / 2, 0, 1);
      box(w - 0.1, 0.1, d - 0.08, shade(c, 0.08), 0, h + 0.03, 0, 1);
      break;
    }
    case "planter": {
      cyl(Math.min(w, d) * 0.4, h * 0.6, c, 0, h * 0.3, 0);
      cyl(Math.min(w, d) * 0.36, 0.02, "#3b2a20", 0, h * 0.6, 0);
      ball(Math.min(w, d) * 0.36, "#4f7a45", 0, h * 0.8, 0);
      break;
    }
    case "lounger": {
      box(w, 0.08, d, c, 0, 0.3, 0);
      box(w, 0.1, d * 0.38, c, 0, 0.45, -d * 0.3).rotation.x = -0.5;
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        box(0.05, 0.3, 0.05, "#8a8a86", sx * (w / 2 - 0.05), 0.15, sz * (d / 2 - 0.08));
      break;
    }
    case "parasol": {
      cyl(0.03, h, "#8a8a86", 0, h / 2, 0);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(w / 2, 0.45, 16), mat(c, 0.8));
      cone.position.set(0, h - 0.2, 0);
      cone.castShadow = true;
      g.add(cone);
      break;
    }
    case "patioTable": {
      cyl(Math.min(w, d) / 2, 0.05, c, 0, h - 0.025, 0);
      cyl(0.04, h - 0.05, shade(c, -0.1), 0, (h - 0.05) / 2, 0);
      cyl(0.25, 0.03, shade(c, -0.1), 0, 0.015, 0);
      break;
    }
    case "gardenBench": {
      box(w, 0.06, d, c, 0, 0.45, 0.03);
      box(w, 0.4, 0.05, c, 0, 0.7, -d / 2 + 0.03);
      for (const sx of [-1, 1]) box(0.06, 0.45, d, dark, sx * (w / 2 - 0.05), 0.225, 0);
      break;
    }
    case "swing": {
      for (const sx of [-1, 1]) {
        box(0.08, h, 0.08, dark, sx * (w / 2), h / 2, -d / 3).rotation.z = sx * 0.12;
        box(0.08, h, 0.08, dark, sx * (w / 2), h / 2, d / 3).rotation.z = sx * 0.12;
      }
      box(w + 0.2, 0.08, 0.08, dark, 0, h, 0);
      for (const sx of [-1, 1]) box(0.02, h * 0.6, 0.02, "#555", sx * (w / 2 - 0.2), h * 0.7, 0);
      box(w - 0.3, 0.06, 0.5, c, 0, h * 0.38, 0);
      box(w - 0.3, 0.4, 0.05, c, 0, h * 0.38 + 0.22, -0.22);
      break;
    }
    case "fountain": {
      cyl(w / 2, 0.35, c, 0, 0.175, 0);
      const wt = cyl(w / 2 - 0.1, 0.02, "#5fc3df", 0, 0.34, 0, 0.1);
      wt.castShadow = false;
      cyl(0.12, 0.75, c, 0, 0.55, 0);
      cyl(0.4, 0.08, c, 0, 0.8, 0);
      cyl(0.22, 0.02, "#5fc3df", 0, 0.85, 0, 0.1);
      break;
    }
    case "pergola": {
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        box(0.14, h, 0.14, c, sx * (w / 2 - 0.08), h / 2, sz * (d / 2 - 0.08));
      for (const sx of [-1, 1]) box(0.14, 0.18, d + 0.3, c, sx * (w / 2 - 0.08), h + 0.05, 0);
      const n = Math.max(4, Math.round(d / 0.3));
      for (let i = 0; i < n; i++) box(w + 0.3, 0.07, 0.08, shade(c, 0.05), 0, h + 0.18, -d / 2 + (i + 0.5) * (d / n));
      break;
    }
    case "car": {
      box(w, 0.5, d, c, 0, 0.5, 0);
      box(w - 0.18, 0.5, d * 0.5, shade(c, 0.06), 0, 0.98, -d * 0.04);
      box(w - 0.12, 0.38, d * 0.46, "#2b3540", 0, 1.0, -d * 0.04);
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        const wh = cyl(0.33, 0.24, "#1d1d1d", sx * (w / 2 - 0.05), 0.33, sz * (d * 0.32));
        wh.rotation.z = Math.PI / 2;
      }
      break;
    }
    case "lampPost": {
      cyl(0.04, h, c, 0, h / 2, 0);
      ball(0.16, "#fff1c9", 0, h, 0);
      break;
    }
    case "gate": {
      for (const sx of [-1, 1]) box(0.18, h + 0.3, 0.18, "#3b3b38", sx * (w / 2 + 0.1), (h + 0.3) / 2, 0);
      const n = Math.round(w / 0.14);
      for (let i = 0; i < n; i++) box(0.03, h, 0.03, c, -w / 2 + (i + 0.5) * (w / n), h / 2 + 0.05, 0);
      box(w, 0.05, 0.05, c, 0, 0.12, 0);
      box(w, 0.05, 0.05, c, 0, h - 0.04, 0);
      break;
    }
    case "plant": {
      cyl(Math.min(w, d) * 0.32, 0.3, "#b0643f", 0, 0.15, 0);
      cyl(Math.min(w, d) * 0.28, 0.02, "#3b2a20", 0, 0.3, 0);
      const r = Math.min(w, d) * 0.5;
      ball(r, c, 0, h * 0.5, 0);
      ball(r * 0.8, shade(c, 0.06), r * 0.5, h * 0.72, r * 0.2);
      ball(r * 0.7, shade(c, -0.05), -r * 0.4, h * 0.8, -r * 0.2);
      break;
    }
    case "diningTable": {
      box(w, 0.05, d, c, 0, h - 0.025, 0);
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        box(0.07, h - 0.05, 0.07, dark, sx * (w / 2 - 0.08), (h - 0.05) / 2, sz * (d / 2 - 0.08));
      // chairs along both long sides: 2, 3 or 4 a side for the 4, 6 and 8 seater
      const perSide = it.variant === "four" ? 2 : it.variant === "eight" ? 4 : 3;
      for (const sz of [-1, 1])
        for (let i = 0; i < perSide; i++) {
          const cx = -w / 2 + (w * (i + 0.5)) / perSide,
            cz = sz * (d / 2 + 0.22);
          box(0.42, 0.04, 0.42, light, cx, 0.45, cz);
          box(0.42, 0.45, 0.04, light, cx, 0.7, cz + sz * 0.19);
          for (const [a, b] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ])
            box(0.04, 0.43, 0.04, dark, cx + a * 0.18, 0.215, cz + b * 0.18);
        }
      break;
    }
    case "coffeeTable": {
      if (it.variant === "round") {
        cyl(Math.min(w, d) / 2, 0.04, c, 0, h - 0.02, 0);
        cyl(0.06, h - 0.04, dark, 0, (h - 0.04) / 2, 0);
        cyl(Math.min(w, d) * 0.28, 0.03, dark, 0, 0.015, 0);
        break;
      }
      box(w, 0.04, d, c, 0, h - 0.02, 0);
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        box(0.05, h - 0.04, 0.05, dark, sx * (w / 2 - 0.06), (h - 0.04) / 2, sz * (d / 2 - 0.06));
      break;
    }
    case "tvUnit": {
      if (it.variant === "wall") {
        // full-height TV wall: two tall side units, a low cabinet, and a recess with the TV and a shelf
        const sw = w * 0.22;
        box(sw, h, d, c, -w / 2 + sw / 2, h / 2, 0);
        box(sw, h, d, c, w / 2 - sw / 2, h / 2, 0);
        box(w - 2 * sw, 0.5, d, c, 0, 0.25, 0);
        box(w - 2 * sw, h, 0.03, dark, 0, h / 2, -d / 2 + 0.015);
        box(w - 2 * sw, 0.04, d, c, 0, h - 0.02, 0);
        box(w * 0.4, 0.55, 0.04, "#111", 0, 1.15, -d / 2 + 0.07);
        box(w - 2 * sw, 0.03, d * 0.8, c, 0, 1.85, 0);
        break;
      }
      box(w, h, d, c, 0, h / 2, 0);
      box(w * 0.82, 0.55, 0.04, "#111", 0, h + 0.34, 0);
      box(0.06, 0.22, 0.1, "#222", 0, h + 0.11, 0);
      break;
    }
    case "wardrobe": {
      if (it.variant === "sliding") {
        // flat panels on two tracks, no handles standing out
        box(w, h, d, dark, 0, h / 2, 0);
        const n = Math.max(2, Math.round(w / 0.8)),
          pw = w / n;
        for (let i = 0; i < n; i++)
          box(
            pw + 0.02,
            h - 0.08,
            0.02,
            i % 2 ? light : c,
            -w / 2 + pw * (i + 0.5),
            h / 2,
            d / 2 + 0.01 + (i % 2) * 0.025,
          );
        box(w, 0.03, 0.05, "#888", 0, h - 0.03, d / 2 + 0.03);
        break;
      }
      box(w, h, d, c, 0, h / 2, 0);
      const n = Math.max(2, Math.round(w / 0.6));
      for (let i = 1; i < n; i++) box(0.012, h - 0.1, 0.012, dark, -w / 2 + (w / n) * i, h / 2, d / 2 + 0.002);
      for (let i = 0; i < n; i += 2) {
        box(0.02, 0.3, 0.02, "#888", -w / 2 + (w / n) * (i + 1) - 0.06, h * 0.5, d / 2 + 0.015);
        if (i + 1 < n) box(0.02, 0.3, 0.02, "#888", -w / 2 + (w / n) * (i + 1) + 0.06, h * 0.5, d / 2 + 0.015);
      }
      break;
    }
    case "kitchenCounter": {
      box(w, h - 0.04, d, c, 0, (h - 0.04) / 2, 0);
      box(w + 0.02, 0.04, d + 0.03, "#3a3a3a", 0, h - 0.02, 0.01, 0.35);
      for (let i = 1; i < Math.round(w / 0.6); i++)
        box(0.012, h - 0.12, 0.012, dark, -w / 2 + 0.6 * i, (h - 0.04) / 2, d / 2 + 0.002);
      box(0.6, 0.012, 0.4, "#222", -w / 4, h + 0.003, 0);
      box(w, 0.7, 0.35, c, 0, 1.55, -d / 2 + 0.175);
      break;
    }
    case "desk": {
      if (it.variant === "lshape") {
        // main top along the back, plus a return down the left-hand side
        box(w, 0.04, 0.6, c, 0, h - 0.02, -d / 2 + 0.3);
        box(0.6, 0.04, d - 0.6, c, -w / 2 + 0.3, h - 0.02, 0.3);
        box(0.04, h - 0.04, 0.55, dark, w / 2 - 0.04, (h - 0.04) / 2, -d / 2 + 0.3);
        box(0.04, h - 0.04, d - 0.05, dark, -w / 2 + 0.04, (h - 0.04) / 2, 0);
        box(0.55, 0.32, 0.03, "#111", 0.2, h + 0.2, -d / 2 + 0.2);
        box(0.1, 0.18, 0.08, "#333", 0.2, h + 0.09, -d / 2 + 0.2);
        break;
      }
      box(w, 0.04, d, c, 0, h - 0.02, 0);
      box(0.04, h - 0.04, d - 0.05, dark, -w / 2 + 0.04, (h - 0.04) / 2, 0);
      box(0.04, h - 0.04, d - 0.05, dark, w / 2 - 0.04, (h - 0.04) / 2, 0);
      box(0.55, 0.32, 0.03, "#111", 0, h + 0.2, -d / 2 + 0.2);
      box(0.1, 0.18, 0.08, "#333", 0, h + 0.09, -d / 2 + 0.2);
      break;
    }
    case "ottoman": {
      box(w, h - 0.06, d, c, 0, (h - 0.06) / 2, 0);
      box(w - 0.04, 0.06, d - 0.04, light, 0, h - 0.03, 0);
      break;
    }
    case "sideboard": {
      box(w, h - 0.1, d, c, 0, 0.1 + (h - 0.1) / 2, 0);
      for (const sx of [-1, 1]) box(0.04, 0.1, 0.04, dark, sx * (w / 2 - 0.08), 0.05, 0);
      const n = Math.max(2, Math.round(w / 0.5));
      for (let i = 1; i < n; i++) box(0.012, h - 0.2, 0.012, dark, -w / 2 + (w / n) * i, h / 2 + 0.05, d / 2 + 0.002);
      break;
    }
    case "bedside": {
      box(w, h, d, c, 0, h / 2, 0);
      box(w - 0.08, 0.012, 0.012, dark, 0, h * 0.62, d / 2 + 0.002);
      box(0.1, 0.012, 0.012, "#888", 0, h * 0.8, d / 2 + 0.012);
      break;
    }
    case "dresser": {
      box(w, 0.75, d, c, 0, 0.375, 0);
      box(0.05, 0.012, 0.012, "#888", 0, 0.6, d / 2 + 0.012);
      box(w - 0.1, h - 0.8, 0.02, "#cfd8dc", 0, 0.8 + (h - 0.8) / 2, -d / 2 + 0.02, 0.2);
      break;
    }
    case "shoeRack": {
      box(w, h, d, c, 0, h / 2, 0);
      for (let i = 1; i < 4; i++) box(w - 0.04, 0.015, d - 0.02, dark, 0, (h / 4) * i, 0.01);
      break;
    }
    case "poojaUnit": {
      box(w, 0.75, d, c, 0, 0.375, 0);
      box(w, 0.04, d, light, 0, 0.77, 0);
      box(0.04, h - 0.79, d - 0.05, c, -w / 2 + 0.02, 0.79 + (h - 0.79) / 2, 0);
      box(0.04, h - 0.79, d - 0.05, c, w / 2 - 0.02, 0.79 + (h - 0.79) / 2, 0);
      box(w, 0.1, d, dark, 0, h - 0.05, 0);
      box(w - 0.08, 0.7, 0.02, "#e7d3a1", 0, 1.2, -d / 2 + 0.03);
      box(0.12, 0.2, 0.08, "#c9a34a", 0, 0.88, 0);
      break;
    }
    case "washer": {
      box(w, h, d, c, 0, h / 2, 0);
      cyl(0.19, 0.03, "#52606b", 0, h * 0.5, 0).rotation.x = Math.PI / 2;
      g.children[g.children.length - 1].position.z = d / 2 + 0.005;
      break;
    }
    case "shower": {
      box(w, 0.04, d, "#e9e6df", 0, 0.02, 0);
      const glass = box(w, h, 0.02, c, 0, h / 2, d / 2 - 0.01, 0.1);
      glass.material.transparent = true;
      glass.material.opacity = 0.28;
      const side = box(0.02, h, d, c, w / 2 - 0.01, h / 2, 0, 0.1);
      side.material.transparent = true;
      side.material.opacity = 0.28;
      cyl(0.03, 0.4, "#9aa3a8", -w / 2 + 0.1, h - 0.3, -d / 2 + 0.06);
      break;
    }
    case "floorLamp": {
      cyl(0.14, 0.03, dark, 0, 0.015, 0);
      cyl(0.012, h - 0.35, "#555", 0, (h - 0.35) / 2, 0);
      cyl(0.17, 0.3, c, 0, h - 0.15, 0, 0.9);
      break;
    }
    case "curtain": {
      box(w + 0.2, 0.025, 0.025, "#777", 0, h + 0.02, 0);
      const n = Math.max(6, Math.round(w / 0.09));
      for (let i = 0; i < n; i++)
        box(w / n - 0.012, h, d - 0.02 + (i % 2) * 0.04, i % 2 ? dark : c, -w / 2 + (w / n) * (i + 0.5), h / 2, 0, 1);
      break;
    }
    case "artFrame": {
      box(w, h, d, "#3a2f27", 0, h / 2, 0);
      box(w - 0.08, h - 0.08, d + 0.004, c, 0, h / 2, 0.003, 0.9);
      box((w - 0.08) * 0.4, (h - 0.08) * 0.5, d + 0.008, light, -w * 0.1, h * 0.55, 0.004, 0.9);
      break;
    }
    case "mirror": {
      box(w, h, d, "#3a3a3a", 0, h / 2, 0);
      box(w - 0.05, h - 0.05, d + 0.004, c, 0, h / 2, 0.003, 0.08);
      break;
    }
    case "pendant": {
      cyl(0.006, 0.9, "#444", 0, 0.45 + h, 0);
      const lamp = cyl(w / 2, h * 0.6, c, 0, h * 0.3, 0, 0.5);
      lamp.material.emissive = new THREE.Color(c);
      lamp.material.emissiveIntensity = 0.35;
      break;
    }
    case "ceilingLight":
    case "spot": {
      const lamp = cyl(w / 2, h, c, 0, h / 2, 0, 0.4);
      lamp.material.emissive = new THREE.Color(c);
      lamp.material.emissiveIntensity = 0.6;
      break;
    }
    case "fan": {
      cyl(0.08, 0.1, "#666", 0, 0.25, 0);
      for (let i = 0; i < 3; i++) {
        const b = box(w / 2, 0.012, 0.13, c, 0, 0.2, 0);
        b.position.set(Math.cos((i * Math.PI * 2) / 3) * w * 0.27, 0.2, Math.sin((i * Math.PI * 2) / 3) * w * 0.27);
        b.rotation.y = (-i * Math.PI * 2) / 3;
      }
      break;
    }
    case "ac": {
      box(w, h, d, c, 0, h / 2, 0);
      box(w - 0.06, 0.03, 0.02, "#d0d4d6", 0, 0.05, d / 2 + 0.002);
      break;
    }
    case "socket":
    case "switchBoard":
    case "dataPoint": {
      box(w, h, d, "#f4f4f1", 0, h / 2, 0);
      box(w * 0.5, h * 0.5, d + 0.01, c, 0, h / 2, 0.004);
      break;
    }
    case "note":
      return g;
    default: // rug and anything else: a flat slab
      box(w, Math.max(h, 0.02), d, c, 0, Math.max(h, 0.02) / 2, 0, 1);
  }
  const lift = CATALOG[it.type]?.ceil
    ? wallH - h - (it.type === "pendant" ? 0.9 : 0)
    : (it.z ?? CATALOG[it.type]?.z ?? 0);
  g.position.set(it.x, lift, it.y);
  g.rotation.y = (-it.rot * Math.PI) / 180;
  g.userData.itemId = it.id;
  return g;
}
