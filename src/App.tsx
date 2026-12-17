import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { AuthModal } from './components/AuthModal';
import { CitizenReportView } from './components/CitizenReportView';
import { CitizenTrackingView } from './components/CitizenTrackingView';
import { ComplaintDetailModal } from './components/ComplaintDetailModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfficerDashboardView } from './components/OfficerDashboardView';
import { PublicTransparencyView } from './components/PublicTransparencyView';
import { TopBar, type ActiveTab } from './components/TopBar';
import { DEMO_COMPLAINTS } from './data/demoSeed';
import { auth, googleProvider, testConnection } from './firebase';
import { fetchPublicComplaints, resolveUserSession } from './services/civicStore';
import type { ComplaintRecord, UserSession } from './types/civic';

function CivicFixApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('transparency');
  const [complaints, setComplaints] = useState<ComplaintRecord[]>(DEMO_COMPLAINTS);
  const [loadingComplaints, setLoadingComplaints] = useState<boolean>(true);
  const [inspectedComplaint, setInspectedComplaint] = useState<ComplaintRecord | null>(null);

  const [authReady, setAuthReady] = useState<boolean>(false);
  const [session, setSession] = useState<UserSession | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [lastSubmittedCode, setLastSubmittedCode] = useState<string | null>(null);

  const loadComplaints = useCallback(async () => {
    setLoadingComplaints(true);
    try {
      const liveDocs = await fetchPublicComplaints();
      if (liveDocs.length > 0) {
        setComplaints(liveDocs);
      } else {
        setComplaints(DEMO_COMPLAINTS);
      }
    } catch {
      // Keep realistic demo data visible on the transparency board if Firestore is empty or unreachable
      setComplaints(DEMO_COMPLAINTS);
    } finally {
      setLoadingComplaints(false);
    }
  }, []);

  useEffect(() => {
    void testConnection();
    void loadComplaints();
  }, [loadComplaints]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setSession((prev) => (prev?.isDemoSandbox ? prev : null));
        setAuthReady(true);
        return;
      }
      try {
        const resolved = await resolveUserSession(firebaseUser);
        setSession(resolved);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to resolve account role.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const handleGoogleSignIn = async (intent: 'citizen' | 'officer') => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const resolved = await resolveUserSession(credential.user);
      if (intent === 'officer' && resolved.role === 'citizen') {
        setSession(resolved);
        setAuthError(
          'Signed in as Citizen. This Google account is not registered in the municipal Officer registry—citizens cannot create officer accounts themselves.',
        );
        return;
      }
      setSession(resolved);
      setAuthModalOpen(false);
      if (resolved.role === 'officer' || resolved.role === 'admin') {
        setActiveTab('officer');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleActivateDemoSandbox = (role: 'citizen' | 'officer') => {
    setAuthError(null);
    if (role === 'officer') {
      setSession({
        uid: 'demo-officer-01',
        displayName: 'Eng. R. Kulkarni',
        email: 'officer.demo@civicfix.gov',
        role: 'officer',
        badgeId: 'ENG-402',
        department: 'Roads & Civil Works',
        isDemoSandbox: true,
      });
      setAuthModalOpen(false);
      setActiveTab('officer');
    } else {
      setSession({
        uid: 'demo-citizen-01',
        displayName: 'Maya Patel',
        email: 'maya.citizen@example.com',
        role: 'citizen',
        isDemoSandbox: true,
      });
      setAuthModalOpen(false);
      if (activeTab === 'officer') {
        setActiveTab('report');
      }
    }
  };

  const handleSignOut = async () => {
    if (auth.currentUser) {
      await signOut(auth);
    }
    setSession(null);
    if (activeTab === 'officer' || activeTab === 'tracking') {
      setActiveTab('transparency');
    }
  };

  const handleComplaintCreated = (created: ComplaintRecord) => {
    setComplaints((prev) => [created, ...prev]);
    setLastSubmittedCode(created.trackingCode);
    setActiveTab('tracking');
  };

  const handleComplaintUpdated = (updated: ComplaintRecord) => {
    setComplaints((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const navigateToTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeTab={activeTab}
        onNavigate={navigateToTab}
        session={session}
        onOpenAuth={() => {
          setAuthError(null);
          setAuthModalOpen(true);
        }}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {!authReady ? (
          <div className="space-y-8 animate-pulse" aria-busy="true">
            <div className="h-64 bg-slate-200 rounded-xl" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="h-32 bg-slate-200 rounded-xl" />
              <div className="h-32 bg-slate-200 rounded-xl" />
              <div className="h-32 bg-slate-200 rounded-xl" />
              <div className="h-32 bg-slate-200 rounded-xl" />
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'transparency' && (
              <PublicTransparencyView
                complaints={complaints}
                loading={loadingComplaints}
                onStartReport={() => navigateToTab('report')}
                onInspectComplaint={(c) => setInspectedComplaint(c)}
              />
            )}

            {activeTab === 'report' && (
              <CitizenReportView
                session={session}
                onOpenAuth={() => {
                  setAuthError(null);
                  setAuthModalOpen(true);
                }}
                onComplaintCreated={handleComplaintCreated}
              />
            )}

            {activeTab === 'tracking' && (
              <CitizenTrackingView
                session={session}
                complaints={complaints}
                lastSubmittedCode={lastSubmittedCode}
                onOpenAuth={() => {
                  setAuthError(null);
                  setAuthModalOpen(true);
                }}
                onStartReport={() => navigateToTab('report')}
                onInspectComplaint={(c) => setInspectedComplaint(c)}
              />
            )}

            {activeTab === 'officer' && (
              <OfficerDashboardView
                session={session}
                complaints={complaints}
                onOpenAuth={() => {
                  setAuthError(null);
                  setAuthModalOpen(true);
                }}
                onComplaintUpdated={handleComplaintUpdated}
                onRefreshFromFirestore={loadComplaints}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <p>CivicFix AI · Municipal Infrastructure Reporting & Public Transparency Platform</p>
          <p>Citizen PII strictly isolated · Public ledger anonymized</p>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onGoogleSignIn={handleGoogleSignIn}
        onActivateDemoSandbox={handleActivateDemoSandbox}
        authError={authError}
        authBusy={authBusy}
        currentSession={session}
      />

      <ComplaintDetailModal
        complaint={inspectedComplaint}
        onClose={() => setInspectedComplaint(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CivicFixApp />
    </ErrorBoundary>
  );
}
