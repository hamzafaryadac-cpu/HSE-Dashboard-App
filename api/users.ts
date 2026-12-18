import { sendJson, type ServerlessRequest, type ServerlessResponse } from './_utils.ts';
import { handleUsersEndpoint } from '../server/handlers.ts';

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  try {
    await handleUsersEndpoint(req, res);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'User management request failed',
    });
  }
}
