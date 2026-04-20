import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { loadConfig } from '../config';

// Constant-time string compare for bearer tokens.
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function registerAuth(app: FastifyInstance): void {
  app.addHook('onRequest', async (req: FastifyRequest, reply: FastifyReply) => {
    // healthz is the single unauthenticated endpoint — used by systemd/nginx status checks.
    if (req.url === '/healthz') return;

    // /pdf-stream uses its own signed-token gate (token.ts), not bearer auth.
    if (req.url.startsWith('/pdf-stream')) return;

    const cfg = loadConfig();
    const hdr = req.headers['authorization'];
    if (!cfg.bearer) {
      reply.code(503).send({ error: 'bearer_not_configured' });
      return reply;
    }
    if (typeof hdr !== 'string' || !hdr.startsWith('Bearer ')) {
      reply.code(401).send({ error: 'missing_bearer' });
      return reply;
    }
    const presented = hdr.slice('Bearer '.length).trim();
    if (!timingSafeEqual(presented, cfg.bearer)) {
      reply.code(401).send({ error: 'invalid_bearer' });
      return reply;
    }
  });
}
