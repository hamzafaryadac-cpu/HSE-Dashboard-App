import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  Eye,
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

  // Admin Create User form
  const [newName, setNewName] = useState('');
  const [newUserId, setNewUserId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('user');
  const [userError, setUserError] = useState<string | null>(null);
  const [savingUser, setSavingUser] = useState(false);

  // Admin inline user edit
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
    <div className="space-y-5">
      {/* Admin Live Notification Banner */}
      {isAdmin && pendingCount > 0 && (
        <div className="bg-[#EEF2F7] border-2 border-[#1F2A44] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#1F2A44]">
            <Bell className="w-4 h-4 text-[#C62828] shrink-0" />
            <span>
              {unseenPendingCount > 0
                ? `${unseenPendingCount} unseen merge request${unseenPendingCount === 1 ? '' : 's'} waiting (${pendingCount} pending total).`
                : `${pendingCount} pending merge request${pendingCount === 1 ? '' : 's'} awaiting your approval before merging into Excel.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubTab('submissions');
              setStatusFilter('pending');
            }}
            className="px-3 py-1.5 text-xs font-semibold bg-[#1F2A44] text-white hover:bg-[#2C3A5C] self-start sm:self-auto"
          >
            Review Pending Queue
          </button>
        </div>
      )}

      {/* Header & Sub-Tabs */}
      <div className="bg-white border border-slate-300">
        <div className="bg-[#1F2A44] text-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wide">
              {isAdmin
                ? 'Approvals, Seen Tracking & User Management'
                : 'Your Submissions, Read Receipts & Activity Tracking'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {isAdmin
                ? 'Review team merge requests, track read receipts, and manage all user accounts.'
                : 'Track whether Admin has viewed or approved your submitted register rows and pictures.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap border-b border-slate-300 bg-[#F4F6F9]">
          <button
            type="button"
            onClick={() => setSubTab('submissions')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
              subTab === 'submissions'
                ? 'bg-white text-[#1F2A44] border-[#1F2A44]'
                : 'text-slate-600 border-transparent hover:text-[#1F2A44]'
            }`}
          >
            <span>Merge Requests ({submissions.length})</span>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono-num bg-[#C62828] text-white">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('activity')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
              subTab === 'activity'
                ? 'bg-white text-[#1F2A44] border-[#1F2A44]'
                : 'text-slate-600 border-transparent hover:text-[#1F2A44]'
            }`}
          >
            <span>Activity &amp; Seen Receipts ({activityLog.length})</span>
            {unseenActivityCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-mono-num bg-[#F9A825] text-black">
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
                  ? 'bg-white text-[#1F2A44] border-[#1F2A44]'
                  : 'text-slate-600 border-transparent hover:text-[#1F2A44]'
              }`}
            >
              User Accounts CRUD ({users.length})
            </button>
          )}
        </div>

        {/* SUBMISSIONS TAB */}
        {subTab === 'submissions' && (
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      statusFilter === st
                        ? 'bg-[#1F2A44] text-white border-[#1F2A44]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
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
            </div>

            {filteredSubmissions.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-300 bg-[#F4F6F9]">
                No merge submissions match the selected filter.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredSubmissions.map((sub) => {
                  const statusColor =
                    sub.status === 'approved'
                      ? 'bg-[#2E7D32] text-white'
                      : sub.status === 'rejected'
                      ? 'bg-[#C62828] text-white'
                      : 'bg-[#F9A825] text-black';
                  const rowTotal =
                    sub.changes.hours.length +
                    sub.changes.incidents.length +
                    sub.changes.capas.length +
                    sub.changes.inspections.length +
                    sub.changes.training.length;

                  return (
                    <div
                      key={sub.id}
                      className="border border-slate-300 bg-white p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-num text-xs font-bold text-[#1F2A44]">
                            {sub.id}
                          </span>
                          <span className={`px-2 py-0.5 text-[11px] font-semibold ${statusColor}`}>
                            {sub.status.toUpperCase()}
                          </span>
                          {sub.seenByAdminAt ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2E7D32] bg-[#E8F5E9] px-2 py-0.5 border border-[#2E7D32]/30">
                              <CheckCheck className="w-3.5 h-3.5" />
                              Seen by Admin ({formatStamp(sub.seenByAdminAt)})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 bg-[#F2F4F7] px-2 py-0.5 border border-slate-300">
                              <Clock className="w-3.5 h-3.5" />
                              Unseen by Admin
                            </span>
                          )}
                        </div>

                        <div className="text-xs sm:text-sm font-semibold text-slate-900">
                          {sub.submittedByName} ({sub.submittedByUserId}) — {sub.summary}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                          <span>Submitted: {formatStamp(sub.createdAt)}</span>
                          <span>Register rows: {rowTotal}</span>
                          <span>Pictures: {sub.changes.pictures.length}</span>
                          {sub.seenByUsers.length > 0 && (
                            <span>
                              Seen by: {sub.seenByUsers.map((r) => r.name).join(', ')}
                            </span>
                          )}
                        </div>

                        {sub.adminNote && (
                          <div className="text-xs text-slate-700 bg-[#F4F6F9] px-2.5 py-1.5 border-l-2 border-[#1F2A44]">
                            Admin Note: {sub.adminNote}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openInspection(sub)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#1F2A44] text-white hover:bg-[#2C3A5C] min-h-[38px]"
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
                            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold border border-[#C62828] text-[#C62828] bg-white hover:bg-[#FDECEA] min-h-[38px]"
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
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-600">
                Every team signup, submission, approval, picture upload, and edit is logged with viewer read receipts.
              </p>
              {unseenActivityCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkActivitySeen}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#1F2A44] text-white hover:bg-[#2C3A5C]"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark All Activity Seen</span>
                </button>
              )}
            </div>

            {activityLog.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-300 bg-[#F4F6F9]">
                No activity recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-300">
                {activityLog.map((act) => {
                  const seenByNames = act.seenBy.map((s) => `${s.name} (${formatStamp(s.seenAt)})`);
                  return (
                    <div
                      key={act.id}
                      className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[#1F2A44]">{act.actorName}</span>
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold uppercase bg-[#EEF2F7] text-[#1F2A44]">
                            {act.actorRole}
                          </span>
                          <span className="text-slate-500 font-mono-num">
                            {formatStamp(act.createdAt)}
                          </span>
                        </div>
                        <div className="text-xs text-slate-800">{act.detail}</div>
                      </div>
                      <div className="text-[11px] text-slate-600 shrink-0 sm:text-right">
                        {seenByNames.length > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[#2E7D32] font-medium">
                            <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>Seen by: {seenByNames.join(', ')}</span>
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
          <div className="p-4 sm:p-5 space-y-5">
            <form
              onSubmit={handleCreateUserSubmit}
              className="border border-slate-300 bg-[#F4F6F9] p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#1F2A44]">
                <UserPlus className="w-4 h-4" />
                <span>Create New User Account</span>
              </div>
              {userError && (
                <div className="border border-[#C62828] bg-[#FDECEA] text-[#C62828] px-3 py-2 text-xs font-medium">
                  {userError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Full Name"
                  className="border border-slate-300 px-3 py-2 text-xs bg-white focus:border-[#1F2A44] focus:outline-none"
                  required
                />
                <input
                  type="text"
                  value={newUserId}
                  onChange={(e) => setNewUserId(e.target.value)}
                  placeholder="User ID"
                  className="border border-slate-300 px-3 py-2 text-xs bg-white focus:border-[#1F2A44] focus:outline-none"
                  required
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Password"
                  className="border border-slate-300 px-3 py-2 text-xs bg-white focus:border-[#1F2A44] focus:outline-none"
                  required
                />
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="border border-slate-300 px-2.5 py-2 text-xs bg-white focus:border-[#1F2A44] focus:outline-none"
                >
                  <option value="user">Standard User (Submit &amp; Track)</option>
                  <option value="admin">Co-Admin (Full Access)</option>
                </select>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="px-4 py-2 text-xs font-semibold bg-[#1F2A44] text-white hover:bg-[#2C3A5C] min-h-[38px] disabled:opacity-60"
                >
                  {savingUser ? 'Creating...' : 'Add User'}
                </button>
              </div>
            </form>

            {users.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-300">
                No team user accounts created yet. Users can sign up from the Login screen or be added above.
              </div>
            ) : (
              <>
                {/* Mobile Single-Column Cards */}
                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {users.map((u) => (
                    <div key={u.id} className="border border-slate-300 p-3.5 bg-white space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-[#1F2A44]">{u.name}</div>
                          <div className="font-mono-num text-slate-500">ID: {u.userId}</div>
                        </div>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-semibold ${
                            u.active ? 'bg-[#2E7D32] text-white' : 'bg-[#C62828] text-white'
                          }`}
                        >
                          {u.active ? 'Active' : 'Suspended'}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        Role: <span className="font-semibold uppercase">{u.role}</span> · Created{' '}
                        {u.createdAt.slice(0, 10)}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
                        <button
                          type="button"
                          onClick={() => onUpdateUser(u.id, { active: !u.active })}
                          className="px-2.5 py-1.5 border border-slate-300 font-semibold text-slate-700"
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
                          className="px-2.5 py-1.5 border border-[#1F2A44] font-semibold text-[#1F2A44]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteUser(u.id)}
                          className="px-2.5 py-1.5 border border-[#C62828] font-semibold text-[#C62828]"
                        >
                          Remove User
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto border border-slate-300">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#1F2A44] text-white">
                        <th className="p-2.5 text-left">Name</th>
                        <th className="p-2.5 text-left">User ID</th>
                        <th className="p-2.5 text-center">Role</th>
                        <th className="p-2.5 text-center">Status</th>
                        <th className="p-2.5 text-center">Created</th>
                        <th className="p-2.5 text-right">Admin Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) =>
                        editingUserId === u.id ? (
                          <tr key={u.id} className="bg-[#EEF2F7] border-t border-slate-300">
                            <td className="p-2">
                              <input
                                type="text"
                                value={editUserName}
                                onChange={(e) => setEditUserName(e.target.value)}
                                className="border border-slate-300 px-2 py-1 bg-white w-full"
                              />
                            </td>
                            <td className="p-2 font-mono-num text-slate-600">{u.userId}</td>
                            <td className="p-2 text-center">
                              <select
                                value={editUserRole}
                                onChange={(e) => setEditUserRole(e.target.value as UserRole)}
                                className="border border-slate-300 px-2 py-1 bg-white"
                              >
                                <option value="user">user</option>
                                <option value="admin">admin</option>
                              </select>
                            </td>
                            <td className="p-2 text-center">
                              <input
                                type="password"
                                value={editUserPassword}
                                onChange={(e) => setEditUserPassword(e.target.value)}
                                placeholder="New password (optional)"
                                className="border border-slate-300 px-2 py-1 bg-white w-40"
                              />
                            </td>
                            <td className="p-2 text-center font-mono-num">{u.createdAt.slice(0, 10)}</td>
                            <td className="p-2 text-right space-x-2">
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
                                className="px-2.5 py-1 bg-[#1F2A44] text-white font-semibold"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUserId(null)}
                                className="px-2.5 py-1 border border-slate-300 bg-white font-semibold"
                              >
                                Cancel
                              </button>
                            </td>
                          </tr>
                        ) : (
                          <tr key={u.id} className="border-t border-slate-200 hover:bg-[#F4F6F9]">
                            <td className="p-2.5 font-semibold text-slate-900">{u.name}</td>
                            <td className="p-2.5 font-mono-num text-slate-700">{u.userId}</td>
                            <td className="p-2.5 text-center uppercase font-semibold">{u.role}</td>
                            <td className="p-2.5 text-center">
                              <span
                                className={`inline-block px-2 py-0.5 text-[11px] font-semibold ${
                                  u.active
                                    ? 'bg-[#2E7D32] text-white'
                                    : 'bg-[#C62828] text-white'
                                }`}
                              >
                                {u.active ? 'Active' : 'Suspended'}
                              </span>
                            </td>
                            <td className="p-2.5 text-center font-mono-num text-slate-600">
                              {u.createdAt.slice(0, 10)}
                            </td>
                            <td className="p-2.5 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onUpdateUser(u.id, { active: !u.active })}
                                className="inline-flex items-center gap-1 px-2 py-1 border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 font-semibold"
                              >
                                {u.active ? (
                                  <>
                                    <UserX className="w-3 h-3" /> Suspend
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3 h-3" /> Activate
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
                                className="px-2 py-1 border border-[#1F2A44] text-[#1F2A44] bg-white hover:bg-[#EEF2F7] font-semibold"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteUser(u.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 border border-[#C62828] text-[#C62828] bg-white hover:bg-[#FDECEA] font-semibold"
                              >
                                <Trash2 className="w-3 h-3" /> Remove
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
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setSelectedSubId(null)}
        >
          <div
            className="bg-white border border-slate-300 max-w-3xl w-full max-h-[90vh] overflow-y-auto p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-xs font-bold text-[#1F2A44]">
                    {selectedSub.id}
                  </span>
                  <span className="text-xs px-2 py-0.5 bg-[#EEF2F7] text-[#1F2A44] font-semibold uppercase">
                    {selectedSub.status}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#1F2A44] mt-1">
                  Submitted by {selectedSub.submittedByName} ({selectedSub.submittedByUserId})
                </h3>
                <div className="text-xs text-slate-600 mt-0.5">
                  {selectedSub.seenByAdminAt
                    ? `Seen by Admin at ${formatStamp(selectedSub.seenByAdminAt)}`
                    : 'Not seen by Admin yet'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSubId(null)}
                className="p-1.5 border border-slate-300 hover:bg-slate-100"
                aria-label="Close submission inspection"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Summary counts */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="border border-slate-200 p-2.5 bg-[#F4F6F9]">
                Incidents: <strong className="font-mono-num">{selectedSub.changes.incidents.length}</strong>
              </div>
              <div className="border border-slate-200 p-2.5 bg-[#F4F6F9]">
                CAPAs: <strong className="font-mono-num">{selectedSub.changes.capas.length}</strong>
              </div>
              <div className="border border-slate-200 p-2.5 bg-[#F4F6F9]">
                Hours: <strong className="font-mono-num">{selectedSub.changes.hours.length}</strong>
              </div>
              <div className="border border-slate-200 p-2.5 bg-[#F4F6F9]">
                Inspections:{' '}
                <strong className="font-mono-num">{selectedSub.changes.inspections.length}</strong>
              </div>
              <div className="border border-slate-200 p-2.5 bg-[#F4F6F9]">
                Training:{' '}
                <strong className="font-mono-num">{selectedSub.changes.training.length}</strong>
              </div>
              <div className="border border-slate-200 p-2.5 bg-[#F4F6F9]">
                Pictures:{' '}
                <strong className="font-mono-num">{selectedSub.changes.pictures.length}</strong>
              </div>
            </div>

            {/* Register Preview Snippets */}
            {selectedSub.changes.incidents.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs font-bold text-[#1F2A44]">Incidents ({selectedSub.changes.incidents.length})</div>
                <div className="border border-slate-200 divide-y divide-slate-200 text-xs">
                  {selectedSub.changes.incidents.map((row, i) => (
                    <div key={i} className="p-2 flex flex-wrap justify-between gap-2">
                      <span>
                        <strong>{row.date}</strong> · {row.department} · {row.eventType} ({row.severity})
                      </span>
                      <span className="text-slate-600">Owner: {row.responsibility || '-'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedSub.changes.capas.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs font-bold text-[#1F2A44]">CAPAs ({selectedSub.changes.capas.length})</div>
                <div className="border border-slate-200 divide-y divide-slate-200 text-xs">
                  {selectedSub.changes.capas.map((row, i) => (
                    <div key={i} className="p-2 flex flex-wrap justify-between gap-2">
                      <span>
                        <strong>{row.department}</strong> · {row.priority} · {row.description}
                      </span>
                      <span className="text-slate-600">Owner: {row.owner}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedSub.changes.hours.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs font-bold text-[#1F2A44]">Man-Hours ({selectedSub.changes.hours.length})</div>
                <div className="border border-slate-200 divide-y divide-slate-200 text-xs">
                  {selectedSub.changes.hours.map((row, i) => (
                    <div key={i} className="p-2">
                      {row.month} · {row.department} · Headcount: {row.averageHeadcount} · Hours:{' '}
                      {row.totalManHours.toLocaleString()}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedSub.changes.inspections.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs font-bold text-[#1F2A44]">Inspections ({selectedSub.changes.inspections.length})</div>
                <div className="border border-slate-200 divide-y divide-slate-200 text-xs">
                  {selectedSub.changes.inspections.map((row, i) => (
                    <div key={i} className="p-2">
                      {row.date} · {row.department} · {row.type} · Findings: {row.findingsClosed}/{row.findingsRaised}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedSub.changes.training.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs font-bold text-[#1F2A44]">Training ({selectedSub.changes.training.length})</div>
                <div className="border border-slate-200 divide-y divide-slate-200 text-xs">
                  {selectedSub.changes.training.map((row, i) => (
                    <div key={i} className="p-2">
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
                    <div key={pic.id} className="border border-slate-300 p-2 bg-[#F4F6F9] space-y-1.5">
                      <img
                        src={pic.dataUrl}
                        alt={pic.title}
                        className="w-full h-36 object-cover border border-slate-200 bg-white"
                      />
                      <div className="text-xs font-bold text-[#1F2A44]">{pic.title}</div>
                      <div className="text-[11px] text-slate-600">
                        {pic.category} · {pic.department} · Ref: {pic.linkedRef}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Admin Approve / Reject Controls */}
            {isAdmin && selectedSub.status === 'pending' && (
              <div className="border-t border-slate-300 pt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Admin Review Note (Visible to Submitter)
                  </label>
                  <input
                    type="text"
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Optional approval comment or rejection reason..."
                    className="w-full border border-slate-300 px-3 py-2 text-xs bg-[#F2F4F7] focus:bg-white focus:border-[#1F2A44] focus:outline-none"
                  />
                </div>
                <div className="flex flex-col sm:flex-row justify-end gap-2">
                  <button
                    type="button"
                    disabled={reviewing}
                    onClick={() => handleDecision('reject')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold border border-[#C62828] text-[#C62828] bg-white hover:bg-[#FDECEA] min-h-[42px]"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>Reject &amp; Return</span>
                  </button>
                  <button
                    type="button"
                    disabled={reviewing}
                    onClick={() => handleDecision('approve')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[#2E7D32] text-white hover:bg-[#256628] min-h-[42px]"
                  >
                    <Check className="w-4 h-4" />
                    <span>{reviewing ? 'Merging...' : 'Approve & Merge into Master Workbook'}</span>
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
