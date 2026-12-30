import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import multer from "multer";
import { config } from "./config.js";
import { MAX_UPLOADS, MAX_UPLOAD_BYTES } from "./constants.js";

// Uploaded files live outside any public folder and are never served by this API.
export const uploadDir = path.join(config.storageDir, "uploads");

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ascii = (buf, from, to) => buf.subarray(from, to).toString("latin1");

// Type is decided from the file's first bytes, never from the name or the browser's claim.
const FORMATS = [
  { ext: "pdf", mime: "application/pdf", matches: (b) => ascii(b, 0, 5) === "%PDF-" },
  { ext: "png", mime: "image/png", matches: (b) => b.subarray(0, 8).equals(PNG) },
  { ext: "jpg", mime: "image/jpeg", matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: "webp", mime: "image/webp", matches: (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP" },
];

const parser = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: MAX_UPLOADS,
    fields: 20,
    fieldSize: 20 * 1024,
    fieldNameSize: 50,
    parts: 30,
    headerPairs: 40,
  },
});

const UPLOAD_ERRORS = {
  LIMIT_FILE_SIZE: "Each file must be 5 MB or smaller.",
  LIMIT_FILE_COUNT: `You can attach up to ${MAX_UPLOADS} files.`,
  LIMIT_UNEXPECTED_FILE: `You can attach up to ${MAX_UPLOADS} files.`,
};

export function parseUploads(req, res, next) {
  parser.array("files", MAX_UPLOADS)(req, res, (err) => {
    if (!err) return next();
    const message = UPLOAD_ERRORS[err.code] || "The attached files could not be read.";
    res.status(400).json({ status: "invalid", errors: { files: [message] } });
  });
}

export async function saveUploadedFiles(files = []) {
  const accepted = [];
  for (const file of files) {
    const format = file.size > 0 && FORMATS.find((f) => f.matches(file.buffer));
    if (!format) return { ok: false, message: "Only PDF, JPG, PNG or WebP files can be attached." };
    accepted.push({ file, format });
  }
  if (!accepted.length) return { ok: true, saved: [] };

  await fs.mkdir(uploadDir, { recursive: true, mode: 0o700 });
  const saved = [];
  try {
    for (const { file, format } of accepted) {
      const storedName = `${crypto.randomBytes(16).toString("hex")}.${format.ext}`;
      await fs.writeFile(path.join(uploadDir, storedName), file.buffer, { flag: "wx", mode: 0o600 });
      const originalName = path
        .basename(String(file.originalname || "file"))
        .replace(/[^\w.\- ]/g, "_")
        .slice(0, 80);
      saved.push({ storedName, originalName, mimeType: format.mime, size: file.size });
    }
  } catch (err) {
    await removeUploadedFiles(saved);
    throw err;
  }
  return { ok: true, saved };
}

export async function removeUploadedFiles(saved) {
  await Promise.all(saved.map((f) => fs.rm(path.join(uploadDir, f.storedName), { force: true })));
}
