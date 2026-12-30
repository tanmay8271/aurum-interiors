import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";

export function readContent(name) {
  return JSON.parse(fs.readFileSync(path.join(config.contentDir, name), "utf8"));
}
