import * as fs from 'node:fs';
import * as fsp from 'node:fs/promises';
import * as path from 'node:path';
import { spawn } from 'node:child_process';
import { loadConfig, SLUG_RE } from '../config';

export interface AttachDomainArgs {
  slug: string;
  domain: string;
}

// Minimal domain syntax guard. Strict enough to block command injection; does NOT validate DNS.
const DOMAIN_RE = /^(?!-)[A-Za-z0-9-]{1,63}(?<!-)(\.(?!-)[A-Za-z0-9-]{1,63}(?<!-))+$/;
export function isValidDomain(d: string): boolean { return DOMAIN_RE.test(d); }

export function nginxSiteConfPath(slug: string): string {
  if (!SLUG_RE.test(slug)) throw new Error(`invalid_slug: ${slug}`);
  return path.join(loadConfig().nginxSitesDir, `${slug}.conf`);
}

export async function writeSiteConf(slug: string, domain: string): Promise<void> {
  if (!isValidDomain(domain)) throw new Error(`invalid_domain: ${domain}`);
  const cfg = loadConfig();
  const template = await fsp.readFile(cfg.nginxTemplate, 'utf8');
  const rendered = template
    .replace(/\{\{SLUG\}\}/g, slug)
    .replace(/\{\{DOMAIN\}\}/g, domain)
    .replace(/\{\{WWW_ROOT\}\}/g, path.join(cfg.wwwDir, slug))
    .replace(/\{\{HOST_API_PORT\}\}/g, String(cfg.bindPort));
  await fsp.mkdir(cfg.nginxSitesDir, { recursive: true });
  const target = nginxSiteConfPath(slug);
  const tmp = target + '.tmp';
  await fsp.writeFile(tmp, rendered, { mode: 0o644 });
  await fsp.rename(tmp, target);
}

export async function removeSiteConf(slug: string): Promise<void> {
  try { await fsp.unlink(nginxSiteConfPath(slug)); } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
}

export function nginxReload(): Promise<{ ok: boolean; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn('nginx', ['-s', 'reload'], { stdio: ['ignore', 'pipe', 'pipe'] });
    const err: Buffer[] = [];
    child.stderr.on('data', (d) => err.push(Buffer.from(d)));
    child.on('error', (e) => resolve({ ok: false, stderr: e.message }));
    child.on('close', (code) => resolve({ ok: code === 0, stderr: Buffer.concat(err).toString('utf8') }));
  });
}

export function nginxTest(): Promise<{ ok: boolean; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn('nginx', ['-t'], { stdio: ['ignore', 'pipe', 'pipe'] });
    const err: Buffer[] = [];
    child.stderr.on('data', (d) => err.push(Buffer.from(d)));
    child.on('error', (e) => resolve({ ok: false, stderr: e.message }));
    child.on('close', (code) => resolve({ ok: code === 0, stderr: Buffer.concat(err).toString('utf8') }));
  });
}

// Read the first server_name directive from our per-site config — used by
// /pdf-stream to validate Referer.
export function readConfiguredHosts(slug: string): string[] {
  try {
    const content = fs.readFileSync(nginxSiteConfPath(slug), 'utf8');
    const m = content.match(/server_name\s+([^;]+);/);
    if (!m) return [];
    return m[1]
      .split(/\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}
