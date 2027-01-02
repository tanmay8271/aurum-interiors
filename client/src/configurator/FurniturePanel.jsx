import { useState } from "react";
import { CATALOG, GROUPS, ROOM_TYPES } from "./catalog.js";

export default function FurniturePanel({ plan, studio, addItem, addNote, furnish, askEdit }) {
  const [msg, setMsg] = useState("");
  const [log, setLog] = useState([]);
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e?.preventDefault();
    const text = msg.trim();
    if (!text || busy) return;
    setBusy(true);
    setMsg("");
    const r = await askEdit(text);
    setLog((l) => [...l.slice(-3), { text, ...r }]);
    setBusy(false);
  };
  const [q, setQ] = useState("");
  const [roomId, setRoomId] = useState("");
  const [replace, setReplace] = useState(false);
  const [elec, setElec] = useState(true);
  const query = q.trim().toLowerCase();
  const rid = plan.rooms.some((r) => r.id === roomId) ? roomId : plan.rooms[0]?.id || "";
  const room = plan.rooms.find((r) => r.id === rid);

  return (
    <>
      <details className="card" open>
        <summary>Ask for a change</summary>
        <form className="fields chatedit" onSubmit={send}>
          <input
            type="text"
            value={msg}
            maxLength={300}
            onChange={(e) => setMsg(e.target.value)}
            placeholder="Add a TV unit in the hall"
            aria-label="Describe a change"
          />
          <button type="submit" className="primary" disabled={busy || !msg.trim()}>
            {busy ? "Working..." : "Apply"}
          </button>
          {log.map((m, i) => (
            <p key={i} className={m.ok ? "chatok" : "muted"}>
              <b>{m.text}</b>
              <br />
              {m.lines.join(" ")}
            </p>
          ))}
          <p className="muted">
            Try: add a sofa and a TV unit in the living room, make the bedroom wardrobe white, change the hall floor to
            marble, remove the armchair. Use Undo if it is not what you wanted.
          </p>
        </form>
      </details>

      <details className="card" open>
        <summary>Furnish a room for me</summary>
        <div className="fields">
          {plan.rooms.length === 0 ? (
            <p className="muted">Draw a room first, then we can place a starter set of furniture in it.</p>
          ) : (
            <>
              <label className="num">
                <span>Room</span>
                <select value={rid} onChange={(e) => setRoomId(e.target.value)}>
                  {plan.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({ROOM_TYPES[r.type]?.label || "Room"})
                    </option>
                  ))}
                </select>
              </label>
              {room?.type === "other" && (
                <p className="muted">Set this room's type in the Style tab so we know what to place.</p>
              )}
              <label className="chk">
                <input type="checkbox" checked={elec} onChange={(e) => setElec(e.target.checked)} /> Add lights, fan, AC
                and sockets
              </label>
              <label className="chk">
                <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Replace what
                is already in the room
              </label>
              <button
                type="button"
                className="primary"
                disabled={!room || room.type === "other"}
                onClick={() => furnish(rid, { electrical: elec, replace })}
              >
                Place a starter set
              </button>
              <button
                type="button"
                className="refresh-layout"
                disabled={!room || room.type === "other"}
                onClick={() => furnish(rid, { electrical: false, refresh: true })}
              >
                <span className="spin-icon" aria-hidden="true">
                  &#8635;
                </span>{" "}
                Refresh layout
              </button>
              <p className="muted">
                Refresh tries another arrangement of the starter furniture each time. Pieces you added yourself stay
                where they are, and Undo goes back.
              </p>
            </>
          )}
        </div>
      </details>

      <details className="card" open>
        <summary>Furniture and fittings</summary>
        <div className="fields">
          <input
            type="search"
            className="find"
            placeholder="Search, for example sofa"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search furniture"
          />
          {GROUPS.filter((g) => studio || g !== "Electrical" || query).map((g) => {
            const list = Object.entries(CATALOG).filter(
              ([, c]) => c.group === g && !c.hidden && (!query || c.label.toLowerCase().includes(query)),
            );
            if (!list.length) return null;
            return (
              <div key={g}>
                <p className="grp">{g}</p>
                <div className="furn">
                  {list.map(([k, c]) => (
                    <button key={k} type="button" onClick={() => addItem(k)} title={`Add ${c.label}`}>
                      <i className="dot" style={{ background: c.color }} />
                      <span>
                        {c.label}
                        {!c.small && (
                          <small>
                            {c.w.toFixed(1)} x {c.d.toFixed(1)} m
                          </small>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {!studio && !query && (
            <p className="muted">Switch to Studio tools (top right) for lights, fans, sockets and switches.</p>
          )}
        </div>
      </details>

      <details className="card" open>
        <summary>Notes for the designer</summary>
        <div className="fields">
          <p className="muted">
            Drop a red pin on the plan and type what you want there, for example "TV on this wall". Notes are included
            when you send the design.
          </p>
          <button type="button" onClick={addNote}>
            + Add a note pin
          </button>
        </div>
      </details>
    </>
  );
}
