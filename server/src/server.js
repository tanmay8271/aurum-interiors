import mongoose from "mongoose";
import { createApp } from "./app.js";
import { aiEnabled } from "./ai.js";
import { config } from "./config.js";
import { initStore } from "./store.js";

try {
  await initStore();
} catch (err) {
  console.error("Could not start storage:", err.message);
  process.exit(1);
}

const server = createApp().listen(config.port, () => {
  console.log(`API listening on :${config.port} (${config.env}, AI ${aiEnabled ? "on" : "off"})`);
});
// Close idle or slow connections instead of holding them open.
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.keepAliveTimeout = 5_000;

function shutdown(signal) {
  console.log(`${signal} received, closing`);
  server.close(async () => {
    await mongoose.disconnect().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => console.error("Unhandled rejection:", reason));
