import { Router } from "express";
import multer from "multer";
import { aiEnabled, enhanceEnquiry, summariseProject } from "./ai.js";
import { editCommands, planAiEnabled, readPlanImage } from "./planai.js";
import { chatReply } from "./chat.js";
import { readContent } from "./content.js";
import { handler, limiter } from "./http.js";
import { chatSchema, contactSchema, enhanceSchema, summarySchema } from "./schemas.js";
import { saveEnquiry } from "./store.js";
import { parseUploads, removeUploadedFiles, saveUploadedFiles } from "./uploads.js";
import { z } from "zod";

const projects = readContent("projects.json");
const summaries = new Map(); // at most one entry per project and audience
const invalid = (res, error) => res.status(400).json({ status: "invalid", errors: z.flattenError(error).fieldErrors });

export const router = Router();

router.get("/health", (_req, res) =>
  res.json({ status: "ok", ai: aiEnabled ? "on" : "off", planAi: planAiEnabled ? "on" : "off" }),
);

router.post(
  "/contact",
  limiter(8, 60),
  parseUploads,
  handler(async (req, res) => {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) return invalid(res, parsed.error);

    const { website, phone, budget, usedAiAssist, packageName, areaSqft, ...rest } = parsed.data;
    if (website) return res.status(201).json({ status: "received" }); // bots fill the hidden field; pretend it worked

    const stored = await saveUploadedFiles(req.files);
    if (!stored.ok) return res.status(400).json({ status: "invalid", errors: { files: [stored.message] } });
    try {
      await saveEnquiry({
        ...rest,
        phone: phone || undefined,
        budget: budget || undefined,
        usedAiAssist: usedAiAssist === "true",
        packageName: packageName || undefined,
        areaSqft: areaSqft === "" ? undefined : areaSqft,
        files: stored.saved,
      });
    } catch (err) {
      await removeUploadedFiles(stored.saved); // do not leave files behind for an enquiry that was not saved
      throw err;
    }
    res.status(201).json({ status: "received" });
  }),
);

router.post(
  "/ai/project-summary",
  limiter(30, 60),
  handler(async (req, res) => {
    const parsed = summarySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ status: "invalid" });
    const project = projects.find((p) => p.slug === parsed.data.slug);
    if (!project) return res.status(404).json({ status: "not_found" });

    const key = `${project.slug}:${parsed.data.audience}`;
    if (!summaries.has(key)) summaries.set(key, await summariseProject(project, parsed.data.audience));
    res.json(summaries.get(key));
  }),
);

router.post(
  "/ai/enhance-enquiry",
  limiter(20, 60),
  handler(async (req, res) => {
    const parsed = enhanceSchema.safeParse(req.body);
    if (!parsed.success) return invalid(res, parsed.error);
    res.json(await enhanceEnquiry(parsed.data));
  }),
);

router.post(
  "/chat",
  limiter(40, 60),
  handler(async (req, res) => {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success || parsed.data.messages.at(-1).role !== "user")
      return res.status(400).json({ status: "invalid" });
    res.json(await chatReply(parsed.data.messages));
  }),
);

// Reads a floor-plan picture (names and printed sizes). The picture is only forwarded to the AI provider, never stored.
const planUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 1, fields: 2 },
});
router.post(
  "/plan/read",
  limiter(10, 60),
  planUpload.single("plan"),
  handler(async (req, res) => {
    if (!planAiEnabled) return res.status(503).json({ status: "off" });
    const f = req.file;
    const b = f?.buffer;
    const mime = !b
      ? ""
      : b[0] === 0xff && b[1] === 0xd8
        ? "image/jpeg"
        : b.subarray(1, 4).toString("latin1") === "PNG"
          ? "image/png"
          : "";
    if (!mime) return res.status(400).json({ status: "invalid" });
    try {
      res.json(await readPlanImage(b, mime));
    } catch (err) {
      console.error("Plan reading failed:", err.message);
      res.status(502).json({ status: "failed" });
    }
  }),
);

router.post(
  "/plan/edit",
  limiter(30, 60),
  handler(async (req, res) => {
    if (!planAiEnabled) return res.status(503).json({ status: "off" });
    const b = req.body || {};
    const strs = (a, n, m) => (Array.isArray(a) ? a.slice(0, n).map((x) => String(x).slice(0, m)) : []);
    const message = String(b.message || "").slice(0, 400);
    if (!message.trim()) return res.status(400).json({ status: "invalid" });
    const ctx = {
      rooms: strs(b.rooms, 30, 60),
      items: strs(b.items, 80, 60),
      floors: strs(b.floors, 40, 30),
    };
    try {
      res.json(await editCommands(message, ctx));
    } catch (err) {
      console.error("Plan edit failed:", err.message);
      res.status(502).json({ status: "failed" });
    }
  }),
);
