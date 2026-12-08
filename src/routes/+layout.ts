// Pure client-side SPA: every route is prerendered as an empty shell so ulad can
// serve plain files from go:embed with no rewrite rules.
export const ssr = false;
export const prerender = true;
export const trailingSlash = 'never';
