import { WorkbookDataset } from '../src/data/hseSampleData';
import { buildHseWorkbookBuffer } from '../src/excel/workbookBuilder';
import {
  ServerlessRequest,
  ServerlessResponse,
  normalizeDatasetPayload,
  parseJsonBody,
  sendBuffer,
  sendJson,
} from './_utils';

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  try {
    const raw = (await parseJsonBody(req)) as WorkbookDataset | null;
    if (!raw || !raw.settings || !Array.isArray(raw.incidents)) {
      sendJson(res, 400, { error: 'Invalid workbook dataset payload' });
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
    sendBuffer(res, buffer);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Failed to export Excel workbook',
    });
  }
}
