import { useCallback, useEffect, useRef, useState } from "react";
import Photo from "./Photo.jsx";

// A grid of photos. Clicking one opens a viewer with arrows, keyboard keys (Esc, left, right) and captions.
export default function PhotoGrid({ items, label = "Photo gallery", credit }) {
  const [failed, setFailed] = useState(() => new Set());
  const [open, setOpen] = useState(-1);
  const opener = useRef(null);
  const shown = items.filter((it) => !failed.has(it.src));
  const markFailed = (src) => setFailed((p) => new Set(p).add(src));
  if (!shown.length) return null;

  return (
    <>
      <ul className="gallery" aria-label={label}>
        {shown.map((im, i) => (
          <li key={im.src}>
            <button
              type="button"
              className="gallery-btn"
              aria-label={`Enlarge photo: ${im.alt || im.caption || `photo ${i + 1}`}`}
              onClick={(e) => {
                opener.current = e.currentTarget;
                setOpen(i);
              }}
            >
              <Photo src={im.src} alt={im.alt} onFail={() => markFailed(im.src)} />
            </button>
            {(im.caption || im.alt) && <p>{im.caption || im.alt}</p>}
          </li>
        ))}
      </ul>
      {credit && <p className="credit">{credit}</p>}
      {open >= 0 && (
        <Viewer
          items={shown}
          index={Math.min(open, shown.length - 1)}
          setIndex={setOpen}
          onClose={() => {
            setOpen(-1);
            opener.current?.focus();
          }}
        />
      )}
    </>
  );
}

function Viewer({ items, index, setIndex, onClose }) {
  const closeRef = useRef(null);
  const n = items.length;
  const go = useCallback((d) => setIndex((i) => (i + d + n) % n), [n, setIndex]);

  useEffect(() => {
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Tab") {
        // keep focus inside the viewer
        const f = [...document.querySelectorAll(".viewer button")];
        if (!f.length) return;
        const first = f[0],
          last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [go, onClose]);

  const cur = items[index];
  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={onClose}>
      <div className="viewer-box" onClick={(e) => e.stopPropagation()}>
        <button type="button" ref={closeRef} className="viewer-close" onClick={onClose} aria-label="Close photo viewer">
          Close
        </button>
        <div className="viewer-stage">
          <Photo key={cur.src} src={cur.src} alt={cur.alt} loading="eager" />
        </div>
        <p className="viewer-cap" aria-live="polite">
          {cur.caption || cur.alt}{" "}
          <span>
            {index + 1} / {n}
          </span>
        </p>
        {n > 1 && (
          <div className="viewer-nav">
            <button type="button" onClick={() => go(-1)} aria-label="Previous photo">
              Previous
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next photo">
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
