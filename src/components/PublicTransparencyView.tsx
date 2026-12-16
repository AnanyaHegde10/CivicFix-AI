import { useMemo, useState } from 'react';
import { ArrowRight, Eye, MapPin, Search } from 'lucide-react';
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
import { CivicPhoto, StatusIndicator, UrgencyIndicator, formatRelativeTime } from './StatusIndicator';

interface PublicTransparencyViewProps {
  complaints: ComplaintRecord[];
  loading: boolean;
  onStartReport: () => void;
  onInspectComplaint: (complaint: ComplaintRecord) => void;
}

export function PublicTransparencyView({
  complaints,
  loading,
  onStartReport,
  onInspectComplaint,
}: PublicTransparencyViewProps) {
  const [filters, setFilters] = useState<ComplaintFilters>({
    status: 'All',
    department: 'All',
    urgency: 'All',
    ward: 'All',
    searchQuery: '',
  });

  const metrics = useMemo(() => computeDashboardMetrics(complaints), [complaints]);
  const filtered = useMemo(() => filterComplaints(complaints, filters), [complaints, filters]);

  return (
    <div className="space-y-8">
      {/* Gov-Tech Hero Banner */}
      <section className="bg-[#0B1F3A] text-white rounded-xl p-6 sm:p-10 border border-slate-800">
        <div className="max-w-3xl space-y-4">
          <p className="text-xs font-medium text-teal-300 tracking-wide">
            Public Civic Accountability Portal · Open Municipal Ledger
          </p>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-balance leading-tight">
            Transparent infrastructure reporting powered by Gemini AI visual triage
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            Every reported pothole, sanitation issue, water leak, and streetlight outage is
            automatically categorized, mapped by ward, and tracked through verified photographic
            resolution—with zero citizen personal data exposed publicly.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartReport}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              Report a Public Problem
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <a
              href="#live-city-map"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/10 hover:bg-white/15 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              <MapPin className="w-4 h-4" aria-hidden="true" />
              Explore Issue Map
            </a>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section aria-label="Citywide complaint summary" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Reported Issues</p>
          <p className="text-3xl font-bold text-[#0B1F3A] mt-2 font-mono tabular-nums">
            {loading ? '—' : metrics.total}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">Active civic transparency feed</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Pending Triage</p>
          <p className="text-3xl font-bold text-amber-700 mt-2 font-mono tabular-nums">
            {loading ? '—' : metrics.pending}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">Awaiting crew dispatch</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">In Progress</p>
          <p className="text-3xl font-bold text-sky-700 mt-2 font-mono tabular-nums">
            {loading ? '—' : metrics.inProgress}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">Field teams assigned</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Resolved Cases</p>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-2">
            <p className="text-3xl font-bold text-emerald-700 font-mono tabular-nums">
              {loading ? '—' : metrics.resolved}
            </p>
            <span className="text-xs font-mono font-semibold text-teal-700 tabular-nums whitespace-nowrap">
              {metrics.resolutionRate}% closure
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5">With photographic verification</p>
        </div>
      </section>

      {/* Department-Wise & Area-Wise Analytics */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6" aria-label="Department and ward analytics">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#0B1F3A]">Department Workload Breakdown</h2>
            <span className="text-xs text-slate-500 tabular-nums">6 municipal agencies</span>
          </div>
          <div className="space-y-3.5">
            {metrics.byDepartment.map((dept) => {
              const maxDept = Math.max(1, ...metrics.byDepartment.map((d) => d.total));
              const resolvedPct = (dept.resolved / maxDept) * 100;
              const progressPct = (dept.inProgress / maxDept) * 100;
              const pendingPct = (dept.pending / maxDept) * 100;
              return (
                <div key={dept.department} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-medium text-slate-800 truncate">{dept.department}</span>
                    <span className="font-mono text-slate-600 tabular-nums shrink-0">
                      {dept.total} total · {dept.resolved} resolved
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
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#0B1F3A]">Ward & Area Distribution</h2>
            <span className="text-xs text-slate-500 tabular-nums">Click ward to filter</span>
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
              const pct = metrics.total > 0 ? Math.round((stat.total / metrics.total) * 100) : 0;
              return (
                <button
                  key={wardCfg.id}
                  type="button"
                  onClick={() =>
                    setFilters((f) => ({
                      ...f,
                      ward: isSelected ? 'All' : wardCfg.name,
                    }))
                  }
                  className={`w-full py-2.5 px-2 -mx-2 rounded-lg flex items-center justify-between gap-4 text-left transition-colors ${
                    isSelected ? 'bg-teal-50 text-teal-950' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{wardCfg.name}</p>
                    <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                      {stat.open} open · {stat.resolved} resolved
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden hidden sm:block">
                      <div
                        className="h-full bg-teal-600 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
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

      {/* Interactive Map */}
      <section id="live-city-map">
        <InteractiveCityMap
          complaints={filtered}
          selectedWard={filters.ward}
          onSelectWard={(ward) => setFilters((f) => ({ ...f, ward }))}
          onInspectComplaint={onInspectComplaint}
        />
      </section>

      {/* Public Anonymized Complaint Feed */}
      <section className="space-y-4" aria-label="Public complaint ledger">
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#0B1F3A]">
                Public Transparency Ledger
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Showing {filtered.length} of {complaints.length} anonymized municipal reports
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Filter by status">
              {(['All', ...COMPLAINT_STATUSES] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, status }))}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    filters.status === status
                      ? 'bg-white text-[#0B1F3A] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="public-search" className="sr-only">
                Search complaints by tracking code, street, or issue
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

        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">
              No public complaints match these filters
            </p>
            <p className="text-xs text-slate-500">
              Try clearing one of the active status, department, or ward filters.
            </p>
            <button
              type="button"
              onClick={() =>
                setFilters({
                  status: 'All',
                  department: 'All',
                  urgency: 'All',
                  ward: 'All',
                  searchQuery: '',
                })
              }
              className="px-4 py-2 text-xs font-semibold text-[#0B1F3A] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="relative h-44 bg-slate-100 overflow-hidden">
                    <CivicPhoto
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                        {item.trackingCode}
                      </span>
                      <StatusIndicator status={item.status} />
                    </div>

                    <h3 className="text-sm font-semibold text-slate-900 leading-snug line-clamp-2">
                      {item.title}
                    </h3>

                    <p className="text-xs text-slate-500">
                      {item.category} · {item.ward} · {formatRelativeTime(item.createdAtMs)}
                    </p>

                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
                  <UrgencyIndicator urgency={item.urgency} />
                  <button
                    type="button"
                    onClick={() => onInspectComplaint(item)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900 whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    Inspect Details
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
