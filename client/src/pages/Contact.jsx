import { useSearchParams } from "react-router-dom";
import PageHead from "../components/PageHead.jsx";
import ContactForm from "../components/ContactForm.jsx";
import { site } from "../data/site.js";

export default function Contact() {
  const [params] = useSearchParams();
  return (
    <>
      <PageHead
        title="Get your estimate"
        crumb="Get your estimate"
        lede="Tell us about your space and attach a floor plan or photos if you have them."
      />
      <section className="band band--blush" style={{ paddingTop: 24 }}>
        <div className="wrap contact-grid">
          <aside
            className="contact-side band--teal"
            style={{
              padding: "clamp(24px, 3.4vw, 44px)",
              borderRadius: "999px 999px 24px 24px / 220px 220px 24px 24px",
              paddingTop: "clamp(72px, 9vw, 120px)",
            }}
          >
            <h2 style={{ fontSize: "clamp(1.7rem, 3vw, 2.4rem)" }}>What happens next</h2>
            <ul className="ticks" style={{ marginTop: 20 }}>
              <li>We read your request and any files you attach.</li>
              <li>We call you or arrange a visit to the space.</li>
              <li>You receive a written scope and a firm estimate.</li>
            </ul>
            <dl>
              <dt>Studio</dt>
              <dd>{site.city}</dd>
              {site.email && (
                <>
                  <dt>Email</dt>
                  <dd>{site.email}</dd>
                </>
              )}
              {site.phone && (
                <>
                  <dt>Phone</dt>
                  <dd>{site.phone}</dd>
                </>
              )}
              {site.website && (
                <>
                  <dt>Website</dt>
                  <dd>{site.website}</dd>
                </>
              )}
              {site.instagram && (
                <>
                  <dt>Instagram</dt>
                  <dd>
                    <a href={site.instagram} target="_blank" rel="noopener noreferrer">
                      aurum_interiors_hyd
                    </a>
                  </dd>
                </>
              )}
            </dl>
          </aside>
          <div className="contact-form">
            <ContactForm
              key={params.toString()}
              initialPackage={params.get("package") || ""}
              initialArea={params.get("area") || ""}
            />
          </div>
        </div>
      </section>
    </>
  );
}
