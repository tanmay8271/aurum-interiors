import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { peekHandoff, clearHandoff } from "../configurator/handoff.js";

const TYPES = ["Residential", "Commercial", "Hospitality", "Renovation", "Consultation"];
const BUDGETS = ["Under 10 lakh", "10 - 25 lakh", "25 - 50 lakh", "50 lakh +", "Not sure yet"];
const PACKAGES = ["Budget", "Essential", "Premium", "Signature"];
const MAX_FILES = 3;
const MAX_MB = 5;
const OK_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const EMPTY = {
  name: "",
  email: "",
  phone: "",
  projectType: "Residential",
  budget: "",
  packageName: "",
  areaSqft: "",
  message: "",
  website: "",
};
const sizeLabel = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

function validate(v) {
  const e = {};
  if (v.name.trim().length < 2) e.name = "Enter your name.";
  if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) e.email = "Enter a valid email address, like name@example.com.";
  if (v.phone && !/^[0-9+()\-\s]*$/.test(v.phone)) e.phone = "Use only digits and + - ( ).";
  if (v.areaSqft !== "" && !(Number(v.areaSqft) >= 50 && Number(v.areaSqft) <= 100000))
    e.areaSqft = "Enter an area between 50 and 100000 sq ft, or leave it empty.";
  if (v.message.trim().length < 10) e.message = "Write at least 10 characters about your space.";
  return e;
}

export default function ContactForm({ initialPackage = "", initialArea = "" }) {
  const hand = peekHandoff();
  useEffect(() => {
    if (hand) clearHandoff();
  }, []); // eslint-disable-line
  const start = {
    ...EMPTY,
    message: hand?.message || "",
    packageName: PACKAGES.includes(initialPackage) ? initialPackage : "",
    areaSqft: /^\d{2,6}$/.test(initialArea) ? initialArea : /^\d{2,6}$/.test(hand?.areaSqft || "") ? hand.areaSqft : "",
  };
  const [v, setV] = useState(start);
  const [files, setFiles] = useState(hand?.files || []);
  const fileInput = useRef(null);
  const [errors, setErrors] = useState({});
  const [submit, setSubmit] = useState({ status: "idle", error: "" });
  const [assist, setAssist] = useState({ status: "idle", data: null, error: "" });
  const [usedAssist, setUsedAssist] = useState(false);

  const set = (k) => (e) => {
    setV((p) => ({ ...p, [k]: e.target.value }));
    if (errors[k]) setErrors((p) => ({ ...p, [k]: undefined }));
  };

  function addFiles(e) {
    const picked = Array.from(e.target.files || []);
    e.target.value = ""; // lets the same file be chosen again after removing it
    const problems = [];
    const next = [...files];
    for (const f of picked) {
      if (!OK_TYPES.includes(f.type)) problems.push(`${f.name}: only PDF, JPG, PNG or WebP files can be attached.`);
      else if (f.size > MAX_MB * 1048576) problems.push(`${f.name}: files must be ${MAX_MB} MB or smaller.`);
      else if (next.length >= MAX_FILES) problems.push(`You can attach up to ${MAX_FILES} files.`);
      else if (!next.some((x) => x.name === f.name && x.size === f.size)) next.push(f);
    }
    setFiles(next);
    setErrors((p) => ({ ...p, files: problems.length ? [...new Set(problems)].join(" ") : undefined }));
  }

  const removeFile = (i) => {
    setFiles((p) => p.filter((_, k) => k !== i));
    setErrors((p) => ({ ...p, files: undefined }));
    fileInput.current?.focus();
  };

  async function polish() {
    if (v.message.trim().length < 10) {
      setErrors((p) => ({ ...p, message: "Write a few words about your space first, then we can polish it." }));
      return;
    }
    setAssist({ status: "loading", data: null, error: "" });
    try {
      const data = await api.enhanceEnquiry({ projectType: v.projectType, budget: v.budget, message: v.message });
      setAssist({ status: "done", data, error: "" });
    } catch {
      setAssist({
        status: "error",
        data: null,
        error: "We could not polish your message right now. You can still send it as written.",
      });
    }
  }

  function useSuggestion() {
    setV((p) => ({ ...p, message: assist.data.message }));
    setUsedAssist(true);
    setAssist({ status: "idle", data: null, error: "" });
  }

  async function onSubmit(e) {
    e.preventDefault();
    const found = validate(v);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(`f-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setSubmit({ status: "sending", error: "" });
    try {
      await api.sendEnquiry({ ...v, usedAiAssist: usedAssist }, files);
      setSubmit({ status: "sent", error: "" });
    } catch (err) {
      if (err.fieldErrors) {
        const mapped = {};
        Object.entries(err.fieldErrors).forEach(([k, msgs]) => (mapped[k] = msgs[0]));
        setErrors(mapped);
      }
      setSubmit({
        status: "error",
        error:
          err.status === 429
            ? "You have sent several enquiries in a short time. Please try again in an hour."
            : "We could not send your enquiry. Check your connection and try again.",
      });
    }
  }

  if (submit.status === "sent") {
    return (
      <div className="success" role="status">
        <h2>Thank you, {v.name.trim().split(" ")[0]}.</h2>
        <p>
          We have your estimate request
          {files.length ? ` and ${files.length} attached file${files.length > 1 ? "s" : ""}` : ""}, and will reply to{" "}
          {v.email.trim()} soon.
        </p>
        <button
          type="button"
          className="btn btn--ink"
          onClick={() => {
            setV(EMPTY);
            setFiles([]);
            setSubmit({ status: "idle", error: "" });
            setUsedAssist(false);
          }}
        >
          Send another request
        </button>
      </div>
    );
  }

  const field = (id, label, input, hint) => (
    <div className={`field ${id === "message" ? "field--wide" : ""}`}>
      <label htmlFor={`f-${id}`}>{label}</label>
      {input}
      {hint && <span className="hint">{hint}</span>}
      {errors[id] && (
        <span className="field-error" id={`e-${id}`}>
          {errors[id]}
        </span>
      )}
    </div>
  );
  const a11y = (id) => ({
    id: `f-${id}`,
    "aria-invalid": errors[id] ? "true" : undefined,
    "aria-describedby": errors[id] ? `e-${id}` : undefined,
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="form-grid">
        {field(
          "name",
          "Your name",
          <input type="text" autoComplete="name" value={v.name} onChange={set("name")} {...a11y("name")} />,
        )}
        {field(
          "email",
          "Email",
          <input type="email" autoComplete="email" value={v.email} onChange={set("email")} {...a11y("email")} />,
        )}
        {field(
          "phone",
          "Phone (optional)",
          <input type="tel" autoComplete="tel" value={v.phone} onChange={set("phone")} {...a11y("phone")} />,
        )}
        {field(
          "projectType",
          "Type of project",
          <select value={v.projectType} onChange={set("projectType")} id="f-projectType">
            {TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>,
        )}
        {field(
          "budget",
          "Budget range (optional)",
          <select value={v.budget} onChange={set("budget")} id="f-budget">
            <option value="">Prefer not to say</option>
            {BUDGETS.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>,
        )}
        {field(
          "packageName",
          "Package you are considering (optional)",
          <select value={v.packageName} onChange={set("packageName")} id="f-packageName">
            <option value="">Not decided yet</option>
            {PACKAGES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>,
          <>
            See{" "}
            <Link to="/pricing" className="link">
              Pricing
            </Link>{" "}
            to compare.
          </>,
        )}
        {field(
          "areaSqft",
          "Approximate area in sq ft (optional)",
          <input
            type="number"
            inputMode="numeric"
            min="50"
            max="100000"
            value={v.areaSqft}
            onChange={set("areaSqft")}
            {...a11y("areaSqft")}
          />,
        )}
        <div className="hp" aria-hidden="true">
          <label>
            Leave this empty
            <input tabIndex={-1} autoComplete="off" value={v.website} onChange={set("website")} />
          </label>
        </div>
        {field(
          "message",
          "Tell us about your space",
          <textarea value={v.message} onChange={set("message")} {...a11y("message")} />,
          "Rooms, size, city and timing all help. Not sure how to say it? Write it roughly and use Polish my message.",
        )}
      </div>

      <div className="field field--wide upload">
        <label htmlFor="f-files">Attach a floor plan or photos (optional)</label>
        <input
          ref={fileInput}
          id="f-files"
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
          onChange={addFiles}
          aria-describedby="h-files"
          disabled={files.length >= MAX_FILES}
        />
        <span className="hint" id="h-files">
          PDF, JPG, PNG or WebP. Up to {MAX_FILES} files, {MAX_MB} MB each.
        </span>
        {errors.files && (
          <span className="field-error" role="alert">
            {errors.files}
          </span>
        )}
        {files.length > 0 && (
          <ul className="file-list" aria-label="Attached files">
            {files.map((f, i) => (
              <li key={f.name + f.size}>
                <span>
                  {f.name} <small>{sizeLabel(f.size)}</small>
                </span>
                <button
                  type="button"
                  className="file-remove"
                  onClick={() => removeFile(i)}
                  aria-label={`Remove ${f.name}`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="assist-actions">
        <button type="button" className="btn btn--line" onClick={polish} disabled={assist.status === "loading"}>
          {assist.status === "loading" ? "Polishing..." : "Polish my message with AI"}
        </button>
      </div>

      <div aria-live="polite">
        {assist.status === "error" && (
          <p className="alert" role="alert">
            {assist.error}
          </p>
        )}
        {assist.status === "done" && assist.data && (
          <div className="assist">
            <h3>Suggested message</h3>
            <p>
              <strong>Subject:</strong> {assist.data.subject}
            </p>
            <p>{assist.data.message}</p>
            <h3>Questions we may ask you</h3>
            <ul className="ticks">
              {assist.data.questions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
            <div className="assist-actions">
              <button type="button" className="btn btn--saffron" onClick={useSuggestion}>
                Use this message
              </button>
              <button
                type="button"
                className="btn btn--line"
                onClick={() => setAssist({ status: "idle", data: null, error: "" })}
              >
                Keep mine
              </button>
            </div>
            <p className="hint" style={{ marginTop: 12 }}>
              {assist.data.source === "ai"
                ? "Written by AI from what you typed. Check it before sending."
                : "Standard wording shown because the AI service is switched off right now."}
            </p>
          </div>
        )}
      </div>

      <div className="form-actions">
        <button type="submit" className="btn btn--ink" disabled={submit.status === "sending"}>
          {submit.status === "sending" ? "Sending..." : "Get your estimate"}
        </button>
        <span className="hint">We only use your details and files to reply to this request.</span>
      </div>
      {submit.status === "error" && (
        <p className="alert" role="alert">
          {submit.error}
        </p>
      )}
    </form>
  );
}
