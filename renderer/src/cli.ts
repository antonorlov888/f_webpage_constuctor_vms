#!/usr/bin/env node
// node renderer/dist/cli.js <slug>
// Reads /var/sites/<slug>/config.json, renders each block to HTML via React, copies assets
// and documents metadata into /var/www/<slug>.new/, and symlinks the shared PDF.js viewer.

import * as fs from 'node:fs';
import * as fsp from 'node:fs/promises';
import * as path from 'node:path';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SiteConfig } from '../../shared/blocks';
import { SCHEMA_VERSION } from '../../shared/blocks';
import { App } from './App';
import { BASE_CSS } from './styles';

const SITES_DIR = process.env.FF_SITES_DIR || '/var/sites';
const WWW_DIR = process.env.FF_WWW_DIR || '/var/www';
const SHARED_PDF_VIEWER = process.env.FF_PDF_VIEWER_DIR || '/var/sites/_shared/pdf-viewer';

async function main() {
  const slug = process.argv[2];
  if (!slug) {
    process.stderr.write('usage: cli.js <slug>\n');
    process.exit(2);
  }
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(slug)) {
    process.stderr.write(`invalid_slug: ${slug}\n`);
    process.exit(2);
  }

  const siteRoot = path.join(SITES_DIR, slug);
  const configPath = path.join(siteRoot, 'config.json');
  const assetsDir = path.join(siteRoot, 'assets');
  const raw = await fsp.readFile(configPath, 'utf8');
  const config = JSON.parse(raw) as SiteConfig;

  if (config.schema_version !== SCHEMA_VERSION) {
    process.stderr.write(`schema_version_mismatch: got ${config.schema_version} expected ${SCHEMA_VERSION}\n`);
    process.exit(3);
  }

  const outRoot = path.join(WWW_DIR, `${slug}.new`);
  // Reset <slug>.new before writing (in case of partial prior run).
  await fsp.rm(outRoot, { recursive: true, force: true });
  await fsp.mkdir(outRoot, { recursive: true });

  // Build asset map: logical ref -> URL path under /assets/.
  const assetMap = new Map<string, string>();
  try {
    const entries = await fsp.readdir(assetsDir, { withFileTypes: true });
    const outAssetsDir = path.join(outRoot, 'assets');
    await fsp.mkdir(outAssetsDir, { recursive: true });
    for (const e of entries) {
      if (!e.isFile()) continue;
      const base = e.name.replace(/\.[^.]+$/, '');
      assetMap.set(base, `/assets/${e.name}`);
      assetMap.set(e.name, `/assets/${e.name}`);
      await fsp.copyFile(path.join(assetsDir, e.name), path.join(outAssetsDir, e.name));
    }
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }

  const assetUrl = (ref?: string): string | undefined => {
    if (!ref) return undefined;
    return assetMap.get(ref) ?? undefined;
  };

  const body = renderToStaticMarkup(React.createElement(App, { config, assetUrl }));
  const html = buildHtml(config, body);
  await fsp.writeFile(path.join(outRoot, 'index.html'), html, { mode: 0o644 });

  // Wire up PDF.js viewer. We symlink the shared dir if it exists; otherwise write a stub
  // viewer so links don't 404 during dev.
  const viewerDir = path.join(outRoot, '_pdf');
  if (fs.existsSync(SHARED_PDF_VIEWER)) {
    try {
      await fsp.symlink(SHARED_PDF_VIEWER, viewerDir, 'dir');
    } catch (e) {
      // Fallback: copy the directory contents.
      await copyDir(SHARED_PDF_VIEWER, viewerDir);
    }
  } else {
    await fsp.mkdir(viewerDir, { recursive: true });
    await fsp.writeFile(path.join(viewerDir, 'viewer.html'), stubViewerHtml(slug), { mode: 0o644 });
  }

  // Write a small documents index so PDF.js viewer can render titles etc.
  const docsManifest = (config.blocks || [])
    .filter((b: any) => b.type === 'documents')
    .flatMap((b: any) => b.rows || [])
    .map((r: any) => ({ id: r.id, title: r.title }));
  await fsp.writeFile(
    path.join(viewerDir, 'documents.json'),
    JSON.stringify({ slug, documents: docsManifest }, null, 2),
    { mode: 0o644 },
  );

  process.stdout.write(`rendered slug=${slug} blocks=${config.blocks.length} out=${outRoot}\n`);
}

function buildHtml(config: SiteConfig, body: string): string {
  const title = escapeHtml(
    (config.blocks.find((b: any) => b.type === 'hero') as any)?.title
      || (config.blocks.find((b: any) => b.type === 'navigation') as any)?.title
      || config.slug,
  );
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title}</title>
  <meta name="generator" content="ff-renderer/0.1.0" />
  <meta name="ff-schema-version" content="${SCHEMA_VERSION}" />
  <meta name="ff-site-version" content="${config.version}" />
  <style>${BASE_CSS}</style>
</head>
<body>
  ${body}
</body>
</html>
`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

async function copyDir(src: string, dst: string): Promise<void> {
  await fsp.mkdir(dst, { recursive: true });
  const entries = await fsp.readdir(src, { withFileTypes: true });
  for (const e of entries) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) await copyDir(s, d);
    else if (e.isSymbolicLink()) {
      const target = await fsp.readlink(s);
      await fsp.symlink(target, d);
    } else {
      await fsp.copyFile(s, d);
    }
  }
}

// Fallback viewer when pdfjs-dist isn't present. Uses the built-in browser PDF viewer via <embed>.
// Fetches a signed token from host-api first, then points embed at /pdf-stream.
function stubViewerHtml(slug: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Document</title>
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <style>html,body{margin:0;height:100%}#frame{width:100%;height:100vh;border:0}</style>
</head>
<body>
<embed id="frame" type="application/pdf" />
<script>
(async () => {
  const q = new URLSearchParams(location.search);
  const id = q.get('id');
  if (!id) { document.body.innerText = 'missing id'; return; }
  const sid = (crypto.randomUUID && crypto.randomUUID()) || (Date.now() + Math.random().toString(36).slice(2));
  const slug = ${JSON.stringify(slug)};
  // Token endpoint is bearer-protected — admin tunnels traffic for internal use. Public sites
  // proxy the token endpoint through nginx with its own auth story (Phase 2). For MVP we rely
  // on the site owner running the tunnel or exposing this route via signed-cookie session.
  const tokenResp = await fetch('/token?id=' + encodeURIComponent(id) + '&sid=' + encodeURIComponent(sid));
  if (!tokenResp.ok) { document.body.innerText = 'token_error'; return; }
  const { token } = await tokenResp.json();
  document.getElementById('frame').src =
    '/pdf-stream?t=' + encodeURIComponent(token) + '&id=' + encodeURIComponent(id) + '&slug=' + encodeURIComponent(slug);
})();
</script>
</body>
</html>
`;
}

main().catch((e) => {
  process.stderr.write(`renderer_failed: ${e instanceof Error ? e.stack || e.message : String(e)}\n`);
  process.exit(1);
});
