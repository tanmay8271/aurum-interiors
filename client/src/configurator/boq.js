// Bill of quantities: what the layout contains, measured from the plan.
// Quantities come from the drawing. Rates are the studio's own and are typed in by the studio (saved in the browser);
// nothing here invents a price.
import { CATALOG, ROOM_TYPES, isOutdoor } from "./catalog.js";
import { CEILINGS, FLOORS, ceilingIsFalse, dist, roomArea, roomPoly } from "./plan.js";

const SQFT = 10.7639;
export const sqft = (m2) => m2 * SQFT;

function edgeWalls(p, r) {
  const n = r.nodes.length,
    out = [];
  for (let i = 0; i < n; i++) {
    const a = r.nodes[i],
      b = r.nodes[(i + 1) % n];
    const w = p.walls.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
    const A = p.nodes[a],
      B = p.nodes[b];
    if (A && B) out.push({ wall: w, len: dist(A, B) });
  }
  return out;
}

export function roomTakeoff(p, r) {
  const area = roomArea(p, r);
  let perimeter = 0,
    openingArea = 0,
    doorWidth = 0;
  for (const e of edgeWalls(p, r)) {
    perimeter += e.len;
    if (!e.wall) continue;
    for (const o of p.openings) {
      if (o.wall !== e.wall.id) continue;
      openingArea += o.w * o.h;
      if (o.kind === "door") doorWidth += o.w;
    }
  }
  return {
    area,
    perimeter,
    wallArea: Math.max(0, perimeter * p.wallH - openingArea),
    skirting: Math.max(0, perimeter - doorWidth),
  };
}

// Returns lines: { key, group, name, unit, qty }
export function takeoff(p) {
  const lines = [];
  const add = (key, group, name, unit, qty) => {
    if (qty > 0.0001) lines.push({ key, group, name, unit, qty: Math.round(qty * 100) / 100 });
  };

  const floor = {},
    ceilFlat = { m2: 0 },
    ceilFalse = { m2: 0 };
  let wall = 0,
    skirting = 0;
  p.rooms.forEach((r) => {
    const t = roomTakeoff(p, r);
    floor[r.floor] = (floor[r.floor] || 0) + t.area;
    if (isOutdoor(r.type)) return;
    (ceilingIsFalse(r.ceiling) ? ceilFalse : ceilFlat).m2 += t.area;
    wall += t.wallArea;
    skirting += t.skirting;
  });
  Object.entries(floor).forEach(([k, m2]) =>
    add("floor:" + k, "Flooring", `${FLOORS[k]?.label || k} flooring`, "sq ft", sqft(m2)),
  );
  add("skirting", "Flooring", "Skirting", "running ft", skirting * 3.28084);
  add("wallpaint", "Walls and ceiling", "Wall finish (painted area)", "sq ft", sqft(wall));
  add("ceilingflat", "Walls and ceiling", "Ceiling paint", "sq ft", sqft(ceilFlat.m2));
  add("ceilingfalse", "Walls and ceiling", "False ceiling", "sq ft", sqft(ceilFalse.m2));

  const doors = p.openings.filter((o) => o.kind === "door"),
    windows = p.openings.filter((o) => o.kind === "window");
  add("door", "Doors and windows", "Doors", "nos", doors.length);
  add("window", "Doors and windows", "Windows", "nos", windows.length);

  const counts = {};
  p.items.forEach((i) => {
    if (i.type !== "note") counts[i.type] = (counts[i.type] || 0) + 1;
  });
  Object.entries(counts).forEach(([type, n]) => {
    const c = CATALOG[type];
    if (c)
      add("item:" + type, c.group === "Electrical" ? "Electrical points" : "Furniture and fittings", c.label, "nos", n);
  });
  return lines;
}

export function priced(lines, rates) {
  return lines.map((l) => {
    const rate = Number(rates?.[l.key]) || 0;
    return { ...l, rate, amount: Math.round(rate * l.qty) };
  });
}

export function toCsv(lines, project) {
  const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [["Group", "Item", "Unit", "Quantity", "Rate (INR)", "Amount (INR)"]];
  lines.forEach((l) => rows.push([l.group, l.name, l.unit, l.qty, l.rate || "", l.amount || ""]));
  const total = lines.reduce((s, l) => s + (l.amount || 0), 0);
  if (total) rows.push(["", "Total", "", "", "", total]);
  return (project ? [[`Project: ${project}`]] : [])
    .concat(rows)
    .map((r) => r.map(q).join(","))
    .join("\r\n");
}

export const roomRows = (p) =>
  p.rooms.map((r) => {
    const t = roomTakeoff(p, r),
      pts = roomPoly(p, r);
    return {
      id: r.id,
      name: r.name,
      type: ROOM_TYPES[r.type]?.label || "Room",
      sides: pts.length,
      area: t.area,
      floor: FLOORS[r.floor]?.label || r.floor,
      ceiling: ceilingIsFalse(r.ceiling) ? `False ceiling: ${CEILINGS[r.ceiling]?.label || "design"}` : "Plain ceiling",
    };
  });
