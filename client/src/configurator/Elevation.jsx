import { CATALOG } from "./catalog.js";
import { dist, fmt } from "./plan.js";

// Flat elevation of one wall as seen from the room side: openings and the furniture standing against it.
export default function Elevation({ plan, wallId, unit }) {
  const w = plan.walls.find((x) => x.id === wallId);
  if (!w) return null;
  const A = plan.nodes[w.a],
    B = plan.nodes[w.b],
    L = dist(A, B),
    H = plan.wallH;
  const ux = (B.x - A.x) / L,
    uy = (B.y - A.y) / L,
    ang = Math.atan2(uy, ux);
  const VW = 300,
    k = (VW - 40) / L,
    VH = H * k + 50,
    x0 = 20,
    yFloor = H * k + 14;

  const things = [];
  for (const it of plan.items) {
    const c = CATALOG[it.type];
    if (!c || it.type === "note") continue;
    const rx = it.x - A.x,
      ry = it.y - A.y,
      along = rx * ux + ry * uy,
      side = Math.abs(-rx * uy + ry * ux);
    const a = (it.rot * Math.PI) / 180 - ang,
      ext = Math.abs(Math.cos(a)) * (it.w / 2) + Math.abs(Math.sin(a)) * (it.d / 2),
      depthExt = Math.abs(Math.sin(a)) * (it.w / 2) + Math.abs(Math.cos(a)) * (it.d / 2);
    if (along < -ext || along > L + ext || side > depthExt + 0.7 + w.t / 2) continue;
    const z = c.ceil ? H - it.h : (it.z ?? c.z ?? 0);
    things.push({ id: it.id, label: c.label, x: along - ext, w: ext * 2, z, h: it.h, color: it.color, free: c.free });
  }

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className="elev" role="img" aria-label="Wall elevation">
      <rect x={x0} y={yFloor - H * k} width={L * k} height={H * k} fill={w.c || plan.wallColor} stroke="#2c2a27" />
      {things
        .sort((p, q) => Number(q.free) - Number(p.free))
        .map((t) => (
          <rect
            key={t.id}
            x={x0 + Math.max(0, t.x) * k}
            y={yFloor - (t.z + t.h) * k}
            width={Math.max(2, (Math.min(L, t.x + t.w) - Math.max(0, t.x)) * k)}
            height={Math.max(2, t.h * k)}
            fill={t.color}
            fillOpacity={t.free ? 0.7 : 0.9}
            stroke="#2c2a27"
            strokeWidth="0.6"
          >
            <title>{t.label}</title>
          </rect>
        ))}
      {plan.openings
        .filter((o) => o.wall === w.id)
        .map((o) => (
          <g key={o.id}>
            <rect
              x={x0 + (o.pos - o.w / 2) * k}
              y={yFloor - (o.sill + o.h) * k}
              width={o.w * k}
              height={o.h * k}
              fill={o.kind === "door" ? "#a9784c" : "#cfe6f0"}
              stroke="#2c2a27"
            />
            <text
              x={x0 + o.pos * k}
              y={yFloor - (o.sill + o.h / 2) * k + 3}
              fontSize="9"
              textAnchor="middle"
              fill="#2c2a27"
            >
              {fmt(o.w, unit)} x {fmt(o.h, unit)}
            </text>
          </g>
        ))}
      <line x1={x0} x2={x0 + L * k} y1={yFloor + 12} y2={yFloor + 12} stroke="#2c2a27" strokeWidth="0.8" />
      <text x={x0 + (L * k) / 2} y={yFloor + 24} fontSize="10" textAnchor="middle" fill="#2c2a27">
        {fmt(L, unit)} wide, {fmt(H, unit)} high
      </text>
    </svg>
  );
}
