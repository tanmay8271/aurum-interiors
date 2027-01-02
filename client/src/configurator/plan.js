import { AGAINST_WALL, CATALOG, ROOM_TYPES, VARIANTS, isOutdoor } from "./catalog.js";

// Best guess of a room type from its name ("Bedroom 2" -> bedroom).
export function guessType(name = "") {
  const n = name.toLowerCase();
  if (/master/.test(n)) return "master";
  if (/kid|child/.test(n)) return "kids";
  if (/bed/.test(n)) return "bedroom";
  if (/living|hall|lounge/.test(n)) return "living";
  if (/kitchen/.test(n)) return "kitchen";
  if (/dining/.test(n)) return "dining";
  if (/bath|toilet|wash/.test(n)) return "bath";
  if (/study|office/.test(n)) return "study";
  if (/pooja|puja|prayer/.test(n)) return "pooja";
  if (/utility|laundry/.test(n)) return "utility";
  if (/pool|swim/.test(n)) return "pool";
  if (/garden|lawn|yard|plot/.test(n)) return "garden";
  if (/drive|parking|porch|car/.test(n)) return "driveway";
  if (/deck/.test(n)) return "deck";
  if (/patio|courtyard/.test(n)) return "patio";
  if (/balcon|terrace/.test(n)) return "balcony";
  return "other";
}

// Pure plan model for the configurator. All lengths are in metres.
// Plan x runs right, plan y runs down (the 3D view maps y to z).
export const uid = (p = "i") => p + Math.random().toString(36).slice(2, 8);
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const EPS = 0.012;

export const FLOORS = {
  oak: { label: "Oak planks" },
  walnut: { label: "Walnut planks" },
  lightoak: { label: "Pale oak planks" },
  herringbone: { label: "Herringbone wood" },
  marble: { label: "White marble" },
  beige: { label: "Beige vitrified tile" },
  tile: { label: "Grey tile" },
  granite: { label: "Black granite" },
  terrazzo: { label: "Terrazzo" },
  concrete: { label: "Polished concrete" },
  grass: { label: "Lawn grass", out: true },
  paving: { label: "Stone paving", out: true },
  gravel: { label: "Gravel", out: true },
  deck: { label: "Outdoor timber deck", out: true },
  water: { label: "Pool water", out: true },
};
// Wallpaper patterns. The wall colour is used as the base of the paper, so the same pattern comes in any colour.
export const WALLPAPERS = {
  pinstripe: { label: "Pinstripe" },
  stripe: { label: "Wide stripe" },
  lattice: { label: "Diamond lattice" },
  dots: { label: "Polka dots" },
  leaf: { label: "Leaf" },
  linen: { label: "Linen weave" },
  slat: { label: "Wood slat panel" },
  wash: { label: "Marble wash" },
};
// False ceiling designs. "false" is the original floating panel with cove light, kept under that id for saved designs.
export const CEILINGS = {
  flat: { label: "Plain ceiling", note: "Painted flat ceiling" },
  false: { label: "Floating panel", note: "Lowered panel with a glowing cove gap" },
  tray: { label: "Tray with cove", note: "Dropped border, raised centre, light along the edge" },
  double: { label: "Two-step", note: "Two dropped levels with cove light" },
  grid: { label: "Coffered grid", note: "Beams in a grid" },
  baton: { label: "Wooden baton", note: "Timber slats over a warm glow" },
};
export const DEFAULT_EXTERIOR = { storeys: 1, roof: "auto", roofColor: "#4b4f58", accent: "auto", balcony: false };
export const ROOFS = {
  auto: "Automatic (from plan)",
  none: "No roof",
  hip: "Hip roof",
  gable: "Gable roof",
  flat: "Flat roof with parapet",
};
export const ACCENTS = {
  auto: "Automatic",
  none: "Plain paint",
  timber: "Timber cladding",
  brick: "Brick",
  stone: "Stone",
};
// What the exterior really is for this plan. "Automatic" gives a plot with a garden a pitched roof and a
// timber-and-stone look, and leaves a plain flat or apartment plan open so the rooms stay visible.
export function resolveExterior(p) {
  const e = { ...DEFAULT_EXTERIOR, ...(p.exterior || {}) };
  const villa = (p.rooms || []).some((r) => r.type === "garden");
  if (e.roof === "auto") e.roof = villa || e.storeys > 1 ? "hip" : "none";
  if (e.accent === "auto") e.accent = villa || e.storeys > 1 ? "timber" : "none";
  return e;
}
export const ROOF_COLOURS = [
  ["#4b4f58", "Slate grey"],
  ["#7a3e2c", "Terracotta"],
  ["#2f3a34", "Dark green"],
  ["#8a7f72", "Warm grey"],
  ["#3a2f2a", "Chocolate"],
];

// ---- several floors ----
// The active floor always lives in the ordinary plan fields (nodes, walls, rooms...), so every editor works
// unchanged. The other floors wait in `levels[i]`; the active floor's own slot is null while it is being edited.
const LEVEL_KEYS = ["nodes", "walls", "openings", "rooms", "items"];
export const MAX_FLOORS = 4;
export const floorCount = (p) => (p.levels ? p.levels.length : 1);
export const activeFloor = (p) => (p.levels ? p.level || 0 : 0);
export const floorName = (i) => (i === 0 ? "Ground floor" : `Floor ${i}`);
const levelData = (p) => Object.fromEntries(LEVEL_KEYS.map((k) => [k, p[k]]));
// a read-only plan for floor i (its own geometry, the shared settings)
export function levelPlan(p, i) {
  const base = { ...p, levels: undefined, level: undefined };
  return !p.levels || i === activeFloor(p) ? base : { ...base, ...p.levels[i] };
}
export function switchFloor(p, n) {
  if (!p.levels || n === p.level || !p.levels[n]) return;
  p.levels[p.level] = levelData(p);
  Object.assign(p, p.levels[n]);
  p.levels[n] = null;
  p.level = n;
}
// copies the walls and rooms of the ground floor (no furniture, no garden) as a starting point
function shellOf(g) {
  const d = clone(g);
  d.rooms = d.rooms.filter((r) => !isOutdoor(r.type));
  d.walls = d.walls.filter((w) => !w.h);
  const used = new Set([...d.rooms.flatMap((r) => r.nodes), ...d.walls.flatMap((w) => [w.a, w.b])]);
  d.nodes = Object.fromEntries(Object.entries(d.nodes).filter(([k]) => used.has(k)));
  const wallIds = new Set(d.walls.map((w) => w.id));
  d.openings = d.openings.filter((o) => wallIds.has(o.wall));
  d.items = [];
  return d;
}
export function addFloor(p, copyGround) {
  if (floorCount(p) >= MAX_FLOORS) return false;
  if (!p.levels) {
    p.levels = [null];
    p.level = 0;
  }
  const ground = p.level === 0 ? levelData(p) : p.levels[0];
  const data = copyGround ? shellOf(ground) : { nodes: {}, walls: [], openings: [], rooms: [], items: [] };
  p.levels.push(data);
  switchFloor(p, p.levels.length - 1);
  return true;
}
export function removeFloor(p) {
  const n = activeFloor(p);
  if (!p.levels || n === 0) return;
  const all = p.levels.slice();
  all.splice(n, 1);
  Object.assign(p, all[n - 1]);
  all[n - 1] = null;
  if (all.length > 1) {
    p.levels = all;
    p.level = n - 1;
  } else {
    delete p.levels;
    delete p.level;
  }
}
export const ceilingIsFalse = (c) => !!c && c !== "flat";
export const WALL_COLOURS = [
  ["#efe9dd", "Warm white"],
  ["#d9cdb8", "Sand"],
  ["#c9d2c4", "Sage"],
  ["#b9c7d3", "Mist blue"],
  ["#d8b9a6", "Clay"],
  ["#8f9a8b", "Olive"],
  ["#4b5560", "Slate"],
  ["#2c2a27", "Charcoal"],
];

export function emptyPlan() {
  return {
    wallH: 2.7,
    wallT: 0.115,
    wallColor: "#efe9dd",
    wallPaper: "",
    exterior: { ...DEFAULT_EXTERIOR },
    meta: { project: "", client: "" },
    nodes: {},
    walls: [],
    openings: [],
    rooms: [],
    items: [],
  };
}

export function addNode(p, x, y, tol = 0.01) {
  for (const [id, n] of Object.entries(p.nodes)) if (Math.hypot(n.x - x, n.y - y) <= tol) return id;
  const id = uid("n");
  p.nodes[id] = { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 };
  return id;
}
export function addWall(p, a, b) {
  if (a === b) return null;
  const ex = p.walls.find((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a));
  if (ex) return ex.id;
  const id = uid("w");
  p.walls.push({ id, a, b, t: p.wallT });
  return id;
}
export function addRect(p, x, y, w, d, name = "Room", floor = "oak") {
  const ids = [addNode(p, x, y), addNode(p, x + w, y), addNode(p, x + w, y + d), addNode(p, x, y + d)];
  ids.forEach((id, i) => addWall(p, id, ids[(i + 1) % 4]));
  const room = { id: uid("r"), name, nodes: ids, floor, ceiling: "flat", type: guessType(name) };
  p.rooms.push(room);
  return room;
}

export const wallLen = (p, w) => dist(p.nodes[w.a], p.nodes[w.b]);
export const openingsOf = (p, wid) => p.openings.filter((o) => o.wall === wid).sort((a, b) => a.pos - b.pos);

function splitWall(p, w, nid, s) {
  const w2 = { id: uid("w"), a: nid, b: w.b, t: w.t };
  if (w.c) w2.c = w.c;
  if (w.p) w2.p = w.p;
  if (w.h) w2.h = w.h;
  w.b = nid;
  p.openings.forEach((o) => {
    if (o.wall === w.id && o.pos > s) {
      o.wall = w2.id;
      o.pos -= s;
    }
  });
  p.walls.push(w2);
}

// Splits walls at nodes lying on them and at crossings, removes duplicates and zero-length walls.
export function mergeCoincident(p) {
  const ids = Object.keys(p.nodes),
    map = {};
  ids.forEach((id) => {
    if (map[id]) return;
    ids.forEach((o) => {
      if (o !== id && !map[o] && Math.hypot(p.nodes[o].x - p.nodes[id].x, p.nodes[o].y - p.nodes[id].y) < 0.01)
        map[o] = id;
    });
  });
  if (!Object.keys(map).length) return;
  p.walls.forEach((w) => {
    if (map[w.a]) w.a = map[w.a];
    if (map[w.b]) w.b = map[w.b];
  });
  p.rooms.forEach((r) => {
    r.nodes = r.nodes.map((n) => map[n] || n).filter((n, i, a) => n !== a[i - 1]);
    if (r.nodes.length > 1 && r.nodes[0] === r.nodes[r.nodes.length - 1]) r.nodes.pop();
  });
  Object.keys(map).forEach((id) => delete p.nodes[id]);
}
export function normalize(p) {
  mergeCoincident(p);
  for (let guard = 0; guard < 300; guard++) {
    let changed = false;
    const kept = new Map();
    p.walls = p.walls.filter((w) => {
      if (w.a === w.b) {
        p.openings = p.openings.filter((o) => o.wall !== w.id);
        return false;
      }
      const k = w.a < w.b ? w.a + "|" + w.b : w.b + "|" + w.a;
      const first = kept.get(k);
      if (first) {
        const L = wallLen(p, first);
        p.openings.forEach((o) => {
          if (o.wall === w.id) {
            o.wall = first.id;
            if (w.a !== first.a) o.pos = L - o.pos;
          }
        });
        changed = true;
        return false;
      }
      kept.set(k, w);
      return true;
    });
    // nodes lying inside a wall
    outer: for (const w of p.walls) {
      const A = p.nodes[w.a],
        B = p.nodes[w.b],
        L = dist(A, B);
      if (L < 0.05) continue;
      for (const [id, P] of Object.entries(p.nodes)) {
        if (id === w.a || id === w.b) continue;
        const t = ((P.x - A.x) * (B.x - A.x) + (P.y - A.y) * (B.y - A.y)) / (L * L);
        const d = Math.abs((P.x - A.x) * (B.y - A.y) - (P.y - A.y) * (B.x - A.x)) / L;
        if (d < EPS && t * L > 0.02 && t * L < L - 0.02) {
          splitWall(p, w, id, t * L);
          changed = true;
          break outer;
        }
      }
    }
    if (changed) continue;
    // proper crossings
    outer2: for (let i = 0; i < p.walls.length; i++)
      for (let j = i + 1; j < p.walls.length; j++) {
        const w1 = p.walls[i],
          w2 = p.walls[j];
        if (w1.a === w2.a || w1.a === w2.b || w1.b === w2.a || w1.b === w2.b) continue;
        const a = p.nodes[w1.a],
          b = p.nodes[w1.b],
          c = p.nodes[w2.a],
          d = p.nodes[w2.b];
        const rx = b.x - a.x,
          ry = b.y - a.y,
          sx = d.x - c.x,
          sy = d.y - c.y;
        const den = rx * sy - ry * sx;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
        const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
        if (t > 0.002 && t < 0.998 && u > 0.002 && u < 0.998) {
          addNode(p, a.x + t * rx, a.y + t * ry, 0.005);
          changed = true;
          break outer2;
        }
      }
    if (!changed) break;
  }
  clampAllOpenings(p);
  return p;
}

export function cleanNodes(p) {
  const used = new Set();
  p.walls.forEach((w) => {
    used.add(w.a);
    used.add(w.b);
  });
  p.rooms.forEach((r) => r.nodes.forEach((n) => used.add(n)));
  Object.keys(p.nodes).forEach((id) => {
    if (!used.has(id)) delete p.nodes[id];
  });
  return p;
}
export function removeWall(p, wid) {
  p.walls = p.walls.filter((w) => w.id !== wid);
  p.openings = p.openings.filter((o) => o.wall !== wid);
  return cleanNodes(p);
}
export function removeRoom(p, rid) {
  p.rooms = p.rooms.filter((r) => r.id !== rid);
  return cleanNodes(p);
}

export const OPENING_DEFAULT = {
  door: { w: 0.9, h: 2.1, sill: 0 },
  window: { w: 1.2, h: 1.2, sill: 0.9 },
};
export function clampOpening(p, o) {
  const w = p.walls.find((x) => x.id === o.wall);
  if (!w) return;
  const L = wallLen(p, w);
  o.w = Math.max(0.3, Math.min(o.w, Math.max(0.3, L - 0.1)));
  o.h = Math.max(0.3, Math.min(o.h, p.wallH - o.sill - 0.05));
  o.sill = Math.max(0, Math.min(o.sill, p.wallH - 0.4));
  o.pos = Math.max(o.w / 2 + 0.02, Math.min(L - o.w / 2 - 0.02, o.pos));
}
export function clampAllOpenings(p) {
  p.openings.forEach((o) => clampOpening(p, o));
}
export function addOpening(p, wid, kind, pos) {
  const w = p.walls.find((x) => x.id === wid);
  if (!w || wallLen(p, w) < 0.6) return null;
  const o = { id: uid("o"), wall: wid, kind, pos, ...OPENING_DEFAULT[kind] };
  if (kind === "window") o.h = Math.min(o.h, p.wallH - o.sill - 0.4);
  clampOpening(p, o);
  p.openings.push(o);
  return o;
}
export function openAt(p, x, y, kind, wOverride) {
  for (const w of p.walls) {
    const A = p.nodes[w.a],
      B = p.nodes[w.b],
      L = dist(A, B);
    const t = ((x - A.x) * (B.x - A.x) + (y - A.y) * (B.y - A.y)) / L;
    const d = Math.abs((x - A.x) * (B.y - A.y) - (y - A.y) * (B.x - A.x)) / L;
    if (d < 0.05 && t > 0 && t < L) {
      const o = addOpening(p, w.id, kind, t);
      if (o && wOverride) {
        o.w = wOverride;
        clampOpening(p, o);
      }
      return o;
    }
  }
  return null;
}
// closest wall to a point, with the position along it
export function nearestWall(p, x, y, maxD = 0.4) {
  let best = null;
  for (const w of p.walls) {
    const A = p.nodes[w.a],
      B = p.nodes[w.b],
      L = dist(A, B);
    if (L < 0.01) continue;
    let t = ((x - A.x) * (B.x - A.x) + (y - A.y) * (B.y - A.y)) / L;
    t = Math.max(0, Math.min(L, t));
    const px = A.x + ((B.x - A.x) * t) / L,
      py = A.y + ((B.y - A.y) * t) / L;
    const d = Math.hypot(px - x, py - y);
    if (d < maxD && (!best || d < best.d)) best = { wall: w, t, d, x: px, y: py };
  }
  return best;
}

export const roomPoly = (p, r) => r.nodes.map((id) => p.nodes[id]).filter(Boolean);
export function polyArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const q = pts[(i + 1) % pts.length];
    a += pts[i].x * q.y - q.x * pts[i].y;
  }
  return a / 2;
}
export function polyCentroid(pts) {
  const A = polyArea(pts);
  if (Math.abs(A) < 1e-6) return { x: pts[0]?.x || 0, y: pts[0]?.y || 0 };
  let cx = 0,
    cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const q = pts[(i + 1) % pts.length],
      f = pts[i].x * q.y - q.x * pts[i].y;
    cx += (pts[i].x + q.x) * f;
    cy += (pts[i].y + q.y) * f;
  }
  return { x: cx / (6 * A), y: cy / (6 * A) };
}
export function pointInPoly(pt, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    if (
      pts[i].y > pt.y !== pts[j].y > pt.y &&
      pt.x < ((pts[j].x - pts[i].x) * (pt.y - pts[i].y)) / (pts[j].y - pts[i].y) + pts[i].x
    )
      inside = !inside;
  }
  return inside;
}
export const roomArea = (p, r) => Math.abs(polyArea(roomPoly(p, r)));

// ---- face detection: finds closed loops of walls ----
function traceFaces(nodes, walls) {
  const adj = {};
  Object.keys(nodes).forEach((i) => (adj[i] = []));
  walls.forEach((w) => {
    adj[w.a].push(w.b);
    adj[w.b].push(w.a);
  });
  const ang = (u, v) => Math.atan2(nodes[v].y - nodes[u].y, nodes[v].x - nodes[u].x);
  Object.keys(adj).forEach((u) => adj[u].sort((a, b) => ang(u, a) - ang(u, b)));
  const used = new Set(),
    faces = [];
  for (const w of walls)
    for (const [s, e] of [
      [w.a, w.b],
      [w.b, w.a],
    ]) {
      if (used.has(s + ">" + e)) continue;
      const loop = [];
      let u = s,
        v = e,
        ok = false;
      for (let g = 0; g < 600; g++) {
        used.add(u + ">" + v);
        loop.push(u);
        const nb = adj[v],
          idx = nb.indexOf(u);
        const next = nb[(idx - 1 + nb.length) % nb.length];
        u = v;
        v = next;
        if (u === s && v === e) {
          ok = true;
          break;
        }
      }
      if (ok) faces.push(loop);
    }
  return faces;
}
export function findFaces(p) {
  const faces = traceFaces(p.nodes, p.walls).filter((l) => new Set(l).size === l.length && l.length >= 3);
  const withArea = faces.map((l) => ({ l, a: polyArea(l.map((i) => p.nodes[i])) }));
  // inner faces share one sign and the outer boundary has the other; with several faces the sign of the
  // majority of *small* faces is inner. With exactly two (a single room) both have equal |area|, so
  // use the orientation produced for a known square.
  const pos = withArea.filter((f) => f.a > 0),
    neg = withArea.filter((f) => f.a < 0);
  let inner;
  if (pos.length && neg.length) {
    // outer boundary = the face on the sign side that is alone with the largest area
    const maxPos = Math.max(...pos.map((f) => f.a)),
      maxNeg = Math.max(...neg.map((f) => -f.a));
    const bigOnNeg = maxNeg >= maxPos && neg.length <= pos.length;
    inner = bigOnNeg ? pos : neg;
    if (maxNeg === maxPos && neg.length === pos.length) inner = pos; // tie: single room, either sign works the same
  } else inner = withArea;
  return inner.filter((f) => Math.abs(f.a) > 1.2).map((f) => f.l);
}
export function detectRooms(p) {
  const fresh = [];
  for (const loop of findFaces(p)) {
    const pts = loop.map((i) => p.nodes[i]);
    const c = polyCentroid(pts),
      a = Math.abs(polyArea(pts));
    const dup = p.rooms.some((r) => {
      const rp = roomPoly(p, r);
      const ra = Math.abs(polyArea(rp));
      return Math.abs(ra - a) < a * 0.03 + 0.05 && dist(polyCentroid(rp), c) < 0.15;
    });
    if (!dup) fresh.push({ loop, pts, c, a });
  }
  // an older room that a new wall has split is replaced by the new, smaller rooms
  const splitIds = new Set();
  p.rooms.forEach((r) => {
    const rp = roomPoly(p, r),
      ra = Math.abs(polyArea(rp));
    if (fresh.some((f) => f.a < ra * 0.97 && pointInPoly(f.c, rp))) splitIds.add(r.id);
  });
  const floorOf = (c) => p.rooms.find((r) => splitIds.has(r.id) && pointInPoly(c, roomPoly(p, r)))?.floor || "oak";
  p.rooms = p.rooms.filter((r) => !splitIds.has(r.id));
  let n = p.rooms.length;
  fresh.forEach((f) => {
    n++;
    p.rooms.push({
      id: uid("r"),
      name: `Room ${n}`,
      nodes: f.loop,
      floor: floorOf(f.c),
      ceiling: "flat",
      type: "other",
    });
  });
  return fresh.length;
}

export function bounds(p) {
  const pts = Object.values(p.nodes);
  if (!pts.length) return { minX: -4, minY: -3, maxX: 4, maxY: 3 };
  return {
    minX: Math.min(...pts.map((q) => q.x)),
    minY: Math.min(...pts.map((q) => q.y)),
    maxX: Math.max(...pts.map((q) => q.x)),
    maxY: Math.max(...pts.map((q) => q.y)),
  };
}

// ---- units ----
export const UNITS = {
  m: { label: "m", factor: 1, dp: 2, step: 0.05 },
  ft: { label: "ft", factor: 3.28084, dp: 1, step: 0.1 },
};
export const fmt = (v, u) => (v * UNITS[u].factor).toFixed(UNITS[u].dp) + " " + UNITS[u].label;
export const fmtArea = (v, u) => (u === "ft" ? (v * 10.7639).toFixed(0) + " sq ft" : v.toFixed(1) + " m²");

export function rectOf(p, r) {
  if (r.nodes.length !== 4) return null;
  const q = roomPoly(p, r);
  const xs = [...new Set(q.map((n) => Math.round(n.x * 100)))],
    ys = [...new Set(q.map((n) => Math.round(n.y * 100)))];
  if (xs.length !== 2 || ys.length !== 2) return null;
  return { x0: Math.min(...xs) / 100, x1: Math.max(...xs) / 100, y0: Math.min(...ys) / 100, y1: Math.max(...ys) / 100 };
}
// Moves nodes by (dx, dy) and drags along any wall that meets them at a right angle, so square rooms stay square.
export function shiftNodes(p, startIds, dx, dy) {
  const len = Math.hypot(dx, dy);
  if (len < 1e-9) return;
  const ux = dx / len,
    uy = dy / len;
  const moved = new Set(startIds),
    queue = [...startIds];
  while (queue.length) {
    const n = queue.pop();
    for (const w of p.walls) {
      if (w.a !== n && w.b !== n) continue;
      const o = w.a === n ? w.b : w.a;
      if (moved.has(o)) continue;
      const A = p.nodes[w.a],
        B = p.nodes[w.b],
        L = dist(A, B) || 1;
      if (Math.abs(((B.x - A.x) * ux + (B.y - A.y) * uy) / L) < 0.02) {
        moved.add(o);
        queue.push(o);
      }
    }
  }
  moved.forEach((id) => {
    p.nodes[id].x = Math.round((p.nodes[id].x + dx) * 1000) / 1000;
    p.nodes[id].y = Math.round((p.nodes[id].y + dy) * 1000) / 1000;
  });
  clampAllOpenings(p);
}
export function setWallLength(p, wid, L) {
  const w = p.walls.find((x) => x.id === wid),
    A = p.nodes[w.a],
    B = p.nodes[w.b],
    cl = wallLen(p, w) || 1;
  shiftNodes(p, [w.b], ((B.x - A.x) / cl) * (L - cl), ((B.y - A.y) / cl) * (L - cl));
}
export function resizeRect(p, r, w, d) {
  const rc = rectOf(p, r);
  if (!rc) return;
  if (w)
    shiftNodes(
      p,
      r.nodes.filter((id) => Math.abs(p.nodes[id].x - rc.x1) < 0.006),
      w - (rc.x1 - rc.x0),
      0,
    );
  if (d)
    shiftNodes(
      p,
      r.nodes.filter((id) => Math.abs(p.nodes[id].y - rc.y1) < 0.006),
      0,
      d - (rc.y1 - rc.y0),
    );
}

export function summary(p) {
  const rooms = p.rooms.map((r) => {
    const rc = rectOf(p, r),
      a = roomArea(p, r);
    return `${r.name} (${ROOM_TYPES[r.type]?.label || "Room"}): ${rc ? `${(rc.x1 - rc.x0).toFixed(2)} x ${(rc.y1 - rc.y0).toFixed(2)} m, ` : ""}${a.toFixed(1)} m2, ${FLOORS[r.floor]?.label || r.floor} floor${ceilingIsFalse(r.ceiling) ? `, ${(CEILINGS[r.ceiling]?.label || "false ceiling").toLowerCase()} ceiling` : ""}`;
  });
  const total = p.rooms.reduce((s, r) => s + roomArea(p, r), 0);
  const items = {};
  p.items.forEach((i) => {
    if (i.type !== "note") items[i.type] = (items[i.type] || 0) + 1;
  });
  const notes = p.items.filter((i) => i.type === "note" && i.text);
  const head =
    p.meta?.project || p.meta?.client
      ? `Project: ${[p.meta.project, p.meta.client].filter(Boolean).join(" for ")}.\n`
      : "";
  const rx = resolveExterior(p);
  return {
    totalM2: total,
    totalSqft: Math.round(total * 10.7639),
    text:
      head +
      `Layout from the Aurum design studio.` +
      (rx.storeys > 1 || rx.roof !== "none"
        ? `\nHouse exterior: ${rx.storeys} storey${rx.storeys > 1 ? "s" : ""}, ${ROOFS[rx.roof].toLowerCase()}, ${ACCENTS[rx.accent].toLowerCase()} accent${rx.balcony ? ", front balcony with porch columns" : ""}.`
        : "") +
      `\nTotal floor area: ${total.toFixed(1)} m2 (${Math.round(total * 10.7639)} sq ft). Wall height ${p.wallH} m.\n` +
      (p.wallPaper
        ? `Wall finish: ${WALLPAPERS[p.wallPaper].label} wallpaper in colour ${p.wallColor}.\n`
        : `Wall paint colour: ${p.wallColor}.\n`) +
      (rooms.length ? rooms.map((r) => "- " + r).join("\n") + "\n" : "") +
      `Doors: ${p.openings.filter((o) => o.kind === "door").length}, windows: ${p.openings.filter((o) => o.kind === "window").length}.` +
      (Object.keys(items).length
        ? `\nFurniture and fittings: ${Object.entries(items)
            .map(([k, v]) => `${v} ${CATALOG[k]?.label || k}`)
            .join(", ")}.`
        : "") +
      (notes.length ? `\nNotes: ${notes.map((n) => n.text).join("; ")}.` : ""),
  };
}

// ---- starting layouts ----
export function preset(id) {
  const p = emptyPlan();
  if (id === "studio") {
    addRect(p, 0, 0, 5.4, 4.2, "Studio", "oak");
    addRect(p, 5.4, 0, 2.0, 2.0, "Bathroom", "tile");
    normalize(p);
    openAt(p, 0, 2.1, "window", 1.4);
    openAt(p, 2.7, 0, "window", 1.6);
    openAt(p, 5.4, 3.1, "door", 0.9);
    openAt(p, 6.4, 2.0, "door", 0.8);
    p.items.push(mk("bed", 1.2, 3.0, 0), mk("sofa", 3.9, 0.7, 0), mk("tvUnit", 4.9, 2.2, 90));
  } else if (id === "2bhk") {
    addRect(p, 0, 0, 5.2, 4.2, "Living room", "oak");
    addRect(p, 5.2, 0, 3.6, 4.2, "Bedroom 1", "oak");
    addRect(p, 0, 4.2, 3.0, 3.2, "Kitchen", "tile");
    addRect(p, 3.0, 4.2, 2.0, 1.6, "Bathroom", "tile");
    addRect(p, 5.0, 4.2, 3.8, 3.2, "Bedroom 2", "walnut");
    addRect(p, 3.0, 5.8, 2.0, 1.6, "Utility", "tile");
    normalize(p);
    openAt(p, 0, 2.0, "window", 1.6);
    openAt(p, 2.6, 0, "window", 1.6);
    openAt(p, 7.0, 0, "window", 1.4);
    openAt(p, 5.2, 2.2, "door", 0.9);
    openAt(p, 1.5, 4.2, "door", 1.0);
    openAt(p, 4.2, 4.2, "door", 0.8);
    openAt(p, 5.0, 6.6, "door", 0.8);
    openAt(p, 3.0, 6.6, "door", 0.8);
    openAt(p, 1.5, 7.4, "window", 1.2);
    openAt(p, 7.0, 7.4, "window", 1.4);
    openAt(p, 8.8, 5.8, "window", 1.2);
    openAt(p, 0, 6.0, "window", 1.0);
    p.items.push(
      mk("sofa", 2.5, 0.8, 0),
      mk("tvUnit", 2.6, 3.8, 180),
      mk("diningTable", 2.7, 2.5, 0),
      mk("bed", 7.0, 1.6, 0),
      mk("wardrobe", 8.4, 3.4, 90),
      mk("bed", 7.0, 5.6, 0),
      mk("kitchenCounter", 1.5, 7.0, 0),
      mk("desk", 5.7, 7.0, 0),
    );
  } else if (id === "villa") {
    addRect(p, 0, 0, 6, 5, "Living room", "marble");
    addRect(p, 6, 0, 6, 5, "Dining", "marble");
    addRect(p, 0, 5, 4, 4, "Kitchen", "tile");
    addRect(p, 4, 5, 4.5, 4, "Master bedroom", "walnut");
    addRect(p, 8.5, 5, 3.5, 4, "Bedroom 2", "oak");
    normalize(p);
    openAt(p, 3.0, 9, "door", 1.1);
    openAt(p, 6.0, 2.0, "door", 1.4);
    openAt(p, 3.0, 0, "window", 2.0);
    openAt(p, 9.0, 0, "window", 2.0);
    openAt(p, 12, 2.5, "window", 1.6);
    openAt(p, 6.2, 9, "window", 1.4);
    openAt(p, 10.2, 9, "window", 1.2);
    openAt(p, 4, 7, "door", 0.9);
    openAt(p, 8.5, 7, "door", 0.9);
    p.exterior = { storeys: 2, roof: "hip", roofColor: "#4b4f58", accent: "timber", balcony: true };
    addOutdoor(p, "garden", { x: -4, y: -6.5, w: 20, d: 23.5 });
    addOutdoor(p, "patio", { x: 3, y: -4.2, w: 4.6, d: 3.6 });
    addOutdoor(p, "pool", { x: 9, y: -4.8, w: 6, d: 3.2 });
    addOutdoor(p, "driveway", { x: 1, y: 10.5, w: 3.2, d: 5.5 });
    normalize(p);
    p.items.push(
      mk("sofa", 3, 0.8, 0),
      mk("tvUnit", 3, 4.6, 180),
      mk("diningTable", 9, 2.5, 0),
      mk("bed", 6.2, 6.2, 0),
      mk("bed", 10.2, 6.2, 0),
      mk("kitchenCounter", 2, 8.6, 0),
      mk("tree", -2, -4, 0),
      mk("palm", 14.5, 15, 0),
      mk("tree", 14, 12, 0),
      mk("palm", -2.5, 6, 0),
      mk("shrub", 6, 12, 0),
      mk("shrub", 7.2, 12.4, 0),
      mk("flowerbed", 9, 12, 0),
      mk("hedge", 7, 16, 0),
      mk("patioTable", 5.3, -2.4, 0),
      mk("parasol", 5.3, -2.4, 0),
      mk("lounger", 10, -0.9, 0),
      mk("lounger", 11, -0.9, 0),
      mk("gardenBench", 14, 6, 90),
      mk("car", 2.6, 13.2, 0),
      mk("lampPost", 4.5, 11, 0),
      mk("lampPost", 12, 11, 0),
      mk("fountain", 9, 14, 0),
    );
  } else if (id === "3bhk") {
    addRect(p, 0, 0, 5.6, 4.6, "Living room", "oak");
    addRect(p, 5.6, 0, 3.4, 3.6, "Master bedroom", "walnut");
    addRect(p, 9.0, 0, 1.9, 3.6, "Bath and dressing", "tile");
    addRect(p, 5.6, 3.6, 5.3, 1.0, "Passage", "oak");
    addRect(p, 0, 4.6, 3.2, 3.2, "Kitchen", "tile");
    addRect(p, 3.2, 4.6, 3.4, 3.2, "Bedroom 2", "oak");
    addRect(p, 6.6, 4.6, 4.3, 3.2, "Bedroom 3", "oak");
    normalize(p);
    openAt(p, 0, 2.2, "window", 1.8);
    openAt(p, 2.8, 0, "window", 1.6);
    openAt(p, 7.3, 0, "window", 1.6);
    openAt(p, 10.9, 1.2, "window", 0.8);
    openAt(p, 5.6, 1.6, "door", 0.9);
    openAt(p, 10.0, 3.6, "door", 0.8);
    openAt(p, 5.6, 4.1, "door", 0.9);
    openAt(p, 7.3, 3.6, "door", 0.9);
    openAt(p, 1.6, 4.6, "door", 1.0);
    openAt(p, 4.4, 4.6, "door", 0.9);
    openAt(p, 7.8, 4.6, "door", 0.9);
    openAt(p, 1.6, 7.8, "window", 1.2);
    openAt(p, 4.9, 7.8, "window", 1.4);
    openAt(p, 8.7, 7.8, "window", 1.4);
    p.items.push(
      mk("sofa", 2.8, 0.8, 0),
      mk("tvUnit", 2.8, 4.2, 180),
      mk("diningTable", 4.3, 2.4, 0),
      mk("bed", 7.3, 1.8, 0),
      mk("wardrobe", 8.6, 2.6, 90),
      mk("kitchenCounter", 1.6, 7.4, 0),
      mk("bed", 4.9, 6.1, 0),
      mk("bed", 8.7, 6.1, 0),
    );
  }
  return p;
}
export function mk(type, x, y, rot = 0, extra = {}) {
  const c = CATALOG[type];
  return { id: uid("f"), type, x, y, rot, w: c.w, d: c.d, h: c.h, color: c.color, ...extra };
}

// ---- cleaning layouts that come from outside (saved files, share links, browser storage) ----
const num = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const safeId = (v) => (typeof v === "string" && /^[\w-]{1,24}$/.test(v) ? v : null);
const hex = (v, fallback) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
const plain = (v, max = 30) =>
  String(v ?? "")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f<>]/g, "")
    .slice(0, max);

export function sanitizePlan(raw, isFloor = false) {
  if (!raw || typeof raw !== "object" || !raw.nodes || typeof raw.nodes !== "object" || !Array.isArray(raw.walls))
    return null;
  const p = emptyPlan();
  p.wallH = num(raw.wallH, 2.2, 5, p.wallH);
  p.wallT = num(raw.wallT, 0.05, 0.4, p.wallT);
  p.wallColor = hex(raw.wallColor, p.wallColor);
  p.wallPaper = Object.hasOwn(WALLPAPERS, raw.wallPaper) ? raw.wallPaper : "";
  {
    const e = raw.exterior || {};
    p.exterior = {
      storeys: Math.round(num(e.storeys, 1, 3, 1)),
      roof: Object.hasOwn(ROOFS, e.roof) ? e.roof : "auto",
      roofColor: hex(e.roofColor, DEFAULT_EXTERIOR.roofColor),
      accent: Object.hasOwn(ACCENTS, e.accent) ? e.accent : "none",
      balcony: !!e.balcony,
    };
  }
  p.meta = { project: plain(raw.meta?.project, 60), client: plain(raw.meta?.client, 60) };
  for (const [k, v] of Object.entries(raw.nodes).slice(0, 3000)) {
    if (safeId(k) && v && Number.isFinite(+v.x) && Number.isFinite(+v.y))
      p.nodes[k] = { x: num(v.x, -500, 500, 0), y: num(v.y, -500, 500, 0) };
  }
  const wallIds = new Set();
  for (const w of raw.walls.slice(0, 2000)) {
    const id = safeId(w?.id);
    if (!id || wallIds.has(id) || !p.nodes[w.a] || !p.nodes[w.b] || w.a === w.b) continue;
    wallIds.add(id);
    const wall = { id, a: w.a, b: w.b, t: num(w.t, 0.05, 0.6, p.wallT) };
    if (w.c) wall.c = hex(w.c, undefined);
    if (!wall.c) delete wall.c;
    if (Object.hasOwn(WALLPAPERS, w.p) || w.p === "none") wall.p = w.p;
    if (w.h !== undefined) wall.h = num(w.h, 0.03, 6, p.wallH);
    p.walls.push(wall);
  }
  for (const o of (Array.isArray(raw.openings) ? raw.openings : []).slice(0, 2000)) {
    if (!wallIds.has(o?.wall) || (o.kind !== "door" && o.kind !== "window")) continue;
    p.openings.push({
      id: safeId(o.id) || uid("o"),
      wall: o.wall,
      kind: o.kind,
      pos: num(o.pos, 0, 500, 0),
      w: num(o.w, 0.3, 10, 0.9),
      h: num(o.h, 0.3, 5, 1.2),
      sill: num(o.sill, 0, 4, 0),
    });
  }
  for (const r of (Array.isArray(raw.rooms) ? raw.rooms : []).slice(0, 300)) {
    const ids = Array.isArray(r?.nodes) ? r.nodes.filter((n) => p.nodes[n]).slice(0, 200) : [];
    if (ids.length < 3) continue;
    p.rooms.push({
      id: safeId(r.id) || uid("r"),
      name: plain(r.name) || "Room",
      nodes: ids,
      floor: FLOORS[r.floor] ? r.floor : "oak",
      ceiling: Object.hasOwn(CEILINGS, r.ceiling) ? r.ceiling : "flat",
      type: Object.hasOwn(ROOM_TYPES, r.type) ? r.type : guessType(r.name),
    });
  }
  for (const i of (Array.isArray(raw.items) ? raw.items : []).slice(0, 400)) {
    const c = Object.hasOwn(CATALOG, i?.type) ? CATALOG[i.type] : null;
    if (!c) continue;
    p.items.push({
      id: safeId(i.id) || uid("f"),
      type: i.type,
      x: num(i.x, -500, 500, 0),
      y: num(i.y, -500, 500, 0),
      rot: num(i.rot, 0, 360, 0),
      w: num(i.w, 0.05, 20, c.w),
      d: num(i.d, 0.05, 20, c.d),
      h: num(i.h, 0.01, 5, c.h),
      color: hex(i.color, c.color),
      ...(i.lock ? { lock: true } : {}),
      ...(i.auto ? { auto: true } : {}),
      ...(VARIANTS[i.type]?.some((v) => v.id === i.variant) ? { variant: i.variant } : {}),
      ...(i.z !== undefined ? { z: num(i.z, 0, 5, c.z ?? 0) } : {}),
      ...(i.type === "note" ? { text: plain(i.text, 140) } : {}),
    });
  }
  normalize(p);
  if (!isFloor && Array.isArray(raw.levels) && raw.levels.length > 1 && raw.levels.length <= MAX_FLOORS) {
    const act = Math.round(num(raw.level, 0, raw.levels.length - 1, 0));
    const lv = raw.levels.map((l, i) => {
      if (i === act) return null;
      const q = l && typeof l === "object" ? sanitizePlan({ ...raw, ...l, levels: undefined }, true) : null;
      return q ? levelData(q) : { nodes: {}, walls: [], openings: [], rooms: [], items: [] };
    });
    p.levels = lv;
    p.level = act;
  }
  return p;
}

// ---- furniture helpers ----
export function corners(it) {
  const a = (it.rot * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sx, sy]) => {
    const lx = (sx * it.w) / 2,
      ly = (sy * it.d) / 2;
    return { x: it.x + lx * c - ly * s, y: it.y + lx * s + ly * c };
  });
}
// separating-axis test for two rotated rectangles
export function itemsOverlap(a, b) {
  const shrink = 0.02; // touching edges do not count
  const A = corners({ ...a, w: a.w - shrink, d: a.d - shrink }),
    B = corners({ ...b, w: b.w - shrink, d: b.d - shrink });
  for (const poly of [A, B]) {
    for (let i = 0; i < 4; i++) {
      const p1 = poly[i],
        p2 = poly[(i + 1) % 4],
        nx = p2.y - p1.y,
        ny = p1.x - p2.x;
      const proj = (pts) => {
        const v = pts.map((q) => q.x * nx + q.y * ny);
        return [Math.min(...v), Math.max(...v)];
      };
      const [a0, a1] = proj(A),
        [b0, b1] = proj(B);
      if (a1 <= b0 || b1 <= a0) return false;
    }
  }
  return true;
}
export function clashingItems(p) {
  const ids = new Set(),
    list = p.items.filter((i) => !CATALOG[i.type]?.free);
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++)
      if (itemsOverlap(list[i], list[j])) {
        ids.add(list[i].id);
        ids.add(list[j].id);
      }
  return ids;
}
// Puts the back of a wall-type piece against the nearest wall, turned to face the room.
export function snapItemToWall(p, it) {
  if (!AGAINST_WALL.has(it.type)) return false;
  let best = null;
  for (const w of p.walls) {
    const A = p.nodes[w.a],
      B = p.nodes[w.b],
      L = dist(A, B);
    if (L < 0.3) continue;
    const ux = (B.x - A.x) / L,
      uy = (B.y - A.y) / L;
    const along = (it.x - A.x) * ux + (it.y - A.y) * uy,
      side = -(it.x - A.x) * uy + (it.y - A.y) * ux;
    if (along < -0.1 || along > L + 0.1) continue;
    const gap = Math.abs(side) - w.t / 2 - it.d / 2;
    if (gap < 0.35 && (!best || gap < best.gap)) best = { gap, ux, uy, along, side, w, A };
  }
  if (!best) return false;
  const sgn = best.side >= 0 ? 1 : -1,
    nx = -best.uy * sgn,
    ny = best.ux * sgn;
  const keep = Math.max(it.w / 2, Math.min(dist(best.A, p.nodes[best.w.b]) - it.w / 2, best.along));
  const off = best.w.t / 2 + it.d / 2 + 0.005;
  it.x = Math.round((best.A.x + best.ux * keep + nx * off) * 100) / 100;
  it.y = Math.round((best.A.y + best.uy * keep + ny * off) * 100) / 100;
  it.rot = ((Math.round((Math.atan2(-nx, ny) * 180) / Math.PI) % 360) + 360) % 360;
  return true;
}

// Adds an outdoor area with a low edge wall. kind: garden (around the house), lawn, pool, patio, deck, driveway.
export const OUTDOOR_KINDS = {
  garden: { label: "Garden around the house", name: "Garden", type: "garden", edge: 1.2 },
  lawn: { label: "Garden plot", name: "Garden", type: "garden", edge: 1.2, size: [14, 10] },
  pool: { label: "Swimming pool", name: "Pool", type: "pool", edge: 0.12, size: [6, 3] },
  patio: { label: "Patio / terrace", name: "Patio", type: "patio", edge: 0.08, size: [4.5, 3.5] },
  deck: { label: "Wooden deck", name: "Deck", type: "deck", edge: 0.08, size: [4, 3] },
  driveway: { label: "Driveway / parking", name: "Driveway", type: "driveway", edge: 0.05, size: [3.2, 6] },
};
export function addOutdoor(p, kind, rect) {
  const k = OUTDOOR_KINDS[kind];
  if (!k) return null;
  const rooms = p.rooms.filter((r) => !isOutdoor(r.type));
  const pts = rooms.flatMap((r) => r.nodes.map((id) => p.nodes[id]).filter(Boolean));
  let x, y, w, d;
  if (rect) ({ x, y, w, d } = rect);
  else if (kind === "garden" && pts.length) {
    const x0 = Math.min(...pts.map((q) => q.x)),
      x1 = Math.max(...pts.map((q) => q.x)),
      y0 = Math.min(...pts.map((q) => q.y)),
      y1 = Math.max(...pts.map((q) => q.y));
    x = x0 - 3;
    y = y0 - 3;
    w = x1 - x0 + 6;
    d = y1 - y0 + 9;
  } else {
    [w, d] = k.size || [14, 10];
    // park it to the right of everything already drawn
    const all = Object.values(p.nodes);
    x = all.length ? Math.max(...all.map((q) => q.x)) + 2 : 0;
    y = all.length ? Math.min(...all.map((q) => q.y)) : 0;
  }
  const room = addRect(p, x, y, w, d, k.name, ROOM_TYPES[k.type].floor);
  room.type = k.type;
  room.ceiling = "flat";
  room.nodes.forEach((a, i) => {
    const b = room.nodes[(i + 1) % room.nodes.length];
    const wl = p.walls.find((q) => (q.a === a && q.b === b) || (q.a === b && q.b === a));
    if (wl) wl.h = k.edge;
  });
  return room;
}

// Joins loose wall ends to the nearest wall end or wall within maxGap metres, so traced walls form closed rooms.
export function closeGaps(p, maxGap = 0.9) {
  for (let pass = 0; pass < 3; pass++) {
    const deg = {};
    p.walls.forEach((w) => {
      deg[w.a] = (deg[w.a] || 0) + 1;
      deg[w.b] = (deg[w.b] || 0) + 1;
    });
    let changed = false;
    for (const id of Object.keys(deg).filter((k) => deg[k] === 1)) {
      const n = p.nodes[id];
      if (!n) continue;
      const mine = p.walls.find((w) => w.a === id || w.b === id);
      const nb = mine.a === id ? mine.b : mine.a;
      let best = null;
      for (const [oid, o] of Object.entries(p.nodes)) {
        if (oid === id || oid === nb || !deg[oid]) continue;
        const d = Math.hypot(o.x - n.x, o.y - n.y);
        if (d <= maxGap && (!best || d < best.d)) best = { d, node: oid };
      }
      const hit = nearestWall(p, n.x, n.y, best ? Math.min(best.d, maxGap) : maxGap);
      if (
        hit &&
        hit.wall.id !== mine.id &&
        hit.wall.a !== id &&
        hit.wall.b !== id &&
        (!best || hit.d < best.d - 0.05)
      ) {
        best = { d: hit.d, point: { x: hit.x, y: hit.y } };
      }
      if (!best) continue;
      const target = best.node || addNode(p, best.point.x, best.point.y, 0.02);
      if (addWall(p, id, target)) changed = true;
    }
    normalize(p);
    if (!changed) break;
  }
}
