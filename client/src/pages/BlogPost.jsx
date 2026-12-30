import { Link, useParams } from "react-router-dom";
import PageHead from "../components/PageHead.jsx";
import NotFound from "./NotFound.jsx";
import Photo from "../components/Photo.jsx";
import PhotoGrid from "../components/PhotoGrid.jsx";
import { posts, formatDate } from "../data/blog.js";
import { coverOf } from "../data/blogCovers.js";
import projects from "../data/projects.json";

export default function BlogPost() {
  const { slug } = useParams();
  const i = posts.findIndex((p) => p.slug === slug);
  if (i < 0) return <NotFound />;
  const post = posts[i];
  const project = post.project && projects.find((p) => p.slug === post.project);
  const cover = coverOf(post);
  const more = posts.filter((p) => p.slug !== slug).slice(0, 2);

  return (
    <>
      <PageHead title={post.title} crumb={post.title} band="post-head" />
      <section className="band band--paper" style={{ paddingTop: 8 }}>
        <div className="wrap">
          <article className="article">
            <p className="post-meta">
              <span className="post-cat">{post.category}</span> {formatDate(post.date)} &middot; {post.read} min read
            </p>
            {cover && (
              <figure className="article-cover">
                <div className="post-cover post-cover--wide">
                  <Photo src={cover.src} alt={cover.alt || ""} loading="eager" />
                </div>
                {(cover.stock || cover.original) && (
                  <figcaption>
                    {cover.stock
                      ? "Cover: free stock photo from Pexels (an idea, not an Aurum project)."
                      : "Cover: illustration from the original post."}
                  </figcaption>
                )}
              </figure>
            )}
            <p className="lede">{post.excerpt}</p>
            {post.body.map((b, k) =>
              b.h ? (
                <h2 key={k} className="article-h">
                  {b.h}
                </h2>
              ) : b.list ? (
                <ul key={k} className="ticks">
                  {b.list.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              ) : (
                <p key={k}>{b.p}</p>
              ),
            )}
            {project?.images?.length > 1 && (
              <div style={{ marginTop: 32 }}>
                <h2 className="article-h">Photos from the project</h2>
                <PhotoGrid items={project.images.slice(0, 6)} label={`${project.title} photos`} />
              </div>
            )}
            <div className="btn-row" style={{ marginTop: 36 }}>
              {project && (
                <Link to={`/projects/${project.slug}`} className="btn btn--line">
                  See the {project.title} project
                </Link>
              )}
              <Link to={post.cta?.to || "/contact"} className="btn btn--ink">
                {post.cta?.label || "Get your estimate"}
              </Link>
            </div>
          </article>
        </div>
      </section>
      <section className="band band--lilac">
        <div className="wrap">
          <h2 style={{ marginBottom: 32 }}>More from the blog</h2>
          <div className="posts">
            {more.map((p) => (
              <Link key={p.slug} to={`/blog/${p.slug}`} className="post">
                {coverOf(p) && (
                  <div className="post-cover">
                    <Photo src={coverOf(p).src} alt="" />
                  </div>
                )}
                <span className="post-cat">{p.category}</span>
                <h3>{p.title}</h3>
                <p>{p.excerpt}</p>
              </Link>
            ))}
          </div>
          <p style={{ marginTop: 32 }}>
            <Link to="/blog" className="link">
              All posts
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
