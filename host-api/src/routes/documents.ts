import type { FastifyInstance } from 'fastify';
import * as fs from 'node:fs';
import * as fsp from 'node:fs/promises';
import * as path from 'node:path';
import { URL } from 'node:url';
import { ID_RE, SLUG_RE, loadConfig } from '../config';
import { ensureSiteDirs, siteDocumentsDir } from '../lib/store';
import { hasPdfMagic, isPdfContentType } from '../lib/pdf-validate';
import { signStreamToken, verifyStreamToken } from '../lib/token';
import { readConfiguredHosts } from '../lib/nginx';

// 50 MiB cap for PDFs. Adjust when we have a real number from the product team.
const MAX_PDF_BYTES = 50 * 1024 * 1024;

interface DocParams { slug: string; id: string }

export async function documentsRoutes(app: FastifyInstance) {
  // PUT PDF
  app.put<{ Params: DocParams }>('/sites/:slug/documents/:id', async (req, reply) => {
    const { slug, id } = req.params;
    if (!SLUG_RE.test(slug)) { reply.code(400); return { error: 'invalid_slug' }; }
    if (!ID_RE.test(id)) { reply.code(400); return { error: 'invalid_id' }; }

    const ct = req.headers['content-type'] as string | undefined;
    if (!isPdfContentType(ct)) {
      reply.code(400);
      return { error: 'content_type_not_pdf', got: ct ?? null };
    }

    const buf = req.body as Buffer | undefined;
    if (!Buffer.isBuffer(buf)) { reply.code(400); return { error: 'body_not_buffer' }; }
    if (buf.length === 0) { reply.code(400); return { error: 'empty_body' }; }
    if (buf.length > MAX_PDF_BYTES) { reply.code(413); return { error: 'too_large' }; }

    if (!hasPdfMagic(buf)) { reply.code(400); return { error: 'magic_bytes_not_pdf' }; }

    await ensureSiteDirs(slug);
    const finalPath = path.join(siteDocumentsDir(slug), `${id}.pdf`);
    const tmp = finalPath + '.tmp';
    await fsp.writeFile(tmp, buf, { mode: 0o640 });
    await fsp.rename(tmp, finalPath);

    return { ok: true, path: finalPath, size: buf.length };
  });

  // DELETE PDF
  app.delete<{ Params: DocParams }>('/sites/:slug/documents/:id', async (req, reply) => {
    const { slug, id } = req.params;
    if (!SLUG_RE.test(slug)) { reply.code(400); return { error: 'invalid_slug' }; }
    if (!ID_RE.test(id)) { reply.code(400); return { error: 'invalid_id' }; }
    const target = path.join(siteDocumentsDir(slug), `${id}.pdf`);
    try {
      await fsp.unlink(target);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
      reply.code(404);
      return { error: 'not_found' };
    }
    return { ok: true };
  });

  // GET signed stream token — bearer-protected, bound to slug + documentId + sessionId.
  app.get<{ Params: DocParams; Querystring: { sid?: string } }>(
    '/sites/:slug/documents/:id/token',
    async (req, reply) => {
      const { slug, id } = req.params;
      if (!SLUG_RE.test(slug)) { reply.code(400); return { error: 'invalid_slug' }; }
      if (!ID_RE.test(id)) { reply.code(400); return { error: 'invalid_id' }; }

      const target = path.join(siteDocumentsDir(slug), `${id}.pdf`);
      if (!fs.existsSync(target)) { reply.code(404); return { error: 'not_found' }; }

      const sid = (req.query?.sid || '').toString();
      if (!sid || sid.length < 8 || sid.length > 128) {
        reply.code(400);
        return { error: 'missing_or_bad_sid' };
      }

      return signStreamToken(slug, id, sid);
    },
  );

  // Public streaming endpoint — no bearer. Gated by signed token + Referer.
  // This route MUST be reachable via nginx on the public site for PDF.js viewer.
  app.get<{ Querystring: { t?: string; id?: string; slug?: string } }>(
    '/pdf-stream',
    async (req, reply) => {
      const t = req.query?.t;
      const id = req.query?.id;
      const slugQ = req.query?.slug;
      if (!t || !id) { reply.code(400); return { error: 'missing_params' }; }
      if (!ID_RE.test(id)) { reply.code(400); return { error: 'invalid_id' }; }

      // Referer gate — must match one of the site's configured server_name values,
      // OR, if no nginx conf exists yet (dev/bootstrap), allow 127.0.0.1.
      const referer = (req.headers['referer'] as string | undefined) || '';
      if (!referer) { reply.code(403); return { error: 'no_referer' }; }
      let refHost = '';
      try { refHost = new URL(referer).host.toLowerCase(); } catch { /* malformed */ }
      if (!refHost) { reply.code(403); return { error: 'bad_referer' }; }

      // Resolve slug: prefer query slug (set by PDF.js viewer), fall back to first site whose
      // nginx conf matches the Referer host.
      const cfg = loadConfig();
      let slug = '';
      if (slugQ && SLUG_RE.test(slugQ)) slug = slugQ;
      if (!slug) {
        // Scan sites dir, cheap for Phase 1 (few dozen sites per VM at most).
        try {
          const dirs = await fsp.readdir(cfg.sitesDir);
          for (const d of dirs) {
            if (!SLUG_RE.test(d)) continue;
            const hosts = readConfiguredHosts(d).map((h) => h.toLowerCase());
            if (hosts.includes(refHost.split(':')[0])) { slug = d; break; }
          }
        } catch {/* ignore */}
      }
      if (!slug) { reply.code(403); return { error: 'slug_not_resolved' }; }

      const hosts = readConfiguredHosts(slug).map((h) => h.toLowerCase());
      const refHostNoPort = refHost.split(':')[0];
      const allowLoopback = hosts.length === 0 && (refHostNoPort === '127.0.0.1' || refHostNoPort === 'localhost');
      if (hosts.length > 0 && !hosts.includes(refHostNoPort)) {
        reply.code(403);
        return { error: 'referer_host_mismatch' };
      }
      if (!allowLoopback && hosts.length === 0) {
        reply.code(403);
        return { error: 'no_configured_hosts' };
      }

      const v = verifyStreamToken(t, { slug, documentId: id });
      if (!v.ok) { reply.code(403); return { error: `token_${v.error}` }; }

      const target = path.join(siteDocumentsDir(slug), `${id}.pdf`);
      let stat;
      try { stat = await fsp.stat(target); } catch { reply.code(404); return { error: 'not_found' }; }

      reply.header('Content-Type', 'application/pdf');
      reply.header('Content-Length', String(stat.size));
      reply.header('Content-Disposition', `inline; filename="${id}.pdf"`);
      reply.header('Cache-Control', 'private, no-store, max-age=0');
      reply.header('Pragma', 'no-cache');
      reply.header('X-Content-Type-Options', 'nosniff');
      reply.header('Referrer-Policy', 'same-origin');
      return reply.send(fs.createReadStream(target));
    },
  );
}
