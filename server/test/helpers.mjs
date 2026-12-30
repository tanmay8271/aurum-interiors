import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { once } from "node:events";

// Settings must be in place before the app code is imported.
export const storageDir = fs.mkdtempSync(path.join(os.tmpdir(), "aurum-test-"));
Object.assign(process.env, {
  NODE_ENV: "test",
  STORAGE_DIR: storageDir,
  ALLOWED_ORIGINS: "https://site.example",
  ANTHROPIC_API_KEY: "",
  MONGODB_URI: "",
});

const { createApp } = await import("../src/app.js");
const { initStore } = await import("../src/store.js");
await initStore();

export async function startServer() {
  const server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

export const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);

export function enquiryForm(overrides = {}, files = []) {
  const form = new FormData();
  const fields = {
    name: "Asha Rao",
    email: "Asha@Example.com",
    projectType: "Residential",
    message: "We want a 2BHK interior with a modular kitchen.",
    ...overrides,
  };
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  for (const f of files) form.append("files", new Blob([f.data]), f.name);
  return form;
}

export const savedEnquiries = () => {
  const file = path.join(storageDir, "enquiries.jsonl");
  return fs.existsSync(file)
    ? fs
        .readFileSync(file, "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];
};
export const uploadedFiles = () => {
  const dir = path.join(storageDir, "uploads");
  return fs.existsSync(dir) ? fs.readdirSync(dir) : [];
};
