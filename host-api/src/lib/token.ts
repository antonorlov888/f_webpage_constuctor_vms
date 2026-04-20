import * as crypto from 'node:crypto';
import { loadConfig } from '../config';

// HS256 JWT, 60 s TTL, bound to {slug, documentId, sessionId}, single-use nonce.
// In-memory used-nonce Set is acceptable for MVP — restart invalidates in flight tokens.

export interface StreamTokenClaims {
  slug: string;
  did: string;   // document id
  sid: string;   // session id (client-generated, opaque to us)
  nonce: string; // random, single-use
  iat: number;   // epoch seconds
  exp: number;   // epoch seconds
}

const TTL_SECONDS = 60;
const usedNonces = new Set<string>();
// Periodic GC — drop nonces older than 2*TTL. We store nonce -> exp via a side map.
const nonceExp = new Map<string, number>();

function gcNonces(now: number) {
  // Amortized cleanup; called on every verify.
  for (const [n, exp] of nonceExp) {
    if (exp < now) { nonceExp.delete(n); usedNonces.delete(n); }
  }
}

function b64url(buf: Buffer | string): string {
  return Buffer.from(buf).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}
function b64urlDecode(s: string): Buffer {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
}

export function signStreamToken(slug: string, documentId: string, sessionId: string): { token: string; expires_in: number } {
  const cfg = loadConfig();
  const now = Math.floor(Date.now() / 1000);
  const claims: StreamTokenClaims = {
    slug, did: documentId, sid: sessionId,
    nonce: crypto.randomBytes(16).toString('hex'),
    iat: now, exp: now + TTL_SECONDS,
  };
  const header = { alg: 'HS256', typ: 'JWT' };
  const h = b64url(JSON.stringify(header));
  const p = b64url(JSON.stringify(claims));
  const sig = b64url(crypto.createHmac('sha256', cfg.tokenSecret).update(`${h}.${p}`).digest());
  return { token: `${h}.${p}.${sig}`, expires_in: TTL_SECONDS };
}

export interface VerifyResult { ok: true; claims: StreamTokenClaims } | { ok: false; error: string }

export function verifyStreamToken(token: string, expected: { slug: string; documentId: string }): VerifyResult {
  const cfg = loadConfig();
  const now = Math.floor(Date.now() / 1000);
  gcNonces(now);
  const parts = token.split('.');
  if (parts.length !== 3) return { ok: false, error: 'malformed' };
  const [h, p, s] = parts;
  const expected_sig = b64url(crypto.createHmac('sha256', cfg.tokenSecret).update(`${h}.${p}`).digest());
  const a = Buffer.from(s); const b = Buffer.from(expected_sig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, error: 'bad_signature' };

  let claims: StreamTokenClaims;
  try {
    claims = JSON.parse(b64urlDecode(p).toString('utf8')) as StreamTokenClaims;
  } catch {
    return { ok: false, error: 'bad_claims' };
  }
  if (claims.exp < now) return { ok: false, error: 'expired' };
  if (claims.slug !== expected.slug) return { ok: false, error: 'slug_mismatch' };
  if (claims.did !== expected.documentId) return { ok: false, error: 'doc_mismatch' };

  if (usedNonces.has(claims.nonce)) return { ok: false, error: 'reused' };
  usedNonces.add(claims.nonce);
  nonceExp.set(claims.nonce, claims.exp + TTL_SECONDS);  // keep record briefly past expiry

  return { ok: true, claims };
}

// For tests only — reset internal state between runs.
export function _resetTokenState(): void {
  usedNonces.clear();
  nonceExp.clear();
}
