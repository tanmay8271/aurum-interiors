import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";
import { z } from "zod";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  ALLOWED_ORIGINS: z.string().default(""),
  MONGODB_URI: z.string().default(""),
  ANTHROPIC_API_KEY: z.string().default(""),
  ANTHROPIC_MODEL: z.string().default("claude-sonnet-5-5"),
  AI_DAILY_LIMIT: z.coerce.number().int().min(0).max(100000).default(300),
  GEMINI_API_KEY: z.string().default(""),
  PLAN_AI_PROVIDER: z.enum(["", "gemini", "anthropic"]).default(""),
  PLAN_AI_MODEL: z.string().default(""),
  PLAN_AI_DAILY_LIMIT: z.coerce.number().int().min(0).max(100000).default(0),
  STORAGE_DIR: z.string().default(""),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error(
    "Invalid environment:",
    Object.entries(z.flattenError(parsed.error).fieldErrors)
      .map(([k, v]) => `${k}: ${v}`)
      .join("; "),
  );
  process.exit(1);
}
const env = parsed.data;

const origins = env.ALLOWED_ORIGINS.split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);

if (env.NODE_ENV === "production") {
  if (!origins.length) {
    console.error("ALLOWED_ORIGINS must list the website address(es) in production.");
    process.exit(1);
  }
  if (origins.some((o) => !o.startsWith("https://"))) {
    console.error("ALLOWED_ORIGINS must use https:// in production.");
    process.exit(1);
  }
}

export const config = {
  env: env.NODE_ENV,
  isProd: env.NODE_ENV === "production",
  port: env.PORT,
  allowedOrigins:
    origins.length || env.NODE_ENV === "production" ? origins : ["http://localhost:5173", "http://127.0.0.1:5173"],
  mongoUri: env.MONGODB_URI,
  anthropicKey: env.ANTHROPIC_API_KEY,
  model: env.ANTHROPIC_MODEL,
  aiDailyLimit: env.AI_DAILY_LIMIT,
  planAi: {
    provider: env.PLAN_AI_PROVIDER || (env.GEMINI_API_KEY ? "gemini" : env.ANTHROPIC_API_KEY ? "anthropic" : ""),
    geminiKey: env.GEMINI_API_KEY,
    model: env.PLAN_AI_MODEL,
    dailyLimit: env.PLAN_AI_DAILY_LIMIT,
  },
  contentDir: path.join(root, "content"),
  storageDir: env.STORAGE_DIR ? path.resolve(env.STORAGE_DIR) : path.join(root, "storage"),
};
