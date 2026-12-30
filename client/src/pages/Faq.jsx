import { Link } from "react-router-dom";
import PageHead from "../components/PageHead.jsx";
import { faqs } from "../data/content.js";

export default function Faq() {
  return (
    <>
      <PageHead
        title="Questions we hear often"
        crumb="FAQ"
        lede="Cost, timing and how we work. If your question is not here, ask us."
      />
      <section className="band band--sky">
        <div className="wrap">
          <div className="faq" style={{ maxWidth: 860 }}>
            {faqs.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <div className="answer">
                  <p>{f.a}</p>
                </div>
              </details>
            ))}
          </div>
          <p style={{ marginTop: 48 }}>
            <Link to="/contact" className="link">
              Still have a question? Contact us
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
