// Optional: improves the saved project photos (run AFTER download-photos.mjs).
//   cd scripts && npm install      (one time: installs "sharp", an image library)
//   node enhance-photos.mjs        (run from the scripts folder)
// For each local photo in client/public/photos it: fixes rotation, evens out brightness (auto-levels),
// adds a touch of colour and sharpness, limits the size to 1600 px wide/tall and saves a smaller WebP.
// The originals are kept in client/public/photos-original so nothing is lost. Then update projects.json paths.
import sharp from "sharp";
import fs from "node:fs/promises";
import path from "node:path";

const root = path.resolve(process.env.SITE_ROOT || "..");
const photos = path.join(root, "client/public/photos");
const backup = path.join(root, "client/public/photos-original");
const jsonFile = path.join(root, "client/src/data/projects.json");

async function* walk(dir) {
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (/\.(jpe?g|png|webp)$/i.test(e.name)) yield p;
  }
}

const projects = JSON.parse(await fs.readFile(jsonFile, "utf8"));
const renamed = new Map(); // old relative src -> new relative src
let n = 0;

for await (const file of walk(photos)) {
  const rel = path.relative(path.join(root, "client/public"), file).split(path.sep).join("/");
  const outRel = rel.replace(/\.[a-z]+$/i, ".webp");
  const outFile = path.join(root, "client/public", outRel);
  const backupFile = path.join(backup, path.relative(photos, file));
  await fs.mkdir(path.dirname(backupFile), { recursive: true });
  await fs.copyFile(file, backupFile);
  const buf = await sharp(file)
    .rotate()                                   // respect the phone's rotation
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .normalise({ lower: 1, upper: 99 })         // auto-levels: lifts dull, dark photos
    .modulate({ brightness: 1.03, saturation: 1.08 })
    .sharpen({ sigma: 0.8 })
    .webp({ quality: 82 })
    .toBuffer();
  await fs.writeFile(outFile, buf);
  if (outFile !== file) await fs.unlink(file);
  renamed.set(rel, outRel);
  n++;
  console.log("enhanced", outRel);
}

for (const p of projects) for (const im of p.images || []) if (renamed.has(im.src)) im.src = renamed.get(im.src);
await fs.writeFile(jsonFile, JSON.stringify(projects, null, 2) + "\n");
console.log(`\n${n} photo(s) enhanced. Originals are in client/public/photos-original. Now run: node sync-projects.mjs (from the main folder).`);
