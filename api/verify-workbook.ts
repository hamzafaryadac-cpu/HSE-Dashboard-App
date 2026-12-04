import { sendJson, ServerlessRequest, ServerlessResponse } from './_utils';
import { handleVerifyWorkbookEndpoint } from '../server/handlers';

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  try {
    await handleVerifyWorkbookEndpoint(req, res);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Verification failed',
    });
  }
}
