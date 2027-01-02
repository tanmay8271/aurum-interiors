// Design-studio helpers: colour looks, room-type starter furniture, electrical points.
import { CATALOG, ROOM_TYPES, VARIANTS } from "./catalog.js";
import {
  clone,
  corners,
  dist,
  itemsOverlap,
  mk,
  pointInPoly,
  polyCentroid,
  roomArea,
  roomPoly,
  snapItemToWall,
} from "./plan.js";

// A "look" sets wall colour, floors by room type and the main furniture tones in one go.
export const LOOKS = [
  {
    id: "warm",
    name: "Warm modern",
    note: "Soft white walls, oak floors, mid-tone wood.",
    wall: "#efe6d8",
    floors: { living: "oak", bedroom: "oak", master: "oak", kids: "oak", dining: "oak", study: "oak" },
    wood: "#9a6b43",
    fabric: "#b98a63",
    paint: "#e8e0d2",
  },
  {
    id: "minimal",
    name: "Quiet minimal",
    note: "Pale walls, marble living areas, light wood.",
    wall: "#f1efea",
    floors: { living: "marble", dining: "marble", bedroom: "oak", master: "oak", kids: "oak", study: "oak" },
    wood: "#c9a97c",
    fabric: "#9aa5ad",
    paint: "#f2f0ea",
  },
  {
    id: "teak",
    name: "Classic teak",
    note: "Sand walls, walnut floors, deep wood and red fabric.",
    wall: "#d9cdb8",
    floors: { living: "walnut", bedroom: "walnut", master: "walnut", kids: "oak", dining: "walnut", study: "walnut" },
    wood: "#6b4429",
    fabric: "#7a3f33",
    paint: "#cdbfa6",
  },
  {
    id: "coastal",
    name: "Coastal light",
    note: "Mist-blue walls, pale oak, blue fabrics.",
    wall: "#dde6ea",
    floors: { living: "oak", bedroom: "oak", master: "oak", kids: "oak", dining: "oak", study: "oak" },
    wood: "#cdb08a",
    fabric: "#5f8fa8",
    paint: "#f4f2ec",
  },
  {
    id: "luxe",
    name: "Deep luxe",
    note: "Slate walls, marble floors, dark wood.",
    wall: "#4b5560",
    floors: { living: "marble", dining: "marble", bedroom: "walnut", master: "walnut", kids: "oak", study: "walnut" },
    wood: "#3b2a20",
    fabric: "#2f4b4a",
    paint: "#2d2c2a",
  },
];

export function applyLook(p, look) {
  p.wallColor = look.wall;
  p.walls.forEach((w) => delete w.c);
  p.rooms.forEach((r) => {
    const f = look.floors[r.type];
    if (f) r.floor = f;
  });
  p.items.forEach((i) => {
    const t = CATALOG[i.type]?.tint;
    if (t && look[t]) i.color = look[t];
  });
}

// ---- starter furniture ----
const INSET = 0.07;

function roomBox(p, r) {
  const pts = roomPoly(p, r),
    xs = pts.map((q) => q.x),
    ys = pts.map((q) => q.y);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

// Position on the inside of one wall of the room's bounding box. side: n | s | e | w, t: 0..1 along that wall.
function onWall(b, side, t, depth, width = 0) {
  const w = b.x1 - b.x0,
    h = b.y1 - b.y0;
  const half = width / 2;
  if (side === "n") return { x: b.x0 + clampAlong(t * w, half, w), y: b.y0 + INSET + depth / 2, rot: 0 };
  if (side === "s") return { x: b.x0 + clampAlong(t * w, half, w), y: b.y1 - INSET - depth / 2, rot: 180 };
  if (side === "w") return { x: b.x0 + INSET + depth / 2, y: b.y0 + clampAlong(t * h, half, h), rot: 270 };
  return { x: b.x1 - INSET - depth / 2, y: b.y0 + clampAlong(t * h, half, h), rot: 90 };
}
const clampAlong = (v, half, len) => Math.max(half + 0.1, Math.min(len - half - 0.1, v));
const OPPOSITE = { n: "s", s: "n", e: "w", w: "e" };

// For a piece on wall `main`: the wall opposite it, the two side walls (a = the end where t is 1),
// whether the wall runs along x, and the direction pointing into the room.
const SIDE_INFO = {
  n: { far: "s", a: "e", b: "w", horiz: true, inward: [0, 1] },
  s: { far: "n", a: "e", b: "w", horiz: true, inward: [0, -1] },
  w: { far: "e", a: "s", b: "n", horiz: false, inward: [1, 0] },
  e: { far: "w", a: "s", b: "n", horiz: false, inward: [-1, 0] },
};

function make(p, list, type, pos, extra = {}) {
  const it = mk(type, Math.round(pos.x * 100) / 100, Math.round(pos.y * 100) / 100, pos.rot ?? 0, {
    auto: true,
    ...extra,
  });
  snapItemToWall(p, it);
  list.push(it);
  return it;
}

// Which wall of the room carries the main piece (bed head, sofa, counter): the longer one.
function mainSide(b) {
  return b.x1 - b.x0 >= b.y1 - b.y0 ? "n" : "w";
}

// Small seeded random generator, so the same seed always gives the same layout.
function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const variantSize = (type, v, maxW) => ({
  variant: v.id,
  w: Math.min(v.w, maxW ?? v.w),
  d: v.d,
  h: v.h ?? CATALOG[type].h,
  ...(v.z !== undefined ? { z: v.z } : {}),
});

// Builds one arrangement of starter furniture for a room.
// With no options it is the plain, fixed layout. With `opt.rand` it varies: which wall the main piece takes,
// whether the room is mirrored, and which style (3-seater or L-shaped sofa, sliding wardrobe...) is picked.
export function starterItems(p, r, opt = {}) {
  const b = roomBox(p, r),
    W = b.x1 - b.x0,
    D = b.y1 - b.y0,
    list = [],
    rand = opt.rand,
    smart = !!rand,
    main = opt.main || mainSide(b),
    info = SIDE_INFO[main],
    flip = !!opt.flip,
    far = info.far,
    horiz = info.horiz,
    sideA = flip ? info.b : info.a,
    sideB = flip ? info.a : info.b,
    cx = (b.x0 + b.x1) / 2,
    cy = (b.y0 + b.y1) / 2,
    mainLen = horiz ? W : D,
    crossLen = horiz ? D : W,
    startMin = main === "n" || main === "w",
    sgn = flip ? -1 : 1,
    sideLen = (s) => (s === "n" || s === "s" ? W : D);
  const T = (t) => (flip ? 1 - t : t); // mirror a position along the main wall
  const jit = (amt) => (smart ? (rand() - 0.5) * 2 * amt : 0);
  const fromMain = (side, d) => (startMin ? d / sideLen(side) : 1 - d / sideLen(side));
  const C = (t) => CATALOG[t];
  // pick one of the listed styles that fits in `maxW`; the plain layout has no styles
  const style = (type, ids, maxW) => {
    if (!smart) return {};
    const opts = ids.map((id) => VARIANTS[type].find((v) => v.id === id)).filter((v) => v && v.w <= maxW + 0.01);
    if (!opts.length) return {};
    return variantSize(type, opts[Math.floor(rand() * opts.length)]);
  };
  const at = (side, t, type, extra) =>
    make(p, list, type, onWall(b, side, t, extra?.d ?? C(type).d, extra?.w ?? C(type).w), extra);
  const centre = (type, dx = 0, dy = 0, rot = 0, extra) => make(p, list, type, { x: cx + dx, y: cy + dy, rot }, extra);
  const along = horiz ? 0 : 90; // rotation for a piece lying parallel to the main wall

  switch (r.type) {
    case "living": {
      const big = W * D > 16 && crossLen > 3.4 && mainLen > 3.6;
      const sofa = style("sofa", big ? ["three", "two", "lshape"] : ["three", "two"], mainLen - 0.8);
      at(main, T(0.5) + jit(0.06), "sofa", { w: Math.min(2.1, mainLen - 0.8), ...sofa });
      const tv = style("tvUnit", mainLen > 4 ? ["floor", "floating", "wall"] : ["floor", "floating"], mainLen - 0.8);
      at(far, T(0.5) + jit(0.06), "tvUnit", { w: Math.min(1.8, mainLen - 0.8), ...tv });
      if (crossLen > 3.2) {
        centre("rug", 0, 0, along);
        centre("coffeeTable", 0, 0, along, style("coffeeTable", ["rect", "round"], 2));
      }
      if (W * D > 14) {
        const off = 1.4 * sgn;
        centre("armchair", horiz ? off : 0, horiz ? 0 : off, horiz ? (sgn > 0 ? 270 : 90) : sgn > 0 ? 180 : 0);
      }
      at(sideA, 0.08, "plant");
      break;
    }
    case "bedroom":
    case "master":
    case "kids": {
      const small = r.type === "kids" || mainLen < 2.9;
      const bedStyle = small
        ? {}
        : style("bed", mainLen > 4.2 ? ["queen", "double", "king"] : ["queen", "double"], mainLen - 1.3);
      const bed = at(main, T(small ? 0.3 : 0.5), small ? "singleBed" : "bed", bedStyle);
      const bedAlong = horiz ? bed.x - b.x0 : bed.y - b.y0;
      const gap = bed.w / 2 + 0.25;
      if (!small && mainLen > bed.w + 1.3) {
        make(p, list, "bedside", onWall(b, main, (bedAlong - gap) / mainLen, 0.4, 0.45));
        make(p, list, "bedside", onWall(b, main, (bedAlong + gap) / mainLen, 0.4, 0.45));
      }
      if (sideLen(sideA) > 2.6) {
        const wd = style("wardrobe", ["two", "three", "sliding"], sideLen(sideA) * 0.55);
        at(sideA, 0.75, "wardrobe", { w: Math.min(1.8, sideLen(sideA) * 0.5), ...wd });
      }
      if (r.type === "master" && sideLen(sideB) > 2.6) at(sideB, 0.75, "dresser");
      if (r.type === "kids") at(sideB, 0.75, "desk", style("desk", ["compact", "standard"], sideLen(sideB) * 0.5));
      if (!small && crossLen > 3.6) centre("rug", info.inward[0] * 0.5, info.inward[1] * 0.5, along);
      break;
    }
    case "kitchen": {
      const run = Math.max(1.2, Math.min(3.2, mainLen - 1.2));
      at(main, T((0.15 + run / 2) / mainLen), "kitchenCounter", { w: run });
      at(main, T(1), "fridge");
      if (crossLen > 3.6) {
        const w2 = Math.min(1.8, crossLen - 1.4);
        at(sideA, fromMain(sideA, 0.75 + w2 / 2), "kitchenCounter", { w: w2 });
      }
      break;
    }
    case "dining": {
      if (W < 2.8 || D < 2.8) centre("roundTable");
      else if (!smart) centre("diningTable", 0, 0, horiz ? 0 : 90);
      else {
        // a table size and direction that leaves space for chairs all round
        const fits = [];
        for (const id of ["four", "six", "eight"]) {
          const v = VARIANTS.diningTable.find((x) => x.id === id);
          if (W >= v.w + 0.9 && D >= v.d + 1.1) fits.push([v, 0]);
          if (D >= v.w + 0.9 && W >= v.d + 1.1) fits.push([v, 90]);
        }
        if (fits.length) {
          const [v, rot] = fits[Math.floor(rand() * fits.length)];
          centre("diningTable", 0, 0, rot, variantSize("diningTable", v));
        } else centre("roundTable");
      }
      if (mainLen > 2.6) at(far, T(0.5), "sideboard", { w: Math.min(1.5, mainLen - 0.8) });
      break;
    }
    case "bath": {
      at("n", T(0.28), "toilet");
      at("n", T(0.74), "basin");
      if (W > 1.5 && D > 1.8)
        make(p, list, "shower", {
          x: flip ? b.x0 + INSET + 0.45 : b.x1 - INSET - 0.45,
          y: b.y1 - INSET - 0.45,
          rot: 0,
        });
      at("n", T(0.74), "mirror", { z: 1.0 });
      break;
    }
    case "study": {
      const desk = style(
        "desk",
        W * D > 9 ? ["compact", "standard", "lshape"] : ["compact", "standard"],
        mainLen - 0.8,
      );
      at(main, T(0.5), "desk", { w: Math.min(1.4, mainLen - 0.8), ...desk });
      at(sideA, 0.5, "bookshelf");
      if (W * D > 8) centre("armchair", 0, 0.6, 0);
      break;
    }
    case "pooja":
      at(main, 0.5, "poojaUnit");
      break;
    case "utility":
      at(main, T(0.3), "washer");
      break;
    case "garden": {
      const m = 1.6;
      [
        [b.x0 + m, b.y0 + m],
        [b.x1 - m, b.y0 + m],
        [b.x1 - m, b.y1 - m],
        [b.x0 + m, b.y1 - m],
      ].forEach(([x, y], i) => make(p, list, i % 2 ? "palm" : "tree", { x, y }));
      make(p, list, "hedge", { x: cx, y: b.y0 + 0.5, rot: 0 }, { w: Math.min(5, W - 3) });
      make(p, list, "flowerbed", { x: b.x0 + 2.4, y: b.y0 + 2.6, rot: 0 });
      make(p, list, "gardenBench", { x: b.x1 - 2.2, y: b.y0 + 1.2, rot: 0 });
      if (W * D > 60) make(p, list, "fountain", { x: cx, y: cy });
      make(p, list, "lampPost", { x: b.x0 + 0.6, y: cy });
      make(p, list, "lampPost", { x: b.x1 - 0.6, y: cy });
      break;
    }
    case "patio":
    case "deck":
      centre("patioTable", 0, 0);
      centre("parasol", 0, 0);
      if (W > 2.8) {
        centre("armchair", -W / 2 + 0.7, 0, 90);
        centre("armchair", W / 2 - 0.7, 0, 270);
      }
      make(p, list, "planter", { x: b.x0 + 0.4, y: b.y0 + 0.4 });
      make(p, list, "planter", { x: b.x1 - 0.4, y: b.y0 + 0.4 });
      break;
    case "pool":
      make(p, list, "lounger", { x: b.x0 + 0.9, y: b.y1 + 1.4, rot: 0 });
      make(p, list, "lounger", { x: b.x0 + 1.9, y: b.y1 + 1.4, rot: 0 });
      make(p, list, "parasol", { x: b.x0 + 1.4, y: b.y1 + 1.4 });
      make(p, list, "planter", { x: b.x1 - 0.5, y: b.y1 + 0.6 });
      break;
    case "driveway":
      centre("car", 0, 0, D >= W ? 0 : 90);
      make(p, list, "lampPost", { x: b.x0 + 0.3, y: b.y0 + 0.4 });
      break;
    case "balcony":
      make(p, list, "plant", { x: b.x0 + 0.35, y: b.y0 + 0.35 });
      make(p, list, "plant", { x: b.x1 - 0.35, y: b.y0 + 0.35 });
      if (W * D > 4) centre("roundTable", 0, 0.3);
      break;
    default:
  }
  return list;
}

// ---- scoring: which arrangement is better? ----
const WALL_TALL = 1.3; // pieces this tall should not cover a window
const nearPoint = (it, pt, rad) => {
  const cs = corners(it);
  const pts = [
    { x: it.x, y: it.y },
    ...cs,
    ...cs.map((c, i) => ({ x: (c.x + cs[(i + 1) % 4].x) / 2, y: (c.y + cs[(i + 1) % 4].y) / 2 })),
  ];
  return pointInPoly(pt, cs) || pts.some((q) => Math.hypot(q.x - pt.x, q.y - pt.y) < rad);
};

// Higher is better. Penalises overlaps, pieces outside the room, blocked doors and covered windows.
export function scoreLayout(p, r, items, others = []) {
  const poly = roomPoly(p, r);
  const solid = items.filter((i) => !CATALOG[i.type]?.free);
  const solidOthers = others.filter((i) => !CATALOG[i.type]?.free && i.type !== "note");
  let score = 0;
  for (let i = 0; i < solid.length; i++) {
    for (let j = i + 1; j < solid.length; j++) if (itemsOverlap(solid[i], solid[j])) score -= 60;
    for (const o of solidOthers) if (itemsOverlap(solid[i], o)) score -= 60;
  }
  for (const it of items) {
    const cs = corners({ ...it, w: it.w - 0.06, d: it.d - 0.06 });
    if (cs.some((c) => !pointInPoly(c, poly))) score -= 40;
  }
  const ids = new Set(r.nodes),
    cen = polyCentroid(poly);
  for (const w of p.walls) {
    if (!ids.has(w.a) || !ids.has(w.b)) continue;
    const A = p.nodes[w.a],
      B = p.nodes[w.b],
      L = dist(A, B);
    if (L < 0.3) continue;
    const ux = (B.x - A.x) / L,
      uy = (B.y - A.y) / L;
    let nx = -uy,
      ny = ux;
    if ((cen.x - A.x) * nx + (cen.y - A.y) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    for (const o of p.openings.filter((x) => x.wall === w.id)) {
      const ac = o.pos + o.w / 2,
        c = { x: A.x + ux * ac, y: A.y + uy * ac };
      if (o.kind === "door") {
        // keep a walking zone just inside the door
        const zone = { x: c.x + nx * 0.6, y: c.y + ny * 0.6 };
        for (const it of solid) if ((it.z ?? CATALOG[it.type]?.z ?? 0) < 0.5 && nearPoint(it, zone, 0.55)) score -= 35;
      } else {
        for (const it of solid) {
          if ((it.z ?? CATALOG[it.type]?.z ?? 0) >= 0.5 || it.h < 0.4) continue;
          const a = (it.x - A.x) * ux + (it.y - A.y) * uy,
            inw = (it.x - A.x) * nx + (it.y - A.y) * ny;
          if (inw < it.d / 2 + 0.7 && Math.abs(a - ac) < o.w / 2 + Math.max(it.w, it.d) / 2 - 0.1)
            score -= it.h >= WALL_TALL ? 8 : 3;
        }
      }
    }
  }
  return score;
}

export const layoutSignature = (items) =>
  items
    .filter((i) => i.auto)
    .map((i) => `${i.type}${i.variant || ""}@${Math.round(i.x * 4)},${Math.round(i.y * 4)},${i.rot}`)
    .sort()
    .join("|");

const VARY_MAIN = new Set(["living", "bedroom", "master", "kids", "kitchen", "dining", "study"]);

// Tries many arrangements for a room, scores each, and returns a good one.
// A different `seed` gives a different set to choose from; `avoid` lists arrangements already shown.
export function smartLayout(p, r, { seed = 1, avoid = [], others = [] } = {}) {
  const b = roomBox(p, r);
  const lens = { n: b.x1 - b.x0, s: b.x1 - b.x0, w: b.y1 - b.y0, e: b.y1 - b.y0 };
  const rng = mulberry32(seed * 7919 + 13);
  const cands = [];
  if (seed === 1) {
    const items = starterItems(p, r);
    cands.push({ items, score: scoreLayout(p, r, items, others), sig: layoutSignature(items) });
  }
  for (let k = 0; k < 28; k++) {
    const crand = mulberry32(Math.floor(rng() * 1e9));
    let main;
    if (VARY_MAIN.has(r.type)) {
      const opts = Object.keys(lens).filter((s) => lens[s] >= 2.4);
      const total = opts.reduce((t, s) => t + lens[s], 0);
      let pick = crand() * total;
      main = opts.find((s) => (pick -= lens[s]) <= 0) || opts[0];
    }
    const items = starterItems(p, r, { main, flip: crand() < 0.5, rand: crand });
    cands.push({ items, score: scoreLayout(p, r, items, others), sig: layoutSignature(items) });
  }
  cands.sort((a, c) => c.score - a.score);
  const best = cands[0];
  const fresh = cands.filter((c) => !avoid.includes(c.sig) && c.score >= best.score - 25);
  const pickFrom = fresh.length ? fresh : [best];
  // among the good ones, take the first that differs from the previous arrangements
  return { ...pickFrom[0], repeat: !fresh.length };
}

// Lights, fan, AC and sockets for a room. Switches go beside the room's door.
export function electricalItems(p, r) {
  const b = roomBox(p, r),
    list = [],
    main = mainSide(b),
    far = OPPOSITE[main];
  const cx = (b.x0 + b.x1) / 2,
    cy = (b.y0 + b.y1) / 2;
  const put = (type, x, y, rot = 0) => {
    const it = mk(type, Math.round(x * 100) / 100, Math.round(y * 100) / 100, rot);
    snapItemToWall(p, it);
    list.push(it);
    return it;
  };
  const wet = r.type === "bath" || r.type === "kitchen" || r.type === "utility";
  put("ceilingLight", cx, cy);
  if (["living", "bedroom", "master", "kids", "study", "dining"].includes(r.type))
    put("fan", cx, cy + (b.y1 - b.y0 > 3.4 ? 0.9 : 0));
  if (["bedroom", "master", "living"].includes(r.type)) {
    const a = onWall(b, far, 0.5, 0.25, 0.9);
    put("ac", a.x, a.y, a.rot);
  }
  if (!wet && r.type !== "balcony") {
    const s1 = onWall(b, main, 0.12, 0.08, 0.1),
      s2 = onWall(b, far, 0.88, 0.08, 0.1);
    put("socket", s1.x, s1.y, s1.rot);
    put("socket", s2.x, s2.y, s2.rot);
  }
  if (r.type === "living") {
    const t = onWall(b, far, 0.5, 0.08, 0.1);
    put("dataPoint", t.x, t.y, t.rot);
  }
  // switch board beside the first door of this room
  const ids = new Set(r.nodes),
    cen = polyCentroid(roomPoly(p, r));
  for (const w of p.walls) {
    if (!ids.has(w.a) || !ids.has(w.b)) continue;
    const door = p.openings.find((o) => o.wall === w.id && o.kind === "door");
    if (!door) continue;
    const A = p.nodes[w.a],
      B = p.nodes[w.b],
      L = dist(A, B),
      ux = (B.x - A.x) / L,
      uy = (B.y - A.y) / L;
    let along = door.pos + door.w / 2 + 0.22;
    if (along > L - 0.15) along = door.pos - door.w / 2 - 0.22;
    let nx = -uy,
      ny = ux;
    if ((cen.x - A.x) * nx + (cen.y - A.y) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    const off = w.t / 2 + 0.03;
    put("switchBoard", A.x + ux * along + nx * off, A.y + uy * along + ny * off);
    break;
  }
  return list;
}

export function itemsInRoom(p, r) {
  const poly = roomPoly(p, r);
  return p.items.filter((i) => i.type !== "note" && pointInPoly(i, poly));
}

// Adds starter furniture (and optionally electrical points) to one room of a plan copy.
//   replace: clear everything in the room first
//   refresh: clear only the furniture placed earlier by this function (flagged `auto`) and arrange it again
export function furnishRoom(
  plan,
  roomId,
  { electrical = true, replace = false, refresh = false, seed = 1, avoid = [] } = {},
) {
  const p = clone(plan),
    r = p.rooms.find((x) => x.id === roomId);
  if (!r) return { plan, added: 0 };
  if (replace || refresh) {
    const gone = new Set(
      itemsInRoom(p, r)
        .filter((i) => replace || i.auto)
        .map((i) => i.id),
    );
    p.items = p.items.filter((i) => !gone.has(i.id));
  }
  const res = smartLayout(p, r, { seed, avoid, others: itemsInRoom(p, r) });
  const added = [...res.items, ...(electrical ? electricalItems(p, r) : [])];
  p.items.push(...added);
  return { plan: p, added: added.length, sig: res.sig, repeat: res.repeat };
}

export const roomTypeLabel = (t) => ROOM_TYPES[t]?.label || "Room";
export const roomsArea = (p) => p.rooms.reduce((s, r) => s + roomArea(p, r), 0);
