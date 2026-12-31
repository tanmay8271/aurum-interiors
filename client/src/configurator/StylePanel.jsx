import { useMemo, useState } from "react";
import {
  ACCENTS,
  CEILINGS,
  DEFAULT_EXTERIOR,
  floorCount,
  FLOORS,
  OUTDOOR_KINDS,
  ROOFS,
  resolveExterior,
  ROOF_COLOURS,
  WALLPAPERS,
  WALL_COLOURS,
  addOutdoor,
  normalize,
} from "./plan.js";
import { ROOM_TYPES, isOutdoor } from "./catalog.js";
import { LOOKS } from "./studio.js";
import { floorThumb, paperThumb } from "./textures.js";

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
    </div>
  );
}

// A small top-down sketch of each false ceiling design.
export function CeilingIcon({ id }) {
  const glow = "#f2c94c",
    paper = "#faf8f3",
    line = "#8d8678";
  const frame = <rect x="2" y="2" width="76" height="52" fill={paper} stroke={line} strokeWidth="1.5" />;
  let body = null;
  if (id === "false")
    body = <rect x="12" y="11" width="56" height="34" fill="#efe9dc" stroke={glow} strokeWidth="2.5" />;
  else if (id === "tray")
    body = (
      <>
        <rect x="2" y="2" width="76" height="52" fill="#e8e1d2" />
        <rect x="14" y="12" width="52" height="32" fill={paper} stroke={glow} strokeWidth="2.5" />
      </>
    );
  else if (id === "double")
    body = (
      <>
        <rect x="2" y="2" width="76" height="52" fill="#ebe5d8" />
        <rect x="9" y="8" width="62" height="40" fill="#ddd5c4" stroke={line} strokeWidth="1" />
        <rect x="18" y="15" width="44" height="26" fill={paper} stroke={glow} strokeWidth="2.5" />
      </>
    );
  else if (id === "grid")
    body = (
      <g stroke={line} strokeWidth="2.5">
        {[22, 42, 62].map((x) => (
          <line key={x} x1={x} y1="2" x2={x} y2="54" />
        ))}
        {[20, 38].map((y) => (
          <line key={y} x1="2" y1={y} x2="78" y2={y} />
        ))}
      </g>
    );
  else if (id === "baton")
    body = (
      <>
        <rect x="10" y="9" width="60" height="38" fill="#ffe6a8" />
        {Array.from({ length: 11 }, (_, i) => (
          <rect key={i} x={12 + i * 5.4} y="9" width="2.6" height="38" fill="#a47a52" />
        ))}
      </>
    );
  return (
    <svg viewBox="0 0 80 56" width="100%" height="44" aria-hidden="true">
      {frame}
      {body}
    </svg>
  );
}

export default function StylePanel({ plan, edit, applyLook, note }) {
  const [roomId, setRoomId] = useState("");
  const [wallTab, setWallTab] = useState(plan.wallPaper ? "paper" : "paint");
  const rid = plan.rooms.some((r) => r.id === roomId) ? roomId : plan.rooms[0]?.id || "";
  const room = plan.rooms.find((r) => r.id === rid);
  const floorPics = useMemo(() => Object.keys(FLOORS).map((k) => [k, floorThumb(k)]), []);
  const paperPics = useMemo(
    () => Object.keys(WALLPAPERS).map((k) => [k, paperThumb(k, plan.wallColor)]),
    [plan.wallColor],
  );
  const setRoom = (fn, all) =>
    edit((p) => {
      p.rooms.forEach((r) => {
        if (all || r.id === rid) fn(r);
      });
    });
  const setColour = (c) =>
    edit((p) => {
      p.wallColor = c;
    });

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
        <summary>Walls: paint or wallpaper</summary>
        <div className="fields">
          <div className="seg" role="tablist" aria-label="Wall finish">
            <button type="button" role="tab" aria-selected={wallTab === "paint"} onClick={() => setWallTab("paint")}>
              Paint
            </button>
            <button type="button" role="tab" aria-selected={wallTab === "paper"} onClick={() => setWallTab("paper")}>
              Wallpaper
            </button>
          </div>
          {wallTab === "paper" && (
            <>
              <p className="grp">Pattern</p>
              <div className="finish-grid">
                <button
                  type="button"
                  className="finish"
                  aria-pressed={!plan.wallPaper}
                  onClick={() =>
                    edit((p) => {
                      p.wallPaper = "";
                    })
                  }
                >
                  <i className="none" />
                  <span>Plain paint</span>
                </button>
                {paperPics.map(([k, src]) => (
                  <button
                    key={k}
                    type="button"
                    className="finish"
                    aria-pressed={plan.wallPaper === k}
                    onClick={() =>
                      edit((p) => {
                        p.wallPaper = k;
                      })
                    }
                  >
                    <img src={src} alt="" width="72" height="72" />
                    <span>{WALLPAPERS[k].label}</span>
                  </button>
                ))}
              </div>
              <p className="grp">Paper colour</p>
            </>
          )}
          {wallTab === "paint" && <p className="grp">Paint colour</p>}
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
                onClick={() => setColour(c)}
              />
            ))}
            <input
              type="color"
              aria-label="Custom wall colour"
              value={plan.wallColor}
              onChange={(e) => setColour(e.target.value)}
            />
          </div>
          <p className="muted">
            {note ||
              "This applies to every wall. For an accent wall, click that wall in the plan and give it its own colour or wallpaper."}
          </p>
        </div>
      </details>

      <details className="card" open>
        <summary>False ceiling and floor finish: pick a room</summary>
        <div className="fields">
          {plan.rooms.length === 0 && <p className="muted">No rooms yet. Draw walls or a room first.</p>}
          {plan.rooms.length > 0 && (
            <div className="roomchips" role="tablist" aria-label="Room to style">
              {plan.rooms.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={r.id === rid}
                  onClick={() => setRoomId(r.id)}
                >
                  {r.name}
                </button>
              ))}
            </div>
          )}
          {room && (
            <>
              <p className="grp">Floor in {room.name}</p>
              <div className="finish-grid">
                {floorPics
                  .filter(([k]) => !!FLOORS[k].out === isOutdoor(room.type))
                  .map(([k, src]) => (
                    <button
                      key={k}
                      type="button"
                      className="finish"
                      aria-pressed={room.floor === k}
                      onClick={() => setRoom((r) => (r.floor = k), false)}
                    >
                      <img src={src} alt="" width="72" height="72" />
                      <span>{FLOORS[k].label}</span>
                    </button>
                  ))}
              </div>
              {plan.rooms.length > 1 && !isOutdoor(room.type) && (
                <button
                  type="button"
                  className="mini"
                  onClick={() => edit((p) => p.rooms.forEach((r) => !isOutdoor(r.type) && (r.floor = room.floor)))}
                >
                  Use this floor in every indoor room
                </button>
              )}
              {isOutdoor(room.type) && (
                <p className="muted">
                  Outdoor areas have no ceiling. Change the edge wall height by selecting its wall in the Layout tab.
                </p>
              )}

              {!isOutdoor(room.type) && <p className="grp">False ceiling in {room.name}</p>}
              <div className="finish-grid" hidden={isOutdoor(room.type)}>
                {Object.entries(CEILINGS).map(([k, c]) => (
                  <button
                    key={k}
                    type="button"
                    className="finish ceil"
                    title={c.note}
                    aria-pressed={(room.ceiling || "flat") === k}
                    onClick={() => setRoom((r) => (r.ceiling = k), false)}
                  >
                    <CeilingIcon id={k} />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
              {!isOutdoor(room.type) && (
                <p className="muted">
                  {CEILINGS[room.ceiling || "flat"]?.note}. Square and rectangular rooms get the full designs; other
                  shapes use the floating panel. Walk through the room in 3D to see it.
                </p>
              )}
              {plan.rooms.length > 1 && !isOutdoor(room.type) && (
                <button type="button" className="mini" onClick={() => setRoom((r) => (r.ceiling = room.ceiling), true)}>
                  Use this ceiling in every room
                </button>
              )}
            </>
          )}
        </div>
      </details>

      <details className="card">
        <summary>House exterior: storeys, roof, balcony</summary>
        <div className="fields">
          <p className="muted">
            Builds the outside of the house from your plan: extra floors, a roof, a front balcony with porch columns and
            a cladding accent. Use the "Roof &amp; upper floor" button over the 3D view to look inside.
          </p>
          {(() => {
            const ex = { ...DEFAULT_EXTERIOR, ...(plan.exterior || {}) };
            const rx = resolveExterior(plan);
            const set = (patch) => edit((p) => (p.exterior = { ...DEFAULT_EXTERIOR, ...(p.exterior || {}), ...patch }));
            return (
              <>
                <p className="grp">Floors</p>
                {floorCount(plan) > 1 ? (
                  <p className="muted">
                    This design has {floorCount(plan)} floors that you drew yourself. Add or remove them with the floor
                    tabs above the plan.
                  </p>
                ) : (
                  <p className="muted">
                    This copies the ground floor upward. To draw a different layout on each floor, use "+ Add a floor"
                    above the plan.
                  </p>
                )}
                <span className="seg" role="group" aria-label="Number of floors" hidden={floorCount(plan) > 1}>
                  {[1, 2, 3].map((n) => (
                    <button key={n} type="button" aria-pressed={ex.storeys === n} onClick={() => set({ storeys: n })}>
                      {n === 1 ? "Ground only" : n === 2 ? "Ground + 1" : "Ground + 2"}
                    </button>
                  ))}
                </span>
                <p className="grp">Roof</p>
                <div className="finish-grid">
                  {Object.entries(ROOFS).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      className="finish"
                      aria-pressed={ex.roof === k}
                      onClick={() => set({ roof: k })}
                    >
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
                {(rx.roof === "hip" || rx.roof === "gable") && (
                  <div className="swatches-lg" role="group" aria-label="Roof colour">
                    {ROOF_COLOURS.map(([c, name]) => (
                      <button
                        key={c}
                        type="button"
                        title={name}
                        aria-label={name}
                        aria-pressed={ex.roofColor === c}
                        style={{ background: c }}
                        onClick={() => set({ roofColor: c })}
                      />
                    ))}
                  </div>
                )}
                <p className="grp">Front accent</p>
                <div className="finish-grid">
                  {Object.entries(ACCENTS).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      className="finish"
                      aria-pressed={ex.accent === k}
                      onClick={() => set({ accent: k })}
                    >
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
                <label className="chk">
                  <input type="checkbox" checked={ex.balcony} onChange={(e) => set({ balcony: e.target.checked })} />{" "}
                  Front balcony (or porch) with columns
                </label>
              </>
            );
          })()}
        </div>
      </details>

      <details className="card" open>
        <summary>Outdoor: garden, pool, patio, driveway</summary>
        <div className="fields">
          <p className="muted">
            For a villa, add the outdoor spaces here. Each one is a lawn, pool or paved area with a low edge wall. Use
            the Furnish tab for trees, plants, loungers and a car, then walk through it in 3D.
          </p>
          <div className="finish-grid">
            {Object.entries(OUTDOOR_KINDS).map(([k, o]) => (
              <button
                key={k}
                type="button"
                className="finish"
                onClick={() => {
                  edit((p) => {
                    addOutdoor(p, k);
                    normalize(p);
                  });
                  note?.(`${o.label} added. Drag it into place, or change its size in the Layout tab.`);
                }}
              >
                <span>+ {o.label}</span>
              </button>
            ))}
          </div>
        </div>
      </details>

      <details className="card">
        <summary>Rooms: name and type</summary>
        <div className="fields">
          {plan.rooms.map((r) => (
            <RoomRow key={r.id} room={r} edit={edit} />
          ))}
        </div>
      </details>
    </>
  );
}
