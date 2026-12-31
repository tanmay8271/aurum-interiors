// Design-studio helpers: colour looks, room-type starter furniture, electrical points.
import { CATALOG, ROOM_TYPES } from "./catalog.js";
import { clone, dist, mk, pointInPoly, polyCentroid, roomArea, roomPoly, snapItemToWall } from "./plan.js";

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

function make(p, list, type, pos, extra = {}) {
  const it = mk(type, Math.round(pos.x * 100) / 100, Math.round(pos.y * 100) / 100, pos.rot ?? 0, extra);
  snapItemToWall(p, it);
  list.push(it);
  return it;
}

// Which wall of the room carries the main piece (bed head, sofa, counter): the longer one.
function mainSide(b) {
  return b.x1 - b.x0 >= b.y1 - b.y0 ? "n" : "w";
}

export function starterItems(p, r) {
  const b = roomBox(p, r),
    W = b.x1 - b.x0,
    D = b.y1 - b.y0,
    list = [],
    main = mainSide(b),
    far = OPPOSITE[main],
    cx = (b.x0 + b.x1) / 2,
    cy = (b.y0 + b.y1) / 2,
    mainLen = main === "n" ? W : D,
    crossLen = main === "n" ? D : W,
    sideA = main === "n" ? "e" : "s",
    sideB = main === "n" ? "w" : "n",
    sideLen = (s) => (s === "n" || s === "s" ? W : D);
  const C = (t) => CATALOG[t];
  const at = (side, t, type, extra) =>
    make(p, list, type, onWall(b, side, t, extra?.d ?? C(type).d, extra?.w ?? C(type).w), extra);
  const centre = (type, dx = 0, dy = 0, rot = 0, extra) => make(p, list, type, { x: cx + dx, y: cy + dy, rot }, extra);

  switch (r.type) {
    case "living": {
      at(main, 0.5, "sofa", { w: Math.min(2.1, mainLen - 0.8) });
      at(far, 0.5, "tvUnit", { w: Math.min(1.8, mainLen - 0.8) });
      if (crossLen > 3.2) {
        centre("rug", 0, 0, main === "n" ? 0 : 90);
        centre("coffeeTable", 0, 0, main === "n" ? 0 : 90);
      }
      if (W * D > 14) centre("armchair", main === "n" ? 1.4 : 0, main === "n" ? 0 : 1.4, main === "n" ? 270 : 180);
      at(sideA, 0.08, "plant");
      break;
    }
    case "bedroom":
    case "master":
    case "kids": {
      const small = r.type === "kids" || mainLen < 2.9;
      const bed = at(main, small ? 0.3 : 0.5, small ? "singleBed" : "bed");
      const bedAlong = main === "n" ? bed.x - b.x0 : bed.y - b.y0;
      const gap = bed.w / 2 + 0.25;
      if (!small && mainLen > bed.w + 1.3) {
        make(p, list, "bedside", onWall(b, main, (bedAlong - gap) / mainLen, 0.4, 0.45));
        make(p, list, "bedside", onWall(b, main, (bedAlong + gap) / mainLen, 0.4, 0.45));
      }
      if (sideLen(sideA) > 2.6) at(sideA, 0.75, "wardrobe", { w: Math.min(1.8, sideLen(sideA) * 0.5) });
      if (r.type === "master" && sideLen(sideB) > 2.6) at(sideB, 0.75, "dresser");
      if (r.type === "kids") at(sideB, 0.75, "desk");
      if (!small && crossLen > 3.6)
        centre("rug", main === "n" ? 0 : 0.5, main === "n" ? 0.5 : 0, main === "n" ? 0 : 90);
      break;
    }
    case "kitchen": {
      const run = Math.max(1.2, Math.min(3.2, mainLen - 1.2));
      at(main, (0.15 + run / 2) / mainLen, "kitchenCounter", { w: run });
      at(main, 1, "fridge");
      if (crossLen > 3.6) {
        const w2 = Math.min(1.8, crossLen - 1.4);
        at(sideA, (0.75 + w2 / 2) / crossLen, "kitchenCounter", { w: w2 });
      }
      break;
    }
    case "dining": {
      if (W < 2.8 || D < 2.8) centre("roundTable");
      else centre("diningTable", 0, 0, main === "n" ? 0 : 90);
      if (mainLen > 2.6) at(far, 0.5, "sideboard", { w: Math.min(1.5, mainLen - 0.8) });
      break;
    }
    case "bath": {
      at("n", 0.28, "toilet");
      at("n", 0.74, "basin");
      if (W > 1.5 && D > 1.8) make(p, list, "shower", { x: b.x1 - INSET - 0.45, y: b.y1 - INSET - 0.45, rot: 0 });
      at("n", 0.74, "mirror", { z: 1.0 });
      break;
    }
    case "study": {
      at(main, 0.5, "desk", { w: Math.min(1.4, mainLen - 0.8) });
      at(sideA, 0.5, "bookshelf");
      if (W * D > 8) centre("armchair", 0, 0.6, 0);
      break;
    }
    case "pooja":
      at(main, 0.5, "poojaUnit");
      break;
    case "utility":
      at(main, 0.3, "washer");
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
export function furnishRoom(plan, roomId, { electrical = true, replace = false } = {}) {
  const p = clone(plan),
    r = p.rooms.find((x) => x.id === roomId);
  if (!r) return { plan, added: 0 };
  if (replace) {
    const gone = new Set(itemsInRoom(p, r).map((i) => i.id));
    p.items = p.items.filter((i) => !gone.has(i.id));
  }
  const added = [...starterItems(p, r), ...(electrical ? electricalItems(p, r) : [])];
  p.items.push(...added);
  return { plan: p, added: added.length };
}

export const roomTypeLabel = (t) => ROOM_TYPES[t]?.label || "Room";
export const roomsArea = (p) => p.rooms.reduce((s, r) => s + roomArea(p, r), 0);
