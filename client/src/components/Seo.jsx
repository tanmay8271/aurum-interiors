import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import allProjects from "../data/projects.json";
import { posts } from "../data/blog.js";
import { metaFor, fullTitle, absolute, DEFAULT_DESCRIPTION, OG_IMAGE, SITE_URL } from "../data/seo.js";

function setMeta(selector, attr, key, value) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(attr === "link" ? "link" : "meta");
    if (attr === "link") el.setAttribute("rel", key);
    else el.setAttribute(selector.includes("property=") ? "property" : "name", key);
    document.head.appendChild(el);
  }
  el.setAttribute(attr === "link" ? "href" : "content", value);
}

// Keeps the description, canonical address, social tags and robots flag in step with the current page.
// (The page title itself is set by each page through usePageTitle.)
export default function Seo() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = metaFor(pathname, { projects: allProjects, posts });
    const description = meta ? meta.description : DEFAULT_DESCRIPTION;
    const url = meta ? absolute(meta.path) : SITE_URL + "/";
    const title = meta ? fullTitle(meta) : document.title;

    setMeta('meta[name="description"]', "meta", "description", description);
    setMeta('link[rel="canonical"]', "link", "canonical", url);
    setMeta('meta[property="og:title"]', "meta", "og:title", title);
    setMeta('meta[property="og:description"]', "meta", "og:description", description);
    setMeta('meta[property="og:url"]', "meta", "og:url", url);
    setMeta('meta[property="og:image"]', "meta", "og:image", SITE_URL + OG_IMAGE);
    setMeta('meta[name="twitter:title"]', "meta", "twitter:title", title);
    setMeta('meta[name="twitter:description"]', "meta", "twitter:description", description);
    // pages that do not exist should not be indexed
    setMeta('meta[name="robots"]', "meta", "robots", meta ? "index, follow" : "noindex, follow");
  }, [pathname]);

  return null;
}
