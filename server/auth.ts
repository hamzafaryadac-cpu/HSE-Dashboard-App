import crypto from 'crypto';
import type { IncomingMessage } from 'http';
import type { PublicUser, UserRole } from '../src/types/collaboration.ts';
import {
  type AppStore,
  loadAppStore,
  timingSafeStringMatch,
  toPublicUser,
  verifyPasswordHash,
} from './storage.ts';

export interface TokenPayload {
  sub: string; // userId
  uid: string; // internal id
  name: string;
  role: UserRole;
  exp: number;
}

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

function getSigningSecret(store: AppStore): string {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) return envSecret;
  return store.signingSecret;
}

export function getEnvAdminConfig(): { userId: string; passcode: string } | null {
  const passcode = (process.env.ADMIN_PASSCODE || '').trim();
  if (!passcode) return null;
  const userId = (process.env.ADMIN_USER_ID || 'admin').trim() || 'admin';
  return { userId, passcode };
}

export function isAdminConfigured(store: AppStore): boolean {
  return Boolean(getEnvAdminConfig() || store.adminClaimed);
}

export function signAuthToken(user: PublicUser, store: AppStore): string {
  const payload: TokenPayload = {
    sub: user.userId,
    uid: user.id,
    name: user.name,
    role: user.role,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret(store))
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string, store: AppStore): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret(store))
    .update(encoded)
    .digest('base64url');

  if (!timingSafeStringMatch(providedSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as TokenPayload;
    if (!parsed || !parsed.sub || !parsed.role || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: IncomingMessage): string | null {
  const rawAuth = req.headers.authorization;
  const header = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
  if (!header) return null;
  const m = /^Bearer\s+(.+)$/i.exec(header.trim());
  return m ? m[1].trim() : null;
}

export async function authenticateRequest(
  req: IncomingMessage
): Promise<{ store: AppStore; user: PublicUser } | null> {
  const token = extractBearerToken(req);
  if (!token) return null;
  const store = await loadAppStore();
  const payload = verifyAuthToken(token, store);
  if (!payload) return null;

  // Verify admin account still matches configuration
  if (payload.role === 'admin') {
    const envAdmin = getEnvAdminConfig();
    if (envAdmin && payload.sub.toLowerCase() === envAdmin.userId.toLowerCase()) {
      return {
        store,
        user: {
          id: 'admin-root',
          userId: envAdmin.userId,
          name: store.adminClaimed?.name || 'HSE Administrator',
          role: 'admin',
          createdAt: store.adminClaimed?.updatedAt || new Date().toISOString(),
          active: true,
        },
      };
    }
    if (
      store.adminClaimed &&
      payload.sub.toLowerCase() === store.adminClaimed.userId.toLowerCase()
    ) {
      return {
        store,
        user: {
          id: 'admin-root',
          userId: store.adminClaimed.userId,
          name: store.adminClaimed.name,
          role: 'admin',
          createdAt: store.adminClaimed.updatedAt,
          active: true,
        },
      };
    }
  }

  // Verify standard or admin-promoted user exists and is still active (supports immediate revocation when removed by Admin)
  const found = store.users.find(
    (u) => u.id === payload.uid && u.userId.toLowerCase() === payload.sub.toLowerCase()
  );
  if (!found || !found.active) return null;
  return { store, user: toPublicUser(found) };
}

export function verifyLoginCredentials(
  store: AppStore,
  userIdInput: string,
  passwordInput: string
): PublicUser | null {
  const cleanId = userIdInput.trim();
  if (!cleanId || !passwordInput) return null;

  // 1. Check env-configured admin passcode first (always overrides)
  const envAdmin = getEnvAdminConfig();
  if (envAdmin && cleanId.toLowerCase() === envAdmin.userId.toLowerCase()) {
    if (timingSafeStringMatch(passwordInput, envAdmin.passcode)) {
      return {
        id: 'admin-root',
        userId: envAdmin.userId,
        name: store.adminClaimed?.name || 'HSE Administrator',
        role: 'admin',
        createdAt: store.adminClaimed?.updatedAt || new Date().toISOString(),
        active: true,
      };
    }
    return null;
  }

  // 2. Check claimed admin record
  if (
    store.adminClaimed &&
    cleanId.toLowerCase() === store.adminClaimed.userId.toLowerCase()
  ) {
    if (
      verifyPasswordHash(
        passwordInput,
        store.adminClaimed.salt,
        store.adminClaimed.passwordHash
      )
    ) {
      return {
        id: 'admin-root',
        userId: store.adminClaimed.userId,
        name: store.adminClaimed.name,
        role: 'admin',
        createdAt: store.adminClaimed.updatedAt,
        active: true,
      };
    }
    return null;
  }

  // 3. Check registered user accounts
  const user = store.users.find((u) => u.userId.toLowerCase() === cleanId.toLowerCase());
  if (!user || !user.active) return null;
  if (!verifyPasswordHash(passwordInput, user.salt, user.passwordHash)) {
    return null;
  }
  return toPublicUser(user);
}
