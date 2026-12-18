import { sendJson, type ServerlessRequest, type ServerlessResponse } from './_utils.ts';
import { handleSubmissionsEndpoint } from '../server/handlers.ts';

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  try {
    await handleSubmissionsEndpoint(req, res);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Submissions request failed',
    });
  }
}
