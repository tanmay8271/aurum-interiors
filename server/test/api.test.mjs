import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { PNG, enquiryForm, savedEnquiries, startServer, uploadedFiles } from "./helpers.mjs";

let server;
before(async () => {
  server = await startServer();
});
after(() => server.close());

const post = (path, body, headers = {}) => fetch(server.base + path, { method: "POST", body, headers });
const json = (path, payload) => post(path, JSON.stringify(payload), { "Content-Type": "application/json" });

test("health check works and does not reveal the framework", async () => {
  const res = await fetch(server.base + "/api/health");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-powered-by"), null);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.match(res.headers.get("content-security-policy"), /default-src 'none'/);
});

test("CORS: the website origin is allowed, others are refused", async () => {
  const ok = await fetch(server.base + "/api/health", { headers: { Origin: "https://site.example" } });
  assert.equal(ok.headers.get("access-control-allow-origin"), "https://site.example");
  const bad = await fetch(server.base + "/api/health", { headers: { Origin: "https://evil.example" } });
  assert.equal(bad.status, 403);
  assert.equal(bad.headers.get("access-control-allow-origin"), null);
});

test("malformed and oversized JSON get 400 and 413, not 500", async () => {
  const headers = { "Content-Type": "application/json" };
  assert.equal((await post("/api/chat", "{not json", headers)).status, 400);
  assert.equal((await post("/api/chat", JSON.stringify({ messages: "x".repeat(20000) }), headers)).status, 413);
});

test("unknown routes return JSON 404", async () => {
  const res = await fetch(server.base + "/api/nope");
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { status: "not_found" });
});

test("contact: a valid enquiry is stored with a normalised email", async () => {
  const before = savedEnquiries().length;
  const res = await post("/api/contact", enquiryForm({ areaSqft: "1200", packageName: "Premium" }));
  assert.equal(res.status, 201);
  const all = savedEnquiries();
  assert.equal(all.length, before + 1);
  const last = all.at(-1);
  assert.equal(last.email, "asha@example.com");
  assert.equal(last.areaSqft, 1200);
  assert.match(last.id, /^[0-9a-f-]{36}$/);
});

test("contact: bad input is rejected with field errors and stores nothing", async () => {
  const before = savedEnquiries().length;
  const res = await post(
    "/api/contact",
    enquiryForm({ email: "not-an-email", projectType: "Spaceship", message: "short" }),
  );
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.ok(body.errors.email && body.errors.projectType && body.errors.message);
  assert.equal(savedEnquiries().length, before);
});

test("contact: the hidden honeypot field makes bots look successful but stores nothing", async () => {
  const before = savedEnquiries().length;
  const res = await post("/api/contact", enquiryForm({ website: "http://spam.example" }));
  assert.equal(res.status, 201);
  assert.equal(savedEnquiries().length, before);
});

test("uploads: real images are kept under random names, original names are cleaned", async () => {
  const res = await post("/api/contact", enquiryForm({}, [{ data: PNG, name: "../../etc/passwd plan.png" }]));
  assert.equal(res.status, 201);
  const file = savedEnquiries().at(-1).files[0];
  assert.match(file.storedName, /^[0-9a-f]{32}\.png$/);
  assert.equal(file.mimeType, "image/png");
  assert.ok(!file.originalName.includes("/") && !file.originalName.includes(".."));
  assert.ok(uploadedFiles().includes(file.storedName));
});

test("uploads: a file is judged by its contents, not its name", async () => {
  const before = uploadedFiles().length;
  const res = await post(
    "/api/contact",
    enquiryForm({}, [{ data: Buffer.from("<script>alert(1)</script>"), name: "plan.png" }]),
  );
  assert.equal(res.status, 400);
  assert.equal(uploadedFiles().length, before);
});

test("uploads: one bad file means nothing is saved", async () => {
  const before = uploadedFiles().length;
  const res = await post(
    "/api/contact",
    enquiryForm({}, [
      { data: PNG, name: "ok.png" },
      { data: Buffer.from("MZ......"), name: "tool.png" },
    ]),
  );
  assert.equal(res.status, 400);
  assert.equal(uploadedFiles().length, before);
});

test("uploads: limits on count and size", async () => {
  const four = [1, 2, 3, 4].map((n) => ({ data: PNG, name: `f${n}.png` }));
  assert.equal((await post("/api/contact", enquiryForm({}, four))).status, 400);
  const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
  assert.equal((await post("/api/contact", enquiryForm({}, [{ data: big, name: "big.png" }]))).status, 400);
});

test("JSON endpoints reject operator-style objects instead of passing them on", async () => {
  assert.equal((await json("/api/ai/project-summary", { slug: { $ne: null } })).status, 400);
  assert.equal((await json("/api/chat", { messages: [{ role: "user", content: { $gt: "" } }] })).status, 400);
});

test("project summary: unknown project is 404, known one answers from the fallback", async () => {
  assert.equal((await json("/api/ai/project-summary", { slug: "does-not-exist" })).status, 404);
  const res = await json("/api/ai/project-summary", { slug: "project-janapriya" });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).source, "fallback");
});

test("chat: validates the conversation and answers prices from the price list", async () => {
  assert.equal((await json("/api/chat", { messages: [] })).status, 400);
  assert.equal((await json("/api/chat", { messages: [{ role: "assistant", content: "Hi" }] })).status, 400);
  const res = await json("/api/chat", { messages: [{ role: "user", content: "premium price for 1000 sq ft" }] });
  assert.equal(res.status, 200);
  assert.match((await res.json()).reply, /₹/);
});
