import { useState } from "react";
import { Link } from "react-router-dom";
import PageHead from "../components/PageHead.jsx";
import Photo from "../components/Photo.jsx";
import { posts, postCategories, formatDate } from "../data/blog.js";
import { coverOf } from "../data/blogCovers.js";

const Cover = ({ post }) => {
  const c = coverOf(post);
  return c ? (
    <div className="post-cover">
      <Photo src={c.src} alt="" />
    </div>
  ) : null;
};

const TONES = ["coral", "mint", "sky", "lilac", "blush", "saffron"];
export const toneFor = (i) => TONES[i % TONES.length];

export default function Blog() {
  const [cat, setCat] = useState("All");
  const shown = posts.filter((p) => cat === "All" || p.category === cat);
  const [lead, ...rest] = shown;

  return (
    <>
      <PageHead
        title="Notes from our sites and studio."
        crumb="Blog"
        lede="Project stories, planning guides and how we work."
      />
      <section className="band band--sky" style={{ paddingTop: 24 }}>
        <div className="wrap">
          <div className="chips" role="group" aria-label="Filter posts by category">
            {postCategories.map((c) => (
              <button key={c} type="button" className="chip" aria-pressed={c === cat} onClick={() => setCat(c)}>
                {c}
              </button>
            ))}
          </div>

          {lead && (
            <Link to={`/blog/${lead.slug}`} className="post post--lead" data-tone={toneFor(posts.indexOf(lead))}>
              <Cover post={lead} />
              <span className="post-cat">{lead.category}</span>
              <h2>{lead.title}</h2>
              <p>{lead.excerpt}</p>
              <span className="post-meta">
                {formatDate(lead.date)} &middot; {lead.read} min read
              </span>
            </Link>
          )}

          <div className="posts">
            {rest.map((p) => (
              <Link key={p.slug} to={`/blog/${p.slug}`} className="post" data-tone={toneFor(posts.indexOf(p))}>
                <Cover post={p} />
                <span className="post-cat">{p.category}</span>
                <h3>{p.title}</h3>
                <p>{p.excerpt}</p>
                <span className="post-meta">
                  {formatDate(p.date)} &middot; {p.read} min read
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
