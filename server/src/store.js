import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { config } from "./config.js";
import { PROJECT_TYPES } from "./constants.js";

const enquiriesFile = path.join(config.storageDir, "enquiries.jsonl");
let Enquiry = null;

const enquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 100 },
    email: { type: String, required: true, maxlength: 150 },
    phone: { type: String, maxlength: 20 },
    projectType: { type: String, required: true, enum: PROJECT_TYPES },
    budget: String,
    message: { type: String, required: true, maxlength: 2000 },
    usedAiAssist: { type: Boolean, default: false },
    packageName: String,
    areaSqft: Number,
    files: [{ storedName: String, originalName: String, mimeType: String, size: Number, _id: false }],
  },
  { timestamps: true },
);

export async function initStore() {
  await fs.mkdir(config.storageDir, { recursive: true, mode: 0o700 });
  if (!config.mongoUri) {
    console.log(`Storage: ${enquiriesFile} (set MONGODB_URI to use MongoDB)`);
    return;
  }
  mongoose.set("sanitizeFilter", true);
  mongoose.set("strictQuery", true);
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
  Enquiry = mongoose.models.Enquiry || mongoose.model("Enquiry", enquirySchema);
  console.log("Storage: MongoDB");
}

export async function saveEnquiry(data) {
  if (Enquiry) {
    const doc = await Enquiry.create(data);
    return { id: String(doc._id) };
  }
  // One JSON object per line. appendFile avoids the read-modify-write race of a single JSON array.
  const record = { id: crypto.randomUUID(), ...data, createdAt: new Date().toISOString() };
  await fs.mkdir(config.storageDir, { recursive: true, mode: 0o700 });
  await fs.appendFile(enquiriesFile, JSON.stringify(record) + "\n", { mode: 0o600 });
  return { id: record.id };
}
