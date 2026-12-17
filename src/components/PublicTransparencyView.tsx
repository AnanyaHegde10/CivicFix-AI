import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  FileStack,
  MapPin,
  RotateCcw,
  Search,
  Wrench,
} from 'lucide-react';
import { MUNICIPAL_WARDS } from '../data/demoSeed';
import {
  COMPLAINT_STATUSES,
  DEPARTMENTS,
  URGENCY_LEVELS,
  type ComplaintFilters,
  type ComplaintRecord,
} from '../types/civic';
import { computeDashboardMetrics, filterComplaints } from '../utils/civicLogic';
import { InteractiveCityMap } from './InteractiveCityMap';
import {
  StatusIndicator,
  UrgencyIndicator,
  formatRelativeTime,
  formatReportedDate,
} from './StatusIndicator';

interface PublicTransparencyViewProps {
  complaints: ComplaintRecord[];
  loading: boolean;
  onStartReport: () => void;
  onInspectComplaint: (complaint: ComplaintRecord) => void;
}

const DEFAULT_FILTERS: ComplaintFilters = {
  status: 'All',
  department: 'All',
  urgency: 'All',
  ward: 'All',
  searchQuery: '',
};

export function PublicTransparencyView({
  complaints,
  loading,
  onStartReport,
  onInspectComplaint,
}: PublicTransparencyViewProps) {
  const [filters, setFilters] = useState<ComplaintFilters>(DEFAULT_FILTERS);

  const metrics = useMemo(() => computeDashboardMetrics(complaints), [complaints]);
  const filtered = useMemo(() => filterComplaints(complaints, filters), [complaints, filters]);

  const hasActiveFilters =
    filters.status !== 'All' ||
    filters.department !== 'All' ||
    filters.urgency !== 'All' ||
    filters.ward !== 'All' ||
    filters.searchQuery.trim().length > 0;

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  return (
    <div className="space-y-8">
      {/* Executive Smart-City Hero Section */}
      <section className="relative overflow-hidden bg-[#0B1F3A] text-white rounded-xl border border-slate-800 px-6 py-8 sm:px-10 sm:py-11">
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-15 hidden md:block"
          aria-hidden="true"
        >
          <svg viewBox="0 0 420 260" className="w-full h-full" preserveAspectRatio="xMaxYMid slice">
            <defs>
              <pattern id="heroBlueprint" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#94A3B8" strokeWidth="0.8" />
              </pattern>
            </defs>
            <rect width="420" height="260" fill="url(#heroBlueprint)" />
          </svg>
        </div>

        <div className="relative max-w-3xl space-y-4">
          <p className="text-sm font-semibold text-teal-300 tracking-tight">CivicFix AI</p>
          <div className="space-y-2">
            <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight text-balance leading-[1.14]">
              Building Better Communities, Together.
            </h1>
            <p className="text-base sm:text-lg font-medium text-teal-100">
              Report civic problems. Track action. See real change.
            </p>
          </div>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            An AI-powered public issue reporting platform that connects citizens with municipal
            authorities to solve everyday infrastructure problems faster and transparently.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartReport}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-300"
            >
              <span>Report an Issue</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <a
              href="#live-city-map"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-300"
            >
              <MapPin className="w-4 h-4" aria-hidden="true" />
              <span>Explore Live Issues</span>
            </a>
          </div>
        </div>
      </section>

      {/* 4-Column Executive KPI Strip */}
      <section aria-label="Citywide complaint statistics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-600">Total Complaints</p>
            <span className="w-8 h-8 rounded-lg bg-slate-100 text-[#0B1F3A] flex items-center justify-center shrink-0">
              <FileStack className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-3xl font-bold text-[#0B1F3A] mt-3 font-mono tabular-nums tracking-tight">
            {loading ? '—' : metrics.total}
          </p>
          <p className="text-xs text-slate-500 mt-2 tabular-nums">
            Across {MUNICIPAL_WARDS.length} municipal wards
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-600">Awaiting Action</p>
            <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-3xl font-bold text-amber-700 mt-3 font-mono tabular-nums tracking-tight">
            {loading ? '—' : metrics.pending}
          </p>
          <p className="text-xs text-slate-500 mt-2 tabular-nums">
            {loading
              ? 'Loading queue...'
              : `${metrics.total > 0 ? Math.round((metrics.pending / metrics.total) * 100) : 0}% of reported issues`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-600">Work in Progress</p>
            <span className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
              <Wrench className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-3xl font-bold text-sky-700 mt-3 font-mono tabular-nums tracking-tight">
            {loading ? '—' : metrics.inProgress}
          </p>
          <p className="text-xs text-slate-500 mt-2 tabular-nums">
            {!loading && metrics.criticalOpen > 0
              ? `${metrics.criticalOpen} critical priority open`
              : 'Active municipal field crews'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-600">Successfully Resolved</p>
            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 mt-3">
            <p className="text-3xl font-bold text-emerald-700 font-mono tabular-nums tracking-tight">
              {loading ? '—' : metrics.resolved}
            </p>
            {!loading && (
              <span className="text-xs font-mono font-semibold text-teal-700 tabular-nums whitespace-nowrap">
                {metrics.resolutionRate}% closure
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-2">Verified with completion proof</p>
        </div>
      </section>

      {/* Department Performance & City/Ward Analytics */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6" aria-label="Department and ward analytics">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#0B1F3A]">Department Performance</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Resolution progress across {DEPARTMENTS.length} municipal agencies · click to filter
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2 h-2 rounded-xs bg-emerald-600 inline-block" aria-hidden="true" />
                Resolved
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2 h-2 rounded-xs bg-sky-600 inline-block" aria-hidden="true" />
                Active
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2 h-2 rounded-xs bg-amber-500 inline-block" aria-hidden="true" />
                Pending
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {metrics.byDepartment.map((dept) => {
              const maxDept = Math.max(1, ...metrics.byDepartment.map((d) => d.total));
              const resolvedPct = (dept.resolved / maxDept) * 100;
              const progressPct = (dept.inProgress / maxDept) * 100;
              const pendingPct = (dept.pending / maxDept) * 100;
              const closureRate = dept.total > 0 ? Math.round((dept.resolved / dept.total) * 100) : 0;
              const isSelected = filters.department === dept.department;

              return (
                <button
                  key={dept.department}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    setFilters((f) => ({
                      ...f,
                      department: isSelected ? 'All' : dept.department,
                    }))
                  }
                  className={`w-full text-left p-2.5 -mx-2.5 rounded-lg transition-colors space-y-1.5 ${
                    isSelected ? 'bg-teal-50/90' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs gap-3">
                    <span className={`font-semibold truncate ${isSelected ? 'text-teal-950' : 'text-slate-800'}`}>
                      {dept.department}
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums shrink-0">
                      {dept.resolved}/{dept.total} resolved · {closureRate}%
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                    {dept.resolved > 0 && (
                      <div
                        className="bg-emerald-600 h-full"
                        style={{ width: `${resolvedPct}%` }}
                        title={`${dept.resolved} Resolved`}
                      />
                    )}
                    {dept.inProgress > 0 && (
                      <div
                        className="bg-sky-600 h-full"
                        style={{ width: `${progressPct}%` }}
                        title={`${dept.inProgress} In Progress`}
                      />
                    )}
                    {dept.pending > 0 && (
                      <div
                        className="bg-amber-500 h-full"
                        style={{ width: `${pendingPct}%` }}
                        title={`${dept.pending} Pending`}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col justify-between space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#0B1F3A]">Issues Across Your City</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Open vs. resolved activity by ward · click any ward to filter
              </p>
            </div>
            {filters.ward !== 'All' && (
              <button
                type="button"
                onClick={() => setFilters((f) => ({ ...f, ward: 'All' }))}
                className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline whitespace-nowrap"
              >
                Show all wards
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100">
            {MUNICIPAL_WARDS.map((wardCfg) => {
              const stat = metrics.byWard.find((w) => w.ward === wardCfg.name) ?? {
                ward: wardCfg.name,
                total: 0,
                open: 0,
                resolved: 0,
              };
              const isSelected = filters.ward === wardCfg.name;
              const maxWardTotal = Math.max(1, ...metrics.byWard.map((w) => w.total));
              const resolvedWidth = (stat.resolved / maxWardTotal) * 100;
              const openWidth = (stat.open / maxWardTotal) * 100;

              return (
                <button
                  key={wardCfg.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    setFilters((f) => ({
                      ...f,
                      ward: isSelected ? 'All' : wardCfg.name,
                    }))
                  }
                  className={`w-full py-3 px-2.5 -mx-2.5 rounded-lg flex items-center justify-between gap-4 text-left transition-colors ${
                    isSelected ? 'bg-teal-50/90 text-teal-950' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{wardCfg.name}</p>
                    <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                      <span className="text-amber-700 font-medium">{stat.open} open</span>
                      <span aria-hidden="true"> · </span>
                      <span className="text-emerald-700 font-medium">{stat.resolved} resolved</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div
                      className="w-28 h-2 bg-slate-100 rounded-full overflow-hidden hidden sm:flex"
                      aria-hidden="true"
                    >
                      {stat.resolved > 0 && (
                        <div className="h-full bg-emerald-600" style={{ width: `${resolvedWidth}%` }} />
                      )}
                      {stat.open > 0 && (
                        <div className="h-full bg-amber-500" style={{ width: `${openWidth}%` }} />
                      )}
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#0B1F3A] tabular-nums w-8 text-right">
                      {stat.total}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live City Issue Map */}
      <section id="live-city-map">
        <InteractiveCityMap
          complaints={filtered}
          selectedWard={filters.ward}
          onSelectWard={(ward) => setFilters((f) => ({ ...f, ward }))}
          onInspectComplaint={onInspectComplaint}
        />
      </section>

      {/* Public Complaint Tracker */}
      <section className="space-y-4" aria-label="Public complaint tracker">
        <div className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#0B1F3A]">Public Complaint Tracker</h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Showing {filtered.length} of {complaints.length} anonymized municipal reports
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Clear filters
                  </button>
                )}

                <div
                  className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
                  role="group"
                  aria-label="Filter by status"
                >
                  {(['All', ...COMPLAINT_STATUSES] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setFilters((f) => ({ ...f, status }))}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        filters.status === status
                          ? 'bg-white text-[#0B1F3A] shadow-xs font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="public-search" className="sr-only">
                  Search complaints by ID, street, or issue title
                </label>
                <input
                  id="public-search"
                  type="search"
                  value={filters.searchQuery}
                  onChange={(e) => setFilters((f) => ({ ...f, searchQuery: e.target.value }))}
                  placeholder="Search ID, street, or issue..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
                />
              </div>

              <div>
                <label htmlFor="public-dept-filter" className="sr-only">
                  Filter by department
                </label>
                <select
                  id="public-dept-filter"
                  value={filters.department}
                  onChange={(e) =>
                    setFilters((f) => ({
                      ...f,
                      department: e.target.value as ComplaintFilters['department'],
                    }))
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
                >
                  <option value="All">All Departments</option>
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="public-urgency-filter" className="sr-only">
                  Filter by priority
                </label>
                <select
                  id="public-urgency-filter"
                  value={filters.urgency}
                  onChange={(e) =>
                    setFilters((f) => ({
                      ...f,
                      urgency: e.target.value as ComplaintFilters['urgency'],
                    }))
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
                >
                  <option value="All">All Priorities</option>
                  {URGENCY_LEVELS.map((urg) => (
                    <option key={urg} value={urg}>
                      {urg} Priority
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="public-ward-filter" className="sr-only">
                  Filter by ward
                </label>
                <select
                  id="public-ward-filter"
                  value={filters.ward}
                  onChange={(e) => setFilters((f) => ({ ...f, ward: e.target.value }))}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
                >
                  <option value="All">All Municipal Wards</option>
                  {MUNICIPAL_WARDS.map((w) => (
                    <option key={w.id} value={w.name}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="p-5 space-y-3 animate-pulse" aria-busy="true" aria-label="Loading complaints">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="h-12 bg-slate-100 rounded-lg" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900">
                No public complaints match these filters
              </p>
              <p className="text-xs text-slate-500">
                Try clearing one of the active status, department, priority, or ward filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-xs font-semibold text-[#0B1F3A] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              {/* Desktop Data Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4 whitespace-nowrap">Complaint ID</th>
                      <th className="py-3 px-4 min-w-[230px]">Issue Title</th>
                      <th className="py-3 px-4 min-w-[165px]">Location</th>
                      <th className="py-3 px-4">Ward</th>
                      <th className="py-3 px-4 whitespace-nowrap">Status</th>
                      <th className="py-3 px-4 whitespace-nowrap">Priority</th>
                      <th className="py-3 px-4 whitespace-nowrap">Reported Date</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filtered.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                            {item.trackingCode}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-middle max-w-[300px]">
                          <button
                            type="button"
                            onClick={() => onInspectComplaint(item)}
                            className="font-semibold text-slate-900 hover:text-teal-700 text-left line-clamp-2 leading-snug transition-colors"
                          >
                            {item.title}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 align-middle max-w-[220px]">
                          <span className="text-slate-600 line-clamp-2 leading-snug" title={item.locationLabel}>
                            {item.locationLabel}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-middle max-w-[175px] text-slate-600">
                          <span className="block truncate" title={item.ward}>
                            {item.ward}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          <StatusIndicator status={item.status} />
                        </td>
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          <UrgencyIndicator urgency={item.urgency} />
                        </td>
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          <span className="text-slate-700 tabular-nums block">
                            {formatReportedDate(item.createdAtMs)}
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {formatRelativeTime(item.createdAtMs)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-middle text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onInspectComplaint(item)}
                            aria-label={`View details for ${item.trackingCode}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>View Details</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Compact Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {filtered.map((item) => (
                  <article key={item.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#0B1F3A] tabular-nums">
                        {item.trackingCode}
                      </span>
                      <StatusIndicator status={item.status} />
                    </div>

                    <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                      {item.title}
                    </h3>

                    <p className="text-xs text-slate-600">
                      {item.locationLabel} · {item.ward}
                    </p>

                    <div className="pt-1 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-xs">
                        <UrgencyIndicator urgency={item.urgency} />
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-slate-500 tabular-nums">
                          {formatReportedDate(item.createdAtMs)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onInspectComplaint(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>View Details</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
