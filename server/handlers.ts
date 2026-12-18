import crypto from 'crypto';
import type { ServerlessRequest, ServerlessResponse } from '../api/_utils.ts';
import {
  normalizeDatasetPayload,
  parseJsonBody,
  sendBuffer,
  sendJson,
} from '../api/_utils.ts';
import type {
  CapaRow,
  HoursRow,
  IncidentRow,
  InspectionRow,
  TrainingRow,
  WorkbookDataset,
} from '../src/data/hseSampleData.ts';
import { buildHseWorkbookBuffer } from '../src/excel/workbookBuilder.ts';
import { verifyWorkbook } from '../src/excel/verifyWorkbook.ts';
import {
  PICTURE_CATEGORIES,
  type ApprovedPicture,
  type MergeSubmission,
  type PictureCategory,
  type PublicUser,
  type SeenReceipt,
  type StagedPicture,
  type SubmissionChanges,
  type UserRole,
} from '../src/types/collaboration.ts';
import {
  authenticateRequest,
  isAdminConfigured,
  signAuthToken,
  verifyLoginCredentials,
} from './auth.ts';
import {
  deletePictureAsset,
  detectStorageMode,
  hashPassword,
  loadAppStore,
  normalizeMasterDataset,
  persistPictureAsset,
  saveAppStore,
  toPublicUser,
} from './storage.ts';

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function validatePicture(
  raw: unknown,
  uploader: PublicUser
): StagedPicture | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const dataUrl = typeof r.dataUrl === 'string' ? r.dataUrl.trim() : '';
  const dataMatch = /^data:(image\/(?:jpeg|png|webp));base64,[A-Za-z0-9+/=]+$/.exec(
    dataUrl
  );
  if (!dataMatch || dataUrl.length > 2_000_000) return null;

  const mimeType = dataMatch[1] as StagedPicture['mimeType'];
  const rawCat = sanitizeText(r.category, 40) as PictureCategory;
  const category = PICTURE_CATEGORIES.includes(rawCat)
    ? rawCat
    : 'Hazard Reporting';

  return {
    id: sanitizeText(r.id, 48) || `PIC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    title: sanitizeText(r.title, 120) || 'Hazard / Safety Photo',
    category,
    department: sanitizeText(r.department, 60) || 'Production',
    linkedRef: sanitizeText(r.linkedRef, 60) || '-',
    notes: sanitizeText(r.notes, 400),
    dataUrl,
    mimeType,
    createdAt: sanitizeText(r.createdAt, 40) || new Date().toISOString(),
    uploadedByUserId: uploader.userId,
    uploadedByName: uploader.name,
  };
}

function validateSubmissionChanges(
  raw: unknown,
  uploader: PublicUser
): SubmissionChanges {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const hours = Array.isArray(obj.hours)
    ? (obj.hours.slice(0, 200) as HoursRow[])
    : [];
  const incidents = Array.isArray(obj.incidents)
    ? (obj.incidents.slice(0, 200) as IncidentRow[])
    : [];
  const capas = Array.isArray(obj.capas)
    ? (obj.capas.slice(0, 200) as CapaRow[])
    : [];
  const inspections = Array.isArray(obj.inspections)
    ? (obj.inspections.slice(0, 200) as InspectionRow[])
    : [];
  const training = Array.isArray(obj.training)
    ? (obj.training.slice(0, 200) as TrainingRow[])
    : [];
  const picturesRaw = Array.isArray(obj.pictures) ? obj.pictures.slice(0, 20) : [];
  const pictures: StagedPicture[] = [];
  for (const p of picturesRaw) {
    const valid = validatePicture(p, uploader);
    if (valid) pictures.push(valid);
  }
  return { hours, incidents, capas, inspections, training, pictures };
}

function countChanges(c: SubmissionChanges): number {
  return (
    c.hours.length +
    c.incidents.length +
    c.capas.length +
    c.inspections.length +
    c.training.length +
    c.pictures.length
  );
}

export async function handleAuthEndpoint(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  if (req.method === 'GET') {
    const store = await loadAppStore();
    sendJson(res, 200, {
      adminConfigured: isAdminConfigured(store),
      storageMode: detectStorageMode(),
    });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const body = (await parseJsonBody(req)) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object') {
    sendJson(res, 400, { error: 'Invalid JSON request body' });
    return;
  }

  const action = sanitizeText(body.action, 32);
  const store = await loadAppStore();

  if (action === 'claim-admin') {
    if (isAdminConfigured(store)) {
      sendJson(res, 409, {
        error: 'Admin account is already configured. Please use the Login tab.',
      });
      return;
    }
    const name = sanitizeText(body.name, 60) || 'HSE Administrator';
    const userId = sanitizeText(body.userId, 32) || 'admin';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!/^[A-Za-z0-9_.-]{3,32}$/.test(userId)) {
      sendJson(res, 400, {
        error: 'Admin User ID must be 3–32 characters (letters, numbers, _, ., -).',
      });
      return;
    }
    if (password.length < 3 || password.length > 128) {
      sendJson(res, 400, {
        error: 'Admin password must be between 3 and 128 characters.',
      });
      return;
    }
    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    store.adminClaimed = {
      userId,
      name,
      passwordHash: hash,
      salt,
      updatedAt: now,
    };
    store.activityLog.unshift({
      id: `ACT-${crypto.randomUUID().slice(0, 8)}`,
      actorUserId: userId,
      actorName: name,
      actorRole: 'admin',
      action: 'admin_claimed',
      detail: `Administrator account (${userId}) initialized`,
      createdAt: now,
      seenBy: [],
    });
    await saveAppStore(store);

    const adminUser: PublicUser = {
      id: 'admin-root',
      userId,
      name,
      role: 'admin',
      createdAt: now,
      active: true,
    };
    const token = signAuthToken(adminUser, store);
    sendJson(res, 200, { token, user: adminUser });
    return;
  }

  if (action === 'signup') {
    const name = sanitizeText(body.name, 60);
    const userId = sanitizeText(body.userId, 32);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!name) {
      sendJson(res, 400, { error: 'Full Name is required.' });
      return;
    }
    if (!/^[A-Za-z0-9_.-]{3,32}$/.test(userId)) {
      sendJson(res, 400, {
        error: 'User ID must be 3–32 characters (letters, numbers, _, ., -).',
      });
      return;
    }
    if (password.length < 3 || password.length > 128) {
      sendJson(res, 400, {
        error: 'Password must be between 3 and 128 characters.',
      });
      return;
    }

    const reservedAdminId = (
      store.adminClaimed?.userId ||
      process.env.ADMIN_USER_ID ||
      'admin'
    ).toLowerCase();

    if (
      userId.toLowerCase() === 'admin' ||
      userId.toLowerCase() === reservedAdminId ||
      store.users.some((u) => u.userId.toLowerCase() === userId.toLowerCase())
    ) {
      sendJson(res, 409, {
        error: 'This User ID is already taken or reserved. Choose another User ID.',
      });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    const newUserRecord = {
      id: `USR-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      name,
      role: 'user' as UserRole,
      passwordHash: hash,
      salt,
      createdAt: now,
      active: true,
    };
    store.users.push(newUserRecord);
    store.activityLog.unshift({
      id: `ACT-${crypto.randomUUID().slice(0, 8)}`,
      actorUserId: userId,
      actorName: name,
      actorRole: 'user',
      action: 'user_signup',
      detail: `New user joined: ${name} (${userId})`,
      createdAt: now,
      seenBy: [],
    });
    await saveAppStore(store);

    const publicUser = toPublicUser(newUserRecord);
    const token = signAuthToken(publicUser, store);
    sendJson(res, 201, { token, user: publicUser });
    return;
  }

  if (action === 'login') {
    const userId = sanitizeText(body.userId, 32);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!userId || !password) {
      sendJson(res, 400, { error: 'User ID and Password are required.' });
      return;
    }

    const user = verifyLoginCredentials(store, userId, password);
    if (!user) {
      sendJson(res, 401, { error: 'Invalid User ID or Password.' });
      return;
    }
    const token = signAuthToken(user, store);
    sendJson(res, 200, { token, user });
    return;
  }

  sendJson(res, 400, { error: 'Unsupported auth action.' });
}

export async function handleWorkspaceEndpoint(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: 'Authentication required' });
    return;
  }
  const { store, user } = auth;

  if (req.method === 'GET') {
    const isAdmin = user.role === 'admin';
    const visibleSubmissions = isAdmin
      ? store.submissions
      : store.submissions.filter(
          (s) => s.submittedByUserId.toLowerCase() === user.userId.toLowerCase()
        );

    const pendingSubs = store.submissions.filter((s) => s.status === 'pending');
    const unseenPending = pendingSubs.filter((s) => !s.seenByAdminAt);

    sendJson(res, 200, {
      user,
      storageMode: detectStorageMode(),
      masterDataset: store.masterDataset,
      approvedPictures: store.approvedPictures,
      submissions: visibleSubmissions,
      pendingCount: isAdmin
        ? pendingSubs.length
        : visibleSubmissions.filter((s) => s.status === 'pending').length,
      unseenPendingCount: isAdmin ? unseenPending.length : 0,
      activityLog: store.activityLog,
      users: isAdmin ? store.users.map(toPublicUser) : undefined,
    });
    return;
  }

  if (req.method === 'PUT') {
    if (user.role !== 'admin') {
      sendJson(res, 403, { error: 'Only Admin can directly update the master workbook.' });
      return;
    }
    const body = (await parseJsonBody(req)) as Record<string, unknown> | null;
    if (!body || !body.masterDataset) {
      sendJson(res, 400, { error: 'Invalid masterDataset payload' });
      return;
    }
    store.masterDataset = normalizeMasterDataset(
      body.masterDataset as Partial<WorkbookDataset>
    );
    store.activityLog.unshift({
      id: `ACT-${crypto.randomUUID().slice(0, 8)}`,
      actorUserId: user.userId,
      actorName: user.name,
      actorRole: 'admin',
      action: 'master_updated',
      detail: `Master workbook & settings updated directly by Admin (${user.name})`,
      createdAt: new Date().toISOString(),
      seenBy: [],
    });
    await saveAppStore(store);
    sendJson(res, 200, { ok: true, masterDataset: store.masterDataset });
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}

export async function handleSubmissionsEndpoint(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: 'Authentication required' });
    return;
  }
  const { store, user } = auth;

  if (req.method === 'POST') {
    const body = (await parseJsonBody(req)) as Record<string, unknown> | null;
    if (!body) {
      sendJson(res, 400, { error: 'Invalid request body' });
      return;
    }
    const changes = validateSubmissionChanges(body.changes, user);
    if (countChanges(changes) === 0) {
      sendJson(res, 400, {
        error: 'Add at least one register row or picture before requesting merge.',
      });
      return;
    }
    const now = new Date().toISOString();
    const summary =
      sanitizeText(body.summary, 200) ||
      `${changes.incidents.length} Incidents, ${changes.capas.length} CAPAs, ${changes.hours.length} Hours, ${changes.inspections.length} Inspections, ${changes.training.length} Training, ${changes.pictures.length} Pictures`;

    const sub: MergeSubmission = {
      id: `SUB-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      submittedByUserId: user.userId,
      submittedByName: user.name,
      summary,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      seenByUsers: [],
      changes,
    };
    store.submissions.unshift(sub);
    store.activityLog.unshift({
      id: `ACT-${crypto.randomUUID().slice(0, 8)}`,
      actorUserId: user.userId,
      actorName: user.name,
      actorRole: user.role,
      action: 'submission_created',
      detail: `${user.name} (${user.userId}) submitted merge request ${sub.id}: ${summary}`,
      targetId: sub.id,
      createdAt: now,
      seenBy: [],
    });
    await saveAppStore(store);
    sendJson(res, 201, { submission: sub });
    return;
  }

  if (req.method === 'PATCH') {
    const body = (await parseJsonBody(req)) as Record<string, unknown> | null;
    if (!body) {
      sendJson(res, 400, { error: 'Invalid request body' });
      return;
    }
    const action = sanitizeText(body.action, 32);
    const now = new Date().toISOString();

    if (action === 'seen-activity') {
      const receipt: SeenReceipt = {
        userId: user.userId,
        name: user.name,
        role: user.role,
        seenAt: now,
      };
      for (const act of store.activityLog) {
        if (
          act.actorUserId.toLowerCase() !== user.userId.toLowerCase() &&
          !act.seenBy.some((r) => r.userId.toLowerCase() === user.userId.toLowerCase())
        ) {
          act.seenBy.push(receipt);
        }
      }
      await saveAppStore(store);
      sendJson(res, 200, { ok: true, activityLog: store.activityLog });
      return;
    }

    const submissionId = sanitizeText(body.submissionId, 64);
    const sub = store.submissions.find((s) => s.id === submissionId);
    if (!sub) {
      sendJson(res, 404, { error: 'Submission not found' });
      return;
    }

    if (action === 'seen') {
      if (
        user.role !== 'admin' &&
        sub.submittedByUserId.toLowerCase() !== user.userId.toLowerCase()
      ) {
        sendJson(res, 403, { error: 'Access denied' });
        return;
      }
      if (user.role === 'admin' && !sub.seenByAdminAt) {
        sub.seenByAdminAt = now;
      }
      if (
        sub.submittedByUserId.toLowerCase() !== user.userId.toLowerCase() &&
        !sub.seenByUsers.some((r) => r.userId.toLowerCase() === user.userId.toLowerCase())
      ) {
        sub.seenByUsers.push({
          userId: user.userId,
          name: user.name,
          role: user.role,
          seenAt: now,
        });
      }
      for (const act of store.activityLog) {
        if (
          act.targetId === sub.id &&
          act.actorUserId.toLowerCase() !== user.userId.toLowerCase() &&
          !act.seenBy.some((r) => r.userId.toLowerCase() === user.userId.toLowerCase())
        ) {
          act.seenBy.push({
            userId: user.userId,
            name: user.name,
            role: user.role,
            seenAt: now,
          });
        }
      }
      await saveAppStore(store);
      sendJson(res, 200, { ok: true, submission: sub });
      return;
    }

    if (action === 'review') {
      if (user.role !== 'admin') {
        sendJson(res, 403, { error: 'Only Admin can approve or reject merge requests.' });
        return;
      }
      if (sub.status !== 'pending') {
        sendJson(res, 409, { error: `Submission was already ${sub.status}.` });
        return;
      }
      const decision = sanitizeText(body.decision, 16);
      const adminNote = sanitizeText(body.adminNote, 300);

      if (!sub.seenByAdminAt) sub.seenByAdminAt = now;

      if (decision === 'reject') {
        sub.status = 'rejected';
        sub.reviewedAt = now;
        sub.reviewedBy = user.userId;
        sub.updatedAt = now;
        sub.adminNote = adminNote || 'Returned by Admin for revision.';
        store.activityLog.unshift({
          id: `ACT-${crypto.randomUUID().slice(0, 8)}`,
          actorUserId: user.userId,
          actorName: user.name,
          actorRole: 'admin',
          action: 'submission_rejected',
          detail: `Admin rejected ${sub.id} from ${sub.submittedByName}${adminNote ? `: ${adminNote}` : ''}`,
          targetId: sub.id,
          createdAt: now,
          seenBy: [],
        });
        await saveAppStore(store);
        sendJson(res, 200, { ok: true, submission: sub });
        return;
      }

      if (decision !== 'approve') {
        sendJson(res, 400, { error: 'Decision must be approve or reject.' });
        return;
      }

      // Approve & merge into masterDataset + approvedPictures
      const changesToMerge = body.editedChanges
        ? validateSubmissionChanges(body.editedChanges, {
            id: sub.submittedByUserId,
            userId: sub.submittedByUserId,
            name: sub.submittedByName,
            role: 'user',
            createdAt: sub.createdAt,
            active: true,
          })
        : sub.changes;

      const year = store.masterDataset.settings.reportingYear || 2026;
      const existingIncIds = new Set(store.masterDataset.incidents.map((i) => i.id));
      for (const inc of changesToMerge.incidents) {
        let finalId = inc.id;
        if (!finalId || existingIncIds.has(finalId) || finalId.startsWith('DRAFT-')) {
          let n = store.masterDataset.incidents.length + 1;
          do {
            finalId = `INC-${year}-${String(n).padStart(3, '0')}`;
            n++;
          } while (existingIncIds.has(finalId));
        }
        existingIncIds.add(finalId);
        store.masterDataset.incidents.push({ ...inc, id: finalId });
      }

      const existingCapaIds = new Set(store.masterDataset.capas.map((c) => c.id));
      for (const capa of changesToMerge.capas) {
        let finalId = capa.id;
        if (!finalId || existingCapaIds.has(finalId) || finalId.startsWith('DRAFT-')) {
          let n = store.masterDataset.capas.length + 1;
          do {
            finalId = `CAPA-${year}-${String(n).padStart(3, '0')}`;
            n++;
          } while (existingCapaIds.has(finalId));
        }
        existingCapaIds.add(finalId);
        store.masterDataset.capas.push({ ...capa, id: finalId });
      }

      store.masterDataset.hours.push(...changesToMerge.hours);
      store.masterDataset.inspections.push(...changesToMerge.inspections);
      store.masterDataset.training.push(...changesToMerge.training);

      for (const pic of changesToMerge.pictures) {
        const blobUrl = await persistPictureAsset(pic);
        const approvedPic: ApprovedPicture = {
          ...pic,
          blobUrl,
          approvedBy: user.userId,
          approvedAt: now,
        };
        store.approvedPictures.unshift(approvedPic);
      }

      sub.status = 'approved';
      sub.reviewedAt = now;
      sub.reviewedBy = user.userId;
      sub.updatedAt = now;
      sub.adminNote = adminNote || 'Approved and merged into Master Workbook.';

      store.activityLog.unshift({
        id: `ACT-${crypto.randomUUID().slice(0, 8)}`,
        actorUserId: user.userId,
        actorName: user.name,
        actorRole: 'admin',
        action: 'submission_approved',
        detail: `Admin approved & merged ${sub.id} from ${sub.submittedByName} (${sub.summary})`,
        targetId: sub.id,
        createdAt: now,
        seenBy: [],
      });

      await saveAppStore(store);
      sendJson(res, 200, {
        ok: true,
        submission: sub,
        masterDataset: store.masterDataset,
        approvedPictures: store.approvedPictures,
      });
      return;
    }

    sendJson(res, 400, { error: 'Unsupported submissions action' });
    return;
  }

  if (req.method === 'DELETE') {
    const body = (await parseJsonBody(req)) as Record<string, unknown> | null;
    const submissionId = sanitizeText(body?.submissionId, 64);
    const idx = store.submissions.findIndex((s) => s.id === submissionId);
    if (idx === -1) {
      sendJson(res, 404, { error: 'Submission not found' });
      return;
    }
    const target = store.submissions[idx];
    const isOwnerPending =
      target.submittedByUserId.toLowerCase() === user.userId.toLowerCase() &&
      target.status === 'pending';
    if (user.role !== 'admin' && !isOwnerPending) {
      sendJson(res, 403, { error: 'Access denied' });
      return;
    }
    store.submissions.splice(idx, 1);
    await saveAppStore(store);
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}

export async function handleUsersEndpoint(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: 'Authentication required' });
    return;
  }
  const { store, user } = auth;
  if (user.role !== 'admin') {
    sendJson(res, 403, { error: 'Admin privileges required.' });
    return;
  }

  if (req.method === 'GET') {
    sendJson(res, 200, { users: store.users.map(toPublicUser) });
    return;
  }

  const body = (await parseJsonBody(req)) as Record<string, unknown> | null;
  if (!body) {
    sendJson(res, 400, { error: 'Invalid JSON request body' });
    return;
  }

  if (req.method === 'POST') {
    const name = sanitizeText(body.name, 60);
    const userId = sanitizeText(body.userId, 32);
    const password = typeof body.password === 'string' ? body.password : '';
    const role: UserRole = body.role === 'admin' ? 'admin' : 'user';
    if (!name || !/^[A-Za-z0-9_.-]{3,32}$/.test(userId) || password.length < 3) {
      sendJson(res, 400, {
        error: 'Provide valid Name, User ID (3–32 chars), and Password (min 3 chars).',
      });
      return;
    }
    if (
      userId.toLowerCase() === 'admin' ||
      store.users.some((u) => u.userId.toLowerCase() === userId.toLowerCase())
    ) {
      sendJson(res, 409, { error: 'User ID already exists.' });
      return;
    }
    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    const record = {
      id: `USR-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      name,
      role,
      passwordHash: hash,
      salt,
      createdAt: now,
      active: true,
    };
    store.users.push(record);
    store.activityLog.unshift({
      id: `ACT-${crypto.randomUUID().slice(0, 8)}`,
      actorUserId: user.userId,
      actorName: user.name,
      actorRole: 'admin',
      action: 'user_created',
      detail: `Admin created user ${name} (${userId})`,
      createdAt: now,
      seenBy: [],
    });
    await saveAppStore(store);
    sendJson(res, 201, { user: toPublicUser(record) });
    return;
  }

  if (req.method === 'PATCH') {
    const id = sanitizeText(body.id, 64);
    const target = store.users.find((u) => u.id === id);
    if (!target) {
      sendJson(res, 404, { error: 'User not found.' });
      return;
    }
    if (typeof body.name === 'string' && body.name.trim()) {
      target.name = sanitizeText(body.name, 60);
    }
    if (typeof body.active === 'boolean') {
      target.active = body.active;
    }
    if (body.role === 'admin' || body.role === 'user') {
      target.role = body.role;
    }
    if (typeof body.newPassword === 'string' && body.newPassword.length >= 3) {
      const { salt, hash } = hashPassword(body.newPassword);
      target.salt = salt;
      target.passwordHash = hash;
    }
    store.activityLog.unshift({
      id: `ACT-${crypto.randomUUID().slice(0, 8)}`,
      actorUserId: user.userId,
      actorName: user.name,
      actorRole: 'admin',
      action: 'user_updated',
      detail: `Admin updated account ${target.name} (${target.userId})`,
      createdAt: new Date().toISOString(),
      seenBy: [],
    });
    await saveAppStore(store);
    sendJson(res, 200, { user: toPublicUser(target) });
    return;
  }

  if (req.method === 'DELETE') {
    const id = sanitizeText(body.id, 64);
    const idx = store.users.findIndex((u) => u.id === id);
    if (idx === -1) {
      sendJson(res, 404, { error: 'User not found.' });
      return;
    }
    const removed = store.users[idx];
    store.users.splice(idx, 1);
    store.activityLog.unshift({
      id: `ACT-${crypto.randomUUID().slice(0, 8)}`,
      actorUserId: user.userId,
      actorName: user.name,
      actorRole: 'admin',
      action: 'user_removed',
      detail: `Admin removed user ${removed.name} (${removed.userId})`,
      createdAt: new Date().toISOString(),
      seenBy: [],
    });
    await saveAppStore(store);
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}

export async function handlePicturesEndpoint(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: 'Authentication required' });
    return;
  }
  const { store, user } = auth;
  if (user.role !== 'admin') {
    sendJson(res, 403, { error: 'Only Admin can modify or delete approved database pictures.' });
    return;
  }

  const body = (await parseJsonBody(req)) as Record<string, unknown> | null;
  if (!body) {
    sendJson(res, 400, { error: 'Invalid request body' });
    return;
  }

  if (req.method === 'POST') {
    const pic = validatePicture(body.picture, user);
    if (!pic) {
      sendJson(res, 400, { error: 'Invalid image payload or size exceeded.' });
      return;
    }
    const now = new Date().toISOString();
    const blobUrl = await persistPictureAsset(pic);
    const approved: ApprovedPicture = {
      ...pic,
      blobUrl,
      approvedBy: user.userId,
      approvedAt: now,
    };
    store.approvedPictures.unshift(approved);
    store.activityLog.unshift({
      id: `ACT-${crypto.randomUUID().slice(0, 8)}`,
      actorUserId: user.userId,
      actorName: user.name,
      actorRole: 'admin',
      action: 'picture_added',
      detail: `Admin added approved evidence photo: ${approved.title}`,
      createdAt: now,
      seenBy: [],
    });
    await saveAppStore(store);
    sendJson(res, 201, { picture: approved, approvedPictures: store.approvedPictures });
    return;
  }

  if (req.method === 'PATCH') {
    const id = sanitizeText(body.id, 64);
    const target = store.approvedPictures.find((p) => p.id === id);
    if (!target) {
      sendJson(res, 404, { error: 'Picture not found' });
      return;
    }
    if (typeof body.title === 'string') target.title = sanitizeText(body.title, 120) || target.title;
    if (typeof body.linkedRef === 'string') target.linkedRef = sanitizeText(body.linkedRef, 60) || '-';
    if (typeof body.notes === 'string') target.notes = sanitizeText(body.notes, 400);
    if (typeof body.department === 'string') target.department = sanitizeText(body.department, 60) || target.department;
    if (typeof body.category === 'string') {
      const cat = sanitizeText(body.category, 40) as PictureCategory;
      if (PICTURE_CATEGORIES.includes(cat)) target.category = cat;
    }
    await saveAppStore(store);
    sendJson(res, 200, { ok: true, approvedPictures: store.approvedPictures });
    return;
  }

  if (req.method === 'DELETE') {
    const id = sanitizeText(body.id, 64);
    const idx = store.approvedPictures.findIndex((p) => p.id === id);
    if (idx === -1) {
      sendJson(res, 404, { error: 'Picture not found' });
      return;
    }
    const [removed] = store.approvedPictures.splice(idx, 1);
    await deletePictureAsset(removed.blobUrl);
    store.activityLog.unshift({
      id: `ACT-${crypto.randomUUID().slice(0, 8)}`,
      actorUserId: user.userId,
      actorName: user.name,
      actorRole: 'admin',
      action: 'picture_deleted',
      detail: `Admin deleted picture: ${removed.title} (${removed.id})`,
      createdAt: new Date().toISOString(),
      seenBy: [],
    });
    await saveAppStore(store);
    sendJson(res, 200, { ok: true, approvedPictures: store.approvedPictures });
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}

export async function handleExportWorkbookEndpoint(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: 'Authentication required' });
    return;
  }
  const { store, user } = auth;
  if (user.role !== 'admin') {
    sendJson(res, 403, { error: 'Only Admin can download the merged master Excel workbook.' });
    return;
  }

  let payload: WorkbookDataset = {
    ...store.masterDataset,
    pictures: store.approvedPictures,
  };

  if (req.method === 'POST') {
    const raw = (await parseJsonBody(req)) as Partial<WorkbookDataset> | null;
    if (raw && raw.settings && Array.isArray(raw.incidents)) {
      payload = {
        ...normalizeDatasetPayload(raw),
        pictures: store.approvedPictures,
      };
    }
  }

  const safeTitle =
    (payload.settings.dashboardTitle || 'ITSWF Dashboard')
      .replace(/[^A-Za-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'ITSWF_Dashboard';
  const fileName = `${safeTitle}_HSE_CAPA_${payload.settings.reportingYear}.xlsx`;

  const buffer = await buildHseWorkbookBuffer(payload);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  sendBuffer(res, buffer);
}

export async function handleVerifyWorkbookEndpoint(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    sendJson(res, 401, { error: 'Authentication required' });
    return;
  }
  const { store, user } = auth;
  if (user.role !== 'admin') {
    sendJson(res, 403, { error: 'Only Admin can run workbook verification.' });
    return;
  }

  const raw =
    req.method === 'POST'
      ? ((await parseJsonBody(req)) as Partial<WorkbookDataset> | null)
      : null;

  const payload: WorkbookDataset =
    raw && raw.settings
      ? { ...normalizeDatasetPayload(raw), pictures: store.approvedPictures }
      : { ...store.masterDataset, pictures: store.approvedPictures };

  const result = await verifyWorkbook(payload);
  sendJson(res, 200, result);
}
