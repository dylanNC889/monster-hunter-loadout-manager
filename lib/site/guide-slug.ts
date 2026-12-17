// Feature 005: guide build ids come from source image names, so 385 of them contain a dot
// (`fat-bow-rUFH3fy.png`). A dot at the end of a path makes Next and GitHub Pages treat the page
// as a file, so links use this slug instead. Pages also accept the raw id, so old links still work.

/** URL- and folder-safe form of a guide build id: dots become hyphens (uniqueness is tested). */
export function guideBuildSlug(id: string): string {
  return id.replace(/\./g, '-');
}

/** True when a /guides/build/<param> address means this build (its slug, or its raw id). */
export function isGuideBuildParam(id: string, param: string): boolean {
  return param === id || param === guideBuildSlug(id);
}
