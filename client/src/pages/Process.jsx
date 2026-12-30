import { Link } from "react-router-dom";
import PageHead from "../components/PageHead.jsx";
import { steps } from "../data/content.js";

export default function Process() {
  return (
    <>
      <PageHead
        title="How a project runs"
        crumb="Process"
        lede="Seven clear stages, from your first requirements to handover."
      />
      <section className="band band--mint">
        <div className="wrap">
          <ol className="steps">
            {steps.map((s) => (
              <li key={s.title}>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="band">
        <div className="wrap split">
          <h2 className="feature">What you can expect from us</h2>
          <ul className="ticks feature-b">
            <li>Residential projects typically take 4 to 8 weeks after final design approval, depending on scope</li>
            <li>You take part in decisions on materials, finishes and colours</li>
            <li>Your existing furniture and decor can be built into the design</li>
            <li>Residential and commercial projects, from standard to luxury packages</li>
          </ul>
        </div>
      </section>
      <section className="band band--saffron">
        <div className="wrap">
          <h2 className="cta-big">Ready for the first step?</h2>
          <div className="btn-row" style={{ marginTop: 32 }}>
            <Link to="/contact" className="btn btn--ink">
              Get your estimate
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
