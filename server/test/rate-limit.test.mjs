import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { enquiryForm, startServer } from "./helpers.mjs";

let server;
before(async () => {
  server = await startServer();
});
after(() => server.close());

test("the enquiry form is limited per visitor and says when to retry", async () => {
  const statuses = [];
  let last;
  for (let i = 0; i < 10; i++) {
    last = await fetch(server.base + "/api/contact", { method: "POST", body: enquiryForm({ email: "bad" }) });
    statuses.push(last.status);
  }
  assert.deepEqual(statuses.slice(0, 8), Array(8).fill(400));
  assert.equal(statuses[8], 429);
  assert.ok(last.headers.get("ratelimit") || last.headers.get("retry-after"));
});
