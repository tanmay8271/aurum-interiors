import { Link } from "react-router-dom";
import Room from "./Room.jsx";
import Photo from "./Photo.jsx";

export default function ProjectTile({ project }) {
  const cover = project.images?.[0];
  const drawn = (
    <Room
      palette={project.palette}
      variant={project.variant}
      label={`${project.title}, a ${project.category.toLowerCase()} project`}
    />
  );
  return (
    <Link to={`/projects/${project.slug}`} className="tile">
      {cover ? (
        <div className="tile-photo">
          <Photo src={cover.src} alt={cover.alt || project.title} fallback={drawn} />
        </div>
      ) : (
        drawn
      )}
      <h3>{project.title}</h3>
      <p>
        {project.category} in {project.location.split(",")[0]}
      </p>
    </Link>
  );
}
