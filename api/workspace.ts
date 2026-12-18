import { sendJson, ServerlessRequest, ServerlessResponse } from './_utils';
import { handleWorkspaceEndpoint } from '../server/handlers';

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  try {
    await handleWorkspaceEndpoint(req, res);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Workspace request failed',
    });
  }
}
