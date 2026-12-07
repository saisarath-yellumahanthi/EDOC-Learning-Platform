import { useState, useEffect, useCallback, useRef } from 'react';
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
  updateUserProfileXp,
} from './lib/supabase';
import { resolveProfileDisplayName } from './utils/supabaseAuthHelpers';
import { normalizeUserRole } from './utils/adminLogic';
import { XP_REBALANCE_CACHE_VERSION_KEY } from './utils/xpRewards';

interface StoredProgressSnapshot {
  xp: number;
  solvedDsaIds: number[];
  completedTopics: string[];
}

const PROGRESS_STORAGE_PREFIX = 'edoc_user_progress_v1_';

function getProgressStorageKey(userId: string): string {
  return `${PROGRESS_STORAGE_PREFIX}${userId}`;
}

/**
 * One-time localStorage cache migration for the XP rebalance.
 * Clears stale pre-rebalance cached XP once so it never overrides a fresh 0 XP reset from Supabase.
 */
function ensureXpRebalanceCacheMigration(): void {
  if (typeof window === 'undefined') return;
  try {
    if (window.localStorage.getItem(XP_REBALANCE_CACHE_VERSION_KEY) === '1') {
      return;
    }
    const keysToUpdate: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(PROGRESS_STORAGE_PREFIX)) {
        keysToUpdate.push(key);
      }
    }
    for (const key of keysToUpdate) {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as Partial<StoredProgressSnapshot>;
        window.localStorage.setItem(
          key,
          JSON.stringify({
            xp: 0,
            solvedDsaIds: Array.isArray(parsed.solvedDsaIds)
              ? parsed.solvedDsaIds
              : [],
            completedTopics: Array.isArray(parsed.completedTopics)
              ? parsed.completedTopics
              : [],
          })
        );
      } catch {
        window.localStorage.removeItem(key);
      }
    }
    window.localStorage.setItem(XP_REBALANCE_CACHE_VERSION_KEY, '1');
  } catch {
    // Ignore storage access restrictions
  }
}

function loadUserProgress(userId: string): StoredProgressSnapshot {
  if (typeof window === 'undefined' || !userId) {
    return { xp: 0, solvedDsaIds: [], completedTopics: [] };
  }
  ensureXpRebalanceCacheMigration();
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

  // Lightweight in-app navigation history stack for deterministic ← Back navigation
  const navHistoryRef = useRef<Array<{ path: string; section: NavSectionId }>>(
    []
  );
  const currentLocationRef = useRef<{ path: string; section: NavSectionId }>({
    path: normalizePathname(currentPath),
    section: activeWorkspaceSection,
  });
  const isPoppingBackRef = useRef<boolean>(false);

  const pushPreviousLocation = useCallback(
    (
      prev: { path: string; section: NavSectionId },
      next: { path: string; section: NavSectionId }
    ) => {
      if (isPoppingBackRef.current) return;
      if (prev.path === next.path && prev.section === next.section) return;
      const stack = navHistoryRef.current;
      const top = stack[stack.length - 1];
      if (!top || top.path !== prev.path || top.section !== prev.section) {
        stack.push({ path: prev.path, section: prev.section });
        if (stack.length > 50) {
          stack.shift();
        }
      }
    },
    []
  );

  useEffect(() => {
    currentLocationRef.current = {
      path: normalizePathname(currentPath),
      section: activeWorkspaceSection,
    };
  }, [currentPath, activeWorkspaceSection]);

  useEffect(() => {
    const syncPathname = () => {
      const nextPath = window.location.pathname;
      const normalized = normalizePathname(nextPath);
      const prevLoc = currentLocationRef.current;
      if (normalized !== prevLoc.path) {
        pushPreviousLocation(prevLoc, {
          path: normalized,
          section: prevLoc.section,
        });
      }
      setCurrentPath(nextPath);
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
  }, [pushPreviousLocation]);

  const hydrateAuthenticatedUser = useCallback(
    async (authUser: SupabaseAuthUser): Promise<AuthenticatedUser> => {
      const email = (authUser.email || '').trim().toLowerCase();
      const metadataFullName =
        typeof authUser.user_metadata?.full_name === 'string'
          ? authUser.user_metadata.full_name
          : typeof authUser.user_metadata?.name === 'string'
          ? authUser.user_metadata.name
          : null;

      // Read full_name, role, and authoritative XP from public.profiles
      const profileRow = await fetchUserProfile(authUser.id);
      const displayName = resolveProfileDisplayName(
        profileRow?.full_name,
        metadataFullName,
        email
      );
      const resolvedRole = normalizeUserRole(profileRow?.role);

      const savedProgress = loadUserProgress(authUser.id);
      const authoritativeXp =
        typeof profileRow?.xp === 'number' ? profileRow.xp : savedProgress.xp;
      const levelInfo = calculateLevelFromXp(authoritativeXp);

      return {
        uid: authUser.id,
        name: displayName,
        email,
        role: resolvedRole,
        isEduVerified: isEduEmail(email),
        level: levelInfo.level,
        xp: authoritativeXp,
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
      if (nextXp !== prev.xp) {
        void updateUserProfileXp(prev.uid, nextXp);
      }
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
      if (!alreadySolved && nextXp !== prev.xp) {
        void updateUserProfileXp(prev.uid, nextXp);
      }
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
    const prevLoc = currentLocationRef.current;
    const nextLoc = { path: '/', section };
    pushPreviousLocation(prevLoc, nextLoc);
    currentLocationRef.current = nextLoc;
    setActiveWorkspaceSection(section);
  };

  const handleWorkspaceSectionChange = useCallback(
    (nextSection: NavSectionId) => {
      const prevLoc = currentLocationRef.current;
      const nextLoc = { path: prevLoc.path, section: nextSection };
      pushPreviousLocation(prevLoc, nextLoc);
      currentLocationRef.current = nextLoc;
      setActiveWorkspaceSection(nextSection);
    },
    [pushPreviousLocation]
  );

  const handleReturnToHome = () => {
    const prevLoc = currentLocationRef.current;
    const nextLoc = { path: '/', section: 'home' as NavSectionId };
    pushPreviousLocation(prevLoc, nextLoc);
    currentLocationRef.current = nextLoc;
    setActiveWorkspaceSection('home');
    if (normalizePathname(currentPath) !== '/') {
      navigateToPath('/');
    }
  };

  const handleNavigateBack = useCallback(() => {
    const currentLoc = currentLocationRef.current;
    const stack = navHistoryRef.current;

    while (
      stack.length > 0 &&
      stack[stack.length - 1].path === currentLoc.path &&
      stack[stack.length - 1].section === currentLoc.section
    ) {
      stack.pop();
    }

    const previous = stack.pop();

    // Safe fallback for direct deep links with no prior in-app history: route cleanly to EDOC Home
    if (!previous) {
      isPoppingBackRef.current = true;
      currentLocationRef.current = { path: '/', section: 'home' };
      setActiveWorkspaceSection('home');
      if (normalizePathname(window.location.pathname) !== '/') {
        navigateToPath('/');
      }
      isPoppingBackRef.current = false;
      return;
    }

    // Never leave the app or bounce an unauthenticated user into a gated section
    const targetSection: NavSectionId =
      !user && previous.path === '/' && previous.section !== 'home'
        ? 'home'
        : previous.section;
    const targetPath =
      AUTH_ROUTE_PATHS.has(previous.path) && user ? '/' : previous.path;

    isPoppingBackRef.current = true;
    currentLocationRef.current = { path: targetPath, section: targetSection };
    setActiveWorkspaceSection(targetSection);
    if (normalizePathname(window.location.pathname) !== targetPath) {
      navigateToPath(targetPath);
    }
    isPoppingBackRef.current = false;
  }, [user]);

  const publicLegalPath = matchPublicLegalRoute(currentPath);
  if (publicLegalPath) {
    return (
      <LegalCompliancePages
        path={publicLegalPath}
        isAuthenticated={Boolean(user)}
        onNavigateBack={handleNavigateBack}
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
      onSectionChange={handleWorkspaceSectionChange}
      onNavigateBack={handleNavigateBack}
      onSignOut={() => {
        navHistoryRef.current = [];
        setActiveWorkspaceSection('home');
        void handleSignOut();
      }}
      onAddXp={handleAddXp}
      onMarkDsaProblemSolved={handleMarkDsaProblemSolved}
      onMarkTopicCompleted={handleMarkTopicCompleted}
    />
  );
}
