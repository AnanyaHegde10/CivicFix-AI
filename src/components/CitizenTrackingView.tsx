import { useMemo, useState } from 'react';
import { CheckCircle2, Eye, PlusCircle, Search } from 'lucide-react';
import type { ComplaintRecord, UserSession } from '../types/civic';
import {
  CivicPhoto,
  StatusIndicator,
  UrgencyIndicator,
  formatRelativeTime,
  formatReportedDate,
} from './StatusIndicator';

interface CitizenTrackingViewProps {
  session: UserSession | null;
  complaints: ComplaintRecord[];
  lastSubmittedCode: string | null;
  onOpenAuth: () => void;
  onStartReport: () => void;
  onInspectComplaint: (complaint: ComplaintRecord) => void;
}

export function CitizenTrackingView({
  session,
  complaints,
  lastSubmittedCode,
  onOpenAuth,
  onStartReport,
  onInspectComplaint,
}: CitizenTrackingViewProps) {
  const [lookup, setLookup] = useState('');

  const myComplaints = useMemo(() => {
    if (!session) return [];
    const mine = complaints.filter((c) => c.citizenId === session.uid);
    const q = lookup.trim().toLowerCase();
    if (!q) return mine;
    return mine.filter(
      (c) =>
        c.trackingCode.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.locationLabel.toLowerCase().includes(q),
    );
  }, [complaints, session, lookup]);

  if (!session) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-8 text-center space-y-4">
        <h1 className="text-xl font-bold text-[#0B1F3A]">Track Your Submitted Complaints</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Sign in with your Citizen account (or preview Citizen Demo mode) to track real-time repair
          progress, assigned departments, and verified resolution photos.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors"
          >
            Sign In as Citizen
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1F3A]">My Reported Complaints</h1>
          <p className="text-sm text-slate-600 mt-1 tabular-nums">
            Signed in as {session.displayName} · Tracking {myComplaints.length}{' '}
            {myComplaints.length === 1 ? 'submission' : 'submissions'}
          </p>
        </div>
        <button
          type="button"
          onClick={onStartReport}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
        >
          <PlusCircle className="w-4 h-4" aria-hidden="true" />
          New Report
        </button>
      </div>

      {lastSubmittedCode && (
        <div
          className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-2.5"
          role="status"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <p className="text-sm text-emerald-950">
            Complaint <strong className="font-mono">{lastSubmittedCode}</strong> has been logged and
            routed for municipal dispatch.
          </p>
        </div>
      )}

      <div className="relative max-w-md">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <label htmlFor="citizen-track-search" className="sr-only">
          Search your complaints by tracking code or title
        </label>
        <input
          id="citizen-track-search"
          type="search"
          value={lookup}
          onChange={(e) => setLookup(e.target.value)}
          placeholder="Filter by tracking code (e.g., CF-2026-...) or street"
          className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
        />
      </div>

      {myComplaints.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900">No complaints submitted yet</p>
          <p className="text-xs text-slate-500">
            Report a public infrastructure issue with Gemini AI triage to track its lifecycle here.
          </p>
          <button
            type="button"
            onClick={onStartReport}
            className="px-4 py-2 bg-[#0B1F3A] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors"
          >
            Submit First Complaint
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {myComplaints.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 flex flex-col sm:flex-row gap-5 items-start"
            >
              <CivicPhoto
                src={item.imageUrl}
                alt={item.title}
                className="w-full sm:w-44 h-32 object-cover rounded-lg border border-slate-200 shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-2.5 w-full">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 text-xs">
                    <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                      {item.trackingCode}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-600">{item.department}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <UrgencyIndicator urgency={item.urgency} />
                    <StatusIndicator status={item.status} />
                  </div>
                </div>

                <h2 className="text-base font-semibold text-slate-900">{item.title}</h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  {item.locationLabel} · {item.ward} · Submitted {formatReportedDate(item.createdAtMs)} (
                  {formatRelativeTime(item.createdAtMs)})
                </p>

                {/* Progress Pipeline */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
                  <div className="p-2 rounded-md bg-teal-50 text-teal-900 font-medium">
                    1. Reported
                  </div>
                  <div
                    className={`p-2 rounded-md font-medium ${
                      item.status === 'In Progress' || item.status === 'Resolved'
                        ? 'bg-sky-50 text-sky-900'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    2. Assigned{item.assignedOfficerName ? ` (${item.assignedOfficerName})` : ''}
                  </div>
                  <div
                    className={`p-2 rounded-md font-medium ${
                      item.status === 'Resolved'
                        ? 'bg-emerald-50 text-emerald-900'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    3. Verified Closure
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between gap-3">
                  {item.resolutionNote ? (
                    <p className="text-xs text-emerald-800 truncate">
                      Resolution: {item.resolutionNote}
                    </p>
                  ) : (
                    <span className="text-xs text-slate-500">
                      AI Confidence: <strong className="font-mono">{item.aiConfidence}%</strong>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onInspectComplaint(item)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    View Full Case
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
