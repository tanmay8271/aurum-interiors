import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { isOutdoor } from "./catalog.js";
import { buildSite, gateGap, siteInfo } from "./site.js";
import { buildShell } from "./exterior.js";
import { floorTexture, floorRough, wallpaperTexture, wallpaperScaleM } from "./textures.js";
import { buildItem } from "./furniture.js";
import { CATALOG } from "./catalog.js";
import {
  bounds,
  floorCount,
  levelPlan,
  roomPoly,
  polyCentroid,
  pointInPoly,
  wallLen,
  openingsOf,
  ceilingIsFalse,
  CEILINGS,
} from "./plan.js";

const EYE = 1.6;
const RADIUS = 0.22;

// Scale a box's texture coordinates so a pattern keeps the same real-world size on any wall length.
function boxUV(geo, w, h, d, tile) {
  const uv = geo.attributes.uv,
    dims = [
      [d, h],
      [d, h],
      [w, d],
      [w, d],
      [w, h],
      [w, h],
    ];
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
    }
  uv.needsUpdate = true;
}

// False ceiling designs for rectangular rooms. Other room shapes use the floating panel.
function rectCeiling(style, b, H, ceil, mats) {
  const { ceilMat, dropMat, cove, wood } = mats;
  const W = b.x1 - b.x0,
    D = b.y1 - b.y0,
    cx = (b.x0 + b.x1) / 2,
    cy = (b.y0 + b.y1) / 2;
  const box = (x, y, w, d, h, yc, m) => {
    if (w < 0.01 || d < 0.01) return;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, yc, y);
    ceil.add(mesh);
  };
  // a frame of four strips between an outer and inner rectangle, hung `drop` below the slab
  const frame = (inset0, inset1, drop) => {
    const t = 0.04,
      yc = H - drop + t / 2,
      bw = inset1 - inset0;
    box(cx, b.y0 + inset0 + bw / 2, W - inset0 * 2, bw, t, yc, dropMat);
    box(cx, b.y1 - inset0 - bw / 2, W - inset0 * 2, bw, t, yc, dropMat);
    box(b.x0 + inset0 + bw / 2, cy, bw, D - inset0 * 2 - bw * 2, t, yc, dropMat);
    box(b.x1 - inset0 - bw / 2, cy, bw, D - inset0 * 2 - bw * 2, t, yc, dropMat);
    // vertical lip on the inner edge, then a glowing strip just inside it
    const lip = 0.03,
      lh = drop;
    box(cx, b.y0 + inset1, W - inset1 * 2 + lip, lip, lh, H - lh / 2, dropMat);
    box(cx, b.y1 - inset1, W - inset1 * 2 + lip, lip, lh, H - lh / 2, dropMat);
    box(b.x0 + inset1, cy, lip, D - inset1 * 2, lh, H - lh / 2, dropMat);
    box(b.x1 - inset1, cy, lip, D - inset1 * 2, lh, H - lh / 2, dropMat);
    const g = 0.07;
    box(cx, b.y0 + inset1 + g, W - inset1 * 2, 0.03, 0.02, H - 0.012, cove);
    box(cx, b.y1 - inset1 - g, W - inset1 * 2, 0.03, 0.02, H - 0.012, cove);
    box(b.x0 + inset1 + g, cy, 0.03, D - inset1 * 2 - g * 2, 0.02, H - 0.012, cove);
    box(b.x1 - inset1 - g, cy, 0.03, D - inset1 * 2 - g * 2, 0.02, H - 0.012, cove);
  };
  if (style === "tray") {
    frame(0, Math.min(0.5, W * 0.2, D * 0.2), 0.16);
  } else if (style === "double") {
    const b1 = Math.min(0.35, W * 0.12, D * 0.12),
      b2 = Math.min(0.75, W * 0.24, D * 0.24);
    frame(0, b1, 0.1);
    frame(b1, b2, 0.2);
  } else if (style === "grid") {
    const nx = Math.max(2, Math.round(W / 1.2)),
      ny = Math.max(2, Math.round(D / 1.2)),
      bw = 0.07,
      bh = 0.12;
    for (let i = 0; i <= nx; i++) box(b.x0 + (W * i) / nx, cy, bw, D, bh, H - bh / 2, dropMat);
    for (let j = 0; j <= ny; j++) box(cx, b.y0 + (D * j) / ny, W, bw, bh, H - bh / 2, dropMat);
    // a soft glow in each coffer
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++)
        box(
          b.x0 + (W * (i + 0.5)) / nx,
          b.y0 + (D * (j + 0.5)) / ny,
          W / nx - 0.3,
          D / ny - 0.3,
          0.01,
          H - 0.008,
          cove,
        );
  } else if (style === "baton") {
    const m = 0.45,
      iw = W - m * 2,
      id = D - m * 2;
    if (iw < 0.6 || id < 0.6) return;
    box(cx, cy, iw, id, 0.01, H - 0.01, cove);
    const n = Math.min(70, Math.floor(iw / 0.14));
    for (let i = 0; i < n; i++) box(b.x0 + m + 0.07 + i * 0.14, cy, 0.05, id, 0.08, H - 0.1, wood);
    box(cx, b.y0 + m, iw + 0.06, 0.05, 0.1, H - 0.05, wood);
    box(cx, b.y1 - m, iw + 0.06, 0.05, 0.1, H - 0.05, wood);
  }
}

const SLAB = 0.2;

// the whole building: the ground floor with its garden and outside, and each upper floor stacked on top
function buildWorld(full) {
  const n = floorCount(full);
  const ground = buildLevel(levelPlan(full, 0), n > 1 ? { floors: n, top: levelPlan(full, n - 1) } : {});
  if (n < 2) return ground;
  const H = full.wallH;
  const upper = new THREE.Group();
  for (let i = 1; i < n; i++) {
    const lv = buildLevel(levelPlan(full, i), { upper: true });
    const y = i * (H + SLAB);
    lv.root.position.y = y;
    lv.ceil.position.y = y;
    upper.add(lv.root);
    ground.ceil.add(lv.ceil);
    ground.lights.push(...lv.lights);
  }
  // the upper floors travel with the outside shell, so "show outside" hides them to look into the ground floor
  if (ground.shell) ground.shell.add(upper);
  return ground;
}

function buildLevel(plan, opts = {}) {
  const maxLights = opts.upper ? 4 : 10;
  const root = new THREE.Group();
  const ceil = new THREE.Group();
  const H = plan.wallH;
  const segs = [],
    boxes = [];
  const wallMats = new Map();
  const wallMat = (c, paper) => {
    const key = c + "|" + paper;
    if (!wallMats.has(key))
      wallMats.set(
        key,
        paper
          ? new THREE.MeshStandardMaterial({ map: wallpaperTexture(paper, c), roughness: 0.88 })
          : new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 }),
      );
    return wallMats.get(key);
  };
  const trim = new THREE.MeshStandardMaterial({ color: "#f7f5f0", roughness: 0.6 });
  const wood = new THREE.MeshStandardMaterial({ color: "#a47a52", roughness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({
    color: "#a9cfe0",
    roughness: 0.04,
    metalness: 0.55,
    envMapIntensity: 1.8,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const frameM = new THREE.MeshStandardMaterial({ color: "#33363a", roughness: 0.4, metalness: 0.55 });

  const siteI = siteInfo(plan);
  plan.walls.forEach((w, idx) => {
    const A = plan.nodes[w.a],
      B = plan.nodes[w.b];
    if (!A || !B) return;
    const L = wallLen(plan, w);
    if (L < 0.02) return;
    const ang = Math.atan2(B.y - A.y, B.x - A.x),
      dx = (B.x - A.x) / L,
      dy = (B.y - A.y) / L;
    const t = w.t || plan.wallT,
      hh = (w.h || H) + idx * 0.0004;
    const place = (obj, s, y) => {
      obj.position.set(A.x + dx * s, y, A.y + dy * s);
      obj.rotation.y = -ang;
      return obj;
    };
    const solid = (s0, s1, y0, y1) => {
      const a = s0 <= 0.001 ? -t / 2 : s0,
        b = s1 >= L - 0.001 ? L + t / 2 : s1;
      if (b - a < 0.005 || y1 - y0 < 0.005) return;
      const paper = w.p === "none" ? "" : w.p || plan.wallPaper || "";
      const geo = new THREE.BoxGeometry(b - a, y1 - y0, t);
      if (paper) boxUV(geo, b - a, y1 - y0, t, wallpaperScaleM);
      const m = new THREE.Mesh(geo, wallMat(w.c || plan.wallColor, paper));
      place(m, (a + b) / 2, (y0 + y1) / 2);
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);
    };
    const ops = openingsOf(plan, w.id);
    const gap = gateGap(plan, w, siteI);
    if (gap) {
      gap.h = hh;
      ops.push(gap);
      ops.sort((p, q) => p.pos - q.pos);
    }
    let cur = 0;
    let colCur = 0;
    ops.forEach((o) => {
      const s0 = o.pos - o.w / 2,
        s1 = o.pos + o.w / 2;
      solid(cur, s0, 0, hh);
      if (o.sill > 0.01) solid(s0, s1, 0, o.sill);
      if (o.sill + o.h < hh - 0.01) solid(s0, s1, o.sill + o.h, hh);
      cur = s1;
      if (o.kind === "gap") {
        if (s0 > colCur) segs.push([w, colCur, s0]);
        colCur = s1;
        return;
      }
      if (o.kind === "door") {
        if (s0 > colCur) segs.push([w, colCur, s0]);
        colCur = s1;
      }
      // frame + glass or door leaf
      const fr = 0.05;
      if (o.kind === "window") {
        const gl = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, 0.015), glass);
        place(gl, o.pos, o.sill + o.h / 2);
        root.add(gl);
        [
          [o.w, fr, o.sill + fr / 2],
          [o.w, fr, o.sill + o.h - fr / 2],
        ].forEach(([bw, bh, y]) =>
          root.add(place(new THREE.Mesh(new THREE.BoxGeometry(bw, bh, t + 0.02), frameM), o.pos, y)),
        );
        [-1, 1].forEach((sd) =>
          root.add(
            place(
              new THREE.Mesh(new THREE.BoxGeometry(fr, o.h, t + 0.02), frameM),
              o.pos + sd * (o.w / 2 - fr / 2),
              o.sill + o.h / 2,
            ),
          ),
        );
        root.add(place(new THREE.Mesh(new THREE.BoxGeometry(fr * 0.6, o.h, 0.03), frameM), o.pos, o.sill + o.h / 2));
        if (o.h > 0.9)
          root.add(
            place(new THREE.Mesh(new THREE.BoxGeometry(o.w, fr * 0.5, 0.03), frameM), o.pos, o.sill + o.h * 0.62),
          );
        // projecting sill and a slim lintel make the opening read as a real window from outside
        const sl = place(new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.14, 0.05, t + 0.12), trim), o.pos, o.sill - 0.02);
        sl.castShadow = true;
        root.add(sl);
        root.add(
          place(new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.1, 0.07, t + 0.05), trim), o.pos, o.sill + o.h + 0.03),
        );
      } else {
        [-1, 1].forEach((sd) =>
          root.add(
            place(
              new THREE.Mesh(new THREE.BoxGeometry(fr, o.h, t + 0.02), trim),
              o.pos + sd * (o.w / 2 - fr / 2),
              o.h / 2,
            ),
          ),
        );
        root.add(place(new THREE.Mesh(new THREE.BoxGeometry(o.w, fr, t + 0.02), trim), o.pos, o.h - fr / 2));
        const pivot = new THREE.Group();
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(o.w - 0.06, o.h - 0.06, 0.04), wood);
        leaf.position.set((o.w - 0.06) / 2, (o.h - 0.06) / 2, 0);
        [-1, 1].forEach((fz) =>
          [0.27, 0.73].forEach((fy) => {
            const pn = new THREE.Mesh(
              new THREE.BoxGeometry((o.w - 0.06) * 0.68, (o.h - 0.06) * 0.34, 0.012),
              new THREE.MeshStandardMaterial({ color: "#8f6a46", roughness: 0.6 }),
            );
            pn.position.set(0, (fy - 0.5) * (o.h - 0.06), fz * 0.024);
            leaf.add(pn);
          }),
        );
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), frameM);
        knob.position.set((o.w - 0.06) * 0.42, 0, 0.05);
        leaf.add(knob);
        leaf.castShadow = true;
        pivot.add(leaf);
        place(pivot, o.pos - o.w / 2 + 0.03, 0.01);
        pivot.rotation.y = -ang - 1.2;
        root.add(pivot);
      }
    });
    solid(cur, L, 0, hh);
    if (colCur < L) segs.push([w, colCur, L]);
  });
  // collision segments in world coordinates
  const wallSegs = segs.map(([w, s0, s1]) => {
    const A = plan.nodes[w.a],
      B = plan.nodes[w.b],
      L = wallLen(plan, w),
      dx = (B.x - A.x) / L,
      dy = (B.y - A.y) / L;
    return { ax: A.x + dx * s0, ay: A.y + dy * s0, bx: A.x + dx * s1, by: A.y + dy * s1, r: (w.t || plan.wallT) / 2 };
  });

  const lights = [];
  const cove = new THREE.MeshStandardMaterial({ color: "#fff1d6", emissive: "#ffd9a0", emissiveIntensity: 1.6 });
  // a little self-light so ceilings read as white from underneath, with dropped sections one shade darker
  const ceilMat = new THREE.MeshStandardMaterial({
    color: "#faf8f3",
    roughness: 1,
    side: THREE.DoubleSide,
    emissive: "#e9e3d6",
    emissiveIntensity: 0.5,
  });
  const dropMat = new THREE.MeshStandardMaterial({
    color: "#efe6d4",
    roughness: 1,
    side: THREE.DoubleSide,
    emissive: "#cfc5ae",
    emissiveIntensity: 0.4,
  });
  plan.rooms.forEach((r) => {
    const pts = roomPoly(plan, r);
    if (pts.length < 3) return;
    const shape = new THREE.Shape(pts.map((q) => new THREE.Vector2(q.x, -q.y)));
    const geo = new THREE.ShapeGeometry(shape);
    const fm = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ map: floorTexture(r.floor), roughness: floorRough(r.floor) }),
    );
    const out = isOutdoor(r.type);
    fm.rotation.x = -Math.PI / 2;
    fm.position.y = out ? 0.001 : 0.003;
    if (r.floor === "water") {
      fm.material.metalness = 0.2;
      fm.material.envMapIntensity = 2;
      fm.position.y = 0.012;
    }
    fm.receiveShadow = true;
    root.add(fm);
    if (out) return;
    const cm = new THREE.Mesh(geo, ceilMat);
    cm.rotation.x = -Math.PI / 2;
    cm.position.y = H;
    ceil.add(cm);
    const c = polyCentroid(pts);
    const xs = pts.map((q) => q.x),
      ys = pts.map((q) => q.y),
      bb = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    const area =
      Math.abs(pts.reduce((a, q, i) => a + q.x * pts[(i + 1) % pts.length].y - pts[(i + 1) % pts.length].x * q.y, 0)) /
      2;
    const isRect = area > 0.98 * (bb.x1 - bb.x0) * (bb.y1 - bb.y0) && pts.length <= 8;
    const design = Object.hasOwn(CEILINGS, r.ceiling) ? r.ceiling : "flat";
    if (isRect && design !== "flat" && design !== "false") {
      rectCeiling(design, bb, H, ceil, { ceilMat, dropMat, cove, wood });
    } else if (ceilingIsFalse(design) && pts.length <= 12) {
      // a lowered panel with a glowing gap around it
      const drop = 0.14,
        inset = 0.4;
      const ring = pts.map((q) => {
        const dx = q.x - c.x,
          dy = q.y - c.y,
          len = Math.hypot(dx, dy) || 1;
        return { x: q.x - (dx / len) * Math.min(inset, len * 0.4), y: q.y - (dy / len) * Math.min(inset, len * 0.4) };
      });
      const pm = new THREE.Mesh(
        new THREE.ShapeGeometry(new THREE.Shape(ring.map((q) => new THREE.Vector2(q.x, -q.y)))),
        dropMat,
      );
      pm.rotation.x = -Math.PI / 2;
      pm.position.y = H - drop;
      ceil.add(pm);
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length],
          L = Math.hypot(b.x - a.x, b.y - a.y);
        if (L < 0.2) return;
        const ang = Math.atan2(b.y - a.y, b.x - a.x),
          mx = (a.x + b.x) / 2,
          my = (a.y + b.y) / 2;
        const out = {
          x: (pts[i].x + pts[(i + 1) % pts.length].x) / 2 - mx,
          y: (pts[i].y + pts[(i + 1) % pts.length].y) / 2 - my,
        };
        const ol = Math.hypot(out.x, out.y) || 1;
        const lip = new THREE.Mesh(new THREE.BoxGeometry(L, drop, 0.03), dropMat);
        lip.position.set(mx, H - drop / 2, my);
        lip.rotation.y = -ang;
        ceil.add(lip);
        const glow = new THREE.Mesh(new THREE.BoxGeometry(L, 0.02, 0.1), cove);
        glow.position.set(mx + (out.x / ol) * 0.1, H - 0.012, my + (out.y / ol) * 0.1);
        glow.rotation.y = -ang;
        ceil.add(glow);
      });
    }
    if (lights.length < maxLights && pointInPoly(c, pts)) {
      const light = new THREE.PointLight("#ffe2b8", 0, 9, 1.4);
      light.position.set(c.x, H - (ceilingIsFalse(r.ceiling) ? 0.5 : 0.4), c.y);
      root.add(light);
      lights.push(light);
    }
  });
  plan.items.forEach((it) => {
    root.add(buildItem(it, H));
    const cat = CATALOG[it.type];
    if (cat?.trunk) boxes.push({ cx: it.x, cy: it.y, hw: cat.trunk / 2, hd: cat.trunk / 2, rot: 0 });
    else if (!cat?.free && it.type !== "plant")
      boxes.push({ cx: it.x, cy: it.y, hw: it.w / 2, hd: it.d / 2, rot: (it.rot * Math.PI) / 180 });
    if (cat?.lamp && lights.length < maxLights) {
      const lp = new THREE.PointLight("#ffe2b8", 0, 7, 1.6);
      lp.position.set(it.x, cat.h - 0.2, it.y);
      root.add(lp);
      lights.push(lp);
    }
  });
  if (opts.upper) {
    // the slab this floor stands on
    plan.rooms.forEach((r) => {
      const pts = roomPoly(plan, r);
      if (pts.length < 3 || isOutdoor(r.type)) return;
      const slab = new THREE.Mesh(
        new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((q) => new THREE.Vector2(q.x, -q.y))), {
          depth: SLAB,
          bevelEnabled: false,
        }),
        trim,
      );
      slab.rotation.x = -Math.PI / 2;
      slab.position.y = -SLAB;
      slab.castShadow = slab.receiveShadow = true;
      root.add(slab);
    });
    return { root, ceil, segs: wallSegs, boxes, lights };
  }
  try {
    const site = buildSite(plan);
    if (site) root.add(site);
  } catch (e) {
    console.warn("site", e);
  }
  return { root, ceil, shell: buildShell(plan, opts), segs: wallSegs, boxes, lights };
}

function dispose(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material)
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
        if (m.map && !m.map.__cached) {
          /* textures are shared */
        }
        m.dispose();
      });
  });
}

function collide(world, p) {
  for (let pass = 0; pass < 3; pass++) {
    for (const s of world.segs) {
      const vx = s.bx - s.ax,
        vy = s.by - s.ay,
        l2 = vx * vx + vy * vy || 1e-9;
      let t = ((p.x - s.ax) * vx + (p.y - s.ay) * vy) / l2;
      t = Math.max(0, Math.min(1, t));
      const cx = s.ax + vx * t,
        cy = s.ay + vy * t;
      const dx = p.x - cx,
        dy = p.y - cy,
        d = Math.hypot(dx, dy),
        min = RADIUS + s.r;
      if (d < min) {
        if (d > 1e-6) {
          p.x = cx + (dx / d) * min;
          p.y = cy + (dy / d) * min;
        } else {
          const L = Math.sqrt(l2);
          p.x += (-vy / L) * min;
          p.y += (vx / L) * min;
        }
      }
    }
    for (const b of world.boxes) {
      const c = Math.cos(b.rot),
        s = Math.sin(b.rot);
      // world -> local (rotation in plan: local +z maps to (-sin, cos))
      const rx = p.x - b.cx,
        ry = p.y - b.cy;
      const lx = rx * c + ry * s,
        lz = -rx * s + ry * c;
      const qx = Math.max(-b.hw, Math.min(b.hw, lx)),
        qz = Math.max(-b.hd, Math.min(b.hd, lz));
      let dx = lx - qx,
        dz = lz - qz,
        d = Math.hypot(dx, dz);
      if (d < RADIUS) {
        if (d < 1e-6) {
          // inside the box: push out along the shortest axis
          const px = b.hw - Math.abs(lx),
            pz = b.hd - Math.abs(lz);
          if (px < pz) {
            dx = Math.sign(lx || 1);
            dz = 0;
            d = 1;
            const nx = Math.sign(lx || 1) * (b.hw + RADIUS);
            setLocal(p, b, nx, lz, c, s);
          } else {
            const nz = Math.sign(lz || 1) * (b.hd + RADIUS);
            setLocal(p, b, lx, nz, c, s);
          }
        } else setLocal(p, b, qx + (dx / d) * RADIUS, qz + (dz / d) * RADIUS, c, s);
      }
    }
  }
}
function setLocal(p, b, lx, lz, c, s) {
  p.x = b.cx + lx * c - lz * s;
  p.y = b.cy + lx * s + lz * c;
}

const LOOKS = {
  day: {
    hemi: [1.7, "#ffffff", "#cfc8ba"],
    sun: [2.3, "#fff6e8"],
    bg: "#dbe9f5",
    sky: "#5d9ad6",
    ground: "#c4c9a6",
    grass: "#a3b088",
    lamps: 0,
  },
  evening: {
    hemi: [0.75, "#ffcf9e", "#6d5444"],
    sun: [1.0, "#ff9d5c"],
    bg: "#f0b98a",
    sky: "#59588f",
    ground: "#a89684",
    grass: "#a8946e",
    lamps: 3,
  },
  night: {
    hemi: [0.2, "#7c92c4", "#1f2430"],
    sun: [0.1, "#8ea3d6"],
    bg: "#141a2b",
    sky: "#03050d",
    ground: "#1c2132",
    grass: "#27345a",
    lamps: 4,
  },
};

// ---- furniture animation: new pieces drop in with a bounce, and pieces that change place glide there ----
const REDUCED = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const outBack = (t) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);
const inOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
// the angle equal to `a` that is nearest to `b`, so a turn takes the short way round
const nearestTurn = (a, b) => b + ((((a - b) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;

function planItemAnims(root, prev, first) {
  if (first || REDUCED) return [];
  const list = [];
  const moved = [];
  root.children.forEach((g) => {
    const id = g.userData.itemId;
    if (!id) return;
    const was = prev.get(id);
    if (!was) {
      list.push({ g, kind: "pop", t: 0, delay: 0, y: g.position.y });
      return;
    }
    const far = Math.hypot(was.x - g.position.x, was.z - g.position.z) > 0.04;
    const turned = Math.abs(was.r - g.rotation.y) > 0.02;
    if (far || turned) moved.push({ g, was });
  });
  // one piece dragged by hand should follow the pointer; several moving at once is a re-arrangement, so they glide
  if (moved.length >= 2)
    moved.forEach(({ g, was }) =>
      list.push({
        g,
        kind: "glide",
        t: 0,
        delay: 0,
        from: { x: was.x, y: was.y, z: was.z, r: nearestTurn(was.r, g.rotation.y) },
        to: { x: g.position.x, y: g.position.y, z: g.position.z, r: g.rotation.y },
      }),
    );
  list.forEach((a, i) => {
    a.delay = Math.min(0.9, i * 0.04);
    if (a.kind === "pop") {
      a.g.scale.setScalar(0.001);
      a.g.position.y = a.y + 0.7;
    } else {
      a.g.position.set(a.from.x, a.from.y, a.from.z);
      a.g.rotation.y = a.from.r;
    }
  });
  return list;
}

function stepItemAnims(list, dt) {
  return list.filter((a) => {
    if (a.delay > 0) {
      a.delay -= dt;
      return true;
    }
    a.t = Math.min(1, a.t + dt / (a.kind === "pop" ? 0.7 : 0.85));
    if (a.kind === "pop") {
      a.g.scale.setScalar(Math.max(0.001, outBack(a.t)));
      a.g.position.y = a.y + 0.7 * (1 - Math.min(1, a.t * 1.6)) ** 2;
      if (a.t >= 1) {
        a.g.scale.setScalar(1);
        a.g.position.y = a.y;
      }
    } else {
      const e = inOutCubic(a.t),
        hop = Math.sin(Math.PI * a.t) * 0.22;
      a.g.position.x = a.from.x + (a.to.x - a.from.x) * e;
      a.g.position.z = a.from.z + (a.to.z - a.from.z) * e;
      a.g.position.y = a.from.y + (a.to.y - a.from.y) * e + hop;
      a.g.rotation.y = a.from.r + (a.to.r - a.from.r) * e;
      if (a.t >= 1) {
        a.g.position.set(a.to.x, a.to.y, a.to.z);
        a.g.rotation.y = a.to.r;
      }
    }
    return a.t < 1;
  });
}

const Viewer3D = forwardRef(function Viewer3D(
  { plan, mode, lighting = "day", onPlayer, onFail, emptyHint = "", shell = true },
  ref,
) {
  const host = useRef(null);
  const S = useRef({}); // three objects and live state
  const planRef = useRef(plan);
  planRef.current = plan;
  const shellRef = useRef(shell);
  shellRef.current = shell;

  useImperativeHandle(ref, () => ({
    capture() {
      const s = S.current;
      if (!s.renderer) return null;
      s.renderer.render(s.scene, s.camera);
      return s.renderer.domElement.toDataURL("image/png");
    },
    resetView() {
      fitCamera(S.current.mode === "top");
    },
    // straight-on views of the house: "front" looks from the street side, "side" from the right
    elevation(which) {
      const s = S.current;
      if (!s.camera || s.mode === "walk") return;
      const b = bounds(planRef.current);
      const cx = (b.minX + b.maxX) / 2,
        cz = (b.minY + b.maxY) / 2,
        sx = Math.max(b.maxX - b.minX, 3),
        sz = Math.max(b.maxY - b.minY, 3);
      const th = Math.tan((s.camera.fov * Math.PI) / 360),
        aspect = s.camera.aspect || 1;
      const wide = which === "front" ? sx : sz;
      const d = Math.max(wide / (2 * th * Math.min(aspect, 1.8)), 5 / th) * 1.05 + 3;
      const p1 =
        which === "front"
          ? new THREE.Vector3(cx, 2.6 + d * 0.1, cz + sz / 2 + d)
          : new THREE.Vector3(cx + sx / 2 + d, 2.6 + d * 0.1, cz);
      const t1 = new THREE.Vector3(cx, 2.2, cz);
      s.tween = { t: 0, dur: 0.8, p0: s.camera.position.clone(), p1, t0: s.controls.target.clone(), t1 };
    },
    teleport(x, y, yaw) {
      const s = S.current;
      if (!s.player) return;
      s.player.x = x;
      s.player.y = y;
      if (typeof yaw === "number") s.player.yaw = yaw;
      collide(s.world, s.player);
    },
    spawn() {
      return spawnPoint();
    },
  }));

  function spawnPoint() {
    const p = planRef.current;
    const r = p.rooms[0];
    if (r) {
      const c = polyCentroid(roomPoly(p, r));
      return { x: c.x, y: c.y };
    }
    const b = bounds(p);
    return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
  }
  function fitCamera(top) {
    const s = S.current;
    const b = bounds(planRef.current);
    const cx = (b.minX + b.maxX) / 2,
      cz = (b.minY + b.maxY) / 2;
    const sx = Math.max(b.maxX - b.minX, 3),
      sz = Math.max(b.maxY - b.minY, 3),
      span = Math.max(sx, sz);
    const aspect = s.camera.aspect || 1,
      th = Math.tan((s.camera.fov * Math.PI) / 360);
    s.controls.target.set(cx, 0, cz);
    if (top) {
      const d = Math.max(sz / (2 * th), sx / (2 * th * aspect)) * 1.12 + 1;
      s.camera.position.set(cx, d, cz + 0.001);
    } else {
      // fit the plan's footprint (as seen from a 3/4 angle) in the frame
      const fitW = Math.max(sx, sz) * 1.15,
        d = Math.max(fitW / (2 * th * Math.min(aspect, 1.6)), Math.hypot(sx, sz) / 2 / th) * 1.1 + 2;
      const dir = new THREE.Vector3(0.62, s.world?.shell ? 0.46 : 0.78, 0.8).normalize();
      s.camera.position.set(cx + dir.x * d, dir.y * d, cz + dir.z * d);
    }
    s.camera.near = 0.05;
    s.camera.far = 400;
    s.camera.updateProjectionMatrix();
    s.controls.update();
    s.sun.position.set(cx + span * 0.6, span * 1.2, cz + span * 0.4);
    s.sun.target.position.set(cx, 0, cz);
    s.sun.target.updateMatrixWorld();
    const sc = s.sun.shadow.camera;
    const e = span * 0.85;
    sc.left = -e;
    sc.right = e;
    sc.top = e;
    sc.bottom = -e;
    sc.updateProjectionMatrix();
  }

  // one-time setup
  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
    } catch {
      onFail && onFail();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "none";
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#efebe3");
    scene.fog = new THREE.Fog("#efebe3", 90, 260);
    // sky dome: horizon colour at the bottom blending to the sky colour overhead
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(250, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        uniforms: { top: { value: new THREE.Color("#5d9ad6") }, bottom: { value: new THREE.Color("#dbe9f5") } },
        vertexShader:
          "varying float vH; void main(){ vH = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader:
          "uniform vec3 top; uniform vec3 bottom; varying float vH; void main(){ gl_FragColor = vec4(mix(bottom, top, smoothstep(0.0, 0.55, vH)), 1.0);\n#include <colorspace_fragment>\n }",
      }),
    );
    dome.renderOrder = -1;
    scene.add(dome);
    // soft studio reflections on floors, glass and furniture
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.3;
      pmrem.dispose();
    } catch {
      /* the scene still renders without reflections */
    }
    const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 300);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minDistance = 1.5;
    controls.maxDistance = 120;
    scene.add(new THREE.HemisphereLight("#ffffff", "#cfc8ba", 1.7));
    const sun = new THREE.DirectionalLight("#fff6e8", 2.3);
    sun.castShadow = true;
    const big = Math.min(window.innerWidth, window.innerHeight) > 700;
    sun.shadow.mapSize.set(big ? 4096 : 2048, big ? 4096 : 2048);
    sun.shadow.radius = 3;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshStandardMaterial({ color: "#dad4c7", roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    ground.receiveShadow = true;
    scene.add(ground);
    const gt = floorTexture("grass").clone();
    gt.repeat.set(180, 180);
    gt.needsUpdate = true;
    const s = S.current;
    s.hemi = scene.children.find((o) => o.isHemisphereLight);
    Object.assign(s, {
      renderer,
      scene,
      camera,
      controls,
      sun,
      ground,
      dome,
      groundTex: gt,
      keys: new Set(),
      pad: new Set(),
      player: { x: 0, y: 0, yaw: 0, pitch: 0 },
      mode: "orbit",
      lastReport: 0,
      lampI: 0,
      fovT: 55,
      bob: 0,
      bobT: 0,
      tween: null,
      rise: null,
      tmpC: new THREE.Color(),
    });

    const resize = () => {
      const w = el.clientWidth || 300,
        h = el.clientHeight || 300;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // look around by dragging (walk mode)
    let drag = null;
    const down = (e) => {
      if (s.mode === "walk") {
        drag = { x: e.clientX, y: e.clientY };
        renderer.domElement.setPointerCapture(e.pointerId);
      }
    };
    const move = (e) => {
      if (!drag || s.mode !== "walk") return;
      s.player.yaw -= (e.clientX - drag.x) * 0.005;
      s.player.pitch = Math.max(-1.1, Math.min(1.1, s.player.pitch - (e.clientY - drag.y) * 0.004));
      drag = { x: e.clientX, y: e.clientY };
    };
    const up = () => {
      drag = null;
    };
    renderer.domElement.addEventListener("pointerdown", down);
    renderer.domElement.addEventListener("pointermove", move);
    renderer.domElement.addEventListener("pointerup", up);
    renderer.domElement.addEventListener("pointercancel", up);
    const KEYS = {
      KeyW: "f",
      ArrowUp: "f",
      KeyS: "b",
      ArrowDown: "b",
      KeyA: "l",
      KeyD: "r",
      ArrowLeft: "tl",
      ArrowRight: "tr",
      ShiftLeft: "run",
      ShiftRight: "run",
    };
    const kd = (e) => {
      if (s.mode !== "walk") return;
      const t = e.target.tagName;
      if (t === "INPUT" || t === "SELECT" || t === "TEXTAREA") return;
      if (KEYS[e.code]) {
        s.keys.add(KEYS[e.code]);
        e.preventDefault();
      }
    };
    const ku = (e) => {
      if (KEYS[e.code]) s.keys.delete(KEYS[e.code]);
    };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", () => s.keys.clear());

    let last = performance.now();
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      s.dome.position.copy(camera.position);
      // smooth change between day, evening and night
      const lk = s.lookT;
      if (lk) {
        const k = 1 - Math.exp(-dt * 4.5);
        s.hemi.intensity += (lk.hemi[0] - s.hemi.intensity) * k;
        s.hemi.color.lerp(s.tmpC.set(lk.hemi[1]), k);
        s.hemi.groundColor.lerp(s.tmpC.set(lk.hemi[2]), k);
        sun.intensity += (lk.sun[0] - sun.intensity) * k;
        sun.color.lerp(s.tmpC.set(lk.sun[1]), k);
        scene.background.lerp(s.tmpC.set(lk.bg), k);
        scene.fog.color.copy(scene.background);
        s.dome.material.uniforms.bottom.value.copy(scene.background);
        s.dome.material.uniforms.top.value.lerp(s.tmpC.set(lk.sky), k);
        ground.material.color.lerp(s.tmpC.set(s.grass ? lk.grass : lk.ground), k);
        s.lampI += (lk.lamps - s.lampI) * k;
        s.world?.lights.forEach((l) => {
          l.intensity = s.lampI;
        });
      }
      // field of view eases when entering or leaving walk mode
      if (Math.abs(camera.fov - s.fovT) > 0.05) {
        camera.fov += (s.fovT - camera.fov) * Math.min(1, dt * 7);
        camera.updateProjectionMatrix();
      }
      if (s.itemAnims?.length) s.itemAnims = stepItemAnims(s.itemAnims, dt);
      // rooms rise out of the floor the first time they appear
      if (s.rise && s.world) {
        s.rise.t = Math.min(1, s.rise.t + dt / 1.0);
        const e = 1 - Math.pow(1 - s.rise.t, 3);
        s.world.root.scale.y = Math.max(0.001, e);
        s.world.ceil.scale.y = Math.max(0.001, e);
        if (s.world.shell) s.world.shell.scale.y = Math.max(0.001, e);
        if (s.rise.t >= 1) s.rise = null;
      }
      if (s.mode === "walk") {
        const k = new Set([...s.keys, ...s.pad]),
          p = s.player;
        if (k.has("tl")) p.yaw += 1.8 * dt;
        if (k.has("tr")) p.yaw -= 1.8 * dt;
        const sp = (k.has("run") ? 3.4 : 1.7) * dt;
        let fx = 0,
          fz = 0;
        if (k.has("f")) fz -= 1;
        if (k.has("b")) fz += 1;
        if (k.has("l")) fx -= 1;
        if (k.has("r")) fx += 1;
        if (fx || fz) {
          const n = Math.hypot(fx, fz),
            c = Math.cos(p.yaw),
            sn = Math.sin(p.yaw);
          p.x += ((fx / n) * c + (fz / n) * sn) * sp;
          p.y += ((-fx / n) * sn + (fz / n) * c) * sp;
          collide(s.world, p);
        }
        // a very gentle step bob while moving
        const moving = fx || fz ? 1 : 0;
        s.bob += (moving - s.bob) * Math.min(1, dt * 8);
        s.bobT += dt * (k.has("run") ? 11 : 7.5) * moving;
        const bobY = Math.sin(s.bobT) * 0.014 * s.bob;
        camera.position.set(p.x, EYE + bobY, p.y);
        camera.rotation.set(p.pitch, p.yaw, 0, "YXZ");
        if (now - s.lastReport > 120) {
          s.lastReport = now;
          s.onPlayer && s.onPlayer({ x: p.x, y: p.y, yaw: p.yaw });
        }
      } else {
        // smooth fly between orbit and top views
        if (s.tween) {
          const tw = s.tween;
          tw.t = Math.min(1, tw.t + dt / tw.dur);
          const e = ease(tw.t);
          camera.position.lerpVectors(tw.p0, tw.p1, e);
          controls.target.lerpVectors(tw.t0, tw.t1, e);
          if (tw.t >= 1) s.tween = null;
        }
        controls.update();
      }
      renderer.render(scene, camera);
    });
    s.fit = fitCamera;
    return () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      if (s.world) {
        scene.remove(s.world.root, s.world.ceil, ...(s.world.shell ? [s.world.shell] : []));
        dispose(s.world.root);
        dispose(s.world.ceil);
      }
      controls.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
      S.current = {};
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  S.current.onPlayer = onPlayer;

  function applyLighting() {
    const s = S.current,
      look = LOOKS[lighting] || LOOKS.day;
    if (!s.scene) return;
    s.lookT = look; // the animation loop eases towards it
    s.world?.lights.forEach((l) => {
      l.intensity = s.lampI;
    });
  }

  // rebuild the world when the plan changes
  useEffect(() => {
    const s = S.current;
    if (!s.scene) return;
    const first = !s.world;
    // remember where every piece stood, so pieces that were added or moved can animate
    const prevPose = new Map();
    s.world?.root.children.forEach((c) => {
      const id = c.userData.itemId;
      if (id) prevPose.set(id, { x: c.position.x, y: c.position.y, z: c.position.z, r: c.rotation.y });
    });
    if (s.world) {
      s.scene.remove(s.world.root, s.world.ceil);
      if (s.world.shell) {
        s.scene.remove(s.world.shell);
        dispose(s.world.shell);
      }
      dispose(s.world.root);
      dispose(s.world.ceil);
    }
    s.world = buildWorld(plan);
    // a lawn around houses that have a garden or an exterior; a plain floor for flats
    const grass = plan.rooms.some((r) => isOutdoor(r.type)) || !!s.world.shell;
    if (s.grass !== grass) {
      s.grass = grass;
      s.ground.material.map = grass ? s.groundTex : null;
      s.ground.material.needsUpdate = true;
    }
    s.world.ceil.visible = s.mode === "walk";
    s.scene.add(s.world.root, s.world.ceil);
    s.itemAnims = planItemAnims(s.world.root, prevPose, first);
    if (s.world.shell) {
      s.world.shell.visible = shellRef.current && s.mode !== "top";
      s.scene.add(s.world.shell);
    }
    applyLighting();
    const b = bounds(plan),
      has = Object.keys(plan.nodes).length > 0;
    const span = Math.max(b.maxX - b.minX, b.maxY - b.minY),
      cx = (b.minX + b.maxX) / 2,
      cy = (b.minY + b.maxY) / 2,
      f = s.fitted;
    // re-frame the camera when the plan first appears or changes size a lot (not while walking)
    if (
      first ||
      (has &&
        (!f || !f.has || span > f.span * 1.5 || span < f.span * 0.6 || Math.hypot(cx - f.cx, cy - f.cy) > f.span * 0.6))
    ) {
      if (s.mode !== "walk") fitCamera(s.mode === "top");
      s.fitted = { has, span, cx, cy };
    }
    if (first && has) {
      s.world.root.scale.y = 0.001;
      s.world.ceil.scale.y = 0.001;
      if (s.world.shell) s.world.shell.scale.y = 0.001;
      s.rise = { t: 0 };
    }
    if (first) {
      const sp = spawnPoint();
      s.player.x = sp.x;
      s.player.y = sp.y;
    } else collide(s.world, s.player);
    // eslint-disable-next-line
  }, [plan]);

  useEffect(applyLighting, [lighting]);
  // show or hide the upper floors and roof
  useEffect(() => {
    const s = S.current;
    if (s.world?.shell) s.world.shell.visible = shell && s.mode !== "top";
  }, [shell]);

  // switch camera mode
  useEffect(() => {
    const s = S.current;
    if (!s.scene) return;
    s.mode = mode;
    s.keys.clear();
    s.pad.clear();
    if (s.world) s.world.ceil.visible = mode === "walk";
    if (s.world?.shell) s.world.shell.visible = shellRef.current && mode !== "top";
    s.controls.enabled = mode !== "walk";
    if (mode === "walk") {
      s.fovT = 72;
      s.tween = null;
      s.camera.near = 0.05;
      s.camera.updateProjectionMatrix();
    } else {
      s.fovT = 55;
      s.camera.fov = 55;
      s.camera.updateProjectionMatrix();
      s.camera.rotation.set(0, 0, 0);
      const p0 = s.camera.position.clone(),
        t0 = s.controls.target.clone();
      fitCamera(mode === "top");
      const p1 = s.camera.position.clone(),
        t1 = s.controls.target.clone();
      if (s.modeSeen && p0.distanceTo(p1) > 0.01) {
        s.camera.position.copy(p0);
        s.controls.target.copy(t0);
        s.controls.update();
        s.tween = { t: 0, dur: 0.9, p0, p1, t0, t1 };
      }
    }
    s.modeSeen = true;
  }, [mode]);

  const hold = (code) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      S.current.pad?.add(code);
    },
    onPointerUp: () => S.current.pad?.delete(code),
    onPointerLeave: () => S.current.pad?.delete(code),
    onPointerCancel: () => S.current.pad?.delete(code),
  });
  return (
    <div className="v3d">
      <div ref={host} className="v3d-canvas" />
      {emptyHint && (
        <div className="cfg3d-empty">
          <strong>Nothing to show in 3D yet</strong>
          <span>{emptyHint}</span>
        </div>
      )}
      {mode === "walk" && (
        <>
          <p className="v3d-hint">Drag to look. W A S D or the arrow keys to move, Shift to run.</p>
          <div className="v3d-pad" aria-label="Walk controls">
            <button type="button" aria-label="Turn left" {...hold("tl")}>
              ↶
            </button>
            <button type="button" aria-label="Walk forward" {...hold("f")}>
              ▲
            </button>
            <button type="button" aria-label="Turn right" {...hold("tr")}>
              ↷
            </button>
            <button type="button" aria-label="Step left" {...hold("l")}>
              ◀
            </button>
            <button type="button" aria-label="Walk back" {...hold("b")}>
              ▼
            </button>
            <button type="button" aria-label="Step right" {...hold("r")}>
              ▶
            </button>
          </div>
        </>
      )}
    </div>
  );
});
export default Viewer3D;
