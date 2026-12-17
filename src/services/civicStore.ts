import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEMO_COMPLAINTS } from '../data/demoSeed';
import { OperationType, PRIMARY_ADMIN_EMAIL, db, handleFirestoreError } from '../firebase';
import type {
  AiAnalysisResult,
  ComplaintCategory,
  ComplaintRecord,
  ComplaintStatus,
  Department,
  UrgencyLevel,
  UserSession,
} from '../types/civic';
import { BLUEPRINT_LIMITS, generateTrackingCode, sanitizePublicComplaint } from '../utils/civicLogic';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  return Date.now();
}

function docToComplaint(id: string, data: Record<string, unknown>): ComplaintRecord {
  const clean = sanitizePublicComplaint(data);
  return {
    id,
    trackingCode: String(clean.trackingCode ?? `CF-2026-${id.slice(0, 4).toUpperCase()}`),
    title: String(clean.title ?? 'Civic Issue'),
    description: String(clean.description ?? ''),
    category: (clean.category as ComplaintCategory) ?? 'Public Infrastructure',
    department: (clean.department as Department) ?? 'Municipal Engineering',
    urgency: (clean.urgency as UrgencyLevel) ?? 'Medium',
    status: (clean.status as ComplaintStatus) ?? 'Pending',
    ward: String(clean.ward ?? 'Ward 1 - Downtown Civic Center'),
    locationLabel: String(clean.locationLabel ?? ''),
    lat: Number(clean.lat ?? 37.779),
    lng: Number(clean.lng ?? -122.418),
    imageUrl: String(clean.imageUrl ?? ''),
    resolutionImageUrl: clean.resolutionImageUrl ? String(clean.resolutionImageUrl) : undefined,
    resolutionNote: clean.resolutionNote ? String(clean.resolutionNote) : undefined,
    assignedOfficerName: clean.assignedOfficerName ? String(clean.assignedOfficerName) : undefined,
    aiConfidence: Number(clean.aiConfidence ?? 85),
    aiSummary: String(clean.aiSummary ?? ''),
    aiDetectedIssues: Array.isArray(clean.aiDetectedIssues)
      ? clean.aiDetectedIssues.map((x) => String(x))
      : [],
    citizenId: String(clean.citizenId ?? ''),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
    resolvedAtMs: data.resolvedAt ? toMillis(data.resolvedAt) : undefined,
  };
}

export async function fetchPublicComplaints(): Promise<ComplaintRecord[]> {
  const path = 'complaints';
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', ['Pending', 'In Progress', 'Resolved']),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => docToComplaint(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchCitizenComplaints(citizenUid: string): Promise<ComplaintRecord[]> {
  const path = 'complaints';
  try {
    const q = query(
      collection(db, path),
      where('citizenId', '==', citizenUid),
      where('status', 'in', ['Pending', 'In Progress', 'Resolved']),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => docToComplaint(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function resolveUserSession(firebaseUser: User): Promise<UserSession> {
  const uid = firebaseUser.uid;
  const email = firebaseUser.email ?? '';
  const displayName = (firebaseUser.displayName ?? email.split('@')[0] ?? 'Citizen').slice(0, 100);

  if (email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase() && firebaseUser.emailVerified) {
    return {
      uid,
      displayName,
      email,
      role: 'admin',
      badgeId: 'ADM-001',
      department: 'Municipal Engineering',
      isDemoSandbox: false,
    };
  }

  try {
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    if (adminSnap.exists()) {
      const data = adminSnap.data();
      return {
        uid,
        displayName: String(data.name || displayName),
        email,
        role: 'admin',
        badgeId: String(data.badgeId || 'ADM-002'),
        department: (data.department as Department) || 'Municipal Engineering',
        isDemoSandbox: false,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `admins/${uid}`);
  }

  try {
    const officerSnap = await getDoc(doc(db, 'officers', uid));
    if (officerSnap.exists() && officerSnap.data().active === true) {
      const data = officerSnap.data();
      return {
        uid,
        displayName: String(data.name || displayName),
        email,
        role: 'officer',
        badgeId: String(data.badgeId || 'OFF-101'),
        department: (data.department as Department) || 'Municipal Engineering',
        isDemoSandbox: false,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `officers/${uid}`);
  }

  const userDocRef = doc(db, 'users', uid);
  try {
    const userSnap = await getDoc(userDocRef);
    if (!userSnap.exists()) {
      await setDoc(userDocRef, {
        uid,
        displayName,
        email: email.slice(0, 160),
        role: 'citizen',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  return {
    uid,
    displayName,
    email,
    role: 'citizen',
    isDemoSandbox: false,
  };
}

export async function createCitizenComplaint(params: {
  session: UserSession;
  title: string;
  description: string;
  category: ComplaintCategory;
  department: Department;
  urgency: UrgencyLevel;
  ward: string;
  locationLabel: string;
  lat: number;
  lng: number;
  imageUrl: string;
  aiAnalysis?: AiAnalysisResult | null;
  contactNote?: string;
}): Promise<ComplaintRecord> {
  const id = `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`.replace(/[^a-zA-Z0-9_-]/g, '');
  const trackingCode = generateTrackingCode();
  const title = params.title.trim().slice(0, BLUEPRINT_LIMITS.titleMax);
  const description = params.description.trim().slice(0, BLUEPRINT_LIMITS.descriptionMax);
  const ward = params.ward.trim().slice(0, BLUEPRINT_LIMITS.wardMax);
  const locationLabel = params.locationLabel.trim().slice(0, BLUEPRINT_LIMITS.locationMax);
  const imageUrl = params.imageUrl.trim().slice(0, BLUEPRINT_LIMITS.urlMax);
  const aiConfidence = Math.max(0, Math.min(100, Math.round(params.aiAnalysis?.confidence ?? 85)));
  const aiSummary = (
    params.aiAnalysis?.summary ||
    'Citizen-verified report routed to the responsible municipal department.'
  ).slice(0, BLUEPRINT_LIMITS.aiSummaryMax);
  const aiDetectedIssues = (params.aiAnalysis?.detectedIssues ?? [params.category])
    .slice(0, BLUEPRINT_LIMITS.aiIssuesMaxCount)
    .map((s) => s.slice(0, BLUEPRINT_LIMITS.aiIssueItemMax));

  const batch = writeBatch(db);
  const complaintRef = doc(db, 'complaints', id);
  const privateRef = doc(db, 'complaints', id, 'private', 'reporter');

  batch.set(complaintRef, {
    id,
    trackingCode,
    title,
    description,
    category: params.category,
    department: params.department,
    urgency: params.urgency,
    status: 'Pending',
    ward,
    locationLabel,
    lat: params.lat,
    lng: params.lng,
    imageUrl,
    aiConfidence,
    aiSummary,
    aiDetectedIssues,
    citizenId: params.session.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const privatePayload: Record<string, unknown> = {
    citizenId: params.session.uid,
    reporterName: params.session.displayName.slice(0, 100),
    reporterEmail: params.session.email.slice(0, 160),
    createdAt: serverTimestamp(),
  };
  if (params.contactNote && params.contactNote.trim().length > 0) {
    privatePayload.contactNote = params.contactNote.trim().slice(0, 200);
  }
  batch.set(privateRef, privatePayload);

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `complaints/${id}`);
  }

  const now = Date.now();
  return {
    id,
    trackingCode,
    title,
    description,
    category: params.category,
    department: params.department,
    urgency: params.urgency,
    status: 'Pending',
    ward,
    locationLabel,
    lat: params.lat,
    lng: params.lng,
    imageUrl,
    aiConfidence,
    aiSummary,
    aiDetectedIssues,
    citizenId: params.session.uid,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export async function updateComplaintAsOfficer(params: {
  complaintId: string;
  department: Department;
  urgency: UrgencyLevel;
  status: ComplaintStatus;
  assignedOfficerName?: string;
  resolutionImageUrl?: string;
  resolutionNote?: string;
}): Promise<void> {
  const path = `complaints/${params.complaintId}`;
  const payload: Record<string, unknown> = {
    department: params.department,
    urgency: params.urgency,
    status: params.status,
    updatedAt: serverTimestamp(),
  };
  if (params.assignedOfficerName && params.assignedOfficerName.trim()) {
    payload.assignedOfficerName = params.assignedOfficerName.trim().slice(0, 80);
  }
  if (params.resolutionImageUrl && params.resolutionImageUrl.trim()) {
    payload.resolutionImageUrl = params.resolutionImageUrl.trim().slice(0, BLUEPRINT_LIMITS.urlMax);
  }
  if (params.resolutionNote && params.resolutionNote.trim()) {
    payload.resolutionNote = params.resolutionNote.trim().slice(0, BLUEPRINT_LIMITS.resolutionNoteMax);
  }
  if (params.status === 'Resolved') {
    payload.resolvedAt = serverTimestamp();
  }

  try {
    await updateDoc(doc(db, 'complaints', params.complaintId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function authorizeOfficerAccount(params: {
  uid: string;
  email: string;
  name: string;
  department: Department;
  badgeId: string;
}): Promise<void> {
  const cleanUid = params.uid.trim();
  const path = `officers/${cleanUid}`;
  try {
    await setDoc(doc(db, 'officers', cleanUid), {
      uid: cleanUid,
      email: params.email.trim().slice(0, 160),
      name: params.name.trim().slice(0, 100),
      department: params.department,
      badgeId: params.badgeId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32),
      active: true,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function seedDemoComplaintsToFirestore(): Promise<number> {
  const existing = await fetchPublicComplaints();
  const existingIds = new Set(existing.map((c) => c.id));
  const missing = DEMO_COMPLAINTS.filter((c) => !existingIds.has(c.id));
  if (missing.length === 0) return 0;

  const batch = writeBatch(db);
  for (const item of missing) {
    const docData: Record<string, unknown> = {
      id: item.id,
      trackingCode: item.trackingCode,
      title: item.title,
      description: item.description,
      category: item.category,
      department: item.department,
      urgency: item.urgency,
      status: item.status,
      ward: item.ward,
      locationLabel: item.locationLabel,
      lat: item.lat,
      lng: item.lng,
      imageUrl: item.imageUrl,
      aiConfidence: item.aiConfidence,
      aiSummary: item.aiSummary,
      aiDetectedIssues: item.aiDetectedIssues,
      citizenId: item.citizenId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (item.assignedOfficerName) docData.assignedOfficerName = item.assignedOfficerName;
    if (item.resolutionImageUrl) docData.resolutionImageUrl = item.resolutionImageUrl;
    if (item.resolutionNote) docData.resolutionNote = item.resolutionNote;
    if (item.status === 'Resolved') docData.resolvedAt = serverTimestamp();

    batch.set(doc(db, 'complaints', item.id), docData);
  }

  try {
    await batch.commit();
    return missing.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'complaints');
  }
}

export async function compressImageFile(file: File, maxDimension = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadImageDataUrl(
  dataUrl: string,
  kind: 'complaint' | 'resolution',
): Promise<string> {
  const res = await fetch('/api/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl, kind }),
  });
  const body = await res.json();
  if (!res.ok) {
    throw new Error(body.error || 'Failed to upload photo.');
  }
  return String(body.url);
}

export async function analyzeComplaintImage(params: {
  dataUrl?: string;
  imageUrl?: string;
  notes?: string;
}): Promise<AiAnalysisResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch('/api/analyze-complaint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: controller.signal,
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.error || 'AI photo analysis failed.');
    }
    return body as AiAnalysisResult;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'Gemini AI analysis timed out. You can retry or complete the fields manually below.',
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
