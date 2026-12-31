import { useEffect } from "react";

const STARTS = [
  ["2bhk", "2 BHK home", "A ready sample with furniture. Change anything."],
  ["3bhk", "3 BHK home", "A larger sample layout."],
  ["villa", "Villa with garden", "House plus lawn, pool, patio and driveway."],
  ["studio", "Studio flat", "One room plus a bathroom."],
  ["blank", "Draw my own", "Start from a blank plan."],
];

export default function Welcome({ onStart, onUpload, onContinue, onClose }) {
  useEffect(() => {
    const kd = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", kd);
    return () => window.removeEventListener("keydown", kd);
  }, [onClose]);

  return (
    <div className="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-h">
      <div className="welcome-box">
        <h2 id="welcome-h">Design your space</h2>
        <p className="muted">
          Pick a starting point. You can draw rooms, set exact sizes, add furniture, try colour looks and walk through
          it in 3D. When you are happy, send it to us for a proper quote.
        </p>
        <div className="starts">
          {STARTS.map(([id, title, text]) => (
            <button key={id} type="button" onClick={() => onStart(id)}>
              <strong>{title}</strong>
              <span>{text}</span>
            </button>
          ))}
          <label className="filebtn starts-up">
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onUpload} />
            <strong>Upload my floor plan</strong>
            <span>A PNG or JPG of your plan. We help you trace it.</span>
          </label>
        </div>
        <ol className="how">
          <li>Layout: walls, doors, windows.</li>
          <li>Furnish: add furniture or let us place a starter set.</li>
          <li>Style: try a look, change colours and floors.</li>
          <li>Review: see quantities, then send it to Aurum.</li>
        </ol>
        <div className="row">
          {onContinue && (
            <button type="button" onClick={onContinue}>
              Continue my last design
            </button>
          )}
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
