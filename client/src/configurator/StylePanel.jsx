import { useState } from "react";
import { FLOORS, WALL_COLOURS } from "./plan.js";
import { ROOM_TYPES } from "./catalog.js";
import { LOOKS } from "./studio.js";

function RoomRow({ room, edit }) {
  const [name, setName] = useState(null);
  const set = (fn) =>
    edit((p) => {
      const r = p.rooms.find((x) => x.id === room.id);
      if (r) fn(r);
    });
  const commitName = () => {
    const v = (name ?? room.name).trim().slice(0, 30) || room.name;
    setName(null);
    if (v !== room.name) set((r) => (r.name = v));
  };
  return (
    <div className="roomrow">
      <input
        value={name ?? room.name}
        aria-label="Room name"
        maxLength={30}
        onChange={(e) => setName(e.target.value)}
        onBlur={commitName}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      <select value={room.type} aria-label="Room type" onChange={(e) => set((r) => (r.type = e.target.value))}>
        {Object.entries(ROOM_TYPES).map(([k, t]) => (
          <option key={k} value={k}>
            {t.label}
          </option>
        ))}
      </select>
      <select value={room.floor} aria-label="Floor" onChange={(e) => set((r) => (r.floor = e.target.value))}>
        {Object.entries(FLOORS).map(([k, f]) => (
          <option key={k} value={k}>
            {f.label}
          </option>
        ))}
      </select>
      <select value={room.ceiling} aria-label="Ceiling" onChange={(e) => set((r) => (r.ceiling = e.target.value))}>
        <option value="flat">Plain ceiling</option>
        <option value="false">False ceiling</option>
      </select>
    </div>
  );
}

export default function StylePanel({ plan, edit, applyLook, note }) {
  return (
    <>
      <details className="card" open>
        <summary>Colour looks</summary>
        <div className="fields">
          <p className="muted">
            One tap sets the wall colour, floors and main furniture tones. You can change anything afterwards.
          </p>
          <div className="looks">
            {LOOKS.map((l) => (
              <button key={l.id} type="button" onClick={() => applyLook(l)} title={l.note}>
                <span className="chips">
                  {[l.wall, l.wood, l.fabric, l.paint].map((c, i) => (
                    <i key={i} style={{ background: c }} />
                  ))}
                </span>
                <strong>{l.name}</strong>
                <small>{l.note}</small>
              </button>
            ))}
          </div>
        </div>
      </details>

      <details className="card" open>
        <summary>Wall colour</summary>
        <div className="fields">
          <div className="swatches">
            {WALL_COLOURS.map(([c, n]) => (
              <button
                key={c}
                type="button"
                className="sw"
                aria-label={n}
                title={n}
                aria-pressed={plan.wallColor === c}
                style={{ background: c }}
                onClick={() =>
                  edit((p) => {
                    p.wallColor = c;
                  })
                }
              />
            ))}
            <input
              type="color"
              aria-label="Custom wall colour"
              value={plan.wallColor}
              onChange={(e) =>
                edit((p) => {
                  p.wallColor = e.target.value;
                })
              }
            />
          </div>
          <p className="muted">
            {note || "For one accent wall, select that wall in the plan and give it its own colour."}
          </p>
        </div>
      </details>

      <details className="card" open>
        <summary>Rooms: name, type, floor, ceiling</summary>
        <div className="fields">
          {plan.rooms.length === 0 && <p className="muted">No rooms yet. Draw walls or a room first.</p>}
          {plan.rooms.map((r) => (
            <RoomRow key={r.id} room={r} edit={edit} />
          ))}
        </div>
      </details>
    </>
  );
}
