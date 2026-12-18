import { sendJson, ServerlessRequest, ServerlessResponse } from './_utils';
import { handleExportWorkbookEndpoint } from '../server/handlers';

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  try {
    await handleExportWorkbookEndpoint(req, res);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Failed to generate Excel workbook',
    });
  }
}
