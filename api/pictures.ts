import { sendJson, ServerlessRequest, ServerlessResponse } from './_utils';
import { handlePicturesEndpoint } from '../server/handlers';

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  try {
    await handlePicturesEndpoint(req, res);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Picture management request failed',
    });
  }
}
