import { sendJson, type ServerlessRequest, type ServerlessResponse } from './_utils.ts';
import { handleExportWorkbookEndpoint } from '../server/handlers.ts';

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  try {
    await handleExportWorkbookEndpoint(req, res);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Failed to generate Excel workbook',
    });
  }
}
