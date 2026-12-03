import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Terminal as TerminalIcon,
  LogOut,
  Command,
  Keyboard,
  X,
  Sparkles,
  ShieldCheck,
  KeyRound,
  FolderCode,
  FileCode2,
  ChevronDown,
} from 'lucide-react';
import { AuthenticatedUser } from './AuthScreen';
import {
  NavSectionId,
  SIDEBAR_NAV_ITEMS,
  calculateLevelFromXp,
} from '../utils/edocLogic';
import {
  ProgrammingLanguagesView,
  WebDevView,
  SqlWorkbenchView,
  TerminalSandboxView,
  QuizPracticeView,
  DsaProblemsView,
  TerminalCodePayload,
} from './WorkspaceViews';
import { AiTutorView } from './AiTutorView';
import { AdminPanelView } from './AdminPanelView';
import { ApiKeySettingsModal } from './ApiKeySettingsModal';
import { ProfileDashboardView } from './ProfileDashboardView';
import { CodingExamplesView } from './CodingExamplesView';
import { isAdminRole } from '../utils/adminLogic';
import {
  hasUserGeminiKey,
  GEMINI_KEY_CHANGED_EVENT,
} from '../lib/geminiByok';
import { PUBLIC_LEGAL_ROUTES, navigateToPath } from '../utils/publicRoutes';
import {
  CURRICULUM_LANGUAGES,
  type CurriculumLanguageId,
} from '../data/curriculum';
import { getCodingExamplesStats } from '../data/codingExamples';

interface DashboardShellProps {
  user: AuthenticatedUser;
  initialSection?: NavSectionId;
  onReturnHome?: () => void;
  onSectionChange?: (section: NavSectionId) => void;
  onNavigateBack?: () => void;
  onSignOut: () => void;
  onAddXp: (delta: number) => void;
  onMarkDsaProblemSolved: (problemId: number, xpReward: number) => void;
  onMarkTopicCompleted: (topicKey: string) => void;
}

const InnerEdocWordmark: React.FC = () => (
  <span className="inline-flex items-center font-display font-extrabold text-[20px] tracking-[0.06em] text-white leading-none select-none whitespace-nowrap shrink-0">
    <span>ed</span>
    <svg
      viewBox="0 0 24 24"
      className="w-[17px] h-[17px] mx-[1px] shrink-0"
      aria-label="o"
      role="img"
    >
      <defs>
        <linearGradient
          id="edoc-inner-o-gradient"
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="52%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <circle
        cx="12"
        cy="12"
        r="8.4"
        fill="none"
        stroke="url(#edoc-inner-o-gradient)"
        strokeWidth="3.2"
      />
      <circle
        cx="12"
        cy="12"
        r="4.2"
        fill="none"
        stroke="rgba(167,139,250,0.35)"
        strokeWidth="1"
      />
    </svg>
    <span>c</span>
  </span>
);

function defaultLangForSection(section: NavSectionId): CurriculumLanguageId {
  if (section === 'webdev') return 'html';
  if (section === 'sql') return 'sql';
  return 'c';
}

function sectionForCurriculumLang(langId: CurriculumLanguageId): NavSectionId {
  const category = CURRICULUM_LANGUAGES[langId].category;
  if (category === 'webdev') return 'webdev';
  if (category === 'sql') return 'sql';
  return 'languages';
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  user,
  initialSection,
  onReturnHome,
  onSectionChange,
  onNavigateBack,
  onSignOut,
  onAddXp,
  onMarkDsaProblemSolved,
  onMarkTopicCompleted,
}) => {
  const isAdmin = isAdminRole(user.role);

  const resolveInitialSection = (): NavSectionId => {
    if (initialSection && initialSection !== 'home') {
      return initialSection;
    }
    if (typeof window === 'undefined') return initialSection ?? 'languages';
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
    return initialSection ?? 'languages';
  };

  const [activeSection, setActiveSection] = useState<NavSectionId>(
    resolveInitialSection
  );
  const [activeCurriculumLang, setActiveCurriculumLang] =
    useState<CurriculumLanguageId>(() =>
      defaultLangForSection(resolveInitialSection())
    );

  useEffect(() => {
    if (initialSection && initialSection !== 'home') {
      setActiveSection(initialSection);
      if (
        initialSection === 'languages' ||
        initialSection === 'webdev' ||
        initialSection === 'sql'
      ) {
        setActiveCurriculumLang((prevLang) =>
          sectionForCurriculumLang(prevLang) === initialSection
            ? prevLang
            : defaultLangForSection(initialSection)
        );
      }
    }
  }, [initialSection]);

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isKeymapsOpen, setIsKeymapsOpen] = useState(false);
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [hasGeminiKey, setHasGeminiKey] = useState<boolean>(() =>
    hasUserGeminiKey()
  );
  const [commandSearch, setCommandSearch] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [xpBanner, setXpBanner] = useState<string | null>(null);
  const [terminalPayload, setTerminalPayload] =
    useState<TerminalCodePayload | null>(null);

  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const levelInfo = calculateLevelFromXp(user.xp);

  const userInitials =
    user.name
      .trim()
      .split(/\s+/)
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'ED';

  useEffect(() => {
    const syncGeminiKeyStatus = () => {
      setHasGeminiKey(hasUserGeminiKey());
    };
    window.addEventListener(GEMINI_KEY_CHANGED_EVENT, syncGeminiKeyStatus);
    window.addEventListener('storage', syncGeminiKeyStatus);
    return () => {
      window.removeEventListener(GEMINI_KEY_CHANGED_EVENT, syncGeminiKeyStatus);
      window.removeEventListener('storage', syncGeminiKeyStatus);
    };
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
      if (hash === 'admin') {
        setActiveSection('admin');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsCommandPaletteOpen(false);
        setIsKeymapsOpen(false);
        setIsApiKeyModalOpen(false);
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [profileMenuOpen]);

  const handleAwardXp = (amount: number, reason: string) => {
    onAddXp(amount);
    setXpBanner(`+${amount} XP · ${reason}`);
    setTimeout(() => {
      setXpBanner(null);
    }, 3500);
  };

  const handleSolveDsaProblem = (
    problemId: number,
    xpReward: number,
    title: string
  ) => {
    onMarkDsaProblemSolved(problemId, xpReward);
    setXpBanner(`+${xpReward} XP · Solved DSA #${problemId}: ${title}`);
    setTimeout(() => {
      setXpBanner(null);
    }, 3500);
  };

  const navigateTo = (section: NavSectionId) => {
    if (section === 'home' && onReturnHome) {
      setIsCommandPaletteOpen(false);
      setProfileMenuOpen(false);
      onReturnHome();
      return;
    }
    if (section === 'languages' || section === 'webdev' || section === 'sql') {
      setActiveCurriculumLang(defaultLangForSection(section));
    }
    if (section !== activeSection) {
      onSectionChange?.(section);
    }
    setActiveSection(section);
    setIsCommandPaletteOpen(false);
    setProfileMenuOpen(false);
  };

  const handleSelectCurriculumLanguage = (langId: CurriculumLanguageId) => {
    setActiveCurriculumLang(langId);
    const targetSection = sectionForCurriculumLang(langId);
    if (targetSection !== activeSection) {
      onSectionChange?.(targetSection);
    }
    setActiveSection(targetSection);
  };

  const handleOpenInTerminal = (payload: TerminalCodePayload) => {
    onMarkTopicCompleted(payload.chapterTitle);
    setTerminalPayload(payload);
    navigateTo('terminal');
  };

  const isCurriculumActive =
    activeSection === 'languages' ||
    activeSection === 'webdev' ||
    activeSection === 'sql';

  const filteredCommands = [
    {
      id: 'home' as NavSectionId,
      title: 'Go to Home',
      category: 'Navigation',
    },
    ...SIDEBAR_NAV_ITEMS.map((item) => ({
      id: item.id,
      title: `${item.index}. ${item.label} — ${item.shortDesc}`,
      category: 'Module',
    })),
    {
      id: 'tutor' as NavSectionId,
      title: 'AI Tutor & Doubts — Quick Doubt Solver & Guided Socratic Mentor',
      category: 'Mentorship',
    },
    {
      id: 'profile' as NavSectionId,
      title: 'Profile Dashboard — Saved Codes & Progress',
      category: 'Account',
    },
    {
      id: 'leaderboard' as NavSectionId,
      title: 'View Student Leaderboard',
      category: 'Cohort',
    },
    ...(isAdmin
      ? [
          {
            id: 'admin' as NavSectionId,
            title: 'Admin Panel — User Directory, Roles & CSV Export',
            category: 'Administration',
          },
        ]
      : []),
  ].filter((cmd) =>
    cmd.title.toLowerCase().includes(commandSearch.trim().toLowerCase())
  );

  return (
    <div className="min-h-screen w-full bg-[#06060b] text-slate-100 flex flex-col relative overflow-x-clip">
      {/* Subtle Obsidian Dark + Violet Ambient Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute -top-44 left-1/2 -translate-x-1/2 w-[920px] h-[440px] rounded-full bg-violet-700/[0.08] blur-[140px]" />
        <div className="absolute top-[28%] right-[-8%] w-[520px] h-[520px] rounded-full bg-purple-600/[0.06] blur-[150px]" />
      </div>

      {/* =================================================================== */}
      {/* SHARED INNER-WORKSPACE TOP BAR (Obsidian Dark Glass + Violet)       */}
      {/* =================================================================== */}
      <header className="sticky top-0 z-30 w-full bg-[#07060f]/90 backdrop-blur-xl border-b border-white/[0.07]">
        <div className="max-w-[1440px] h-16 mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Left: Sleek Dark Glass Back Button + Cleanly Aligned edoc Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (onNavigateBack) {
                  onNavigateBack();
                } else {
                  navigateTo('home');
                }
              }}
              aria-label="Go back to previous page"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-violet-500/15 backdrop-blur-md border border-white/[0.1] hover:border-violet-400/40 text-xs font-medium text-slate-200 hover:text-white transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-violet-300" aria-hidden="true" />
              <span>Back</span>
            </button>

            <span
              className="hidden sm:block h-4 w-px bg-white/[0.1]"
              aria-hidden="true"
            />

            <button
              type="button"
              onClick={() => navigateTo('home')}
              aria-label="EDOC Home"
              className="flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 rounded-lg py-1"
            >
              <InnerEdocWordmark />
            </button>
          </div>

          {/* Center: Primary Inner-Workspace Navigation Links */}
          <nav
            aria-label="Workspace Primary Navigation"
            className="hidden md:flex items-center gap-1 lg:gap-1.5 overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeSection === 'home'
                  ? 'bg-violet-500/20 text-violet-100 border border-violet-400/40 shadow-[0_0_18px_rgba(139,92,246,0.25)]'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              Home
            </button>

            <button
              type="button"
              onClick={() =>
                navigateTo(sectionForCurriculumLang(activeCurriculumLang))
              }
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                isCurriculumActive
                  ? 'bg-violet-500/20 text-violet-100 border border-violet-400/40 shadow-[0_0_18px_rgba(139,92,246,0.25)]'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              Curriculum
            </button>

            <button
              type="button"
              onClick={() => navigateTo('quiz')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeSection === 'quiz'
                  ? 'bg-violet-500/20 text-violet-100 border border-violet-400/40 shadow-[0_0_18px_rgba(139,92,246,0.25)]'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              Quiz &amp; Practice
            </button>

            <button
              type="button"
              onClick={() => navigateTo('dsa')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeSection === 'dsa'
                  ? 'bg-violet-500/20 text-violet-100 border border-violet-400/40 shadow-[0_0_18px_rgba(139,92,246,0.25)]'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              DSA Problems &amp; IDE
            </button>

            <button
              type="button"
              onClick={() => navigateTo('leaderboard')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeSection === 'leaderboard'
                  ? 'bg-violet-500/20 text-violet-100 border border-violet-400/40 shadow-[0_0_18px_rgba(139,92,246,0.25)]'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              Leaderboard
            </button>
          </nav>

          {/* Right: API LIVE Status Chip + ⌘K Commands + User Avatar / Level / XP */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsApiKeyModalOpen(true)}
              aria-label={`Gemini API Key Settings (${hasGeminiKey ? 'Live' : 'Configure'})`}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-mono font-semibold tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                hasGeminiKey
                  ? 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-400/35 text-emerald-300'
                  : 'bg-white/[0.03] hover:bg-violet-500/15 border-white/[0.1] hover:border-violet-400/35 text-slate-300'
              }`}
            >
              <KeyRound className="w-3 h-3 shrink-0" />
              <span>{hasGeminiKey ? 'API LIVE' : 'API KEY'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              aria-label="Open Command Palette"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.09] text-xs font-mono text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="text-violet-300 font-semibold">⌘K</span>
              <span>Commands</span>
            </button>

            {/* User Profile Chip & Dropdown */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                aria-expanded={profileMenuOpen}
                aria-label="Account and Workspace Menu"
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white font-display font-bold text-[11px] flex items-center justify-center shadow-[0_0_16px_rgba(139,92,246,0.4)] shrink-0">
                  {userInitials}
                </span>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-xs font-semibold text-white whitespace-nowrap max-w-[120px] truncate">
                    {user.name}
                  </div>
                  <div className="text-[10px] font-mono text-violet-300 tabular-nums whitespace-nowrap">
                    Lvl {levelInfo.level} · {levelInfo.currentXp.toLocaleString()}{' '}
                    XP
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-2xl bg-[#0d0c18]/98 backdrop-blur-xl border border-white/[0.1] shadow-[0_20px_50px_rgba(0,0,0,0.6)] p-2 space-y-1 z-50"
                >
                  <div className="px-3 py-2 border-b border-white/[0.07]">
                    <div className="text-xs font-semibold text-white truncate">
                      {user.name}
                    </div>
                    <div className="text-[11px] font-mono text-violet-300 tabular-nums">
                      Level {levelInfo.level} ·{' '}
                      {levelInfo.currentXp.toLocaleString()} XP
                    </div>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('profile')}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs text-slate-200 hover:bg-violet-500/15 hover:text-white flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <FolderCode className="w-4 h-4 text-violet-400" />
                    <span>Profile &amp; Saved Codes</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('terminal')}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs text-slate-200 hover:bg-violet-500/15 hover:text-white flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <TerminalIcon className="w-4 h-4 text-violet-400" />
                    <span>Coding Terminal</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('examples')}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs text-slate-200 hover:bg-violet-500/15 hover:text-white flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <FileCode2 className="w-4 h-4 text-violet-400" />
                      <span>Coding Examples</span>
                    </span>
                    {!getCodingExamplesStats().hasAnyExamples ? (
                      <span className="px-1.5 py-0.5 rounded-full bg-violet-500/15 border border-violet-400/35 text-[9px] font-mono text-violet-200">
                        SOON
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {getCodingExamplesStats().totalExamples.toLocaleString()}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigateTo('tutor')}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs text-slate-200 hover:bg-violet-500/15 hover:text-white flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>AI Tutor &amp; Doubts</span>
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateTo('admin')}
                      className="w-full px-3 py-2 rounded-xl text-left text-xs text-amber-200 hover:bg-amber-500/15 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4 text-amber-400" />
                      <span>Admin Panel</span>
                    </button>
                  )}

                  <div className="pt-1 mt-1 border-t border-white/[0.07]">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={onSignOut}
                      className="w-full px-3 py-2 rounded-xl text-left text-xs text-rose-300 hover:bg-rose-500/15 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Compact Mobile Navigation Strip (visible only below md) */}
        <nav
          aria-label="Mobile Workspace Navigation"
          className="md:hidden border-t border-white/[0.06] px-4 py-2 flex items-center gap-1.5 overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'home'
                ? 'bg-violet-500/20 text-violet-100 border border-violet-400/40'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() =>
              navigateTo(sectionForCurriculumLang(activeCurriculumLang))
            }
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              isCurriculumActive
                ? 'bg-violet-500/20 text-violet-100 border border-violet-400/40'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Curriculum
          </button>
          <button
            type="button"
            onClick={() => navigateTo('quiz')}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'quiz'
                ? 'bg-violet-500/20 text-violet-100 border border-violet-400/40'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Quiz &amp; Practice
          </button>
          <button
            type="button"
            onClick={() => navigateTo('dsa')}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'dsa'
                ? 'bg-violet-500/20 text-violet-100 border border-violet-400/40'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            DSA Problems &amp; IDE
          </button>
          <button
            type="button"
            onClick={() => navigateTo('leaderboard')}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              activeSection === 'leaderboard'
                ? 'bg-violet-500/20 text-violet-100 border border-violet-400/40'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Leaderboard
          </button>
        </nav>
      </header>

      {/* =================================================================== */}
      {/* MAIN CONTENT STAGE                                                  */}
      {/* =================================================================== */}
      <main className="relative z-10 flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
        {activeSection === 'languages' ? (
          <ProgrammingLanguagesView
            userId={user.uid}
            activeLanguageId={activeCurriculumLang}
            onSelectLanguage={handleSelectCurriculumLanguage}
            onAwardXp={handleAwardXp}
            onOpenInTerminal={handleOpenInTerminal}
            onCompleteTopic={onMarkTopicCompleted}
          />
        ) : activeSection === 'webdev' ? (
          <WebDevView
            userId={user.uid}
            activeLanguageId={activeCurriculumLang}
            onSelectLanguage={handleSelectCurriculumLanguage}
            onAwardXp={handleAwardXp}
            onOpenInTerminal={handleOpenInTerminal}
            onCompleteTopic={onMarkTopicCompleted}
          />
        ) : activeSection === 'sql' ? (
          <SqlWorkbenchView
            userId={user.uid}
            activeLanguageId={activeCurriculumLang}
            onSelectLanguage={handleSelectCurriculumLanguage}
            onAwardXp={handleAwardXp}
            onOpenInTerminal={handleOpenInTerminal}
            onCompleteTopic={onMarkTopicCompleted}
          />
        ) : activeSection === 'terminal' ? (
          <TerminalSandboxView
            userId={user.uid}
            userName={user.name}
            incomingPayload={terminalPayload}
            onOpenApiKeyModal={() => setIsApiKeyModalOpen(true)}
            onOpenSavedCodes={() => navigateTo('profile')}
          />
        ) : activeSection === 'quiz' ? (
          <QuizPracticeView
            onAwardXp={handleAwardXp}
            completedTopics={user.completedTopics}
            onCompleteTopic={onMarkTopicCompleted}
            onOpenApiKeyModal={() => setIsApiKeyModalOpen(true)}
          />
        ) : activeSection === 'dsa' ? (
          <DsaProblemsView
            solvedDsaIds={user.solvedDsaIds}
            onSolveProblem={handleSolveDsaProblem}
            onOpenInTerminal={handleOpenInTerminal}
            onOpenApiKeyModal={() => setIsApiKeyModalOpen(true)}
          />
        ) : activeSection === 'examples' ? (
          <CodingExamplesView
            onExploreCurriculum={handleSelectCurriculumLanguage}
            onOpenTerminal={() => navigateTo('terminal')}
            onOpenInTerminal={handleOpenInTerminal}
          />
        ) : activeSection === 'tutor' ? (
          <AiTutorView
            userName={user.name}
            userEmail={user.email}
            onOpenInTerminal={handleOpenInTerminal}
            onOpenApiKeyModal={() => setIsApiKeyModalOpen(true)}
          />
        ) : activeSection === 'admin' ? (
          <AdminPanelView
            userRole={user.role}
            onReturnHome={() => navigateTo('home')}
          />
        ) : activeSection === 'profile' ? (
          <ProfileDashboardView
            currentUser={user}
            currentUserXp={levelInfo.currentXp}
            currentUserLevel={levelInfo.level}
            initialTab="saved-codes"
            onOpenInTerminal={handleOpenInTerminal}
            onNavigateTerminal={() => navigateTo('terminal')}
          />
        ) : activeSection === 'leaderboard' ? (
          <ProfileDashboardView
            currentUser={user}
            currentUserXp={levelInfo.currentXp}
            currentUserLevel={levelInfo.level}
            initialTab="leaderboard"
            onOpenInTerminal={handleOpenInTerminal}
            onNavigateTerminal={() => navigateTo('terminal')}
          />
        ) : (
          <ProgrammingLanguagesView
            userId={user.uid}
            activeLanguageId={activeCurriculumLang}
            onSelectLanguage={handleSelectCurriculumLanguage}
            onAwardXp={handleAwardXp}
            onOpenInTerminal={handleOpenInTerminal}
            onCompleteTopic={onMarkTopicCompleted}
          />
        )}
      </main>

      {/* =================================================================== */}
      {/* COMPACT OBSIDIAN DARK FOOTER WITH LEGAL LINKS                       */}
      {/* =================================================================== */}
      <footer className="relative z-10 mt-auto border-t border-white/[0.07] bg-[#05050a]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div className="font-mono text-[11px] text-slate-500">
            EDOC Learning Kernel · Browser &amp; Cloud Runtimes Ready
          </div>

          <nav
            aria-label="Legal and Support Links"
            className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-slate-400"
          >
            {PUBLIC_LEGAL_ROUTES.map((route, idx) => (
              <React.Fragment key={route.path}>
                {idx > 0 && (
                  <span className="text-slate-700" aria-hidden="true">
                    ·
                  </span>
                )}
                <a
                  href={route.path}
                  onClick={(e) => {
                    if (
                      e.metaKey ||
                      e.ctrlKey ||
                      e.shiftKey ||
                      e.altKey ||
                      e.button !== 0
                    ) {
                      return;
                    }
                    e.preventDefault();
                    navigateToPath(route.path);
                  }}
                  className="hover:text-violet-300 transition-colors whitespace-nowrap"
                >
                  {route.shortLabel}
                </a>
              </React.Fragment>
            ))}
          </nav>

          <div className="font-mono text-[11px] text-slate-500">
            © 2026 edoc platform
          </div>
        </div>
      </footer>

      {/* Floating XP Reward Notification Toast */}
      {xpBanner && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#100e20] border border-violet-400/45 shadow-[0_8px_30px_rgba(139,92,246,0.3)] text-xs font-mono text-violet-200"
        >
          <Sparkles className="w-4 h-4 text-violet-400 shrink-0" />
          <span>{xpBanner}</span>
        </div>
      )}

      {/* =================================================================== */}
      {/* QUICK COMMAND PALETTE MODAL (⌘K)                                    */}
      {/* =================================================================== */}
      {isCommandPaletteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick Command Palette"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-24 px-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#0c0b16] border border-violet-400/35 shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center gap-3">
              <Command className="w-4 h-4 text-violet-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={commandSearch}
                onChange={(e) => setCommandSearch(e.target.value)}
                placeholder="Jump to module (Curriculum, SQL, Terminal, DSA, Quiz...)"
                className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
              />
              <button
                type="button"
                onClick={() => setIsCommandPaletteOpen(false)}
                aria-label="Close Quick Commands"
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2 max-h-72 overflow-y-auto divide-y divide-white/[0.05]">
              {filteredCommands.map((cmd) => (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => navigateTo(cmd.id)}
                  className="w-full px-3.5 py-2.5 rounded-xl hover:bg-violet-500/15 text-left flex items-center justify-between text-xs transition-colors cursor-pointer"
                >
                  <span className="text-slate-200 font-medium">{cmd.title}</span>
                  <span className="font-mono text-[10px] text-violet-300">
                    {cmd.category}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* KEYMAPS MODAL (?)                                                   */}
      {/* =================================================================== */}
      {isKeymapsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Workspace Keyboard Shortcuts"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center px-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#0c0b16] border border-white/[0.1] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
                <Keyboard className="w-4 h-4 text-violet-400" />
                <span>Workspace Keymaps</span>
              </div>
              <button
                type="button"
                onClick={() => setIsKeymapsOpen(false)}
                aria-label="Close Keymaps Modal"
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs font-mono">
              <div className="flex items-center justify-between py-1.5 border-b border-white/[0.06]">
                <span className="text-slate-300">Open Quick Commands</span>
                <kbd className="px-2 py-0.5 rounded bg-[#07060f] border border-white/[0.1] text-violet-300">
                  ⌘ K / Ctrl+K
                </kbd>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-white/[0.06]">
                <span className="text-slate-300">Execute DSA Test Suite</span>
                <kbd className="px-2 py-0.5 rounded bg-[#07060f] border border-white/[0.1] text-violet-300">
                  ↵ Enter
                </kbd>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-300">Close Active Dialog</span>
                <kbd className="px-2 py-0.5 rounded bg-[#07060f] border border-white/[0.1] text-violet-300">
                  Esc
                </kbd>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* GLOBAL BYOK GEMINI API KEY SETTINGS MODAL                           */}
      {/* =================================================================== */}
      <ApiKeySettingsModal
        isOpen={isApiKeyModalOpen}
        onClose={() => setIsApiKeyModalOpen(false)}
      />
    </div>
  );
};
