import { spawn } from 'node:child_process';
import { loadConfig } from '../config';
import { isValidDomain } from './nginx';

export interface CertbotResult {
  ok: boolean;
  code: number;
  stdout: string;
  stderr: string;
}

// certbot --nginx -d <domain> --non-interactive --agree-tos -m <email>
// Admin is responsible for DNS preflight before calling this.
export function runCertbot(domain: string): Promise<CertbotResult> {
  if (!isValidDomain(domain)) {
    return Promise.resolve({ ok: false, code: -1, stdout: '', stderr: `invalid_domain: ${domain}` });
  }
  const cfg = loadConfig();
  const args = [
    '--nginx',
    '-d', domain,
    '--non-interactive',
    '--agree-tos',
    '-m', cfg.adminEmail,
  ];
  return new Promise((resolve) => {
    // Via sudoers rule — ff-host user may run `sudo certbot` without a password.
    const child = spawn('sudo', ['-n', 'certbot', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    child.stdout.on('data', (d) => out.push(Buffer.from(d)));
    child.stderr.on('data', (d) => err.push(Buffer.from(d)));
    child.on('error', (e) => resolve({ ok: false, code: -1, stdout: '', stderr: e.message }));
    child.on('close', (code) => {
      resolve({
        ok: code === 0,
        code: code ?? -1,
        stdout: Buffer.concat(out).toString('utf8'),
        stderr: Buffer.concat(err).toString('utf8'),
      });
    });
  });
}
