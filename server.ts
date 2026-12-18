import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { ServerlessRequest, ServerlessResponse } from './api/_utils.ts';
import {
  handleAuthEndpoint,
  handleExportWorkbookEndpoint,
  handlePicturesEndpoint,
  handleSubmissionsEndpoint,
  handleUsersEndpoint,
  handleVerifyWorkbookEndpoint,
  handleWorkspaceEndpoint,
} from './server/handlers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function wrapHandler(
  fn: (req: ServerlessRequest, res: ServerlessResponse) => Promise<void>
) {
  return (req: express.Request, res: express.Response) => {
    fn(
      req as unknown as ServerlessRequest,
      res as unknown as ServerlessResponse
    ).catch((err) => {
      if (!res.headersSent) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Internal server error',
        });
      }
    });
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.all('/api/auth', wrapHandler(handleAuthEndpoint));
  app.all('/api/workspace', wrapHandler(handleWorkspaceEndpoint));
  app.all('/api/submissions', wrapHandler(handleSubmissionsEndpoint));
  app.all('/api/users', wrapHandler(handleUsersEndpoint));
  app.all('/api/pictures', wrapHandler(handlePicturesEndpoint));
  app.all('/api/export-workbook', wrapHandler(handleExportWorkbookEndpoint));
  app.all('/api/verify-workbook', wrapHandler(handleVerifyWorkbookEndpoint));

  const distDir = path.join(__dirname, 'dist');
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' &&
      fs.existsSync(path.join(distDir, 'index.html')));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ITSWF HSE KPI & CAPA Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
