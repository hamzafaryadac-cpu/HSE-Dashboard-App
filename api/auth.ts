import { sendJson, ServerlessRequest, ServerlessResponse } from './_utils';
import { handleAuthEndpoint } from '../server/handlers';

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  try {
    await handleAuthEndpoint(req, res);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Authentication request failed',
    });
  }
}
