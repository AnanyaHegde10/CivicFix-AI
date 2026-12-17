import { useEffect, useState } from 'react';
import { Lock, ShieldCheck, UserCheck, X } from 'lucide-react';
import type { UserSession } from '../types/civic';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onGoogleSignIn: (intent: 'citizen' | 'officer') => Promise<void>;
  onActivateDemoSandbox: (role: 'citizen' | 'officer') => void;
  authError: string | null;
  authBusy: boolean;
  currentSession: UserSession | null;
}

export function AuthModal({
  open,
  onClose,
  onGoogleSignIn,
  onActivateDemoSandbox,
  authError,
  authBusy,
}: AuthModalProps) {
  const [roleTab, setRoleTab] = useState<'citizen' | 'officer'>('citizen');

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-lg max-w-md w-full overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="auth-modal-title" className="text-lg font-semibold text-[#0B1F3A]">
            Access CivicFix AI
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'citizen'}
              onClick={() => setRoleTab('citizen')}
              className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                roleTab === 'citizen'
                  ? 'bg-white text-[#0B1F3A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Citizen Account
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'officer'}
              onClick={() => setRoleTab('officer')}
              className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                roleTab === 'officer'
                  ? 'bg-white text-[#0B1F3A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Officer / Admin
            </button>
          </div>

          {roleTab === 'citizen' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <UserCheck className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Register or Sign In as Citizen
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Upload problem photos for Gemini AI triage, review suggested departments, and
                    track resolution status securely. Your email and identity stay isolated from the
                    public dashboard.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={authBusy}
                onClick={() => onGoogleSignIn('citizen')}
                className="w-full py-2.5 px-4 bg-[#0B1F3A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors"
              >
                {authBusy ? 'Signing in...' : 'Continue with Google (Citizen)'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#0B1F3A] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Authorized Municipal Officer Login
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Only pre-authorized municipal officers and platform administrators can access the
                    Operations Portal. Citizens cannot create officer accounts themselves.
                  </p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center gap-2.5 text-xs text-slate-700">
                <Lock className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <span>Role verified server-side against Firestore officer registry.</span>
              </div>

              <button
                type="button"
                disabled={authBusy}
                onClick={() => onGoogleSignIn('officer')}
                className="w-full py-2.5 px-4 bg-[#0B1F3A] text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors"
              >
                {authBusy ? 'Verifying credentials...' : 'Verify Officer Account with Google'}
              </button>
            </div>
          )}

          {authError && (
            <div
              className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 leading-relaxed"
              role="alert"
            >
              {authError}
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <p className="text-xs font-medium text-slate-500">
              Hackathon Demo Mode (Instant Sandbox Preview)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onActivateDemoSandbox('citizen')}
                className="py-2 px-3 text-xs font-semibold text-teal-900 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition-colors whitespace-nowrap"
              >
                Preview Citizen Demo
              </button>
              <button
                type="button"
                onClick={() => onActivateDemoSandbox('officer')}
                className="py-2 px-3 text-xs font-semibold text-[#0B1F3A] bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
              >
                Preview Officer Demo
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
