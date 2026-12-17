import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  ImagePlus,
  Lock,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { MUNICIPAL_WARDS } from '../data/demoSeed';
import {
  analyzeComplaintImage,
  compressImageFile,
  createCitizenComplaint,
  uploadImageDataUrl,
} from '../services/civicStore';
import {
  COMPLAINT_CATEGORIES,
  DEPARTMENTS,
  URGENCY_LEVELS,
  type AiAnalysisResult,
  type ComplaintCategory,
  type ComplaintRecord,
  type Department,
  type UrgencyLevel,
  type UserSession,
} from '../types/civic';
import {
  generateTrackingCode,
  mapCategoryToDefaultDepartment,
  validateComplaintInput,
} from '../utils/civicLogic';
import { CivicPhoto } from './StatusIndicator';

const SAMPLE_FIELD_PHOTOS = [
  {
    id: 'pothole',
    label: 'Pothole Sample',
    url: '/src/assets/images/civic_pothole_road_1797439496006.jpg',
    hint: 'Deep asphalt pothole along crosswalk curb',
  },
  {
    id: 'garbage',
    label: 'Garbage Sample',
    url: '/src/assets/images/civic_garbage_dump_1797439494931.jpg',
    hint: 'Overflowing commercial waste bins on sidewalk',
  },
  {
    id: 'water',
    label: 'Water Leak Sample',
    url: '/src/assets/images/civic_water_leak_1797439498219.jpg',
    hint: 'Active water main leak flooding storm drain',
  },
  {
    id: 'streetlight',
    label: 'Streetlight Sample',
    url: '/src/assets/images/civic_streetlight_out_1797439497023.jpg',
    hint: 'Shattered pedestrian lamp fixture at dusk',
  },
];

interface CitizenReportViewProps {
  session: UserSession | null;
  onOpenAuth: () => void;
  onComplaintCreated: (complaint: ComplaintRecord) => void;
}

export function CitizenReportView({
  session,
  onOpenAuth,
  onComplaintCreated,
}: CitizenReportViewProps) {
  const [selectedImagePreview, setSelectedImagePreview] = useState<string>('');
  const [pendingUploadDataUrl, setPendingUploadDataUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState('');

  const [aiResult, setAiResult] = useState<AiAnalysisResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('Road & Pothole');
  const [department, setDepartment] = useState<Department>('Roads & Civil Works');
  const [urgency, setUrgency] = useState<UrgencyLevel>('Medium');
  const [ward, setWard] = useState<string>(MUNICIPAL_WARDS[0].name);
  const [locationLabel, setLocationLabel] = useState('');
  const [description, setDescription] = useState('');
  const [contactNote, setContactNote] = useState('');

  const [submitBusy, setSubmitBusy] = useState(false);
  const [submitErrors, setSubmitErrors] = useState<string[]>([]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAiError(null);
    setAiResult(null);
    setSubmitErrors([]);
    try {
      const dataUrl = await compressImageFile(file);
      setPendingUploadDataUrl(dataUrl);
      setSelectedImagePreview(dataUrl);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to process selected photo.');
    }
  };

  const handleSelectSample = (sampleUrl: string, hint: string) => {
    setPendingUploadDataUrl(null);
    setSelectedImagePreview(sampleUrl);
    setAiResult(null);
    setAiError(null);
    setSubmitErrors([]);
    if (!notes.trim()) {
      setNotes(hint);
    }
  };

  const handleAnalyzePhoto = async () => {
    if (!selectedImagePreview) {
      setAiError('Please upload a photo or choose a sample field photo first.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await analyzeComplaintImage({
        dataUrl: pendingUploadDataUrl ?? undefined,
        imageUrl: pendingUploadDataUrl ? undefined : selectedImagePreview,
        notes: notes || description,
      });
      setAiResult(result);
      setTitle(result.suggestedTitle);
      setCategory(result.recommendedCategory);
      setDepartment(result.recommendedDepartment);
      setUrgency(result.recommendedUrgency);
      if (!description.trim()) {
        setDescription(result.summary);
      }
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Gemini AI photo analysis could not complete. You can still classify fields manually below.',
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleCategoryChange = (nextCategory: ComplaintCategory) => {
    setCategory(nextCategory);
    setDepartment(mapCategoryToDefaultDepartment(nextCategory));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) {
      onOpenAuth();
      return;
    }

    const wardCfg = MUNICIPAL_WARDS.find((w) => w.name === ward) ?? MUNICIPAL_WARDS[0];
    // Deterministic slight jitter inside ward bounds so multiple markers don't stack identically
    const lat = Number((wardCfg.lat + (Math.random() - 0.5) * 0.004).toFixed(5));
    const lng = Number((wardCfg.lng + (Math.random() - 0.5) * 0.004).toFixed(5));

    const precheck = validateComplaintInput({
      title,
      description,
      category,
      department,
      urgency,
      ward,
      locationLabel,
      imageUrl: selectedImagePreview ? 'ready' : '',
      lat,
      lng,
    });

    if (!precheck.valid) {
      setSubmitErrors(precheck.errors);
      return;
    }

    setSubmitBusy(true);
    setSubmitErrors([]);

    try {
      let finalImageUrl = selectedImagePreview;
      if (pendingUploadDataUrl) {
        finalImageUrl = await uploadImageDataUrl(pendingUploadDataUrl, 'complaint');
      }

      if (session.isDemoSandbox) {
        const now = Date.now();
        const sandboxRecord: ComplaintRecord = {
          id: `sandbox_${now}_${Math.random().toString(36).slice(2, 6)}`,
          trackingCode: generateTrackingCode(),
          title: title.trim(),
          description: description.trim(),
          category,
          department,
          urgency,
          status: 'Pending',
          ward,
          locationLabel: locationLabel.trim(),
          lat,
          lng,
          imageUrl: finalImageUrl,
          aiConfidence: aiResult?.confidence ?? 85,
          aiSummary: aiResult?.summary || description.trim().slice(0, 280),
          aiDetectedIssues: aiResult?.detectedIssues ?? [category],
          citizenId: session.uid,
          createdAtMs: now,
          updatedAtMs: now,
        };
        onComplaintCreated(sandboxRecord);
      } else {
        const created = await createCitizenComplaint({
          session,
          title,
          description,
          category,
          department,
          urgency,
          ward,
          locationLabel,
          lat,
          lng,
          imageUrl: finalImageUrl,
          aiAnalysis: aiResult,
          contactNote,
        });
        onComplaintCreated(created);
      }
    } catch (err) {
      setSubmitErrors([
        err instanceof Error ? err.message : 'Unable to submit complaint. Please try again.',
      ]);
    } finally {
      setSubmitBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1F3A]">Report a Public Problem</h1>
          <p className="text-sm text-slate-600 mt-1">
            Upload a street photo, inspect Gemini AI triage recommendations, and submit to the
            responsible municipal agency.
          </p>
        </div>

        {!session ? (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2 bg-[#0B1F3A] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Sign In to Submit
          </button>
        ) : (
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
            <span>
              Submitting as <strong className="text-slate-900">{session.displayName}</strong>
              {session.isDemoSandbox ? ' (Sandbox Preview)' : ''}
            </span>
          </div>
        )}
      </div>

      {!session && (
        <div className="bg-teal-50 border border-teal-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-teal-800 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-teal-950">
                Citizen sign-in required before final submission
              </p>
              <p className="text-xs text-teal-900 mt-0.5">
                You can test Gemini AI photo analysis right now, then sign in with Google or launch
                Citizen Demo mode to submit and track your report.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
          >
            Open Sign In Options
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Step 1: Photo Upload & Gemini AI Analysis */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#0B1F3A]">1. Photo Evidence & AI Triage</h2>

            <div>
              <label
                htmlFor="complaint-photo-input"
                className="block w-full border border-dashed border-slate-300 rounded-lg p-4 text-center cursor-pointer hover:border-teal-600 hover:bg-teal-50/40 transition-colors"
              >
                <ImagePlus className="w-6 h-6 text-teal-700 mx-auto mb-1.5" aria-hidden="true" />
                <span className="block text-xs font-semibold text-slate-800">
                  Upload field photo (JPEG, PNG, WebP)
                </span>
                <span className="block text-xs text-slate-500 mt-0.5">
                  Automatically resized for fast AI inspection
                </span>
                <input
                  id="complaint-photo-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-600">
                Or test Gemini AI with a sample municipal photo:
              </p>
              <div className="grid grid-cols-2 gap-2">
                {SAMPLE_FIELD_PHOTOS.map((sample) => {
                  const active = selectedImagePreview === sample.url;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => handleSelectSample(sample.url, sample.hint)}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors truncate ${
                        active
                          ? 'bg-teal-50 border-teal-600 text-teal-950'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {sample.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedImagePreview && (
              <div className="space-y-3">
                <CivicPhoto
                  src={selectedImagePreview}
                  alt="Selected civic problem evidence preview"
                  className="w-full h-48 object-cover rounded-lg border border-slate-200"
                />

                <div>
                  <label htmlFor="ai-notes-input" className="block text-xs font-medium text-slate-700 mb-1">
                    Optional context for AI inspection
                  </label>
                  <input
                    id="ai-notes-input"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g., Water gushing near school crosswalk"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
                  />
                </div>

                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleAnalyzePhoto}
                  className="w-full py-2.5 px-4 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Cpu className="w-4 h-4" aria-hidden="true" />
                  {aiLoading ? 'Analyzing photo with Gemini AI...' : 'Analyze Photo with Gemini AI'}
                </button>
              </div>
            )}

            {aiError && (
              <div
                className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2"
                role="alert"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                <span>{aiError}</span>
              </div>
            )}

            {aiResult && (
              <div
                className="p-4 bg-slate-50 border border-teal-200 rounded-lg space-y-2.5"
                data-testid="ai-review-panel"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Gemini AI Recommendation Ready
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#0B1F3A] tabular-nums">
                    {aiResult.confidence}% confidence
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{aiResult.summary}</p>
                <div className="text-xs text-slate-600 space-y-1 pt-1 border-t border-slate-200">
                  <p>
                    <strong className="text-slate-800">Detected:</strong>{' '}
                    {aiResult.detectedIssues.join(' · ')}
                  </p>
                  <p>
                    <strong className="text-slate-800">Suggested Route:</strong>{' '}
                    {aiResult.recommendedCategory} → {aiResult.recommendedDepartment} (
                    {aiResult.recommendedUrgency})
                  </p>
                  {aiResult.safetyHazard && (
                    <p className="text-rose-700 font-medium">
                      Hazard Alert: {aiResult.safetyHazard}
                    </p>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Review or adjust any AI suggestion on the right before submitting.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Step 2: Citizen Review & Submission Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-6 space-y-5"
        >
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-[#0B1F3A]">
              2. Review Details & Submit Report
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Verify AI-suggested classification, department routing, and exact public street landmark.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="report-title" className="block text-xs font-semibold text-slate-700 mb-1">
                Issue Title
              </label>
              <input
                id="report-title"
                type="text"
                required
                minLength={4}
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Concise summary (e.g., Deep pothole at Market St crosswalk)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="report-category" className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <select
                  id="report-category"
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value as ComplaintCategory)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
                >
                  {COMPLAINT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="report-department" className="block text-xs font-semibold text-slate-700 mb-1">
                  Responsible Department
                </label>
                <select
                  id="report-department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value as Department)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="report-urgency" className="block text-xs font-semibold text-slate-700 mb-1">
                  Urgency Level
                </label>
                <select
                  id="report-urgency"
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
                >
                  {URGENCY_LEVELS.map((urg) => (
                    <option key={urg} value={urg}>
                      {urg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="report-ward" className="block text-xs font-semibold text-slate-700 mb-1">
                  Municipal Ward
                </label>
                <select
                  id="report-ward"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
                >
                  {MUNICIPAL_WARDS.map((w) => (
                    <option key={w.id} value={w.name}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="report-location" className="block text-xs font-semibold text-slate-700 mb-1">
                  Public Street / Landmark
                </label>
                <input
                  id="report-location"
                  type="text"
                  required
                  minLength={3}
                  maxLength={160}
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  placeholder="e.g., Oakwood Ave & 14th St NW Corner"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="report-description" className="block text-xs font-semibold text-slate-700 mb-1">
                Detailed Description
              </label>
              <textarea
                id="report-description"
                required
                minLength={10}
                maxLength={1200}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe severity, traffic/pedestrian impact, and any immediate hazards..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
              />
            </div>

            <div>
              <label htmlFor="report-private-note" className="block text-xs font-semibold text-slate-700 mb-1">
                Private Officer Contact Note (Optional · Never shown publicly)
              </label>
              <input
                id="report-private-note"
                type="text"
                maxLength={200}
                value={contactNote}
                onChange={(e) => setContactNote(e.target.value)}
                placeholder="Optional note visible only to assigned municipal officers"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-2 focus:outline-teal-600"
              />
            </div>
          </div>

          {submitErrors.length > 0 && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg space-y-1" role="alert">
              {submitErrors.map((err) => (
                <p key={err} className="text-xs text-rose-800">
                  {err}
                </p>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Your name & email stay encrypted in private reporter records.
            </p>
            <button
              type="submit"
              disabled={submitBusy}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0B1F3A] hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              {submitBusy
                ? 'Submitting Report...'
                : session
                  ? 'Submit Verified Complaint'
                  : 'Sign In & Submit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
