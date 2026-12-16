import {
  COMPLAINT_CATEGORIES,
  DEPARTMENTS,
  URGENCY_LEVELS,
  type ComplaintCategory,
  type ComplaintFilters,
  type ComplaintRecord,
  type DashboardMetrics,
  type Department,
  type UrgencyLevel,
} from '../types/civic';

export const BLUEPRINT_LIMITS = {
  idMax: 128,
  trackingCodePattern: /^[A-Z0-9\-]+$/,
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  titleMin: 4,
  titleMax: 140,
  descriptionMin: 10,
  descriptionMax: 1200,
  wardMin: 2,
  wardMax: 80,
  locationMin: 3,
  locationMax: 160,
  urlMax: 300,
  resolutionNoteMax: 600,
  aiSummaryMax: 400,
  aiIssuesMaxCount: 8,
  aiIssueItemMax: 80,
} as const;

export const CITY_BOUNDS = {
  minLat: 37.735,
  maxLat: 37.805,
  minLng: -122.465,
  maxLng: -122.375,
} as const;

export function mapCategoryToDefaultDepartment(category: ComplaintCategory): Department {
  switch (category) {
    case 'Garbage & Sanitation':
      return 'Sanitation & Solid Waste';
    case 'Road & Pothole':
      return 'Roads & Civil Works';
    case 'Water Leakage':
      return 'Water Supply & Sewerage';
    case 'Drainage & Flooding':
      return 'Stormwater & Drainage';
    case 'Streetlight & Electrical':
      return 'Street Lighting & Power';
    case 'Public Infrastructure':
    default:
      return 'Municipal Engineering';
  }
}

export function generateTrackingCode(seedNumber?: number): string {
  const num =
    typeof seedNumber === 'number'
      ? Math.abs(Math.floor(seedNumber)) % 9000 + 1000
      : Math.floor(1000 + Math.random() * 9000);
  return `CF-2026-${num}`;
}

export function computeDashboardMetrics(complaints: ComplaintRecord[]): DashboardMetrics {
  const total = complaints.length;
  let pending = 0;
  let inProgress = 0;
  let resolved = 0;
  let criticalOpen = 0;

  const deptMap = new Map<
    Department,
    { department: Department; total: number; pending: number; inProgress: number; resolved: number }
  >();
  for (const dept of DEPARTMENTS) {
    deptMap.set(dept, { department: dept, total: 0, pending: 0, inProgress: 0, resolved: 0 });
  }

  const wardMap = new Map<string, { ward: string; total: number; open: number; resolved: number }>();
  const urgencyMap = new Map<UrgencyLevel, number>();
  for (const urg of URGENCY_LEVELS) {
    urgencyMap.set(urg, 0);
  }

  for (const c of complaints) {
    if (c.status === 'Pending') pending++;
    else if (c.status === 'In Progress') inProgress++;
    else if (c.status === 'Resolved') resolved++;

    if (c.urgency === 'Critical' && c.status !== 'Resolved') {
      criticalOpen++;
    }

    const deptEntry = deptMap.get(c.department);
    if (deptEntry) {
      deptEntry.total++;
      if (c.status === 'Pending') deptEntry.pending++;
      else if (c.status === 'In Progress') deptEntry.inProgress++;
      else deptEntry.resolved++;
    }

    const wardEntry = wardMap.get(c.ward) ?? { ward: c.ward, total: 0, open: 0, resolved: 0 };
    wardEntry.total++;
    if (c.status === 'Resolved') wardEntry.resolved++;
    else wardEntry.open++;
    wardMap.set(c.ward, wardEntry);

    urgencyMap.set(c.urgency, (urgencyMap.get(c.urgency) ?? 0) + 1);
  }

  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

  return {
    total,
    pending,
    inProgress,
    resolved,
    criticalOpen,
    resolutionRate,
    byDepartment: Array.from(deptMap.values()).sort((a, b) => b.total - a.total),
    byWard: Array.from(wardMap.values()).sort((a, b) => b.total - a.total),
    byUrgency: URGENCY_LEVELS.map((urgency) => ({
      urgency,
      count: urgencyMap.get(urgency) ?? 0,
    })),
  };
}

export function filterComplaints(
  complaints: ComplaintRecord[],
  filters: ComplaintFilters,
): ComplaintRecord[] {
  const query = filters.searchQuery.trim().toLowerCase();
  return complaints.filter((c) => {
    if (filters.status !== 'All' && c.status !== filters.status) return false;
    if (filters.department !== 'All' && c.department !== filters.department) return false;
    if (filters.urgency !== 'All' && c.urgency !== filters.urgency) return false;
    if (filters.ward !== 'All' && c.ward !== filters.ward) return false;
    if (query.length > 0) {
      const haystack = `${c.trackingCode} ${c.title} ${c.description} ${c.locationLabel} ${c.ward} ${c.category} ${c.department}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export interface ComplaintValidationInput {
  title: string;
  description: string;
  category: string;
  department: string;
  urgency: string;
  ward: string;
  locationLabel: string;
  imageUrl: string;
  lat: number;
  lng: number;
}

export function validateComplaintInput(input: ComplaintValidationInput): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const title = input.title.trim();
  const description = input.description.trim();
  const ward = input.ward.trim();
  const locationLabel = input.locationLabel.trim();
  const imageUrl = input.imageUrl.trim();

  if (title.length < BLUEPRINT_LIMITS.titleMin || title.length > BLUEPRINT_LIMITS.titleMax) {
    errors.push(`Title must be between ${BLUEPRINT_LIMITS.titleMin} and ${BLUEPRINT_LIMITS.titleMax} characters.`);
  }
  if (
    description.length < BLUEPRINT_LIMITS.descriptionMin ||
    description.length > BLUEPRINT_LIMITS.descriptionMax
  ) {
    errors.push(
      `Description must be between ${BLUEPRINT_LIMITS.descriptionMin} and ${BLUEPRINT_LIMITS.descriptionMax} characters.`,
    );
  }
  if (!COMPLAINT_CATEGORIES.includes(input.category as ComplaintCategory)) {
    errors.push('Select a valid issue category.');
  }
  if (!DEPARTMENTS.includes(input.department as Department)) {
    errors.push('Select a valid responsible department.');
  }
  if (!URGENCY_LEVELS.includes(input.urgency as UrgencyLevel)) {
    errors.push('Select a valid urgency level.');
  }
  if (ward.length < BLUEPRINT_LIMITS.wardMin || ward.length > BLUEPRINT_LIMITS.wardMax) {
    errors.push('Select a valid municipal ward.');
  }
  if (
    locationLabel.length < BLUEPRINT_LIMITS.locationMin ||
    locationLabel.length > BLUEPRINT_LIMITS.locationMax
  ) {
    errors.push('Provide a public street or landmark location (3-160 characters).');
  }
  if (imageUrl.length < 1 || imageUrl.length > BLUEPRINT_LIMITS.urlMax) {
    errors.push('Upload or attach a valid complaint photo.');
  }
  if (Number.isNaN(input.lat) || input.lat < -90 || input.lat > 90) {
    errors.push('Latitude must be a valid coordinate.');
  }
  if (Number.isNaN(input.lng) || input.lng < -180 || input.lng > 180) {
    errors.push('Longitude must be a valid coordinate.');
  }

  return { valid: errors.length === 0, errors };
}

export function sanitizePublicComplaint(record: Record<string, unknown>): Partial<ComplaintRecord> {
  const {
    reporterName: _rn,
    reporterEmail: _re,
    citizenEmail: _ce,
    citizenName: _cn,
    phone: _ph,
    contactNote: _cnote,
    ...safeFields
  } = record;
  return safeFields as Partial<ComplaintRecord>;
}

export function geoToMapPercent(lat: number, lng: number): { x: number; y: number } {
  const xNorm = (lng - CITY_BOUNDS.minLng) / (CITY_BOUNDS.maxLng - CITY_BOUNDS.minLng);
  const yNorm = 1 - (lat - CITY_BOUNDS.minLat) / (CITY_BOUNDS.maxLat - CITY_BOUNDS.minLat);
  const x = Math.min(92, Math.max(8, Math.round(xNorm * 1000) / 10));
  const y = Math.min(90, Math.max(10, Math.round(yNorm * 1000) / 10));
  return { x, y };
}
