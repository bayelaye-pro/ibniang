/// <reference types="node" />
import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AdminCodeService } from './server/adminCodeService.ts';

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
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/admin/code-status', (_req: Request, res: Response) => {
    res.json({ mode: adminCodeService.getMode() });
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
    res.json({ verified: true, mode: adminCodeService.getMode() });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
