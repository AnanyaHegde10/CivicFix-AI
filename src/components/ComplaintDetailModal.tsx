import { useEffect } from 'react';
import { CheckCircle2, Clock, Cpu, MapPin, Shield, Wrench, X } from 'lucide-react';
import type { ComplaintRecord } from '../types/civic';
import {
  CivicPhoto,
  StatusIndicator,
  UrgencyIndicator,
  formatRelativeTime,
  formatReportedDate,
} from './StatusIndicator';

interface ComplaintDetailModalProps {
  complaint: ComplaintRecord | null;
  onClose: () => void;
}

export function ComplaintDetailModal({ complaint, onClose }: ComplaintDetailModalProps) {
  useEffect(() => {
    if (!complaint) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [complaint, onClose]);

  if (!complaint) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="complaint-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 z-10">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span className="font-mono text-xs font-semibold text-[#0B1F3A] tabular-nums">
              {complaint.trackingCode}
            </span>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <StatusIndicator status={complaint.status} />
            <span aria-hidden="true" className="text-slate-300">/</span>
            <UrgencyIndicator urgency={complaint.urgency} />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close complaint details"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div>
            <p className="text-xs font-semibold text-teal-700 mb-1">
              {complaint.category} · {complaint.department}
            </p>
            <h2 id="complaint-detail-title" className="text-xl font-bold text-[#0B1F3A] leading-snug">
              {complaint.title}
            </h2>
            <p className="text-xs text-slate-600 mt-2 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                {complaint.locationLabel} · {complaint.ward} · Reported{' '}
                {formatReportedDate(complaint.createdAtMs)} ({formatRelativeTime(complaint.createdAtMs)})
              </span>
            </p>
          </div>

          {/* Photo Evidence & Resolution Proof */}
          <div className={`grid gap-4 ${complaint.resolutionImageUrl ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-700">Reported Problem Photo</p>
              <CivicPhoto
                src={complaint.imageUrl}
                alt={`Reported civic issue: ${complaint.title}`}
                className="w-full h-56 object-cover rounded-lg border border-slate-200"
              />
            </div>

            {complaint.resolutionImageUrl && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-emerald-700">Verified Resolution Proof</p>
                <CivicPhoto
                  src={complaint.resolutionImageUrl}
                  alt={`Verified resolution proof for ${complaint.trackingCode}`}
                  className="w-full h-56 object-cover rounded-lg border border-emerald-200"
                />
              </div>
            )}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-[#0B1F3A]">Problem Description</h3>
            <p className="text-sm text-slate-700 leading-relaxed">{complaint.description}</p>
          </div>

          {/* Gemini AI Triage Summary */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#0B1F3A] inline-flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                <span>Gemini AI Visual Triage Analysis</span>
              </h3>
              <span className="font-mono text-xs font-semibold text-teal-700 tabular-nums">
                {complaint.aiConfidence}% confidence
              </span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">{complaint.aiSummary}</p>
            {complaint.aiDetectedIssues.length > 0 && (
              <p className="text-xs text-slate-500 pt-1 border-t border-slate-200/80">
                <strong className="text-slate-700">Detected signals:</strong>{' '}
                {complaint.aiDetectedIssues.join(' · ')}
              </p>
            )}
          </div>

          {/* Resolution / Timeline */}
          <div className="border-t border-slate-200 pt-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#0B1F3A]">Resolution Progress</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-lg border border-slate-200 bg-white">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <Clock className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                  <span>1. Logged & Triaged</span>
                </div>
                <p className="text-slate-600 mt-1.5 tabular-nums">
                  {formatReportedDate(complaint.createdAtMs)} · Routed to {complaint.department}
                </p>
              </div>
              <div className="p-3.5 rounded-lg border border-slate-200 bg-white">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <Wrench className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                  <span>2. Field Assignment</span>
                </div>
                <p className="text-slate-600 mt-1.5">
                  {complaint.assignedOfficerName
                    ? `Assigned to ${complaint.assignedOfficerName}`
                    : 'Awaiting department dispatch'}
                </p>
              </div>
              <div className="p-3.5 rounded-lg border border-slate-200 bg-white">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>3. Verified Closure</span>
                </div>
                <p className="text-slate-600 mt-1.5 tabular-nums">
                  {complaint.status === 'Resolved' && complaint.resolvedAtMs
                    ? `Completed ${formatReportedDate(complaint.resolvedAtMs)}`
                    : 'Pending field completion'}
                </p>
              </div>
            </div>

            {complaint.resolutionNote && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-950 leading-relaxed">
                <span className="font-semibold">Officer Resolution Note: </span>
                {complaint.resolutionNote}
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-slate-500 pt-1">
              <Shield className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
              <span>Citizen identity and contact details are strictly withheld from public view.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
