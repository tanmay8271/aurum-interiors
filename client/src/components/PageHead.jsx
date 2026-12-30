import { Link } from "react-router-dom";
import { useEffect } from "react";

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | Aurum Interiors` : "Aurum Interiors | Interior design studio in Hyderabad";
  }, [title]);
}

export default function PageHead({ title, lede, crumb, band = "" }) {
  usePageTitle(crumb || title);
  return (
    <section className={`page-head band-flush ${band}`}>
      <div className="wrap">
        <p className="crumbs">
          <Link to="/">Home</Link> / {crumb || title}
        </p>
        <h1>{title}</h1>
        {lede && <p className="lede">{lede}</p>}
      </div>
    </section>
  );
}
