import * as fs from 'node:fs';
import * as path from 'node:path';

export interface HostConfig {
  bindHost: string;
  bindPort: number;
  sitesDir: string;      // /var/sites
  wwwDir: string;        // /var/www
  repoDir: string;       // /opt/ff-host
  bearerFile: string;    // /etc/ff-host/bearer
  auditFile: string;     // /var/log/ff-host-audit.jsonl
  nginxSitesDir: string; // /etc/nginx/sites-enabled
  nginxTemplate: string; // /opt/ff-host/nginx/site.conf.template
  adminEmail: string;    // for certbot
  rendererCli: string;   // node ... renderer/dist/cli.js
  rendererVersion: string;
  bearer: string;        // loaded from bearerFile
  tokenSecret: string;   // for HS256 signed stream tokens (derived from bearer)
}

function env(name: string, fallback?: string): string {
  const v = process.env[name];
  if (v !== undefined && v !== '') return v;
  if (fallback !== undefined) return fallback;
  throw new Error(`Missing required env var: ${name}`);
}

let cached: HostConfig | null = null;

export function loadConfig(): HostConfig {
  if (cached) return cached;

  const bearerFile = env('FF_BEARER_FILE', '/etc/ff-host/bearer');
  let bearer = '';
  try {
    bearer = fs.readFileSync(bearerFile, 'utf8').trim();
  } catch (e) {
    // In dev/test we allow a fallback via env; production bootstrap guarantees the file.
    bearer = env('API_TOKEN', '');
    if (!bearer) {
      // Leave empty; auth plugin will refuse all requests — fail closed.
      bearer = '';
    }
  }

  const repoDir = env('FF_REPO_DIR', '/opt/ff-host');
  const rendererCli = path.join(repoDir, 'renderer', 'dist', 'cli.js');

  let rendererVersion = '0.1.0';
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(repoDir, 'renderer', 'package.json'), 'utf8'));
    if (pkg.version) rendererVersion = pkg.version;
  } catch {
    // best-effort — fall through to host-api's own version file if renderer isn't built yet
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
      if (pkg.version) rendererVersion = pkg.version;
    } catch {/* swallow */}
  }

  cached = {
    bindHost: env('HOST_API_BIND', '127.0.0.1'),
    bindPort: Number(env('HOST_API_PORT', '3001')),
    sitesDir: env('FF_SITES_DIR', '/var/sites'),
    wwwDir: env('FF_WWW_DIR', '/var/www'),
    repoDir,
    bearerFile,
    auditFile: env('FF_AUDIT_FILE', '/var/log/ff-host-audit.jsonl'),
    nginxSitesDir: env('FF_NGINX_SITES', '/etc/nginx/sites-enabled'),
    nginxTemplate: env('FF_NGINX_TEMPLATE', path.join(repoDir, 'nginx', 'site.conf.template')),
    adminEmail: env('ADMIN_EMAIL', 'admin@example.com'),
    rendererCli,
    rendererVersion,
    bearer,
    // Derive HS256 key from bearer so host-api doesn't need another long-term secret.
    // Bearer is only readable by the service user, so this is acceptable for MVP.
    tokenSecret: bearer ? `ff-host:${bearer}` : 'ff-host:insecure-dev-secret',
  };
  return cached;
}

// Safe slug regex: lowercase letters, digits, dashes. No dots or slashes.
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
// Safe id regex (documents, assets): letters, digits, dashes, underscores.
export const ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
