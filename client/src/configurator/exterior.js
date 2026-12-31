import * as THREE from "three";
import { isOutdoor } from "./catalog.js";
import { openingsOf, pointInPoly, resolveExterior, roomArea, roomPoly, wallLen } from "./plan.js";
import { FACADE_TILE_M, facadeTexture, floorTexture, roofTexture } from "./textures.js";

// The outside of the house: extra storeys, slabs, a front balcony with porch columns, and the roof.
// Everything is generated from the ground-floor plan, so it follows whatever the person draws.
const SLAB = 0.2;

// scales a box's UVs so a texture tile covers `tile` metres on every face
function boxUV(geo, w, h, d, tile) {
  const uv = geo.attributes.uv;
  const dims = [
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

// a flat polygon of triangles with planar UVs so tiles keep their real size on a sloped face
function addFace(pos, uvs, pts, tile) {
  const [a, b, c] = pts;
  const e1 = new THREE.Vector3().subVectors(b, a).normalize();
  const n = new THREE.Vector3().crossVectors(e1, new THREE.Vector3().subVectors(c, a)).normalize();
  const e2 = new THREE.Vector3().crossVectors(n, e1).normalize();
  const tri = (p, q, r) =>
    [p, q, r].forEach((v) => {
      pos.push(v.x, v.y, v.z);
      const d = new THREE.Vector3().subVectors(v, a);
      uvs.push(d.dot(e1) / tile, d.dot(e2) / tile);
    });
  for (let i = 1; i < pts.length - 1; i++) tri(pts[0], pts[i], pts[i + 1]);
}

export function buildShell(plan, opts = {}) {
  const ex = resolveExterior(plan);
  const rooms = plan.rooms.filter((r) => !isOutdoor(r.type) && roomPoly(plan, r).length >= 3);
  if (!rooms.length) return null;

  const H = plan.wallH,
    g = new THREE.Group();
  const paint = (c, rough = 0.92) => new THREE.MeshStandardMaterial({ color: c, roughness: rough });
  const wallM = paint(plan.wallColor || "#efe9dd");
  const trim = paint("#f4f1ea", 0.6);
  const glass = new THREE.MeshStandardMaterial({
    color: "#9cc7de",
    roughness: 0.1,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const accentM =
    ex.accent === "none" ? null : new THREE.MeshStandardMaterial({ map: facadeTexture(ex.accent), roughness: 0.85 });
  const add = (mesh, cast = true) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  const box = (w, h, d, mat, x, y, z, tile) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (tile) boxUV(geo, w, h, d, tile);
    const m = add(new THREE.Mesh(geo, mat));
    m.position.set(x, y, z);
    return m;
  };
  const polyShape = (pts) => new THREE.Shape(pts.map((q) => new THREE.Vector2(q.x, -q.y)));

  // which walls belong to the house, and which of those face outside (used by one room only)
  const count = new Map();
  rooms.forEach((r) =>
    r.nodes.forEach((a, i) => {
      const b = r.nodes[(i + 1) % r.nodes.length];
      const w = plan.walls.find((q) => (q.a === a && q.b === b) || (q.a === b && q.b === a));
      if (w) count.set(w.id, (count.get(w.id) || 0) + 1);
    }),
  );
  const houseWalls = plan.walls.filter((w) => count.has(w.id) && !w.h);
  const nodesAll = rooms.flatMap((r) => r.nodes.map((id) => plan.nodes[id]));
  const bb = {
    x0: Math.min(...nodesAll.map((q) => q.x)),
    x1: Math.max(...nodesAll.map((q) => q.x)),
    y0: Math.min(...nodesAll.map((q) => q.y)),
    y1: Math.max(...nodesAll.map((q) => q.y)),
  };
  // `opts.floors` > 1 means the person drew each upper floor themselves (drawn by the viewer), so none is copied here
  const custom = (opts.floors || 1) > 1;
  const storeys = custom ? opts.floors : Math.max(1, Math.min(3, Math.round(ex.storeys)));
  const baseOf = (lv) => lv * (H + SLAB); // floor level of storey lv (top of its slab)

  // ---- upper storeys ----
  for (let lv = 1; lv < storeys && !custom; lv++) {
    const y0 = baseOf(lv);
    rooms.forEach((r) => {
      const pts = roomPoly(plan, r);
      const ext = new THREE.ExtrudeGeometry(polyShape(pts), { depth: SLAB, bevelEnabled: false });
      const slab = add(new THREE.Mesh(ext, trim), false);
      slab.rotation.x = -Math.PI / 2;
      slab.position.y = y0 - SLAB;
      const fl = new THREE.Mesh(
        new THREE.ShapeGeometry(polyShape(pts)),
        new THREE.MeshStandardMaterial({ map: floorTexture(r.floor), roughness: 0.6 }),
      );
      fl.rotation.x = -Math.PI / 2;
      fl.position.y = y0 + 0.003;
      fl.receiveShadow = true;
      g.add(fl);
    });
    houseWalls.forEach((w) => {
      const A = plan.nodes[w.a],
        B = plan.nodes[w.b],
        L = wallLen(plan, w);
      if (!A || !B || L < 0.05) return;
      const outer = count.get(w.id) === 1;
      const front = outer && Math.abs(A.y - bb.y1) < 0.2 && Math.abs(B.y - bb.y1) < 0.2;
      const mat = front && accentM ? accentM : w.c ? paint(w.c) : wallM;
      const t = w.t || plan.wallT,
        ang = Math.atan2(B.y - A.y, B.x - A.x),
        dx = (B.x - A.x) / L,
        dy = (B.y - A.y) / L;
      const at = (obj, s, y) => {
        obj.position.set(A.x + dx * s, y0 + y, A.y + dy * s);
        obj.rotation.y = -ang;
        return obj;
      };
      const solid = (s0, s1, ya, yb, m = mat) => {
        const a = s0 <= 0.001 ? -t / 2 : s0,
          b = s1 >= L - 0.001 ? L + t / 2 : s1;
        if (b - a < 0.01 || yb - ya < 0.01) return;
        const geo = new THREE.BoxGeometry(b - a, yb - ya, t);
        if (m === accentM) boxUV(geo, b - a, yb - ya, t, FACADE_TILE_M);
        const mesh = add(new THREE.Mesh(geo, m));
        at(mesh, (a + b) / 2, (ya + yb) / 2);
      };
      // doors on outside walls become windows upstairs; inside doors stay open
      const ops = openingsOf(plan, w.id).map((o) =>
        outer && o.kind === "door" ? { ...o, kind: "window", sill: 0.9, h: 1.3, w: Math.min(o.w + 0.3, 1.8) } : o,
      );
      let cur = 0;
      ops.forEach((o) => {
        const s0 = o.pos - o.w / 2,
          s1 = o.pos + o.w / 2,
          sill = o.kind === "door" ? 0 : o.sill || 0.9;
        solid(cur, s0, 0, H);
        if (sill > 0.01) solid(s0, s1, 0, sill);
        if (sill + o.h < H - 0.01) solid(s0, s1, sill + o.h, H);
        cur = s1;
        if (o.kind === "window") {
          const gl = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, 0.015), glass);
          g.add(at(gl, o.pos, sill + o.h / 2));
          [sill + 0.025, sill + o.h - 0.025].forEach((yy) =>
            add(at(new THREE.Mesh(new THREE.BoxGeometry(o.w, 0.05, t + 0.04), trim), o.pos, yy), false),
          );
          [-1, 1].forEach((sd) =>
            add(
              at(
                new THREE.Mesh(new THREE.BoxGeometry(0.05, o.h, t + 0.04), trim),
                o.pos + sd * (o.w / 2 - 0.025),
                sill + o.h / 2,
              ),
              false,
            ),
          );
        }
      });
      solid(cur, L, 0, H);
    });
  }

  // ---- front balcony (upstairs) or porch canopy (single storey), with columns ----
  const frontWalls = houseWalls.filter((w) => {
    const A = plan.nodes[w.a],
      B = plan.nodes[w.b];
    return count.get(w.id) === 1 && Math.abs(A.y - bb.y1) < 0.2 && Math.abs(B.y - bb.y1) < 0.2;
  });
  if (ex.balcony && frontWalls.length) {
    const xs = frontWalls.flatMap((w) => [plan.nodes[w.a].x, plan.nodes[w.b].x]);
    const x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      W = x1 - x0,
      D = 1.6,
      slabY = storeys >= 2 ? H : H - SLAB, // underside of the slab
      cy = bb.y1 + D / 2;
    box(W + 0.1, SLAB, D, trim, (x0 + x1) / 2, slabY + SLAB / 2, cy);
    const colMat = accentM || trim;
    const n = Math.max(2, Math.ceil(W / 3.2) + 1);
    for (let i = 0; i < n; i++) {
      const cx = x0 + 0.2 + ((W - 0.4) * i) / (n - 1);
      box(0.32, slabY, 0.32, colMat, cx, slabY / 2, bb.y1 + D - 0.25, ex.accent === "none" ? 0 : FACADE_TILE_M);
      box(0.4, 0.12, 0.4, trim, cx, slabY - 0.06, bb.y1 + D - 0.25);
    }
    if (storeys >= 2) {
      const top = H + SLAB;
      box(W + 0.1, 0.06, 0.06, trim, (x0 + x1) / 2, top + 1.0, bb.y1 + D - 0.04);
      const bars = Math.round(W / 0.14);
      for (let i = 0; i <= bars; i++)
        box(0.025, 0.95, 0.025, paint("#2c2a27", 0.5), x0 + (W * i) / bars, top + 0.5, bb.y1 + D - 0.04);
      [x0, x1].forEach((xx) => box(0.06, 1.0, D, trim, xx, top + 0.5, cy));
    }
  }

  // ---- plinth, eaves band and entrance canopy (every house gets these) ----
  const stoneM = new THREE.MeshStandardMaterial({ map: facadeTexture("stone"), roughness: 0.9 });
  const darkM = new THREE.MeshStandardMaterial({ color: "#2f3135", roughness: 0.45, metalness: 0.5 });
  const spans = (w, kinds, pad) => {
    // the parts of a wall that have no opening of these kinds
    const L = wallLen(plan, w),
      ops = openingsOf(plan, w.id).filter((o) => kinds.includes(o.kind));
    const out = [];
    let cur = 0;
    ops.forEach((o) => {
      if (o.pos - o.w / 2 - pad > cur) out.push([cur, o.pos - o.w / 2 - pad]);
      cur = Math.max(cur, o.pos + o.w / 2 + pad);
    });
    if (cur < L) out.push([cur, L]);
    return out;
  };
  const strip = (w, s0, s1, y, h, thick, mat, tile) => {
    const A = plan.nodes[w.a],
      B = plan.nodes[w.b],
      L = wallLen(plan, w),
      dx = (B.x - A.x) / L,
      dy = (B.y - A.y) / L;
    const a = s0 <= 0.01 ? -thick / 2 : s0,
      b = s1 >= L - 0.01 ? L + thick / 2 : s1;
    if (b - a < 0.05) return;
    const geo = new THREE.BoxGeometry(b - a, h, thick);
    if (tile) boxUV(geo, b - a, h, thick, tile);
    const m = add(new THREE.Mesh(geo, mat), false);
    m.position.set(A.x + dx * ((a + b) / 2), y + h / 2, A.y + dy * ((a + b) / 2));
    m.rotation.y = -Math.atan2(B.y - A.y, B.x - A.x);
  };
  const outerWalls = houseWalls.filter((w) => count.get(w.id) === 1);
  outerWalls.forEach((w) => {
    const t = w.t || plan.wallT;
    spans(w, ["door"], 0.04).forEach(([a, b]) => strip(w, a, b, 0, 0.55, t + 0.07, stoneM, FACADE_TILE_M));
    spans(w, ["door", "window"], 0.05).forEach(([a, b]) => strip(w, a, b, H - 0.17, 0.17, t + 0.1, trim));
  });
  const ent = findEntrance(plan, rooms, outerWalls);
  if (ent && !ex.balcony) {
    const grp = new THREE.Group();
    grp.position.set(ent.px, 0, ent.py);
    grp.rotation.y = Math.atan2(ent.n.x, ent.n.y);
    const W = Math.max(2.4, ent.w + 1.4),
      D = 1.6,
      z0 = ent.t / 2,
      yC = Math.min(H - 0.1, 2.85);
    const part = (w2, h2, d2, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, d2), mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      grp.add(m);
    };
    part(W, 0.2, D, trim, 0, yC, z0 + D / 2);
    part(W + 0.1, 0.06, D + 0.1, darkM, 0, yC + 0.13, z0 + D / 2);
    [-1, 1].forEach((sd) => {
      part(0.3, yC - 0.1, 0.3, accentM || stoneM, sd * (W / 2 - 0.25), (yC - 0.1) / 2 + 0.12, z0 + D - 0.25);
      part(0.4, 0.12, 0.4, trim, sd * (W / 2 - 0.25), 0.06, z0 + D - 0.25);
      part(0.4, 0.1, 0.4, trim, sd * (W / 2 - 0.25), yC - 0.1, z0 + D - 0.25);
    });
    part(W - 0.2, 0.14, D - 0.1, stoneM, 0, 0.07, z0 + (D - 0.1) / 2);
    part(W, 0.07, 0.4, stoneM, 0, 0.035, z0 + D + 0.1);
    g.add(grp);
  }

  // ---- roof: built from the real footprint, one section per rectangle of the plan ----
  const yTop = H + (storeys - 1) * (H + SLAB);
  const kind = ex.roof;
  const rp = opts.top || plan;
  const rrooms = rp.rooms.filter((r) => !isOutdoor(r.type) && roomPoly(rp, r).length >= 3);
  const rOuter =
    rp === plan
      ? outerWalls
      : rp.walls.filter(
          (w) =>
            !w.h &&
            rrooms.filter((r) =>
              r.nodes.some((n, i) => {
                const m = r.nodes[(i + 1) % r.nodes.length];
                return (n === w.a && m === w.b) || (n === w.b && m === w.a);
              }),
            ).length === 1,
        );
  const roofRects = footprintRects(rp, rrooms);
  const flatRoof = () => {
    rrooms.forEach((r) => {
      const pts = roomPoly(rp, r);
      const roofSlab = add(
        new THREE.Mesh(new THREE.ExtrudeGeometry(polyShape(pts), { depth: SLAB, bevelEnabled: false }), trim),
        false,
      );
      roofSlab.rotation.x = -Math.PI / 2;
      roofSlab.position.y = yTop;
    });
    rOuter.forEach((w) => {
      const A = rp.nodes[w.a],
        B = rp.nodes[w.b],
        L = wallLen(rp, w),
        t = (w.t || rp.wallT) + 0.06;
      const m = add(new THREE.Mesh(new THREE.BoxGeometry(L + t, 0.45, t), trim));
      m.position.set((A.x + B.x) / 2, yTop + SLAB + 0.225, (A.y + B.y) / 2);
      m.rotation.y = -Math.atan2(B.y - A.y, B.x - A.x);
    });
  };
  if (kind === "flat") flatRoof();
  else if (kind === "hip" || kind === "gable") {
    const o = 0.6,
      yb = yTop + SLAB * 0.5,
      V = (x, y, z) => new THREE.Vector3(x, y, z),
      pos = [],
      uvs = [],
      gables = [],
      tile = 0.9,
      tan = Math.tan((25 * Math.PI) / 180);
    const ridgeM = new THREE.MeshStandardMaterial({ color: ex.roofColor, roughness: 0.7 });
    roofRects.forEach((rc) => {
      const ex0 = rc.x0 - o,
        ex1 = rc.x1 + o,
        ey0 = rc.y0 - o,
        ey1 = rc.y1 + o,
        Wd = ex1 - ex0,
        Dd = ey1 - ey0,
        along = Wd >= Dd,
        half = Math.min(Wd, Dd) / 2,
        rise = Math.min(half * tan, 3.4),
        mx = (ex0 + ex1) / 2,
        mz = (ey0 + ey1) / 2,
        hip = kind === "hip";
      const r0 = along ? V(ex0 + (hip ? half : 0), yb + rise, mz) : V(mx, yb + rise, ey0 + (hip ? half : 0));
      const r1 = along ? V(ex1 - (hip ? half : 0), yb + rise, mz) : V(mx, yb + rise, ey1 - (hip ? half : 0));
      const c00 = V(ex0, yb, ey0),
        c10 = V(ex1, yb, ey0),
        c11 = V(ex1, yb, ey1),
        c01 = V(ex0, yb, ey1);
      if (along) {
        addFace(pos, uvs, [c01, c11, r1, r0], tile);
        addFace(pos, uvs, [c10, c00, r0, r1], tile);
        if (hip) {
          addFace(pos, uvs, [c00, c01, r0], tile);
          addFace(pos, uvs, [c11, c10, r1], tile);
        } else gables.push([c00, c01, r0], [c11, c10, r1]);
      } else {
        addFace(pos, uvs, [c00, c01, r1, r0], tile);
        addFace(pos, uvs, [c11, c10, r0, r1], tile);
        if (hip) {
          addFace(pos, uvs, [c01, c11, r1], tile);
          addFace(pos, uvs, [c10, c00, r0], tile);
        } else gables.push([c01, c11, r1], [c10, c00, r0]);
      }
      // fascia boards round the eaves, a soffit underneath and a ridge cap
      const fh = 0.2;
      box(Wd, fh, 0.06, trim, mx, yb - fh / 2 + 0.03, ey0);
      box(Wd, fh, 0.06, trim, mx, yb - fh / 2 + 0.03, ey1);
      box(0.06, fh, Dd, trim, ex0, yb - fh / 2 + 0.03, mz);
      box(0.06, fh, Dd, trim, ex1, yb - fh / 2 + 0.03, mz);
      box(Wd, 0.04, Dd, trim, mx, yb - 0.04, mz);
      const rl = r0.distanceTo(r1);
      if (rl > 0.2) {
        const cap = box(
          along ? rl + 0.1 : 0.22,
          0.14,
          along ? 0.22 : rl + 0.1,
          ridgeM,
          (r0.x + r1.x) / 2,
          yb + rise + 0.05,
          (r0.z + r1.z) / 2,
        );
        cap.castShadow = true;
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    const rt = roofTexture(ex.roofColor);
    add(
      new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          map: rt,
          bumpMap: rt,
          bumpScale: 1.2,
          roughness: 0.78,
          side: THREE.DoubleSide,
        }),
      ),
    );
    gables.forEach((tri) => {
      const gp = [];
      tri.forEach((v) => gp.push(v.x, v.y - 0.05, v.z));
      const gg = new THREE.BufferGeometry();
      gg.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3));
      gg.computeVertexNormals();
      add(
        new THREE.Mesh(
          gg,
          new THREE.MeshStandardMaterial({
            color: plan.wallColor || "#efe9dd",
            roughness: 0.9,
            side: THREE.DoubleSide,
          }),
        ),
        false,
      );
    });
    // a slab under the roof so the house top is closed
    rrooms.forEach((r) => {
      const rs = add(
        new THREE.Mesh(
          new THREE.ExtrudeGeometry(polyShape(roomPoly(rp, r)), { depth: SLAB * 0.5, bevelEnabled: false }),
          trim,
        ),
        false,
      );
      rs.rotation.x = -Math.PI / 2;
      rs.position.y = yTop;
    });
  }
  return g;
}

// Splits the footprint into rectangles (one roof section each). An L-shaped or stepped house gets several
// sections that meet in valleys; a plain rectangular house gets one. Falls back to the bounding box when the
// plan is too ragged to split cleanly.
function footprintRects(plan, rooms) {
  const polys = rooms.map((r) => roomPoly(plan, r));
  const all = polys.flat();
  const snap = (vals) => {
    const v = [...vals].sort((a, b) => a - b),
      out = [];
    v.forEach((x) => {
      if (!out.length || x - out[out.length - 1] > 0.18) out.push(x);
    });
    return out;
  };
  const xs = snap(all.map((q) => q.x)),
    ys = snap(all.map((q) => q.y));
  const bbox = { x0: xs[0], x1: xs[xs.length - 1], y0: ys[0], y1: ys[ys.length - 1] };
  const filled = (i, j) => {
    const c = { x: (xs[i] + xs[i + 1]) / 2, y: (ys[j] + ys[j + 1]) / 2 };
    return polys.some((p) => pointInPoly(c, p));
  };
  let runs = [],
    prev = [];
  for (let j = 0; j < ys.length - 1; j++) {
    const cur = [];
    let i = 0;
    while (i < xs.length - 1) {
      if (!filled(i, j)) {
        i++;
        continue;
      }
      let k = i;
      while (k + 1 < xs.length - 1 && filled(k + 1, j)) k++;
      const same = prev.find((r) => r.i0 === i && r.i1 === k);
      if (same) {
        same.j1 = j;
        cur.push(same);
      } else {
        const r = { i0: i, i1: k, j0: j, j1: j };
        runs.push(r);
        cur.push(r);
      }
      i = k + 1;
    }
    prev = cur;
  }
  const rects = runs
    .map((r) => ({ x0: xs[r.i0], x1: xs[r.i1 + 1], y0: ys[r.j0], y1: ys[r.j1 + 1] }))
    .filter((r) => r.x1 - r.x0 >= 1.5 && r.y1 - r.y0 >= 1.5);
  const total = rooms.reduce((s, r) => s + roomArea(plan, r), 0),
    covered = rects.reduce((s, r) => s + (r.x1 - r.x0) * (r.y1 - r.y0), 0);
  if (!rects.length || rects.length > 6 || covered < total * 0.7) return [bbox];
  return rects;
}

// The outside door nearest the front of the house, with the direction it faces.
export function findEntrance(plan, rooms, outerWalls) {
  if (!rooms) rooms = plan.rooms.filter((r) => !isOutdoor(r.type) && roomPoly(plan, r).length >= 3);
  const polys = rooms.map((r) => roomPoly(plan, r));
  if (!outerWalls) {
    const count = new Map();
    rooms.forEach((r) =>
      r.nodes.forEach((a, i) => {
        const b = r.nodes[(i + 1) % r.nodes.length];
        const w = plan.walls.find((q) => (q.a === a && q.b === b) || (q.a === b && q.b === a));
        if (w) count.set(w.id, (count.get(w.id) || 0) + 1);
      }),
    );
    outerWalls = plan.walls.filter((w) => count.get(w.id) === 1 && !w.h);
  }
  let ent = null;
  outerWalls.forEach((w) => {
    const A = plan.nodes[w.a],
      B = plan.nodes[w.b],
      L = wallLen(plan, w);
    if (!A || !B || L < 0.05) return;
    openingsOf(plan, w.id)
      .filter((o) => o.kind === "door")
      .forEach((o) => {
        const dx = (B.x - A.x) / L,
          dy = (B.y - A.y) / L,
          px = A.x + dx * o.pos,
          py = A.y + dy * o.pos;
        let n = { x: -dy, y: dx };
        const inside = (q) => polys.some((p) => pointInPoly({ x: px + q.x * 0.4, y: py + q.y * 0.4 }, p));
        if (inside(n)) n = { x: dy, y: -dx };
        if (inside(n)) return;
        const score = py + n.y * 3;
        if (!ent || score > ent.score) ent = { score, px, py, n, w: o.w, t: w.t || plan.wallT };
      });
  });
  return ent;
}
