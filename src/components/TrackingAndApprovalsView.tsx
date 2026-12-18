import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  Eye,
  ImageOff,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import {
  ActivityLogEntry,
  MergeSubmission,
  PublicUser,
  UserRole,
} from '../types/collaboration';

type TrackingTab = 'submissions' | 'activity' | 'users';

function formatStamp(iso?: string): string {
  if (!iso) return '—';
  return iso.replace('T', ' ').slice(0, 16);
}

function ModalImage({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="w-full h-36 rounded-lg border border-slate-200 bg-slate-100 flex flex-col items-center justify-center text-slate-400 gap-1">
        <ImageOff className="w-5 h-5" />
        <span className="text-[11px]">Preview unavailable</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-36 object-cover rounded-lg border border-slate-200 bg-white"
    />
  );
}

export function TrackingAndApprovalsView({
  currentUser,
  submissions,
  activityLog,
  users,
  pendingCount,
  unseenPendingCount,
  onInspectSubmission,
  onReviewSubmission,
  onDeleteSubmission,
  onMarkActivitySeen,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
}: {
  currentUser: PublicUser;
  submissions: MergeSubmission[];
  activityLog: ActivityLogEntry[];
  users: PublicUser[];
  pendingCount: number;
  unseenPendingCount: number;
  onInspectSubmission: (submissionId: string) => Promise<void>;
  onReviewSubmission: (
    submissionId: string,
    decision: 'approve' | 'reject',
    adminNote?: string
  ) => Promise<void>;
  onDeleteSubmission: (submissionId: string) => Promise<void>;
  onMarkActivitySeen: () => Promise<void>;
  onCreateUser: (payload: {
    name: string;
    userId: string;
    password: string;
    role: UserRole;
  }) => Promise<void>;
  onUpdateUser: (
    id: string,
    patch: { name?: string; role?: UserRole; active?: boolean; newPassword?: string }
  ) => Promise<void>;
  onDeleteUser: (id: string) => Promise<void>;
}) {
  const isAdmin = currentUser.role === 'admin';
  const [subTab, setSubTab] = useState<TrackingTab>('submissions');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [reviewing, setReviewing] = useState(false);

  const [newName, setNewName] = useState('');
  const [newUserId, setNewUserId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('user');
  const [userError, setUserError] = useState<string | null>(null);
  const [savingUser, setSavingUser] = useState(false);

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserRole, setEditUserRole] = useState<UserRole>('user');
  const [editUserPassword, setEditUserPassword] = useState('');

  const filteredSubmissions = useMemo(() => {
    if (statusFilter === 'all') return submissions;
    return submissions.filter((s) => s.status === statusFilter);
  }, [submissions, statusFilter]);

  const selectedSub = useMemo(
    () => submissions.find((s) => s.id === selectedSubId) || null,
    [submissions, selectedSubId]
  );

  const openInspection = async (sub: MergeSubmission) => {
    setSelectedSubId(sub.id);
    setAdminNote('');
    await onInspectSubmission(sub.id);
  };

  const handleDecision = async (decision: 'approve' | 'reject') => {
    if (!selectedSub) return;
    setReviewing(true);
    try {
      await onReviewSubmission(selectedSub.id, decision, adminNote.trim() || undefined);
      setSelectedSubId(null);
      setAdminNote('');
    } finally {
      setReviewing(false);
    }
  };

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserError(null);
    if (!newName.trim() || !newUserId.trim() || newPassword.length < 3) {
      setUserError('Provide Name, User ID, and Password (min 3 characters).');
      return;
    }
    setSavingUser(true);
    try {
      await onCreateUser({
        name: newName.trim(),
        userId: newUserId.trim(),
        password: newPassword,
        role: newRole,
      });
      setNewName('');
      setNewUserId('');
      setNewPassword('');
      setNewRole('user');
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Unable to create user.');
    } finally {
      setSavingUser(false);
    }
  };

  const unseenActivityCount = useMemo(
    () =>
      activityLog.filter(
        (act) =>
          act.actorUserId.toLowerCase() !== currentUser.userId.toLowerCase() &&
          !act.seenBy.some((r) => r.userId.toLowerCase() === currentUser.userId.toLowerCase())
      ).length,
    [activityLog, currentUser.userId]
  );

  return (
    <div className="space-y-6">
      {/* Admin Live Notification Banner */}
      {isAdmin && pendingCount > 0 && (
        <div className="bg-[#EEF2F7] border border-slate-300 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#1F2A44]">
            <Bell className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>
              {unseenPendingCount > 0
                ? `${unseenPendingCount} unseen merge request${unseenPendingCount === 1 ? '' : 's'} waiting (${pendingCount} pending total).`
                : `${pendingCount} pending merge request${pendingCount === 1 ? '' : 's'} awaiting approval before merging into Excel.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubTab('submissions');
              setStatusFilter('pending');
            }}
            className="rounded-lg px-3.5 py-2 text-xs font-semibold bg-[#1F2A44] text-white hover:bg-[#2A385B] self-start sm:self-auto min-h-[38px]"
          >
            Review Pending Queue
          </button>
        </div>
      )}

      {/* Main Card Container */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#1F2A44]">
              {isAdmin
                ? 'Approvals, Seen Tracking & User Management'
                : 'Submissions, Read Receipts & Activity Tracking'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {isAdmin
                ? 'Review team merge requests, track read receipts, and manage all user accounts.'
                : 'Track whether Admin has viewed or approved your submitted register rows and pictures.'}
            </p>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap border-b border-slate-200 bg-slate-50/70 px-3 pt-2 gap-1">
          <button
            type="button"
            onClick={() => setSubTab('submissions')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
              subTab === 'submissions'
                ? 'text-[#1F2A44] border-[#1F2A44]'
                : 'text-slate-500 border-transparent hover:text-[#1F2A44]'
            }`}
          >
            <span>Merge Requests ({submissions.length})</span>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono-num bg-[#DC2626] text-white">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('activity')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
              subTab === 'activity'
                ? 'text-[#1F2A44] border-[#1F2A44]'
                : 'text-slate-500 border-transparent hover:text-[#1F2A44]'
            }`}
          >
            <span>Activity &amp; Seen Receipts ({activityLog.length})</span>
            {unseenActivityCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono-num bg-amber-100 text-[#D97706] border border-amber-200">
                {unseenActivityCount} new
              </span>
            )}
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setSubTab('users')}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors ${
                subTab === 'users'
                  ? 'text-[#1F2A44] border-[#1F2A44]'
                  : 'text-slate-500 border-transparent hover:text-[#1F2A44]'
              }`}
            >
              User Accounts ({users.length})
            </button>
          )}
        </div>

        {/* SUBMISSIONS TAB */}
        {subTab === 'submissions' && (
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors min-h-[36px] ${
                    statusFilter === st
                      ? 'bg-[#1F2A44] text-white border-[#1F2A44]'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {st === 'all'
                    ? 'All'
                    : st === 'pending'
                    ? 'Pending Approval'
                    : st === 'approved'
                    ? 'Approved & Merged'
                    : 'Rejected'}
                </button>
              ))}
            </div>

            {filteredSubmissions.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-300 bg-slate-50/50">
                No merge submissions match the selected filter.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredSubmissions.map((sub) => {
                  const statusColor =
                    sub.status === 'approved'
                      ? 'bg-emerald-50 text-[#16A34A] border-emerald-200'
                      : sub.status === 'rejected'
                      ? 'bg-red-50 text-[#DC2626] border-red-200'
                      : 'bg-amber-50 text-[#D97706] border-amber-200';
                  const rowTotal =
                    sub.changes.hours.length +
                    sub.changes.incidents.length +
                    sub.changes.capas.length +
                    sub.changes.inspections.length +
                    sub.changes.training.length;

                  return (
                    <div
                      key={sub.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-slate-300 transition-colors"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5 text-xs">
                          <span className="font-mono-num font-bold text-[#1F2A44]">
                            {sub.id}
                          </span>
                          <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold uppercase ${statusColor}`}>
                            {sub.status}
                          </span>
                          {sub.seenByAdminAt ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#16A34A]">
                              <CheckCheck className="w-3.5 h-3.5" />
                              Seen by Admin ({formatStamp(sub.seenByAdminAt)})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                              <Clock className="w-3.5 h-3.5" />
                              Unseen by Admin
                            </span>
                          )}
                        </div>

                        <div className="text-xs sm:text-sm font-semibold text-slate-900">
                          {sub.submittedByName} ({sub.submittedByUserId}) — {sub.summary}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
                          <span>Submitted {formatStamp(sub.createdAt)}</span>
                          <span>·</span>
                          <span>Register rows: {rowTotal}</span>
                          <span>·</span>
                          <span>Pictures: {sub.changes.pictures.length}</span>
                          {sub.seenByUsers.length > 0 && (
                            <>
                              <span>·</span>
                              <span>Seen by {sub.seenByUsers.map((r) => r.name).join(', ')}</span>
                            </>
                          )}
                        </div>

                        {sub.adminNote && (
                          <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 mt-1">
                            <span className="font-semibold text-[#1F2A44]">Admin Note:</span> {sub.adminNote}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openInspection(sub)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold bg-[#1F2A44] text-white hover:bg-[#2A385B] min-h-[40px]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isAdmin && sub.status === 'pending' ? 'Inspect & Approve' : 'Inspect Details'}</span>
                        </button>

                        {(isAdmin ||
                          (sub.submittedByUserId.toLowerCase() ===
                            currentUser.userId.toLowerCase() &&
                            sub.status === 'pending')) && (
                          <button
                            type="button"
                            onClick={() => onDeleteSubmission(sub.id)}
                            className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold border border-red-200 text-[#DC2626] bg-white hover:bg-red-50 min-h-[40px]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ACTIVITY & READ RECEIPTS TAB */}
        {subTab === 'activity' && (
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-600">
                Every team signup, submission, approval, picture upload, and edit is logged with viewer read receipts.
              </p>
              {unseenActivityCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkActivitySeen}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold bg-[#1F2A44] text-white hover:bg-[#2A385B] min-h-[38px]"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark All Seen</span>
                </button>
              )}
            </div>

            {activityLog.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-300 bg-slate-50/50">
                No activity recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                {activityLog.map((act) => {
                  const seenByNames = act.seenBy.map((s) => `${s.name} (${formatStamp(s.seenAt)})`);
                  return (
                    <div
                      key={act.id}
                      className="p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[#1F2A44]">{act.actorName}</span>
                          <span className="text-slate-400">·</span>
                          <span className="text-[11px] font-medium uppercase text-slate-500">
                            {act.actorRole}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500 font-mono-num">
                            {formatStamp(act.createdAt)}
                          </span>
                        </div>
                        <div className="text-xs text-slate-800">{act.detail}</div>
                      </div>
                      <div className="text-[11px] text-slate-600 shrink-0 sm:text-right">
                        {seenByNames.length > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[#16A34A] font-medium">
                            <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>Seen by {seenByNames.join(', ')}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">Not viewed by others yet</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ADMIN USER MANAGEMENT CRUD TAB */}
        {subTab === 'users' && isAdmin && (
          <div className="p-5 space-y-5">
            <form
              onSubmit={handleCreateUserSubmit}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1F2A44]">
                <UserPlus className="w-4 h-4" />
                <span>Create New User Account</span>
              </div>
              {userError && (
                <div className="rounded-lg border border-red-200 bg-red-50 text-[#DC2626] px-3 py-2 text-xs font-medium">
                  {userError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Full Name"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white focus:border-[#1F2A44] focus:outline-none"
                  required
                />
                <input
                  type="text"
                  value={newUserId}
                  onChange={(e) => setNewUserId(e.target.value)}
                  placeholder="User ID"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white focus:border-[#1F2A44] focus:outline-none"
                  required
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Password"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white focus:border-[#1F2A44] focus:outline-none"
                  required
                />
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white focus:border-[#1F2A44] focus:outline-none"
                >
                  <option value="user">Standard User (Submit &amp; Track)</option>
                  <option value="admin">Co-Admin (Full Access)</option>
                </select>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="rounded-lg px-4 py-2 text-xs font-semibold bg-[#1F2A44] text-white hover:bg-[#2A385B] min-h-[40px] disabled:opacity-60"
                >
                  {savingUser ? 'Creating...' : 'Add User'}
                </button>
              </div>
            </form>

            {users.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-300">
                No team user accounts created yet. Users can sign up from the Login screen or be added above.
              </div>
            ) : (
              <>
                {/* Mobile Single-Column Cards */}
                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {users.map((u) => (
                    <div key={u.id} className="rounded-xl border border-slate-200 p-4 bg-white space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-[#1F2A44] text-sm">{u.name}</div>
                          <div className="font-mono-num text-slate-500">ID: {u.userId}</div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                            u.active
                              ? 'bg-emerald-50 text-[#16A34A] border-emerald-200'
                              : 'bg-red-50 text-[#DC2626] border-red-200'
                          }`}
                        >
                          {u.active ? 'Active' : 'Suspended'}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        Role: <span className="font-semibold uppercase">{u.role}</span> · Created{' '}
                        {u.createdAt.slice(0, 10)}
                      </div>
                      {editingUserId === u.id ? (
                        <div className="space-y-2 pt-2 border-t border-slate-100">
                          <input
                            type="text"
                            value={editUserName}
                            onChange={(e) => setEditUserName(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                            placeholder="Full Name"
                          />
                          <select
                            value={editUserRole}
                            onChange={(e) => setEditUserRole(e.target.value as UserRole)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                          >
                            <option value="user">user</option>
                            <option value="admin">admin</option>
                          </select>
                          <input
                            type="password"
                            value={editUserPassword}
                            onChange={(e) => setEditUserPassword(e.target.value)}
                            placeholder="New password (optional)"
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await onUpdateUser(u.id, {
                                  name: editUserName.trim() || u.name,
                                  role: editUserRole,
                                  newPassword: editUserPassword || undefined,
                                });
                                setEditingUserId(null);
                              }}
                              className="flex-1 rounded-lg py-2 bg-[#1F2A44] text-white font-semibold"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingUserId(null)}
                              className="flex-1 rounded-lg py-2 border border-slate-300 bg-white font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => onUpdateUser(u.id, { active: !u.active })}
                            className="rounded-lg px-3 py-2 border border-slate-300 font-semibold text-slate-700 min-h-[38px]"
                          >
                            {u.active ? 'Suspend' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUserId(u.id);
                              setEditUserName(u.name);
                              setEditUserRole(u.role);
                              setEditUserPassword('');
                            }}
                            className="rounded-lg px-3 py-2 border border-[#1F2A44] font-semibold text-[#1F2A44] min-h-[38px]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteUser(u.id)}
                            className="rounded-lg px-3 py-2 border border-red-200 font-semibold text-[#DC2626] min-h-[38px]"
                          >
                            Remove User
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="p-3 text-left font-semibold">Name</th>
                        <th className="p-3 text-left font-semibold">User ID</th>
                        <th className="p-3 text-center font-semibold">Role</th>
                        <th className="p-3 text-center font-semibold">Status</th>
                        <th className="p-3 text-center font-semibold">Created</th>
                        <th className="p-3 text-right font-semibold">Admin Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) =>
                        editingUserId === u.id ? (
                          <tr key={u.id} className="bg-[#EEF2F7]/60 border-t border-slate-200">
                            <td className="p-2.5">
                              <input
                                type="text"
                                value={editUserName}
                                onChange={(e) => setEditUserName(e.target.value)}
                                className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white w-full"
                              />
                            </td>
                            <td className="p-2.5 font-mono-num text-slate-600">{u.userId}</td>
                            <td className="p-2.5 text-center">
                              <select
                                value={editUserRole}
                                onChange={(e) => setEditUserRole(e.target.value as UserRole)}
                                className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                              >
                                <option value="user">user</option>
                                <option value="admin">admin</option>
                              </select>
                            </td>
                            <td className="p-2.5 text-center">
                              <input
                                type="password"
                                value={editUserPassword}
                                onChange={(e) => setEditUserPassword(e.target.value)}
                                placeholder="New password (optional)"
                                className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white w-44"
                              />
                            </td>
                            <td className="p-2.5 text-center font-mono-num">{u.createdAt.slice(0, 10)}</td>
                            <td className="p-2.5 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onUpdateUser(u.id, {
                                    name: editUserName.trim() || u.name,
                                    role: editUserRole,
                                    newPassword: editUserPassword || undefined,
                                  });
                                  setEditingUserId(null);
                                }}
                                className="rounded-lg px-3 py-1.5 bg-[#1F2A44] text-white font-semibold"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUserId(null)}
                                className="rounded-lg px-3 py-1.5 border border-slate-300 bg-white font-semibold"
                              >
                                Cancel
                              </button>
                            </td>
                          </tr>
                        ) : (
                          <tr key={u.id} className="border-t border-slate-100 hover:bg-slate-50/70">
                            <td className="p-3 font-semibold text-slate-900">{u.name}</td>
                            <td className="p-3 font-mono-num text-slate-700">{u.userId}</td>
                            <td className="p-3 text-center uppercase font-semibold text-slate-600">{u.role}</td>
                            <td className="p-3 text-center">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                                  u.active
                                    ? 'bg-emerald-50 text-[#16A34A] border-emerald-200'
                                    : 'bg-red-50 text-[#DC2626] border-red-200'
                                }`}
                              >
                                {u.active ? 'Active' : 'Suspended'}
                              </span>
                            </td>
                            <td className="p-3 text-center font-mono-num text-slate-500">
                              {u.createdAt.slice(0, 10)}
                            </td>
                            <td className="p-3 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onUpdateUser(u.id, { active: !u.active })}
                                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold"
                              >
                                {u.active ? (
                                  <>
                                    <UserX className="w-3.5 h-3.5" /> Suspend
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5" /> Activate
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingUserId(u.id);
                                  setEditUserName(u.name);
                                  setEditUserRole(u.role);
                                  setEditUserPassword('');
                                }}
                                className="rounded-lg px-2.5 py-1.5 border border-[#1F2A44] text-[#1F2A44] bg-white hover:bg-[#EEF2F7] font-semibold"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteUser(u.id)}
                                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 border border-red-200 text-[#DC2626] bg-white hover:bg-red-50 font-semibold"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Remove
                              </button>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Inspection & Approval Modal */}
      {selectedSub && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedSubId(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-xs font-bold text-[#1F2A44]">
                    {selectedSub.id}
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-[#1F2A44] font-semibold uppercase">
                    {selectedSub.status}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#1F2A44] mt-1">
                  Submitted by {selectedSub.submittedByName} ({selectedSub.submittedByUserId})
                </h3>
                <div className="text-xs text-slate-500 mt-0.5">
                  {selectedSub.seenByAdminAt
                    ? `Seen by Admin at ${formatStamp(selectedSub.seenByAdminAt)}`
                    : 'Not seen by Admin yet'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSubId(null)}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50"
                aria-label="Close submission inspection"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Summary counts */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                Incidents <strong className="font-mono-num text-[#1F2A44] ml-1">{selectedSub.changes.incidents.length}</strong>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                CAPAs <strong className="font-mono-num text-[#1F2A44] ml-1">{selectedSub.changes.capas.length}</strong>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                Hours <strong className="font-mono-num text-[#1F2A44] ml-1">{selectedSub.changes.hours.length}</strong>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                Inspections{' '}
                <strong className="font-mono-num text-[#1F2A44] ml-1">{selectedSub.changes.inspections.length}</strong>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                Training{' '}
                <strong className="font-mono-num text-[#1F2A44] ml-1">{selectedSub.changes.training.length}</strong>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                Pictures{' '}
                <strong className="font-mono-num text-[#1F2A44] ml-1">{selectedSub.changes.pictures.length}</strong>
              </div>
            </div>

            {/* Register Preview Snippets */}
            {selectedSub.changes.incidents.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#1F2A44]">Incidents ({selectedSub.changes.incidents.length})</div>
                <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 text-xs">
                  {selectedSub.changes.incidents.map((row, i) => (
                    <div key={i} className="p-2.5 flex flex-wrap justify-between gap-2">
                      <span>
                        <strong>{row.date}</strong> · {row.department} · {row.eventType} ({row.severity})
                      </span>
                      <span className="text-slate-500">Owner: {row.responsibility || '-'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedSub.changes.capas.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#1F2A44]">CAPAs ({selectedSub.changes.capas.length})</div>
                <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 text-xs">
                  {selectedSub.changes.capas.map((row, i) => (
                    <div key={i} className="p-2.5 flex flex-wrap justify-between gap-2">
                      <span>
                        <strong>{row.department}</strong> · {row.priority} · {row.description}
                      </span>
                      <span className="text-slate-500">Owner: {row.owner}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedSub.changes.hours.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#1F2A44]">Man-Hours ({selectedSub.changes.hours.length})</div>
                <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 text-xs">
                  {selectedSub.changes.hours.map((row, i) => (
                    <div key={i} className="p-2.5">
                      {row.month} · {row.department} · Headcount: {row.averageHeadcount} · Hours:{' '}
                      {row.totalManHours.toLocaleString()}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedSub.changes.inspections.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#1F2A44]">Inspections ({selectedSub.changes.inspections.length})</div>
                <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 text-xs">
                  {selectedSub.changes.inspections.map((row, i) => (
                    <div key={i} className="p-2.5">
                      {row.date} · {row.department} · {row.type} · Findings: {row.findingsClosed}/{row.findingsRaised}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedSub.changes.training.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#1F2A44]">Training ({selectedSub.changes.training.length})</div>
                <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 text-xs">
                  {selectedSub.changes.training.map((row, i) => (
                    <div key={i} className="p-2.5">
                      {row.month} · {row.department} · Trained: {row.employeesTrained}/{row.employeesRequired}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedSub.changes.pictures.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#1F2A44]">
                  Attached Evidence Pictures ({selectedSub.changes.pictures.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedSub.changes.pictures.map((pic) => (
                    <div key={pic.id} className="rounded-xl border border-slate-200 p-2.5 bg-slate-50 space-y-2">
                      <ModalImage src={pic.dataUrl} alt={pic.title} />
                      <div className="text-xs font-bold text-[#1F2A44]">{pic.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {pic.category} · {pic.department} · Ref {pic.linkedRef}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Admin Approve / Reject Controls */}
            {isAdmin && selectedSub.status === 'pending' && (
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Admin Review Note (Visible to Submitter)
                  </label>
                  <input
                    type="text"
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Optional approval comment or rejection reason..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-slate-50 focus:bg-white focus:border-[#1F2A44] focus:outline-none"
                  />
                </div>
                <div className="flex flex-col sm:flex-row justify-end gap-2">
                  <button
                    type="button"
                    disabled={reviewing}
                    onClick={() => handleDecision('reject')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold border border-red-200 text-[#DC2626] bg-white hover:bg-red-50 min-h-[42px]"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>Reject &amp; Return</span>
                  </button>
                  <button
                    type="button"
                    disabled={reviewing}
                    onClick={() => handleDecision('approve')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold bg-[#16A34A] text-white hover:bg-[#15803D] min-h-[42px]"
                  >
                    <Check className="w-4 h-4" />
                    <span>{reviewing ? 'Merging...' : 'Approve & Merge into Master'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
