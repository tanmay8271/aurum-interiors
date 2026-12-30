// The website content lives in client/src/data. The API (AI summaries + chatbot) needs the same facts.
// Run this after editing projects, packages, FAQ, services, steps, blog or site details:
//   node scripts/sync-projects.mjs
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

const root = process.cwd();
const load = (p) => import(pathToFileURL(path.join(root, p)).href);

fs.copyFileSync("client/src/data/projects.json", "server/content/projects.json");

const projects = JSON.parse(fs.readFileSync("client/src/data/projects.json", "utf8"));
const { site } = await load("client/src/data/site.js");
const { packages, inclusions, exclusions } = await load("client/src/data/packages.js");
const { services, steps, faqs } = await load("client/src/data/content.js");
const { posts } = await load("client/src/data/blog.js");

const knowledge = {
  studio: { name: site.name, city: site.city, email: site.email, phone: site.phone, website: site.website },
  packages: packages.map(({ name, rate, blurb, specs }) => ({ name, rate, blurb, specs })),
  inclusions, exclusions, services, steps, faqs,
  projects: projects.map(({ slug, title, category, location, status, tagline, highlights }) => ({ slug, title, category, location, status, tagline, highlights })),
  blog: posts.map(({ slug, title, excerpt }) => ({ slug, title, excerpt })),
};
fs.writeFileSync("server/content/knowledge.json", JSON.stringify(knowledge, null, 2));
console.log("Synced projects.json and knowledge.json to server/content.");
