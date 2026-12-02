import { useState, useEffect, useCallback } from 'react';
import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { Loader2 } from 'lucide-react';
import { AuthScreen, AuthenticatedUser } from './components/AuthScreen';
import { DashboardShell } from './components/DashboardShell';
import { EdocHomePage } from './components/EdocHomePage';
import { LegalCompliancePages } from './components/LegalCompliancePages';
import {
  ROUTE_CHANGE_EVENT,
  matchPublicLegalRoute,
  navigateToPath,
  normalizePathname,
} from './utils/publicRoutes';
import {
  calculateLevelFromXp,
  isEduEmail,
  type NavSectionId,
} from './utils/edocLogic';
import {
  supabase,
  isSupabaseConfigured,
  fetchUserProfile,
  updateLastLoginTimestamp,
} from './lib/supabase';
import { resolveProfileDisplayName } from './utils/supabaseAuthHelpers';
import { normalizeUserRole } from './utils/adminLogic';

interface StoredProgressSnapshot {
  xp: number;
  solvedDsaIds: number[];
  completedTopics: string[];
}

function getProgressStorageKey(userId: string): string {
  return `edoc_user_progress_v1_${userId}`;
}

function loadUserProgress(userId: string): StoredProgressSnapshot {
  if (typeof window === 'undefined' || !userId) {
    return { xp: 0, solvedDsaIds: [], completedTopics: [] };
  }
  try {
    const raw = window.localStorage.getItem(getProgressStorageKey(userId));
    if (!raw) return { xp: 0, solvedDsaIds: [], completedTopics: [] };
    const parsed = JSON.parse(raw) as Partial<StoredProgressSnapshot>;
    return {
      xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? parsed.xp : 0,
      solvedDsaIds: Array.isArray(parsed.solvedDsaIds)
        ? parsed.solvedDsaIds.filter((id): id is number => typeof id === 'number')
        : [],
      completedTopics: Array.isArray(parsed.completedTopics)
        ? parsed.completedTopics.filter((t): t is string => typeof t === 'string')
        : [],
    };
  } catch {
    return { xp: 0, solvedDsaIds: [], completedTopics: [] };
  }
}

function saveUserProgress(userId: string, progress: StoredProgressSnapshot): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage.setItem(
      getProgressStorageKey(userId),
      JSON.stringify(progress)
    );
  } catch {
    // Ignore storage quota errors
  }
}

const AUTH_ROUTE_PATHS = new Set(['/login', '/signin', '/signup', '/auth']);

function resolveInitialWorkspaceSection(): NavSectionId {
  if (typeof window === 'undefined') return 'home';
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  const pathname = window.location.pathname.replace(/^\/+/, '').toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const sectionParam = (
    params.get('section') ||
    params.get('tab') ||
    ''
  ).toLowerCase();
  if (hash === 'admin' || pathname === 'admin' || sectionParam === 'admin') {
    return 'admin';
  }
  return 'home';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [isAuthInitializing, setIsAuthInitializing] = useState<boolean>(
    isSupabaseConfigured
  );
  const [activeWorkspaceSection, setActiveWorkspaceSection] =
    useState<NavSectionId>(resolveInitialWorkspaceSection);
  const [pendingSectionAfterAuth, setPendingSectionAfterAuth] =
    useState<NavSectionId | null>(null);
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'signup'>(
    () =>
      typeof window !== 'undefined' &&
      normalizePathname(window.location.pathname) === '/signup'
        ? 'signup'
        : 'signin'
  );

  useEffect(() => {
    const syncPathname = () => {
      const nextPath = window.location.pathname;
      setCurrentPath(nextPath);
      const normalized = normalizePathname(nextPath);
      if (normalized === '/signup') {
        setAuthInitialMode('signup');
      } else if (
        normalized === '/login' ||
        normalized === '/signin' ||
        normalized === '/auth'
      ) {
        setAuthInitialMode('signin');
      }
    };
    window.addEventListener('popstate', syncPathname);
    window.addEventListener(ROUTE_CHANGE_EVENT, syncPathname);
    return () => {
      window.removeEventListener('popstate', syncPathname);
      window.removeEventListener(ROUTE_CHANGE_EVENT, syncPathname);
    };
  }, []);

  const hydrateAuthenticatedUser = useCallback(
    async (authUser: SupabaseAuthUser): Promise<AuthenticatedUser> => {
      const email = (authUser.email || '').trim().toLowerCase();
      const metadataFullName =
        typeof authUser.user_metadata?.full_name === 'string'
          ? authUser.user_metadata.full_name
          : typeof authUser.user_metadata?.name === 'string'
          ? authUser.user_metadata.name
          : null;

      // Read full_name and role from public.profiles for the sidebar footer and role-gated Admin Panel
      const profileRow = await fetchUserProfile(authUser.id);
      const displayName = resolveProfileDisplayName(
        profileRow?.full_name,
        metadataFullName,
        email
      );
      const resolvedRole = normalizeUserRole(profileRow?.role);

      const savedProgress = loadUserProgress(authUser.id);
      const levelInfo = calculateLevelFromXp(savedProgress.xp);

      return {
        uid: authUser.id,
        name: displayName,
        email,
        role: resolvedRole,
        isEduVerified: isEduEmail(email),
        level: levelInfo.level,
        xp: savedProgress.xp,
        solvedDsaIds: savedProgress.solvedDsaIds,
        completedTopics: savedProgress.completedTopics,
        createdAt: authUser.created_at || new Date().toISOString(),
      };
    },
    []
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setIsAuthInitializing(false);
      setUser(null);
      return;
    }

    let isMounted = true;

    const syncSessionUser = async (authUser: SupabaseAuthUser | null) => {
      if (!authUser) {
        if (isMounted) {
          setUser(null);
          setIsAuthInitializing(false);
        }
        return;
      }

      const hydrated = await hydrateAuthenticatedUser(authUser);
      if (isMounted) {
        setUser(hydrated);
        setIsAuthInitializing(false);
      }
    };

    // Hydrate existing persisted Supabase session on load
    supabase.auth
      .getSession()
      .then(({ data }) => syncSessionUser(data.session?.user ?? null))
      .catch(() => {
        if (isMounted) {
          setUser(null);
          setIsAuthInitializing(false);
        }
      });

    // Subscribe to Supabase Auth state changes cleanly (including Google OAuth redirects)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null;
      if (event === 'SIGNED_IN' && nextUser) {
        void updateLastLoginTimestamp(nextUser.id);

        if (typeof window !== 'undefined') {
          const searchParams = new URLSearchParams(window.location.search);
          const hasOAuthQuery =
            searchParams.has('code') ||
            searchParams.has('error') ||
            searchParams.has('error_description');
          const hasOAuthHash =
            window.location.hash.includes('access_token=') ||
            window.location.hash.includes('refresh_token=');

          if (hasOAuthQuery || hasOAuthHash) {
            window.history.replaceState(
              {},
              document.title,
              window.location.pathname || '/'
            );
          }
        }
      }
      void syncSessionUser(nextUser);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [hydrateAuthenticatedUser]);

  // Persist non-auth learning progress scoped per authenticated Supabase user ID
  useEffect(() => {
    if (!user?.uid) return;
    saveUserProgress(user.uid, {
      xp: user.xp,
      solvedDsaIds: user.solvedDsaIds,
      completedTopics: user.completedTopics,
    });
  }, [user]);

  const handleSignOut = async () => {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn('[EDOC Auth] Error signing out:', err);
      }
    }
    setUser(null);
  };

  const handleAddXp = (delta: number) => {
    setUser((prev) => {
      if (!prev) return null;
      const nextXp = Math.max(0, prev.xp + delta);
      const nextLevel = calculateLevelFromXp(nextXp).level;
      return {
        ...prev,
        xp: nextXp,
        level: nextLevel,
      };
    });
  };

  const handleMarkDsaProblemSolved = (problemId: number, xpReward: number) => {
    setUser((prev) => {
      if (!prev) return null;
      const alreadySolved = prev.solvedDsaIds.includes(problemId);
      const nextSolvedIds = alreadySolved
        ? prev.solvedDsaIds
        : [...prev.solvedDsaIds, problemId];
      const nextXp = alreadySolved ? prev.xp : prev.xp + xpReward;
      const nextLevel = calculateLevelFromXp(nextXp).level;
      return {
        ...prev,
        xp: nextXp,
        level: nextLevel,
        solvedDsaIds: nextSolvedIds,
      };
    });
  };

  const handleMarkTopicCompleted = (topicKey: string) => {
    setUser((prev) => {
      if (!prev) return null;
      if (prev.completedTopics.includes(topicKey)) return prev;
      return {
        ...prev,
        completedTopics: [...prev.completedTopics, topicKey],
      };
    });
  };

  // When a user completes sign-in from /login or /signup, route cleanly into their destination
  useEffect(() => {
    if (!user) return;
    const normalized = normalizePathname(currentPath);
    if (AUTH_ROUTE_PATHS.has(normalized)) {
      if (pendingSectionAfterAuth) {
        setActiveWorkspaceSection(pendingSectionAfterAuth);
        setPendingSectionAfterAuth(null);
      }
      navigateToPath('/');
    } else if (pendingSectionAfterAuth) {
      setActiveWorkspaceSection(pendingSectionAfterAuth);
      setPendingSectionAfterAuth(null);
    }
  }, [user, currentPath, pendingSectionAfterAuth]);

  const handleOpenAuthPage = (mode: 'signin' | 'signup') => {
    setAuthInitialMode(mode);
    navigateToPath(mode === 'signup' ? '/signup' : '/login');
  };

  const handleSelectHomeModule = (section: NavSectionId) => {
    if (!user) {
      setPendingSectionAfterAuth(section);
      handleOpenAuthPage('signin');
      return;
    }
    setActiveWorkspaceSection(section);
  };

  const handleReturnToHome = () => {
    setActiveWorkspaceSection('home');
    if (normalizePathname(currentPath) !== '/') {
      navigateToPath('/');
    }
  };

  const publicLegalPath = matchPublicLegalRoute(currentPath);
  if (publicLegalPath) {
    return (
      <LegalCompliancePages
        path={publicLegalPath}
        isAuthenticated={Boolean(user)}
      />
    );
  }

  if (isAuthInitializing) {
    return (
      <main className="min-h-screen w-full bg-[#06060b] text-slate-100 flex items-center justify-center px-4">
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-3 rounded-xl bg-[#0d0c18] border border-violet-500/30 px-5 py-3.5 text-xs font-mono text-violet-200 shadow-[0_0_25px_rgba(139,92,246,0.16)]"
        >
          <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
          <span>Verifying EDOC Workspace session...</span>
        </div>
      </main>
    );
  }

  const normalizedPath = normalizePathname(currentPath);

  if (!user) {
    if (AUTH_ROUTE_PATHS.has(normalizedPath)) {
      return <AuthScreen initialMode={authInitialMode} />;
    }

    return (
      <EdocHomePage
        user={null}
        onSelectModule={handleSelectHomeModule}
        onOpenAuth={handleOpenAuthPage}
        onSignOut={handleSignOut}
      />
    );
  }

  if (activeWorkspaceSection === 'home') {
    return (
      <EdocHomePage
        user={user}
        onSelectModule={handleSelectHomeModule}
        onOpenAuth={handleOpenAuthPage}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <DashboardShell
      user={user}
      initialSection={activeWorkspaceSection}
      onReturnHome={handleReturnToHome}
      onSignOut={() => {
        setActiveWorkspaceSection('home');
        void handleSignOut();
      }}
      onAddXp={handleAddXp}
      onMarkDsaProblemSolved={handleMarkDsaProblemSolved}
      onMarkTopicCompleted={handleMarkTopicCompleted}
    />
  );
}
