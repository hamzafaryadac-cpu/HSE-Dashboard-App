import type { IncomingMessage, ServerResponse } from 'http';
import { DEFAULT_SETTINGS, type WorkbookDataset } from '../src/data/hseSampleData.ts';

export interface ServerlessRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[]>;
}

export interface ServerlessResponse extends ServerResponse {
  status: (code: number) => ServerlessResponse;
  json: (data: unknown) => void;
  send: (body: unknown) => void;
}

export function normalizeDatasetPayload(payload: Partial<WorkbookDataset> | null | undefined): WorkbookDataset {
  const s = payload?.settings || ({} as Partial<WorkbookDataset['settings']>);
  return {
    settings: {
      ...DEFAULT_SETTINGS,
      ...s,
      targets: { ...DEFAULT_SETTINGS.targets, ...(s.targets || {}) },
      customLists: { ...DEFAULT_SETTINGS.customLists, ...(s.customLists || {}) },
      kpiFormulaOverrides: {
        ...DEFAULT_SETTINGS.kpiFormulaOverrides,
        ...(s.kpiFormulaOverrides || {}),
      },
      customKpis: Array.isArray(s.customKpis) ? s.customKpis : DEFAULT_SETTINGS.customKpis,
    },
    hours: Array.isArray(payload?.hours) ? payload.hours : [],
    incidents: Array.isArray(payload?.incidents) ? payload.incidents : [],
    capas: Array.isArray(payload?.capas) ? payload.capas : [],
    inspections: Array.isArray(payload?.inspections) ? payload.inspections : [],
    training: Array.isArray(payload?.training) ? payload.training : [],
  };
}

export async function parseJsonBody(req: ServerlessRequest): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body);
      } catch {
        return null;
      }
    }
    return req.body;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function sendJson(res: ServerlessResponse, statusCode: number, data: unknown) {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json(data);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

export function sendBuffer(res: ServerlessResponse, buffer: Buffer) {
  if (typeof res.status === 'function' && typeof res.send === 'function') {
    res.status(200).send(buffer);
    return;
  }
  res.statusCode = 200;
  res.end(buffer);
}
