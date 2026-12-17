import { useMemo, useState } from 'react';
import { Eye, Minus, Plus, RotateCcw } from 'lucide-react';
import { MUNICIPAL_WARDS } from '../data/demoSeed';
import type { ComplaintRecord } from '../types/civic';
import { geoToMapPercent } from '../utils/civicLogic';
import { StatusIndicator, UrgencyIndicator, formatReportedDate } from './StatusIndicator';

interface InteractiveCityMapProps {
  complaints: ComplaintRecord[];
  selectedWard: string | 'All';
  onSelectWard: (ward: string | 'All') => void;
  onInspectComplaint: (complaint: ComplaintRecord) => void;
}

export function InteractiveCityMap({
  complaints,
  selectedWard,
  onSelectWard,
  onInspectComplaint,
}: InteractiveCityMapProps) {
  const [selectedId, setSelectedId] = useState<string | null>(complaints[0]?.id ?? null);
  const [zoom, setZoom] = useState<number>(1);

  const selectedComplaint = useMemo(() => {
    return complaints.find((c) => c.id === selectedId) ?? complaints[0] ?? null;
  }, [complaints, selectedId]);

  const wardCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of complaints) {
      map.set(c.ward, (map.get(c.ward) ?? 0) + 1);
    }
    return map;
  }, [complaints]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-semibold text-[#0B1F3A]">Live City Issue Map</h2>
            {selectedWard !== 'All' && (
              <button
                type="button"
                onClick={() => onSelectWard('All')}
                className="text-xs font-medium text-teal-700 hover:text-teal-900 underline whitespace-nowrap"
              >
                Showing {selectedWard} · Reset
              </button>
            )}
          </div>
          <p className="text-xs text-slate-600 mt-0.5">
            Select a municipal ward polygon to filter or click any marker to inspect case status
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-wrap items-center gap-3.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" aria-hidden="true" />
              Pending
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block" aria-hidden="true" />
              In Progress
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2.5 h-2.5 rotate-45 bg-emerald-600 inline-block" aria-hidden="true" />
              Resolved
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-3 h-3 rounded-full border border-dashed border-rose-600 inline-block"
                aria-hidden="true"
              />
              Critical
            </span>
          </div>

          <div className="flex items-center gap-1 border border-slate-200 rounded-lg p-0.5 bg-slate-50">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out map"
              className="p-1.5 text-slate-700 hover:bg-white rounded-md transition-colors"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                onSelectWard('All');
              }}
              aria-label="Reset map view and ward filter"
              className="p-1.5 text-slate-700 hover:bg-white rounded-md transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in map"
              className="p-1.5 text-slate-700 hover:bg-white rounded-md transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Vector City Map */}
        <div
          className="lg:col-span-8 relative bg-[#F1F5F9] overflow-hidden min-h-[340px] sm:min-h-[400px]"
          data-testid="interactive-city-map"
        >
          <div
            className="w-full h-full transition-transform duration-200 origin-center"
            style={{ transform: `scale(${zoom})` }}
          >
            <svg
              viewBox="0 0 840 480"
              className="w-full h-full min-h-[340px] sm:min-h-[400px] select-none"
              role="img"
              aria-label="Municipal wards and active civic complaint coordinates"
            >
              <defs>
                <pattern id="cityGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path
                    d="M 40 0 L 0 0 0 40"
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>

              <rect width="840" height="480" fill="#F8FAFC" />
              <rect width="840" height="480" fill="url(#cityGrid)" />

              {/* Decorative Waterfront Channel */}
              <path
                d="M 780,0 C 810,120 790,320 840,480 L 840,0 Z"
                fill="#DBEAFE"
                opacity="0.7"
              />
              <path
                d="M 0,435 Q 240,465 510,455 T 840,445 L 840,480 L 0,480 Z"
                fill="#E0F2FE"
                opacity="0.75"
              />

              {/* Arterial Roads */}
              <g stroke="#CBD5E1" strokeWidth="2.5" fill="none">
                <line x1="60" y1="160" x2="780" y2="160" />
                <line x1="60" y1="310" x2="780" y2="310" />
                <line x1="315" y1="30" x2="315" y2="455" />
                <line x1="530" y1="30" x2="530" y2="455" />
              </g>

              {/* Interactive Ward Zones */}
              {MUNICIPAL_WARDS.map((ward) => {
                const isSelected = selectedWard === ward.name;
                const count = wardCounts.get(ward.name) ?? 0;
                return (
                  <g
                    key={ward.id}
                    className="cursor-pointer group"
                    onClick={() => onSelectWard(isSelected ? 'All' : ward.name)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Filter by ${ward.name} (${count} issues)`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectWard(isSelected ? 'All' : ward.name);
                      }
                    }}
                  >
                    <polygon
                      points={ward.polygon}
                      fill={isSelected ? '#CCFBF1' : '#FFFFFF'}
                      fillOpacity={isSelected ? 0.85 : 0.72}
                      stroke={isSelected ? '#0D9488' : '#94A3B8'}
                      strokeWidth={isSelected ? 2 : 1}
                      strokeDasharray={isSelected ? undefined : '4 3'}
                    />
                    <text
                      x={ward.labelX}
                      y={ward.labelY}
                      textAnchor="start"
                      className="text-[11px] font-semibold fill-slate-700 pointer-events-none"
                    >
                      {ward.shortName}
                    </text>
                    <text
                      x={ward.labelX}
                      y={ward.labelY + 14}
                      textAnchor="start"
                      className="text-[10px] font-mono fill-slate-500 pointer-events-none"
                    >
                      {count} {count === 1 ? 'report' : 'reports'}
                    </text>
                  </g>
                );
              })}

              {/* Complaint Pins */}
              {complaints.map((c) => {
                const { x, y } = geoToMapPercent(c.lat, c.lng);
                const cx = (x / 100) * 840;
                const cy = (y / 100) * 480;
                const isFocused = selectedComplaint?.id === c.id;
                const fillColor =
                  c.status === 'Resolved'
                    ? '#059669'
                    : c.status === 'In Progress'
                      ? '#0284C7'
                      : '#D97706';

                return (
                  <g
                    key={c.id}
                    transform={`translate(${cx}, ${cy})`}
                    className="cursor-pointer"
                    onClick={() => setSelectedId(c.id)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Map marker ${c.trackingCode}: ${c.title}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(c.id);
                      }
                    }}
                  >
                    {isFocused && (
                      <circle r="17" fill={fillColor} fillOpacity="0.18" stroke={fillColor} strokeWidth="1.5" />
                    )}
                    {c.urgency === 'Critical' && c.status !== 'Resolved' && (
                      <circle r="13" fill="none" stroke="#DC2626" strokeWidth="1.5" strokeDasharray="3 2" />
                    )}
                    {c.status === 'Pending' ? (
                      <rect
                        x="-7"
                        y="-7"
                        width="14"
                        height="14"
                        rx="2"
                        fill={fillColor}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                    ) : c.status === 'Resolved' ? (
                      <rect
                        x="-6.5"
                        y="-6.5"
                        width="13"
                        height="13"
                        rx="1.5"
                        transform="rotate(45)"
                        fill={fillColor}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                    ) : (
                      <circle r="8" fill={fillColor} stroke="#FFFFFF" strokeWidth="2" />
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected Map Pin Inspection Panel */}
        <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 p-5 flex flex-col justify-between bg-white">
          {selectedComplaint ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#0B1F3A] tabular-nums">
                  {selectedComplaint.trackingCode}
                </span>
                <StatusIndicator status={selectedComplaint.status} />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[#0B1F3A] leading-snug">
                  {selectedComplaint.title}
                </h3>
                <p className="text-xs text-slate-600 mt-1.5">
                  {selectedComplaint.locationLabel} · {selectedComplaint.ward}
                </p>
              </div>

              <div className="border-t border-slate-100 pt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Department</span>
                  <span className="font-medium text-slate-800 text-right">{selectedComplaint.department}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Priority</span>
                  <UrgencyIndicator urgency={selectedComplaint.urgency} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Reported</span>
                  <span className="font-medium text-slate-800 tabular-nums">
                    {formatReportedDate(selectedComplaint.createdAtMs)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">AI Triage Confidence</span>
                  <span className="font-mono font-semibold text-teal-700 tabular-nums">
                    {selectedComplaint.aiConfidence}%
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-100 line-clamp-3">
                {selectedComplaint.aiSummary}
              </p>
            </div>
          ) : (
            <div className="text-sm text-slate-500 py-8 text-center">
              No reported issues match the active map filter.
            </div>
          )}

          {selectedComplaint && (
            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-3">
              {selectedWard !== 'All' && (
                <button
                  type="button"
                  onClick={() => onSelectWard('All')}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 underline whitespace-nowrap"
                >
                  Clear ward filter
                </button>
              )}
              <button
                type="button"
                onClick={() => onInspectComplaint(selectedComplaint)}
                className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                View Details
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
