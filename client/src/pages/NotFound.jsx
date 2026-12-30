import { Link } from "react-router-dom";
import PageHead from "../components/PageHead.jsx";

export default function NotFound() {
  return (
    <>
      <PageHead
        title="We could not find that page"
        crumb="Page not found"
        lede="The link may be old or mistyped. Try one of these instead."
      />
      <section className="band band--lilac" style={{ paddingTop: 24 }}>
        <div className="wrap btn-row">
          <Link to="/" className="btn btn--ink">
            Go home
          </Link>
          <Link to="/projects" className="btn btn--line">
            See projects
          </Link>
        </div>
      </section>
    </>
  );
}
