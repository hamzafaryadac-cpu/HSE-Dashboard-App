import { createSampleDataset } from '../src/data/hseSampleData';
import { verifyWorkbook, VerificationResult } from '../src/excel/verifyWorkbook';
import { ServerlessRequest, ServerlessResponse, sendJson } from './_utils';

let cachedVerification: VerificationResult | null = null;

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method && req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  try {
    const dataset = createSampleDataset();
    if (!cachedVerification) {
      cachedVerification = await verifyWorkbook(dataset);
    }
    sendJson(res, 200, {
      dataset,
      verification: cachedVerification,
    });
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Failed to load workbook data',
    });
  }
}
