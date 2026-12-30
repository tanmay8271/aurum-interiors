// Saves every project photo (the original full-size file when the site has one) that is still a web address (https://...) into client/public/photos/<project>/
// and rewrites client/src/data/projects.json to use the local copies.
// Run it on YOUR computer (it needs internet access), from the main folder:
//   node scripts/download-photos.mjs
// Then run:  node scripts/sync-projects.mjs
// Only use photos your company owns. Failed downloads are listed and left unchanged.
import fs from "node:fs/promises";
import path from "node:path";

const file = process.env.PROJECTS_FILE || "client/src/data/projects.json";
const outRoot = process.env.PHOTOS_DIR || "client/public/photos";
const projects = JSON.parse(await fs.readFile(file, "utf8"));
const ok = new Set(["image/jpeg", "image/png", "image/webp"]);
let done = 0, failed = 0;

for (const p of projects) {
  let n = 0;
  for (const im of p.images || []) {
    if (!/^https?:\/\//.test(im.src)) continue;
    n++;
    try {
      // WordPress keeps the original file next to its resized copies: ...-768x1024.jpeg -> ....jpeg.
      // Try the original (sharper, larger) first, then the address as written.
      const original = im.src.replace(/-\d+x\d+(\.[a-z]+)$/i, "$1");
      const tries = original !== im.src ? [original, im.src] : [im.src];
      let res, type, lastErr;
      for (const url of tries) {
        try {
          res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
          type = (res.headers.get("content-type") || "").split(";")[0];
          if (res.ok && ok.has(type)) { lastErr = null; break; }
          lastErr = new Error(`HTTP ${res.status} ${type}`);
        } catch (e) { lastErr = e; }
      }
      if (lastErr) throw lastErr;
      const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
      const rel = `photos/${p.slug}/${String(n).padStart(2, "0")}.${ext}`;
      await fs.mkdir(path.dirname(path.join(path.dirname(outRoot), rel)), { recursive: true });
      await fs.writeFile(path.join(path.dirname(outRoot), rel), Buffer.from(await res.arrayBuffer()));
      im.src = rel;
      done++;
      console.log("saved  ", rel);
    } catch (err) {
      failed++;
      console.log("FAILED ", im.src, "-", err.message);
    }
  }
}
await fs.writeFile(file, JSON.stringify(projects, null, 2) + "\n");
console.log(`\n${done} photo(s) saved, ${failed} failed. Now run: node scripts/sync-projects.mjs`);
