import type { FastifyInstance } from 'fastify';
import { spawn } from 'node:child_process';
import { loadConfig } from '../config';

// Run git pull + npm ci --production + npm run build + systemctl restart.
// Protected by bearer middleware (registered globally).
export async function selfUpdateRoutes(app: FastifyInstance) {
  app.post('/self-update', async (_req, reply) => {
    const cfg = loadConfig();

    // Use a single shell pipeline to preserve exit status and output order.
    // systemctl restart is the LAST step; the reply may get cut off if the child is killed.
    // To avoid 502s, we detach systemctl with `at now` style approach — simpler: just log result
    // and call systemctl in background, letting the reply flush first.
    const script = [
      'set -eu',
      `cd "${cfg.repoDir}"`,
      'git pull --ff-only',
      // renderer needs dev deps (typescript) to build — install without --omit=dev, then prune.
      '(cd renderer && npm ci --no-audit --no-fund && npm run build && npm prune --omit=dev)',
      '(cd host-api && npm ci --no-audit --no-fund && npm run build && npm prune --omit=dev)',
      // Schedule restart after reply flushes. setsid detaches from our process group so the
      // killing of the shell we're about to exit from doesn't cascade to systemctl.
      'nohup bash -c "sleep 1; sudo systemctl restart ff-host-api" >/dev/null 2>&1 </dev/null &',
    ].join('\n');

    const result = await runShell(script);
    if (!result.ok) {
      reply.code(500);
      return { ok: false, code: result.code, stderr: result.stderr.slice(-4000) };
    }
    // Systemd will restart us in ~1s after this response flushes.
    return { ok: true, restarting: true, stdout_tail: result.stdout.slice(-2000) };
  });
}

function runShell(script: string): Promise<{ ok: boolean; code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn('bash', ['-c', script], { stdio: ['ignore', 'pipe', 'pipe'], detached: false });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    child.stdout.on('data', (d) => out.push(Buffer.from(d)));
    child.stderr.on('data', (d) => err.push(Buffer.from(d)));
    child.on('error', (e) => resolve({ ok: false, code: -1, stdout: '', stderr: e.message }));
    child.on('close', (code) => resolve({
      ok: code === 0,
      code: code ?? -1,
      stdout: Buffer.concat(out).toString('utf8'),
      stderr: Buffer.concat(err).toString('utf8'),
    }));
  });
}
