import { useMemo, useState } from "react";
import { takeoff, priced, sqft } from "./boq.js";
import { fmtArea } from "./plan.js";

const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");

function MetaField({ label, value, onSave }) {
  const [v, setV] = useState(null);
  const done = () => {
    const t = (v ?? value).trim();
    setV(null);
    if (t !== value) onSave(t);
  };
  return (
    <label className="num">
      <span>{label}</span>
      <input
        type="text"
        maxLength={60}
        value={v ?? value}
        onChange={(e) => setV(e.target.value)}
        onBlur={done}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
    </label>
  );
}

export default function ReviewPanel({
  plan,
  studio,
  unit,
  total,
  packages,
  pkgId,
  setPkgId,
  estimate,
  rates,
  setRates,
  edit,
  options,
  actions,
}) {
  const lines = useMemo(() => takeoff(plan), [plan]);
  const rows = useMemo(() => priced(lines, rates), [lines, rates]);
  const sum = rows.reduce((s, l) => s + l.amount, 0);
  const groups = [...new Set(rows.map((l) => l.group))];
  const [optName, setOptName] = useState("");

  return (
    <>
      <details className="card" open>
        <summary>Project</summary>
        <div className="fields">
          <MetaField
            label="Project name"
            value={plan.meta?.project || ""}
            onSave={(t) =>
              edit((p) => {
                p.meta.project = t;
              })
            }
          />
          <MetaField
            label="Client name"
            value={plan.meta?.client || ""}
            onSave={(t) =>
              edit((p) => {
                p.meta.client = t;
              })
            }
          />
          <p className="stat">
            {plan.rooms.length} room{plan.rooms.length === 1 ? "" : "s"}, <strong>{fmtArea(total, unit)}</strong>
            {unit === "m" && total > 0 && <> ({Math.round(sqft(total))} sq ft)</>},{" "}
            {plan.items.filter((i) => i.type !== "note").length} items
          </p>
        </div>
      </details>

      <details className="card" open>
        <summary>Indicative estimate</summary>
        <div className="fields">
          <label className="num">
            <span>Package</span>
            <select value={pkgId} onChange={(e) => setPkgId(e.target.value)}>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (₹{p.rate.toLocaleString("en-IN")}/sq ft)
                </option>
              ))}
            </select>
          </label>
          <p className="est">{inr(estimate)}</p>
          <p className="muted">
            Floor area times the package rate per square foot. A final quote follows a site visit and a written scope.
          </p>
        </div>
      </details>

      <details className="card" open={studio}>
        <summary>Quantities{studio ? " and rates" : ""}</summary>
        <div className="fields">
          {rows.length === 0 && <p className="muted">Nothing to measure yet.</p>}
          {groups.map((g) => (
            <div key={g}>
              <p className="grp">{g}</p>
              <table className="boq">
                <tbody>
                  {rows
                    .filter((l) => l.group === g)
                    .map((l) => (
                      <tr key={l.key}>
                        <td>{l.name}</td>
                        <td className="r">
                          {l.qty.toLocaleString("en-IN")} <small>{l.unit}</small>
                        </td>
                        {studio && (
                          <>
                            <td>
                              <input
                                type="number"
                                min="0"
                                inputMode="decimal"
                                aria-label={`Rate for ${l.name}`}
                                placeholder="rate"
                                value={rates[l.key] ?? ""}
                                onChange={(e) =>
                                  setRates({
                                    ...rates,
                                    [l.key]: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)),
                                  })
                                }
                              />
                            </td>
                            <td className="r">{l.amount ? inr(l.amount) : ""}</td>
                          </>
                        )}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ))}
          {studio && (
            <>
              <p className="est">{sum ? inr(sum) : "Enter rates to see a total"}</p>
              <p className="muted">
                Rates are your own price list and stay in this browser. Nothing is filled in for you. Quantities are
                measured from the drawing and rounded.
              </p>
              <button type="button" onClick={() => actions.csv(rows)}>
                Download quantities (CSV)
              </button>
            </>
          )}
        </div>
      </details>

      <details className="card" open={studio}>
        <summary>Design options</summary>
        <div className="fields">
          <p className="muted">
            Keep several versions of this design, for example a warm one and a modern one, and switch between them.
          </p>
          {options.list.map((o) => (
            <div key={o.id} className="opt">
              <span>
                <strong>{o.name}</strong>
                <small>
                  {o.rooms} rooms, {o.items} items
                </small>
              </span>
              <button type="button" onClick={() => options.open(o.id)}>
                Open
              </button>
              <button
                type="button"
                onClick={() => options.update(o.id)}
                title="Replace this option with what you see now"
              >
                Update
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => options.remove(o.id)}
                aria-label={`Delete ${o.name}`}
              >
                x
              </button>
            </div>
          ))}
          {options.list.length < 5 && (
            <div className="row">
              <input
                type="text"
                maxLength={24}
                placeholder="Option name"
                aria-label="Option name"
                value={optName}
                onChange={(e) => setOptName(e.target.value)}
              />
              <button
                type="button"
                onClick={() => {
                  options.add(optName.trim() || `Option ${options.list.length + 1}`);
                  setOptName("");
                }}
              >
                Save current
              </button>
            </div>
          )}
        </div>
      </details>

      <details className="card" open>
        <summary>Save, print and send</summary>
        <div className="fields">
          <button type="button" className="primary" onClick={actions.send}>
            Send this design to Aurum
          </button>
          <button type="button" onClick={actions.print}>
            Print or save as PDF
          </button>
          <button type="button" onClick={actions.link}>
            Copy share link
          </button>
          <button type="button" onClick={actions.picture}>
            Download 3D picture
          </button>
          <button type="button" onClick={actions.svg}>
            Download plan (SVG)
          </button>
          <button type="button" onClick={actions.save}>
            Save layout file
          </button>
          <label className="filebtn">
            <input type="file" accept="application/json,.json" onChange={actions.open} /> Open a saved layout
          </label>
          <p className="muted">Your work is also kept in this browser automatically.</p>
        </div>
      </details>
    </>
  );
}
