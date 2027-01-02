/* global console */
// Runs after `vite build`. Writes an HTML file for every page with its own title, description,
// canonical address and structured data, plus sitemap.xml and robots.txt.
// Netlify serves a real file before the catch-all rewrite, so /about gets dist/about/index.html.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { posts } from "../src/data/blog.js";
import { site } from "../src/data/site.js";
import { staticPages, metaFor, fullTitle, absolute, businessJsonLd, postJsonLd, SITE_URL, OG_IMAGE } from "../src/data/seo.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const projects = JSON.parse(readFileSync(join(root, "src/data/projects.json"), "utf8"));
const template = readFileSync(join(dist, "index.html"), "utf8");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const jsonTag = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;

function render(meta) {
  const title = fullTitle(meta);
  const url = absolute(meta.path);
  const ld = meta.kind === "post" ? postJsonLd(meta, meta.title) : meta.path === "/" ? businessJsonLd(site) : null;

  let html = template
    .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(meta.description)}$2`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(meta.description)}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${esc(meta.description)}$2`)
    .replace("<!--jsonld-->", ld ? jsonTag(ld) : "");

  // A short plain-text version for crawlers and visitors who have JavaScript switched off.
  const links = Object.entries(staticPages)
    .map(([p, m]) => `<li><a href="${p}">${esc(m.title || "Home")}</a></li>`)
    .join("");
  const noscript = `<noscript><h1>${esc(meta.title || "Aurum Interiors")}</h1><p>${esc(meta.description)}</p><ul>${links}</ul></noscript>`;
  return html.replace('<div id="root"></div>', `<div id="root"></div>${noscript}`);
}

const routes = [
  ...Object.keys(staticPages),
  ...projects.map((p) => `/projects/${p.slug}`),
  ...posts.map((p) => `/blog/${p.slug}`),
];

const today = new Date().toISOString().slice(0, 10);
const urls = [];

for (const route of routes) {
  const meta = metaFor(route, { projects, posts });
  if (!meta) throw new Error(`No SEO details for ${route}`);
  const file = route === "/" ? join(dist, "index.html") : join(dist, route, "index.html");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, render(meta));
  urls.push(
    `  <url><loc>${absolute(meta.path)}</loc><lastmod>${meta.date || today}</lastmod><priority>${meta.priority.toFixed(1)}</priority></url>`,
  );
}

writeFileSync(
  join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
);
writeFileSync(join(dist, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);

console.log(`SEO: wrote ${routes.length} pages, sitemap.xml and robots.txt (image ${OG_IMAGE})`);
