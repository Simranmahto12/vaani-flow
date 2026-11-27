import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { Request, Response, NextFunction } from 'express';
import type { ModuleId, SupportedLanguage, TradeType, UserProfile, UserRole } from '../shared/types';

export const SESSION_COOKIE_NAME = 'vf_session';
const SESSION_TTL_DAYS = 14;

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(db: DatabaseSync, userId: string): { rawToken: string; expiresAt: string } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const expiresAt = expires.toISOString();

  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
  ).run(tokenHash, userId, expiresAt, now.toISOString());

  return { rawToken, expiresAt };
}

export function parseCookies(cookieHeader?: string): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

export function setSessionCookie(res: Response, rawToken: string, expiresAt: string) {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    expires: new Date(expiresAt),
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
}

export function mapUserRow(row: Record<string, unknown>): UserProfile {
  let modules: ModuleId[] = ['billing', 'khatabook', 'inventory', 'calculator', 'analytics'];
  try {
    modules = JSON.parse(String(row.modules_json ?? '[]'));
  } catch {
    // keep default
  }
  return {
    id: String(row.id),
    name: String(row.name),
    phone: String(row.phone ?? ''),
    email: String(row.email ?? ''),
    role: (row.role as UserRole) || 'shopkeeper',
    trade: (row.trade as TradeType) || 'Kirana',
    language: (row.language as SupportedLanguage) || 'Hinglish',
    modules,
    businessName: String(row.business_name ?? ''),
    businessPhone: String(row.business_phone ?? ''),
    businessAddress: String(row.business_address ?? ''),
    gstin: String(row.gstin ?? ''),
    onboardingCompleted: Boolean(row.onboarding_completed),
    isDemo: Boolean(row.is_demo),
    createdAt: String(row.created_at),
  };
}

export function getUserFromRequest(db: DatabaseSync, req: Request): UserProfile | null {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(tokenHash, new Date().toISOString()) as Record<string, unknown> | undefined;

  if (!row) return null;
  return mapUserRow(row);
}

export function requireAuth(db: DatabaseSync) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = getUserFromRequest(db, req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    (req as Request & { user: UserProfile }).user = user;
    next();
  };
}
