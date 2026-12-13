/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import type { Request } from 'express';

export interface TlsCertificateConfig {
  cert: Buffer;
  key: Buffer;
  ca?: Buffer;
}

const VALID_HOST_HEADER_REGEX = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/;

export function resolveTlsServerConfig(
  env: Record<string, string | undefined> = process.env
): TlsCertificateConfig | null {
  const certPath = env.TLS_CERT_PATH?.trim() || '';
  const keyPath = env.TLS_KEY_PATH?.trim() || '';
  const caPath = env.TLS_CA_PATH?.trim() || '';

  if (!certPath && !keyPath) {
    return null;
  }

  if (!certPath || !keyPath) {
    throw new Error(
      'Configuration TLS incomplète : définissez à la fois TLS_CERT_PATH et TLS_KEY_PATH.'
    );
  }

  const resolvedCertPath = path.resolve(certPath);
  const resolvedKeyPath = path.resolve(keyPath);

  if (!fs.existsSync(resolvedCertPath)) {
    throw new Error(`Certificat TLS introuvable : ${resolvedCertPath}`);
  }
  if (!fs.existsSync(resolvedKeyPath)) {
    throw new Error(`Clé privée TLS introuvable : ${resolvedKeyPath}`);
  }

  const config: TlsCertificateConfig = {
    cert: fs.readFileSync(resolvedCertPath),
    key: fs.readFileSync(resolvedKeyPath),
  };

  if (caPath) {
    const resolvedCaPath = path.resolve(caPath);
    if (!fs.existsSync(resolvedCaPath)) {
      throw new Error(`Chaîne CA TLS introuvable : ${resolvedCaPath}`);
    }
    config.ca = fs.readFileSync(resolvedCaPath);
  }

  return config;
}

export function getForwardedProto(req: Pick<Request, 'headers'>): string | null {
  const raw = req.headers['x-forwarded-proto'];
  if (typeof raw !== 'string') return null;
  const first = raw.split(',')[0]?.trim().toLowerCase();
  return first || null;
}

export function isHttpsRequest(req: Pick<Request, 'secure' | 'headers'>): boolean {
  if (req.secure) return true;
  return getForwardedProto(req) === 'https';
}

export function shouldRedirectToHttps(
  req: Pick<Request, 'secure' | 'headers' | 'method'>,
  nodeEnv: string | undefined = process.env.NODE_ENV
): boolean {
  if (nodeEnv !== 'production') return false;
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  if (req.secure) return false;
  return getForwardedProto(req) === 'http';
}

export function buildHttpsRedirectUrl(
  hostHeader: string | undefined,
  originalUrl: string
): string | null {
  if (typeof hostHeader !== 'string') return null;
  const host = hostHeader.trim();
  if (!VALID_HOST_HEADER_REGEX.test(host)) {
    return null;
  }
  const safePath = originalUrl.startsWith('/') ? originalUrl : '/';
  return `https://${host}${safePath}`;
}
