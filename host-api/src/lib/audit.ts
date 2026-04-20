import * as fs from 'node:fs';
import * as path from 'node:path';
import { loadConfig } from '../config';

export interface AuditEntry {
  ts: string;             // ISO-8601
  route: string;          // e.g. "PUT /sites/:slug"
  slug?: string;
  actor_ip: string;
  status: number;
  note?: string;
}

// Append-only JSONL. MUST NOT include tokens, request bodies, file bytes.
export function audit(entry: AuditEntry): void {
  const cfg = loadConfig();
  try {
    fs.mkdirSync(path.dirname(cfg.auditFile), { recursive: true });
    fs.appendFileSync(cfg.auditFile, JSON.stringify(entry) + '\n', { mode: 0o640 });
  } catch (e) {
    // Do not crash the request on audit-write failure; just log to stderr.
    // This is acceptable for MVP — production can alert on a missing audit line.
    process.stderr.write(`audit_write_failed: ${(e as Error).message}\n`);
  }
}
