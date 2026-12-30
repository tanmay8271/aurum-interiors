import { z } from "zod";
import { BUDGETS, PACKAGES, PROJECT_TYPES } from "./constants.js";

const optionalEnum = (values) => z.enum(values).optional().or(z.literal(""));

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().pipe(z.email().max(150)),
  phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^[0-9+()\-\s]*$/, "Only digits and + - ( )")
    .optional(),
  projectType: z.enum(PROJECT_TYPES),
  budget: optionalEnum(BUDGETS),
  message: z.string().trim().min(10).max(2000),
  // multipart bodies arrive as text
  usedAiAssist: z.enum(["true", "false"]).optional(),
  packageName: optionalEnum(PACKAGES),
  areaSqft: z.union([z.literal(""), z.coerce.number().int().min(50).max(100000)]).optional(),
  website: z.string().max(200).optional(), // honeypot
});

export const enhanceSchema = z.object({
  projectType: z.enum(PROJECT_TYPES),
  budget: optionalEnum(BUDGETS),
  message: z.string().trim().min(10).max(1200),
});

export const chatSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(500) }))
    .min(1)
    .max(12),
});

export const summarySchema = z.object({
  slug: z.string().max(60),
  audience: z.enum(["client", "designer"]).default("client"),
});
