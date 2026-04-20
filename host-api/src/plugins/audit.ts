import type { FastifyInstance } from 'fastify';
import { audit } from '../lib/audit';

// Wraps every state-changing response in an audit line.
// We do NOT audit bodies or tokens — only routing + status.
export async function auditPlugin(app: FastifyInstance) {
  app.addHook('onResponse', async (req, reply) => {
    const method = req.method.toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;

    // Never audit /healthz (but it's GET anyway) or /pdf-stream (GET).
    const slug = (req.params as any)?.slug as string | undefined;
    const actorIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim()
      || req.ip
      || 'unknown';

    audit({
      ts: new Date().toISOString(),
      route: `${method} ${req.routeOptions?.url || req.url}`,
      slug,
      actor_ip: actorIp,
      status: reply.statusCode,
    });
  });
}
