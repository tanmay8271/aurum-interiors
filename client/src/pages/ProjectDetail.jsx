import { Link, useParams } from "react-router-dom";
import Room from "../components/Room.jsx";
import Photo from "../components/Photo.jsx";
import PhotoGrid from "../components/PhotoGrid.jsx";
import { ideasFor } from "../data/inspiration.js";
import AiSummary from "../components/AiSummary.jsx";
import ProjectTile from "../components/ProjectTile.jsx";
import { usePageTitle } from "../components/PageHead.jsx";
import projects from "../data/projects.json";
import NotFound from "./NotFound.jsx";

function tint(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c) => Math.round(c + (255 - c) * amount);
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

export default function ProjectDetail() {
  const { slug } = useParams();
  const project = projects.find((p) => p.slug === slug);
  usePageTitle(project ? project.title : "Project not found");
  if (!project) return <NotFound />;

  const more = projects.filter((p) => p.slug !== slug).slice(0, 3);
  const facts = [
    ["Location", project.location],
    ["Type", project.category],
    ["Status", project.status],
    ["Area", project.area],
    ["Year", project.year && String(project.year)],
    ["Style", project.style],
  ].filter(([, v]) => v);
  const images = project.images || [];
  const ideas = ideasFor(project.ideas || [], 2);
  const drawn = <Room palette={project.palette} variant={project.variant} label={`${project.title}, illustrated`} />;

  return (
    <>
      <section className="page-head">
        <div className="wrap">
          <p className="crumbs">
            <Link to="/">Home</Link> / <Link to="/projects">Projects</Link> / {project.title}
          </p>
          <h1>{project.title}</h1>
          <p className="lede">{project.tagline}</p>
        </div>
      </section>

      <section className="band" style={{ paddingTop: 56, background: tint(project.palette.wall, 0.78) }}>
        <div className="wrap detail">
          <div className="detail-art">
            {images[0] ? (
              <div className="tile-photo">
                <Photo src={images[0].src} alt={images[0].alt} fallback={drawn} loading="eager" />
              </div>
            ) : (
              drawn
            )}
          </div>
          <div className="detail-body">
            <dl className="facts">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            {project.description.map((para) => (
              <p key={para}>{para}</p>
            ))}
            {project.highlights?.length > 0 && (
              <>
                <h3 style={{ margin: "32px 0 14px" }}>In this project</h3>
                <ul className="ticks">
                  {project.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </>
            )}
            {project.materials?.length > 0 && (
              <>
                <h3 style={{ margin: "32px 0 0" }}>Finishes and materials</h3>
                <ul className="materials">
                  {project.materials.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </section>

      {images.length > 1 && (
        <section className="band band--paper" aria-labelledby="gallery-h">
          <div className="wrap">
            <h2 id="gallery-h" style={{ marginBottom: 40 }}>
              Photos
            </h2>
            <PhotoGrid items={images} label={`${project.title} photos`} />
          </div>
        </section>
      )}

      {ideas.length > 0 && (
        <section className="band band--mint" aria-labelledby="ideas-h">
          <div className="wrap">
            <h2 id="ideas-h" style={{ marginBottom: 32 }}>
              More ideas like this
            </h2>
            <PhotoGrid
              items={ideas}
              label="Inspiration photos"
              credit="Inspiration photos: free stock photos from Pexels. They show ideas and are not Aurum projects."
            />
          </div>
        </section>
      )}

      <section className="band band--teal">
        <div className="wrap">
          <AiSummary slug={project.slug} key={project.slug} />
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2 style={{ marginBottom: 48 }}>More projects</h2>
          <div className="tiles">
            {more.map((p) => (
              <ProjectTile key={p.slug} project={p} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
