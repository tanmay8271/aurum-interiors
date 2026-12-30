import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageHead from "../components/PageHead.jsx";
import { packages, specRows, inclusions, exclusions, AREA } from "../data/packages.js";

const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");

export default function Pricing() {
  const [pid, setPid] = useState("premium");
  const [area, setArea] = useState(AREA.start);
  const pkg = packages.find((p) => p.id === pid);
  const safeArea = Math.min(AREA.max * 4, Math.max(0, Number(area) || 0));
  const total = pkg.rate * safeArea;
  const query = useMemo(
    () => new URLSearchParams({ package: pkg.name, area: String(safeArea || "") }).toString(),
    [pkg, safeArea],
  );

  return (
    <>
      <PageHead
        title="Pick a package, see your estimate."
        crumb="Pricing"
        lede="Four packages, priced per square foot. Choose one, enter your area, and get an indicative number in seconds."
      />

      <section className="band band--lilac" style={{ paddingTop: 40 }} aria-labelledby="config-h">
        <div className="wrap">
          <h2 id="config-h" className="sr-only">
            Package configurator
          </h2>

          <fieldset className="pkg-pick">
            <legend className="small">1. Choose a package</legend>
            <div className="pkg-grid">
              {packages.map((p) => (
                <label key={p.id} className="pkg" data-on={p.id === pid} style={{ "--pkg": p.color }}>
                  <input
                    type="radio"
                    name="package"
                    value={p.id}
                    checked={p.id === pid}
                    onChange={() => setPid(p.id)}
                  />
                  <span className="pkg-name">
                    {p.name}
                    {p.popular && <em>Popular</em>}
                  </span>
                  <span className="pkg-rate">
                    {inr(p.rate)}
                    <small>/sq ft</small>
                  </span>
                  <span className="pkg-blurb">{p.blurb}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="calc">
            <div className="calc-in">
              <label htmlFor="area" className="small">
                2. Your area (sq ft)
              </label>
              <input
                id="area"
                type="number"
                inputMode="numeric"
                min={AREA.min}
                max={AREA.max * 4}
                step={AREA.step}
                value={area}
                onChange={(e) => setArea(e.target.value)}
              />
              <input
                type="range"
                aria-label="Area slider"
                min={AREA.min}
                max={AREA.max}
                step={AREA.step}
                value={Math.min(AREA.max, Math.max(AREA.min, safeArea))}
                onChange={(e) => setArea(e.target.value)}
              />
              <p className="hint">Drag the slider or type your area.</p>
            </div>
            <div className="calc-out" aria-live="polite">
              <p className="small">Indicative estimate</p>
              <p className="calc-total">{safeArea >= 50 ? inr(total) : "Enter your area"}</p>
              <p className="hint">
                {pkg.name} at {inr(pkg.rate)} per sq ft
                {safeArea >= 50 ? ` x ${safeArea.toLocaleString("en-IN")} sq ft` : ""}. A final quote follows a site
                visit and a written scope.
              </p>
              <div className="btn-row" style={{ marginTop: 18 }}>
                <Link to={`/contact?${query}`} className="btn btn--ink">
                  Get your estimate
                </Link>
              </div>
            </div>
          </div>

          <div className="chosen">
            <h3>What is in the {pkg.name} package</h3>
            <dl className="specs">
              {specRows.map((r) => (
                <div key={r}>
                  <dt>{r}</dt>
                  <dd>{pkg.specs[r]}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="band band--paper" aria-labelledby="compare-h">
        <div className="wrap">
          <h2 id="compare-h" style={{ marginBottom: 32 }}>
            Compare all packages
          </h2>
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Package comparison table, scrolls sideways on small screens"
          >
            <table className="compare">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Feature</span>
                  </th>
                  {packages.map((p) => (
                    <th key={p.id} scope="col" data-on={p.id === pid} style={{ "--pkg": p.color }}>
                      {p.name}
                      <span>{inr(p.rate)}/sq ft</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {specRows.map((r) => (
                  <tr key={r}>
                    <th scope="row">{r}</th>
                    {packages.map((p) => (
                      <td key={p.id} data-on={p.id === pid}>
                        {p.specs[r]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="band band--mint">
        <div className="wrap split">
          <div className="feature">
            <h2>Included in every package</h2>
            <ul className="rows-lite">
              {inclusions.map(([k, v]) => (
                <li key={k}>
                  <strong>{k}.</strong> {v}
                </li>
              ))}
            </ul>
          </div>
          <div className="feature-b">
            <h2>Not included</h2>
            <ul className="ticks x" style={{ marginTop: 20 }}>
              {exclusions.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="band band--saffron">
        <div className="wrap">
          <h2 className="cta-big">Have a floor plan? Send it with your estimate request.</h2>
          <div className="btn-row" style={{ marginTop: 32 }}>
            <Link to="/contact" className="btn btn--ink">
              Get your estimate
            </Link>
            <Link to="/faq" className="btn btn--line">
              Read the FAQ
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
