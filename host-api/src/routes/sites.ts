import type { FastifyInstance } from 'fastify';
import { SCHEMA_VERSION, type SiteConfig } from '../types/blocks';
import { SLUG_RE } from '../config';
import {
  deleteSite, ensureSiteDirs, listSites, readSiteConfig, siteRoot, writeSiteConfigAtomic,
} from '../lib/store';
import { renderSite } from '../lib/render';

interface SiteParams { slug: string }

function validateConfigShape(cfg: unknown): string | null {
  if (!cfg || typeof cfg !== 'object') return 'not_object';
  const c = cfg as Partial<SiteConfig>;
  if (typeof c.slug !== 'string' || !SLUG_RE.test(c.slug)) return 'invalid_slug';
  if (typeof c.schema_version !== 'number') return 'missing_schema_version';
  if (c.schema_version !== SCHEMA_VERSION) return `unsupported_schema_version:${c.schema_version}`;
  if (!Array.isArray(c.blocks)) return 'blocks_not_array';
  // Light per-block shape check — renderer will reject anything else at render time.
  for (const b of c.blocks) {
    if (!b || typeof b !== 'object') return 'block_not_object';
    if (typeof (b as any).type !== 'string') return 'block_missing_type';
    if (typeof (b as any).id !== 'string') return 'block_missing_id';
    if (typeof (b as any).order !== 'number') return 'block_missing_order';
  }
  return null;
}

export async function sitesRoutes(app: FastifyInstance) {
  app.get('/sites', async () => {
    const slugs = await listSites();
    return { sites: slugs };
  });

  app.get<{ Params: SiteParams }>('/sites/:slug', async (req, reply) => {
    const { slug } = req.params;
    if (!SLUG_RE.test(slug)) { reply.code(400); return { error: 'invalid_slug' }; }
    const config = await readSiteConfig(slug);
    if (!config) { reply.code(404); return { error: 'not_found' }; }
    return config;
  });

  app.put<{ Params: SiteParams; Body: unknown }>('/sites/:slug', async (req, reply) => {
    const { slug } = req.params;
    if (!SLUG_RE.test(slug)) { reply.code(400); return { error: 'invalid_slug' }; }

    const err = validateConfigShape(req.body);
    if (err) { reply.code(400); return { error: err }; }
    const incoming = req.body as SiteConfig;
    if (incoming.slug !== slug) { reply.code(400); return { error: 'slug_mismatch' }; }

    const existing = await readSiteConfig(slug);
    const now = new Date().toISOString();
    const toWrite: SiteConfig = {
      ...incoming,
      created_at: existing?.created_at ?? incoming.created_at ?? now,
      updated_at: now,
      version: (existing?.version ?? 0) + 1,
    };

    await ensureSiteDirs(slug);
    await writeSiteConfigAtomic(slug, toWrite);

    // Render synchronously; admin only sees 200 on exit 0.
    const render = await renderSite(slug);
    if (!render.ok) {
      reply.code(500);
      return { error: 'render_failed', code: render.code, stderr: render.stderr.slice(-2000) };
    }
    return { ok: true, version: toWrite.version, root: siteRoot(slug) };
  });

  app.delete<{ Params: SiteParams }>('/sites/:slug', async (req, reply) => {
    const { slug } = req.params;
    if (!SLUG_RE.test(slug)) { reply.code(400); return { error: 'invalid_slug' }; }
    await deleteSite(slug);
    return { ok: true };
  });
}
