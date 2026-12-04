import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Edit3,
  ImagePlus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { DEPARTMENTS, WorkbookDataset } from '../data/hseSampleData';
import {
  ApprovedPicture,
  PICTURE_CATEGORIES,
  PictureCategory,
  PublicUser,
  StagedPicture,
} from '../types/collaboration';

async function compressImageToDataUrl(
  file: File
): Promise<{ dataUrl: string; mimeType: 'image/jpeg' | 'image/png' }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const maxDim = 1024;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // Try JPEG 0.78 first; if file is PNG and already compact, keep JPEG for ExcelJS size safety
        let dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        if (dataUrl.length > 650_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.62);
        }
        resolve({ dataUrl, mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function PicturesView({
  user,
  dataset,
  approvedPictures,
  stagedPictures,
  stagedTotalCount,
  submittingMerge,
  onAddStagedPicture,
  onRemoveStagedPicture,
  onSubmitForApproval,
  onAdminAddPicture,
  onAdminUpdatePicture,
  onAdminDeletePicture,
}: {
  user: PublicUser;
  dataset: WorkbookDataset;
  approvedPictures: ApprovedPicture[];
  stagedPictures: StagedPicture[];
  stagedTotalCount: number;
  submittingMerge: boolean;
  onAddStagedPicture: (pic: StagedPicture) => void;
  onRemoveStagedPicture: (picId: string) => void;
  onSubmitForApproval: () => void;
  onAdminAddPicture: (pic: StagedPicture) => Promise<void>;
  onAdminUpdatePicture: (
    id: string,
    patch: Partial<Pick<ApprovedPicture, 'title' | 'category' | 'department' | 'linkedRef' | 'notes'>>
  ) => Promise<void>;
  onAdminDeletePicture: (id: string) => Promise<void>;
}) {
  const isAdmin = user.role === 'admin';
  const depts = dataset.settings.customLists?.departments?.length
    ? dataset.settings.customLists.departments
    : [...DEPARTMENTS];

  const refSuggestions = useMemo(() => {
    const refs: string[] = [];
    dataset.incidents.slice(0, 20).forEach((i) => refs.push(i.id));
    dataset.capas.slice(0, 20).forEach((c) => refs.push(c.id));
    return refs;
  }, [dataset.incidents, dataset.capas]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PictureCategory>('Hazard Reporting');
  const [department, setDepartment] = useState<string>(depts[0] || 'Production');
  const [linkedRef, setLinkedRef] = useState('');
  const [notes, setNotes] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [previewMime, setPreviewMime] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [lightboxPic, setLightboxPic] = useState<StagedPicture | ApprovedPicture | null>(null);

  // Admin inline metadata editor
  const [editingPicId, setEditingPicId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<PictureCategory>('Hazard Reporting');
  const [editDepartment, setEditDepartment] = useState('');
  const [editLinkedRef, setEditLinkedRef] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      setPreviewDataUrl(compressed.dataUrl);
      setPreviewMime(compressed.mimeType);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 80));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewDataUrl) {
      setErrorMsg('Please select an image file first.');
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Please enter a short photo title or hazard description.');
      return;
    }

    setUploading(true);
    setErrorMsg(null);
    const pic: StagedPicture = {
      id: `PIC-${Date.now().toString(36).toUpperCase()}`,
      title: title.trim(),
      category,
      department,
      linkedRef: linkedRef.trim() || '-',
      notes: notes.trim(),
      dataUrl: previewDataUrl,
      mimeType: previewMime,
      createdAt: new Date().toISOString(),
      uploadedByUserId: user.userId,
      uploadedByName: user.name,
    };

    try {
      if (isAdmin) {
        await onAdminAddPicture(pic);
      } else {
        onAddStagedPicture(pic);
      }
      setTitle('');
      setLinkedRef('');
      setNotes('');
      setPreviewDataUrl('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save picture.');
    } finally {
      setUploading(false);
    }
  };

  const startEditApproved = (pic: ApprovedPicture) => {
    setEditingPicId(pic.id);
    setEditTitle(pic.title);
    setEditCategory(pic.category);
    setEditDepartment(pic.department);
    setEditLinkedRef(pic.linkedRef);
    setEditNotes(pic.notes);
  };

  const saveEditApproved = async (id: string) => {
    await onAdminUpdatePicture(id, {
      title: editTitle.trim() || 'Safety Photo',
      category: editCategory,
      department: editDepartment,
      linkedRef: editLinkedRef.trim() || '-',
      notes: editNotes.trim(),
    });
    setEditingPicId(null);
  };

  const filteredApproved = useMemo(() => {
    if (categoryFilter === 'All') return approvedPictures;
    return approvedPictures.filter((p) => p.category === categoryFilter);
  }, [approvedPictures, categoryFilter]);

  return (
    <div className="space-y-5">
      {/* Header Strip */}
      <div className="bg-[#1F2A44] text-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border border-[#1F2A44]">
        <div>
          <h2 className="text-sm font-bold tracking-wide uppercase">
            Hazard Reporting &amp; Safety Evidence Pictures
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            {isAdmin
              ? 'Approved photos embed automatically into the Hazard_Pictures worksheet of the downloaded Excel workbook.'
              : 'Photos you upload stay in your browser session draft until you submit them for Admin approval & merge.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-mono-num bg-white/10 px-2.5 py-1 border border-white/20">
            {approvedPictures.length} Approved in Excel
          </span>
        </div>
      </div>

      {/* Upload Form Card */}
      <section className="bg-white border border-slate-300 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1F2A44]">
            <Camera className="w-4 h-4" />
            <span>
              {isAdmin ? 'Add Approved Evidence Photo' : 'Attach Hazard / Safety Evidence Photo'}
            </span>
          </div>
          {!isAdmin && stagedTotalCount > 0 && (
            <button
              type="button"
              onClick={onSubmitForApproval}
              disabled={submittingMerge}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#2E7D32] text-white hover:bg-[#256628] disabled:opacity-60 min-h-[36px]"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {submittingMerge
                  ? 'Submitting...'
                  : `Submit Draft for Approval (${stagedTotalCount} items)`}
              </span>
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="border border-[#C62828] bg-[#FDECEA] text-[#C62828] px-3 py-2 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSavePhoto} className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5 flex flex-col gap-2">
            <label className="text-xs font-semibold text-slate-700">
              Select Photo (JPEG / PNG / WebP)
            </label>
            <div className="border-2 border-dashed border-slate-300 bg-[#F4F6F9] p-3 flex flex-col items-center justify-center min-h-[180px] text-center">
              {previewDataUrl ? (
                <div className="w-full space-y-2">
                  <img
                    src={previewDataUrl}
                    alt="Preview"
                    className="w-full max-h-[160px] object-contain mx-auto border border-slate-300 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewDataUrl('');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="text-xs font-semibold text-[#C62828] hover:underline"
                  >
                    Remove Selected Image
                  </button>
                </div>
              ) : (
                <label className="cursor-pointer flex flex-col items-center gap-2 py-4 px-2 w-full">
                  <ImagePlus className="w-7 h-7 text-[#1F2A44]" />
                  <span className="text-xs font-semibold text-[#1F2A44]">
                    Tap or click to choose hazard / inspection photo
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Automatically resized for fast upload &amp; Excel embedding
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
          </div>

          <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Photo Title / Hazard Caption *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Blocked fire exit near Line 2 Packaging"
                className="w-full border border-slate-300 px-3 py-2 text-xs sm:text-sm bg-[#F2F4F7] focus:bg-white focus:border-[#1F2A44] focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PictureCategory)}
                className="w-full border border-slate-300 px-2.5 py-2 text-xs sm:text-sm bg-white focus:border-[#1F2A44] focus:outline-none"
              >
                {PICTURE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full border border-slate-300 px-2.5 py-2 text-xs sm:text-sm bg-white focus:border-[#1F2A44] focus:outline-none"
              >
                {depts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Linked Reference (Incident ID / CAPA ID / Area)
              </label>
              <input
                type="text"
                list="pic-ref-suggestions"
                value={linkedRef}
                onChange={(e) => setLinkedRef(e.target.value)}
                placeholder="e.g. INC-2026-014 or CAPA-2026-009"
                className="w-full border border-slate-300 px-3 py-2 text-xs sm:text-sm bg-[#F2F4F7] focus:bg-white focus:border-[#1F2A44] focus:outline-none"
              />
              <datalist id="pic-ref-suggestions">
                {refSuggestions.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Field Observations / Corrective Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe hazard severity, immediate containment taken, or required action..."
                className="w-full border border-slate-300 px-3 py-2 text-xs sm:text-sm bg-[#F2F4F7] focus:bg-white focus:border-[#1F2A44] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={uploading}
                className="w-full sm:w-auto px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#1F2A44] hover:bg-[#2C3A5C] transition-colors min-h-[44px] disabled:opacity-60"
              >
                {uploading
                  ? 'Saving...'
                  : isAdmin
                  ? 'Publish Directly to Approved Excel Pictures'
                  : 'Save Photo to Session Draft'}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Standard User Session-Staged Pictures */}
      {!isAdmin && stagedPictures.length > 0 && (
        <section className="bg-white border-2 border-[#F9A825] p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1F2A44]">
              <Clock className="w-4 h-4 text-[#F9A825]" />
              <span>Your Session Draft Pictures ({stagedPictures.length})</span>
            </div>
            <button
              type="button"
              onClick={onSubmitForApproval}
              disabled={submittingMerge}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1F2A44] text-white hover:bg-[#2C3A5C] min-h-[40px]"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit Drafts to Admin for Merge</span>
            </button>
          </div>
          <p className="text-xs text-slate-600">
            Stored in browser <span className="font-mono-num font-semibold">sessionStorage</span>. Submit for Admin approval to merge into the master database and Excel workbook.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {stagedPictures.map((pic) => (
              <div
                key={pic.id}
                className="border border-slate-300 bg-[#F4F6F9] flex flex-col justify-between"
              >
                <button
                  type="button"
                  onClick={() => setLightboxPic(pic)}
                  className="block w-full bg-white border-b border-slate-200"
                >
                  <img
                    src={pic.dataUrl}
                    alt={pic.title}
                    className="w-full h-44 object-cover"
                  />
                </button>
                <div className="p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#1F2A44] truncate">{pic.title}</span>
                    <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-[#F9A825] text-black shrink-0">
                      Session Draft
                    </span>
                  </div>
                  <div className="text-slate-600">
                    {pic.category} · {pic.department} · Ref: {pic.linkedRef || '-'}
                  </div>
                  {pic.notes && <p className="text-slate-700 line-clamp-2">{pic.notes}</p>}
                  <div className="pt-2 border-t border-slate-200 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onRemoveStagedPicture(pic.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#C62828] hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Draft</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Approved Master Pictures Gallery */}
      <section className="bg-white border border-slate-300 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1F2A44]">
            <CheckCircle2 className="w-4 h-4 text-[#2E7D32]" />
            <span>Approved Evidence Gallery ({filteredApproved.length})</span>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="pic-filter-cat" className="text-xs font-semibold text-slate-600">
              Filter:
            </label>
            <select
              id="pic-filter-cat"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="border border-slate-300 px-2.5 py-1.5 text-xs bg-white focus:border-[#1F2A44] focus:outline-none"
            >
              <option value="All">All Categories</option>
              {PICTURE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredApproved.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-300 bg-[#F4F6F9]">
            No approved pictures yet. Upload hazard or inspection evidence above and submit for Admin approval.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredApproved.map((pic, idx) => (
              <motion.article
                key={pic.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: Math.min(idx * 0.03, 0.2) }}
                className="border border-slate-300 bg-white flex flex-col justify-between"
              >
                <button
                  type="button"
                  onClick={() => setLightboxPic(pic)}
                  className="block w-full bg-[#F4F6F9] border-b border-slate-200"
                >
                  <img
                    src={pic.dataUrl || pic.blobUrl}
                    alt={pic.title}
                    className="w-full h-48 object-cover"
                  />
                </button>

                {editingPicId === pic.id && isAdmin ? (
                  <div className="p-3 space-y-2 text-xs bg-[#F4F6F9]">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full border border-slate-300 px-2 py-1.5 bg-white"
                      placeholder="Title"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as PictureCategory)}
                        className="border border-slate-300 px-2 py-1.5 bg-white"
                      >
                        {PICTURE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <select
                        value={editDepartment}
                        onChange={(e) => setEditDepartment(e.target.value)}
                        className="border border-slate-300 px-2 py-1.5 bg-white"
                      >
                        {depts.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      value={editLinkedRef}
                      onChange={(e) => setEditLinkedRef(e.target.value)}
                      className="w-full border border-slate-300 px-2 py-1.5 bg-white"
                      placeholder="Linked Ref"
                    />
                    <textarea
                      rows={2}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      className="w-full border border-slate-300 px-2 py-1.5 bg-white"
                      placeholder="Notes"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingPicId(null)}
                        className="px-2.5 py-1 border border-slate-300 bg-white font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEditApproved(pic.id)}
                        className="px-2.5 py-1 bg-[#1F2A44] text-white font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 space-y-2 text-xs flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-[#1F2A44] leading-snug">{pic.title}</h3>
                        <span className="font-mono-num text-[10px] px-1.5 py-0.5 bg-[#2E7D32] text-white shrink-0">
                          Excel Ready
                        </span>
                      </div>
                      <div className="text-slate-600">
                        <span className="font-semibold">{pic.category}</span> · {pic.department}
                      </div>
                      <div className="text-slate-500 font-mono-num text-[11px]">
                        {pic.id} · Ref: {pic.linkedRef || '-'}
                      </div>
                      {pic.notes && <p className="text-slate-700 leading-relaxed">{pic.notes}</p>}
                    </div>

                    <div className="pt-2.5 mt-2 border-t border-slate-200 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate">
                        By {pic.uploadedByName} · {(pic.approvedAt || pic.createdAt).slice(0, 10)}
                      </span>
                      {isAdmin && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditApproved(pic)}
                            className="inline-flex items-center gap-1 text-[#1F2A44] font-semibold hover:underline"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onAdminDeletePicture(pic.id)}
                            className="inline-flex items-center gap-1 text-[#C62828] font-semibold hover:underline"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </motion.article>
            ))}
          </div>
        )}
      </section>

      {/* Lightbox Modal */}
      {lightboxPic && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setLightboxPic(null)}
        >
          <div
            className="bg-white border border-slate-300 max-w-2xl w-full p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-2">
              <div>
                <div className="text-sm font-bold text-[#1F2A44]">{lightboxPic.title}</div>
                <div className="text-xs text-slate-600">
                  {lightboxPic.category} · {lightboxPic.department} · Ref: {lightboxPic.linkedRef || '-'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPic(null)}
                aria-label="Close image preview"
                className="p-1.5 border border-slate-300 text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightboxPic.dataUrl}
              alt={lightboxPic.title}
              className="w-full max-h-[65vh] object-contain bg-[#F4F6F9] border border-slate-200"
            />
            {lightboxPic.notes && (
              <p className="text-xs text-slate-700 bg-[#F4F6F9] p-2.5 border border-slate-200">
                {lightboxPic.notes}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
