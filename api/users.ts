import { sendJson, ServerlessRequest, ServerlessResponse } from './_utils';
import { handleUsersEndpoint } from '../server/handlers';

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  try {
    await handleUsersEndpoint(req, res);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'User management request failed',
    });
  }
}
