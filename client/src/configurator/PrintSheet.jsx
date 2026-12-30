import { createPortal } from "react-dom";
import { roomRows, takeoff, priced } from "./boq.js";
import { WALL_COLOURS } from "./plan.js";

const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");

// Printed design sheet. Hidden on screen; shown only when printing.
export default function PrintSheet({ plan, svgUrl, picUrl, estimate, pkgName, rates, studio }) {
  const rooms = roomRows(plan);
  const rows = priced(takeoff(plan), rates);
  const total = rows.reduce((s, l) => s + l.amount, 0);
  const showMoney = studio && total > 0;
  const wall = WALL_COLOURS.find(([c]) => c === plan.wallColor)?.[1] || plan.wallColor;
  const notes = plan.items.filter((i) => i.type === "note" && i.text);
  const groups = [...new Set(rows.map((l) => l.group))];
  const date = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

  return createPortal(
    <div className="print-sheet" aria-hidden="true">
      <header>
        <h1>Aurum Interiors</h1>
        <p>
          <strong>{plan.meta?.project || "Design proposal"}</strong>
          {plan.meta?.client ? ` for ${plan.meta.client}` : ""} &middot; {date}
        </p>
      </header>

      <section className="ps-two">
        {svgUrl && <img src={svgUrl} alt="Floor plan" />}
        {picUrl && <img src={picUrl} alt="3D view" />}
      </section>

      <h2>Rooms</h2>
      <table>
        <thead>
          <tr>
            <th>Room</th>
            <th>Type</th>
            <th>Area</th>
            <th>Floor</th>
            <th>Ceiling</th>
          </tr>
        </thead>
        <tbody>
          {rooms.map((r) => (
            <tr key={r.id}>
              <td>{r.name}</td>
              <td>{r.type}</td>
              <td>
                {r.area.toFixed(1)} m² ({Math.round(r.area * 10.7639)} sq ft)
              </td>
              <td>{r.floor}</td>
              <td>{r.ceiling}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Wall colour: {wall}. Wall height {plan.wallH} m.
      </p>

      <h2>Scope and quantities</h2>
      <table>
        <tbody>
          {groups.map((g) => [
            <tr key={g} className="grp">
              <th colSpan={showMoney ? 4 : 2}>{g}</th>
            </tr>,
            ...rows
              .filter((l) => l.group === g)
              .map((l) => (
                <tr key={l.key}>
                  <td>{l.name}</td>
                  <td>
                    {l.qty} {l.unit}
                  </td>
                  {showMoney && (
                    <>
                      <td>{l.rate ? inr(l.rate) : ""}</td>
                      <td>{l.amount ? inr(l.amount) : ""}</td>
                    </>
                  )}
                </tr>
              )),
          ])}
          {showMoney && (
            <tr className="grp">
              <th colSpan={3}>Total of priced lines</th>
              <th>{inr(total)}</th>
            </tr>
          )}
        </tbody>
      </table>

      {notes.length > 0 && (
        <>
          <h2>Notes</h2>
          <ul>
            {notes.map((n) => (
              <li key={n.id}>{n.text}</li>
            ))}
          </ul>
        </>
      )}

      <p className="ps-foot">
        Indicative {pkgName} package estimate: {inr(estimate)}. This is a rough guide from the floor area, not a quote.
        A final quote follows a site visit and a written scope. Furniture is shown for planning only.
      </p>
    </div>,
    document.body,
  );
}
