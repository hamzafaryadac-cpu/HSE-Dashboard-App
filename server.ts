import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  DEFAULT_SETTINGS,
  WorkbookDataset,
  createSampleDataset,
} from './src/data/hseSampleData';
import { buildHseWorkbookBuffer } from './src/excel/workbookBuilder';
import { verifyWorkbook } from './src/excel/verifyWorkbook';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function normalizeDatasetPayload(payload: WorkbookDataset): WorkbookDataset {
  const s = payload.settings || ({} as Partial<WorkbookDataset['settings']>);
  return {
    settings: {
      ...DEFAULT_SETTINGS,
      ...s,
      targets: { ...DEFAULT_SETTINGS.targets, ...(s.targets || {}) },
      customLists: { ...DEFAULT_SETTINGS.customLists, ...(s.customLists || {}) },
      kpiFormulaOverrides: {
        ...DEFAULT_SETTINGS.kpiFormulaOverrides,
        ...(s.kpiFormulaOverrides || {}),
      },
      customKpis: Array.isArray(s.customKpis) ? s.customKpis : DEFAULT_SETTINGS.customKpis,
    },
    hours: Array.isArray(payload.hours) ? payload.hours : [],
    incidents: Array.isArray(payload.incidents) ? payload.incidents : [],
    capas: Array.isArray(payload.capas) ? payload.capas : [],
    inspections: Array.isArray(payload.inspections) ? payload.inspections : [],
    training: Array.isArray(payload.training) ? payload.training : [],
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  const defaultDataset = createSampleDataset();
  let cachedDefaultBuffer = await buildHseWorkbookBuffer(defaultDataset);
  let cachedVerification = await verifyWorkbook(defaultDataset);

  // Ensure static public copy is up to date
  const publicDir = path.join(__dirname, 'public');
  fs.mkdirSync(publicDir, { recursive: true });
  fs.writeFileSync(path.join(publicDir, 'HSE_KPI_CAPA_Dashboard_2026.xlsx'), cachedDefaultBuffer);

  app.get('/api/workbook-data', (_req, res) => {
    res.json({
      dataset: defaultDataset,
      verification: cachedVerification,
    });
  });

  app.get('/api/download-workbook', (_req, res) => {
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="ITSWF_Dashboard_HSE_CAPA_2026.xlsx"'
    );
    res.send(cachedDefaultBuffer);
  });

  app.post('/api/export-workbook', async (req, res) => {
    try {
      const raw = req.body as WorkbookDataset;
      if (!raw || !raw.settings || !Array.isArray(raw.incidents)) {
        res.status(400).json({ error: 'Invalid workbook dataset payload' });
        return;
      }
      const payload = normalizeDatasetPayload(raw);
      const safeTitle =
        (payload.settings.dashboardTitle || 'ITSWF Dashboard')
          .replace(/[^A-Za-z0-9_-]+/g, '_')
          .replace(/^_+|_+$/g, '') || 'ITSWF_Dashboard';
      const fileName = `${safeTitle}_HSE_CAPA_${payload.settings.reportingYear}.xlsx`;

      const buffer = await buildHseWorkbookBuffer(payload);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.send(buffer);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate Excel workbook',
      });
    }
  });

  app.post('/api/verify-workbook', async (req, res) => {
    try {
      const raw = req.body as WorkbookDataset;
      const payload = raw && raw.settings ? normalizeDatasetPayload(raw) : createSampleDataset();
      const result = await verifyWorkbook(payload);
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Verification failed',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ITSWF HSE KPI & CAPA Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
