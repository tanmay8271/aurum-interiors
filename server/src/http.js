import rateLimit from "express-rate-limit";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Express 4 does not catch rejected promises on its own.
export const handler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const limiter = (limit, windowMinutes) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { status: "error", message: "Too many requests. Please try again later." },
  });

export function notFound(_req, res) {
  res.status(404).json({ status: "not_found" });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err.type === "entity.parse.failed") return res.status(400).json({ status: "invalid" });
  if (err.type === "entity.too.large") return res.status(413).json({ status: "error", message: "Request too large." });
  if (err instanceof HttpError) return res.status(err.status).json({ status: "error", message: err.message });
  console.error(`${req.method} ${req.path} failed:`, err.stack || err.message);
  res.status(500).json({ status: "error", message: "Something went wrong." });
}
