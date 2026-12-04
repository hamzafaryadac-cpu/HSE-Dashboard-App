import { createSampleDataset } from '../src/data/hseSampleData';
import { buildHseWorkbookBuffer } from '../src/excel/workbookBuilder';
import { ServerlessRequest, ServerlessResponse, sendBuffer, sendJson } from './_utils';

let cachedBuffer: Buffer | null = null;

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  try {
    if (!cachedBuffer) {
      const ds = createSampleDataset();
      cachedBuffer = await buildHseWorkbookBuffer(ds);
    }
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="ITSWF_Dashboard_HSE_CAPA_2026.xlsx"'
    );
    sendBuffer(res, cachedBuffer);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Failed to download workbook',
    });
  }
}
