// Reads the printed room sizes and names from a floor plan picture (runs in the browser, nothing is uploaded).
// Returns [{ name, w, d, cx, cy }] with sizes in metres and the label centre in picture pixels.
const FT = 0.3048,
  IN = 0.0254;

// "13'9"" (or "139"", when the apostrophe was lost in the scan) -> metres
function feetInches(tok) {
  const t = tok
    .replace(/[OoQ]/g, "0")
    .replace(/[Il|]/g, "1")
    .replace(/S/g, "5")
    .replace(/[’‘`´°]/g, "'")
    .replace(/[”“″]/g, '"');
  let m = t.match(/^(\d{1,2})'(\d{1,2})?"?$/);
  if (m) return +m[1] * FT + (+m[2] || 0) * IN;
  m = t.match(/^(\d{2,4})"?$/);
  if (!m) return null;
  const d = m[1];
  // try splitting into feet + inches, fewest inch digits first
  for (let n = 1; n <= 2; n++) {
    if (d.length - n < 1) continue;
    const ft = +d.slice(0, d.length - n),
      inch = +d.slice(d.length - n);
    if (ft >= 3 && ft <= 40 && inch <= 11) return ft * FT + inch * IN;
  }
  return null;
}
const TOK = "[0-9OoSIl|'’‘`´°\"”“″]{2,7}";
// every "A x B" size in a piece of text, with its character position
export function findSizes(text) {
  const out = [];
  const ft = new RegExp(`(${TOK})\\s*[xX×*]\\s*(${TOK})`, "g");
  let m;
  while ((m = ft.exec(text))) {
    const a = feetInches(m[1]),
      b = feetInches(m[2]);
    if (a && b && a > 0.9 && b > 0.9 && a < 30 && b < 30) out.push({ w: a, d: b, at: m.index + m[0].length / 2 });
  }
  if (out.length) return out;
  const me = /(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:m|mm)?\s*[xX×*]\s*(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:m|mm)?/g;
  while ((m = me.exec(text))) {
    let a = parseFloat(m[1].replace(",", ".")),
      b = parseFloat(m[2].replace(",", "."));
    if (a > 300 && b > 300) {
      a /= 1000;
      b /= 1000;
    }
    if (a > 0.9 && b > 0.9 && a < 30 && b < 30) out.push({ w: a, d: b, at: m.index + m[0].length / 2 });
  }
  return out;
}
export const parseSize = (text) => {
  const f = findSizes(text)[0];
  return f ? [f.w, f.d] : null;
};

export async function readPlanLabels(img, wallPx = 0, given = null) {
  const { createWorker } = await import("tesseract.js");
  const base = import.meta.env.BASE_URL || "/";
  // small print needs enlarging first
  const k = Math.min(4, Math.max(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight)));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  // coarse wall mask: thick dark blocks only (text and thin door arcs drop out), then grown so door gaps close
  const S = 3,
    gw = Math.ceil(c.width / S),
    gh = Math.ceil(c.height / S);
  const wallCells = new Uint8Array(gw * gh);
  {
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const need = Math.max(4, Math.round(0.8 * S * S));
    for (let gy = 0; gy < gh; gy++)
      for (let gx = 0; gx < gw; gx++) {
        let n = 0;
        for (let yy = gy * S; yy < Math.min(c.height, gy * S + S); yy++)
          for (let xx = gx * S; xx < Math.min(c.width, gx * S + S); xx++) {
            const i = (yy * c.width + xx) * 4;
            if (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 150) n++;
          }
        wallCells[gy * gw + gx] = n >= need ? 1 : 0;
      }
  }
  const Rs = [2.2, 3, 3.8].map((m) => Math.max(2, Math.round(((wallPx > 0 ? wallPx * m : 40) * k) / S)));
  let R = Rs[0]; // gaps up to about 2R cells (a doorway) are closed
  const grow = (src) => {
    const tmp = new Uint8Array(gw * gh),
      out = new Uint8Array(gw * gh);
    for (let y = 0; y < gh; y++) {
      let last = -1e9;
      const next = new Int32Array(gw);
      let nx = 1e9;
      for (let x = gw - 1; x >= 0; x--) {
        if (src[y * gw + x]) nx = x;
        next[x] = nx;
      }
      for (let x = 0; x < gw; x++) {
        if (src[y * gw + x]) last = x;
        tmp[y * gw + x] = x - last <= R || next[x] - x <= R ? 1 : 0;
      }
    }
    for (let x = 0; x < gw; x++) {
      let last = -1e9;
      const next = new Int32Array(gh);
      let ny = 1e9;
      for (let y = gh - 1; y >= 0; y--) {
        if (tmp[y * gw + x]) ny = y;
        next[y] = ny;
      }
      for (let y = 0; y < gh; y++) {
        if (tmp[y * gw + x]) last = y;
        out[y * gw + x] = y - last <= R || next[y] - y <= R ? 1 : 0;
      }
    }
    return out;
  };
  const blockedSets = Rs.map((r) => {
    R = r;
    return { r, b: grow(wallCells) };
  });
  let blocked = blockedSets[0].b;
  // size in picture pixels of the room around a label: flood the free space, then add back the grown margin
  const roomPx = (lab) => {
    let sx = Math.round(lab.cx / S),
      sy = Math.round((lab.y0 + lab.y1) / 2 / S);
    sx = Math.min(gw - 1, Math.max(0, sx));
    sy = Math.min(gh - 1, Math.max(0, sy));
    let start = -1;
    for (let rr = 0; rr <= 8 && start < 0; rr++)
      for (let dy = -rr; dy <= rr && start < 0; dy++)
        for (let dx = -rr; dx <= rr; dx++) {
          const x = sx + dx,
            y = sy + dy;
          if (x >= 0 && y >= 0 && x < gw && y < gh && !blocked[y * gw + x]) {
            start = y * gw + x;
            break;
          }
        }
    if (start < 0) return null;
    const seen = new Uint8Array(gw * gh),
      stack = [start];
    seen[start] = 1;
    let x0 = gw,
      x1 = 0,
      y0 = gh,
      y1 = 0,
      count = 0;
    while (stack.length) {
      const p = stack.pop(),
        x = p % gw,
        y = (p / gw) | 0;
      count++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (count > gw * gh * 0.5) return null; // leaked into the whole plan
      [p - 1, p + 1, p - gw, p + gw].forEach((q, i) => {
        if (q < 0 || q >= gw * gh || seen[q] || blocked[q]) return;
        if ((i === 0 && x === 0) || (i === 1 && x === gw - 1)) return;
        seen[q] = 1;
        stack.push(q);
      });
    }
    return { w: (x1 - x0 + 1 + 2 * R) * S, h: (y1 - y0 + 1 + 2 * R) * S };
  };
  const ocrLabels = async () => {
    const worker = await createWorker("eng", 1, {
      workerPath: base + "ocr/worker.min.js",
      corePath: base + "ocr",
      langPath: base + "ocr",
      gzip: false,
      workerBlobURL: false,
    });
    let lines = [];
    try {
      const { data } = await worker.recognize(c, {}, { blocks: true });
      for (const b of data.blocks || [])
        for (const p of b.paragraphs || []) for (const l of p.lines || []) lines.push(l);
    } finally {
      await worker.terminate();
    }
    lines = lines
      .map((l) => ({
        text: (l.text || "").trim(),
        x0: l.bbox.x0,
        y0: l.bbox.y0,
        x1: l.bbox.x1,
        y1: l.bbox.y1,
        words: (l.words || []).map((w) => ({
          text: w.text,
          x0: w.bbox.x0,
          y0: w.bbox.y0,
          x1: w.bbox.x1,
          y1: w.bbox.y1,
        })),
      }))
      .filter((l) => l.text);
    const labels = [];
    for (const l of lines)
      for (const f of findSizes(l.text))
        labels.push({
          ...f,
          cx: l.x0 + (f.at / Math.max(l.text.length, 1)) * (l.x1 - l.x0),
          y0: l.y0,
          y1: l.y1,
          h: l.y1 - l.y0,
        });
    const words = lines
      .flatMap((l) => l.words)
      .filter((w) => /^[A-Z]{3,}$/.test(w.text) && !/^(floor|up|dn|down)$/i.test(w.text));
    return { labels, words };
  };
  const { labels, words } = given
    ? {
        labels: given.map((r) => ({
          name: r.name,
          w: r.w,
          d: r.d,
          cx: r.x * c.width,
          y0: r.y * c.height - 8,
          y1: r.y * c.height + 8,
          h: 16,
        })),
        words: [],
      }
    : await ocrLabels();
  const labelsOut = labels.map((lab) => {
    // room name = capital words just above the size that are closer to this size than to any other
    const mine = words
      .filter((w) => w.y1 <= lab.y0 + lab.h * 0.6 && lab.y0 - w.y1 < lab.h * 3.2)
      .filter((w) => {
        const wc = (w.x0 + w.x1) / 2;
        const nearest = labels.reduce((b, o) => (Math.abs(o.cx - wc) < Math.abs(b.cx - wc) ? o : b), lab);
        return nearest === lab && Math.abs(wc - lab.cx) < lab.h * 7;
      })
      .sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
    // metres per original-picture pixel implied by this room (printed interior size vs measured)
    const votes = [];
    let px = null;
    if (wallPx > 0)
      blockedSets.forEach((bs) => {
        R = bs.r;
        blocked = bs.b;
        const q = roomPx(lab);
        if (!q) return;
        const a = [lab.w / q.w, lab.d / q.h],
          b = [lab.d / q.w, lab.w / q.h];
        const spread = (v) => Math.abs(Math.log(v[0] / v[1]));
        const best = spread(a) <= spread(b) ? a : b;
        if (spread(best) < 0.3) {
          votes.push(Math.sqrt(best[0] * best[1]) * k);
          px = q;
        }
      });
    votes.sort((p, q) => p - q);
    const mpp = votes.length ? votes[Math.floor(votes.length / 2)] : null;
    return {
      name: lab.name != null ? lab.name : mine.map((w) => w.text).join(" "),
      w: lab.w,
      d: lab.d,
      cx: lab.cx / k,
      cy: (lab.y0 + lab.y1) / 2 / k,
      mpp,
      px: px && { w: px.w / k, h: px.h / k },
    };
  });
  const ms = labelsOut
    .map((l) => l.mpp)
    .filter(Boolean)
    .sort((p, q) => p - q);
  return {
    labels: labelsOut,
    mpp: ms.length ? (ms[Math.floor((ms.length - 1) / 2)] + ms[Math.floor(ms.length / 2)]) / 2 : null,
    votes: ms.length,
  };
}
