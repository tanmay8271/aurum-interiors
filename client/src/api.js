// All calls to the backend go through here.
const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

async function request(path, options = {}) {
  // For FormData the browser sets the multipart header itself, so only set JSON for string bodies.
  const headers = typeof options.body === "string" ? { "Content-Type": "application/json" } : {};
  let res;
  try {
    // generous limit: the free host can take about a minute to wake up
    res = await fetch(BASE + path, { headers, signal: AbortSignal.timeout(60_000), ...options });
  } catch {
    const err = new Error("The server did not respond. Please try again in a moment.");
    err.status = 0;
    throw err;
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) {
    const err = new Error(data?.message || "Request failed");
    err.status = res.status;
    err.fieldErrors = data?.errors || null;
    throw err;
  }
  return data;
}

// Shrinks the picture so the upload stays small, then asks the server (and its AI provider) to read it.
async function readPlanPicture(img) {
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
  const fd = new FormData();
  fd.append("plan", blob, "plan.jpg");
  return request("/api/plan/read", { method: "POST", body: fd });
}

export const api = {
  readPlan: readPlanPicture,
  planEdit: (body) => request("/api/plan/edit", { method: "POST", body: JSON.stringify(body) }),
  // Free hosting sleeps when idle; this quietly wakes it up when the site loads.
  wake: () => fetch(BASE + "/api/health").catch(() => {}),
  // resolves to the health JSON, or null when the server cannot be reached
  health: () =>
    fetch(BASE + "/api/health")
      .then((r) => r.json())
      .catch(() => null),
  // fields: plain object; files: array of File. Sent as multipart so files can travel with the enquiry.
  sendEnquiry: (fields, files = []) => {
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") form.append(k, String(v));
    });
    files.forEach((f) => form.append("files", f));
    return request("/api/contact", { method: "POST", body: form });
  },
  projectSummary: (slug, audience) =>
    request("/api/ai/project-summary", { method: "POST", body: JSON.stringify({ slug, audience }) }),
  chat: (messages) => request("/api/chat", { method: "POST", body: JSON.stringify({ messages }) }),
  enhanceEnquiry: (body) => request("/api/ai/enhance-enquiry", { method: "POST", body: JSON.stringify(body) }),
};
