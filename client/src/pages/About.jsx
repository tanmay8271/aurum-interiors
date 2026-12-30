import { Link } from "react-router-dom";
import PageHead from "../components/PageHead.jsx";
import Room from "../components/Room.jsx";
import Photo from "../components/Photo.jsx";
import { palettes, strengths } from "../data/content.js";

export default function About() {
  return (
    <>
      <PageHead
        title="Interiors that reflect how you live."
        crumb="About"
        lede="Aurum Interior India designs and executes modern, functional and elegant interiors for homes, apartments and commercial spaces."
      />
      <section className="band">
        <div className="wrap split">
          <div className="feature" style={{ maxWidth: 360 }}>
            <div className="tile-photo">
              <Photo
                src="photos/ai-living-room.jpg"
                alt="AI-generated concept image of a modern living room"
                loading="eager"
                fallback={<Room palette={palettes[3]} variant="bedroom" label="An illustrated bedroom" />}
              />
            </div>
          </div>
          <div className="feature-b stack">
            <h2>15+ years, from concept to execution.</h2>
            <p>
              We take your project from the first idea to final execution. Premium materials and careful craftsmanship
              go into every space, and flexible packages from standard to luxury let you choose what fits your taste and
              budget.
            </p>
            <p>Our aim is to create environments that people enjoy living and working in.</p>
            <div className="btn-row">
              <Link to="/process" className="link">
                See how we work
              </Link>
              <Link to="/pricing" className="link">
                See our packages
              </Link>
            </div>
          </div>
        </div>
      </section>
      <section className="band band--paper">
        <div className="wrap about-pair">
          <figure>
            <div className="wide-photo">
              <Room palette={palettes[1]} variant="living" label="An illustrated living room" />
            </div>
            <figcaption>Illustration</figcaption>
          </figure>
          <div className="stack">
            <h2>From concept to completion</h2>
            <p>
              We take your project from the first idea to final execution, with modern, functional and elegant interiors
              for homes, apartments and commercial spaces.
            </p>
          </div>
        </div>
      </section>
      <section className="band band--paper">
        <div className="wrap about-pair about-pair--flip">
          <figure>
            <div className="wide-photo">
              <Room palette={palettes[2]} variant="bedroom" label="An illustrated bedroom" />
            </div>
            <figcaption>Illustration</figcaption>
          </figure>
          <div className="stack">
            <h2>Luxury interiors crafted with precision and elegance</h2>
            <p>Premium materials and careful craftsmanship, with flexible packages from standard to luxury.</p>
            <Link to="/pricing" className="link">
              Compare the packages
            </Link>
          </div>
        </div>
      </section>
      <section className="band">
        <div className="wrap split">
          <h2 className="feature">What sets us apart</h2>
          <ul className="ticks feature-b">
            {strengths.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
