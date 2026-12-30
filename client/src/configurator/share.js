import { sanitizePlan } from "./plan.js";

const MAX_JSON_BYTES = 400_000; // stops a tiny link from expanding into something huge

const toB64Url = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const fromB64Url = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function pipe(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  const reader = out.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_JSON_BYTES) {
      reader.cancel();
      throw new Error("too large");
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.length;
  }
  return all;
}

export async function packPlan(plan) {
  const compact = { ...plan };
  const bytes = new TextEncoder().encode(JSON.stringify(compact));
  return toB64Url(await pipe(bytes, new CompressionStream("deflate-raw")));
}

export async function unpackPlan(token) {
  try {
    if (token.length > 20000) return null;
    const bytes = await pipe(fromB64Url(token), new DecompressionStream("deflate-raw"));
    return sanitizePlan(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}
