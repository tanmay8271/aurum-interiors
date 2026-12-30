import { useEffect, useRef, useState } from "react";
import { reviews } from "../data/content.js";

const DELAY = 6500;
const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Client feedback that slides across on its own. Pauses on hover, focus, a hidden tab, or the Pause button.
// With "reduce motion" switched on in the visitor's system it starts paused and only moves when they ask.
export default function ReviewsSlider() {
  const n = reviews.length;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(reduced);
  const [hold, setHold] = useState(false); // hover or focus inside
  const startX = useRef(null);
  const playing = !paused && !hold;

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      if (!document.hidden) setI((x) => (x + 1) % n);
    }, DELAY);
    return () => clearInterval(t);
  }, [playing, n, i]);

  const go = (d) => setI((x) => (x + d + n) % n);

  if (n === 0) return null;
  const onKey = (e) => {
    if (e.key === "ArrowRight") go(1);
    if (e.key === "ArrowLeft") go(-1);
  };

  return (
    <section
      className="band band--plum rv"
      aria-roledescription="carousel"
      aria-label="Client feedback"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHold(false);
      }}
      onKeyDown={onKey}
    >
      <div className="wrap">
        <p className="small rv-kicker">What our clients say</p>
        <div
          className="rv-viewport"
          aria-live={playing ? "off" : "polite"}
          onPointerDown={(e) => {
            startX.current = e.clientX;
          }}
          onPointerUp={(e) => {
            if (startX.current !== null) {
              const d = e.clientX - startX.current;
              if (Math.abs(d) > 50) go(d < 0 ? 1 : -1);
            }
            startX.current = null;
          }}
        >
          <div className="rv-track" style={{ transform: `translateX(-${i * 100}%)` }}>
            {reviews.map((r, k) => (
              <figure
                key={r.name}
                className="rv-slide"
                data-active={k === i}
                role="group"
                aria-roledescription="slide"
                aria-label={`${k + 1} of ${n}`}
                aria-hidden={k !== i}
              >
                <blockquote>
                  <p className="quote-lg">{r.quote}</p>
                </blockquote>
                <figcaption>
                  <strong>{r.name}</strong>
                  <ul className="rv-chips" aria-label={`What ${r.name} liked`}>
                    {r.praise.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>

        <div className="rv-controls">
          <button type="button" onClick={() => go(-1)} aria-label="Previous review">
            &larr;
          </button>
          <ul className="rv-dots">
            {reviews.map((r, k) => (
              <li key={r.name}>
                <button
                  type="button"
                  aria-label={`Show review ${k + 1}: ${r.name}`}
                  aria-current={k === i}
                  onClick={() => setI(k)}
                />
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => go(1)} aria-label="Next review">
            &rarr;
          </button>
          <button type="button" className="rv-pause" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
            {paused ? "Play" : "Pause"}
          </button>
        </div>
        <div className="rv-progress" aria-hidden="true">
          <i key={i} style={{ animationDuration: `${DELAY}ms`, animationPlayState: playing ? "running" : "paused" }} />
        </div>
      </div>
    </section>
  );
}
