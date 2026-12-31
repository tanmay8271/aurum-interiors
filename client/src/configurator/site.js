import * as THREE from "three";
import { isOutdoor } from "./catalog.js";
import { findEntrance } from "./exterior.js";
import { pointInPoly, roomArea, roomPoly } from "./plan.js";
import { FACADE_TILE_M, facadeTexture, floorTexture } from "./textures.js";

// The plot around a villa: boundary wall with coping and pillars, a gate, a paved path to the front door
// and shrubs along the fence. Everything comes from the garden area and the rooms in the plan.

// where the plot is and where the gate goes; also used by the walls so they leave a gap for the gate
export function siteInfo(plan) {
  const gardens = plan.rooms
    .filter((r) => r.type === "garden")
    .map((r) => ({ r, poly: roomPoly(plan, r) }))
    .filter((g) => g.poly.length >= 3)
    .sort((a, b) => roomArea(plan, b.r) - roomArea(plan, a.r));
  if (!gardens.length) return null;
  const poly = gardens[0].poly,
    xs = poly.map((q) => q.x),
    ys = poly.map((q) => q.y);
  const plot = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  const W = plot.x1 - plot.x0,
    D = plot.y1 - plot.y0;
  if (W < 6 || D < 6 || roomArea(plan, gardens[0].r) < W * D * 0.9) return null; // only plain rectangular plots
  let gx = (plot.x0 + plot.x1) / 2,
    gw = 3.2;
  const drive = plan.rooms.find((r) => r.type === "driveway" && roomPoly(plan, r).length >= 3);
  if (drive) {
    const dp = roomPoly(plan, drive),
      dx = dp.map((q) => q.x),
      dy = dp.map((q) => q.y);
    if (Math.abs(Math.max(...dy) - plot.y1) < 1.5) {
      gx = (Math.min(...dx) + Math.max(...dx)) / 2;
      gw = Math.min(5, Math.max(3, Math.max(...dx) - Math.min(...dx) + 0.4));
    }
  }
  gx = Math.min(plot.x1 - gw / 2 - 0.6, Math.max(plot.x0 + gw / 2 + 0.6, gx));
  return { plot, gate: { x0: gx - gw / 2, x1: gx + gw / 2, x: gx, w: gw, y: plot.y1 }, drive };
}

// the gate gap as an opening on a wall lying on the front edge of the plot, or null
export function gateGap(plan, w, info) {
  if (!info) return null;
  const A = plan.nodes[w.a],
    B = plan.nodes[w.b];
  if (!A || !B || Math.abs(A.y - info.plot.y1) > 0.35 || Math.abs(B.y - info.plot.y1) > 0.35) return null;
  const dx = B.x - A.x,
    L = Math.abs(dx);
  if (L < 0.5) return null;
  const sgn = dx > 0 ? 1 : -1;
  const s0 = Math.max(0, (info.gate.x0 - A.x) * sgn),
    s1 = Math.min(L, (info.gate.x1 - A.x) * sgn);
  const lo = Math.min(s0, s1),
    hi = Math.max(s0, s1);
  if (hi - lo < 0.5) return null;
  return { kind: "gap", pos: (lo + hi) / 2, w: hi - lo, sill: 0, h: 9 };
}

function hash(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function buildSite(plan) {
  const info = siteInfo(plan);
  if (!info) return null;
  const { plot, gate } = info;
  const g = new THREE.Group();
  const plaster = new THREE.MeshStandardMaterial({ color: plan.wallColor || "#e8e2d4", roughness: 0.95 });
  const stone = new THREE.MeshStandardMaterial({ map: facadeTexture("stone"), roughness: 0.9 });
  const metal = new THREE.MeshStandardMaterial({ color: "#26282c", roughness: 0.4, metalness: 0.7 });
  const lamp = new THREE.MeshStandardMaterial({ color: "#fff3d6", emissive: "#ffcf80", emissiveIntensity: 1.4 });
  const add = (geo, mat, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const edges = [
    { n: "back", ax: plot.x0, ay: plot.y0, bx: plot.x1, by: plot.y0 },
    { n: "front", ax: plot.x0, ay: plot.y1, bx: plot.x1, by: plot.y1 },
    { n: "left", ax: plot.x0, ay: plot.y0, bx: plot.x0, by: plot.y1 },
    { n: "right", ax: plot.x1, ay: plot.y0, bx: plot.x1, by: plot.y1 },
  ];
  const pier = (x, y, h, lit) => {
    add(B(0.45, h, 0.45), plaster, x, h / 2, y);
    add(B(0.34, h * 0.35, 0.47), stone, x, h * 0.175, y);
    add(B(0.56, 0.09, 0.56), stone, x, h + 0.045, y);
    if (lit) add(new THREE.SphereGeometry(0.13, 12, 8), lamp, x, h + 0.2, y).castShadow = false;
  };
  edges.forEach((e) => {
    const horiz = e.ay === e.by,
      len = horiz ? e.bx - e.ax : e.by - e.ay;
    // a wall the person drew along this edge?
    const own = plan.walls.filter((w) => {
      const a = plan.nodes[w.a],
        b = plan.nodes[w.b];
      if (!a || !b) return false;
      return horiz
        ? Math.abs(a.y - e.ay) < 0.35 && Math.abs(b.y - e.ay) < 0.35
        : Math.abs(a.x - e.ax) < 0.35 && Math.abs(b.x - e.ax) < 0.35;
    });
    const hOf = own.length ? Math.max(...own.map((w) => w.h || plan.wallH)) : 1.7;
    const t = own.length ? own[0].t || plan.wallT : 0.2;
    // pieces of the edge, minus the gate gap on the front
    let pieces = [[0, len]];
    if (e.n === "front")
      pieces = [
        [0, gate.x0 - plot.x0],
        [gate.x1 - plot.x0, len],
      ];
    pieces.forEach(([s0, s1]) => {
      if (s1 - s0 < 0.1) return;
      const cx = horiz ? e.ax + (s0 + s1) / 2 : e.ax,
        cz = horiz ? e.ay : e.ay + (s0 + s1) / 2;
      const along = s1 - s0;
      if (!own.length) {
        const geo = B(horiz ? along : t, hOf, horiz ? t : along);
        add(geo, plaster, cx, hOf / 2, cz);
      }
      // coping on top
      add(B(horiz ? along + 0.04 : t + 0.1, 0.07, horiz ? t + 0.1 : along + 0.04), stone, cx, hOf + 0.035, cz);
      // pillars every few metres
      const n = Math.max(1, Math.round(along / 3.6));
      for (let i = 0; i <= n; i++) {
        const s = s0 + (along * i) / n;
        const px = horiz ? e.ax + s : e.ax,
          pz = horiz ? e.ay : e.ay + s;
        pier(px, pz, hOf + 0.25, false);
      }
    });
  });
  // gate piers and leaves
  [gate.x0, gate.x1].forEach((x) => pier(x, plot.y1, 2.15, true));
  [-1, 1].forEach((sd) => {
    const hx = sd < 0 ? gate.x0 + 0.25 : gate.x1 - 0.25,
      len = gate.w / 2 - 0.3;
    const leaf = new THREE.Group();
    leaf.position.set(hx, 0, plot.y1);
    leaf.rotation.y = sd < 0 ? 1.15 : -1.15;
    const gh = 1.55,
      cx = (sd < 0 ? 1 : -1) * (len / 2);
    const part = (w, h, d, x, y) => {
      const m = new THREE.Mesh(B(w, h, d), metal);
      m.position.set(cx + x, y, 0);
      m.castShadow = true;
      leaf.add(m);
    };
    part(len, 0.07, 0.07, 0, 0.2);
    part(len, 0.07, 0.07, 0, gh);
    part(0.07, gh, 0.07, -len / 2, gh / 2 + 0.05);
    part(0.07, gh, 0.07, len / 2, gh / 2 + 0.05);
    const bars = Math.round(len / 0.13);
    for (let i = 1; i < bars; i++) part(0.025, gh - 0.2, 0.025, -len / 2 + (len * i) / bars, gh / 2 + 0.1);
    g.add(leaf);
  });

  // path from the gate (or the end of the driveway) to the front door
  const polysIn = plan.rooms.filter((r) => !isOutdoor(r.type)).map((r) => roomPoly(plan, r));
  const ent = findEntrance(plan);
  const pathMat = new THREE.MeshStandardMaterial({ map: floorTexture("paving"), roughness: 0.85 });
  const keepOut = (x, y, m) =>
    polysIn.some((p) =>
      [
        [0, 0],
        [m, 0],
        [-m, 0],
        [0, m],
        [0, -m],
      ].some(([ox, oy]) => pointInPoly({ x: x + ox, y: y + oy }, p)),
    );
  if (ent && !info.drive) {
    const E = { x: ent.px + ent.n.x * 0.6, y: ent.py + ent.n.y * 0.6 };
    const start = { x: gate.x, y: plot.y1 - 0.1 };
    let pts;
    if (Math.abs(ent.n.y) >= Math.abs(ent.n.x)) {
      const my = Math.min(plot.y1 - 1.2, E.y + ent.n.y * 2.2);
      pts = [start, { x: gate.x, y: my }, { x: E.x, y: my }, E];
    } else pts = [start, { x: gate.x, y: E.y }, E];
    // reject when it would run through the house
    let ok = true;
    for (let i = 0; i < pts.length - 1; i++)
      for (let k = 0; k <= 20; k++) {
        const x = pts[i].x + ((pts[i + 1].x - pts[i].x) * k) / 20,
          y = pts[i].y + ((pts[i + 1].y - pts[i].y) * k) / 20;
        if (i < pts.length - 2 || k < 18) if (keepOut(x, y, 0.3)) ok = false;
      }
    if (ok)
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i],
          b = pts[i + 1],
          horizontal = Math.abs(a.y - b.y) < 1e-6,
          w = 1.3,
          x0 = Math.min(a.x, b.x) - (horizontal ? w / 2 : w / 2),
          x1 = Math.max(a.x, b.x) + w / 2,
          y0 = Math.min(a.y, b.y) - w / 2,
          y1 = Math.max(a.y, b.y) + w / 2;
        const sh = new THREE.Shape([
          new THREE.Vector2(x0, -y0),
          new THREE.Vector2(x1, -y0),
          new THREE.Vector2(x1, -y1),
          new THREE.Vector2(x0, -y1),
        ]);
        const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), pathMat);
        m.rotation.x = -Math.PI / 2;
        m.position.y = 0.007;
        m.receiveShadow = true;
        g.add(m);
      }
  }

  // shrubs along the inside of the boundary
  const spots = [];
  const items = plan.items || [];
  const inset = 0.75;
  for (let x = plot.x0 + 1.2; x < plot.x1 - 0.8; x += 2.3) {
    spots.push([x, plot.y0 + inset]);
    if (Math.abs(x - gate.x) > gate.w / 2 + 1.2) spots.push([x, plot.y1 - inset]);
  }
  for (let y = plot.y0 + 2.2; y < plot.y1 - 1; y += 2.3) spots.push([plot.x0 + inset, y], [plot.x1 - inset, y]);
  const free = spots.filter(
    ([x, y], i) =>
      !keepOut(x, y, 1) &&
      !plan.rooms.some((r) => r.type !== "garden" && pointInPoly({ x, y }, roomPoly(plan, r))) &&
      !items.some((it) => Math.hypot(it.x - x, it.y - y) < 1.1) &&
      hash(i) > 0.2,
  );
  if (free.length) {
    const inst = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.5, 1),
      new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 }),
      free.length,
    );
    const m4 = new THREE.Matrix4(),
      col = new THREE.Color();
    free.forEach(([x, y], i) => {
      const s = 0.7 + hash(i + 9) * 0.7;
      m4.compose(
        new THREE.Vector3(x, 0.32 * s, y),
        new THREE.Quaternion(),
        new THREE.Vector3(s * 1.15, s * 0.8, s * 1.15),
      );
      inst.setMatrixAt(i, m4);
      col.setHSL(0.27 + hash(i + 3) * 0.06, 0.4, 0.2 + hash(i + 5) * 0.1);
      inst.setColorAt(i, col);
    });
    inst.castShadow = inst.receiveShadow = true;
    g.add(inst);
  }
  return g;
}
export { FACADE_TILE_M };
