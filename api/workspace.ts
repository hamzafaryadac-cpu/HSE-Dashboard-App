import { sendJson, type ServerlessRequest, type ServerlessResponse } from './_utils.ts';
import { handleWorkspaceEndpoint } from '../server/handlers.ts';

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  try {
    await handleWorkspaceEndpoint(req, res);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Workspace request failed',
    });
  }
}
