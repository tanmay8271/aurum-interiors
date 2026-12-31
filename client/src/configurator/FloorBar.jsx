import { useState } from "react";
import { MAX_FLOORS, activeFloor, addFloor, floorCount, floorName, removeFloor, switchFloor } from "./plan.js";

// Floor tabs above the plan: each floor has its own walls, rooms and furniture, stacked in the 3D view.
export default function FloorBar({ plan, edit, onChange }) {
  const [asking, setAsking] = useState(false);
  const [sure, setSure] = useState(false);
  const n = floorCount(plan),
    cur = activeFloor(plan);
  const go = (i) => {
    edit((p) => switchFloor(p, i));
    onChange?.();
    setSure(false);
  };
  const add = (copy) => {
    edit((p) => addFloor(p, copy));
    onChange?.();
    setAsking(false);
  };
  return (
    <div className="floorbar" role="group" aria-label="Floors">
      <span className="seg">
        {Array.from({ length: n }, (_, i) => (
          <button key={i} type="button" aria-pressed={i === cur} onClick={() => go(i)}>
            {floorName(i)}
          </button>
        ))}
      </span>
      {n < MAX_FLOORS && !asking && (
        <button type="button" onClick={() => setAsking(true)}>
          + Add a floor
        </button>
      )}
      {asking && (
        <span className="floorbar-ask">
          <button type="button" className="primary" onClick={() => add(true)}>
            Start from the ground walls
          </button>
          <button type="button" onClick={() => add(false)}>
            Blank floor
          </button>
          <button type="button" onClick={() => setAsking(false)}>
            Cancel
          </button>
        </span>
      )}
      {cur > 0 &&
        (sure ? (
          <button
            type="button"
            className="danger"
            onClick={() => {
              edit((p) => removeFloor(p));
              onChange?.();
              setSure(false);
            }}
          >
            Yes, delete {floorName(cur)}
          </button>
        ) : (
          <button type="button" onClick={() => setSure(true)}>
            Delete this floor
          </button>
        ))}
    </div>
  );
}
