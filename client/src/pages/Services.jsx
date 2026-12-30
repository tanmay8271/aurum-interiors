import { Link } from "react-router-dom";
import PageHead from "../components/PageHead.jsx";
import { useState } from "react";
import PhotoGrid from "../components/PhotoGrid.jsx";
import { services } from "../data/content.js";
import { inspiration } from "../data/inspiration.js";

export default function Services() {
  const [cat, setCat] = useState(inspiration[0].id);
  const current = inspiration.find((c) => c.id === cat);
  return (
    <>
      <PageHead
        title="Services"
        lede="Choose a full design-and-build project, design only, or a one-off consultation. Each service is scoped in writing before you commit."
      />
      <section className="band band--lilac">
        <div className="wrap">
          <ul className="rows">
            {services.map((s) => (
              <li key={s.title}>
                <h3>{s.title}</h3>
                <div className="row-body">
                  <p>{s.text}</p>
                  <ul className="ticks">
                    {s.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="band band--sky" aria-labelledby="ideas-h">
        <div className="wrap">
          <h2 id="ideas-h" style={{ marginBottom: 12 }}>
            Ideas to get you started
          </h2>
          <p className="lede" style={{ marginBottom: 28 }}>
            Browse photos of kitchens, living rooms, wardrobes and ceilings for inspiration, then tell us what you like.
          </p>
          <div className="chips" role="group" aria-label="Choose a room type">
            {inspiration.map((c) => (
              <button
                key={c.id}
                type="button"
                className="chip"
                aria-pressed={c.id === cat}
                onClick={() => setCat(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
          <PhotoGrid
            key={cat}
            items={current.photos}
            label={current.label}
            credit="Inspiration photos: free stock photos from Pexels. They show ideas and are not Aurum projects."
          />
        </div>
      </section>
      <section className="band band--coral">
        <div className="wrap">
          <h2 className="cta-big">Not sure which service you need?</h2>
          <div className="btn-row" style={{ marginTop: 32 }}>
            <Link to="/contact" className="btn btn--ink">
              Ask us
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
