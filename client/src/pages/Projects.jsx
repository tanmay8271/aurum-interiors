import { useState } from "react";
import PageHead from "../components/PageHead.jsx";
import ProjectTile from "../components/ProjectTile.jsx";
import projects from "../data/projects.json";

const cats = ["All", ...Array.from(new Set(projects.map((p) => p.category)))];

export default function Projects() {
  const [cat, setCat] = useState("All");
  const shown = cat === "All" ? projects : projects.filter((p) => p.category === cat);
  return (
    <>
      <PageHead
        title="Projects"
        lede="Interiors we have designed and built in Hyderabad. Open a project to see the photos, the spaces and an AI summary."
      />
      <section className="band band--sky" style={{ paddingTop: 48 }}>
        <div className="wrap">
          {cats.length > 2 && (
            <div className="chips" role="group" aria-label="Filter projects by type">
              {cats.map((c) => (
                <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>
                  {c}
                </button>
              ))}
            </div>
          )}
          <div className="tiles">
            {shown.map((p) => (
              <ProjectTile key={p.slug} project={p} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
