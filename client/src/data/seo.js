// Search-engine details for every page, in one place.
// Used by the browser (components/Seo.jsx) and by the build step (scripts/seo.mjs),
// so it must stay plain JavaScript with no imports from the app.

export const SITE_URL = "https://aurum-interiors.online";
export const SITE_NAME = "Aurum Interiors";
export const DEFAULT_TITLE = "Aurum Interiors | Interior design studio in Hyderabad";
export const DEFAULT_DESCRIPTION =
  "Aurum Interiors is an interior design studio in Hyderabad designing homes, offices, restaurants and shops.";
export const OG_IMAGE = "/photos/ai-living-room.jpg";

// `title` matches what each page passes to usePageTitle (the site name is added after it).
export const staticPages = {
  "/": { title: "", description: DEFAULT_DESCRIPTION, priority: 1.0 },
  "/about": {
    title: "About",
    description:
      "Aurum Interior India designs and executes modern, functional and elegant interiors for homes, apartments and commercial spaces in Hyderabad.",
    priority: 0.7,
  },
  "/services": {
    title: "Services",
    description:
      "Full design-and-build interiors, design only, or a one-off consultation. Each service is scoped in writing before you commit.",
    priority: 0.8,
  },
  "/projects": {
    title: "Projects",
    description: "Home interiors we have designed and built in Hyderabad, with photos, spaces and materials for each project.",
    priority: 0.8,
  },
  "/process": {
    title: "Process",
    description: "Seven clear stages, from your first requirements to handover: how an Aurum interior project runs.",
    priority: 0.6,
  },
  "/pricing": {
    title: "Pricing",
    description:
      "Four interior packages priced per square foot. Choose one, enter your area and get an indicative estimate in seconds.",
    priority: 0.9,
  },
  "/configurator": {
    title: "3D configurator",
    description:
      "Upload a floor plan or draw your rooms, then furnish them in 3D and get a quantity and cost estimate for your interior.",
    priority: 0.8,
  },
  "/blog": {
    title: "Blog",
    description: "Project stories, planning guides and how we work: notes from Aurum's sites and studio in Hyderabad.",
    priority: 0.6,
  },
  "/faq": {
    title: "FAQ",
    description: "Cost, timing and how we work: answers to the questions we hear most about interior projects.",
    priority: 0.5,
  },
  "/contact": {
    title: "Get your estimate",
    description:
      "Tell us about your space and attach a floor plan or photos if you have them. We reply with an estimate for your interior.",
    priority: 0.9,
  },
};

const clip = (text, n = 158) => (text.length <= n ? text : text.slice(0, n - 1).replace(/\s+\S*$/, "") + "…");

// Works out the title, description and address of any page from its path.
// Returns null for a path that does not exist (the 404 page).
export function metaFor(pathname, { projects = [], posts = [] } = {}) {
  const path = pathname.replace(/\/+$/, "") || "/";

  if (staticPages[path]) return { path, ...staticPages[path], kind: "page" };

  let m = path.match(/^\/projects\/([^/]+)$/);
  if (m) {
    const p = projects.find((x) => x.slug === m[1]);
    if (p) {
      return { path, title: p.title, description: clip(`${p.tagline} ${p.description || ""}`.trim()), priority: 0.6, kind: "project" };
    }
  }

  m = path.match(/^\/blog\/([^/]+)$/);
  if (m) {
    const post = posts.find((x) => x.slug === m[1]);
    if (post) {
      return { path, title: post.title, description: clip(post.excerpt), priority: 0.5, kind: "post", date: post.date };
    }
  }
  return null;
}

export function fullTitle(meta) {
  return meta && meta.title ? `${meta.title} | ${SITE_NAME}` : DEFAULT_TITLE;
}

export function absolute(path) {
  return SITE_URL + (path === "/" ? "/" : path);
}

// Business details for Google. Only facts that are already public on the site.
export function businessJsonLd(site) {
  const phone = (site.phone || "").split(",")[0].trim();
  return {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "HomeAndConstructionBusiness"],
    name: SITE_NAME,
    url: SITE_URL + "/",
    image: SITE_URL + OG_IMAGE,
    description: DEFAULT_DESCRIPTION,
    ...(phone && { telephone: phone }),
    ...(site.email && { email: site.email }),
    address: { "@type": "PostalAddress", addressLocality: "Hyderabad", addressRegion: "Telangana", addressCountry: "IN" },
    areaServed: { "@type": "City", name: "Hyderabad" },
    ...(site.instagram && { sameAs: [site.instagram] }),
  };
}

export function postJsonLd(meta, title) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: title,
    description: meta.description,
    datePublished: meta.date,
    mainEntityOfPage: absolute(meta.path),
    image: SITE_URL + OG_IMAGE,
    author: { "@type": "Organization", name: SITE_NAME },
    publisher: { "@type": "Organization", name: SITE_NAME },
  };
}
