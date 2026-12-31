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

export async function readPlanLabels(img, wallPx = 0) {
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
  const lum = new Uint8Array(c.width * c.height);
  {
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < lum.length; i++) lum[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  }
  const minRun = Math.max(4, 0.55 * wallPx * k);
  // distance from a point to the first wall (a long dark run) in one direction, or null when none is found
  const ray = (x, y, dx, dy) => {
    let run = 0,
      gap = 0,
      first = -1;
    const maxL = Math.max(c.width, c.height) * 0.7;
    for (let i = 1; i < maxL; i++) {
      const px = Math.round(x + dx * i),
        py = Math.round(y + dy * i);
      if (px < 0 || py < 0 || px >= c.width || py >= c.height) return null;
      if (lum[py * c.width + px] < 150) {
        if (run === 0) first = i;
        run++;
        gap = 0;
        if (run >= minRun) return first;
      } else if (++gap > 2) run = 0;
    }
    return null;
  };
  const worker = await createWorker("eng", 1, {
    workerPath: base + "ocr/worker.min.js",
    corePath: base + "ocr",
    langPath: base + "ocr",
    gzip: true,
    workerBlobURL: false,
  });
  let lines = [];
  try {
    const { data } = await worker.recognize(c, {}, { blocks: true });
    for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) lines.push(l);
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
      words: (l.words || []).map((w) => ({ text: w.text, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 })),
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
    .filter((w) => /^[A-Za-z]{3,}$/.test(w.text) && !/^(floor|up|dn|down)$/i.test(w.text));
  // room size in picture pixels, measured from the label out to the walls on all four sides
  const roomPx = (lab) => {
    const cy = (lab.y0 + lab.y1) / 2,
      med = (a) => {
        const v = a.filter((x) => x != null).sort((p, q) => p - q);
        return v.length ? v[Math.floor(v.length / 2)] : null;
      };
    const offs = [-0.9, 0, 0.9].map((f) => f * lab.h);
    const L = med(offs.map((o) => ray(lab.cx, cy + o, -1, 0))),
      R = med(offs.map((o) => ray(lab.cx, cy + o, 1, 0))),
      U = med(offs.map((o) => ray(lab.cx + o * 2, cy, 0, -1))),
      D = med(offs.map((o) => ray(lab.cx + o * 2, cy, 0, 1)));
    return L && R && U && D ? { w: L + R, h: U + D } : null;
  };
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
    let mpp = null;
    const px = wallPx > 0 ? roomPx(lab) : null;
    if (px) {
      const a = [lab.w / px.w, lab.d / px.h],
        b = [lab.d / px.w, lab.w / px.h];
      const spread = (v) => Math.abs(Math.log(v[0] / v[1]));
      const best = spread(a) <= spread(b) ? a : b;
      if (spread(best) < 0.3) mpp = Math.sqrt(best[0] * best[1]) * k;
    }
    return {
      name: mine.map((w) => w.text).join(" "),
      w: lab.w,
      d: lab.d,
      cx: lab.cx / k,
      cy: (lab.y0 + lab.y1) / 2 / k,
      mpp,
    };
  });
  const ms = labelsOut
    .map((l) => l.mpp)
    .filter(Boolean)
    .sort((p, q) => p - q);
  return { labels: labelsOut, mpp: ms.length ? ms[Math.floor(ms.length / 2)] : null, votes: ms.length };
}
