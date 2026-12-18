import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { del, list, put } from '@vercel/blob';
import {
  DEFAULT_SETTINGS,
  type WorkbookDataset,
  createSampleDataset,
} from '../src/data/hseSampleData.ts';
import type {
  ActivityLogEntry,
  ApprovedPicture,
  MergeSubmission,
  PublicUser,
  UserRole,
} from '../src/types/collaboration.ts';

export interface StoredUserRecord {
  id: string;
  userId: string;
  name: string;
  role: UserRole;
  passwordHash: string;
  salt: string;
  createdAt: string;
  active: boolean;
}

export interface ClaimedAdminRecord {
  userId: string;
  name: string;
  passwordHash: string;
  salt: string;
  updatedAt: string;
}

export interface AppStore {
  version: number;
  signingSecret: string;
  adminClaimed: ClaimedAdminRecord | null;
  users: StoredUserRecord[];
  masterDataset: WorkbookDataset;
  approvedPictures: ApprovedPicture[];
  submissions: MergeSubmission[];
  activityLog: ActivityLogEntry[];
}

export type StorageBackendMode =
  | 'vercel-kv-blob'
  | 'vercel-kv'
  | 'vercel-blob'
  | 'local-disk'
  | 'ephemeral-tmp';

const STORE_KEY = 'itswf:app_store_v1';
const BLOB_STORE_PATH = 'itswf/itswf-store.json';

function getKvConfig(): { url: string; token: string } | null {
  const url = (
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    ''
  ).trim();
  const token = (
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    ''
  ).trim();
  if (url && token) {
    return { url: url.replace(/\/+$/, ''), token };
  }
  return null;
}

function getBlobToken(): string | null {
  const token = (process.env.BLOB_READ_WRITE_TOKEN || '').trim();
  return token || null;
}

export function detectStorageMode(): StorageBackendMode {
  const kv = getKvConfig();
  const blob = getBlobToken();
  if (kv && blob) return 'vercel-kv-blob';
  if (kv) return 'vercel-kv';
  if (blob) return 'vercel-blob';
  if (process.env.VERCEL === '1') return 'ephemeral-tmp';
  return 'local-disk';
}

function getLocalStorePath(): string {
  if (process.env.VERCEL === '1') {
    return path.join(os.tmpdir(), 'itswf-store.json');
  }
  const baseDir = path.resolve(process.cwd(), '.data');
  const target = path.resolve(baseDir, 'itswf-store.json');
  if (!target.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return target;
}

export function normalizeMasterDataset(
  raw: Partial<WorkbookDataset> | null | undefined
): WorkbookDataset {
  const base = createSampleDataset();
  if (!raw || typeof raw !== 'object') return base;
  const s = raw.settings || ({} as Partial<WorkbookDataset['settings']>);
  return {
    settings: {
      ...DEFAULT_SETTINGS,
      ...s,
      uiTheme: 'navy',
      targets: { ...DEFAULT_SETTINGS.targets, ...(s.targets || {}) },
      customLists: { ...DEFAULT_SETTINGS.customLists, ...(s.customLists || {}) },
      kpiFormulaOverrides: {
        ...DEFAULT_SETTINGS.kpiFormulaOverrides,
        ...(s.kpiFormulaOverrides || {}),
      },
      customKpis: Array.isArray(s.customKpis) ? s.customKpis : DEFAULT_SETTINGS.customKpis,
    },
    hours: Array.isArray(raw.hours) ? raw.hours : base.hours,
    incidents: Array.isArray(raw.incidents) ? raw.incidents : base.incidents,
    capas: Array.isArray(raw.capas) ? raw.capas : base.capas,
    inspections: Array.isArray(raw.inspections) ? raw.inspections : base.inspections,
    training: Array.isArray(raw.training) ? raw.training : base.training,
  };
}

function createInitialStore(): AppStore {
  return {
    version: 1,
    signingSecret: crypto.randomBytes(32).toString('hex'),
    adminClaimed: null,
    users: [],
    masterDataset: createSampleDataset(),
    approvedPictures: [],
    submissions: [],
    activityLog: [],
  };
}

function normalizeStore(raw: Partial<AppStore> | null | undefined): AppStore {
  const base = createInitialStore();
  if (!raw || typeof raw !== 'object') return base;
  return {
    version: 1,
    signingSecret:
      typeof raw.signingSecret === 'string' && raw.signingSecret.length >= 32
        ? raw.signingSecret
        : base.signingSecret,
    adminClaimed: raw.adminClaimed ?? null,
    users: Array.isArray(raw.users) ? raw.users : [],
    masterDataset: normalizeMasterDataset(raw.masterDataset),
    approvedPictures: Array.isArray(raw.approvedPictures) ? raw.approvedPictures : [],
    submissions: Array.isArray(raw.submissions) ? raw.submissions : [],
    activityLog: Array.isArray(raw.activityLog) ? raw.activityLog.slice(0, 150) : [],
  };
}

let inMemoryCache: AppStore | null = null;

async function kvCommand(
  kv: { url: string; token: string },
  command: (string | number)[]
): Promise<unknown> {
  const res = await fetch(kv.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${kv.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });
  if (!res.ok) {
    throw new Error(`KV store HTTP ${res.status}`);
  }
  const data = (await res.json()) as { result?: unknown; error?: string };
  if (data.error) throw new Error(data.error);
  return data.result;
}

export async function loadAppStore(): Promise<AppStore> {
  const kv = getKvConfig();
  const blobToken = getBlobToken();

  if (kv) {
    try {
      const raw = await kvCommand(kv, ['GET', STORE_KEY]);
      if (typeof raw === 'string' && raw.trim()) {
        const parsed = normalizeStore(JSON.parse(raw) as Partial<AppStore>);
        inMemoryCache = parsed;
        return parsed;
      }
      const initial = createInitialStore();
      await kvCommand(kv, ['SET', STORE_KEY, JSON.stringify(initial)]);
      inMemoryCache = initial;
      return initial;
    } catch {
      // Fallback gracefully below if KV unreachable
    }
  }

  if (!kv && blobToken) {
    try {
      const found = await list({ prefix: BLOB_STORE_PATH, token: blobToken });
      const exact = found.blobs.find((b) => b.pathname === BLOB_STORE_PATH);
      if (exact) {
        const r = await fetch(exact.url, {
          headers: { Authorization: `Bearer ${blobToken}` },
        });
        if (r.ok) {
          const parsed = normalizeStore((await r.json()) as Partial<AppStore>);
          inMemoryCache = parsed;
          return parsed;
        }
      }
      const initial = createInitialStore();
      await saveStoreToBlob(initial, blobToken);
      inMemoryCache = initial;
      return initial;
    } catch {
      // Fallback to local/tmp below
    }
  }

  const filePath = getLocalStorePath();
  try {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf8');
      const parsed = normalizeStore(JSON.parse(content) as Partial<AppStore>);
      inMemoryCache = parsed;
      return parsed;
    }
  } catch {
    // Ignore read error and create fresh store
  }

  const store = inMemoryCache || createInitialStore();
  await saveAppStore(store);
  return store;
}

async function saveStoreToBlob(store: AppStore, token: string): Promise<void> {
  const body = JSON.stringify(store);
  try {
    await put(BLOB_STORE_PATH, body, {
      access: 'public',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
      token,
    });
  } catch {
    await put(BLOB_STORE_PATH, body, {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
      token,
    });
  }
}

export async function saveAppStore(store: AppStore): Promise<void> {
  store.activityLog = store.activityLog.slice(0, 150);
  inMemoryCache = store;

  const kv = getKvConfig();
  const blobToken = getBlobToken();

  if (kv) {
    await kvCommand(kv, ['SET', STORE_KEY, JSON.stringify(store)]);
    return;
  }

  if (blobToken) {
    await saveStoreToBlob(store, blobToken);
    return;
  }

  const filePath = getLocalStorePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(store, null, 2), 'utf8');
}

export async function persistPictureAsset(pic: {
  id: string;
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
}): Promise<string | undefined> {
  const token = getBlobToken();
  if (!token) return undefined;
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    pic.dataUrl || ''
  );
  if (!match) return undefined;
  const ext = match[1] === 'image/png' ? 'png' : match[1] === 'image/webp' ? 'webp' : 'jpg';
  const buf = Buffer.from(match[2], 'base64');
  const pathname = `itswf/pictures/${pic.id}.${ext}`;
  try {
    const result = await put(pathname, buf, {
      access: 'public',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: match[1],
      token,
    });
    return result.url;
  } catch {
    try {
      const result = await put(pathname, buf, {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: match[1],
        token,
      });
      return result.url;
    } catch {
      return undefined;
    }
  }
}

export async function deletePictureAsset(blobUrl?: string): Promise<void> {
  const token = getBlobToken();
  if (!token || !blobUrl) return;
  try {
    await del(blobUrl, { token });
  } catch {
    // Ignore cleanup failures
  }
}

export function hashPassword(
  password: string,
  saltHex?: string
): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPasswordHash(
  password: string,
  salt: string,
  expectedHash: string
): boolean {
  if (!password || !salt || !expectedHash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function timingSafeStringMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function toPublicUser(u: StoredUserRecord): PublicUser {
  return {
    id: u.id,
    userId: u.userId,
    name: u.name,
    role: u.role,
    createdAt: u.createdAt,
    active: u.active,
  };
}
