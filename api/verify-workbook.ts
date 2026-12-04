import { createSampleDataset, WorkbookDataset } from '../src/data/hseSampleData';
import { verifyWorkbook } from '../src/excel/verifyWorkbook';
import {
  ServerlessRequest,
  ServerlessResponse,
  normalizeDatasetPayload,
  parseJsonBody,
  sendJson,
} from './_utils';

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  try {
    const raw = (await parseJsonBody(req)) as WorkbookDataset | null;
    const payload = raw && raw.settings ? normalizeDatasetPayload(raw) : createSampleDataset();
    const result = await verifyWorkbook(payload);
    sendJson(res, 200, result);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Verification failed',
    });
  }
}
