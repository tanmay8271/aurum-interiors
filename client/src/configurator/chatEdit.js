// "Ask for a change": turns a sentence into a few safe commands (add, remove, recolour, floor, furnish) and applies them.
// Simple sentences are understood here in the browser with no AI; anything vaguer can be sent to the server's model,
// which only ever returns the same small command list. Every command is checked against the catalogue before it runs.
import { CATALOG, isOutdoor } from "./catalog.js";
import { FLOORS, clone, guessType, pointInPoly, roomPoly, snapItemToWall, mk } from "./plan.js";
import { furnishRoom, itemsInRoom } from "./studio.js";

export const COLOURS = {
  white: "#f4f1ea",
  "off white": "#ece6d8",
  cream: "#efe3c8",
  beige: "#d8c8a8",
  black: "#2b2b2d",
  grey: "#9a9da1",
  gray: "#9a9da1",
  silver: "#c3c6c9",
  brown: "#7a5236",
  tan: "#b99770",
  wood: "#9a6b43",
  red: "#a8372f",
  maroon: "#6e2630",
  orange: "#d97a35",
  yellow: "#e3c35a",
  mustard: "#c9a23a",
  green: "#5f8a5a",
  olive: "#7d8450",
  teal: "#3f8a8a",
  blue: "#5a82b0",
  navy: "#2e4466",
  "sky blue": "#a9cde4",
  purple: "#7a5a96",
  pink: "#d99aa5",
  gold: "#c9a24a",
};
const SYNONYMS = {
  tv: "tvUnit",
  television: "tvUnit",
  "tv stand": "tvUnit",
  "tv cabinet": "tvUnit",
  couch: "sofa",
  settee: "sofa",
  closet: "wardrobe",
  almirah: "wardrobe",
  cupboard: "wardrobe",
  chair: "armchair",
  "study table": "desk",
  table: "diningTable",
  carpet: "rug",
  lamp: "floorLamp",
  "double bed": "bed",
  "king bed": "bed",
  "night stand": "bedside",
  nightstand: "bedside",
  "bedside table": "bedside",
  "dressing table": "dresser",
  "book shelf": "bookshelf",
  shelf: "bookshelf",
  "shoe rack": "shoeRack",
  fridge: "fridge",
  refrigerator: "fridge",
  "washing machine": "washer",
  "air conditioner": "ac",
  "a/c": "ac",
  mirror: "mirror",
  plant: "plant",
  painting: "artFrame",
  "photo frame": "artFrame",
  curtains: "curtain",
  "pooja unit": "poojaUnit",
  "dining table": "diningTable",
  "coffee table": "coffeeTable",
};
const FLOOR_WORDS = {
  wood: "oak",
  wooden: "oak",
  "wood floor": "oak",
  tiles: "tile",
  tiled: "tile",
  "grey tile": "tile",
};

const itemPhrases = () => {
  const m = { ...SYNONYMS };
  Object.entries(CATALOG).forEach(([k, c]) => {
    if (c.hidden || c.small) return;
    m[c.label.toLowerCase()] = k;
    m[k.toLowerCase()] = k;
  });
  return Object.entries(m)
    .filter(([, k]) => CATALOG[k])
    .sort((a, b) => b[0].length - a[0].length);
};
const findItem = (s) => {
  for (const [ph, key] of itemPhrases()) if (new RegExp(`\\b${ph.replace(/[/.]/g, "\\$&")}s?\\b`).test(s)) return key;
  return null;
};
const findColour = (s) => {
  const hex = s.match(/#[0-9a-f]{6}\b/i);
  if (hex) return hex[0];
  const names = Object.keys(COLOURS).sort((a, b) => b.length - a.length);
  for (const n of names) if (new RegExp(`\\b${n}\\b`).test(s)) return COLOURS[n];
  return null;
};
const findFloor = (s) => {
  const all = Object.entries(FLOORS).flatMap(([k, f]) => [
    [k, k],
    [f.label.toLowerCase(), k],
  ]);
  Object.entries(FLOOR_WORDS).forEach(([w, k]) => all.push([w, k]));
  all.sort((a, b) => b[0].length - a[0].length);
  for (const [w, k] of all) if (new RegExp(`\\b${w}\\b`).test(s)) return k;
  return null;
};
const NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, 2: 2, 3: 3, 4: 4 };

export function findRoom(plan, s, fallback) {
  const rooms = [...plan.rooms].sort((a, b) => b.name.length - a.name.length);
  for (const r of rooms) if (r.name && s.includes(r.name.toLowerCase())) return r.id;
  let type = null;
  if (/\bmaster\b/.test(s)) type = "master";
  else if (/\b(hall|living|lounge|drawing)\b/.test(s)) type = "living";
  else if (/\b(kid|kids|child|children)\b/.test(s)) type = "kids";
  else if (/\bbed ?room\b/.test(s)) type = "bedroom";
  else if (/\bkitchen\b/.test(s)) type = "kitchen";
  else if (/\bdining\b/.test(s)) type = "dining";
  else if (/\b(bath|bathroom|toilet|washroom)\b/.test(s)) type = "bath";
  else if (/\b(study|office)\b/.test(s)) type = "study";
  if (type) {
    const r =
      plan.rooms.find((x) => x.type === type) || (type === "master" && plan.rooms.find((x) => x.type === "bedroom"));
    if (r) return r.id;
  }
  return fallback || null;
}

// Returns a list of commands, or null when the sentence is not simple enough to understand here.
export function parseLocal(text, plan, selectedRoomId) {
  const clauses = text
    .toLowerCase()
    .replace(/[.!?]+/g, ",")
    .split(
      /\s*(?:,|;|\band then\b|\bthen\b|\band also\b|\band\b(?=\s+(?:add|put|remove|delete|make|paint|change|place|set|furnish)))\s*/,
    )
    .map((c) => c.trim())
    .filter(Boolean);
  if (!clauses.length) return null;
  const cmds = [];
  let lastRoom = selectedRoomId || null;
  for (const c of clauses) {
    const room = findRoom(plan, c, lastRoom);
    if (room) lastRoom = room;
    const item = findItem(c);
    const colour = findColour(c);
    if (/\b(furnish|fill|decorate|set up)\b/.test(c) && room) cmds.push({ op: "furnish", room });
    else if (/\b(remove|delete|take out|get rid of|clear)\b/.test(c)) {
      if (item) cmds.push({ op: "remove", type: item, room: room || undefined });
      else if (/\b(everything|all|furniture)\b/.test(c) && room) cmds.push({ op: "remove", room });
      else return null;
    } else if (/\bfloor(ing)?\b/.test(c) && findFloor(c) && /\b(make|change|set|use|put|want|switch|to|with)\b/.test(c))
      cmds.push({
        op: "floor",
        floor: findFloor(c),
        room: /\b(all|every|whole|entire)\b/.test(c) ? undefined : room || undefined,
      });
    else if (colour && /\b(make|paint|colou?r|change|turn|set|want)\b/.test(c)) {
      if (/\bwalls?\b/.test(c))
        cmds.push({
          op: "color",
          target: /\b(all|every|whole|entire)\b/.test(c) || !room ? "walls" : "roomwalls",
          room: room || undefined,
          color: colour,
        });
      else if (item) cmds.push({ op: "color", target: "item", type: item, room: room || undefined, color: colour });
      else return null;
    } else if (item && /\b(add|put|place|insert|need|want|include|give|get|install|keep)\b/.test(c)) {
      const q = c.match(/\b(two|three|four|2|3|4)\b/);
      cmds.push({ op: "add", type: item, room: room || undefined, count: q ? NUMBERS[q[1]] : 1 });
    } else return null;
  }
  return cmds.length ? cmds : null;
}

// ---- placing one piece sensibly ----
const SIDES = ["n", "s", "e", "w"];
const footprint = (it) => {
  const turned = Math.round((it.rot || 0) / 90) % 2 !== 0;
  const w = turned ? it.d : it.w,
    d = turned ? it.w : it.d;
  return { x0: it.x - w / 2, x1: it.x + w / 2, y0: it.y - d / 2, y1: it.y + d / 2 };
};
const hit = (a, b) => {
  const A = footprint(a),
    B = footprint(b);
  return A.x0 < B.x1 - 0.02 && A.x1 > B.x0 + 0.02 && A.y0 < B.y1 - 0.02 && A.y1 > B.y0 + 0.02;
};
const insideRoom = (p, r, it) => {
  const f = footprint(it),
    poly = roomPoly(p, r);
  return [
    [f.x0, f.y0],
    [f.x1, f.y0],
    [f.x0, f.y1],
    [f.x1, f.y1],
  ].every(([x, y]) => pointInPoly({ x, y }, poly));
};
const boxOf = (p, r) => {
  const pts = roomPoly(p, r),
    xs = pts.map((q) => q.x),
    ys = pts.map((q) => q.y);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};
function wallPos(b, side, t, d, w) {
  const W = b.x1 - b.x0,
    H = b.y1 - b.y0,
    inset = 0.07;
  const along = (len, v) => Math.max(w / 2 + 0.1, Math.min(len - w / 2 - 0.1, v));
  if (side === "n") return { x: b.x0 + along(W, t * W), y: b.y0 + inset + d / 2, rot: 0 };
  if (side === "s") return { x: b.x0 + along(W, t * W), y: b.y1 - inset - d / 2, rot: 180 };
  if (side === "w") return { x: b.x0 + inset + d / 2, y: b.y0 + along(H, t * H), rot: 270 };
  return { x: b.x1 - inset - d / 2, y: b.y0 + along(H, t * H), rot: 90 };
}
const sideOf = (b, it) => {
  const dx = Math.min(it.x - b.x0, b.x1 - it.x),
    dy = Math.min(it.y - b.y0, b.y1 - it.y);
  if (dx < dy) return it.x - b.x0 < b.x1 - it.x ? "w" : "e";
  return it.y - b.y0 < b.y1 - it.y ? "n" : "s";
};
const OPP = { n: "s", s: "n", e: "w", w: "e" };

export function placeItem(p, room, type) {
  const b = boxOf(p, room),
    c = CATALOG[type],
    existing = itemsInRoom(p, room);
  const sofa = existing.find((i) => i.type === "sofa");
  let order = SIDES;
  if (type === "tvUnit" && sofa) order = [OPP[sideOf(b, sofa)], ...SIDES.filter((s) => s !== OPP[sideOf(b, sofa)])];
  const free = (it) =>
    c.free || (insideRoom(p, room, it) && !existing.some((o) => !CATALOG[o.type]?.free && hit(it, o)));
  for (const side of order)
    for (const t of [0.5, 0.2, 0.8, 0.35, 0.65]) {
      const it = mk(type, 0, 0, 0);
      const pos = wallPos(b, side, t, it.d, it.w);
      Object.assign(it, { x: Math.round(pos.x * 100) / 100, y: Math.round(pos.y * 100) / 100, rot: pos.rot });
      if (free(it)) {
        snapItemToWall(p, it);
        return it;
      }
    }
  // nothing free along the walls: look for open floor
  for (let y = b.y0 + 0.6; y < b.y1; y += 0.4)
    for (let x = b.x0 + 0.6; x < b.x1; x += 0.4) {
      const it = mk(type, Math.round(x * 100) / 100, Math.round(y * 100) / 100, 0);
      if (free(it)) return it;
    }
  return null;
}

const roomWallIds = (p, r) =>
  r.nodes.map((a, i) => {
    const b = r.nodes[(i + 1) % r.nodes.length];
    return p.walls.find((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a))?.id;
  });
const hexOk = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const roomName = (p, id) => p.rooms.find((r) => r.id === id)?.name || "the room";

// Runs the commands on a copy of the plan. Returns the new plan and plain-English lines for what happened.
export function applyCommands(plan, cmds) {
  const p = clone(plan);
  const done = [],
    skipped = [];
  for (const cmd of cmds.slice(0, 12)) {
    const room = cmd.room ? p.rooms.find((r) => r.id === cmd.room || r.name === cmd.room) : null;
    if (cmd.room && !room) {
      skipped.push("I could not find that room.");
      continue;
    }
    switch (cmd.op) {
      case "add": {
        if (!CATALOG[cmd.type]) {
          skipped.push("That item is not in the catalogue.");
          break;
        }
        const target = room || p.rooms.find((r) => !isOutdoor(r.type)) || p.rooms[0];
        if (!target) {
          skipped.push("Draw a room first.");
          break;
        }
        let n = 0;
        for (let i = 0; i < Math.min(4, Math.max(1, cmd.count || 1)); i++) {
          const it = placeItem(p, target, cmd.type);
          if (!it) break;
          p.items.push(it);
          n++;
        }
        if (n)
          done.push(`Added ${n > 1 ? n + " x " : "a "}${CATALOG[cmd.type].label.toLowerCase()} in ${target.name}.`);
        else skipped.push(`There is no free space for a ${CATALOG[cmd.type].label.toLowerCase()} in ${target.name}.`);
        break;
      }
      case "remove": {
        const pool = room ? itemsInRoom(p, room) : p.items.filter((i) => i.type !== "note");
        const gone = new Set(pool.filter((i) => !cmd.type || i.type === cmd.type).map((i) => i.id));
        if (!gone.size)
          skipped.push(
            `I did not find ${cmd.type ? "a " + CATALOG[cmd.type]?.label.toLowerCase() : "anything"} to remove.`,
          );
        else {
          p.items = p.items.filter((i) => !gone.has(i.id));
          done.push(`Removed ${gone.size} item${gone.size > 1 ? "s" : ""}${room ? " from " + room.name : ""}.`);
        }
        break;
      }
      case "color": {
        if (!hexOk(cmd.color)) {
          skipped.push("I did not understand that colour.");
          break;
        }
        if (cmd.target === "walls") {
          p.wallColor = cmd.color;
          p.walls.forEach((w) => delete w.c);
          done.push("Painted all the walls.");
        } else if (cmd.target === "roomwalls" && room) {
          roomWallIds(p, room).forEach((id) => {
            const w = p.walls.find((x) => x.id === id);
            if (w) {
              w.c = cmd.color;
              delete w.p;
            }
          });
          done.push(`Painted the walls of ${room.name}.`);
        } else if (cmd.target === "item" && CATALOG[cmd.type]) {
          const pool = room ? itemsInRoom(p, room) : p.items;
          const list = pool.filter((i) => i.type === cmd.type);
          list.forEach((i) => (i.color = cmd.color));
          if (list.length) done.push(`Recoloured ${list.length} ${CATALOG[cmd.type].label.toLowerCase()}.`);
          else skipped.push(`I did not find a ${CATALOG[cmd.type].label.toLowerCase()} to recolour.`);
        } else skipped.push("I did not understand what to colour.");
        break;
      }
      case "floor": {
        if (!FLOORS[cmd.floor]) {
          skipped.push("That floor is not available.");
          break;
        }
        const targets = room ? [room] : p.rooms.filter((r) => !isOutdoor(r.type) && !FLOORS[r.floor]?.out);
        targets.forEach((r) => (r.floor = cmd.floor));
        done.push(
          `Set the floor to ${FLOORS[cmd.floor].label.toLowerCase()} in ${room ? roomName(p, room.id) : "every indoor room"}.`,
        );
        break;
      }
      case "furnish": {
        if (!room) {
          skipped.push("Tell me which room to furnish.");
          break;
        }
        const r = furnishRoom(p, room.id, { electrical: false });
        p.items = r.plan.items;
        done.push(r.added ? `Furnished ${room.name} with ${r.added} items.` : `Nothing to place in ${room.name}.`);
        break;
      }
      default:
        skipped.push("I did not understand part of that.");
    }
  }
  return { plan: p, done, skipped, changed: done.length > 0 };
}

export const catalogForServer = () => ({
  items: Object.entries(CATALOG)
    .filter(([, c]) => !c.hidden && !c.small)
    .map(([k, c]) => `${k}=${c.label}`),
  floors: Object.keys(FLOORS),
});
export { guessType };
