import { Link } from "react-router-dom";
import ReviewsSlider from "../components/ReviewsSlider.jsx";
import ProjectTile from "../components/ProjectTile.jsx";
import { usePageTitle } from "../components/PageHead.jsx";
import projects from "../data/projects.json";
import { services, steps } from "../data/content.js";
import Photo from "../components/Photo.jsx";
import { posts, formatDate } from "../data/blog.js";
import { coverOf } from "../data/blogCovers.js";

export default function Home() {
  usePageTitle("");
  const featured = projects.slice(0, 3);
  const heroImg = featured[0].images?.[0];
  const latest = ["ksr-green-part-1-carcass-to-finish", "project-janapriya", "choosing-the-right-package"]
    .map((id) => posts.find((x) => x.slug === id))
    .filter(Boolean);

  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <h1>Designing spaces that reflect your lifestyle.</h1>
            <p className="lede">
              We create personalized interiors that match your taste, needs and daily living, making every space truly
              yours.
            </p>
            <div className="btn-row" style={{ marginTop: 32 }}>
              <Link to="/contact" className="btn btn--saffron">
                Get your estimate
              </Link>
              <Link to="/configurator" className="btn btn--line">
                Plan your space in 3D
              </Link>
            </div>
          </div>
          <figure className="hero-photo">
            <div className="ph">
              {heroImg && <Photo src={heroImg.src} alt={heroImg.alt || featured[0].title} loading="eager" />}
            </div>
            <figcaption>
              {heroImg ? "AI-generated concept image" : `${featured[0].title}, ${featured[0].location.split(",")[0]}`}
            </figcaption>
          </figure>
        </div>
      </section>

      <ReviewsSlider />

      <section className="band band--lilac">
        <div className="wrap">
          <div className="split">
            <h2 className="feature">What we design</h2>
            <div className="feature-b">
              <p className="lede">
                Modern, functional and elegant interiors for homes, apartments and commercial spaces, with 15+ years of
                experience behind them.
              </p>
              <Link to="/services" className="link">
                All services
              </Link>
            </div>
          </div>
          <ul className="rows" style={{ marginTop: 56 }}>
            {services.slice(0, 4).map((s) => (
              <li key={s.title}>
                <h3>{s.title}</h3>
                <div className="row-body">
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className="split" style={{ marginBottom: 56 }}>
            <h2 className="feature">Recent projects</h2>
            <div className="feature-b">
              <p className="lede">Open any project to see the photos and the spaces we designed.</p>
            </div>
          </div>
          <div className="tiles tiles--stagger">
            {featured.map((p) => (
              <ProjectTile key={p.slug} project={p} />
            ))}
          </div>
          <p style={{ marginTop: 56 }}>
            <Link to="/projects" className="link">
              View all projects
            </Link>
          </p>
        </div>
      </section>

      <section className="band configurator-promo">
        <div className="wrap split">
          <h2 className="feature">Walk through your plan before we build it.</h2>
          <div className="feature-b stack">
            <p className="lede" style={{ color: "rgba(243,238,229,.85)" }}>
              Draw your rooms or trace an uploaded floor plan, set every measurement, then see it in 3D and walk around
              inside it.
            </p>
            <Link to="/configurator" className="btn btn--saffron">
              Open the configurator
            </Link>
          </div>
        </div>
      </section>

      <section className="band band--sky">
        <div className="wrap">
          <div className="split" style={{ marginBottom: 56 }}>
            <h2 className="feature">How a project runs</h2>
            <p className="lede feature-b">
              Seven clear stages, so you always know what is decided and what comes next.
            </p>
          </div>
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

      <section className="band band--coral">
        <div className="wrap">
          <div className="split" style={{ marginBottom: 48 }}>
            <h2 className="feature">From the blog</h2>
            <p className="lede feature-b">Project stories, planning guides and how we work.</p>
          </div>
          <div className="posts">
            {latest.map((p) => (
              <Link key={p.slug} to={`/blog/${p.slug}`} className="post">
                {coverOf(p) && (
                  <div className="post-cover">
                    <Photo src={coverOf(p).src} alt="" />
                  </div>
                )}
                <span className="post-cat">{p.category}</span>
                <h3>{p.title}</h3>
                <p>{p.excerpt}</p>
                <span className="post-meta">{formatDate(p.date)}</span>
              </Link>
            ))}
          </div>
          <p style={{ marginTop: 40 }}>
            <Link to="/blog" className="link">
              Read the blog
            </Link>
          </p>
        </div>
      </section>

      <section className="band band--saffron">
        <div className="wrap">
          <h2 className="cta-big">Tell us about your space.</h2>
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
