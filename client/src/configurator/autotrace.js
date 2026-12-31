// Beta: finds straight, thick dark lines (walls) in a floor-plan image.
// Works best on clean plans with solid black walls. Returns wall segments in metres,
// measured from the top-left corner of the image. The user always checks and edits the result.
export function autoTrace(img, mpp) {
  const maxDim = 1100;
  const f = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const W = Math.max(8, Math.round(img.naturalWidth * f)),
    H = Math.max(8, Math.round(img.naturalHeight * f));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(img, 0, 0, W, H);
  const data = ctx.getImageData(0, 0, W, H).data;
  const dark = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++)
    dark[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2] < 115 ? 1 : 0;

  const m = mpp / f; // metres per working pixel
  const tmin = Math.max(2, Math.round(0.07 / m)),
    tmax = Math.max(tmin + 2, Math.round(0.45 / m)),
    Lmin = Math.max(6, Math.round(0.6 / m));

  // bands(): wall-like horizontal strips in a mask of size w x h
  function bands(mask, w, h) {
    const thick = new Uint8Array(w * h);
    for (let x = 0; x < w; x++) {
      let y = 0;
      while (y < h) {
        if (!mask[y * w + x]) {
          y++;
          continue;
        }
        let y2 = y;
        while (y2 < h && mask[y2 * w + x]) y2++;
        if (y2 - y >= tmin && y2 - y <= tmax) for (let k = y; k < y2; k++) thick[k * w + x] = 1;
        y = y2;
      }
    }
    const done = [];
    let active = [];
    for (let y = 0; y < h; y++) {
      const runs = [];
      let x = 0;
      while (x < w) {
        if (!thick[y * w + x]) {
          x++;
          continue;
        }
        let x2 = x;
        while (x2 < w && thick[y * w + x2]) x2++;
        if (x2 - x >= Lmin) runs.push([x, x2]);
        x = x2;
      }
      const next = [];
      for (const [a, b] of runs) {
        const hitB = active.find(
          (bd) => !bd.used && Math.min(b, bd.x1) - Math.max(a, bd.x0) >= 0.6 * Math.min(b - a, bd.x1 - bd.x0),
        );
        if (hitB) {
          hitB.used = true;
          hitB.y1 = y;
          hitB.x0 = Math.min(hitB.x0, a);
          hitB.x1 = Math.max(hitB.x1, b);
          next.push(hitB);
        } else next.push({ x0: a, x1: b, y0: y, y1: y, used: true });
      }
      active.forEach((bd) => {
        if (!bd.used) done.push(bd);
        bd.used = false;
      });
      active = next.map((bd) => {
        bd.used = false;
        return bd;
      });
    }
    done.push(...active);
    return done.filter((b) => b.y1 - b.y0 + 1 >= tmin && b.y1 - b.y0 + 1 <= tmax);
  }
  const hb = bands(dark, W, H);
  const T = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) T[x * H + y] = dark[y * W + x];
  const vb = bands(T, H, W);

  const q = (v) => Math.round(v / 0.05) * 0.05;
  const hs = hb.map((b) => ({
    x0: q(b.x0 * m),
    x1: q((b.x1 + 1) * m),
    y: q(((b.y0 + b.y1 + 1) / 2) * m),
    t: (b.y1 - b.y0 + 1) * m,
  }));
  const vs = vb.map((b) => ({
    y0: q(b.x0 * m),
    y1: q((b.x1 + 1) * m),
    x: q(((b.y0 + b.y1 + 1) / 2) * m),
    t: (b.y1 - b.y0 + 1) * m,
  }));
  const tol = 0.3;
  // pull ends onto the walls they meet
  hs.forEach((h) => {
    const nearV = (x) =>
      vs
        .filter((v) => Math.abs(v.x - x) <= tol && h.y >= v.y0 - tol && h.y <= v.y1 + tol)
        .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    const a = nearV(h.x0),
      b = nearV(h.x1);
    if (a) h.x0 = a.x;
    if (b) h.x1 = b.x;
  });
  vs.forEach((v) => {
    const nearH = (y) =>
      hs
        .filter((h) => Math.abs(h.y - y) <= tol && v.x >= h.x0 - tol && v.x <= h.x1 + tol)
        .sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
    const a = nearH(v.y0),
      b = nearH(v.y1);
    if (a) v.y0 = a.y;
    if (b) v.y1 = b.y;
  });
  // Close gaps between collinear pieces: a gap is a door or window, so bridge it with a wall and record an opening.
  const walls = [],
    openings = [];
  const lines = (list, key, lo, hi, horizontal) => {
    const groups = [];
    list
      .slice()
      .sort((a, b) => a[key] - b[key])
      .forEach((seg) => {
        const g = groups.find((x) => Math.abs(x.pos - seg[key]) <= 0.12);
        if (g) g.items.push(seg);
        else groups.push({ pos: seg[key], items: [seg] });
      });
    groups.forEach((g) => {
      const items = g.items.sort((a, b) => a[lo] - b[lo]);
      const merged = [];
      items.forEach((it) => {
        const last = merged[merged.length - 1];
        if (last && it[lo] <= last[hi] + 0.45) {
          last[hi] = Math.max(last[hi], it[hi]);
          last.t = Math.max(last.t, it.t);
        } else merged.push({ lo: it[lo], hi: it[hi], t: it.t, pos: g.pos });
      });
      // normalise field names after merge
      merged.forEach((m, i) => {
        const a = horizontal ? { x: m.lo, y: g.pos } : { x: g.pos, y: m.lo },
          b = horizontal ? { x: m.hi, y: g.pos } : { x: g.pos, y: m.hi };
        if (m.hi - m.lo >= 0.5) walls.push({ a, b, t: m.t });
        const next = merged[i + 1];
        if (next) {
          const gap = next.lo - m.hi;
          if (gap >= 0.5 && gap <= 2.6) {
            const ga = horizontal ? { x: m.hi, y: g.pos } : { x: g.pos, y: m.hi },
              gb = horizontal ? { x: next.lo, y: g.pos } : { x: g.pos, y: next.lo };
            walls.push({ a: ga, b: gb, t: Math.max(m.t, next.t) });
            openings.push({
              x: (ga.x + gb.x) / 2,
              y: (ga.y + gb.y) / 2,
              w: Math.max(0.6, gap - 0.1),
              kind: gap <= 1.15 ? "door" : "window",
            });
          }
        }
      });
    });
  };
  lines(
    hs
      .map((h) => ({ lo: h.x0, hi: h.x1, pos: h.y, t: h.t, y: h.y, x0: h.x0, x1: h.x1 }))
      .map((h) => ({ ...h, a: h.x0, b: h.x1 })),
    "y",
    "x0",
    "x1",
    true,
  );
  lines(
    vs.map((v) => ({ y0: v.y0, y1: v.y1, x: v.x, t: v.t })),
    "x",
    "y0",
    "y1",
    false,
  );
  return { walls, openings };
}

// One-step version: guesses the scale from the wall thickness (typical walls are about 20 cm), then traces again at that scale.
// Returns { walls, openings, mpp, estimated }. The caller should let the person correct the scale by typing the real width.
export function autoTraceScaled(img, mpp0) {
  const first = autoTrace(img, mpp0);
  if (!first.walls.length) return { ...first, mpp: mpp0, estimated: false };
  const ws = first.walls
    .map((w) => ({ t: w.t, L: Math.hypot(w.a.x - w.b.x, w.a.y - w.b.y) }))
    .sort((a, b) => a.t - b.t);
  const total = ws.reduce((s, w) => s + w.L, 0);
  let acc = 0,
    tmed = ws[ws.length - 1].t;
  for (const w of ws) {
    acc += w.L;
    if (acc >= total / 2) {
      tmed = w.t;
      break;
    }
  }
  const k = Math.min(4, Math.max(0.25, 0.2 / Math.max(tmed, 0.02)));
  if (Math.abs(k - 1) < 0.12) return { ...first, mpp: mpp0, estimated: true, wallT: tmed };
  const mpp1 = mpp0 * k;
  const second = autoTrace(img, mpp1);
  if (second.walls.length >= first.walls.length * 0.5) return { ...second, mpp: mpp1, estimated: true, wallT: 0.2 };
  return { ...first, mpp: mpp0, estimated: true, wallT: tmed };
}
