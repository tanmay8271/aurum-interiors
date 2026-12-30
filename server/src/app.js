import express from "express";
import cors from "cors";
import helmet from "helmet";
import { config } from "./config.js";
import { HttpError, errorHandler, limiter, notFound } from "./http.js";
import { router } from "./routes.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1); // one proxy hop (Render) so rate limits see the visitor's address
  app.disable("x-powered-by");

  app.use(
    helmet({
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      referrerPolicy: { policy: "no-referrer" },
    }),
  );
  app.use(
    cors({
      origin(origin, done) {
        // Requests without an Origin header (health checks, curl) are not browser cross-site calls.
        if (!origin || config.allowedOrigins.includes(origin)) return done(null, true);
        done(new HttpError(403, "Origin not allowed"));
      },
      methods: ["GET", "POST", "OPTIONS"],
      maxAge: 600,
    }),
  );
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use("/api", limiter(300, 15));
  app.use(express.json({ limit: "16kb", strict: true }));
  app.use("/api", router);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
