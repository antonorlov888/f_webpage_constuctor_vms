// Baseline stylesheet inlined into every rendered page.
// Intentionally minimal — per-site theming can come in a later phase.

export const BASE_CSS = `
:root {
  --ff-max-width: 1200px;
  --ff-text: #222;
  --ff-muted: #666;
  --ff-accent: #0b5fff;
  --ff-bg: #fff;
  --ff-border: #e3e3e3;
  --ff-pad-sm: 1rem;
  --ff-pad-md: 2rem;
  --ff-pad-lg: 4rem;
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
  color: var(--ff-text);
  background: var(--ff-bg);
  line-height: 1.5;
}
a { color: var(--ff-accent); }
img { max-width: 100%; height: auto; }

.ff-block { width: 100%; }
.ff-pad-sm { padding: var(--ff-pad-sm) 0; }
.ff-pad-md { padding: var(--ff-pad-md) 0; }
.ff-pad-lg { padding: var(--ff-pad-lg) 0; }
.ff-block > *:not(.ff-rich-text) { max-width: var(--ff-max-width); margin: 0 auto; padding-left: 1rem; padding-right: 1rem; }

.ff-navigation .ff-nav-inner { display: flex; align-items: center; gap: 1rem; }
.ff-nav-brand { display: flex; align-items: center; gap: .5rem; text-decoration: none; color: inherit; font-weight: 600; }
.ff-nav-logo { height: 32px; width: auto; }
.ff-nav-menu { list-style: none; display: flex; gap: 1rem; margin: 0 0 0 auto; padding: 0; }
.ff-nav-menu a { text-decoration: none; color: inherit; }
.ff-nav-phone { margin-left: 1rem; text-decoration: none; font-weight: 500; }

.ff-hero { background-size: cover; background-position: center; color: #fff; }
.ff-hero-inner { text-align: center; padding-top: 4rem; padding-bottom: 4rem; }
.ff-hero-title { font-size: clamp(1.8rem, 4vw, 3rem); margin: 0 0 .5rem; }
.ff-hero-subtitle { font-size: .9rem; color: rgba(255,255,255,.9); margin: 0; }

.ff-text-image-inner { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; align-items: center; }
.ff-layout-image-left .ff-text-image-inner .ff-text-image-image { order: 0; }
.ff-layout-image-left .ff-text-image-inner .ff-text-image-text  { order: 1; }
.ff-layout-image-right .ff-text-image-inner .ff-text-image-text  { order: 0; }
.ff-layout-image-right .ff-text-image-inner .ff-text-image-image { order: 1; }
@media (max-width: 720px) { .ff-text-image-inner { grid-template-columns: 1fr; } }

.ff-documents-list { list-style: none; padding: 0; }
.ff-document-row { border-bottom: 1px solid var(--ff-border); padding: .75rem 0; }
.ff-document-row a { text-decoration: none; color: inherit; display: flex; gap: 1rem; align-items: baseline; }
.ff-document-title { font-weight: 500; }
.ff-document-date, .ff-document-size { color: var(--ff-muted); font-size: .9rem; }

.ff-footer { background: #111; color: #ddd; margin-top: 2rem; }
.ff-footer a { color: #9cf; }
.ff-footer-inner { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2rem; }
.ff-footer-col h3 { margin-top: 0; }
@media (max-width: 720px) { .ff-footer-inner { grid-template-columns: 1fr; } }

.ff-activity-bullets { padding-left: 1.25rem; }
.ff-news-list { list-style: none; padding: 0; }
.ff-news-row { display: flex; gap: 1rem; padding: .5rem 0; border-bottom: 1px solid var(--ff-border); }
.ff-news-date { color: var(--ff-muted); min-width: 7rem; }

.ff-contacts-list { display: grid; grid-template-columns: max-content 1fr; gap: .25rem 1rem; }
.ff-contacts-map { margin-top: 1rem; }
.ff-contacts-map iframe { width: 100%; border: 0; height: 300px; }

.ff-accordion-item { border: 1px solid var(--ff-border); margin-bottom: .5rem; border-radius: 4px; }
.ff-accordion-item summary { padding: .75rem 1rem; cursor: pointer; font-weight: 500; }
.ff-accordion-item[open] summary { border-bottom: 1px solid var(--ff-border); }
.ff-accordion-item .ff-rich-text { padding: .75rem 1rem; }

.ff-table-el { width: 100%; border-collapse: collapse; }
.ff-table-el th, .ff-table-el td { padding: .5rem .75rem; border-bottom: 1px solid var(--ff-border); text-align: left; }
.ff-table-el th { background: #f7f7f7; }

.ff-divider { width: 100%; }
.ff-divider-sm { height: 1rem; }
.ff-divider-md { height: 2rem; }
.ff-divider-lg { height: 4rem; }
.ff-divider hr { border: 0; border-top: 1px solid var(--ff-border); margin: 0; }
`;
