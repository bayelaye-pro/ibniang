/// <reference types="node" />
import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AdminCodeService } from './server/adminCodeService.ts';
import {
  buildHttpsRedirectUrl,
  isHttpsRequest,
  resolveTlsServerConfig,
  shouldRedirectToHttps,
} from './server/httpsConfig.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const adminCodeService = new AdminCodeService({
  sessionSecret: process.env.ADMIN_SESSION_SECRET,
  getEnvCode: () => (process.env.ADMIN_ACCESS_CODE || '123456').trim(),
  tokenTtlMs: 20_000,
});

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice('Bearer '.length).trim();
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    if (shouldRedirectToHttps(req, process.env.NODE_ENV)) {
      const target = buildHttpsRedirectUrl(req.headers.host, req.originalUrl);
      if (target) {
        res.redirect(301, target);
        return;
      }
    }

    if (isHttpsRequest(req)) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    next();
  });

  app.use(express.json({ limit: '16kb' }));

  app.get('/api/admin/code-status', (_req: Request, res: Response) => {
    res.json({
      mode: adminCodeService.getMode(),
    });
  });

  app.post('/api/admin/setup-code', (req: Request, res: Response) => {
    const body = req.body as { code?: unknown } | undefined;
    const result = adminCodeService.setupInitialCode(body?.code);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({
      verified: true,
      mode: result.mode,
      token: result.token,
      expiresAt: result.expiresAt,
    });
  });

  app.post('/api/admin/verify-code', (req: Request, res: Response) => {
    const body = req.body as { code?: unknown } | undefined;
    const clientKey = req.ip || 'local';
    const result = adminCodeService.verifyCode(body?.code, clientKey);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({
      verified: true,
      mode: result.mode,
      token: result.token,
      expiresAt: result.expiresAt,
    });
  });

  app.get('/api/admin/session', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!adminCodeService.verifyToken(token)) {
      res.status(401).json({ verified: false, error: 'Session administrateur invalide ou expirée.' });
      return;
    }
    res.json({
      verified: true,
      mode: adminCodeService.getMode(),
    });
  });

  const tlsConfig = resolveTlsServerConfig(process.env);
  const server = tlsConfig ? https.createServer(tlsConfig, app) : http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
      res.type('application/json').sendFile(path.join(distDir, '.well-known/assetlinks.json'));
    });
    app.use(express.static(distDir, { dotfiles: 'allow' }));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    const protocol = tlsConfig ? 'https' : 'http';
    console.log(`${protocol.toUpperCase()} server listening on ${protocol}://0.0.0.0:${PORT}`);
  });
}

void startServer();
