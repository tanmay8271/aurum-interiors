import { useState } from "react";
import { api } from "../api.js";

export default function AiSummary({ slug }) {
  const [audience, setAudience] = useState("client");
  const [state, setState] = useState({ status: "idle", data: null });

  async function run(nextAudience = audience) {
    setState({ status: "loading", data: null });
    try {
      const data = await api.projectSummary(slug, nextAudience);
      setState({ status: "done", data });
    } catch {
      setState({ status: "error", data: null });
    }
  }

  function pick(value) {
    setAudience(value);
    if (state.status === "done") run(value);
  }

  return (
    <div className="ai">
      <div className="ai-intro">
        <h2>Short on time? Get the summary.</h2>
        <p className="lede" style={{ marginTop: "1rem" }}>
          Our AI reads the facts of this project and explains it in a few lines, in the style that suits you.
        </p>
      </div>
      <div className="ai-main">
        <div className="segmented" role="group" aria-label="Write the summary for">
          <button type="button" aria-pressed={audience === "client"} onClick={() => pick("client")}>
            For clients
          </button>
          <button type="button" aria-pressed={audience === "designer"} onClick={() => pick("designer")}>
            For designers
          </button>
        </div>
        <div>
          <button
            type="button"
            className="btn btn--saffron"
            onClick={() => run()}
            disabled={state.status === "loading"}
          >
            {state.status === "loading"
              ? "Writing summary..."
              : state.status === "done"
                ? "Write it again"
                : "Summarise this project"}
          </button>
        </div>

        <div className="ai-out" aria-live="polite">
          {state.status === "loading" && (
            <div aria-label="Loading summary">
              <div className="skeleton" style={{ width: "70%" }} />
              <div className="skeleton" style={{ width: "95%" }} />
              <div className="skeleton" style={{ width: "85%" }} />
              <p className="ai-note">The first request can take up to a minute while the server wakes up.</p>
            </div>
          )}
          {state.status === "error" && <p>We could not load the summary. Check your connection and try again.</p>}
          {state.status === "done" && state.data && (
            <div>
              <h3>{state.data.headline}</h3>
              <p>{state.data.summary}</p>
              <ul className="ticks">
                {state.data.keyMoves.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              <p style={{ marginTop: "1rem" }}>
                <strong>Best for:</strong> {state.data.bestFor}
              </p>
              <p className="ai-note">
                {state.data.source === "ai"
                  ? "Written by AI using only the project facts on this page."
                  : "Standard summary shown because the AI service is switched off right now."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
