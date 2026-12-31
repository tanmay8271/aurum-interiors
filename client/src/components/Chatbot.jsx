import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

const STORE = "aurum-chat-v1";
const GREETING = {
  role: "assistant",
  content: "Hi! I am the Aurum assistant. Ask me about packages and prices, how a project runs, or our projects.",
};
const STARTERS = [
  "What do the packages cost?",
  "What is not included?",
  "Can I upload a floor plan?",
  "How long does a project take?",
];

function load() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) || "null");
    if (Array.isArray(saved) && saved.length) return saved;
  } catch {
    /* storage unavailable */
  }
  return [GREETING];
}

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState(load);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fallback, setFallback] = useState(false);
  const logRef = useRef(null);
  const inputRef = useRef(null);
  const btnRef = useRef(null);
  const first = useRef(true);
  const [aiOff, setAiOff] = useState(false);

  // when the server says the assistant is switched off, hide the chat button instead of showing a chat that cannot answer
  useEffect(() => {
    api.health().then((h) => h?.ai === "off" && setAiOff(true));
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(msgs.slice(-30)));
    } catch {
      /* ignore */
    }
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [msgs, busy, open]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (open) inputRef.current?.focus();
    else btnRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function send(raw) {
    const content = raw.trim().slice(0, 500);
    if (!content || busy) return;
    const next = [...msgs, { role: "user", content }];
    setMsgs(next);
    setText("");
    setError("");
    setBusy(true);
    try {
      // send only the recent turns, without the greeting and without link buttons
      const history = next
        .filter((m) => m !== GREETING)
        .slice(-8)
        .map(({ role, content: c }) => ({ role, content: c }));
      const out = await api.chat(history);
      setFallback(out.source === "fallback");
      setMsgs((p) => [
        ...p,
        {
          role: "assistant",
          content: out.reply,
          action: out.action || undefined,
          steps: out.steps?.length ? out.steps : undefined,
          draft: out.draft || undefined,
          draftState: out.draft ? "pending" : undefined,
        },
      ]);
    } catch (err) {
      setError(
        err.status === 429
          ? "You have asked a lot of questions. Please try again in a little while, or use the Get your estimate form."
          : "I could not reach the server. Please try again in a moment.",
      );
    } finally {
      setBusy(false);
    }
  }

  const patch = (idx, change) => setMsgs((p) => p.map((m, i) => (i === idx ? { ...m, ...change } : m)));

  // The agent only PREPARES the request. Nothing is sent until the visitor presses the button.
  async function sendDraft(idx) {
    const d = msgs[idx].draft;
    if (!d) return;
    patch(idx, { draftState: "sending" });
    try {
      await api.sendEnquiry({ ...d, usedAiAssist: true });
      // drop personal details from the stored message once sent
      patch(idx, { draft: undefined, draftState: "sent" });
      setMsgs((p) => [
        ...p,
        {
          role: "assistant",
          content: `Done. Your estimate request has been sent and the team will reply to ${d.email}.`,
        },
      ]);
    } catch (err) {
      patch(idx, {
        draftState: "error",
        draftError:
          err.status === 429
            ? "Too many requests just now. Please try again later."
            : "It could not be sent. Please try again, or use the Get your estimate form.",
      });
    }
  }

  function reset() {
    setMsgs([GREETING]);
    setError("");
    inputRef.current?.focus();
  }

  const onlyGreeting = msgs.length === 1;
  if (aiOff) return null;

  return (
    <div className="chat">
      {open && (
        <section className="chat-panel" role="dialog" aria-label="Aurum assistant chat">
          <header className="chat-head">
            <div>
              <strong>Aurum assistant</strong>
              <span>{fallback ? "Quick answers mode" : "AI assistant"}</span>
            </div>
            <div className="chat-head-actions">
              <button type="button" onClick={reset} aria-label="Start a new chat">
                New
              </button>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close chat">
                Close
              </button>
            </div>
          </header>

          <div className="chat-log" ref={logRef} role="log" aria-live="polite" aria-label="Conversation">
            {msgs.map((m, i) => (
              <div key={i} className={`bubble bubble--${m.role}`}>
                {m.steps && (
                  <ul className="steps-used" aria-label="What the assistant did">
                    {m.steps.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                )}
                <p>{m.content}</p>
                {m.draftState && m.draftState !== "sent" && (
                  <div className="draft">
                    <strong>Review your request</strong>
                    {m.draft ? (
                      <dl>
                        <dt>Name</dt>
                        <dd>{m.draft.name}</dd>
                        <dt>Email</dt>
                        <dd>{m.draft.email}</dd>
                        {m.draft.phone && (
                          <>
                            <dt>Phone</dt>
                            <dd>{m.draft.phone}</dd>
                          </>
                        )}
                        <dt>Project</dt>
                        <dd>
                          {m.draft.projectType}
                          {m.draft.packageName ? `, ${m.draft.packageName} package` : ""}
                          {m.draft.areaSqft ? `, ${Number(m.draft.areaSqft).toLocaleString("en-IN")} sq ft` : ""}
                        </dd>
                        <dt>Message</dt>
                        <dd>{m.draft.message}</dd>
                      </dl>
                    ) : (
                      <p>This request was cancelled.</p>
                    )}
                    {m.draft && m.draftState !== "dismissed" && (
                      <div className="draft-actions">
                        <button
                          type="button"
                          className="draft-send"
                          onClick={() => sendDraft(i)}
                          disabled={m.draftState === "sending"}
                        >
                          {m.draftState === "sending" ? "Sending..." : "Send to Aurum team"}
                        </button>
                        <button
                          type="button"
                          onClick={() => patch(i, { draft: undefined, draftState: "dismissed" })}
                          disabled={m.draftState === "sending"}
                        >
                          Not now
                        </button>
                      </div>
                    )}
                    {m.draftState === "error" && (
                      <p className="chat-error" role="alert">
                        {m.draftError}
                      </p>
                    )}
                  </div>
                )}
                {m.action && (
                  <Link to={m.action.to} className="bubble-link" onClick={() => setOpen(false)}>
                    {m.action.label}
                  </Link>
                )}
              </div>
            ))}
            {busy && (
              <div className="bubble bubble--assistant" aria-label="Assistant is typing">
                <span className="dots">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            )}
            {error && (
              <p className="chat-error" role="alert">
                {error}
              </p>
            )}
            {onlyGreeting && !busy && (
              <div className="starters">
                {STARTERS.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            className="chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
          >
            <label htmlFor="chat-input" className="sr-only">
              Your question
            </label>
            <input
              id="chat-input"
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type your question"
              maxLength={500}
              autoComplete="off"
            />
            <button type="submit" disabled={busy || !text.trim()}>
              Send
            </button>
          </form>
          <p className="chat-note">Automated assistant. Prices are indicative; the studio confirms the final quote.</p>
        </section>
      )}
      <button ref={btnRef} type="button" className="chat-fab" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 4h16v12H8l-4 4z" fill="currentColor" />
        </svg>
        <span>{open ? "Hide chat" : "Ask Aurum"}</span>
      </button>
    </div>
  );
}
