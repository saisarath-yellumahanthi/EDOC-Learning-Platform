import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Code2,
  Cpu,
  Database,
  FileCode2,
  FolderCode,
  Globe,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  Terminal as TerminalIcon,
  Trophy,
  User,
  X,
} from 'lucide-react';
import type { AuthenticatedUser } from './AuthScreen';
import {
  SIDEBAR_NAV_ITEMS,
  calculateLevelFromXp,
  type NavSectionId,
} from '../utils/edocLogic';
import {
  PROGRAMMING_LANGUAGE_IDS,
  WEB_LANGUAGE_IDS,
} from '../data/curriculum';
import { QUIZ_BANK_TRACKS } from '../utils/quizBank';
import { DSA_300_PROBLEMS, DSA_CATEGORIES } from '../utils/dsaAndTerminalLogic';
import { PUBLIC_LEGAL_ROUTES, navigateToPath } from '../utils/publicRoutes';
import { isAdminRole } from '../utils/adminLogic';
import { getCodingExamplesStats } from '../data/codingExamples';

interface EdocHomePageProps {
  user: AuthenticatedUser | null;
  onSelectModule: (section: NavSectionId) => void;
  onOpenAuth: (mode: 'signin' | 'signup') => void;
  onSignOut: () => void;
}

const TOP_NAV_ITEMS: { id: NavSectionId; label: string }[] = [
  { id: 'languages', label: 'LANGUAGES' },
  { id: 'webdev', label: 'WEB' },
  { id: 'sql', label: 'SQL' },
  { id: 'terminal', label: 'TERMINAL' },
  { id: 'quiz', label: 'QUIZ' },
  { id: 'dsa', label: 'DSA' },
  { id: 'examples', label: 'EXAMPLES' },
];

const DRAWER_MODULE_ICONS: Record<NavSectionId, React.ReactNode> = {
  home: <Home className="w-4 h-4" />,
  languages: <Code2 className="w-4 h-4" />,
  webdev: <Globe className="w-4 h-4" />,
  sql: <Database className="w-4 h-4" />,
  terminal: <TerminalIcon className="w-4 h-4" />,
  quiz: <HelpCircle className="w-4 h-4" />,
  dsa: <Cpu className="w-4 h-4" />,
  examples: <FileCode2 className="w-4 h-4" />,
  tutor: <Sparkles className="w-4 h-4" />,
  profile: <User className="w-4 h-4" />,
  leaderboard: <Trophy className="w-4 h-4" />,
  admin: <ShieldCheck className="w-4 h-4" />,
};

const EdocWordmark: React.FC = () => (
  <span className="inline-flex items-center font-display font-extrabold text-[22px] tracking-[0.06em] text-white leading-none select-none whitespace-nowrap shrink-0">
    <span>ED</span>
    <svg
      viewBox="0 0 24 24"
      className="w-[19px] h-[19px] mx-[1px] shrink-0"
      aria-label="O"
      role="img"
    >
      <defs>
        <linearGradient
          id="edoc-o-ring-gradient"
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
        stroke="url(#edoc-o-ring-gradient)"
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
    <span>C</span>
  </span>
);

export const EdocHomePage: React.FC<EdocHomePageProps> = ({
  user,
  onSelectModule,
  onOpenAuth,
  onSignOut,
}) => {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const levelInfo = useMemo(
    () => (user ? calculateLevelFromXp(user.xp) : null),
    [user]
  );

  const totalQuizQuestions = useMemo(
    () =>
      QUIZ_BANK_TRACKS.reduce(
        (sum, track) => sum + (track.totalQuestions || 0),
        0
      ),
    []
  );

  const userInitials = useMemo(() => {
    if (!user?.name) return 'ED';
    return (
      user.name
        .trim()
        .split(/\s+/)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase() || 'ED'
    );
  }, [user?.name]);

  const isAdmin = user ? isAdminRole(user.role) : false;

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
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [profileMenuOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [drawerOpen]);

  const handleDrawerSelectModule = (section: NavSectionId) => {
    setDrawerOpen(false);
    if (section === 'home') {
      navigateToPath('/');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    onSelectModule(section);
  };

  const handleLegalLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    path: string
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    navigateToPath(path);
  };

  const codingExamplesStats = useMemo(() => getCodingExamplesStats(), []);

  const moduleCards: {
    index: string;
    id: NavSectionId;
    title: string;
    subtitle: string;
    meta: string;
    icon: React.ReactNode;
    preview: React.ReactNode;
  }[] = [
    {
      index: '01',
      id: 'languages',
      title: 'Programming Languages',
      subtitle: 'Structured academic lessons from C memory models to Python.',
      meta: `${PROGRAMMING_LANGUAGE_IDS.length} tracks · 180 lessons`,
      icon: <Code2 className="w-4 h-4" aria-hidden="true" />,
      preview: (
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { name: 'Python', dot: 'bg-sky-400' },
            { name: 'C++', dot: 'bg-violet-400' },
            { name: 'Java', dot: 'bg-amber-400' },
            { name: 'C', dot: 'bg-cyan-400' },
          ].map((lang) => (
            <div
              key={lang.name}
              className="flex items-center gap-1.5 rounded-md bg-white/[0.03] border border-white/[0.06] px-2 py-1 text-[11px] font-mono text-slate-200"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${lang.dot} shrink-0`}
                aria-hidden="true"
              />
              <span className="truncate">{lang.name}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      index: '02',
      id: 'webdev',
      title: 'Web Development',
      subtitle: 'Semantic HTML5, modern CSS layout systems, and ES2023 JS.',
      meta: `${WEB_LANGUAGE_IDS.length} tracks · 92 lessons`,
      icon: <Globe className="w-4 h-4" aria-hidden="true" />,
      preview: (
        <div className="font-mono text-[10.5px] leading-[1.55] text-slate-300 space-y-0.5">
          <div className="truncate">
            <span className="text-violet-300">&lt;section</span>{' '}
            <span className="text-sky-300">class</span>=
            <span className="text-emerald-300">&quot;grid&quot;</span>
            <span className="text-violet-300">&gt;</span>
          </div>
          <div className="truncate pl-2">
            <span className="text-slate-400">.card</span> {'{'}{' '}
            <span className="text-cyan-300">display</span>: flex; {'}'}
          </div>
          <div className="truncate pl-2">
            <span className="text-violet-300">const</span> ui ={' '}
            <span className="text-sky-300">render</span>();
          </div>
        </div>
      ),
    },
    {
      index: '03',
      id: 'sql',
      title: 'SQL Practice',
      subtitle: 'Relational schemas, joins, indexing, and live SQLite queries.',
      meta: '16 units · 37 lessons',
      icon: <Database className="w-4 h-4" aria-hidden="true" />,
      preview: (
        <div className="font-mono text-[10.5px] leading-[1.55] text-slate-300 space-y-0.5">
          <div className="truncate">
            <span className="text-violet-300 font-semibold">SELECT</span> name,
            xp
          </div>
          <div className="truncate">
            <span className="text-violet-300 font-semibold">FROM</span>{' '}
            <span className="text-cyan-300">students</span>
          </div>
          <div className="truncate">
            <span className="text-violet-300 font-semibold">ORDER BY</span> xp{' '}
            <span className="text-amber-300">DESC</span>;
          </div>
        </div>
      ),
    },
    {
      index: '04',
      id: 'terminal',
      title: 'Terminal',
      subtitle: 'Interactive browser Python, compiled C/C++/Java, and SQL REPL.',
      meta: '6 runtimes · Live REPL',
      icon: <TerminalIcon className="w-4 h-4" aria-hidden="true" />,
      preview: (
        <div className="font-mono text-[10.5px] leading-[1.6] space-y-1">
          <div className="truncate text-slate-300">
            <span className="text-violet-400">$</span> python main.py
          </div>
          <div className="truncate text-emerald-300">Hello, EDOC!</div>
          <div className="flex items-center gap-1 text-slate-500">
            <span className="text-violet-400">$</span>
            <span className="inline-block w-1.5 h-3 bg-violet-400/80 rounded-[1px]" />
          </div>
        </div>
      ),
    },
    {
      index: '05',
      id: 'quiz',
      title: 'Quiz & Practice',
      subtitle: 'Timed topic drills with instant explanations across all tracks.',
      meta: `${QUIZ_BANK_TRACKS.length} tracks · ${totalQuizQuestions.toLocaleString()} questions`,
      icon: <HelpCircle className="w-4 h-4" aria-hidden="true" />,
      preview: (
        <div className="space-y-1.5 text-[10.5px] font-mono">
          <div className="truncate text-slate-400">
            BST lookup complexity?
          </div>
          <div className="flex items-center justify-between rounded-md bg-violet-500/15 border border-violet-400/40 px-2 py-1 text-violet-100">
            <span>B. O(log n)</span>
            <span className="text-emerald-300 font-semibold">✓</span>
          </div>
          <div className="rounded-md bg-white/[0.02] border border-white/[0.06] px-2 py-0.5 text-slate-500 truncate">
            C. O(n log n)
          </div>
        </div>
      ),
    },
    {
      index: '06',
      id: 'dsa',
      title: 'DSA Problems',
      subtitle: 'Algorithmic problem bank with Monaco IDE and test runner.',
      meta: `${DSA_300_PROBLEMS.length} problems · ${DSA_CATEGORIES.length} topics`,
      icon: <Cpu className="w-4 h-4" aria-hidden="true" />,
      preview: (
        <div className="h-full flex flex-col justify-between">
          <div className="flex items-end justify-between gap-1.5 h-11 px-1 pt-1">
            {[
              'h-[34%]',
              'h-[52%]',
              'h-[44%]',
              'h-[68%]',
              'h-[86%]',
              'h-[62%]',
              'h-[95%]',
            ].map((heightClass, idx) => (
              <div
                key={idx}
                className={`flex-1 rounded-t-sm bg-gradient-to-t from-violet-600/75 via-violet-400/85 to-cyan-300/90 shadow-[0_0_12px_rgba(139,92,246,0.4)] ${heightClass}`}
              />
            ))}
          </div>
          <div className="flex items-center justify-between text-[9.5px] font-mono text-slate-500 tabular-nums pt-1 border-t border-white/[0.05]">
            <span>O(1)</span>
            <span className="text-violet-300/90">O(log n)</span>
            <span>O(n)</span>
          </div>
        </div>
      ),
    },
    {
      index: '07',
      id: 'examples',
      title: 'Coding Examples',
      subtitle: 'Organized by language, unit & subtopic',
      meta: codingExamplesStats.hasAnyExamples
        ? `${codingExamplesStats.populatedLanguagesCount} ${
            codingExamplesStats.populatedLanguagesCount === 1
              ? 'language'
              : 'languages'
          } · ${codingExamplesStats.totalExamples.toLocaleString()} ${
            codingExamplesStats.totalExamples === 1 ? 'example' : 'examples'
          }`
        : 'Coming soon',
      icon: <FileCode2 className="w-4 h-4" aria-hidden="true" />,
      preview: (
        <div className="space-y-1.5 font-mono text-[10px]">
          <div className="flex items-center justify-between rounded-md bg-white/[0.03] border border-white/[0.06] px-2 py-1 text-slate-300">
            <span className="text-violet-300">UNIT-I</span>
            <span className="text-slate-400">Subtopics → Run</span>
          </div>
          <div className="grid grid-cols-4 gap-1 text-center text-[9.5px] text-slate-400">
            {['C', 'C++', 'Java', 'Py'].map((track) => (
              <span
                key={track}
                className="rounded bg-white/[0.03] border border-white/[0.06] py-0.5 text-slate-300"
              >
                {track}
              </span>
            ))}
          </div>
        </div>
      ),
    },
  ];

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#06060b] text-slate-100 relative flex flex-col selection:bg-violet-500/30 selection:text-violet-100">
      {/* Obsidian Canvas & Luminous Vertical Violet/Lavender Light Beam */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden"
        aria-hidden="true"
      >
        {/* Base deep obsidian tone shift */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#06060b_0%,#0a0914_56%,#06060b_100%)]" />
        {/* Soft ambient violet/lavender aura behind right-center hero and cards */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_44%_78%_at_64%_32%,rgba(139,92,246,0.22)_0%,rgba(109,40,217,0.12)_40%,rgba(10,9,20,0)_76%)]" />
        {/* Vertical luminous lavender light beam sweeping smoothly down right-center */}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,transparent_42%,rgba(167,139,250,0.05)_52%,rgba(196,181,253,0.17)_60%,rgba(139,92,246,0.24)_65%,rgba(167,139,250,0.08)_74%,transparent_88%)] [mask-image:linear-gradient(180deg,rgba(0,0,0,0.92)_0%,black_42%,rgba(0,0,0,0.72)_80%,transparent_100%)]" />
        {/* Focused soft highlight behind the 6-card showcase for glass rim-lighting */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_56%_38%_at_56%_76%,rgba(139,92,246,0.17)_0%,rgba(91,33,182,0.07)_48%,transparent_82%)]" />
        {/* Subtle cyan accent breath near top-left edge */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_30%_28%_at_12%_12%,rgba(56,189,248,0.06)_0%,transparent_72%)]" />
      </div>

      {/* ================================================================= */}
      {/* TOP NAVIGATION BAR (AUTH-AWARE)                                   */}
      {/* ================================================================= */}
      <header className="sticky top-0 z-30 w-full border-b border-white/[0.06] bg-[#06060b]/78 backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 h-16 flex items-center justify-between gap-6">
          {/* Left: Sidebar Toggle Button + Crisp EDOC wordmark with cyan/violet O ring */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation drawer"
              aria-expanded={drawerOpen}
              className="p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] text-slate-300 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => navigateToPath('/')}
              aria-label="EDOC Home"
              className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 rounded-lg py-1"
            >
              <EdocWordmark />
            </button>
          </div>

          {/* Center: Minimal Uppercase Navigation Links */}
          <nav
            aria-label="Primary EDOC Modules"
            className="hidden lg:flex items-center gap-5 xl:gap-7"
          >
            {TOP_NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectModule(item.id)}
                className="text-[11px] font-medium tracking-[0.16em] text-slate-400 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 focus-visible:outline-none focus-visible:text-violet-200"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right: Auth-Aware Controls */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {!user ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signin')}
                  className="px-4 py-2 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.12] text-[11px] font-semibold tracking-[0.1em] text-slate-200 hover:text-white transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
                >
                  SIGN IN
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="px-4 sm:px-5 py-2 rounded-full bg-gradient-to-r from-[#7c3aed] via-[#8b5cf6] to-[#a78bfa] hover:from-[#8b5cf6] hover:to-[#c4b5fd] text-white text-[11px] font-semibold tracking-[0.1em] shadow-[0_0_24px_rgba(139,92,246,0.45),inset_0_1px_0_rgba(255,255,255,0.22)] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                >
                  GET STARTED
                </button>
              </>
            ) : (
              <div className="relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.11] hover:border-violet-400/40 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
                >
                  <span className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-400 via-purple-500 to-cyan-400 text-[#06060b] font-display font-bold text-[11px] flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(139,92,246,0.4)]">
                    {userInitials}
                  </span>
                  <span className="hidden sm:flex flex-col items-start text-left leading-tight">
                    <span className="text-xs font-semibold text-white max-w-[130px] truncate">
                      {user.name}
                    </span>
                    {levelInfo && (
                      <span className="text-[10px] font-mono text-violet-300 tabular-nums">
                        Lvl {levelInfo.level} ·{' '}
                        {levelInfo.currentXp.toLocaleString()} XP
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                      profileMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Account and Workspace Menu"
                    className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#0d0c18]/95 backdrop-blur-xl border border-white/[0.1] shadow-[0_24px_60px_rgba(0,0,0,0.75)] py-1.5 z-50"
                  >
                    <div className="px-3.5 py-2 border-b border-white/[0.07]">
                      <div className="text-xs font-semibold text-white truncate">
                        {user.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {user.email}
                      </div>
                    </div>

                    <div className="p-1.5 space-y-0.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onSelectModule('profile');
                        }}
                        className="w-full px-3 py-2 rounded-xl text-left text-xs text-slate-200 hover:bg-white/[0.06] hover:text-white flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <FolderCode className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                        <span>Profile &amp; Saved Codes</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onSelectModule('tutor');
                        }}
                        className="w-full px-3 py-2 rounded-xl text-left text-xs text-slate-200 hover:bg-white/[0.06] hover:text-white flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>AI Tutor &amp; Doubts</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onSelectModule('leaderboard');
                        }}
                        className="w-full px-3 py-2 rounded-xl text-left text-xs text-slate-200 hover:bg-white/[0.06] hover:text-white flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Trophy className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        <span>Leaderboard</span>
                      </button>

                      {isAdmin && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            onSelectModule('admin');
                          }}
                          className="w-full px-3 py-2 rounded-xl text-left text-xs text-amber-200 hover:bg-amber-500/10 flex items-center gap-2.5 transition-colors cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>Admin Panel</span>
                        </button>
                      )}
                    </div>

                    <div className="p-1.5 border-t border-white/[0.07]">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onSignOut();
                        }}
                        className="w-full px-3 py-2 rounded-xl text-left text-xs text-rose-300 hover:bg-rose-500/10 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5 shrink-0" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Mobile Module Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileNavOpen}
              className="lg:hidden p-2 rounded-full bg-white/[0.04] border border-white/[0.1] text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              {mobileNavOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation Links */}
        {mobileNavOpen && (
          <nav
            aria-label="Mobile EDOC Modules"
            className="lg:hidden border-t border-white/[0.06] bg-[#080712]/95 backdrop-blur-xl px-5 py-3 grid grid-cols-2 sm:grid-cols-3 gap-2"
          >
            {TOP_NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onSelectModule(item.id);
                }}
                className="px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] text-[11px] font-medium tracking-[0.14em] text-slate-300 hover:text-white text-left transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* ================================================================= */}
      {/* EXPANDING LEFT NAVIGATION DRAWER (HOME PAGE ONLY)                 */}
      {/* ================================================================= */}
      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs"
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="EDOC Navigation Drawer"
        className={`fixed inset-y-0 left-0 z-50 w-[272px] bg-[#090814] border-r border-white/[0.08] flex flex-col justify-between transition-transform duration-200 ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="overflow-y-auto">
          <div className="h-16 px-5 border-b border-white/[0.07] flex items-center justify-between">
            <button
              type="button"
              onClick={() => handleDrawerSelectModule('home')}
              aria-label="EDOC Home"
              className="flex items-center cursor-pointer"
            >
              <EdocWordmark />
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation drawer"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 space-y-4">
            <div>
              <button
                type="button"
                onClick={() => handleDrawerSelectModule('home')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-violet-500/20 text-violet-100 border border-violet-400/40 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Home className="w-4 h-4 text-violet-300" />
                  <span>EDOC Home</span>
                </span>
              </button>
            </div>

            <div>
              <div className="px-3 pb-2 text-[10px] font-mono font-semibold text-slate-500 tracking-wider uppercase">
                CURRICULUM &amp; TOOLS (7)
              </div>
              <nav className="space-y-1" aria-label="Curriculum and Tools">
                {SIDEBAR_NAV_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleDrawerSelectModule(item.id)}
                    className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/[0.04] border border-transparent hover:border-white/[0.07] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <span className="text-violet-400/85">
                        {DRAWER_MODULE_ICONS[item.id]}
                      </span>
                      <span className="truncate">
                        {item.index}. {item.label}
                      </span>
                    </span>
                    {item.id === 'examples' &&
                    !codingExamplesStats.hasAnyExamples ? (
                      <span className="px-1.5 py-0.5 rounded-full bg-violet-500/15 border border-violet-400/35 font-mono text-[9px] font-semibold tracking-wider text-violet-200 uppercase shrink-0">
                        SOON
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] text-slate-500 tabular-nums shrink-0">
                        0{item.index}
                      </span>
                    )}
                  </button>
                ))}
              </nav>
            </div>

            <div className="pt-3 border-t border-white/[0.07] space-y-1">
              <div className="px-3 pb-1.5 text-[10px] font-mono font-semibold text-slate-500 tracking-wider uppercase">
                RESOURCES &amp; COMMUNITY
              </div>

              <button
                type="button"
                onClick={() => handleDrawerSelectModule('tutor')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/[0.04] border border-transparent transition-all cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>AI Tutor &amp; Doubts</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleDrawerSelectModule('leaderboard')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/[0.04] border border-transparent transition-all cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Trophy className="w-4 h-4 text-violet-400" />
                  <span>Leaderboard</span>
                </span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleDrawerSelectModule('admin')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold text-amber-200 hover:bg-amber-500/15 border border-transparent transition-all cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-amber-400" />
                    <span>Admin Panel</span>
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-white/[0.07] space-y-2.5 bg-[#06060b]/80">
          {user && levelInfo ? (
            <>
              <button
                type="button"
                onClick={() => handleDrawerSelectModule('profile')}
                className="w-full text-left rounded-xl p-2.5 hover:bg-white/[0.05] transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white truncate">
                    {user.name}
                  </span>
                  <span className="font-mono text-violet-300 tabular-nums">
                    Lvl {levelInfo.level}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                  <span>{levelInfo.currentXp.toLocaleString()} XP</span>
                  <span className="inline-flex items-center gap-1 text-violet-300">
                    <FolderCode className="w-3 h-3" />
                    <span>Saved Codes</span>
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onSignOut();
                }}
                className="w-full py-2 px-3 rounded-xl bg-white/[0.03] hover:bg-rose-950/40 text-slate-400 hover:text-rose-300 border border-white/[0.08] hover:border-rose-500/30 text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenAuth('signin');
                }}
                className="w-full py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenAuth('signup');
                }}
                className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#7c3aed] via-[#8b5cf6] to-[#a78bfa] hover:from-[#8b5cf6] hover:to-[#c4b5fd] text-xs font-semibold text-white transition-all cursor-pointer"
              >
                Get Started
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ================================================================= */}
      {/* MAIN HERO & SIX MODULE SHOWCASE CARDS                             */}
      {/* ================================================================= */}
      <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 pt-10 sm:pt-14 lg:pt-16 pb-12 sm:pb-16 flex flex-col justify-between gap-12 lg:gap-14">
        {/* Hero Section */}
        <section
          aria-label="EDOC Platform Overview"
          className="max-w-3xl space-y-5"
        >
          <h1 className="font-display font-bold text-[2.5rem] sm:text-[3.5rem] lg:text-[4rem] xl:text-[4.5rem] leading-[1.04] tracking-[-0.035em] text-balance">
            <span className="block text-white">Learn to code.</span>
            <span className="block bg-gradient-to-r from-[#f3effe] via-[#d8c7fd] to-[#a78bfa] bg-clip-text text-transparent">
              Without the noise.
            </span>
          </h1>

          <p className="max-w-xl text-sm sm:text-base lg:text-[17px] text-slate-300/85 leading-relaxed">
            Interactive lessons, a live terminal, quizzes and DSA practice, all
            together in one calm workspace.
          </p>

          <div className="pt-2 space-y-3">
            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onSelectModule('languages')}
                className="px-6 py-3 rounded-full bg-gradient-to-r from-[#7c3aed] via-[#8b5cf6] to-[#a78bfa] hover:from-[#8b5cf6] hover:to-[#c4b5fd] text-white font-display font-semibold text-sm inline-flex items-center gap-2 shadow-[0_0_32px_rgba(139,92,246,0.48),inset_0_1px_0_rgba(255,255,255,0.24)] transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
              >
                <span>Start Learning</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onSelectModule('terminal')}
                className="px-6 py-3 rounded-full bg-white/[0.04] hover:bg-white/[0.09] backdrop-blur-md border border-white/[0.13] hover:border-violet-400/45 text-slate-100 font-display font-semibold text-sm inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
              >
                <TerminalIcon
                  className="w-4 h-4 text-violet-300"
                  aria-hidden="true"
                />
                <span>Open Terminal</span>
              </button>

              {user && (
                <button
                  type="button"
                  onClick={() => onSelectModule('profile')}
                  className="px-4 py-3 rounded-full text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <User className="w-3.5 h-3.5 text-violet-300" aria-hidden="true" />
                  <span>My Saved Codes</span>
                </button>
              )}
            </div>

            <p className="text-xs text-slate-400/85">
              Run code in your browser. No setup needed.
            </p>
          </div>
        </section>

        {/* Seven Numbered Frosted-Glass Module Showcase Cards (01 to 07) */}
        <section aria-label="EDOC Workspace Modules">
          <div className="flex flex-wrap justify-center gap-4">
            {moduleCards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectModule(card.id)}
                className="group relative text-left w-full sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)] xl:w-[calc((100%-3rem)/4)] rounded-2xl bg-[#0d0c18]/74 hover:bg-[#131124]/88 backdrop-blur-xl border border-white/[0.09] hover:border-violet-400/45 shadow-[0_18px_50px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.06)] hover:shadow-[0_22px_58px_rgba(124,58,237,0.22),inset_0_1px_0_rgba(196,181,253,0.22)] p-5 flex flex-col justify-between gap-4 transition-all duration-200 cursor-pointer overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70"
              >
                {/* Luminous top-edge rim highlight */}
                <span
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/45 to-transparent opacity-60 group-hover:opacity-100 transition-opacity"
                  aria-hidden="true"
                />

                {/* Top Header: Icon Badge + Index */}
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.09] group-hover:border-violet-400/40 group-hover:bg-violet-500/10 text-violet-300 group-hover:text-violet-200 flex items-center justify-center transition-colors shrink-0">
                      {card.icon}
                    </span>
                    <span className="font-mono text-xs text-slate-500 group-hover:text-violet-300/90 tabular-nums transition-colors">
                      {card.index}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display font-semibold text-base text-white group-hover:text-violet-100 transition-colors leading-snug">
                      {card.title}
                    </h2>
                    <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                      {card.subtitle}
                    </p>
                  </div>
                </div>

                {/* Compact Dark Mini-Preview Graphic */}
                <div className="w-full rounded-xl bg-[#06060d]/92 border border-white/[0.06] group-hover:border-violet-400/20 p-3 h-[88px] flex flex-col justify-center overflow-hidden transition-colors">
                  {card.preview}
                </div>

                {/* Bottom Metadata Line + Circular Arrow Action Button */}
                <div className="pt-1 flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-mono tabular-nums truncate ${
                      card.id === 'examples'
                        ? 'text-violet-300/90'
                        : 'text-slate-400'
                    }`}
                  >
                    {card.meta}
                  </span>
                  <span
                    className="w-8 h-8 rounded-full bg-white/[0.04] group-hover:bg-violet-500/20 border border-white/[0.1] group-hover:border-violet-400/55 text-slate-300 group-hover:text-violet-100 flex items-center justify-center shrink-0 transition-all group-hover:translate-x-0.5"
                    aria-hidden="true"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>

      {/* ================================================================= */}
      {/* MANDATORY COMPLIANCE FOOTER                                       */}
      {/* ================================================================= */}
      <footer className="relative z-10 mt-auto border-t border-white/[0.06] bg-[#05050a]/78 backdrop-blur-md px-5 sm:px-8 lg:px-10 py-4">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div className="font-mono text-[11px] text-slate-500">
            © 2026 EDOC Learning Platform
          </div>
          <nav
            aria-label="Legal and Compliance Links"
            className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[11px] text-slate-400"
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
                  onClick={(e) => handleLegalLinkClick(e, route.path)}
                  className="hover:text-violet-200 transition-colors whitespace-nowrap"
                >
                  {route.shortLabel}
                </a>
              </React.Fragment>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
};
