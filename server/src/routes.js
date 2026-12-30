import { Router } from "express";
import { aiEnabled, enhanceEnquiry, summariseProject } from "./ai.js";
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

router.get("/health", (_req, res) => res.json({ status: "ok", ai: aiEnabled ? "on" : "off" }));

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
