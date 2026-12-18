import type {
  HoursRow,
  IncidentRow,
  CapaRow,
  InspectionRow,
  TrainingRow,
  WorkbookDataset,
} from '../data/hseSampleData.ts';

export type UserRole = 'admin' | 'user';

export interface PublicUser {
  id: string;
  userId: string;
  name: string;
  role: UserRole;
  createdAt: string;
  active: boolean;
}

export type PictureCategory =
  | 'Hazard Reporting'
  | 'Incident Evidence'
  | 'CAPA Evidence'
  | 'Inspection Photo'
  | 'Training Evidence';

export const PICTURE_CATEGORIES: PictureCategory[] = [
  'Hazard Reporting',
  'Incident Evidence',
  'CAPA Evidence',
  'Inspection Photo',
  'Training Evidence',
];

export interface StagedPicture {
  id: string;
  title: string;
  category: PictureCategory;
  department: string;
  linkedRef: string;
  notes: string;
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  createdAt: string;
  uploadedByUserId: string;
  uploadedByName: string;
}

export interface ApprovedPicture extends StagedPicture {
  blobUrl?: string;
  approvedBy: string;
  approvedAt: string;
}

export interface SubmissionChanges {
  hours: HoursRow[];
  incidents: IncidentRow[];
  capas: CapaRow[];
  inspections: InspectionRow[];
  training: TrainingRow[];
  pictures: StagedPicture[];
}

export interface SeenReceipt {
  userId: string;
  name: string;
  role: UserRole;
  seenAt: string;
}

export interface MergeSubmission {
  id: string;
  submittedByUserId: string;
  submittedByName: string;
  summary: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  adminNote?: string;
  seenByAdminAt?: string;
  seenByUsers: SeenReceipt[];
  changes: SubmissionChanges;
}

export interface ActivityLogEntry {
  id: string;
  actorUserId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  detail: string;
  targetId?: string;
  createdAt: string;
  seenBy: SeenReceipt[];
}

export interface WorkspacePayload {
  user: PublicUser;
  storageMode: string;
  masterDataset: WorkbookDataset;
  approvedPictures: ApprovedPicture[];
  submissions: MergeSubmission[];
  pendingCount: number;
  unseenPendingCount: number;
  activityLog: ActivityLogEntry[];
  users?: PublicUser[];
}
