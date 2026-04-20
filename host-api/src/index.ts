import Fastify, { type FastifyInstance } from 'fastify';
import { loadConfig } from './config';
import { authPlugin } from './plugins/auth';
import { auditPlugin } from './plugins/audit';
import { healthzRoutes } from './routes/healthz';
import { capabilitiesRoutes } from './routes/capabilities';
import { sitesRoutes } from './routes/sites';
import { assetsRoutes } from './routes/assets';
import { documentsRoutes } from './routes/documents';
import { domainsRoutes } from './routes/domains';
import { selfUpdateRoutes } from './routes/self-update';

const MAX_JSON_BYTES = 2 * 1024 * 1024;       // 2 MiB for site configs
const MAX_BINARY_BYTES = 50 * 1024 * 1024;    // 50 MiB for PDFs/images (routes enforce per-type caps)

export async function buildApp(): Promise<FastifyInstance> {
  const cfg = loadConfig();
  const app = Fastify({
    logger: { level: process.env.LOG_LEVEL || 'info' },
    bodyLimit: MAX_BINARY_BYTES,
    trustProxy: false,  // admin reaches us via SSH tunnel — Fastify sees 127.0.0.1 client directly.
  });

  // Register plugins
  await app.register(authPlugin);
  await app.register(auditPlugin);

  // Raw binary body parsers for PDF + image uploads (PUT with octet-stream / pdf / images).
  const rawParser = (
    _req: any,
    payload: any,
    done: (err: Error | null, body?: Buffer) => void,
  ) => {
    const chunks: Buffer[] = [];
    let total = 0;
    payload.on('data', (c: Buffer) => {
      total += c.length;
      if (total > MAX_BINARY_BYTES) {
        done(new Error('payload_too_large'));
        payload.removeAllListeners();
        return;
      }
      chunks.push(c);
    });
    payload.on('end', () => done(null, Buffer.concat(chunks)));
    payload.on('error', (e: Error) => done(e));
  };
  app.addContentTypeParser('application/pdf', { parseAs: 'buffer' }, (_req, body, done) => done(null, body));
  app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer' }, (_req, body, done) => done(null, body));
  app.addContentTypeParser('image/png', { parseAs: 'buffer' }, (_req, body, done) => done(null, body));
  app.addContentTypeParser('image/jpeg', { parseAs: 'buffer' }, (_req, body, done) => done(null, body));
  app.addContentTypeParser('image/webp', { parseAs: 'buffer' }, (_req, body, done) => done(null, body));
  app.addContentTypeParser('image/gif', { parseAs: 'buffer' }, (_req, body, done) => done(null, body));
  app.addContentTypeParser('image/svg+xml', { parseAs: 'buffer' }, (_req, body, done) => done(null, body));

  // Raise JSON body limit separately (site configs can be large-ish).
  app.addContentTypeParser('application/json', { parseAs: 'string', bodyLimit: MAX_JSON_BYTES }, (_req, body, done) => {
    try {
      done(null, (body as string).length ? JSON.parse(body as string) : {});
    } catch (e) {
      done(e as Error);
    }
  });

  // Routes
  await app.register(healthzRoutes);
  await app.register(capabilitiesRoutes);
  await app.register(sitesRoutes);
  await app.register(assetsRoutes);
  await app.register(documentsRoutes);
  await app.register(domainsRoutes);
  await app.register(selfUpdateRoutes);

  return app;
}

async function main() {
  const cfg = loadConfig();
  const app = await buildApp();
  try {
    await app.listen({ host: cfg.bindHost, port: cfg.bindPort });
    app.log.info(`ff-host-api listening on ${cfg.bindHost}:${cfg.bindPort}`);
  } catch (e) {
    app.log.error(e);
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch((e) => { process.stderr.write(`fatal: ${e.stack || e}\n`); process.exit(1); });
}
