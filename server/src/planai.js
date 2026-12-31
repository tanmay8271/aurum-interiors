import Anthropic from "@anthropic-ai/sdk";
import { config } from "./config.js";

// Reads a floor-plan picture with a vision model: room names, printed sizes (in metres) and where each label sits.
// The provider is a setting (PLAN_AI_PROVIDER), so a free Gemini key can later be swapped for an Anthropic key.
const { provider, geminiKey, model: modelOverride, dailyLimit } = config.planAi;
const hasKey =
  provider === "gemini" ? Boolean(geminiKey) : provider === "anthropic" ? Boolean(config.anthropicKey) : false;
export const planAiEnabled = hasKey && dailyLimit > 0;

let day = "";
let used = 0;
function takeBudget() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) [day, used] = [today, 0];
  if (used >= dailyLimit) throw new Error("Daily plan-reading limit reached");
  used += 1;
}

const PROMPT = `You are reading an architectural floor plan image.
List every room that has a printed label. For each room give:
- name: the printed room name, in Title Case (empty string if none is printed)
- width_m and depth_m: the printed room dimensions converted to metres (feet and inches like 13'9" x 9'1" become 4.19 and 2.77; 1 ft = 0.3048 m). Use null if no size is printed for that room.
- x and y: the centre of that room's label as a fraction of the image width and height (0 to 1).
Only report what is printed on the picture. Never guess or invent a size.
Reply with JSON only, no markdown, in exactly this shape:
{"rooms":[{"name":string,"width_m":number|null,"depth_m":number|null,"x":number,"y":number}]}`;

function extractJson(text) {
  const a = text.indexOf("{"),
    b = text.lastIndexOf("}");
  if (a < 0 || b < 0) throw new Error("No JSON in model reply");
  return JSON.parse(text.slice(a, b + 1));
}

async function viaGemini(mime, b64) {
  const model = modelOverride || "gemini-flash-latest";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mime, data: b64 } }] }],
      generationConfig: { temperature: 0, responseMimeType: "application/json" },
    }),
    signal: AbortSignal.timeout(40_000),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const data = await res.json();
  return (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
}

async function viaAnthropic(mime, b64) {
  const sdk = new Anthropic({ apiKey: config.anthropicKey, timeout: 40_000, maxRetries: 1 });
  const res = await sdk.messages.create({
    model: modelOverride || "claude-haiku-5-5",
    max_tokens: 1500,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mime, data: b64 } },
          { type: "text", text: PROMPT },
        ],
      },
    ],
  });
  return res.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");
}

const num = (v, lo, hi) => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null);

export async function readPlanImage(buffer, mime) {
  if (!planAiEnabled) throw new Error("Plan reading is off");
  takeBudget();
  const b64 = buffer.toString("base64");
  const text = provider === "gemini" ? await viaGemini(mime, b64) : await viaAnthropic(mime, b64);
  const out = extractJson(text);
  const rooms = (Array.isArray(out.rooms) ? out.rooms : []).slice(0, 40).flatMap((r) => {
    const x = num(r?.x, 0, 1),
      y = num(r?.y, 0, 1);
    if (x === null || y === null) return [];
    return [
      {
        name: String(r.name ?? "")
          .replace(/[^A-Za-z0-9 '&-]/g, "")
          .slice(0, 30),
        w: num(r.width_m, 0.8, 40),
        d: num(r.depth_m, 0.8, 40),
        x,
        y,
      },
    ];
  });
  return { rooms, source: provider };
}
