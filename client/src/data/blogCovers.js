import projects from "./projects.json";

// Cover for a post: its own cover, otherwise the first photo of the linked project.
export const coverOf = (post) => {
  if (post.cover) return post.cover;
  const pr = post.project && projects.find((p) => p.slug === post.project);
  return pr?.images?.[0] || null;
};
