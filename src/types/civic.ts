export const COMPLAINT_CATEGORIES = [
  'Garbage & Sanitation',
  'Road & Pothole',
  'Water Leakage',
  'Drainage & Flooding',
  'Streetlight & Electrical',
  'Public Infrastructure',
] as const;

export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export const DEPARTMENTS = [
  'Sanitation & Solid Waste',
  'Roads & Civil Works',
  'Water Supply & Sewerage',
  'Stormwater & Drainage',
  'Street Lighting & Power',
  'Municipal Engineering',
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export const URGENCY_LEVELS = ['Low', 'Medium', 'High', 'Critical'] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

export const COMPLAINT_STATUSES = ['Pending', 'In Progress', 'Resolved'] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export type UserRole = 'citizen' | 'officer' | 'admin';

export interface AiAnalysisResult {
  detectedIssues: string[];
  recommendedCategory: ComplaintCategory;
  recommendedDepartment: Department;
  recommendedUrgency: UrgencyLevel;
  confidence: number;
  suggestedTitle: string;
  summary: string;
  safetyHazard?: string;
}

export interface ComplaintRecord {
  id: string;
  trackingCode: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  department: Department;
  urgency: UrgencyLevel;
  status: ComplaintStatus;
  ward: string;
  locationLabel: string;
  lat: number;
  lng: number;
  imageUrl: string;
  resolutionImageUrl?: string;
  resolutionNote?: string;
  assignedOfficerName?: string;
  aiConfidence: number;
  aiSummary: string;
  aiDetectedIssues: string[];
  citizenId: string;
  createdAtMs: number;
  updatedAtMs: number;
  resolvedAtMs?: number;
}

export interface PrivateReporterInfo {
  citizenId: string;
  reporterName: string;
  reporterEmail: string;
  contactNote?: string;
}

export interface DashboardMetrics {
  total: number;
  pending: number;
  inProgress: number;
  resolved: number;
  criticalOpen: number;
  resolutionRate: number;
  byDepartment: Array<{
    department: Department;
    total: number;
    pending: number;
    inProgress: number;
    resolved: number;
  }>;
  byWard: Array<{
    ward: string;
    total: number;
    open: number;
    resolved: number;
  }>;
  byUrgency: Array<{
    urgency: UrgencyLevel;
    count: number;
  }>;
}

export interface ComplaintFilters {
  status: ComplaintStatus | 'All';
  department: Department | 'All';
  urgency: UrgencyLevel | 'All';
  ward: string | 'All';
  searchQuery: string;
}

export interface UserSession {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  badgeId?: string;
  department?: Department;
  isDemoSandbox: boolean;
}
