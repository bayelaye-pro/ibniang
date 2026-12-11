/// <reference types="node" />
import {
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';

export type AdminCodeMode = 'env' | 'claimed' | 'unclaimed';

export interface AdminTokenPayload {
  sub: 'concentrix-admin-gate';
  iat: number;
  exp: number;
  nonce: string;
}

export interface RateLimitEntry {
  count: number;
  windowStartMs: number;
}

const MIN_CODE_LENGTH = 4;
const MAX_CODE_LENGTH = 64;
const DEFAULT_TOKEN_TTL_MS = 2 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 5 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 8;

export class AdminCodeService {
  private readonly sessionSecret: Buffer;
  private claimedRecord: { salt: Buffer; hash: Buffer } | null = null;
  private readonly failedAttempts = new Map<string, RateLimitEntry>();
  private readonly getEnvCode: () => string;
  private readonly tokenTtlMs: number;

  constructor(options?: {
    sessionSecret?: string;
    getEnvCode?: () => string;
    tokenTtlMs?: number;
  }) {
    this.sessionSecret = options?.sessionSecret
      ? createHash('sha256').update(options.sessionSecret).digest()
      : randomBytes(32);
    this.getEnvCode =
      options?.getEnvCode ?? (() => (process.env.ADMIN_ACCESS_CODE ?? '').trim());
    this.tokenTtlMs =
      typeof options?.tokenTtlMs === 'number' && options.tokenTtlMs > 0
        ? options.tokenTtlMs
        : DEFAULT_TOKEN_TTL_MS;
  }

  getMode(): AdminCodeMode {
    if (this.getEnvCode().length > 0) {
      return 'env';
    }
    return this.claimedRecord ? 'claimed' : 'unclaimed';
  }

  validateCodeFormat(rawCode: unknown): { ok: true; code: string } | { ok: false; error: string } {
    if (typeof rawCode !== 'string') {
      return { ok: false, error: 'Le code administrateur est requis.' };
    }
    const trimmed = rawCode.trim();
    if (trimmed.length < MIN_CODE_LENGTH || trimmed.length > MAX_CODE_LENGTH) {
      return {
        ok: false,
        error: `Le code doit contenir entre ${MIN_CODE_LENGTH} et ${MAX_CODE_LENGTH} caractères.`,
      };
    }
    return { ok: true, code: trimmed };
  }

  isRateLimited(clientKey: string, nowMs = Date.now()): boolean {
    const entry = this.failedAttempts.get(clientKey);
    if (!entry) return false;
    if (nowMs - entry.windowStartMs > RATE_WINDOW_MS) {
      this.failedAttempts.delete(clientKey);
      return false;
    }
    return entry.count >= MAX_FAILED_ATTEMPTS;
  }

  private recordFailure(clientKey: string, nowMs = Date.now()): void {
    const entry = this.failedAttempts.get(clientKey);
    if (!entry || nowMs - entry.windowStartMs > RATE_WINDOW_MS) {
      this.failedAttempts.set(clientKey, { count: 1, windowStartMs: nowMs });
      return;
    }
    entry.count += 1;
  }

  private clearFailures(clientKey: string): void {
    this.failedAttempts.delete(clientKey);
  }

  setupInitialCode(
    rawCode: unknown,
    nowMs = Date.now()
  ):
    | { ok: true; token: string; expiresAt: number; mode: AdminCodeMode }
    | { ok: false; status: number; error: string } {
    if (this.getMode() !== 'unclaimed') {
      return {
        ok: false,
        status: 409,
        error: 'Un code administrateur est déjà configuré sur le serveur.',
      };
    }

    const parsed = this.validateCodeFormat(rawCode);
    if (!parsed.ok) {
      return { ok: false, status: 400, error: parsed.error };
    }

    const salt = randomBytes(16);
    const hash = scryptSync(parsed.code, salt, 64);
    this.claimedRecord = { salt, hash };

    const issued = this.issueToken(nowMs);
    return {
      ok: true,
      token: issued.token,
      expiresAt: issued.expiresAt,
      mode: this.getMode(),
    };
  }

  verifyCode(
    rawCode: unknown,
    clientKey = 'local',
    nowMs = Date.now()
  ):
    | { ok: true; token: string; expiresAt: number; mode: AdminCodeMode }
    | { ok: false; status: number; error: string } {
    if (this.isRateLimited(clientKey, nowMs)) {
      return {
        ok: false,
        status: 429,
        error: 'Trop de tentatives incorrectes. Réessayez dans quelques minutes.',
      };
    }

    const mode = this.getMode();
    if (mode === 'unclaimed') {
      return {
        ok: false,
        status: 409,
        error: 'Aucun code administrateur configuré. Définissez le code initial.',
      };
    }

    const parsed = this.validateCodeFormat(rawCode);
    if (!parsed.ok) {
      this.recordFailure(clientKey, nowMs);
      return { ok: false, status: 400, error: parsed.error };
    }

    let matched = false;
    if (mode === 'env') {
      const expectedDigest = createHash('sha256').update(this.getEnvCode()).digest();
      const candidateDigest = createHash('sha256').update(parsed.code).digest();
      matched = timingSafeEqual(expectedDigest, candidateDigest);
    } else if (this.claimedRecord) {
      const candidateHash = scryptSync(parsed.code, this.claimedRecord.salt, 64);
      matched = timingSafeEqual(this.claimedRecord.hash, candidateHash);
    }

    if (!matched) {
      this.recordFailure(clientKey, nowMs);
      return {
        ok: false,
        status: 401,
        error: 'Code administrateur incorrect.',
      };
    }

    this.clearFailures(clientKey);
    const issued = this.issueToken(nowMs);
    return {
      ok: true,
      token: issued.token,
      expiresAt: issued.expiresAt,
      mode,
    };
  }

  issueToken(nowMs = Date.now()): { token: string; expiresAt: number } {
    const expiresAt = nowMs + this.tokenTtlMs;
    const payload: AdminTokenPayload = {
      sub: 'concentrix-admin-gate',
      iat: nowMs,
      exp: expiresAt,
      nonce: randomBytes(12).toString('hex'),
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signature = createHmac('sha256', this.sessionSecret)
      .update(encodedPayload)
      .digest('base64url');
    return {
      token: `${encodedPayload}.${signature}`,
      expiresAt,
    };
  }

  verifyToken(token: unknown, nowMs = Date.now()): boolean {
    if (typeof token !== 'string' || !token.includes('.')) {
      return false;
    }
    const parts = token.split('.');
    if (parts.length !== 2) return false;

    const [encodedPayload, providedSig] = parts;
    if (!encodedPayload || !providedSig) return false;

    const expectedSig = createHmac('sha256', this.sessionSecret)
      .update(encodedPayload)
      .digest('base64url');

    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (providedBuf.length !== expectedBuf.length) {
      return false;
    }
    if (!timingSafeEqual(providedBuf, expectedBuf)) {
      return false;
    }

    try {
      const parsed = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8')
      ) as Partial<AdminTokenPayload>;
      if (parsed.sub !== 'concentrix-admin-gate') return false;
      if (typeof parsed.exp !== 'number' || parsed.exp <= nowMs) return false;
      return true;
    } catch {
      return false;
    }
  }
}
