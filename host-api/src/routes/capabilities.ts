import type { FastifyInstance } from 'fastify';
import { loadConfig } from '../config';
import { SCHEMA_VERSION } from '../types/blocks';

export async function capabilitiesRoutes(app: FastifyInstance) {
  app.get('/capabilities', async () => {
    const cfg = loadConfig();
    return {
      renderer_version: cfg.rendererVersion,
      supported_schema_versions: [SCHEMA_VERSION],
    };
  });
}
