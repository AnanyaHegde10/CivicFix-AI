import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCircle2,
  Database,
  ImagePlus,
  Lock,
  Save,
  Search,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { MUNICIPAL_WARDS } from '../data/demoSeed';
import {
  authorizeOfficerAccount,
  compressImageFile,
  seedDemoComplaintsToFirestore,
  updateComplaintAsOfficer,
  uploadImageDataUrl,
} from '../services/civicStore';
import {
  COMPLAINT_STATUSES,
  DEPARTMENTS,
  URGENCY_LEVELS,
  type ComplaintFilters,
  type ComplaintRecord,
  type ComplaintStatus,
  type Department,
  type UrgencyLevel,
  type UserSession,
} from '../types/civic';
import { computeDashboardMetrics, filterComplaints } from '../utils/civicLogic';
import {
  CivicPhoto,
  StatusIndicator,
  UrgencyIndicator,
  formatRelativeTime,
  formatReportedDate,
} from './StatusIndicator';

const SAMPLE_PROOF_URL = '/src/assets/images/civic_road_repaired_1797439496131.jpg';

interface OfficerDashboardViewProps {
  session: UserSession | null;
  complaints: ComplaintRecord[];
  onOpenAuth: () => void;
  onComplaintUpdated: (updated: ComplaintRecord) => void;
  onRefreshFromFirestore: () => Promise<void>;
}

export function OfficerDashboardView({
  session,
  complaints,
  onOpenAuth,
  onComplaintUpdated,
  onRefreshFromFirestore,
}: OfficerDashboardViewProps) {
  const [filters, setFilters] = useState<ComplaintFilters>({
    status: 'All',
    department: 'All',
    urgency: 'All',
    ward: 'All',
    searchQuery: '',
  });

  const [editing, setEditing] = useState<ComplaintRecord | null>(null);
  const [editDept, setEditDept] = useState<Department>('Roads & Civil Works');
  const [editUrgency, setEditUrgency] = useState<UrgencyLevel>('Medium');
  const [editStatus, setEditStatus] = useState<ComplaintStatus>('In Progress');
  const [editOfficerName, setEditOfficerName] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editProofPreview, setEditProofPreview] = useState('');
  const [pendingProofDataUrl, setPendingProofDataUrl] = useState<string | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Admin tools state
  const [seedBusy, setSeedBusy] = useState(false);
  const [showAdminOfficerForm, setShowAdminOfficerForm] = useState(false);
  const [newOfficerUid, setNewOfficerUid] = useState('');
  const [newOfficerEmail, setNewOfficerEmail] = useState('');
  const [newOfficerName, setNewOfficerName] = useState('');
  const [newOfficerDept, setNewOfficerDept] = useState<Department>('Roads & Civil Works');
  const [newOfficerBadge, setNewOfficerBadge] = useState('OFF-204');
  const [adminStatusMsg, setAdminStatusMsg] = useState<string | null>(null);

  const metrics = useMemo(() => computeDashboardMetrics(complaints), [complaints]);
  const filtered = useMemo(() => filterComplaints(complaints, filters), [complaints, filters]);

  const isAuthorized = session?.role === 'officer' || session?.role === 'admin';

  useEffect(() => {
    if (!editing) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditing(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editing]);

  const openManageDrawer = (item: ComplaintRecord) => {
    setEditing(item);
    setEditDept(item.department);
    setEditUrgency(item.urgency);
    setEditStatus(item.status);
    setEditOfficerName(item.assignedOfficerName || session?.displayName || 'Officer');
    setEditNote(item.resolutionNote || '');
    setEditProofPreview(item.resolutionImageUrl || '');
    setPendingProofDataUrl(null);
    setSaveError(null);
  };

  const handleProofFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaveError(null);
    try {
      const dataUrl = await compressImageFile(file);
      setPendingProofDataUrl(dataUrl);
      setEditProofPreview(dataUrl);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to process resolution photo.');
    }
  };

  const handleSaveUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !session) return;

    if (editStatus === 'Resolved' && editNote.trim().length < 5) {
      setSaveError('Please enter a brief resolution summary before marking the complaint Resolved.');
      return;
    }

    setSaveBusy(true);
    setSaveError(null);
    try {
      let finalProofUrl = editProofPreview;
      if (pendingProofDataUrl) {
        finalProofUrl = await uploadImageDataUrl(pendingProofDataUrl, 'resolution');
      }

      if (!session.isDemoSandbox) {
        await updateComplaintAsOfficer({
          complaintId: editing.id,
          department: editDept,
          urgency: editUrgency,
          status: editStatus,
          assignedOfficerName: editOfficerName,
          resolutionImageUrl: finalProofUrl || undefined,
          resolutionNote: editNote || undefined,
        });
      }

      const now = Date.now();
      const updatedRecord: ComplaintRecord = {
        ...editing,
        department: editDept,
        urgency: editUrgency,
        status: editStatus,
        assignedOfficerName: editOfficerName.trim() || undefined,
        resolutionImageUrl: finalProofUrl || undefined,
        resolutionNote: editNote.trim() || undefined,
        updatedAtMs: now,
        resolvedAtMs: editStatus === 'Resolved' ? editing.resolvedAtMs || now : undefined,
      };
      onComplaintUpdated(updatedRecord);
      setToastMsg(`Updated ${updatedRecord.trackingCode} (${updatedRecord.status} · ${updatedRecord.department}).`);
      setEditing(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save officer update.');
    } finally {
      setSaveBusy(false);
    }
  };

  const handleSeedFirestore = async () => {
    setSeedBusy(true);
    setAdminStatusMsg(null);
    try {
      const count = await seedDemoComplaintsToFirestore();
      await onRefreshFromFirestore();
      setAdminStatusMsg(
        count > 0
          ? `Seeded ${count} realistic municipal complaints into Firestore.`
          : 'All demo complaints are already synced in Firestore.',
      );
    } catch (err) {
      setAdminStatusMsg(err instanceof Error ? err.message : 'Failed to seed Firestore.');
    } finally {
      setSeedBusy(false);
    }
  };

  const handleAuthorizeOfficer = async (e: FormEvent) => {
    e.preventDefault();
    setAdminStatusMsg(null);
    try {
      await authorizeOfficerAccount({
        uid: newOfficerUid,
        email: newOfficerEmail,
        name: newOfficerName,
        department: newOfficerDept,
        badgeId: newOfficerBadge,
      });
      setAdminStatusMsg(`Authorized officer ${newOfficerName} (${newOfficerBadge}).`);
      setNewOfficerUid('');
      setNewOfficerEmail('');
      setNewOfficerName('');
      setShowAdminOfficerForm(false);
    } catch (err) {
      setAdminStatusMsg(err instanceof Error ? err.message : 'Unable to authorize officer.');
    }
  };

  if (!isAuthorized) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-8 space-y-5">
        <div className="flex items-start gap-3.5">
          <Lock className="w-6 h-6 text-[#0B1F3A] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-[#0B1F3A]">
              Municipal Officer & Administrator Portal
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {session?.role === 'citizen'
                ? `Your current session (${session.email}) has Citizen permissions. Citizen accounts cannot self-register or escalate to Officer access.`
                : 'Authorized login is required to view operational queues, reassign departments, update complaint progress, and upload resolution verification photos.'}
            </p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs text-slate-700 space-y-1.5">
          <p className="font-semibold text-slate-900">Role-Based Access Enforcement</p>
          <p>
            Officer credentials are verified server-side against the administrator-managed
            Firestore officer registry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2.5 bg-[#0B1F3A] hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors"
          >
            Authorized Officer Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Officer Header */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-700">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>
              {session.role === 'admin' ? 'Administrator Operations' : 'Officer Operations'} ·{' '}
              {session.badgeId || 'OFF-101'}
              {session.isDemoSandbox ? ' · Sandbox Preview' : ''}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[#0B1F3A] mt-1">
            Department Dispatch & Resolution Console
          </h1>
        </div>

        {session.role === 'admin' && !session.isDemoSandbox && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={seedBusy}
              onClick={handleSeedFirestore}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              {seedBusy ? 'Syncing...' : 'Sync Demo Dataset'}
            </button>
            <button
              type="button"
              onClick={() => setShowAdminOfficerForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              Authorize Officer
            </button>
          </div>
        )}
      </div>

      {adminStatusMsg && (
        <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-xl text-xs text-teal-950" role="status">
          {adminStatusMsg}
        </div>
      )}

      {toastMsg && (
        <div
          className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-950 flex items-center justify-between gap-3"
          role="status"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            {toastMsg}
          </span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="Dismiss notification"
            className="text-emerald-800 hover:text-emerald-950"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Admin Officer Authorization Drawer */}
      {showAdminOfficerForm && session.role === 'admin' && !session.isDemoSandbox && (
        <form
          onSubmit={handleAuthorizeOfficer}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0B1F3A]">
              Authorize Municipal Officer in Firestore Registry
            </h2>
            <button
              type="button"
              onClick={() => setShowAdminOfficerForm(false)}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              required
              placeholder="Firebase User UID"
              value={newOfficerUid}
              onChange={(e) => setNewOfficerUid(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
            <input
              type="email"
              required
              placeholder="Officer Email"
              value={newOfficerEmail}
              onChange={(e) => setNewOfficerEmail(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              required
              placeholder="Officer Name"
              value={newOfficerName}
              onChange={(e) => setNewOfficerName(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
            <select
              value={newOfficerDept}
              onChange={(e) => setNewOfficerDept(e.target.value as Department)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Badge ID"
                value={newOfficerBadge}
                onChange={(e) => setNewOfficerBadge(e.target.value)}
                className="w-24 px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
              />
              <button
                type="submit"
                className="flex-1 px-3 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 whitespace-nowrap"
              >
                Grant Access
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Operational KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4">
          <p className="text-xs font-medium text-slate-500">Critical Open</p>
          <p className="text-2xl font-bold text-rose-700 font-mono tabular-nums mt-1">
            {metrics.criticalOpen}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4">
          <p className="text-xs font-medium text-slate-500">Awaiting Action</p>
          <p className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-1">
            {metrics.pending}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4">
          <p className="text-xs font-medium text-slate-500">Work in Progress</p>
          <p className="text-2xl font-bold text-sky-700 font-mono tabular-nums mt-1">
            {metrics.inProgress}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4">
          <p className="text-xs font-medium text-slate-500">Successfully Resolved</p>
          <p className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
            {metrics.resolved}
          </p>
        </div>
      </div>

      {/* Multi-Filter Queue Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="officer-search" className="sr-only">
              Search officer queue
            </label>
            <input
              id="officer-search"
              type="search"
              value={filters.searchQuery}
              onChange={(e) => setFilters((f) => ({ ...f, searchQuery: e.target.value }))}
              placeholder="Search code or street..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
            />
          </div>

          <select
            aria-label="Filter queue by status"
            value={filters.status}
            onChange={(e) =>
              setFilters((f) => ({ ...f, status: e.target.value as ComplaintFilters['status'] }))
            }
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="All">All Statuses</option>
            {COMPLAINT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter queue by department"
            value={filters.department}
            onChange={(e) =>
              setFilters((f) => ({
                ...f,
                department: e.target.value as ComplaintFilters['department'],
              }))
            }
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="All">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter queue by priority"
            value={filters.urgency}
            onChange={(e) =>
              setFilters((f) => ({ ...f, urgency: e.target.value as ComplaintFilters['urgency'] }))
            }
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="All">All Priorities</option>
            {URGENCY_LEVELS.map((u) => (
              <option key={u} value={u}>
                {u} Priority
              </option>
            ))}
          </select>

          <select
            aria-label="Filter queue by location ward"
            value={filters.ward}
            onChange={(e) => setFilters((f) => ({ ...f, ward: e.target.value }))}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="All">All Wards</option>
            {MUNICIPAL_WARDS.map((w) => (
              <option key={w.id} value={w.name}>
                {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* High-Density Operations Table (Desktop) + Compact Queue Cards (Mobile) */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Ticket</th>
                <th className="py-3 px-4">Issue & Location</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No complaints match the selected officer filters.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums block">
                        {item.trackingCode}
                      </span>
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {formatReportedDate(item.createdAtMs)} · {formatRelativeTime(item.createdAtMs)}
                      </span>
                    </td>
                    <td className="py-3 px-4 align-top max-w-xs">
                      <p className="font-semibold text-slate-900 line-clamp-1">{item.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {item.locationLabel} · {item.ward}
                      </p>
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <span className="font-medium text-slate-800">{item.department}</span>
                      {item.assignedOfficerName && (
                        <span className="block text-[11px] text-slate-500">
                          {item.assignedOfficerName}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <UrgencyIndicator urgency={item.urgency} />
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <StatusIndicator status={item.status} />
                    </td>
                    <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openManageDrawer(item)}
                        aria-label={`Manage ticket ${item.trackingCode}`}
                        className="px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="md:hidden divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <p className="py-10 px-4 text-center text-xs text-slate-500">
              No complaints match the selected officer filters.
            </p>
          ) : (
            filtered.map((item) => (
              <div key={item.id} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#0B1F3A] tabular-nums">
                    {item.trackingCode}
                  </span>
                  <StatusIndicator status={item.status} />
                </div>
                <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                <p className="text-xs text-slate-600">
                  {item.locationLabel} · {item.ward}
                </p>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2 text-xs">
                    <UrgencyIndicator urgency={item.urgency} />
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-500 truncate max-w-[160px]">{item.department}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openManageDrawer(item)}
                    aria-label={`Manage ticket ${item.trackingCode}`}
                    className="px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    Manage
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Manage Ticket Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manage-ticket-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditing(null);
          }}
        >
          <form
            onSubmit={handleSaveUpdate}
            className="bg-white border border-slate-200 rounded-xl shadow-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 z-10">
              <div>
                <span className="font-mono text-xs font-semibold text-teal-700 tabular-nums">
                  {editing.trackingCode}
                </span>
                <h2 id="manage-ticket-title" className="text-lg font-bold text-[#0B1F3A]">
                  Update Dispatch & Resolution Proof
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close manage ticket modal"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start bg-slate-50 border border-slate-200 rounded-lg p-4">
                <CivicPhoto
                  src={editing.imageUrl}
                  alt={editing.title}
                  className="sm:col-span-5 w-full h-32 object-cover rounded-lg border border-slate-200"
                />
                <div className="sm:col-span-7 space-y-1.5 text-xs">
                  <p className="font-semibold text-slate-900">{editing.title}</p>
                  <p className="text-slate-600">
                    {editing.locationLabel} · {editing.ward}
                  </p>
                  <p className="text-slate-600 leading-relaxed">{editing.aiSummary}</p>
                </div>
              </div>

              {editing.status === 'Resolved' && session.role !== 'admin' && !session.isDemoSandbox && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                  This ticket is already marked Resolved. Only Administrators can modify closed
                  records.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="officer-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Department
                  </label>
                  <select
                    id="officer-dept"
                    value={editDept}
                    onChange={(e) => setEditDept(e.target.value as Department)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="officer-status" className="block text-xs font-semibold text-slate-700 mb-1">
                    Complaint Status
                  </label>
                  <select
                    id="officer-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as ComplaintStatus)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {COMPLAINT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="officer-urgency" className="block text-xs font-semibold text-slate-700 mb-1">
                    Priority Level
                  </label>
                  <select
                    id="officer-urgency"
                    value={editUrgency}
                    onChange={(e) => setEditUrgency(e.target.value as UrgencyLevel)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {URGENCY_LEVELS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="officer-assignee" className="block text-xs font-semibold text-slate-700 mb-1">
                    Assigned Officer / Lead Crew
                  </label>
                  <input
                    id="officer-assignee"
                    type="text"
                    maxLength={80}
                    value={editOfficerName}
                    onChange={(e) => setEditOfficerName(e.target.value)}
                    placeholder="e.g., Eng. R. Kulkarni"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Resolution Verification Photograph
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingProofDataUrl(null);
                      setEditProofPreview(SAMPLE_PROOF_URL);
                    }}
                    className="text-xs font-medium text-teal-700 hover:text-teal-900 underline"
                  >
                    Use sample completion photo
                  </button>
                </div>

                <label
                  htmlFor="resolution-proof-upload"
                  className="block border border-dashed border-slate-300 rounded-lg p-3.5 text-center cursor-pointer hover:border-teal-600 transition-colors"
                >
                  <ImagePlus className="w-5 h-5 text-teal-700 mx-auto mb-1" aria-hidden="true" />
                  <span className="text-xs font-medium text-slate-700">
                    Upload after-repair verification photo (JPEG, PNG, WebP)
                  </span>
                  <input
                    id="resolution-proof-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleProofFileChange}
                    className="sr-only"
                  />
                </label>

                {editProofPreview && (
                  <CivicPhoto
                    src={editProofPreview}
                    alt="Resolution verification photo preview"
                    className="w-full h-44 object-cover rounded-lg border border-emerald-200"
                  />
                )}
              </div>

              <div>
                <label htmlFor="officer-note" className="block text-xs font-semibold text-slate-700 mb-1">
                  Inspection / Resolution Note
                </label>
                <textarea
                  id="officer-note"
                  rows={3}
                  maxLength={600}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="Document field repair work completed or dispatch instructions..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              {saveError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800" role="alert">
                  {saveError}
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveBusy}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  {saveBusy ? 'Saving Update...' : 'Save Officer Update'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
