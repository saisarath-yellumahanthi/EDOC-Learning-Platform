import React, { useState, useEffect, useRef, useCallback } from 'react';
import Editor from '@monaco-editor/react';
import {
  Play,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Terminal as TerminalIcon,
  Database,
  Code2,
  Globe,
  HelpCircle,
  Cpu,
  Trophy,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Layers,
  FileCode2,
  Clock,
  Flame,
  Zap,
  Sparkles,
  Lightbulb,
  BarChart3,
  Search,
  Send,
  Bug,
  Loader2,
  Save,
  AlertTriangle,
  Crosshair,
  FolderCode,
  X,
  Trash2,
  Plus,
  Activity,
  Check,
  Keyboard,
  Cloud,
  RefreshCw,
} from 'lucide-react';
import {
  SQL_DATABASE,
  UserProfile,
  calculateLevelFromXp,
  executeSqlQuery,
  executeTerminalCommand,
} from '../utils/edocLogic';
import { DsaConceptGuides } from './DsaConceptGuides';
import { InteractiveTerminalPanel } from './InteractiveTerminalPanel';
import { SaveCodeModal } from './SaveCodeModal';
import {
  type SavedCodeRecord,
  getSavedLanguageFilename,
  getSavedLanguageLabel,
  normalizeSavedLanguage,
} from '../utils/savedCodesHelpers';
import { fetchUserSavedCodes, deleteSavedCode } from '../lib/savedCodes';
import {
  TerminalEntry,
  ParsedCodeError,
  InteractiveRunState,
  createInteractiveRunState,
  advanceInteractiveRunState,
  stripEchoedPromptsFromStdout,
  parseExecutionError,
} from '../utils/interactiveTerminalLogic';
import {
  hasUserGeminiKey,
  generateByokContent,
  ByokGeminiError,
  classifyByokError,
  GEMINI_BYOK_MODEL,
  type ByokErrorInfo,
} from '../lib/geminiByok';
import {
  MissingKeyPrompt,
  ByokErrorBanner,
} from './ApiKeySettingsModal';
import { AcademicCurriculumReader } from './AcademicCurriculumReader';
import {
  CURRICULUM_LANGUAGES,
  PROGRAMMING_LANGUAGE_IDS,
  WEB_LANGUAGE_IDS,
  isCurriculumAvailable,
  type CurriculumLanguageId,
} from '../data/curriculum';
import {
  QUIZ_BANK_TRACKS,
  getQuizTrackById,
  filterQuizQuestionsByDifficulty,
  getUniqueTopicsForQuestions,
  calculateQuizScoreBreakdown,
  type QuizDifficulty,
} from '../utils/quizBank';
import { XP_REWARDS } from '../utils/xpRewards';
import {
  DSA_300_PROBLEMS,
  DSA_CATEGORIES,
  DsaCatalogProblem,
  DsaLanguageKey,
  TerminalLanguageKey,
  filterDsa300Problems,
  TERMINAL_STARTER_CODE,
  runDsaProblemTests,
  DsaSubmissionResult,
  executeSqlJsQuery,
  SqlJsQueryResult,
  resetSqlJsDatabase,
} from '../utils/dsaAndTerminalLogic';
import {
  ensureDsaStarterDraftMigration,
  getDsaReferenceSolution,
  getDsaStarterCode,
} from '../utils/dsaStarterCode';
import {
  PYODIDE_ENGINE_LABEL,
  isPyodideLoaded,
  runPythonWithPyodide,
} from '../lib/pyodideRunner';
import { executeCompiledCode } from '../lib/codeRunner';
import {
  CompiledExecutionLanguage,
  RUN_COOLDOWN_MS,
  WANDBOX_ENGINE_LABEL,
} from '../utils/codeExecutionHelpers';

export interface TerminalCodePayload {
  filename: string;
  language: string;
  code: string;
  command: string;
  output: string[];
  chapterTitle: string;
  savedCode?: SavedCodeRecord;
}

// ============================================================================
// 1. PROGRAMMING LANGUAGES VIEW (C, C++, Java, Python + Unified 8-Track Reader)
// ============================================================================
export const ProgrammingLanguagesView: React.FC<{
  userId?: string;
  activeLanguageId?: CurriculumLanguageId;
  onSelectLanguage?: (langId: CurriculumLanguageId) => void;
  onAwardXp: (amount: number, reason: string) => void;
  onOpenInTerminal: (payload: TerminalCodePayload) => void;
  onCompleteTopic?: (topicLabel: string) => void;
}> = ({
  userId,
  activeLanguageId,
  onSelectLanguage,
  onAwardXp,
  onOpenInTerminal,
  onCompleteTopic,
}) => {
  const [localTrackId, setLocalTrackId] = useState<CurriculumLanguageId>('c');
  const effectiveLangId: CurriculumLanguageId =
    activeLanguageId ?? localTrackId;

  const handleSwitchLanguage = (langId: CurriculumLanguageId) => {
    setLocalTrackId(langId);
    onSelectLanguage?.(langId);
  };

  return (
    <AcademicCurriculumReader
      languageId={effectiveLangId}
      userId={userId}
      onAwardXp={onAwardXp}
      onCompleteTopic={onCompleteTopic}
      onOpenInTerminal={onOpenInTerminal}
      onSwitchLanguage={handleSwitchLanguage}
    />
  );
};

// ============================================================================
// 2. WEB DEVELOPMENT VIEW (HTML, CSS, JAVASCRIPT + INTERACTIVE DOM SANDBOX)
// ============================================================================
export const WebDevView: React.FC<{
  userId?: string;
  activeLanguageId?: CurriculumLanguageId;
  onSelectLanguage?: (langId: CurriculumLanguageId) => void;
  onAwardXp: (amount: number, reason: string) => void;
  onOpenInTerminal: (payload: TerminalCodePayload) => void;
  onCompleteTopic?: (topicLabel: string) => void;
}> = ({
  userId,
  activeLanguageId,
  onSelectLanguage,
  onAwardXp,
  onOpenInTerminal,
  onCompleteTopic,
}) => {
  const [localWebTrackId, setLocalWebTrackId] =
    useState<CurriculumLanguageId>('html');
  const effectiveLangId: CurriculumLanguageId =
    activeLanguageId ?? localWebTrackId;

  const handleSwitchLanguage = (langId: CurriculumLanguageId) => {
    setLocalWebTrackId(langId);
    onSelectLanguage?.(langId);
  };

  return (
    <AcademicCurriculumReader
      languageId={effectiveLangId}
      userId={userId}
      onAwardXp={onAwardXp}
      onCompleteTopic={onCompleteTopic}
      onOpenInTerminal={onOpenInTerminal}
      onSwitchLanguage={handleSwitchLanguage}
    />
  );
};

// ============================================================================
// 3. SQL WORKBENCH & THEORY VIEW
// ============================================================================
const SQL_PRESETS = [
  {
    label: 'Top Students by XP',
    query: 'SELECT id, name, major, level, xp FROM students ORDER BY xp DESC;',
  },
  {
    label: 'Accepted Submissions (JOIN)',
    query:
      "SELECT * FROM students JOIN submissions ON students.id = submissions.student_id WHERE status = 'Accepted';",
  },
  {
    label: 'Cohort XP by Major (GROUP BY)',
    query:
      'SELECT major, COUNT(*) AS student_count, AVG(xp) AS avg_xp FROM students GROUP BY major;',
  },
  {
    label: 'Courses Catalog',
    query:
      'SELECT course_id, title, category, difficulty, enrolled FROM courses ORDER BY enrolled DESC;',
  },
];

export const SqlWorkbenchView: React.FC<{
  userId?: string;
  activeLanguageId?: CurriculumLanguageId;
  onSelectLanguage?: (langId: CurriculumLanguageId) => void;
  onAwardXp: (amount: number, reason: string) => void;
  onOpenInTerminal: (payload: TerminalCodePayload) => void;
  onCompleteTopic?: (topicLabel: string) => void;
}> = ({
  userId,
  activeLanguageId,
  onSelectLanguage,
  onAwardXp,
  onOpenInTerminal,
  onCompleteTopic,
}) => {
  const [sqlInput, setSqlInput] = useState<string>(SQL_PRESETS[0].query);
  const [result, setResult] = useState(() =>
    executeSqlQuery(SQL_PRESETS[0].query)
  );
  const [activeTableTab, setActiveTableTab] = useState<string>('students');

  const handleRunSql = (queryToRun?: string) => {
    const q = queryToRun ?? sqlInput;
    if (queryToRun) {
      setSqlInput(queryToRun);
    }
    const res = executeSqlQuery(q);
    setResult(res);
    if (!res.error && res.rowCount > 0) {
      onAwardXp(15, 'Executed valid SQL query');
    }
  };

  const activeSchema = SQL_DATABASE[activeTableTab] || SQL_DATABASE.students;

  return (
    <div className="space-y-8">
      {/* Academic SQL Curriculum Reader (Lazy-Loaded Local JSON) */}
      <AcademicCurriculumReader
        languageId={activeLanguageId ?? 'sql'}
        userId={userId}
        onAwardXp={onAwardXp}
        onCompleteTopic={onCompleteTopic}
        onOpenInTerminal={onOpenInTerminal}
        onSwitchLanguage={onSelectLanguage}
      />

      {/* Interactive SQL Query Workbench */}
      <section
        aria-label="Interactive SQL Query Workbench"
        className="space-y-4 pt-6 border-t border-white/[0.07]"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono font-semibold text-violet-400 tracking-wider uppercase">
              LIVE RELATIONAL SANDBOX
            </p>
            <h3 className="text-lg font-display font-bold text-white mt-0.5">
              Interactive SQL Query Workbench
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {SQL_PRESETS.map((preset, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleRunSql(preset.query)}
                className="px-3 py-1.5 rounded-xl bg-[#0c0b16] hover:bg-violet-500/15 text-xs font-medium text-slate-200 border border-white/[0.08] hover:border-violet-400/40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Schema Explorer Column */}
          <div className="lg:col-span-4 rounded-2xl bg-[#0c0b16]/95 border border-white/[0.08] p-5">
            <div className="flex items-center gap-2 text-xs font-mono text-violet-300 mb-3">
              <Database className="w-4 h-4 text-violet-400" />
              <span>SCHEMA EXPLORER (3 TABLES)</span>
            </div>

            <div className="flex gap-1.5 mb-4 p-1 rounded-xl bg-[#07060f] border border-white/[0.08]">
              {Object.keys(SQL_DATABASE).map((tName) => (
                <button
                  key={tName}
                  type="button"
                  onClick={() => setActiveTableTab(tName)}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-mono font-semibold cursor-pointer transition-colors ${
                    activeTableTab === tName
                      ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tName}
                </button>
              ))}
            </div>

            <div className="divide-y divide-white/[0.06] text-xs font-mono">
              {activeSchema.columns.map((col) => (
                <div
                  key={col.name}
                  className="py-2 flex items-center justify-between"
                >
                  <span className="text-slate-200 font-medium">
                    {col.name}
                    {col.key && (
                      <span className="ml-2 text-[10px] text-amber-400">
                        [{col.key}]
                      </span>
                    )}
                  </span>
                  <span className="text-slate-500">{col.type}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-3 border-t border-white/[0.07] text-xs text-slate-400 font-mono tabular-nums">
              Total Rows in {activeSchema.tableName}: {activeSchema.rows.length}
            </div>
          </div>

          {/* Query Editor & Results Table */}
          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-2xl bg-[#0c0b16]/95 border border-white/[0.08] p-5">
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="sql-query-input"
                  className="text-xs font-mono text-slate-400"
                >
                  SQL Query Buffer (PostgreSQL / SQLite Compatible)
                </label>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  Latency: {result.executionTimeMs}ms
                </span>
              </div>
              <textarea
                id="sql-query-input"
                rows={4}
                value={sqlInput}
                onChange={(e) => setSqlInput(e.target.value)}
                className="w-full rounded-xl bg-[#06050d] border border-white/[0.09] focus:border-violet-400/55 p-3.5 font-mono text-xs sm:text-sm text-violet-100 outline-none"
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-400">
                  Supports <code className="text-violet-300">SELECT</code>,{' '}
                  <code className="text-violet-300">WHERE</code>,{' '}
                  <code className="text-violet-300">ORDER BY</code>,{' '}
                  <code className="text-violet-300">JOIN</code>, and{' '}
                  <code className="text-violet-300">GROUP BY</code>.
                </span>
                <button
                  type="button"
                  onClick={() => handleRunSql()}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-semibold text-xs inline-flex items-center gap-1.5 shadow-[0_0_20px_rgba(139,92,246,0.35)] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Execute SQL Query
                </button>
              </div>
            </div>

            {/* Results Grid */}
            <div className="rounded-2xl bg-[#07060f] border border-white/[0.08] overflow-hidden">
              <div className="px-5 py-3 border-b border-white/[0.07] flex items-center justify-between text-xs font-mono">
                <span className="text-slate-300">Query Result Set</span>
                <span className="text-emerald-400 tabular-nums">
                  {result.error
                    ? 'Query Error'
                    : `${result.rowCount} rows returned`}
                </span>
              </div>

              {result.error ? (
                <div className="p-5 text-xs font-mono text-rose-400 flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>{result.error}</span>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.08] bg-[#0e0d1a] font-mono text-[11px] text-violet-300">
                        {result.columns.map((col) => (
                          <th
                            key={col}
                            className="py-2.5 px-3 font-semibold whitespace-nowrap"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] font-mono tabular-nums">
                      {result.rows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className="hover:bg-white/[0.025] transition-colors"
                        >
                          {result.columns.map((col) => (
                            <td
                              key={col}
                              className="py-2.5 px-3 text-slate-200 whitespace-nowrap"
                            >
                              {String(row[col] ?? '')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// 4. TERMINAL VIEW (Monaco vs-dark + Pyodide Python 3 + Wandbox + sql.js + Web Preview)
// ============================================================================
const TERMINAL_LANGUAGES: {
  id: TerminalLanguageKey;
  label: string;
  monacoLang: string;
  filename: string;
  badge: string;
  runtimeChip: string;
  versionTag: string;
  sandboxMode: string;
  sandboxLabel: string;
}[] = [
  {
    id: 'c',
    label: 'C',
    monacoLang: 'c',
    filename: 'main.c',
    badge: 'GCC · Wandbox',
    runtimeChip: 'GCC C17 · WANDBOX ISOLATED',
    versionTag: 'gcc·c17',
    sandboxMode: 'REMOTE',
    sandboxLabel: 'Wandbox GCC Sandbox',
  },
  {
    id: 'cpp',
    label: 'C++',
    monacoLang: 'cpp',
    filename: 'main.cpp',
    badge: 'G++ · Wandbox',
    runtimeChip: 'G++ C++20 · WANDBOX ISOLATED',
    versionTag: 'g++·20',
    sandboxMode: 'REMOTE',
    sandboxLabel: 'Wandbox G++ Sandbox',
  },
  {
    id: 'java',
    label: 'Java',
    monacoLang: 'java',
    filename: 'Main.java',
    badge: 'OpenJDK · Wandbox',
    runtimeChip: 'OPENJDK · WANDBOX ISOLATED',
    versionTag: 'jdk·jvm',
    sandboxMode: 'REMOTE',
    sandboxLabel: 'OpenJDK Sandbox',
  },
  {
    id: 'python',
    label: 'Python',
    monacoLang: 'python',
    filename: 'main.py',
    badge: 'Python 3 · Pyodide',
    runtimeChip: 'PYODIDE · WASM ISOLATED',
    versionTag: 'py3·wasm',
    sandboxMode: 'WASM',
    sandboxLabel: 'Browser Pyodide JIT',
  },
  {
    id: 'sql',
    label: 'SQL',
    monacoLang: 'sql',
    filename: 'query.sql',
    badge: 'sql.js · SQLite WebAssembly',
    runtimeChip: 'SQL.JS · SQLITE3 WASM',
    versionTag: 'sqlite3',
    sandboxMode: 'WASM',
    sandboxLabel: 'In-Browser SQLite',
  },
  {
    id: 'web',
    label: 'Web',
    monacoLang: 'html',
    filename: 'index.html',
    badge: 'Live HTML / CSS / JS Preview',
    runtimeChip: 'HTML5 · SANDBOXED IFRAME',
    versionTag: 'dom·live',
    sandboxMode: 'IFRAME',
    sandboxLabel: 'Sandboxed DOM Frame',
  },
];

const TERMINAL_SQL_PRESETS = [
  {
    label: 'SELECT Top Students',
    query:
      'SELECT id, name, major, level, xp FROM students ORDER BY xp DESC;',
  },
  {
    label: 'JOIN Submissions',
    query:
      "SELECT s.name, s.major, sub.problem_title, sub.language, sub.runtime_ms, sub.status FROM students s JOIN submissions sub ON s.id = sub.student_id WHERE sub.status = 'Accepted';",
  },
  {
    label: 'CREATE TABLE + INSERT',
    query: `CREATE TABLE IF NOT EXISTS hackathons (
  id INTEGER PRIMARY KEY,
  event_name TEXT NOT NULL,
  team_size INTEGER NOT NULL,
  prize_pool INTEGER NOT NULL
);
INSERT INTO hackathons (event_name, team_size, prize_pool) VALUES
  ('EDOC Systems Cup', 4, 10000),
  ('Global Algo Sprint', 3, 7500);
SELECT * FROM hackathons;`,
  },
];

function mapPayloadLanguageToTerminal(rawLang: string): TerminalLanguageKey {
  const clean = rawLang.trim().toLowerCase();
  if (clean === 'c') return 'c';
  if (clean === 'cpp' || clean === 'c++') return 'cpp';
  if (clean === 'java') return 'java';
  if (clean === 'python' || clean === 'py') return 'python';
  if (clean === 'sql') return 'sql';
  if (
    clean === 'html' ||
    clean === 'css' ||
    clean === 'javascript' ||
    clean === 'js' ||
    clean === 'web'
  ) {
    return 'web';
  }
  return 'python';
}

interface MonacoModelLike {
  getLineCount: () => number;
  getLineMaxColumn: (lineNumber: number) => number;
}

interface MonacoEditorLike {
  revealLineInCenter: (lineNumber: number) => void;
  setPosition: (position: { lineNumber: number; column: number }) => void;
  focus: () => void;
  getModel: () => MonacoModelLike | null;
  onDidChangeCursorPosition?: (
    listener: (e: { position: { lineNumber: number; column: number } }) => void
  ) => { dispose: () => void };
  deltaDecorations: (
    oldDecorations: string[],
    newDecorations: Array<{
      range: unknown;
      options: Record<string, unknown>;
    }>
  ) => string[];
}

interface MonacoNamespaceLike {
  Range: new (
    startLineNumber: number,
    startColumn: number,
    endLineNumber: number,
    endColumn: number
  ) => unknown;
  editor: {
    setModelMarkers: (
      model: MonacoModelLike,
      owner: string,
      markers: Array<Record<string, unknown>>
    ) => void;
  };
}

function getRunCommandLabel(lang: TerminalLanguageKey, filename: string): string {
  switch (lang) {
    case 'c':
      return `gcc ${filename} -o main && ./main`;
    case 'cpp':
      return `g++ -std=c++20 ${filename} -o main && ./main`;
    case 'java':
      return `javac ${filename} && java Main`;
    case 'python':
      return `python3 ${filename}`;
    case 'sql':
      return `sqlite3 edoc.db < ${filename}`;
    case 'web':
      return `preview ${filename}`;
  }
}

function getDefaultEngineLabel(lang: TerminalLanguageKey): string {
  if (lang === 'python') return PYODIDE_ENGINE_LABEL;
  if (lang === 'c' || lang === 'cpp' || lang === 'java') {
    return WANDBOX_ENGINE_LABEL;
  }
  if (lang === 'sql') return 'sql.js (SQLite 3 WebAssembly)';
  return 'Split-Screen Preview Iframe';
}

function getTelemetryBarHeightClass(ms: number | null, maxMs: number): string {
  if (ms === null) return 'h-2';
  const ratio = maxMs > 0 ? ms / maxMs : 0.4;
  if (ratio >= 0.85) return 'h-11';
  if (ratio >= 0.65) return 'h-9';
  if (ratio >= 0.45) return 'h-7';
  if (ratio >= 0.25) return 'h-5';
  return 'h-3.5';
}

export const TerminalSandboxView: React.FC<{
  userId?: string;
  userName: string;
  incomingPayload?: TerminalCodePayload | null;
  onOpenApiKeyModal?: () => void;
  onOpenSavedCodes?: () => void;
}> = ({
  userId,
  userName,
  incomingPayload,
  onOpenApiKeyModal,
  onOpenSavedCodes,
}) => {
  const [selectedLang, setSelectedLang] = useState<TerminalLanguageKey>(() =>
    incomingPayload
      ? mapPayloadLanguageToTerminal(incomingPayload.language)
      : 'python'
  );
  const [codeByLang, setCodeByLang] = useState<
    Record<TerminalLanguageKey, string>
  >(() => {
    const initial = { ...TERMINAL_STARTER_CODE };
    if (incomingPayload) {
      const mapped = mapPayloadLanguageToTerminal(incomingPayload.language);
      initial[mapped] = incomingPayload.code;
    }
    return initial;
  });

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [runningStatusMessage, setRunningStatusMessage] = useState<string | null>(
    null
  );
  const [isRunCooldown, setIsRunCooldown] = useState<boolean>(false);
  const cooldownTimerRef = useRef<number | null>(null);

  const [consoleOutput, setConsoleOutput] = useState<{
    stdout: string;
    stderr: string;
    exitCode: number | null;
    executionTimeMs: number | null;
    engineLabel: string;
  }>(() => {
    const initialLang = incomingPayload
      ? mapPayloadLanguageToTerminal(incomingPayload.language)
      : 'python';
    return {
      stdout: incomingPayload?.output.join('\n') || '',
      stderr: '',
      exitCode: incomingPayload ? 0 : null,
      executionTimeMs: incomingPayload ? 14 : null,
      engineLabel: getDefaultEngineLabel(initialLang),
    };
  });

  // Real client-side execution telemetry (updates on actual runs)
  const [runHistoryMs, setRunHistoryMs] = useState<number[]>(() =>
    incomingPayload ? [14] : []
  );
  const [totalRuns, setTotalRuns] = useState<number>(() =>
    incomingPayload ? 1 : 0
  );
  const [cursorPos, setCursorPos] = useState<{ line: number; col: number }>({
    line: 1,
    col: 1,
  });

  const recordRunTelemetry = useCallback((durationMs: number | null) => {
    const safeMs =
      typeof durationMs === 'number' && Number.isFinite(durationMs)
        ? Math.max(1, Math.round(durationMs))
        : 1;
    setTotalRuns((prev) => prev + 1);
    setRunHistoryMs((prev) => [...prev.slice(-7), safeMs]);
  }, []);

  // Saved Code modal, active saved snippet, and real Supabase saved_codes sidebar state
  const [activeSavedSnippet, setActiveSavedSnippet] =
    useState<SavedCodeRecord | null>(() => incomingPayload?.savedCode ?? null);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState<boolean>(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [savedSnippets, setSavedSnippets] = useState<SavedCodeRecord[]>([]);
  const [snippetsLoading, setSnippetsLoading] = useState<boolean>(false);
  const [snippetsError, setSnippetsError] = useState<string | null>(null);
  const [deletingSnippetId, setDeletingSnippetId] = useState<string | null>(null);

  const loadSavedSnippets = useCallback(async () => {
    if (!userId) {
      setSavedSnippets([]);
      setSnippetsError(null);
      setSnippetsLoading(false);
      return;
    }
    setSnippetsLoading(true);
    setSnippetsError(null);
    const res = await fetchUserSavedCodes(userId);
    if (res.error && !res.requiresAuth) {
      setSnippetsError(res.error);
    } else {
      setSavedSnippets(res.data ?? []);
    }
    setSnippetsLoading(false);
  }, [userId]);

  useEffect(() => {
    void loadSavedSnippets();
  }, [loadSavedSnippets]);

  // Instant Code Editor Error Highlighting state
  const [activeCodeError, setActiveCodeError] =
    useState<ParsedCodeError | null>(null);

  const entryCounterRef = useRef<number>(10);
  const runGenerationRef = useRef<number>(0);

  const makeEntry = useCallback(
    (
      type: TerminalEntry['type'],
      text: string,
      extra?: Partial<TerminalEntry>
    ): TerminalEntry => {
      entryCounterRef.current += 1;
      return {
        id: `term-${entryCounterRef.current}`,
        type,
        text,
        ...extra,
      };
    },
    []
  );

  const [terminalEntries, setTerminalEntries] = useState<TerminalEntry[]>(() =>
    incomingPayload
      ? [
          {
            id: 'term-init-1',
            type: 'system',
            text: incomingPayload.savedCode
              ? `Loaded saved snippet "${incomingPayload.savedCode.title}" (${incomingPayload.filename})`
              : `Loaded ${incomingPayload.filename} from ${incomingPayload.chapterTitle}`,
            prefix: '$',
          },
          ...(incomingPayload.output.length > 0
            ? [
                {
                  id: 'term-init-2',
                  type: 'stdout' as const,
                  text: incomingPayload.output.join('\n'),
                },
              ]
            : []),
        ]
      : [
          {
            id: 'term-init-1',
            type: 'system',
            text: 'EDOC Interactive Terminal ready. Click "Run Code" (Ctrl+Enter) or type `run` — when your program requests input, type directly inline at the prompt.',
          },
        ]
  );

  // Interactive inline stdin session for C / C++ / Java
  const [interactiveSession, setInteractiveSession] =
    useState<InteractiveRunState | null>(null);
  // Real Pyodide inline input() queue replay session for Python 3
  const [pyodideSession, setPyodideSession] = useState<{
    codeSnapshot: string;
    inputQueue: string[];
    activePrompt: string;
  } | null>(null);
  const [promptSequenceKey, setPromptSequenceKey] = useState<number>(0);

  const triggerRunCooldown = useCallback(() => {
    if (cooldownTimerRef.current !== null) {
      window.clearTimeout(cooldownTimerRef.current);
    }
    setIsRunCooldown(true);
    cooldownTimerRef.current = window.setTimeout(() => {
      setIsRunCooldown(false);
      cooldownTimerRef.current = null;
    }, RUN_COOLDOWN_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
    };
  }, []);

  const editorRef = useRef<MonacoEditorLike | null>(null);
  const monacoRef = useRef<MonacoNamespaceLike | null>(null);
  const errorDecorationIdsRef = useRef<string[]>([]);

  // SQL.js state for SQL mode
  const [sqlResult, setSqlResult] = useState<SqlJsQueryResult | null>(null);
  const [sqlLoading, setSqlLoading] = useState<boolean>(false);

  // BYOK AI Debugger / Explain Error states (preserved unchanged)
  const [aiDebugOutput, setAiDebugOutput] = useState<string | null>(null);
  const [isLoadingAiDebug, setIsLoadingAiDebug] = useState<boolean>(false);
  const [aiDebugMissingKey, setAiDebugMissingKey] = useState<boolean>(false);
  const [aiDebugError, setAiDebugError] = useState<ByokErrorInfo | null>(null);

  // Sync Monaco Editor error line highlights & diagnostic markers whenever activeCodeError changes
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const model = editor.getModel();
    if (!model) return;

    if (!activeCodeError || activeCodeError.lineNumber === null) {
      errorDecorationIdsRef.current = editor.deltaDecorations(
        errorDecorationIdsRef.current,
        []
      );
      monaco.editor.setModelMarkers(model, 'edoc-runtime', []);
      return;
    }

    const totalLines = Math.max(1, model.getLineCount());
    const clampedLine = Math.min(
      totalLines,
      Math.max(1, activeCodeError.lineNumber)
    );
    const maxCol = Math.max(2, model.getLineMaxColumn(clampedLine));

    errorDecorationIdsRef.current = editor.deltaDecorations(
      errorDecorationIdsRef.current,
      [
        {
          range: new monaco.Range(clampedLine, 1, clampedLine, maxCol),
          options: {
            isWholeLine: true,
            className: 'edoc-editor-error-line',
            linesDecorationsClassName: 'edoc-editor-error-gutter',
            lineNumberClassName: 'edoc-editor-error-linenum',
            hoverMessage: {
              value: `**${activeCodeError.errorType}** (Line ${clampedLine}): ${activeCodeError.message}`,
            },
          },
        },
      ]
    );

    monaco.editor.setModelMarkers(model, 'edoc-runtime', [
      {
        startLineNumber: clampedLine,
        startColumn: activeCodeError.columnNumber ?? 1,
        endLineNumber: clampedLine,
        endColumn: maxCol,
        message: `${activeCodeError.errorType}: ${activeCodeError.message}`,
        severity: 8, // monaco.MarkerSeverity.Error
      },
    ]);

    editor.revealLineInCenter(clampedLine);
  }, [activeCodeError, selectedLang]);

  const handleExplainTerminalError = async () => {
    if (!hasUserGeminiKey()) {
      setAiDebugMissingKey(true);
      setAiDebugError(null);
      return;
    }

    setIsLoadingAiDebug(true);
    setAiDebugMissingKey(false);
    setAiDebugError(null);

    try {
      const currentCode = codeByLang[selectedLang] || '';
      const errorText =
        selectedLang === 'sql'
          ? sqlResult?.error || ''
          : consoleOutput.stderr || '';
      const stdoutText =
        selectedLang === 'sql'
          ? sqlResult?.message || `${sqlResult?.rowCount ?? 0} rows returned`
          : consoleOutput.stdout || '';

      const prompt = [
        `You are an expert ${selectedLang.toUpperCase()} debugging assistant inside the EDOC Terminal Sandbox.`,
        `Analyze the student's code and runtime output below.`,
        `Code:\n\`\`\`${selectedLang}\n${currentCode}\n\`\`\``,
        errorText ? `Error / stderr:\n${errorText}` : `No runtime error was emitted.`,
        stdoutText ? `Output:\n${stdoutText}` : '',
        errorText
          ? `Explain clearly in 3 concise bullet points: (1) Exact root cause of the error, (2) How to fix it, and (3) Corrected code snippet.`
          : `Briefly review the code in 3 concise bullet points: (1) What it does, (2) Edge cases or bugs to watch out for, and (3) One clean improvement.`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const { text } = await generateByokContent({ contents: prompt });
      setAiDebugOutput(text);
    } catch (err: unknown) {
      const info =
        err instanceof ByokGeminiError ? err.info : classifyByokError(err);
      if (info.code === 'NO_API_KEY') {
        setAiDebugMissingKey(true);
      } else {
        setAiDebugError(info);
      }
    } finally {
      setIsLoadingAiDebug(false);
    }
  };

  // Sync incoming payload from Theory Reader or Profile Dashboard "Saved Codes"
  useEffect(() => {
    if (incomingPayload) {
      const mapped = mapPayloadLanguageToTerminal(incomingPayload.language);
      runGenerationRef.current += 1;
      setSelectedLang(mapped);
      setInteractiveSession(null);
      setPyodideSession(null);
      setRunningStatusMessage(null);
      setActiveCodeError(null);
      setActiveSavedSnippet(incomingPayload.savedCode ?? null);
      setCodeByLang((prev) => ({
        ...prev,
        [mapped]: incomingPayload.code,
      }));
      setConsoleOutput({
        stdout: incomingPayload.output.join('\n'),
        stderr: '',
        exitCode: 0,
        executionTimeMs: 14,
        engineLabel: getDefaultEngineLabel(mapped),
      });
      setTerminalEntries((prev) => [
        ...prev,
        makeEntry(
          'system',
          incomingPayload.savedCode
            ? `Loaded saved snippet "${incomingPayload.savedCode.title}" (${incomingPayload.filename})`
            : `Loaded ${incomingPayload.filename} from ${incomingPayload.chapterTitle}`,
          { prefix: '$' }
        ),
        ...(incomingPayload.output.length > 0
          ? [makeEntry('stdout', incomingPayload.output.join('\n'))]
          : []),
      ]);
    }
  }, [incomingPayload, makeEntry]);

  // Pre-initialize SQLite WebAssembly table result when switching to SQL
  useEffect(() => {
    if (selectedLang === 'sql' && !sqlResult) {
      setSqlLoading(true);
      executeSqlJsQuery(codeByLang.sql)
        .then((res) => {
          setSqlResult(res);
        })
        .finally(() => {
          setSqlLoading(false);
        });
    }
  }, [selectedLang, sqlResult, codeByLang.sql]);

  const currentLangMeta =
    TERMINAL_LANGUAGES.find((l) => l.id === selectedLang) ||
    TERMINAL_LANGUAGES[3];
  const currentCode = codeByLang[selectedLang];

  const handleLanguageSwitch = (nextLang: TerminalLanguageKey) => {
    runGenerationRef.current += 1;
    setSelectedLang(nextLang);
    setInteractiveSession(null);
    setPyodideSession(null);
    setIsRunning(false);
    setRunningStatusMessage(null);
    setActiveCodeError(null);
    setConsoleOutput((prev) => ({
      ...prev,
      engineLabel: getDefaultEngineLabel(nextLang),
    }));
    if (activeSavedSnippet && activeSavedSnippet.language !== nextLang) {
      setActiveSavedSnippet(null);
    }
  };

  const handleCodeChange = (newVal: string | undefined) => {
    // Automatically clear error highlights when user edits the code
    if (activeCodeError) {
      setActiveCodeError(null);
    }
    setCodeByLang((prev) => ({
      ...prev,
      [selectedLang]: newVal ?? '',
    }));
  };

  /**
   * Executes one replay pass of real Python 3 via Pyodide.
   * When user code calls `input(prompt)` beyond `inputQueue`, pauses seamlessly
   * inline at that prompt without any browser popups or separate stdin panel.
   */
  const executePythonPass = useCallback(
    async (
      codeToRun: string,
      inputQueue: string[],
      printCommandHeader: boolean
    ) => {
      const myGeneration = runGenerationRef.current;

      if (printCommandHeader) {
        const cmdLabel = getRunCommandLabel('python', 'main.py');
        setTerminalEntries((prev) => [
          ...prev,
          makeEntry('system', cmdLabel, { prefix: '$' }),
        ]);
      }

      const needsRuntimeLoad = !isPyodideLoaded();
      let announcedRuntimeLoad = false;

      setIsRunning(true);
      if (needsRuntimeLoad) {
        setRunningStatusMessage('Loading Python 3 runtime...');
      } else {
        setRunningStatusMessage('Executing main.py...');
      }

      try {
        const res = await runPythonWithPyodide({
          code: codeToRun,
          inputQueue,
          onLoadingRuntime: () => {
            if (announcedRuntimeLoad || runGenerationRef.current !== myGeneration) {
              return;
            }
            announcedRuntimeLoad = true;
            setRunningStatusMessage('Loading Python 3 runtime...');
            setTerminalEntries((prev) => [
              ...prev,
              makeEntry('system', 'Loading Python 3 runtime...'),
            ]);
          },
        });

        // Ignore stale result if Stop / Clear / Reset / Language switch happened
        if (runGenerationRef.current !== myGeneration) return;

        if (res.status === 'awaiting_input') {
          let inlinePrompt = res.prompt;
          let stdoutToEmit = res.newStdout;

          // Support `print("Enter x: ", end=""); x = input()` seamlessly inline
          if (!inlinePrompt && stdoutToEmit && !stdoutToEmit.endsWith('\n')) {
            const lastNl = stdoutToEmit.lastIndexOf('\n');
            if (lastNl === -1) {
              inlinePrompt = stdoutToEmit;
              stdoutToEmit = '';
            } else {
              inlinePrompt = stdoutToEmit.slice(lastNl + 1);
              stdoutToEmit = stdoutToEmit.slice(0, lastNl + 1);
            }
          }

          if (stdoutToEmit && stdoutToEmit.length > 0) {
            setTerminalEntries((prev) => [
              ...prev,
              makeEntry('stdout', stdoutToEmit.replace(/\n$/, '')),
            ]);
          }

          setConsoleOutput((prev) => ({
            ...prev,
            stdout: res.fullStdout,
            stderr: '',
            engineLabel: PYODIDE_ENGINE_LABEL,
          }));
          setPyodideSession({
            codeSnapshot: codeToRun,
            inputQueue,
            activePrompt: inlinePrompt,
          });
          setPromptSequenceKey((k) => k + 1);
          return;
        }

        // Execution completed or raised a real Python error
        setPyodideSession(null);
        recordRunTelemetry(res.executionTimeMs);

        setConsoleOutput({
          stdout: res.fullStdout,
          stderr: res.stderr,
          exitCode: res.exitCode,
          executionTimeMs: res.executionTimeMs,
          engineLabel: PYODIDE_ENGINE_LABEL,
        });

        const nextEntries: TerminalEntry[] = [];
        if (res.newStdout && res.newStdout.length > 0) {
          nextEntries.push(
            makeEntry('stdout', res.newStdout.replace(/\n$/, ''))
          );
        }

        if (res.stderr && res.stderr.trim().length > 0) {
          const parsedErr = parseExecutionError('python', res.stderr);
          if (parsedErr) {
            setActiveCodeError(parsedErr);
            nextEntries.push(
              makeEntry('error-report', parsedErr.message, {
                parsedError: parsedErr,
              })
            );
          }
          nextEntries.push(makeEntry('stderr', res.stderr.replace(/\n$/, '')));
        } else {
          setActiveCodeError(null);
        }

        if (nextEntries.length === 0 && !res.fullStdout.trim()) {
          nextEntries.push(
            makeEntry(
              'system',
              `Process exited with code ${res.exitCode} (${res.executionTimeMs} ms)`
            )
          );
        }

        if (nextEntries.length > 0) {
          setTerminalEntries((prev) => [...prev, ...nextEntries]);
        }
      } finally {
        if (runGenerationRef.current === myGeneration) {
          setIsRunning(false);
          setRunningStatusMessage(null);
          triggerRunCooldown();
        }
      }
    },
    [makeEntry, triggerRunCooldown, recordRunTelemetry]
  );

  /**
   * Executes real C, C++, or Java via the protected POST /api/execute Wandbox proxy
   * (with 404-only direct Wandbox fallback for static previews).
   */
  const executeCompiledProgram = useCallback(
    async (
      codeToRun: string,
      langToRun: CompiledExecutionLanguage,
      stdinToUse: string,
      renderedPrompts: string[],
      printCommandHeader: boolean
    ) => {
      const langMeta =
        TERMINAL_LANGUAGES.find((l) => l.id === langToRun) || currentLangMeta;
      const cmdLabel = getRunCommandLabel(langToRun, langMeta.filename);

      if (printCommandHeader) {
        setTerminalEntries((prev) => [
          ...prev,
          makeEntry('system', cmdLabel, { prefix: '$' }),
        ]);
      }

      const myGeneration = runGenerationRef.current;
      setIsRunning(true);
      setRunningStatusMessage(`Compiling & running ${langMeta.filename}...`);
      triggerRunCooldown();

      try {
        const res = await executeCompiledCode({
          language: langToRun,
          code: codeToRun,
          stdin: stdinToUse,
        });

        // Ignore stale result if Stop/Clear/Reset occurred while running
        if (runGenerationRef.current !== myGeneration) return;

        const cleanedStdout = stripEchoedPromptsFromStdout(
          res.stdout,
          renderedPrompts
        );

        recordRunTelemetry(res.executionTimeMs);

        setConsoleOutput({
          stdout: cleanedStdout,
          stderr: res.stderr,
          exitCode: res.exitCode,
          executionTimeMs: res.executionTimeMs,
          engineLabel: WANDBOX_ENGINE_LABEL,
        });

        const nextEntries: TerminalEntry[] = [];
        if (cleanedStdout && cleanedStdout.trim().length > 0) {
          nextEntries.push(
            makeEntry('stdout', cleanedStdout.replace(/\n$/, ''))
          );
        }

        if (res.stderr && res.stderr.trim().length > 0) {
          const parsedErr = parseExecutionError(langToRun, res.stderr);
          if (parsedErr) {
            setActiveCodeError(parsedErr);
            nextEntries.push(
              makeEntry('error-report', parsedErr.message, {
                parsedError: parsedErr,
              })
            );
          }
          nextEntries.push(makeEntry('stderr', res.stderr.replace(/\n$/, '')));
        } else {
          setActiveCodeError(null);
        }

        if (nextEntries.length === 0) {
          nextEntries.push(
            makeEntry(
              'system',
              `Process exited with code ${res.exitCode} (${res.executionTimeMs} ms)`
            )
          );
        }

        setTerminalEntries((prev) => [...prev, ...nextEntries]);
      } finally {
        if (runGenerationRef.current === myGeneration) {
          setIsRunning(false);
          setRunningStatusMessage(null);
          triggerRunCooldown();
        }
      }
    },
    [currentLangMeta, makeEntry, triggerRunCooldown, recordRunTelemetry]
  );

  const handleRunCode = async () => {
    if (isRunning || sqlLoading || isRunCooldown) return;

    // Automatically clear previous error highlights on a fresh run
    setActiveCodeError(null);

    if (selectedLang === 'sql') {
      setSqlLoading(true);
      const res = await executeSqlJsQuery(currentCode);
      setSqlResult(res);
      setSqlLoading(false);
      recordRunTelemetry(res.executionTimeMs ?? 2);
      if (res.error) {
        const parsedSqlErr = parseExecutionError('sql', res.error);
        if (parsedSqlErr) setActiveCodeError(parsedSqlErr);
      }
      return;
    }

    if (selectedLang === 'web') {
      recordRunTelemetry(6);
      setConsoleOutput({
        stdout: 'Live HTML/CSS/JS DOM preview refreshed.',
        stderr: '',
        exitCode: 0,
        executionTimeMs: 6,
        engineLabel: 'Split-Screen Preview Iframe',
      });
      return;
    }

    runGenerationRef.current += 1;
    setInteractiveSession(null);
    setPyodideSession(null);
    triggerRunCooldown();

    // Real Python 3 in-browser via Pyodide with native inline input() replay
    if (selectedLang === 'python') {
      await executePythonPass(currentCode, [], true);
      return;
    }

    // Real C / C++ / Java via Wandbox: collect inline inputs first if program reads stdin
    const session = createInteractiveRunState(selectedLang, currentCode);
    if (session) {
      const cmdLabel = getRunCommandLabel(selectedLang, currentLangMeta.filename);
      setTerminalEntries((prev) => [
        ...prev,
        makeEntry('system', cmdLabel, { prefix: '$' }),
      ]);
      setConsoleOutput((prev) => ({
        ...prev,
        engineLabel: WANDBOX_ENGINE_LABEL,
      }));
      setInteractiveSession(session);
      setPromptSequenceKey((k) => k + 1);
      return;
    }

    await executeCompiledProgram(currentCode, selectedLang, '', [], true);
  };

  const handleSubmitInlineStdin = async (rawInput: string) => {
    // 1. Pyodide real Python 3 inline input() replay
    if (pyodideSession) {
      const promptUsed = pyodideSession.activePrompt;
      const nextQueue = [...pyodideSession.inputQueue, rawInput];
      const codeSnapshot = pyodideSession.codeSnapshot;

      setTerminalEntries((prev) => [
        ...prev,
        makeEntry('prompt-echo', rawInput, { promptLabel: promptUsed }),
      ]);
      setPyodideSession(null);

      await executePythonPass(codeSnapshot, nextQueue, false);
      return;
    }

    // 2. C / C++ / Java inline stdin collection before Wandbox execution
    if (!interactiveSession) return;

    const promptUsed = interactiveSession.activePrompt;
    setTerminalEntries((prev) => [
      ...prev,
      makeEntry('prompt-echo', rawInput, { promptLabel: promptUsed }),
    ]);

    const nextState = advanceInteractiveRunState(interactiveSession, rawInput);
    if (!nextState.done) {
      setInteractiveSession(nextState);
      setPromptSequenceKey((k) => k + 1);
      return;
    }

    setInteractiveSession(null);
    const combinedStdin = nextState.collectedInputs.join('\n') + '\n';
    const langSnapshot = nextState.languageSnapshot;
    if (
      langSnapshot === 'c' ||
      langSnapshot === 'cpp' ||
      langSnapshot === 'java'
    ) {
      await executeCompiledProgram(
        nextState.codeSnapshot,
        langSnapshot,
        combinedStdin,
        nextState.renderedPrompts,
        false
      );
    }
  };

  const handleSubmitShellCommand = async (rawInput: string) => {
    const trimmed = rawInput.trim();
    if (!trimmed) return;

    const lower = trimmed.toLowerCase();

    if (lower === 'clear' || lower === 'cls') {
      handleClearTerminal();
      return;
    }

    setTerminalEntries((prev) => [
      ...prev,
      makeEntry('input', trimmed, { prefix: '❯' }),
    ]);

    if (lower === 'run') {
      await handleRunCode();
      return;
    }

    if (lower === 'history') {
      setTerminalEntries((prev) => [
        ...prev,
        makeEntry(
          'system',
          'Use the Up (↑) and Down (↓) arrow keys to cycle through previous command history.'
        ),
      ]);
      return;
    }

    const shellRes = executeTerminalCommand(trimmed, userName);
    if (shellRes.clearScreen) {
      handleClearTerminal();
      return;
    }

    const mappedEntries: TerminalEntry[] = shellRes.lines.map((ln) => {
      if (ln.tone === 'rose') {
        return makeEntry('stderr', ln.text);
      }
      if (ln.tone === 'cyan') {
        return makeEntry('system', ln.text);
      }
      return makeEntry('stdout', ln.text);
    });

    if (lower === 'help') {
      mappedEntries.push(
        makeEntry(
          'system',
          '  run                  Compile & run active editor code with inline interactive prompts'
        )
      );
    }

    setTerminalEntries((prev) => [...prev, ...mappedEntries]);
  };

  const handleStopExecution = () => {
    runGenerationRef.current += 1;
    const wasWaiting = Boolean(interactiveSession || pyodideSession);
    setInteractiveSession(null);
    setPyodideSession(null);
    setIsRunning(false);
    setRunningStatusMessage(null);
    setTerminalEntries((prev) => [
      ...prev,
      makeEntry(
        'system',
        wasWaiting
          ? '^C Pending input wait cancelled (Stopped).'
          : '^C Execution stopped by user.'
      ),
    ]);
  };

  const handleClearTerminal = () => {
    runGenerationRef.current += 1;
    setInteractiveSession(null);
    setPyodideSession(null);
    setIsRunning(false);
    setRunningStatusMessage(null);
    setTerminalEntries([]);
  };

  // Wire global Ctrl/Cmd+Enter (Run Code) and Ctrl/Cmd+L (Clear Terminal) shortcuts cleanly
  const handleRunCodeRef = useRef(handleRunCode);
  handleRunCodeRef.current = handleRunCode;
  const handleClearTerminalRef = useRef(handleClearTerminal);
  handleClearTerminalRef.current = handleClearTerminal;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isSaveModalOpen) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void handleRunCodeRef.current();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        handleClearTerminalRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSaveModalOpen]);

  const handleJumpToEditorLine = (lineNumber: number) => {
    const editor = editorRef.current;
    if (!editor || !Number.isFinite(lineNumber) || lineNumber < 1) return;
    editor.revealLineInCenter(lineNumber);
    editor.setPosition({ lineNumber, column: 1 });
    editor.focus();
  };

  const handleResetLanguageTemplate = async () => {
    const defaultTemplate = TERMINAL_STARTER_CODE[selectedLang];
    runGenerationRef.current += 1;
    setInteractiveSession(null);
    setPyodideSession(null);
    setIsRunning(false);
    setRunningStatusMessage(null);
    setActiveCodeError(null);
    setActiveSavedSnippet(null);
    setCodeByLang((prev) => ({
      ...prev,
      [selectedLang]: defaultTemplate,
    }));
    if (selectedLang === 'sql') {
      await resetSqlJsDatabase();
      const res = await executeSqlJsQuery(defaultTemplate);
      setSqlResult(res);
    }
  };

  const handleLoadSavedSnippet = (snippet: SavedCodeRecord) => {
    const mappedLang = normalizeSavedLanguage(snippet.language);
    runGenerationRef.current += 1;
    setInteractiveSession(null);
    setPyodideSession(null);
    setIsRunning(false);
    setRunningStatusMessage(null);
    setActiveCodeError(null);
    setSelectedLang(mappedLang);
    setActiveSavedSnippet(snippet);
    setCodeByLang((prev) => ({
      ...prev,
      [mappedLang]: snippet.code,
    }));
    setConsoleOutput((prev) => ({
      ...prev,
      engineLabel: getDefaultEngineLabel(mappedLang),
    }));
    setTerminalEntries((prev) => [
      ...prev,
      makeEntry(
        'system',
        `Loaded saved snippet "${snippet.title}" (${getSavedLanguageFilename(
          snippet.language
        )})`,
        { prefix: '$' }
      ),
    ]);
  };

  const handleDeleteSavedSnippet = async (
    e: React.MouseEvent,
    snippet: SavedCodeRecord
  ) => {
    e.stopPropagation();
    if (!userId || deletingSnippetId) return;
    setDeletingSnippetId(snippet.id);
    const res = await deleteSavedCode({ id: snippet.id, userId });
    setDeletingSnippetId(null);
    if (res.error) {
      setSnippetsError(res.error);
      return;
    }
    setSavedSnippets((prev) => prev.filter((item) => item.id !== snippet.id));
    if (activeSavedSnippet?.id === snippet.id) {
      setActiveSavedSnippet(null);
    }
  };

  const handleCreateNewBuffer = () => {
    runGenerationRef.current += 1;
    setInteractiveSession(null);
    setPyodideSession(null);
    setIsRunning(false);
    setRunningStatusMessage(null);
    setActiveCodeError(null);
    setActiveSavedSnippet(null);
    setCodeByLang((prev) => ({
      ...prev,
      [selectedLang]: TERMINAL_STARTER_CODE[selectedLang],
    }));
    editorRef.current?.focus();
  };

  const handleSavedSuccess = (
    record: SavedCodeRecord,
    mode: 'created' | 'updated'
  ) => {
    setActiveSavedSnippet(record);
    void loadSavedSnippets();
    setSaveToast(
      mode === 'updated'
        ? `Updated "${record.title}" in Saved Codes.`
        : `Saved "${record.title}" to your account.`
    );
    window.setTimeout(() => {
      setSaveToast(null);
    }, 4500);
  };

  // Derived real telemetry values for Quantum Telemetry sidebar card
  const activeLatencyMs =
    selectedLang === 'sql'
      ? sqlResult?.executionTimeMs ?? null
      : consoleOutput.executionTimeMs;
  const maxTelemetryMs =
    runHistoryMs.length > 0 ? Math.max(...runHistoryMs) : 100;
  const telemetrySlots: (number | null)[] = Array.from({ length: 8 }, (_, idx) => {
    const offset = 8 - runHistoryMs.length;
    return idx >= offset ? runHistoryMs[idx - offset] : null;
  });
  const runtimeReadyStatus =
    isRunning || sqlLoading
      ? 'Executing'
      : Boolean(pyodideSession || interactiveSession)
      ? 'Awaiting STDIN'
      : selectedLang === 'python'
      ? isPyodideLoaded()
        ? 'Pyodide Warm'
        : 'Ready (Lazy WASM)'
      : selectedLang === 'sql'
      ? sqlResult
        ? 'SQLite Warm'
        : 'SQLite Ready'
      : selectedLang === 'web'
      ? 'Live DOM Active'
      : 'Sandbox Ready';

  const editorLineCount = currentCode.split('\n').length;

  return (
    <div className="relative space-y-6">
      {/* Subtle Obsidian Violet Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 right-8 w-80 h-56 rounded-full bg-violet-600/12 blur-3xl -z-10"
      />

      {/* Header & Polyglot Language Switcher Bar */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5 pb-2">
        <div className="space-y-2.5 min-w-0">
          {/* Module Badge Pills */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-500/15 border border-violet-400/35 text-violet-200 font-semibold tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
              <span>MODULE 04</span>
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-slate-300 tracking-wide">
              MONACO VS-DARK STUDIO &amp; RUNTIME
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.08] text-violet-300/90 tracking-wide">
              <Cpu className="w-3 h-3 text-violet-400" />
              <span>{currentLangMeta.runtimeChip}</span>
            </span>
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-white">
              Terminal &amp; Polyglot Execution Studio
            </h2>
            <p className="text-sm text-slate-400 mt-1.5 max-w-2xl leading-relaxed">
              Write and run C, C++, Java, Python, SQL, and Web with live inline terminal input, instant error highlighting, and cloud saved code buffers.
            </p>
          </div>
        </div>

        {/* Right Polyglot Language Pill Bar */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            role="tablist"
            aria-label="Terminal Languages"
            className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-2xl bg-[#0c0b16] border border-white/[0.08] shadow-[0_8px_30px_rgba(0,0,0,0.35)]"
          >
            <span className="px-2.5 text-[10px] font-mono font-semibold uppercase tracking-widest text-slate-500 select-none">
              Language:
            </span>
            {TERMINAL_LANGUAGES.map((l) => {
              const active = selectedLang === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleLanguageSwitch(l.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-r from-violet-500 to-purple-500 text-white shadow-[0_0_20px_rgba(139,92,246,0.45)]'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  {l.label}
                </button>
              );
            })}
          </div>

          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#0c0b16] border border-white/[0.08] text-[11px] font-mono text-violet-200/90">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
            <span>{currentLangMeta.versionTag}</span>
          </div>
        </div>
      </div>

      {/* Save Confirmation Toast */}
      {saveToast && (
        <div
          role="status"
          className="rounded-xl bg-emerald-950/35 border border-emerald-500/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-emerald-200"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{saveToast}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {onOpenSavedCodes && (
              <button
                type="button"
                onClick={onOpenSavedCodes}
                className="inline-flex items-center gap-1.5 text-violet-300 hover:text-violet-200 font-semibold cursor-pointer whitespace-nowrap"
              >
                <FolderCode className="w-3.5 h-3.5" />
                <span>View All Saved Codes</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSaveToast(null)}
              aria-label="Dismiss save confirmation"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Incoming Payload Notification (Theory Reader or Saved Snippet) */}
      {incomingPayload && !saveToast && (
        <div className="rounded-xl bg-[#0c0b16] border border-violet-500/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex items-center gap-2 min-w-0">
            <FileCode2 className="w-4 h-4 text-violet-400 shrink-0" />
            <span className="text-white font-semibold truncate">
              {activeSavedSnippet
                ? `Editing Saved Code: ${activeSavedSnippet.title}`
                : `Loaded: ${incomingPayload.filename}`}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-violet-300 truncate">
              {incomingPayload.chapterTitle}
            </span>
          </div>
          <span className="text-emerald-400 shrink-0">
            Ready in {currentLangMeta.label} Editor
          </span>
        </div>
      )}

      {/* Two-Column Obsidian Studio Grid (~72% Primary Editor+Terminal | ~28% Telemetry & Saved Snippets Sidebar) */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_316px] gap-6 items-start">
        {/* LEFT PRIMARY COLUMN: Monaco Editor Window + Interactive Execution Terminal / SQL / Web Output */}
        <div className="min-w-0 space-y-5">
          {/* TOP CARD: Monaco Code Editor Window */}
          <div className="rounded-2xl bg-[#0c0b16] border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col">
            {/* macOS Window Chrome + Filename Tab + Actions */}
            <div className="px-4 py-3 bg-[#0a0914] border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono min-w-0">
                {/* macOS Window Dots */}
                <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                </div>

                {/* Active File & Runtime Pill */}
                <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] min-w-0">
                  <Code2 className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                  <span className="text-white font-semibold whitespace-nowrap">
                    {currentLangMeta.filename}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-violet-300/90 text-[11px] whitespace-nowrap">
                    {currentLangMeta.badge}
                  </span>
                </div>

                {activeSavedSnippet && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-500/15 border border-violet-400/30 text-violet-200 text-[11px] truncate max-w-[200px]">
                    <Check className="w-3 h-3 text-violet-300 shrink-0" />
                    <span className="truncate">{activeSavedSnippet.title}</span>
                  </span>
                )}
              </div>

              {/* Action Buttons: SAVE CODE, RESET, Glowing Violet RUN CODE */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsSaveModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-slate-200 hover:text-white border border-white/[0.09] text-[11px] font-mono font-semibold uppercase tracking-wide inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5 text-violet-300" />
                  <span>Save Code</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetLanguageTemplate}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-slate-300 hover:text-white border border-white/[0.09] text-[11px] font-mono font-semibold uppercase tracking-wide inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>

                <button
                  type="button"
                  disabled={isRunning || sqlLoading || isRunCooldown}
                  onClick={() => void handleRunCode()}
                  title={
                    isRunCooldown && !isRunning
                      ? 'Cooldown active (2.5s) to prevent rapid duplicate runs'
                      : 'Run Code (Ctrl+Enter)'
                  }
                  className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-violet-500 via-purple-500 to-violet-600 hover:from-violet-400 hover:to-purple-500 text-white font-display font-bold text-xs uppercase tracking-wide inline-flex items-center gap-1.5 shadow-[0_0_24px_rgba(139,92,246,0.45)] cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {isRunning || sqlLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  )}
                  <span>
                    {isRunning || sqlLoading
                      ? 'Running...'
                      : isRunCooldown
                      ? 'Cooldown...'
                      : 'Run Code'}
                  </span>
                </button>
              </div>
            </div>

            {/* Instant Code Editor Error Banner (auto-clears on edit or new run) */}
            {activeCodeError && (
              <div
                role="alert"
                className="px-4 py-2.5 bg-rose-950/45 border-b border-rose-500/40 flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span className="font-semibold text-rose-200 whitespace-nowrap">
                    {activeCodeError.errorType}
                  </span>
                  {activeCodeError.lineNumber !== null && (
                    <>
                      <span className="text-rose-500/60" aria-hidden="true">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleJumpToEditorLine(activeCodeError.lineNumber!)
                        }
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/45 text-rose-100 font-semibold cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <Crosshair className="w-3 h-3" />
                        <span>Line {activeCodeError.lineNumber}</span>
                      </button>
                    </>
                  )}
                  <span className="text-rose-500/60" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-rose-100 break-words">
                    {activeCodeError.message}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveCodeError(null)}
                  aria-label="Dismiss editor error highlight"
                  className="p-1 rounded text-rose-300/80 hover:text-white hover:bg-rose-500/20 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Monaco Editor Container (vs-dark theme) */}
            <div className="relative bg-[#1e1e1e] min-h-[390px]">
              <Editor
                height="390px"
                theme="vs-dark"
                language={currentLangMeta.monacoLang}
                value={currentCode}
                onChange={handleCodeChange}
                onMount={(editor, monaco) => {
                  const typedEditor = editor as unknown as MonacoEditorLike;
                  editorRef.current = typedEditor;
                  monacoRef.current = monaco as unknown as MonacoNamespaceLike;
                  typedEditor.onDidChangeCursorPosition?.((e) => {
                    setCursorPos({
                      line: e.position.lineNumber,
                      col: e.position.column,
                    });
                  });
                }}
                loading={
                  <textarea
                    aria-label="Terminal Code Editor"
                    value={currentCode}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    className="w-full h-[390px] bg-[#1e1e1e] text-slate-100 font-mono text-xs sm:text-sm p-4 outline-none border-none resize-none"
                  />
                }
                options={{
                  minimap: { enabled: false },
                  fontSize: 13,
                  fontFamily: 'JetBrains Mono, monospace',
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  glyphMargin: true,
                  padding: { top: 14, bottom: 14 },
                }}
              />
            </div>

            {/* Editor Bottom Status Bar */}
            <div className="px-4 py-2 bg-[#0a0914] border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
                  <span>Theme: vs-dark (@monaco-editor/react)</span>
                </span>
                <span className="text-slate-700 hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="text-violet-300/85 hidden sm:inline">
                  {currentLangMeta.badge}
                </span>
              </div>
              <div className="flex items-center gap-3 tabular-nums text-slate-400">
                <span>
                  Ln {cursorPos.line}, Col {cursorPos.col}
                </span>
                <span className="text-slate-700" aria-hidden="true">
                  ·
                </span>
                <span>Lines: {editorLineCount}</span>
                <span className="text-slate-700" aria-hidden="true">
                  ·
                </span>
                <span>UTF-8</span>
              </div>
            </div>
          </div>

          {/* BOTTOM CARD: Mode-Specific Output (Interactive Terminal / SQL Results / Web Preview) */}
          {selectedLang === 'web' ? (
            /* WEB MODE: Live Sandboxed Preview Iframe */
            <div className="rounded-2xl bg-[#0c0b16] border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col">
              <div className="px-4 py-3 bg-[#0a0914] border-b border-white/[0.07] flex items-center justify-between text-xs font-mono">
                <div className="flex items-center gap-2 text-slate-200">
                  <Globe className="w-4 h-4 text-violet-400" />
                  <span className="font-semibold">
                    Live Web Preview (HTML / CSS / JS)
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>Live DOM Active</span>
                </span>
              </div>

              <div className="p-4 bg-[#06050d]">
                <iframe
                  title="Terminal Web Live Preview"
                  srcDoc={currentCode}
                  sandbox="allow-scripts"
                  className="w-full h-[360px] rounded-xl border border-white/[0.08] bg-[#06050d]"
                />
              </div>

              <div className="px-4 py-2.5 bg-[#0a0914] border-t border-white/[0.07] flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>Sandboxed iframe (allow-scripts)</span>
                <span>Auto-syncs with Monaco Editor</span>
              </div>
            </div>
          ) : selectedLang === 'sql' ? (
            /* SQL MODE: sql.js (SQLite WebAssembly) Pre-loaded Tables & HTML Results Table */
            <div className="rounded-2xl bg-[#0c0b16] border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col">
              <div className="px-4 py-3 bg-[#0a0914] border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-mono text-violet-300">
                  <Database className="w-4 h-4 text-violet-400" />
                  <span className="font-semibold">
                    SQL.JS (SQLITE WEBASSEMBLY) RESULTS
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  Tables: students, courses, submissions, problems
                </span>
              </div>

              <div className="p-4 bg-[#06050d] space-y-3.5">
                {/* Preset SQL Buttons for SELECT, JOIN, CREATE TABLE */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {TERMINAL_SQL_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={async () => {
                        setActiveCodeError(null);
                        setCodeByLang((prev) => ({
                          ...prev,
                          sql: preset.query,
                        }));
                        setSqlLoading(true);
                        const res = await executeSqlJsQuery(preset.query);
                        setSqlResult(res);
                        setSqlLoading(false);
                        recordRunTelemetry(res.executionTimeMs ?? 2);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0c0b16] hover:bg-violet-500/15 border border-white/[0.08] hover:border-violet-400/35 text-xs font-mono text-violet-200 cursor-pointer transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {sqlResult?.message && (
                  <div className="px-3 py-2 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-xs font-mono text-emerald-300">
                    {sqlResult.message}
                  </div>
                )}

                {/* HTML Results Table */}
                <div className="rounded-xl bg-[#0c0b16] border border-white/[0.08] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#0a0914] border-b border-white/[0.07] flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-300">
                      HTML Query Results Table
                    </span>
                    <span className="text-emerald-400 tabular-nums">
                      {sqlResult?.error
                        ? 'Query Error'
                        : `${sqlResult?.rowCount ?? 0} rows · ${
                            sqlResult?.executionTimeMs ?? 1
                          }ms`}
                    </span>
                  </div>

                  {sqlResult?.error ? (
                    <div className="p-4 text-xs font-mono text-rose-400 flex items-start gap-2">
                      <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{sqlResult.error}</span>
                    </div>
                  ) : sqlResult && sqlResult.columns.length > 0 ? (
                    <div className="overflow-x-auto max-h-[260px]">
                      <table
                        aria-label="SQLite Query Results Table"
                        className="w-full text-left border-collapse text-xs font-mono"
                      >
                        <thead>
                          <tr className="border-b border-white/[0.07] bg-[#0a0914] text-violet-300">
                            {sqlResult.columns.map((col) => (
                              <th
                                key={col}
                                className="py-2.5 px-3 font-semibold whitespace-nowrap"
                              >
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05] tabular-nums">
                          {sqlResult.rows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="hover:bg-white/[0.03] transition-colors"
                            >
                              {sqlResult.columns.map((col) => (
                                <td
                                  key={col}
                                  className="py-2 px-3 text-slate-200 whitespace-nowrap"
                                >
                                  {String(row[col] ?? 'NULL')}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-4 text-xs font-mono text-slate-400">
                      Click &quot;Run Code&quot; to execute your SQLite query and view the HTML results table.
                    </div>
                  )}
                </div>
              </div>

              <div className="px-4 py-2.5 bg-[#0a0914] border-t border-white/[0.07] flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>Engine: sql.js (SQLite 3 WebAssembly)</span>
                <span>Supports SELECT, JOIN, CREATE TABLE, INSERT</span>
              </div>
            </div>
          ) : (
            /* C, C++, JAVA, PYTHON MODE: Full-Width Obsidian Interactive Terminal */
            <InteractiveTerminalPanel
              language={selectedLang}
              filename={currentLangMeta.filename}
              userName={userName}
              entries={terminalEntries}
              isRunning={isRunning}
              runningStatusMessage={runningStatusMessage}
              awaitingInput={Boolean(pyodideSession || interactiveSession)}
              activePromptLabel={
                pyodideSession
                  ? pyodideSession.activePrompt
                  : interactiveSession?.activePrompt ?? null
              }
              promptSequenceKey={promptSequenceKey}
              exitCode={consoleOutput.exitCode}
              executionTimeMs={consoleOutput.executionTimeMs}
              engineLabel={consoleOutput.engineLabel}
              onSubmitInlineStdin={handleSubmitInlineStdin}
              onSubmitShellCommand={handleSubmitShellCommand}
              onStopExecution={handleStopExecution}
              onClearOutput={handleClearTerminal}
              onJumpToLine={handleJumpToEditorLine}
              hasErrorOutput={Boolean(consoleOutput.stderr)}
              isLoadingAiDebug={isLoadingAiDebug}
              aiDebugOutput={aiDebugOutput}
              aiDebugMissingKey={aiDebugMissingKey}
              aiDebugError={aiDebugError}
              onExplainError={handleExplainTerminalError}
              onClearAiDebug={() => setAiDebugOutput(null)}
              onDismissMissingKey={() => setAiDebugMissingKey(false)}
              onDismissAiError={() => setAiDebugError(null)}
              onOpenApiKeyModal={onOpenApiKeyModal}
            />
          )}
        </div>

        {/* RIGHT SIDEBAR COLUMN (~28%): Quantum Telemetry + Real Saved Snippets + Inline STDIN Guide */}
        <aside className="min-w-0 space-y-5">
          {/* Card 1: Quantum Telemetry (wired to real client execution metrics) */}
          <div className="rounded-2xl bg-[#0c0b16] border border-white/[0.08] p-4 shadow-[0_16px_40px_rgba(0,0,0,0.4)] space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-display font-semibold text-white">
                <Activity className="w-4 h-4 text-violet-400 shrink-0" />
                <span>Quantum Telemetry</span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-400/35 text-[10px] font-mono font-semibold text-violet-200 tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
                <span>LIVE</span>
              </span>
            </div>

            {/* Runtime State Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-slate-400">Runtime Engine</span>
                <span className="text-violet-200 font-semibold">
                  {runtimeReadyStatus}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 bg-gradient-to-r from-violet-500 via-purple-400 to-fuchsia-400 ${
                    isRunning || sqlLoading
                      ? 'w-4/5 animate-pulse'
                      : totalRuns > 0
                      ? 'w-2/3'
                      : 'w-1/3'
                  }`}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span>Active: {currentLangMeta.filename}</span>
                <span className="tabular-nums">
                  {editorLineCount} {editorLineCount === 1 ? 'line' : 'lines'}
                </span>
              </div>
            </div>

            {/* Real Latency & Sandbox Tiles */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#06050d] border border-white/[0.07] p-2.5 space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
                  Latency
                </span>
                <span className="text-sm font-mono font-bold text-white tabular-nums block">
                  {activeLatencyMs !== null ? `${activeLatencyMs} ms` : '—'}
                </span>
                <span className="text-[10px] font-mono text-slate-400 block truncate">
                  {totalRuns} {totalRuns === 1 ? 'run' : 'runs'} logged
                </span>
              </div>

              <div className="rounded-xl bg-[#06050d] border border-white/[0.07] p-2.5 space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
                  Sandbox
                </span>
                <span className="text-sm font-mono font-bold text-violet-200 block">
                  {currentLangMeta.sandboxMode}
                </span>
                <span className="text-[10px] font-mono text-slate-400 block truncate">
                  {currentLangMeta.sandboxLabel}
                </span>
              </div>
            </div>

            {/* Real Run Activity Sparkline */}
            <div className="space-y-2 pt-0.5">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-500">
                <span>Run Activity (Recent)</span>
                <span className="tabular-nums text-slate-400">
                  {runHistoryMs.length}/8
                </span>
              </div>
              <div
                aria-label="Recent execution latency activity"
                className="h-12 px-2.5 pb-1.5 pt-1 rounded-xl bg-[#06050d] border border-white/[0.07] flex items-end justify-between gap-1.5"
              >
                {telemetrySlots.map((ms, idx) => {
                  const isLatest =
                    ms !== null && idx === telemetrySlots.length - 1;
                  return (
                    <div
                      key={idx}
                      title={ms !== null ? `Run latency: ${ms} ms` : 'Idle slot'}
                      className={`flex-1 rounded-t-md transition-all duration-300 ${getTelemetryBarHeightClass(
                        ms,
                        maxTelemetryMs
                      )} ${
                        isLatest
                          ? 'bg-gradient-to-t from-violet-600 to-purple-300 shadow-[0_0_12px_rgba(167,139,250,0.55)]'
                          : ms !== null
                          ? 'bg-violet-500/55'
                          : 'bg-white/[0.07]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Card 2: Saved Snippets (Real Supabase saved_codes CRUD) */}
          <div className="rounded-2xl bg-[#0c0b16] border border-white/[0.08] p-4 shadow-[0_16px_40px_rgba(0,0,0,0.4)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-display font-semibold text-white">
                <Cloud className="w-4 h-4 text-violet-400 shrink-0" />
                <span>Saved Snippets</span>
              </div>
              <div className="flex items-center gap-1.5">
                {userId && (
                  <button
                    type="button"
                    onClick={() => void loadSavedSnippets()}
                    disabled={snippetsLoading}
                    title="Refresh saved snippets"
                    aria-label="Refresh saved snippets"
                    className="p-1 rounded-md text-slate-400 hover:text-violet-200 hover:bg-white/[0.05] cursor-pointer transition-colors disabled:opacity-45"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        snippetsLoading ? 'animate-spin' : ''
                      }`}
                    />
                  </button>
                )}
                {onOpenSavedCodes && (
                  <button
                    type="button"
                    onClick={onOpenSavedCodes}
                    className="text-[11px] font-mono text-violet-300 hover:text-violet-200 cursor-pointer"
                  >
                    Manage
                  </button>
                )}
              </div>
            </div>

            {!userId ? (
              <div className="rounded-xl bg-[#06050d] border border-white/[0.07] p-3 text-xs font-mono text-slate-400 leading-relaxed">
                Sign in to save, load, and sync your personal code buffers across sessions.
              </div>
            ) : snippetsLoading && savedSnippets.length === 0 ? (
              <div className="space-y-2">
                {[0, 1, 2].map((skeletonIdx) => (
                  <div
                    key={skeletonIdx}
                    className="h-14 rounded-xl bg-white/[0.03] border border-white/[0.06] animate-pulse"
                  />
                ))}
              </div>
            ) : snippetsError ? (
              <div className="rounded-xl bg-rose-950/30 border border-rose-500/35 p-3 text-xs font-mono text-rose-200 space-y-2">
                <p>{snippetsError}</p>
                <button
                  type="button"
                  onClick={() => void loadSavedSnippets()}
                  className="text-[11px] text-violet-300 hover:text-violet-200 underline cursor-pointer"
                >
                  Retry sync
                </button>
              </div>
            ) : savedSnippets.length === 0 ? (
              <div className="rounded-xl bg-[#06050d] border border-white/[0.07] p-3.5 text-xs font-mono text-slate-400 leading-relaxed">
                No cloud snippets saved yet. Click{' '}
                <span className="text-violet-300 font-semibold">Save Code</span>{' '}
                above to store your current buffer.
              </div>
            ) : (
              <div className="space-y-2 max-h-[248px] overflow-y-auto pr-0.5">
                {savedSnippets.map((snippet) => {
                  const isActive = activeSavedSnippet?.id === snippet.id;
                  const isDeleting = deletingSnippetId === snippet.id;
                  const snippetLines = snippet.code.split('\n').length;
                  return (
                    <div
                      key={snippet.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleLoadSavedSnippet(snippet)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleLoadSavedSnippet(snippet);
                        }
                      }}
                      className={`group w-full text-left rounded-xl p-3 border transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                        isActive
                          ? 'bg-violet-500/12 border-violet-400/45 shadow-[0_0_20px_rgba(139,92,246,0.16)]'
                          : 'bg-[#06050d] hover:bg-white/[0.04] border-white/[0.07] hover:border-white/[0.14]'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p
                          className={`text-xs font-mono font-semibold truncate ${
                            isActive ? 'text-white' : 'text-slate-200'
                          }`}
                        >
                          {snippet.title}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 truncate">
                          {getSavedLanguageFilename(snippet.language)} ·{' '}
                          {getSavedLanguageLabel(snippet.language)} ·{' '}
                          {snippetLines}L
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isActive && (
                          <span
                            title="Active buffer"
                            className="w-6 h-6 rounded-full bg-violet-500 text-white inline-flex items-center justify-center shadow-[0_0_12px_rgba(139,92,246,0.55)]"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={(e) => void handleDeleteSavedSnippet(e, snippet)}
                          title={`Delete "${snippet.title}"`}
                          aria-label={`Delete saved snippet ${snippet.title}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-300 hover:bg-rose-500/15 opacity-75 group-hover:opacity-100 transition-all cursor-pointer disabled:opacity-40"
                        >
                          {isDeleting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={handleCreateNewBuffer}
              className="w-full py-2.5 px-3 rounded-xl bg-white/[0.04] hover:bg-violet-500/15 border border-white/[0.09] hover:border-violet-400/40 text-xs font-mono font-semibold uppercase tracking-wider text-slate-200 hover:text-violet-100 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-violet-400" />
              <span>Create New Buffer</span>
            </button>
          </div>

          {/* Card 3: Inline Interactive STDIN Guide + Live Shortcuts */}
          <div className="rounded-2xl bg-[#0c0b16] border border-white/[0.08] p-4 shadow-[0_16px_40px_rgba(0,0,0,0.4)] space-y-3">
            <div className="flex items-center gap-2 text-xs font-display font-semibold text-white">
              <Keyboard className="w-4 h-4 text-violet-400 shrink-0" />
              <span>Inline Interactive STDIN</span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Input prompts such as{' '}
              <code className="px-1.5 py-0.5 rounded bg-white/[0.06] text-violet-200 font-mono text-[11px]">
                input()
              </code>
              ,{' '}
              <code className="px-1.5 py-0.5 rounded bg-white/[0.06] text-violet-200 font-mono text-[11px]">
                scanf()
              </code>
              , or{' '}
              <code className="px-1.5 py-0.5 rounded bg-white/[0.06] text-violet-200 font-mono text-[11px]">
                cin
              </code>{' '}
              pause execution and accept keystrokes directly inline inside the console without popups.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-mono text-slate-500">
                Shortcuts:
              </span>
              <button
                type="button"
                onClick={() => void handleRunCode()}
                disabled={isRunning || sqlLoading || isRunCooldown}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#06050d] hover:bg-violet-500/15 border border-white/[0.09] hover:border-violet-400/40 text-[11px] font-mono text-slate-200 cursor-pointer transition-colors disabled:opacity-45"
              >
                <span className="text-violet-300 font-semibold">Ctrl+Enter</span>
                <span className="text-slate-400">(Run)</span>
              </button>
              <button
                type="button"
                onClick={handleClearTerminal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#06050d] hover:bg-violet-500/15 border border-white/[0.09] hover:border-violet-400/40 text-[11px] font-mono text-slate-200 cursor-pointer transition-colors"
              >
                <span className="text-violet-300 font-semibold">Ctrl+L</span>
                <span className="text-slate-400">(Clear)</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Save Code to Account Modal */}
      <SaveCodeModal
        isOpen={isSaveModalOpen}
        userId={userId}
        language={selectedLang}
        code={currentCode}
        activeSavedSnippet={activeSavedSnippet}
        onClose={() => setIsSaveModalOpen(false)}
        onSaved={handleSavedSuccess}
      />
    </div>
  );
};

// ============================================================================
// 5. QUIZ & PRACTICE VIEW (Curriculum Tool 5: Quiz Session)
// ============================================================================
const QUIZ_DIFFICULTY_CARDS: {
  level: QuizDifficulty;
  description: string;
  dotClass: string;
}[] = [
  {
    level: 'Easy',
    description: 'Core fundamentals & syntax',
    dotClass: 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.75)]',
  },
  {
    level: 'Medium',
    description: 'Pointers, algorithms & edge cases',
    dotClass: 'bg-violet-300 shadow-[0_0_12px_rgba(196,181,253,0.9)]',
  },
  {
    level: 'Hard',
    description: 'Deep memory, concurrency & optimization',
    dotClass: 'bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.75)]',
  },
];

function parseQuizQuestionContent(
  rawQuestion: string,
  explicitCodeSnippet?: string
): {
  promptText: string;
  codeLines: string[];
} {
  const trimmed = (rawQuestion || '').trim();
  const explicitCode = (explicitCodeSnippet || '').trim();
  if (explicitCode.length > 0) {
    return {
      promptText: trimmed,
      codeLines: explicitCode.split('\n'),
    };
  }

  const fencedMatch = trimmed.match(/```(?:\w+)?\n([\s\S]*?)```/);
  if (fencedMatch) {
    const code = fencedMatch[1].replace(/\n$/, '');
    const promptText = trimmed.replace(fencedMatch[0], '').trim();
    return {
      promptText: promptText || 'Analyze the following code snippet:',
      codeLines: code.split('\n'),
    };
  }

  const lines = trimmed.split('\n');
  if (lines.length > 1) {
    const firstLine = lines[0].trim();
    const rest = lines.slice(1).filter((l, idx) => idx > 0 || l.trim().length > 0);
    if (rest.length > 0) {
      return {
        promptText: firstLine,
        codeLines: rest,
      };
    }
  }

  return { promptText: trimmed, codeLines: [] };
}

function renderInlineCodeText(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="mx-0.5 px-2 py-0.5 rounded-md bg-white/[0.07] border border-white/[0.09] font-mono text-[0.84em] text-violet-200 align-baseline"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const QuizPracticeView: React.FC<{
  onAwardXp: (amount: number, reason: string) => void;
  completedTopics: string[];
  onCompleteTopic: (topicKey: string) => void;
  onOpenApiKeyModal?: () => void;
}> = ({ onAwardXp, completedTopics, onCompleteTopic, onOpenApiKeyModal }) => {
  // Dynamically sourced language tracks from src/data/quizzes/*.json
  const availableTracks = QUIZ_BANK_TRACKS;

  // Two-stage Stitch flow: 'setup' (Quick Quiz launcher) -> 'active' (Question Studio)
  const [quizStage, setQuizStage] = useState<'setup' | 'active'>('setup');

  // Selected language, difficulty, and Screen 2 dynamic topic filter ('all' or a topicId)
  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    availableTracks[0]?.id || 'c'
  );
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('Medium');
  const [selectedTopicFilter, setSelectedTopicFilter] = useState<string>('all');
  const [currentIdx, setCurrentIdx] = useState<number>(0);

  // Pending radio choice before clicking "Check Answer"
  const [pendingSelection, setPendingSelection] = useState<number | null>(null);

  // Answers stored per unique question ID so switching between 'All' and individual topic pills preserves progress
  const [answersByQuestionId, setAnswersByQuestionId] = useState<
    Record<string, number>
  >({});
  const [awardedQuestionIds, setAwardedQuestionIds] = useState<string[]>([]);
  const [showScoreBreakdown, setShowScoreBreakdown] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);

  // BYOK AI Quiz Assist states (optional — static quizzes remain 100% usable without a key)
  const [aiQuizExplanation, setAiQuizExplanation] = useState<string | null>(null);
  const [isLoadingAiExplain, setIsLoadingAiExplain] = useState<boolean>(false);
  const [aiGeneratedQ, setAiGeneratedQ] = useState<{
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  } | null>(null);
  const [aiGeneratedChoice, setAiGeneratedChoice] = useState<number | null>(null);
  const [isGeneratingAiQ, setIsGeneratingAiQ] = useState<boolean>(false);
  const [quizMissingKey, setQuizMissingKey] = useState<boolean>(false);
  const [quizAiError, setQuizAiError] = useState<ByokErrorInfo | null>(null);

  // Interactive Quiz Timer (180 seconds = 03:00 countdown + elapsed tracking)
  const QUIZ_DURATION_SECONDS = 180;
  const [secondsLeft, setSecondsLeft] = useState<number>(QUIZ_DURATION_SECONDS);
  const [timerRunning, setTimerRunning] = useState<boolean>(true);

  const activeTrack = getQuizTrackById(selectedTrackId);
  const difficultyQuestions = filterQuizQuestionsByDifficulty(
    activeTrack,
    difficulty
  );
  const uniqueTopicPills = getUniqueTopicsForQuestions(difficultyQuestions);

  // Active filtered questions for Screen 2 ('all' or specific topic pill)
  const activeQuestions =
    selectedTopicFilter === 'all'
      ? difficultyQuestions
      : difficultyQuestions.filter((q) => q.topicId === selectedTopicFilter);

  const safeIdx =
    currentIdx >= 0 && currentIdx < activeQuestions.length ? currentIdx : 0;
  const currentQuestion = activeQuestions[safeIdx];

  // Countdown timer effect (runs only while actively inside a non-empty quiz session)
  useEffect(() => {
    if (
      quizStage !== 'active' ||
      !timerRunning ||
      showScoreBreakdown ||
      activeQuestions.length === 0
    ) {
      return;
    }
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setShowScoreBreakdown(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [quizStage, timerRunning, showScoreBreakdown, activeQuestions.length]);

  const formatTimer = (totalSec: number): string => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // Select track on Screen 1
  const handleSelectTrack = (newTrackId: string) => {
    setSelectedTrackId(newTrackId);
    setSelectedTopicFilter('all');
    setCurrentIdx(0);
    setPendingSelection(null);
    setShowScoreBreakdown(false);
    setShowHint(false);
    setAiQuizExplanation(null);
  };

  // Start / Restart Quiz with selected Track & Difficulty
  const handleStartQuiz = (resetCurrentSetAnswers: boolean = false) => {
    if (resetCurrentSetAnswers && activeQuestions.length > 0) {
      const idsToClear = new Set(activeQuestions.map((q) => q.id));
      setAnswersByQuestionId((prev) => {
        const next: Record<string, number> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (!idsToClear.has(k)) {
            next[k] = v;
          }
        }
        return next;
      });
    }
    if (
      selectedTopicFilter !== 'all' &&
      !uniqueTopicPills.some((t) => t.id === selectedTopicFilter)
    ) {
      setSelectedTopicFilter('all');
    }
    setCurrentIdx(0);
    setPendingSelection(null);
    setShowScoreBreakdown(false);
    setShowHint(false);
    setAiQuizExplanation(null);
    setSecondsLeft(QUIZ_DURATION_SECONDS);
    setTimerRunning(true);
    setQuizStage('active');
  };

  // Switch Screen 2 dynamic topic pill ('all' or specific topicId)
  const handleSelectTopicFilter = (topicFilterId: string) => {
    setSelectedTopicFilter(topicFilterId);
    setCurrentIdx(0);
    setPendingSelection(null);
    setShowScoreBreakdown(false);
    setShowHint(false);
    setAiQuizExplanation(null);
  };

  // Commit answer verification & award +10 XP once per correct question
  const handleSelectOption = (optionIndex: number) => {
    if (!currentQuestion) return;
    setAnswersByQuestionId((prev) => ({
      ...prev,
      [currentQuestion.id]: optionIndex,
    }));
    setPendingSelection(null);

    const isCorrect = optionIndex === currentQuestion.correctIndex;
    if (isCorrect && !awardedQuestionIds.includes(currentQuestion.id)) {
      setAwardedQuestionIds((prev) => [...prev, currentQuestion.id]);
      onCompleteTopic(`${activeTrack.name}: ${currentQuestion.topicTitle}`);
      onAwardXp(
        XP_REWARDS.QUIZ_CORRECT,
        `Quiz Correct: ${activeTrack.name} · ${currentQuestion.topicTitle}`
      );
    }
  };

  const scoreBreakdown = calculateQuizScoreBreakdown(
    activeQuestions,
    answersByQuestionId
  );
  const difficultyBreakdown = calculateQuizScoreBreakdown(
    difficultyQuestions,
    answersByQuestionId
  );
  const timeElapsedSeconds = QUIZ_DURATION_SECONDS - secondsLeft;
  const selectedAnswerForCurrent = currentQuestion
    ? answersByQuestionId[currentQuestion.id]
    : undefined;
  const isCurrentAnswered = selectedAnswerForCurrent !== undefined;
  const progressPercent =
    activeQuestions.length > 0
      ? Math.round((scoreBreakdown.answeredCount / activeQuestions.length) * 100)
      : 0;

  const goToQuestionIndex = (idx: number) => {
    setShowScoreBreakdown(false);
    setCurrentIdx(idx);
    setPendingSelection(null);
    setShowHint(false);
    setAiQuizExplanation(null);
  };

  const handleGoPrevious = () => {
    if (safeIdx > 0) {
      goToQuestionIndex(safeIdx - 1);
    }
  };

  const handleGoNextOrFinish = () => {
    if (safeIdx < activeQuestions.length - 1) {
      goToQuestionIndex(safeIdx + 1);
    } else {
      setShowScoreBreakdown(true);
    }
  };

  const handleSkipQuestion = () => {
    const nextUnansweredAfter = activeQuestions.findIndex(
      (q, i) => i > safeIdx && answersByQuestionId[q.id] === undefined
    );
    if (nextUnansweredAfter !== -1) {
      goToQuestionIndex(nextUnansweredAfter);
      return;
    }
    const nextUnansweredBefore = activeQuestions.findIndex(
      (q, i) => i < safeIdx && answersByQuestionId[q.id] === undefined
    );
    if (nextUnansweredBefore !== -1) {
      goToQuestionIndex(nextUnansweredBefore);
      return;
    }
    handleGoNextOrFinish();
  };

  const handleAiExplain = async () => {
    if (!currentQuestion) return;
    if (!hasUserGeminiKey()) {
      setQuizMissingKey(true);
      setQuizAiError(null);
      return;
    }
    setIsLoadingAiExplain(true);
    setQuizMissingKey(false);
    setQuizAiError(null);
    try {
      const prompt = [
        `You are a concise computer science tutor helping a student with a ${activeTrack.name} (${currentQuestion.topicTitle}) multiple-choice question.`,
        `Question: ${currentQuestion.question}`,
        `Options:\n${currentQuestion.options
          .map((opt, idx) => `${String.fromCharCode(65 + idx)}. ${opt}`)
          .join('\n')}`,
        `Give a clear 3-bullet explanation of the core concept and how to reason through the options without clutter.`,
      ].join('\n\n');
      const { text } = await generateByokContent({ contents: prompt });
      setAiQuizExplanation(text);
    } catch (err: unknown) {
      const info =
        err instanceof ByokGeminiError
          ? err.info
          : classifyByokError(err);
      if (info.code === 'NO_API_KEY') {
        setQuizMissingKey(true);
      } else {
        setQuizAiError(info);
      }
    } finally {
      setIsLoadingAiExplain(false);
    }
  };

  const handleAiGenerateQuestion = async () => {
    if (!hasUserGeminiKey()) {
      setQuizMissingKey(true);
      setQuizAiError(null);
      return;
    }
    setIsGeneratingAiQ(true);
    setQuizMissingKey(false);
    setQuizAiError(null);
    setAiGeneratedChoice(null);
    const activeTopicName =
      currentQuestion?.topicTitle || activeTrack.topics[0]?.title || activeTrack.name;
    try {
      const prompt = [
        `Generate 1 ${difficulty} multiple-choice coding question for ${activeTrack.name} — ${activeTopicName}.`,
        `Return ONLY raw valid JSON with no markdown fences using this exact schema:`,
        `{"question":"string","options":["A","B","C","D"],"correctIndex":0,"explanation":"string"}`,
      ].join('\n');
      const { text } = await generateByokContent({ contents: prompt });
      const cleaned = text
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      if (
        typeof parsed?.question === 'string' &&
        Array.isArray(parsed?.options) &&
        parsed.options.length >= 2 &&
        typeof parsed?.correctIndex === 'number'
      ) {
        setAiGeneratedQ({
          question: parsed.question,
          options: parsed.options.map(String).slice(0, 4),
          correctIndex: Math.max(
            0,
            Math.min(parsed.options.length - 1, parsed.correctIndex)
          ),
          explanation: String(
            parsed.explanation || 'Review the core language specification.'
          ),
        });
      } else {
        setAiQuizExplanation(text);
      }
    } catch (err: unknown) {
      const info =
        err instanceof ByokGeminiError
          ? err.info
          : classifyByokError(err);
      if (info.code === 'NO_API_KEY') {
        setQuizMissingKey(true);
      } else {
        setQuizAiError(info);
      }
    } finally {
      setIsGeneratingAiQ(false);
    }
  };

  // ==========================================================================
  // STAGE 1: QUICK QUIZ CHALLENGE LAUNCHER (Matches Stitch Quiz-1)
  // ==========================================================================
  if (quizStage === 'setup') {
    const hasInProgressSession = difficultyBreakdown.answeredCount > 0;
    const isEmptySelection = difficultyQuestions.length === 0;

    return (
      <div className="relative max-w-[980px] mx-auto w-full py-2 sm:py-5">
        {/* Soft Violet Ambient Top Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-[72%] h-40 rounded-full bg-violet-600/22 blur-3xl -z-10"
        />

        <section
          aria-label="Quick Quiz Setup"
          className="relative rounded-[28px] bg-[#0c0b14]/95 border border-white/[0.09] shadow-[0_24px_70px_rgba(0,0,0,0.65)] overflow-hidden px-6 sm:px-12 py-10 sm:py-12"
        >
          {/* Luminous Top Rim & Radial Violet Wash */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/55 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_62%_90%_at_50%_0%,rgba(139,92,246,0.18)_0%,transparent_72%)]"
          />

          {/* Centered Title & Subtitle */}
          <div className="relative text-center space-y-2.5">
            <h1 className="text-3xl sm:text-[42px] font-display font-bold tracking-tight text-white leading-tight text-balance">
              Quick Quiz
            </h1>
            <p className="text-sm sm:text-[15px] text-slate-400">
              Choose your challenge level and test your intuition.
            </p>
          </div>

          {/* Centered Language / Track Selector Pills (Dynamically populated from src/data/quizzes/) */}
          <div
            role="tablist"
            aria-label="Select Quiz Language Track"
            className="relative mt-7 flex flex-wrap items-center justify-center gap-2"
          >
            {availableTracks.map((track) => {
              const isSelected = track.id === selectedTrackId;
              return (
                <button
                  key={track.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectTrack(track.id)}
                  className={`px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
                    isSelected
                      ? 'bg-[#1f1338] border border-violet-400/80 text-white shadow-[0_0_20px_rgba(168,85,247,0.42)]'
                      : 'bg-[#14131e] border border-white/[0.07] text-slate-400 hover:text-white hover:border-white/[0.16]'
                  }`}
                >
                  {track.shortLabel}
                </button>
              );
            })}
          </div>

          {/* 3-Column Challenge Level Cards (Easy / Medium / Hard) */}
          <div
            role="radiogroup"
            aria-label="Choose Challenge Difficulty"
            className="relative mt-9 grid grid-cols-1 md:grid-cols-3 gap-5 max-w-[800px] mx-auto"
          >
            {QUIZ_DIFFICULTY_CARDS.map((card) => {
              const isActive = difficulty === card.level;
              const levelCount = filterQuizQuestionsByDifficulty(
                activeTrack,
                card.level
              ).length;
              return (
                <button
                  key={card.level}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  onClick={() => {
                    setDifficulty(card.level);
                    setSelectedTopicFilter('all');
                    setCurrentIdx(0);
                    setPendingSelection(null);
                  }}
                  className={`group min-h-[148px] p-6 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
                    isActive
                      ? 'bg-gradient-to-br from-[#2d1a52]/95 via-[#1e1239]/95 to-[#150d28]/95 border-violet-400/70 shadow-[0_0_34px_rgba(139,92,246,0.3)]'
                      : 'bg-[#12111a]/90 border-white/[0.07] hover:border-white/[0.16] hover:bg-[#171523]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 w-full">
                    <span className="text-xl font-display font-semibold text-white tracking-tight">
                      {card.level}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${card.dotClass}`}
                    />
                  </div>
                  <div className="space-y-2 mt-5">
                    <p
                      className={`text-xs sm:text-[13px] leading-relaxed ${
                        isActive ? 'text-slate-200' : 'text-slate-400'
                      }`}
                    >
                      {card.description}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {levelCount}{' '}
                      {levelCount === 1 ? 'question' : 'questions'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Empty State if Language + Difficulty has 0 Questions */}
          {isEmptySelection ? (
            <div className="relative mt-8 max-w-[620px] mx-auto rounded-2xl bg-[#11101b]/95 border border-white/[0.08] px-6 py-5 text-center space-y-2">
              <p className="text-sm font-display font-semibold text-white">
                No {difficulty} questions available for {activeTrack.name} yet
              </p>
              <p className="text-xs text-slate-400">
                Select another challenge level or language above to start practicing right away.
              </p>
            </div>
          ) : (
            /* Centered Luminous Violet Start Quiz CTA */
            <div className="relative mt-9 flex flex-col items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => handleStartQuiz(false)}
                className="px-10 py-3.5 rounded-full bg-gradient-to-r from-[#b97dff] via-[#9c54f6] to-[#7c3aed] hover:from-[#c691ff] hover:via-[#aa66ff] hover:to-[#8b46f7] text-[#11081f] font-display font-bold text-sm sm:text-[15px] shadow-[0_0_34px_rgba(155,81,245,0.48)] inline-flex items-center justify-center gap-2.5 cursor-pointer transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
              >
                <span>Start Quiz</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {hasInProgressSession && (
                <button
                  type="button"
                  onClick={() => setQuizStage('active')}
                  className="text-xs text-violet-300/85 hover:text-violet-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Resume in-progress set ({difficultyBreakdown.answeredCount}/
                  {difficultyQuestions.length} answered) →
                </button>
              )}
            </div>
          )}

          {/* Quiet Unboxed Progress Metadata Footer */}
          <div className="relative mt-10 pt-5 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono text-slate-400 tabular-nums">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-300">{activeTrack.name}</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>{uniqueTopicPills.length} topics in {difficulty}</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>{activeTrack.totalQuestions} total questions</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="text-slate-300">
                {completedTopics.length} topics completed
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-violet-300">
                +{XP_REWARDS.QUIZ_CORRECT} XP / Q
              </span>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // ==========================================================================
  // STAGE 2: ACTIVE QUICK QUIZ STUDIO (Matches Stitch Quiz-2)
  // ==========================================================================
  const parsedPrompt = currentQuestion
    ? parseQuizQuestionContent(
        currentQuestion.question,
        currentQuestion.codeSnippet
      )
    : { promptText: '', codeLines: [] };

  const hasHint = Boolean(currentQuestion?.hint);

  return (
    <div className="space-y-5 max-w-[1160px] mx-auto w-full">
      <div className="relative w-full">
        {/* Soft Ambient Violet Top Halo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-[76%] h-40 rounded-full bg-violet-600/20 blur-3xl -z-10"
        />

        <section
          aria-label="Active Quick Quiz Session"
          className="relative rounded-[28px] bg-[#0c0b14]/95 border border-white/[0.09] shadow-[0_24px_70px_rgba(0,0,0,0.65)] overflow-hidden"
        >
          {/* Luminous Top Rim & Radial Violet Wash */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/55 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-[radial-gradient(ellipse_62%_100%_at_50%_0%,rgba(139,92,246,0.16)_0%,transparent_75%)]"
          />

          {/* Top Card Header: Quick Quiz + <- Change Level (Left) | Dynamic Topic Pills (Right) */}
          <header className="relative px-6 sm:px-9 pt-7 pb-5 border-b border-white/[0.07] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="min-w-0 space-y-1 shrink-0">
              <div className="flex flex-wrap items-baseline gap-3">
                <h1 className="text-2xl sm:text-[30px] font-display font-bold tracking-tight text-white leading-tight">
                  Quick Quiz
                </h1>
                <button
                  type="button"
                  onClick={() => setQuizStage('setup')}
                  className="inline-flex items-center gap-1 text-xs sm:text-[13px] text-violet-300/85 hover:text-violet-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Change Level</span>
                </button>
              </div>
              <p className="text-xs sm:text-[13px] text-slate-400 truncate">
                Test your intuition, one question at a time.{' '}
                <span className="text-slate-600 mx-1">·</span>
                <span className="text-slate-300">{activeTrack.name}</span>
                <span className="text-slate-600 mx-1">·</span>
                <span className="text-violet-300">{difficulty}</span>
              </p>
            </div>

            {/* Dynamic Topic Filter Pill Bar ('All' + unique topics for the active set) */}
            {uniqueTopicPills.length > 0 && (
              <div
                role="tablist"
                aria-label="Filter Quiz Questions by Topic"
                className="inline-flex items-center gap-1 p-1 rounded-full bg-[#07060d] border border-white/[0.08] overflow-x-auto max-w-full lg:max-w-[62%]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedTopicFilter === 'all'}
                  onClick={() => handleSelectTopicFilter('all')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
                    selectedTopicFilter === 'all'
                      ? 'bg-gradient-to-r from-[#b97dff] via-[#a855f7] to-[#9333ea] text-[#11081f] font-semibold shadow-[0_0_20px_rgba(168,85,247,0.55)]'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  All
                </button>
                {uniqueTopicPills.map((topicPill) => {
                  const isActive = selectedTopicFilter === topicPill.id;
                  return (
                    <button
                      key={topicPill.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      title={topicPill.title}
                      onClick={() => handleSelectTopicFilter(topicPill.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 max-w-[180px] truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
                        isActive
                          ? 'bg-gradient-to-r from-[#b97dff] via-[#a855f7] to-[#9333ea] text-[#11081f] font-semibold shadow-[0_0_20px_rgba(168,85,247,0.55)]'
                          : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                      }`}
                    >
                      {topicPill.title}
                    </button>
                  );
                })}
              </div>
            )}
          </header>

          {/* Main Card Body */}
          {activeQuestions.length === 0 || !currentQuestion ? (
            <div className="relative px-6 sm:px-9 py-16 text-center space-y-4">
              <h2 className="text-xl font-display font-semibold text-white">
                No questions found for {activeTrack.name} · {difficulty}
              </h2>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                This language and difficulty combination currently has 0 questions. Choose another difficulty or language to keep practicing.
              </p>
              <button
                type="button"
                onClick={() => setQuizStage('setup')}
                className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#b97dff] via-[#9c54f6] to-[#7c3aed] text-[#11081f] font-display font-bold text-xs sm:text-sm shadow-[0_0_26px_rgba(155,81,245,0.45)] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Change Level</span>
              </button>
            </div>
          ) : !showScoreBreakdown ? (
            <div className="relative px-6 sm:px-9 py-7 grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
              {/* LEFT COLUMN (8 cols): Question Eyebrow + Prompt + Optional Code Box + 2x2 Options */}
              <div className="lg:col-span-8 flex flex-col justify-between gap-6 min-w-0">
                <div className="space-y-5">
                  {/* Question Eyebrow Metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tracking-[0.14em] uppercase text-slate-400 tabular-nums">
                    <span className="truncate">
                      {String(safeIdx + 1).padStart(2, '0')} ·{' '}
                      {currentQuestion.topicTitle}
                    </span>
                    <span className="text-slate-500 whitespace-nowrap shrink-0 truncate max-w-[260px]">
                      {currentQuestion.unitLabel}
                    </span>
                  </div>

                  {/* Question Headline */}
                  <h2 className="text-xl sm:text-[23px] font-display font-semibold text-white leading-[1.42] tracking-tight text-balance">
                    {renderInlineCodeText(parsedPrompt.promptText)}
                  </h2>

                  {/* Numbered Monospace Code Block (Rendered ONLY when question includes a code snippet) */}
                  {parsedPrompt.codeLines.length > 0 && (
                    <div className="rounded-xl bg-[#07060d] border border-white/[0.07] px-5 py-4 overflow-x-auto">
                      <pre className="font-mono text-xs sm:text-[13px] leading-7 text-slate-200">
                        {parsedPrompt.codeLines.map((line, lIdx) => (
                          <div key={lIdx} className="flex gap-5">
                            <span className="select-none text-slate-600 tabular-nums w-5 text-right shrink-0">
                              {String(lIdx + 1).padStart(2, '0')}
                            </span>
                            <span className="whitespace-pre">{line}</span>
                          </div>
                        ))}
                      </pre>
                    </div>
                  )}

                  {/* 2x2 Answer Option Cards Grid (A, B, C, D) */}
                  <div
                    role="radiogroup"
                    aria-label="Quiz Answer Options"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1"
                  >
                    {currentQuestion.options.map((opt, idx) => {
                      const isCommittedSelection =
                        selectedAnswerForCurrent === idx;
                      const isPendingSelected =
                        !isCurrentAnswered && pendingSelection === idx;
                      const isCorrect = idx === currentQuestion.correctIndex;

                      let cardStyle =
                        'bg-[#13121d]/90 border-white/[0.08] text-slate-200 hover:border-violet-400/40 hover:bg-[#171525]';
                      let badgeStyle =
                        'bg-white/[0.06] border-white/[0.09] text-slate-300';

                      if (isCurrentAnswered) {
                        if (isCorrect) {
                          cardStyle =
                            'bg-emerald-950/25 border-emerald-400/65 text-emerald-100 shadow-[0_0_22px_rgba(16,185,129,0.14)]';
                          badgeStyle =
                            'bg-emerald-400 text-[#071510] border-emerald-300 font-bold';
                        } else if (isCommittedSelection && !isCorrect) {
                          cardStyle =
                            'bg-rose-950/25 border-rose-400/65 text-rose-100';
                          badgeStyle =
                            'bg-rose-500 text-white border-rose-400 font-bold';
                        } else {
                          cardStyle =
                            'bg-[#0f0e17]/75 border-white/[0.05] text-slate-500';
                          badgeStyle =
                            'bg-white/[0.03] border-white/[0.06] text-slate-500';
                        }
                      } else if (isPendingSelected) {
                        cardStyle =
                          'bg-[#1c1433]/95 border-violet-400/70 text-white shadow-[0_0_24px_rgba(139,92,246,0.22)]';
                        badgeStyle =
                          'bg-violet-500/25 border-violet-400/60 text-violet-200 font-semibold';
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          role="radio"
                          aria-checked={
                            isCurrentAnswered
                              ? isCommittedSelection
                              : isPendingSelected
                          }
                          onClick={() => {
                            if (!isCurrentAnswered) {
                              setPendingSelection(idx);
                            }
                          }}
                          className={`min-h-[68px] w-full text-left px-4 py-4 rounded-xl border transition-all flex items-center justify-between gap-3.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${cardStyle}`}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-md border font-mono text-xs flex items-center justify-center shrink-0 transition-colors ${badgeStyle}`}
                            >
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="text-sm font-medium leading-snug break-words">
                              {opt}
                            </span>
                          </div>

                          {/* Right Radio Indicator / Verification Icon */}
                          <div className="shrink-0">
                            {isCurrentAnswered && isCorrect ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400">
                                <CheckCircle2 className="w-4 h-4" />
                                <span className="hidden xl:inline">Correct</span>
                              </span>
                            ) : isCurrentAnswered &&
                              isCommittedSelection &&
                              !isCorrect ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-rose-400">
                                <XCircle className="w-4 h-4" />
                                <span className="hidden xl:inline">Yours</span>
                              </span>
                            ) : (
                              <span
                                aria-hidden="true"
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                                  isPendingSelected
                                    ? 'border-violet-400 bg-violet-400/20 shadow-[0_0_12px_rgba(167,139,250,0.75)]'
                                    : 'border-white/20'
                                }`}
                              >
                                {isPendingSelected && (
                                  <span className="w-2 h-2 rounded-full bg-violet-300" />
                                )}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Verified Instant Feedback & Optional Explanation Box */}
                  {isCurrentAnswered && (
                    <div
                      className={`rounded-xl border p-4 text-xs sm:text-sm space-y-2 ${
                        selectedAnswerForCurrent === currentQuestion.correctIndex
                          ? 'bg-emerald-950/20 border-emerald-500/35 text-emerald-100'
                          : 'bg-amber-950/20 border-amber-500/35 text-amber-100'
                      }`}
                    >
                      <div className="font-semibold flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {selectedAnswerForCurrent ===
                          currentQuestion.correctIndex ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <HelpCircle className="w-4 h-4 text-amber-400 shrink-0" />
                          )}
                          <span>
                            {selectedAnswerForCurrent ===
                            currentQuestion.correctIndex
                              ? `Correct Answer! (+${XP_REWARDS.QUIZ_CORRECT} XP)`
                              : `Incorrect — Correct Option is ${currentQuestion.correctOptionLetter}: ${currentQuestion.options[currentQuestion.correctIndex]}`}
                          </span>
                        </div>
                        {currentQuestion.explanation && (
                          <span className="text-[11px] font-mono text-slate-400">
                            Explanation
                          </span>
                        )}
                      </div>
                      {currentQuestion.explanation && (
                        <p className="text-slate-300 leading-relaxed pl-6">
                          {currentQuestion.explanation}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom Previous & Question Position Strip */}
                <div className="pt-4 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={safeIdx === 0}
                    onClick={handleGoPrevious}
                    className={`px-3.5 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                      safeIdx === 0
                        ? 'bg-[#0b0a12] border-white/[0.05] text-slate-600 cursor-not-allowed'
                        : 'bg-[#14131f] border-white/[0.08] hover:border-white/[0.18] text-slate-200 cursor-pointer'
                    }`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>

                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    Question {safeIdx + 1} of {activeQuestions.length} · +
                    {XP_REWARDS.QUIZ_CORRECT} XP per correct answer
                  </span>
                </div>
              </div>

              {/* RIGHT COLUMN (4 cols): YOUR FLOW TODAY Panel (Matches Stitch Quiz-2) */}
              <aside className="lg:col-span-4 rounded-2xl bg-[#11101b]/95 border border-white/[0.08] p-6 flex flex-col justify-between gap-6 min-w-0">
                {/* Top: Flow Progress + Segmented Navigator + Optional Hint + BYOK AI Assist */}
                <div className="space-y-5">
                  <div className="space-y-3">
                    <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-slate-400">
                      YOUR FLOW TODAY
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xl font-display font-semibold text-white tabular-nums">
                        {scoreBreakdown.answeredCount} of {activeQuestions.length}{' '}
                        answered
                      </span>
                      <span className="text-xs font-mono text-violet-300 tabular-nums">
                        {progressPercent}%
                      </span>
                    </div>

                    {/* Interactive Segmented Progress Bar + Question Navigator */}
                    {activeQuestions.length <= 12 ? (
                      <div
                        className="grid gap-1.5"
                        style={{
                          gridTemplateColumns: `repeat(${Math.max(
                            1,
                            activeQuestions.length
                          )}, minmax(0, 1fr))`,
                        }}
                      >
                        {activeQuestions.map((q, idx) => {
                          const chosen = answersByQuestionId[q.id];
                          const answered = chosen !== undefined;
                          const correct = answered && chosen === q.correctIndex;
                          const isCurrent = idx === safeIdx;

                          let segColor = 'bg-white/[0.12] hover:bg-white/[0.25]';
                          if (isCurrent) {
                            segColor =
                              'bg-violet-400 shadow-[0_0_10px_rgba(167,139,250,0.8)]';
                          } else if (answered && correct) {
                            segColor = 'bg-emerald-400';
                          } else if (answered && !correct) {
                            segColor = 'bg-rose-400';
                          }

                          return (
                            <button
                              key={q.id}
                              type="button"
                              aria-label={`Question ${idx + 1}`}
                              title={`Question ${idx + 1}${
                                answered
                                  ? correct
                                    ? ' (Correct)'
                                    : ' (Incorrect)'
                                  : ''
                              }`}
                              onClick={() => goToQuestionIndex(idx)}
                              className="group py-1.5 flex flex-col items-center gap-1.5 cursor-pointer focus-visible:outline-none"
                            >
                              <span
                                className={`h-1.5 w-full rounded-full transition-all ${segColor}`}
                              />
                              <span
                                className={`text-[10px] font-mono tabular-nums transition-colors ${
                                  isCurrent
                                    ? 'text-violet-300 font-semibold'
                                    : answered && correct
                                    ? 'text-emerald-400'
                                    : answered && !correct
                                    ? 'text-rose-400'
                                    : 'text-slate-500 group-hover:text-slate-300'
                                }`}
                              >
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-1 w-full">
                          {activeQuestions.map((q, idx) => {
                            const chosen = answersByQuestionId[q.id];
                            const answered = chosen !== undefined;
                            const correct = answered && chosen === q.correctIndex;
                            const isCurrent = idx === safeIdx;

                            let segColor =
                              'bg-white/[0.12] hover:bg-white/[0.28]';
                            if (isCurrent) {
                              segColor =
                                'bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.8)]';
                            } else if (answered && correct) {
                              segColor = 'bg-emerald-400';
                            } else if (answered && !correct) {
                              segColor = 'bg-rose-400';
                            }

                            return (
                              <button
                                key={q.id}
                                type="button"
                                aria-label={`Question ${idx + 1}`}
                                title={`Question ${idx + 1}: ${q.topicTitle}`}
                                onClick={() => goToQuestionIndex(idx)}
                                className={`flex-1 h-1.5 rounded-full transition-all cursor-pointer focus-visible:outline-none ${segColor}`}
                              />
                            );
                          })}
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 tabular-nums">
                          <span>
                            Q{safeIdx + 1} / {activeQuestions.length}
                          </span>
                          <span>{scoreBreakdown.correctCount} correct</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Gentle Hint Toggle (Rendered ONLY when current question has a hint) */}
                  {hasHint && (
                    <div className="space-y-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowHint((prev) => !prev)}
                        className="inline-flex items-center gap-2 text-xs sm:text-[13px] text-violet-300/90 hover:text-violet-200 transition-colors cursor-pointer"
                      >
                        <Lightbulb className="w-4 h-4 text-violet-300 shrink-0" />
                        <span>
                          {showHint ? 'Hide gentle hint' : 'Need a gentle hint?'}
                        </span>
                      </button>

                      {showHint && currentQuestion.hint && (
                        <div className="rounded-xl bg-[#090812] border border-violet-400/25 p-3.5 text-xs text-slate-300 leading-relaxed">
                          {currentQuestion.hint}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Optional BYOK AI Quiz Assist Controls (100% Preserved) */}
                  <div className="pt-3 border-t border-white/[0.07] space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                      <span className="inline-flex items-center gap-1.5 text-slate-400">
                        <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                        <span>AI Quiz Assist</span>
                      </span>
                      <span className="truncate max-w-[130px]">
                        {GEMINI_BYOK_MODEL}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isLoadingAiExplain}
                        onClick={handleAiExplain}
                        className="px-2.5 py-2 rounded-xl bg-[#181626] hover:bg-[#211e33] border border-white/[0.08] text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-55 whitespace-nowrap"
                      >
                        {isLoadingAiExplain ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-300" />
                            <span>Thinking...</span>
                          </>
                        ) : (
                          <>
                            <Lightbulb className="w-3.5 h-3.5 text-violet-300" />
                            <span>AI Explain</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isGeneratingAiQ}
                        onClick={handleAiGenerateQuestion}
                        className="px-2.5 py-2 rounded-xl bg-[#181626] hover:bg-[#211e33] border border-white/[0.08] text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-55 whitespace-nowrap"
                      >
                        {isGeneratingAiQ ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-300" />
                            <span>Creating...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                            <span>AI Practice Q</span>
                          </>
                        )}
                      </button>
                    </div>

                    {quizMissingKey && (
                      <MissingKeyPrompt
                        featureName="AI Quiz & Practice"
                        onOpenApiKeyModal={() => onOpenApiKeyModal?.()}
                        onDismiss={() => setQuizMissingKey(false)}
                      />
                    )}

                    {quizAiError && (
                      <ByokErrorBanner
                        error={quizAiError}
                        onOpenApiKeyModal={() => onOpenApiKeyModal?.()}
                        onDismiss={() => setQuizAiError(null)}
                      />
                    )}

                    {aiQuizExplanation && (
                      <div className="rounded-xl bg-[#08070f] border border-violet-400/30 p-3 space-y-1.5 text-xs text-slate-200 leading-relaxed max-h-44 overflow-y-auto">
                        <div className="flex items-center justify-between text-[10px] font-mono text-violet-300">
                          <span>AI Explanation</span>
                          <button
                            type="button"
                            onClick={() => setAiQuizExplanation(null)}
                            className="text-slate-400 hover:text-white cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                        <div className="whitespace-pre-wrap">
                          {aiQuizExplanation}
                        </div>
                      </div>
                    )}

                    {aiGeneratedQ && (
                      <div className="rounded-xl bg-[#08070f] border border-violet-400/35 p-3 space-y-2 text-xs max-h-60 overflow-y-auto">
                        <div className="flex items-center justify-between text-[10px] font-mono text-violet-300">
                          <span>Bonus AI Question · {difficulty}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setAiGeneratedQ(null);
                              setAiGeneratedChoice(null);
                            }}
                            className="text-slate-400 hover:text-white cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                        <p className="font-semibold text-white leading-snug">
                          {aiGeneratedQ.question}
                        </p>
                        <div className="space-y-1.5">
                          {aiGeneratedQ.options.map((opt, oIdx) => {
                            const picked = aiGeneratedChoice === oIdx;
                            const showResult = aiGeneratedChoice !== null;
                            const isRight = oIdx === aiGeneratedQ.correctIndex;
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() => setAiGeneratedChoice(oIdx)}
                                className={`w-full text-left px-2.5 py-1.5 rounded-lg border font-mono text-[11px] transition-colors cursor-pointer ${
                                  showResult && isRight
                                    ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-200'
                                    : showResult && picked && !isRight
                                    ? 'bg-rose-950/50 border-rose-500/60 text-rose-200'
                                    : 'bg-[#12111c] border-white/[0.08] text-slate-200 hover:border-violet-400/60'
                                }`}
                              >
                                {String.fromCharCode(65 + oIdx)}. {opt}
                              </button>
                            );
                          })}
                        </div>
                        {aiGeneratedChoice !== null && (
                          <p className="text-[11px] text-slate-300 pt-1.5 border-t border-white/[0.08] leading-relaxed">
                            {aiGeneratedQ.explanation}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Action Stack: Check Answer + Skip Question / Next -> */}
                <div className="space-y-3 pt-2">
                  {!isCurrentAnswered ? (
                    <button
                      type="button"
                      disabled={pendingSelection === null}
                      onClick={() => {
                        if (pendingSelection !== null) {
                          handleSelectOption(pendingSelection);
                        }
                      }}
                      className={`w-full py-3.5 px-5 rounded-full font-display font-bold text-sm transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 ${
                        pendingSelection !== null
                          ? 'bg-gradient-to-r from-[#b97dff] via-[#9c54f6] to-[#7c3aed] hover:from-[#c691ff] hover:to-[#8b46f7] text-[#11081f] shadow-[0_0_30px_rgba(155,81,245,0.48)] cursor-pointer'
                          : 'bg-gradient-to-r from-[#b97dff]/45 via-[#9c54f6]/45 to-[#7c3aed]/45 text-white/60 cursor-not-allowed'
                      }`}
                    >
                      Check Answer
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleGoNextOrFinish}
                      className="w-full py-3.5 px-5 rounded-full bg-gradient-to-r from-[#b97dff] via-[#9c54f6] to-[#7c3aed] hover:from-[#c691ff] hover:to-[#8b46f7] text-[#11081f] font-display font-bold text-sm shadow-[0_0_30px_rgba(155,81,245,0.48)] inline-flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                    >
                      <span>
                        {safeIdx < activeQuestions.length - 1
                          ? 'Next Question'
                          : 'View Score Breakdown'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleSkipQuestion}
                      className="py-2.5 px-3 rounded-full bg-[#1a1826] hover:bg-[#232033] border border-white/[0.07] text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Skip Question
                    </button>
                    <button
                      type="button"
                      onClick={handleGoNextOrFinish}
                      className="py-2.5 px-3 rounded-full bg-[#1a1826] hover:bg-[#232033] border border-white/[0.07] text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>
                        {safeIdx < activeQuestions.length - 1
                          ? 'Next'
                          : 'Finish'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Quiet Footer: Calm note + Interactive Timer + Score Breakdown */}
                  <div className="pt-2 space-y-2 text-center">
                    <p className="text-[11px] text-slate-500">
                      Take your time. Progress updates live.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono text-slate-400 tabular-nums">
                      <button
                        type="button"
                        onClick={() => setTimerRunning((prev) => !prev)}
                        title={timerRunning ? 'Pause Timer' : 'Resume Timer'}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                          secondsLeft <= 30
                            ? 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                            : 'bg-[#090811] border-white/[0.07] text-slate-300 hover:border-violet-400/50'
                        }`}
                      >
                        <Clock className="w-3 h-3 text-violet-300" />
                        <span>{formatTimer(secondsLeft)}</span>
                        <span className="text-[10px] text-slate-500">
                          {timerRunning ? 'Pause' : 'Resume'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSecondsLeft(QUIZ_DURATION_SECONDS);
                          setTimerRunning(true);
                        }}
                        title="Reset Timer"
                        className="p-1 rounded-full bg-[#090811] border border-white/[0.07] hover:border-white/[0.18] text-slate-400 hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>

                      <span aria-hidden="true" className="text-slate-700">
                        ·
                      </span>

                      <button
                        type="button"
                        onClick={() => setShowScoreBreakdown(true)}
                        className="text-violet-300/85 hover:text-violet-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Score Breakdown
                      </button>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          ) : (
            /* ================================================================
               FINAL SCORE BREAKDOWN PANEL (Obsidian Dark + Violet)
               ================================================================ */
            <div className="relative px-6 sm:px-9 py-7 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/[0.07]">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-violet-300">
                    {scoreBreakdown.gradeLabel}
                  </div>
                  <h2 className="text-2xl font-display font-bold text-white">
                    Final Score Breakdown
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400">
                    {activeTrack.name} · {difficulty}
                    {selectedTopicFilter !== 'all'
                      ? ` · ${
                          uniqueTopicPills.find(
                            (t) => t.id === selectedTopicFilter
                          )?.title || ''
                        }`
                      : ' · All Topics'}
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowScoreBreakdown(false)}
                    className="px-4 py-2 rounded-full bg-[#14131f] hover:bg-white/[0.07] text-slate-200 border border-white/[0.08] text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    Back to Questions
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartQuiz(true)}
                    className="px-5 py-2 rounded-full bg-gradient-to-r from-[#b97dff] via-[#9c54f6] to-[#7c3aed] hover:from-[#c691ff] hover:to-[#8b46f7] text-[#11081f] font-display font-bold text-xs inline-flex items-center gap-1.5 shadow-[0_0_24px_rgba(155,81,245,0.4)] cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry Quiz</span>
                  </button>
                </div>
              </div>

              {/* 4 Summary Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="rounded-2xl bg-[#11101b] border border-white/[0.08] p-4">
                  <div className="text-xs font-mono text-slate-400">
                    Final Score
                  </div>
                  <div className="text-2xl font-display font-bold text-white mt-1 tabular-nums">
                    {scoreBreakdown.correctCount} / {scoreBreakdown.totalQuestions}
                  </div>
                  <div className="text-[11px] font-mono text-emerald-400 mt-1">
                    {scoreBreakdown.answeredCount} Answered
                  </div>
                </div>

                <div className="rounded-2xl bg-[#11101b] border border-white/[0.08] p-4">
                  <div className="text-xs font-mono text-slate-400">
                    Accuracy
                  </div>
                  <div className="text-2xl font-display font-bold text-violet-300 mt-1 tabular-nums">
                    {scoreBreakdown.accuracyPercent}%
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-1">
                    {scoreBreakdown.incorrectCount} Incorrect ·{' '}
                    {scoreBreakdown.unansweredCount} Skipped
                  </div>
                </div>

                <div className="rounded-2xl bg-[#11101b] border border-white/[0.08] p-4">
                  <div className="text-xs font-mono text-slate-400">
                    XP Earned
                  </div>
                  <div className="text-2xl font-display font-bold text-amber-300 mt-1 tabular-nums">
                    +{scoreBreakdown.xpEarned} XP
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-1">
                    {XP_REWARDS.QUIZ_CORRECT} XP per correct MCQ
                  </div>
                </div>

                <div className="rounded-2xl bg-[#11101b] border border-white/[0.08] p-4">
                  <div className="text-xs font-mono text-slate-400">
                    Time Elapsed
                  </div>
                  <div className="text-2xl font-display font-bold text-white mt-1 tabular-nums">
                    {formatTimer(timeElapsedSeconds)}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-1">
                    of 03:00 limit
                  </div>
                </div>
              </div>

              {/* Per-Question Detailed Review */}
              <div className="space-y-3">
                <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-slate-400">
                  Question-by-Question Review
                </h3>
                {activeQuestions.map((q, qIdx) => {
                  const chosen = answersByQuestionId[q.id];
                  const isCorrect = chosen === q.correctIndex;
                  return (
                    <div
                      key={q.id}
                      className="rounded-2xl bg-[#11101b]/90 border border-white/[0.07] p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-xs sm:text-sm font-semibold text-white">
                          <span className="font-mono text-violet-300 mr-2 tabular-nums">
                            Q{qIdx + 1}.
                          </span>
                          {q.question}
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-mono shrink-0 ${
                            isCorrect
                              ? 'text-emerald-400'
                              : chosen !== undefined
                              ? 'text-rose-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {isCorrect ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Correct (+{XP_REWARDS.QUIZ_CORRECT} XP)</span>
                            </>
                          ) : chosen !== undefined ? (
                            <>
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Incorrect</span>
                            </>
                          ) : (
                            <span>Unanswered</span>
                          )}
                        </span>
                      </div>

                      <div className="text-xs font-mono flex flex-wrap gap-4 pt-1">
                        <span className="text-slate-400">
                          Your Answer:{' '}
                          <strong
                            className={
                              isCorrect ? 'text-emerald-400' : 'text-rose-400'
                            }
                          >
                            {chosen !== undefined
                              ? `${String.fromCharCode(65 + chosen)}. ${
                                  q.options[chosen]
                                }`
                              : 'Not answered'}
                          </strong>
                        </span>
                        <span className="text-slate-400">
                          Correct Answer:{' '}
                          <strong className="text-emerald-400">
                            {q.correctOptionLetter}. {q.options[q.correctIndex]}
                          </strong>
                        </span>
                      </div>

                      {q.explanation && (
                        <p className="text-xs text-slate-400 leading-relaxed pt-1.5 border-t border-white/[0.06]">
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};


// ============================================================================
// 6. DSA PROBLEMS & COMPETITIVE IDE VIEW (300 Problems Table + Split Screen)
// ============================================================================
const DSA_LANGUAGES: {
  id: DsaLanguageKey;
  label: string;
  monacoLang: string;
}[] = [
  { id: 'python', label: 'Python', monacoLang: 'python' },
  { id: 'c', label: 'C', monacoLang: 'c' },
  { id: 'cpp', label: 'C++', monacoLang: 'cpp' },
  { id: 'java', label: 'Java', monacoLang: 'java' },
  { id: 'javascript', label: 'JavaScript', monacoLang: 'javascript' },
  { id: 'sql', label: 'SQL', monacoLang: 'sql' },
];

const DSA_LAST_ATTEMPTED_STORAGE_KEY = 'edoc_dsa_last_problem_id';

function readLastAttemptedDsaProblemId(): number | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(DSA_LAST_ATTEMPTED_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    if (
      Number.isInteger(parsed) &&
      DSA_300_PROBLEMS.some((p) => p.id === parsed)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeLastAttemptedDsaProblemId(problemId: number): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(
      DSA_LAST_ATTEMPTED_STORAGE_KEY,
      String(problemId)
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function getDsaDifficultyAccent(difficulty: DsaCatalogProblem['difficulty']): {
  dotClass: string;
  textClass: string;
  badgeClass: string;
} {
  if (difficulty === 'Easy') {
    return {
      dotClass: 'bg-emerald-400',
      textClass: 'text-emerald-300',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
    };
  }
  if (difficulty === 'Medium') {
    return {
      dotClass: 'bg-violet-400',
      textClass: 'text-violet-300',
      badgeClass: 'bg-violet-500/15 text-violet-300 border border-violet-400/35',
    };
  }
  return {
    dotClass: 'bg-rose-400',
    textClass: 'text-rose-300',
    badgeClass: 'bg-rose-500/15 text-rose-300 border border-rose-500/30',
  };
}

export const DsaProblemsView: React.FC<{
  solvedDsaIds: number[];
  onSolveProblem: (problemId: number, xpReward: number, title: string) => void;
  onOpenInTerminal?: (payload: TerminalCodePayload) => void;
  onOpenApiKeyModal?: () => void;
}> = ({ solvedDsaIds, onSolveProblem, onOpenInTerminal, onOpenApiKeyModal }) => {
  // View state: 'table' shows the Obsidian master-detail DSA Practice view;
  // 'concepts' shows the Trees & Binary Search concept guides;
  // 'split' opens the LeetCode-style split screen IDE for the chosen problem.
  const [viewMode, setViewMode] = useState<'table' | 'concepts' | 'split'>('table');

  // Search & Filter states for the 300 problems catalog
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [difficultyFilter, setDifficultyFilter] = useState<
    'All' | 'Easy' | 'Medium' | 'Hard'
  >('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<
    'All' | 'Solved' | 'Unsolved'
  >('All');
  const [showAllRows, setShowAllRows] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const PAGE_SIZE = 30;

  // Solved problem IDs come directly from the authenticated user's live profile
  const solvedIds = solvedDsaIds;

  // Last attempted problem (persisted locally for "Continue where you left off")
  const [lastAttemptedProblemId, setLastAttemptedProblemId] = useState<
    number | null
  >(() => readLastAttemptedDsaProblemId());

  // Active Problem & Split-Screen IDE states
  const [selectedProblemId, setSelectedProblemId] = useState<number>(() => {
    const saved = readLastAttemptedDsaProblemId();
    return saved ?? DSA_300_PROBLEMS[0].id;
  });
  const [dsaLang, setDsaLang] = useState<DsaLanguageKey>('python');

  const problem: DsaCatalogProblem =
    DSA_300_PROBLEMS.find((p) => p.id === selectedProblemId) ||
    DSA_300_PROBLEMS[0];

  const [codeBuffer, setCodeBuffer] = useState<string>(() =>
    getDsaStarterCode(problem, 'python')
  );
  const [customTestInput, setCustomTestInput] = useState<string>(
    problem.sampleTestCase.input
  );
  const [testResult, setTestResult] = useState<DsaSubmissionResult | null>(
    null
  );
  const [isRunningCode, setIsRunningCode] = useState<boolean>(false);
  const [submissionBanner, setSubmissionBanner] = useState<string | null>(null);
  const [solverRightTab, setSolverRightTab] = useState<
    'cases' | 'hints' | 'approach'
  >('cases');
  const [showCustomCaseComposer, setShowCustomCaseComposer] =
    useState<boolean>(false);
  const [customCaseDraft, setCustomCaseDraft] = useState<string>('');
  const [showReferenceSolution, setShowReferenceSolution] =
    useState<boolean>(false);
  const [copiedReferenceSolution, setCopiedReferenceSolution] =
    useState<boolean>(false);

  useEffect(() => {
    ensureDsaStarterDraftMigration();
  }, []);

  // BYOK Gemini AI Hint & Debugger states
  const [geminiHint, setGeminiHint] = useState<string | null>(null);
  const [isLoadingHint, setIsLoadingHint] = useState<boolean>(false);
  const [hintMissingKey, setHintMissingKey] = useState<boolean>(false);
  const [hintError, setHintError] = useState<ByokErrorInfo | null>(null);

  const [dsaDebugOutput, setDsaDebugOutput] = useState<string | null>(null);
  const [isLoadingDsaDebug, setIsLoadingDsaDebug] = useState<boolean>(false);
  const [dsaDebugMissingKey, setDsaDebugMissingKey] = useState<boolean>(false);
  const [dsaDebugError, setDsaDebugError] = useState<ByokErrorInfo | null>(null);

  const filteredProblems = filterDsa300Problems(DSA_300_PROBLEMS, {
    searchQuery,
    difficulty: difficultyFilter,
    category: categoryFilter,
    statusFilter,
    solvedIds,
  });

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProblems.length / PAGE_SIZE)
  );
  const safePage = Math.min(currentPage, totalPages);
  const visibleProblems = showAllRows
    ? filteredProblems
    : filteredProblems.slice(
        (safePage - 1) * PAGE_SIZE,
        safePage * PAGE_SIZE
      );

  // Selected problem shown in the right-hand preview panel (stays in sync with active filters)
  const previewProblem: DsaCatalogProblem =
    filteredProblems.find((p) => p.id === selectedProblemId) ??
    filteredProblems[0] ??
    problem;

  const isPreviewSolved = solvedIds.includes(previewProblem.id);
  const isContinueTarget =
    lastAttemptedProblemId !== null
      ? previewProblem.id === lastAttemptedProblemId
      : previewProblem.id === DSA_300_PROBLEMS[0].id;

  const solvedProgressPercent =
    DSA_300_PROBLEMS.length > 0
      ? Math.min(100, (solvedIds.length / DSA_300_PROBLEMS.length) * 100)
      : 0;
  const displayedProgressPercent =
    solvedIds.length > 0 ? Math.max(4, solvedProgressPercent) : 0;

  const handleSelectPreviewProblem = (targetProblem: DsaCatalogProblem) => {
    setSelectedProblemId(targetProblem.id);
  };

  const handleOpenProblem = (targetProblem: DsaCatalogProblem) => {
    setSelectedProblemId(targetProblem.id);
    setLastAttemptedProblemId(targetProblem.id);
    writeLastAttemptedDsaProblemId(targetProblem.id);
    setCodeBuffer(getDsaStarterCode(targetProblem, dsaLang));
    setCustomTestInput(targetProblem.sampleTestCase.input);
    setTestResult(null);
    setSubmissionBanner(null);
    setGeminiHint(null);
    setHintMissingKey(false);
    setHintError(null);
    setDsaDebugOutput(null);
    setDsaDebugMissingKey(false);
    setDsaDebugError(null);
    setSolverRightTab('cases');
    setShowCustomCaseComposer(false);
    setCustomCaseDraft('');
    setShowReferenceSolution(false);
    setCopiedReferenceSolution(false);
    setViewMode('split');
  };

  const handleChangeDsaLanguage = (newLang: DsaLanguageKey) => {
    setDsaLang(newLang);
    setCodeBuffer(getDsaStarterCode(problem, newLang));
    setTestResult(null);
    setSubmissionBanner(null);
    setDsaDebugOutput(null);
    setShowReferenceSolution(false);
    setCopiedReferenceSolution(false);
  };

  const handleGetGeminiHint = async () => {
    if (!hasUserGeminiKey()) {
      setHintMissingKey(true);
      setHintError(null);
      return;
    }

    setIsLoadingHint(true);
    setHintMissingKey(false);
    setHintError(null);
    try {
      const prompt = [
        `You are a competitive programming mentor helping a student solve a Data Structures & Algorithms problem in ${dsaLang}.`,
        `Problem Title: ${problem.title}`,
        `Category: ${problem.category} (${problem.difficulty})`,
        `Description: ${problem.description}`,
        `Constraints: ${problem.constraints}`,
        `Provide a concise, high-impact 3-bullet algorithmic hint covering: (1) Key Intuition & Data Structure, (2) Step-by-Step Strategy without giving away the full copy-paste solution, and (3) Optimal Time & Space Complexity.`,
      ].join('\n');

      const { text } = await generateByokContent({ contents: prompt });
      setGeminiHint(text);
    } catch (err: unknown) {
      const info =
        err instanceof ByokGeminiError ? err.info : classifyByokError(err);
      if (info.code === 'NO_API_KEY') {
        setHintMissingKey(true);
      } else {
        setHintError(info);
      }
    } finally {
      setIsLoadingHint(false);
    }
  };

  const handleExplainDsaError = async () => {
    if (!hasUserGeminiKey()) {
      setDsaDebugMissingKey(true);
      setDsaDebugError(null);
      return;
    }

    setIsLoadingDsaDebug(true);
    setDsaDebugMissingKey(false);
    setDsaDebugError(null);
    try {
      const failedSummary = testResult
        ? testResult.cases
            .filter((c) => !c.passed)
            .map(
              (c) =>
                `Case #${c.caseNumber}: Input=${c.input}, Actual=${c.actualOutput}`
            )
            .join('\n')
        : '';

      const prompt = [
        `You are an algorithmic debugging assistant helping a student debug their ${dsaLang} solution for "${problem.title}" (${problem.category}).`,
        `Student Code:\n\`\`\`${dsaLang}\n${codeBuffer}\n\`\`\``,
        testResult?.stderr ? `Compiler / Runtime Error:\n${testResult.stderr}` : '',
        failedSummary ? `Failed Test Cases:\n${failedSummary}` : '',
        `Provide a concise 3-bullet diagnosis explaining the bug/edge-case issue and how to fix it cleanly.`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const { text } = await generateByokContent({ contents: prompt });
      setDsaDebugOutput(text);
    } catch (err: unknown) {
      const info =
        err instanceof ByokGeminiError ? err.info : classifyByokError(err);
      if (info.code === 'NO_API_KEY') {
        setDsaDebugMissingKey(true);
      } else {
        setDsaDebugError(info);
      }
    } finally {
      setIsLoadingDsaDebug(false);
    }
  };

  const handleRunCodeOnly = async () => {
    setIsRunningCode(true);
    setSubmissionBanner(null);
    try {
      const result = await runDsaProblemTests({
        problem,
        language: dsaLang,
        code: codeBuffer,
        customInput: customTestInput,
      });
      setTestResult(result);
    } finally {
      setIsRunningCode(false);
    }
  };

  const handleSubmitSolution = async () => {
    setIsRunningCode(true);
    try {
      const result = await runDsaProblemTests({
        problem,
        language: dsaLang,
        code: codeBuffer,
        customInput: customTestInput,
      });
      setTestResult(result);

      if (result.allPassed) {
        const alreadySolved = solvedIds.includes(problem.id);
        if (!alreadySolved) {
          onSolveProblem(problem.id, problem.xpReward, problem.title);
        }
        setSubmissionBanner(
          `ACCEPTED · All ${result.totalCount}/${result.totalCount} test cases passed (${result.runtimeMs}ms). Problem #${problem.id} marked as Solved!`
        );
      } else {
        setSubmissionBanner(null);
      }
    } finally {
      setIsRunningCode(false);
    }
  };

  const isCurrentProblemSolved = solvedIds.includes(problem.id);
  const currentLangMeta =
    DSA_LANGUAGES.find((l) => l.id === dsaLang) || DSA_LANGUAGES[0];
  const previewDiffAccent = getDsaDifficultyAccent(previewProblem.difficulty);

  return (
    <div className="space-y-6">
      {viewMode === 'concepts' ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className="px-3.5 py-2 rounded-xl bg-[#0c0b16] hover:bg-white/[0.06] border border-white/[0.08] text-xs font-mono text-slate-200 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-violet-400" />
              <span>Back to DSA Practice</span>
            </button>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {solvedIds.length} of {DSA_300_PROBLEMS.length} solved
            </span>
          </div>

          <DsaConceptGuides
            onOpenInTerminal={onOpenInTerminal}
            onPracticeCategory={(cat) => {
              const matched =
                DSA_CATEGORIES.find((c) =>
                  c.toLowerCase().includes(cat.toLowerCase())
                ) || 'All';
              setCategoryFilter(matched);
              setSearchQuery('');
              setDifficultyFilter('All');
              setStatusFilter('All');
              setCurrentPage(1);
              setViewMode('table');
            }}
          />
        </div>
      ) : viewMode === 'table' ? (
        /* ====================================================================
           VIEW 1: OBSIDIAN DARK + VIOLET MASTER-DETAIL DSA PRACTICE WORKSPACE
           ==================================================================== */
        <div className="relative max-w-[1160px] mx-auto w-full">
          {/* Soft ambient violet glow above the centered obsidian container */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-[78%] h-40 rounded-full bg-violet-600/20 blur-3xl -z-10"
          />

          <section
            aria-label="DSA Practice Problem Selector"
            className="relative rounded-[26px] bg-[#0c0b14]/95 border border-white/[0.09] shadow-[0_24px_70px_rgba(0,0,0,0.65)] overflow-hidden"
          >
            {/* Subtle luminous top rim highlight */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/55 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_65%_100%_at_50%_0%,rgba(139,92,246,0.14)_0%,transparent_75%)]"
            />

            {/* Header Row: Title/Subtitle on Left · Search + Difficulty Pills on Right */}
            <header className="relative px-6 sm:px-8 pt-7 pb-6 border-b border-white/[0.07] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-1 min-w-0">
                <h1 className="text-2xl sm:text-[30px] font-display font-bold tracking-tight text-white leading-tight text-balance">
                  DSA Practice
                </h1>
                <p className="text-sm text-slate-400">
                  Pick a challenge that matches your pace today.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                {/* Search Input */}
                <div className="relative w-full sm:w-60">
                  <Search
                    aria-hidden="true"
                    className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    id="dsa-problem-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Search problems..."
                    aria-label="Search DSA problems"
                    className="w-full rounded-xl bg-[#07060d] border border-white/[0.09] focus:border-violet-400/60 pl-10 pr-3.5 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 outline-none transition-colors"
                  />
                </div>

                {/* Difficulty Segmented Pill Group */}
                <div
                  role="tablist"
                  aria-label="Filter DSA problems by difficulty"
                  className="inline-flex items-center gap-1 p-1 rounded-full bg-[#07060d] border border-white/[0.09] self-start sm:self-auto"
                >
                  {(['All', 'Easy', 'Medium', 'Hard'] as const).map((diff) => {
                    const active = difficultyFilter === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setDifficultyFilter(diff);
                          setCurrentPage(1);
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
                          active
                            ? 'bg-gradient-to-r from-[#a855f7] via-[#b46bff] to-[#c084fc] text-[#0b0616] font-semibold shadow-[0_0_20px_rgba(168,85,247,0.55)]'
                            : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
                        }`}
                      >
                        {diff}
                      </button>
                    );
                  })}
                </div>
              </div>
            </header>

            {/* Two-Column Master-Detail Body (~55% Problem List / ~45% Selected Preview) */}
            <div className="relative grid grid-cols-1 lg:grid-cols-[minmax(0,55%)_minmax(0,45%)] items-stretch">
              {/* LEFT COLUMN: Problem List (~55%) */}
              <div className="lg:border-r lg:border-white/[0.07] flex flex-col min-w-0">
                <div
                  role="listbox"
                  aria-label="DSA Problems List"
                  className="flex-1 max-h-[540px] overflow-y-auto px-4 sm:px-5 py-3 divide-y divide-white/[0.05]"
                >
                  {visibleProblems.length === 0 ? (
                    <div className="py-16 px-4 text-center space-y-3">
                      <p className="text-sm text-slate-400">
                        No challenges match your current search or filters.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setDifficultyFilter('All');
                          setCategoryFilter('All');
                          setStatusFilter('All');
                          setCurrentPage(1);
                        }}
                        className="px-4 py-2 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-violet-200 transition-colors cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    visibleProblems.map((item) => {
                      const isSelected = previewProblem.id === item.id;
                      const isSolved = solvedIds.includes(item.id);
                      const diffAccent = getDsaDifficultyAccent(item.difficulty);
                      const paddedId = String(item.id).padStart(2, '0');

                      return (
                        <div key={item.id} className="py-1 first:pt-0 last:pb-0">
                          <button
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => handleSelectPreviewProblem(item)}
                            onDoubleClick={() => handleOpenProblem(item)}
                            className={`w-full text-left px-4 py-3.5 rounded-xl flex items-center justify-between gap-4 transition-all cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
                              isSelected
                                ? 'bg-white/[0.06] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
                                : 'bg-transparent border border-transparent hover:bg-white/[0.03]'
                            }`}
                          >
                            {/* Left: Index + Title + One-Line Truncated Description */}
                            <div className="flex items-start gap-3.5 min-w-0 flex-1">
                              <span
                                className={`font-mono text-xs tabular-nums pt-0.5 shrink-0 ${
                                  isSelected
                                    ? 'text-slate-300 font-semibold'
                                    : 'text-slate-500 group-hover:text-slate-400'
                                }`}
                              >
                                {paddedId}
                              </span>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`text-sm font-display font-semibold truncate transition-colors ${
                                      isSelected
                                        ? 'text-white'
                                        : 'text-slate-100 group-hover:text-white'
                                    }`}
                                  >
                                    {item.title}
                                  </span>
                                  {isSolved && (
                                    <CheckCircle2
                                      aria-label="Solved"
                                      className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                                    />
                                  )}
                                </div>
                                <p className="text-xs text-slate-400 truncate mt-0.5">
                                  {item.description}
                                </p>
                              </div>
                            </div>

                            {/* Right: Difficulty Dot + Label · XP · Arrow */}
                            <div className="flex items-center gap-3.5 shrink-0">
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
                                <span
                                  aria-hidden="true"
                                  className={`w-1.5 h-1.5 rounded-full ${diffAccent.dotClass}`}
                                />
                                <span className={diffAccent.textClass}>
                                  {item.difficulty}
                                </span>
                              </span>

                              <span className="hidden sm:inline-block font-mono text-[11px] text-slate-500 tabular-nums w-12 text-right">
                                +{item.xpReward} XP
                              </span>

                              <ArrowRight
                                aria-hidden="true"
                                className={`w-4 h-4 transition-transform shrink-0 ${
                                  isSelected
                                    ? 'text-violet-300 translate-x-0.5'
                                    : 'text-slate-500 group-hover:text-slate-200 group-hover:translate-x-0.5'
                                }`}
                              />
                            </div>
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Quiet List Footer: Secondary Filters, Concept Guides & Pagination */}
                <div className="px-5 py-3 border-t border-white/[0.06] bg-[#080710]/70 flex flex-wrap items-center justify-between gap-2.5 text-xs text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      id="dsa-category-filter"
                      aria-label="Filter by Category"
                      value={categoryFilter}
                      onChange={(e) => {
                        setCategoryFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="rounded-lg bg-[#0d0c18] border border-white/[0.08] px-2.5 py-1 text-[11px] text-slate-300 outline-none cursor-pointer focus:border-violet-400/50"
                    >
                      <option value="All">
                        All Topics ({DSA_CATEGORIES.length})
                      </option>
                      {DSA_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>

                    <select
                      id="dsa-status-filter"
                      aria-label="Filter by Solved Status"
                      value={statusFilter}
                      onChange={(e) => {
                        setStatusFilter(
                          e.target.value as 'All' | 'Solved' | 'Unsolved'
                        );
                        setCurrentPage(1);
                      }}
                      className="rounded-lg bg-[#0d0c18] border border-white/[0.08] px-2.5 py-1 text-[11px] text-slate-300 outline-none cursor-pointer focus:border-violet-400/50"
                    >
                      <option value="All">All ({DSA_300_PROBLEMS.length})</option>
                      <option value="Solved">Solved ({solvedIds.length})</option>
                      <option value="Unsolved">
                        Unsolved ({DSA_300_PROBLEMS.length - solvedIds.length})
                      </option>
                    </select>

                    <button
                      type="button"
                      onClick={() => setViewMode('concepts')}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-violet-300 hover:text-violet-200 hover:bg-violet-500/10 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <BookOpen className="w-3 h-3" />
                      <span>Concept Guides</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                    <span className="text-slate-500">
                      {filteredProblems.length} shown
                    </span>
                    {!showAllRows && totalPages > 1 && (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          className="px-2 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-slate-300 disabled:opacity-35 cursor-pointer"
                        >
                          Prev
                        </button>
                        <span className="px-1.5 text-slate-400">
                          {safePage}/{totalPages}
                        </span>
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() =>
                            setCurrentPage((p) => Math.min(totalPages, p + 1))
                          }
                          className="px-2 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-slate-300 disabled:opacity-35 cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowAllRows((prev) => !prev)}
                      className="text-violet-300/90 hover:text-violet-200 underline underline-offset-2 cursor-pointer whitespace-nowrap"
                    >
                      {showAllRows ? 'Paginate' : 'All'}
                    </button>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Selected Problem Preview Panel (~45%) */}
              <aside
                aria-label="Selected Problem Preview"
                className="p-6 sm:p-8 flex flex-col justify-between gap-7 bg-[#090811]/70 min-w-0"
              >
                <div className="space-y-5">
                  {/* Top Status Bar */}
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <div className="inline-flex items-center gap-2 text-slate-300 font-medium">
                      <Sparkles
                        aria-hidden="true"
                        className="w-4 h-4 text-violet-400 shrink-0"
                      />
                      <span>
                        {isContinueTarget
                          ? 'Continue where you left off'
                          : 'Selected Challenge'}
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-2 shrink-0">
                      {isPreviewSolved && (
                        <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Solved</span>
                        </span>
                      )}
                      <span
                        className={`font-medium ${previewDiffAccent.textClass}`}
                      >
                        {previewProblem.difficulty}
                      </span>
                    </div>
                  </div>

                  {/* Problem Heading & Description */}
                  <div className="space-y-2.5">
                    <h2 className="text-xl sm:text-[23px] font-display font-bold text-white tracking-tight leading-snug text-balance">
                      <span className="tabular-nums">
                        {String(previewProblem.id).padStart(2, '0')}
                      </span>{' '}
                      <span className="text-slate-500" aria-hidden="true">
                        ·
                      </span>{' '}
                      {previewProblem.title}
                    </h2>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span>{previewProblem.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-violet-300/90">
                        +{previewProblem.xpReward} XP
                      </span>
                    </div>

                    <p className="text-sm text-slate-300 leading-relaxed pt-1">
                      {previewProblem.description}
                    </p>
                  </div>

                  {/* Dark Inset EXAMPLE Box */}
                  <div className="rounded-2xl bg-[#05050a] border border-white/[0.07] p-4 sm:p-5 space-y-2.5">
                    <div className="text-[11px] font-mono font-semibold tracking-wider text-slate-400 uppercase">
                      EXAMPLE
                    </div>
                    <div className="font-mono text-xs sm:text-[13px] leading-relaxed space-y-1.5 break-words">
                      <div>
                        <span className="text-slate-400">Input: </span>
                        <span className="text-slate-100">
                          {previewProblem.sampleTestCase.input}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">Output: </span>
                        <span className="text-slate-100">
                          {previewProblem.sampleTestCase.expectedOutput}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Pace Progress & Full-Width Glowing Violet CTA */}
                <div className="space-y-4 pt-2">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                      <span className="text-slate-400">Your pace today</span>
                      <span className="text-slate-200 font-medium tabular-nums">
                        {solvedIds.length} of {DSA_300_PROBLEMS.length} solved
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-label="Solved DSA challenges progress"
                      aria-valuenow={solvedIds.length}
                      aria-valuemin={0}
                      aria-valuemax={DSA_300_PROBLEMS.length}
                      className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden"
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#8b5cf6] via-[#b46bff] to-[#d8b4fe] shadow-[0_0_14px_rgba(168,85,247,0.75)] transition-all duration-300"
                        style={{ width: `${displayedProgressPercent}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenProblem(previewProblem)}
                    className="w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#a855f7] via-[#b87aff] to-[#c084fc] hover:from-[#b46bff] hover:via-[#c48dff] hover:to-[#d8b4fe] text-[#090514] font-display font-bold text-sm tracking-wide inline-flex items-center justify-center gap-2 shadow-[0_0_32px_rgba(168,85,247,0.52)] hover:shadow-[0_0_40px_rgba(192,132,252,0.68)] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
                  >
                    <span>Start Solving</span>
                    <Play className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
                  </button>
                </div>
              </aside>
            </div>
          </section>
        </div>
      ) : (
        /* ====================================================================
           VIEW 2: OBSIDIAN DARK + VIOLET PROBLEM SOLVER & MONACO IDE
           Top: Problem Specification + Example 1 + Constraints
           Bottom-Left: Language Pills + Monaco Editor + Execution Console
           Bottom-Right: Segmented Test Cases / Hints / Approach Panel
           ==================================================================== */
        (() => {
          const problemDiffAccent = getDsaDifficultyAccent(problem.difficulty);
          const paddedProblemId = String(problem.id).padStart(3, '0');
          const constraintLines = problem.constraints
            .split(/\n|;\s*/)
            .map((line) => line.replace(/^[-•*]\s*/, '').trim())
            .filter(Boolean);

          const previewTestCases = testResult
            ? testResult.cases
            : [
                {
                  caseNumber: 1,
                  input: customTestInput || problem.sampleTestCase.input,
                  expectedOutput: problem.sampleTestCase.expectedOutput,
                  actualOutput: '',
                  passed: false,
                  pending: true,
                },
                {
                  caseNumber: 2,
                  input: problem.sampleTestCase.input,
                  expectedOutput: problem.sampleTestCase.expectedOutput,
                  actualOutput: '',
                  passed: false,
                  pending: true,
                },
                {
                  caseNumber: 3,
                  input: 'Edge / boundary verification case',
                  expectedOutput: 'Validated on Run & Submit',
                  actualOutput: '',
                  passed: false,
                  pending: true,
                },
              ];

          const handleApplyCustomTestCase = async () => {
            const trimmed = customCaseDraft.trim();
            if (!trimmed) return;
            setCustomTestInput(trimmed);
            setShowCustomCaseComposer(false);
            setCustomCaseDraft('');
            setIsRunningCode(true);
            setSubmissionBanner(null);
            try {
              const result = await runDsaProblemTests({
                problem,
                language: dsaLang,
                code: codeBuffer,
                customInput: trimmed,
              });
              setTestResult(result);
            } finally {
              setIsRunningCode(false);
            }
          };

          return (
            <div className="relative max-w-[1320px] mx-auto w-full space-y-5">
              {/* Soft ambient violet glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-[72%] h-36 rounded-full bg-violet-600/18 blur-3xl -z-10"
              />

              {/* Compact Top Return Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className="px-3.5 py-2 rounded-full bg-[#0d0c14] hover:bg-white/[0.06] border border-white/[0.09] hover:border-violet-400/40 text-xs font-medium text-slate-200 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-violet-400" />
                  <span>Back to DSA Practice</span>
                </button>

                <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
                  <span>{problem.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-violet-300 tabular-nums">
                    +{problem.xpReward} XP
                  </span>
                  {isCurrentProblemSolved && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Solved</span>
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* TOP OBSIDIAN CARD: Title + Difficulty + Prev/Next + 3-Column Spec Grid */}
              <section
                aria-label="Problem Specification"
                className="relative rounded-[22px] bg-[#0d0c14]/95 border border-white/[0.08] shadow-[0_20px_60px_rgba(0,0,0,0.55)] overflow-hidden p-5 sm:p-7 space-y-6"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/45 to-transparent"
                />

                {/* Problem Title Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3 min-w-0">
                    <h1 className="text-xl sm:text-[26px] font-display font-bold tracking-tight text-white leading-tight text-balance">
                      <span className="tabular-nums text-slate-200">
                        {paddedProblemId}
                      </span>{' '}
                      <span className="text-slate-500" aria-hidden="true">
                        ·
                      </span>{' '}
                      {problem.title}
                    </h1>

                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 ${problemDiffAccent.badgeClass}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-1.5 h-1.5 rounded-full ${problemDiffAccent.dotClass}`}
                      />
                      <span>{problem.difficulty}</span>
                    </span>
                  </div>

                  {/* Prev / Next Problem Switcher Pills */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={problem.id <= 1}
                      onClick={() => {
                        const prevProb = DSA_300_PROBLEMS.find(
                          (p) => p.id === problem.id - 1
                        );
                        if (prevProb) handleOpenProblem(prevProb);
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-[#08070f] hover:bg-white/[0.06] border border-white/[0.09] hover:border-violet-400/40 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                    >
                      ← Prev
                    </button>
                    <button
                      type="button"
                      disabled={problem.id >= DSA_300_PROBLEMS.length}
                      onClick={() => {
                        const nextProb = DSA_300_PROBLEMS.find(
                          (p) => p.id === problem.id + 1
                        );
                        if (nextProb) handleOpenProblem(nextProb);
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-[#08070f] hover:bg-white/[0.06] border border-white/[0.09] hover:border-violet-400/40 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Next →
                    </button>
                  </div>
                </div>

                {/* 3-Column Specification Grid: Problem Statement | Example 1 | Constraints */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Problem Statement */}
                  <div className="lg:col-span-5 space-y-2.5 min-w-0">
                    <div className="text-[11px] font-mono font-semibold tracking-[0.12em] text-violet-300/80 uppercase">
                      Problem Statement
                    </div>
                    <p className="text-sm text-slate-200 leading-relaxed">
                      {problem.description}
                    </p>
                  </div>

                  {/* Example 1 Inset Box */}
                  <div className="lg:col-span-4 rounded-2xl bg-[#07060d] border border-white/[0.06] p-4 space-y-3 flex flex-col justify-between min-w-0">
                    <div className="text-[11px] font-mono font-semibold tracking-[0.12em] text-slate-400 uppercase">
                      Example 1
                    </div>
                    <div className="font-mono text-xs leading-relaxed space-y-1.5 break-words">
                      <div>
                        <span className="text-slate-500">Input: </span>
                        <span className="text-slate-100">
                          {problem.sampleTestCase.input}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">Output: </span>
                        <span className="text-violet-200 font-semibold">
                          {problem.sampleTestCase.expectedOutput}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Constraints Inset Box */}
                  <div className="lg:col-span-3 rounded-2xl bg-[#07060d] border border-white/[0.06] p-4 space-y-3 flex flex-col justify-between min-w-0">
                    <div className="text-[11px] font-mono font-semibold tracking-[0.12em] text-slate-400 uppercase">
                      Constraints
                    </div>
                    <ul className="space-y-1.5 font-mono text-xs text-slate-300">
                      {constraintLines.map((line, idx) => (
                        <li key={idx} className="flex items-start gap-2 break-words">
                          <span
                            aria-hidden="true"
                            className="text-violet-400 select-none"
                          >
                            •
                          </span>
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>

              {/* Accepted Submission Toast Banner */}
              {submissionBanner && (
                <div
                  role="status"
                  className="rounded-2xl bg-emerald-950/35 border border-emerald-500/45 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm font-mono text-emerald-200 shadow-[0_0_28px_rgba(16,185,129,0.18)]"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{submissionBanner}</span>
                  </div>
                  <span className="text-violet-200 font-bold shrink-0 tabular-nums">
                    +{problem.xpReward} XP
                  </span>
                </div>
              )}

              {/* LOWER SPLIT-PANE WORKSPACE: Left (Editor + Console) | Right (Test Cases / Hints / Approach) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* LEFT COLUMN (7 Cols): Code Editor + Execution Console */}
                <div className="lg:col-span-7 flex flex-col gap-5 min-w-0">
                  {/* Monaco Code Editor Card */}
                  <section
                    aria-label="Code Editor"
                    className="rounded-[22px] bg-[#0d0c14] border border-white/[0.08] shadow-[0_18px_50px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col"
                  >
                    {/* Top Language Pills & Editor Actions */}
                    <div className="px-4 sm:px-5 py-3 bg-[#090811] border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <label htmlFor="dsa-lang-select" className="sr-only">
                          Select Solution Language
                        </label>
                        <select
                          id="dsa-lang-select"
                          aria-label="Select Solution Language"
                          value={dsaLang}
                          onChange={(e) =>
                            handleChangeDsaLanguage(
                              e.target.value as DsaLanguageKey
                            )
                          }
                          className="sm:hidden rounded-full bg-[#131122] border border-violet-400/40 px-3 py-1.5 text-xs font-medium text-white outline-none cursor-pointer"
                        >
                          {DSA_LANGUAGES.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.label}
                            </option>
                          ))}
                        </select>

                        <div
                          role="tablist"
                          aria-label="Editor Language Selector"
                          className="hidden sm:flex flex-wrap items-center gap-1.5"
                        >
                          {DSA_LANGUAGES.map((l) => {
                            const active = dsaLang === l.id;
                            return (
                              <button
                                key={l.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => handleChangeDsaLanguage(l.id)}
                                className={`px-3.5 py-1 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                                  active
                                    ? 'bg-violet-500/18 border border-violet-400/55 text-violet-100 shadow-[0_0_16px_rgba(139,92,246,0.25)]'
                                    : 'bg-white/[0.02] border border-white/[0.08] text-slate-400 hover:text-white hover:border-white/[0.16]'
                                }`}
                              >
                                {l.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isLoadingDsaDebug}
                          onClick={handleExplainDsaError}
                          title="AI Explain Error / Debug (BYOK Gemini)"
                          aria-label="AI Explain Error or Debug"
                          className="w-8 h-8 rounded-full bg-white/[0.03] hover:bg-violet-500/15 border border-white/[0.09] hover:border-violet-400/45 text-slate-300 hover:text-violet-200 inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isLoadingDsaDebug ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-300" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setCodeBuffer(getDsaStarterCode(problem, dsaLang));
                            setTestResult(null);
                            setSubmissionBanner(null);
                          }}
                          title="Reset starter code"
                          aria-label="Reset starter code"
                          className="w-8 h-8 rounded-full bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.09] hover:border-violet-400/40 text-slate-300 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Monaco Editor Blended into Obsidian Surface */}
                    <div className="bg-[#0d0c14] min-h-[340px]">
                      <Editor
                        height="350px"
                        theme="edoc-obsidian"
                        beforeMount={(monaco) => {
                          monaco.editor.defineTheme('edoc-obsidian', {
                            base: 'vs-dark',
                            inherit: true,
                            rules: [
                              { token: 'keyword', foreground: 'c084fc' },
                              { token: 'type', foreground: '67e8f9' },
                              { token: 'string', foreground: '86efac' },
                              { token: 'number', foreground: 'f9a8d4' },
                              { token: 'comment', foreground: '645f7d', fontStyle: 'italic' },
                              { token: 'identifier', foreground: 'e2e0f5' },
                            ],
                            colors: {
                              'editor.background': '#0d0c14',
                              'editor.foreground': '#e2e0f5',
                              'editor.lineHighlightBackground': '#151324',
                              'editorLineNumber.foreground': '#4e4966',
                              'editorLineNumber.activeForeground': '#c4b5fd',
                              'editor.selectionBackground': '#7c3aed44',
                              'editorCursor.foreground': '#c084fc',
                              'editorIndentGuide.background1': '#1f1c30',
                            },
                          });
                        }}
                        language={currentLangMeta.monacoLang}
                        value={codeBuffer}
                        onChange={(val) => setCodeBuffer(val ?? '')}
                        loading={
                          <textarea
                            aria-label="DSA Solution Code Editor"
                            value={codeBuffer}
                            onChange={(e) => setCodeBuffer(e.target.value)}
                            className="w-full h-[350px] bg-[#0d0c14] text-slate-100 font-mono text-xs sm:text-sm p-4 outline-none border-none resize-none"
                          />
                        }
                        options={{
                          minimap: { enabled: false },
                          fontSize: 13,
                          lineHeight: 22,
                          fontFamily: 'JetBrains Mono, monospace',
                          scrollBeyondLastLine: false,
                          automaticLayout: true,
                          padding: { top: 14, bottom: 14 },
                          renderLineHighlight: 'line',
                        }}
                      />
                    </div>

                    {/* Bottom Editor Footer: UTF-8 Meta + Run & Test + Glowing Submit Solution */}
                    <div className="px-4 sm:px-5 py-3 bg-[#090811] border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                      <span className="font-mono text-[11px] text-slate-500 tracking-wide">
                        UTF-8 · SPACES: 4 · {currentLangMeta.label}
                      </span>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          disabled={isRunningCode}
                          onClick={handleRunCodeOnly}
                          className="px-4 py-2 rounded-full bg-[#151324] hover:bg-[#1e1b33] border border-white/[0.12] hover:border-violet-400/45 text-slate-100 text-xs font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5 text-violet-300" />
                          <span>
                            {isRunningCode ? 'Running...' : 'Run & Test'}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={isRunningCode}
                          onClick={handleSubmitSolution}
                          className="px-5 py-2 rounded-full bg-gradient-to-r from-[#8b5cf6] via-[#a855f7] to-[#c084fc] hover:from-[#9d68ff] hover:via-[#b66dff] hover:to-[#d8b4fe] text-white font-display font-semibold text-xs inline-flex items-center gap-1.5 shadow-[0_0_26px_rgba(168,85,247,0.48)] hover:shadow-[0_0_34px_rgba(192,132,252,0.65)] transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          <Zap className="w-3.5 h-3.5 fill-current" />
                          <span>Submit Solution</span>
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* Execution Console Card */}
                  <section
                    aria-label="Execution Console"
                    className="rounded-[22px] bg-[#0d0c14] border border-white/[0.08] overflow-hidden flex flex-col"
                  >
                    <div className="px-4 sm:px-5 py-2.5 bg-[#090811] border-b border-white/[0.07] flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.1em] text-slate-300 uppercase">
                        <TerminalIcon className="w-3.5 h-3.5 text-violet-400" />
                        <span>Execution Console</span>
                      </div>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono border tabular-nums ${
                          isRunningCode
                            ? 'bg-violet-500/15 border-violet-400/40 text-violet-200'
                            : testResult
                            ? testResult.allPassed
                              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                              : 'bg-rose-500/15 border-rose-400/35 text-rose-300'
                            : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                        }`}
                      >
                        {isRunningCode
                          ? 'Running...'
                          : testResult
                          ? `${testResult.passedCount}/${testResult.totalCount} Passed · ${testResult.runtimeMs}ms`
                          : 'Ready'}
                      </span>
                    </div>

                    <div className="p-4 font-mono text-xs space-y-2 max-h-[210px] overflow-y-auto">
                      {!testResult ? (
                        <p className="text-slate-400 leading-relaxed">
                          Run your {currentLangMeta.label} solution via Pyodide /
                          real compilers to inspect live stdout, or click{' '}
                          <span className="text-violet-300">Submit Solution</span>{' '}
                          to verify all test cases and earn +{problem.xpReward}{' '}
                          XP.
                        </p>
                      ) : (
                        <>
                          {testResult.stderr && (
                            <pre className="rounded-xl bg-rose-950/30 border border-rose-500/35 p-3 text-rose-300 whitespace-pre-wrap break-words">
                              {testResult.stderr}
                            </pre>
                          )}
                          <div className="space-y-1.5">
                            {testResult.cases.map((c) => (
                              <div
                                key={c.caseNumber}
                                className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[12px] leading-relaxed"
                              >
                                <span className="text-violet-300 font-semibold">
                                  [Case {c.caseNumber}]
                                </span>
                                <span className="text-slate-400">
                                  Output:{' '}
                                  <span className="text-slate-100">
                                    {c.actualOutput || '(empty)'}
                                  </span>
                                </span>
                                <span className="text-slate-600">|</span>
                                <span className="text-slate-400">
                                  Expected:{' '}
                                  <span className="text-slate-200">
                                    {c.expectedOutput}
                                  </span>
                                </span>
                                <span className="text-slate-600">—</span>
                                <span
                                  className={
                                    c.passed
                                      ? 'text-violet-300 font-semibold'
                                      : 'text-rose-400 font-semibold'
                                  }
                                >
                                  {c.passed ? 'PASSED' : 'FAILED'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}

                      {/* BYOK AI Debugger Feedback Inline in Console */}
                      {dsaDebugMissingKey && (
                        <div className="pt-2">
                          <MissingKeyPrompt
                            featureName="DSA AI Debugger"
                            onOpenApiKeyModal={() => onOpenApiKeyModal?.()}
                            onDismiss={() => setDsaDebugMissingKey(false)}
                          />
                        </div>
                      )}

                      {dsaDebugError && (
                        <div className="pt-2">
                          <ByokErrorBanner
                            error={dsaDebugError}
                            onOpenApiKeyModal={() => onOpenApiKeyModal?.()}
                            onRetry={handleExplainDsaError}
                            onDismiss={() => setDsaDebugError(null)}
                          />
                        </div>
                      )}

                      {dsaDebugOutput && (
                        <div className="mt-2 rounded-xl bg-[#07060d] border border-violet-400/30 p-3.5 text-xs text-slate-200 leading-relaxed space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-mono text-violet-300 pb-1 border-b border-white/[0.07]">
                            <span>AI DEBUGGER · {GEMINI_BYOK_MODEL}</span>
                            <button
                              type="button"
                              onClick={() => setDsaDebugOutput(null)}
                              className="text-slate-400 hover:text-white cursor-pointer"
                            >
                              Clear
                            </button>
                          </div>
                          <div className="whitespace-pre-wrap font-sans text-xs text-slate-200">
                            {dsaDebugOutput}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Interactive Custom Stdin Input Bar */}
                    <div className="px-4 py-2.5 bg-[#07060d] border-t border-white/[0.06] flex items-center gap-2.5">
                      <label
                        htmlFor="dsa-custom-stdin"
                        className="font-mono text-xs text-violet-400 font-semibold select-none shrink-0"
                        title="Custom Test Input (stdin)"
                      >
                        $
                      </label>
                      <input
                        id="dsa-custom-stdin"
                        type="text"
                        value={customTestInput}
                        onChange={(e) => setCustomTestInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleRunCodeOnly();
                          }
                        }}
                        placeholder="Enter custom stdin and press Enter to run..."
                        className="flex-1 min-w-0 bg-transparent font-mono text-xs text-slate-200 placeholder:text-slate-500 outline-none"
                      />
                    </div>
                  </section>
                </div>

                {/* RIGHT COLUMN (5 Cols): Obsidian Tabbed Panel (Test Cases | Hints | Approach) */}
                <aside
                  aria-label="Test Cases, Hints, and Approach"
                  className="lg:col-span-5 rounded-[22px] bg-[#0d0c14] border border-white/[0.08] shadow-[0_18px_50px_rgba(0,0,0,0.5)] p-5 flex flex-col justify-between gap-5 min-w-0"
                >
                  <div className="space-y-4 flex-1 flex flex-col min-h-0">
                    {/* Top Segmented Tab Bar */}
                    <div
                      role="tablist"
                      aria-label="Problem Solver Helper Tabs"
                      className="grid grid-cols-3 gap-1.5 pb-4 border-b border-white/[0.07]"
                    >
                      {(
                        [
                          { id: 'cases', label: 'Test Cases' },
                          { id: 'hints', label: 'Hints' },
                          { id: 'approach', label: 'Solutions' },
                        ] as const
                      ).map((tab) => {
                        const active = solverRightTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setSolverRightTab(tab.id)}
                            className={`px-3 py-2 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-violet-500/18 border border-violet-400/50 text-violet-100 shadow-[0_0_16px_rgba(139,92,246,0.2)]'
                                : 'text-slate-400 hover:text-white border border-transparent hover:bg-white/[0.04]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* TAB 1: TEST CASES */}
                    {solverRightTab === 'cases' && (
                      <div className="space-y-3 flex-1 overflow-y-auto pr-0.5 max-h-[480px]">
                        {previewTestCases.map((tc) => {
                          const isPending =
                            'pending' in tc && Boolean(tc.pending);
                          return (
                            <div
                              key={tc.caseNumber}
                              className={`rounded-2xl bg-[#07060d] border p-4 space-y-2.5 transition-colors ${
                                isPending
                                  ? 'border-white/[0.07]'
                                  : tc.passed
                                  ? 'border-violet-400/35'
                                  : 'border-rose-500/40'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display font-semibold text-base text-white">
                                  Case {tc.caseNumber}
                                </span>

                                <span
                                  className={`px-3 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${
                                    isPending
                                      ? 'bg-white/[0.04] border-white/[0.1] text-slate-400'
                                      : tc.passed
                                      ? 'bg-violet-500/18 border-violet-400/45 text-violet-200'
                                      : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                                  }`}
                                >
                                  {isPending
                                    ? 'Pending'
                                    : tc.passed
                                    ? 'Passed ✓'
                                    : 'Failed ✗'}
                                </span>
                              </div>

                              <div className="font-mono text-xs space-y-1 break-words">
                                <div>
                                  <span className="text-slate-500">Input: </span>
                                  <span className="text-slate-200">
                                    {tc.input}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-slate-500">
                                    Expected:{' '}
                                  </span>
                                  <span className="text-slate-200">
                                    {tc.expectedOutput}
                                  </span>
                                </div>
                                {!isPending && (
                                  <div>
                                    <span className="text-slate-500">
                                      Actual:{' '}
                                    </span>
                                    <span
                                      className={
                                        tc.passed
                                          ? 'text-emerald-300'
                                          : 'text-rose-300'
                                      }
                                    >
                                      {tc.actualOutput || '(empty)'}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {showCustomCaseComposer && (
                          <div className="rounded-2xl bg-[#07060d] border border-violet-400/40 p-4 space-y-3">
                            <div className="flex items-center justify-between text-xs font-medium text-violet-200">
                              <span>Custom Test Input</span>
                              <button
                                type="button"
                                onClick={() => setShowCustomCaseComposer(false)}
                                className="text-slate-400 hover:text-white cursor-pointer"
                                aria-label="Close custom test case input"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <input
                              type="text"
                              value={customCaseDraft}
                              onChange={(e) =>
                                setCustomCaseDraft(e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleApplyCustomTestCase();
                                }
                              }}
                              placeholder={problem.sampleTestCase.input}
                              className="w-full rounded-xl bg-[#0d0c14] border border-white/[0.1] focus:border-violet-400/55 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 outline-none"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setShowCustomCaseComposer(false)}
                                className="px-3 py-1.5 rounded-full text-xs text-slate-400 hover:text-white cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={!customCaseDraft.trim() || isRunningCode}
                                onClick={() => void handleApplyCustomTestCase()}
                                className="px-4 py-1.5 rounded-full bg-violet-500 hover:bg-violet-400 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                              >
                                Run Custom Case
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 2: HINTS & BYOK AI DEBUGGER */}
                    {solverRightTab === 'hints' && (
                      <div className="space-y-4 flex-1 overflow-y-auto pr-0.5 max-h-[480px]">
                        <div className="rounded-2xl bg-[#07060d] border border-white/[0.07] p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-200 inline-flex items-center gap-2">
                              <Lightbulb className="w-4 h-4 text-violet-400" />
                              <span>Algorithmic Hint (BYOK Gemini)</span>
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            Get a focused 3-point hint covering key intuition,
                            data structure choice, and optimal complexity without
                            spoiling the full solution.
                          </p>
                          <button
                            type="button"
                            disabled={isLoadingHint}
                            onClick={handleGetGeminiHint}
                            className="w-full py-2.5 px-4 rounded-full bg-gradient-to-r from-[#8b5cf6] via-[#a855f7] to-[#c084fc] hover:from-[#9d68ff] hover:to-[#d8b4fe] text-white font-display font-semibold text-xs inline-flex items-center justify-center gap-2 shadow-[0_0_22px_rgba(168,85,247,0.4)] cursor-pointer disabled:opacity-55"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>
                              {isLoadingHint
                                ? 'Generating Hint...'
                                : 'Get Gemini Hint'}
                            </span>
                          </button>

                          {hintMissingKey && (
                            <MissingKeyPrompt
                              featureName="DSA AI Hints"
                              onOpenApiKeyModal={() => onOpenApiKeyModal?.()}
                              onDismiss={() => setHintMissingKey(false)}
                            />
                          )}

                          {hintError && (
                            <ByokErrorBanner
                              error={hintError}
                              onOpenApiKeyModal={() => onOpenApiKeyModal?.()}
                              onRetry={handleGetGeminiHint}
                              onDismiss={() => setHintError(null)}
                            />
                          )}

                          {geminiHint && (
                            <div
                              aria-label="Gemini Hint Output"
                              className="rounded-xl bg-[#0d0c14] border border-violet-400/30 p-3.5 space-y-2 text-xs text-slate-200 leading-relaxed"
                            >
                              <div className="flex items-center justify-between text-[10px] font-mono text-violet-300 pb-1 border-b border-white/[0.06]">
                                <span>
                                  HINT · {problem.category.toUpperCase()}
                                </span>
                                <span>{GEMINI_BYOK_MODEL}</span>
                              </div>
                              <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 leading-relaxed">
                                {geminiHint}
                              </pre>
                            </div>
                          )}
                        </div>

                        <div className="rounded-2xl bg-[#07060d] border border-white/[0.07] p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-200 inline-flex items-center gap-2">
                              <Bug className="w-4 h-4 text-violet-400" />
                              <span>AI Code Debugger</span>
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            Diagnose failing test cases or compiler errors in
                            your current {currentLangMeta.label} implementation.
                          </p>
                          <button
                            type="button"
                            disabled={isLoadingDsaDebug}
                            onClick={handleExplainDsaError}
                            className="w-full py-2.5 px-4 rounded-full bg-white/[0.04] hover:bg-violet-500/15 border border-white/[0.1] hover:border-violet-400/45 text-slate-100 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55"
                          >
                            {isLoadingDsaDebug ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-300" />
                                <span>Analyzing Code...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                                <span>AI Explain Error / Debug</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* TAB 3: SOLUTIONS & APPROACH (Explicit Reveal Only) */}
                    {solverRightTab === 'approach' && (
                      <div className="space-y-4 flex-1 overflow-y-auto pr-0.5 max-h-[480px]">
                        <div className="rounded-2xl bg-[#07060d] border border-white/[0.07] p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-[11px] font-mono tracking-[0.12em] text-violet-300 uppercase">
                              Reference Solution ({currentLangMeta.label})
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setShowReferenceSolution((prev) => !prev)
                              }
                              className="px-3 py-1 rounded-full bg-white/[0.04] hover:bg-violet-500/18 border border-white/[0.1] hover:border-violet-400/45 text-[11px] font-medium text-violet-200 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              {showReferenceSolution
                                ? 'Hide Solution'
                                : 'Reveal Solution'}
                            </button>
                          </div>

                          {!showReferenceSolution ? (
                            <p className="text-xs text-slate-400 leading-relaxed">
                              Reference solutions stay hidden while you code so
                              you can solve{' '}
                              <span className="text-slate-200 font-medium">
                                {problem.title}
                              </span>{' '}
                              on your own first. Click{' '}
                              <span className="text-violet-300">
                                Reveal Solution
                              </span>{' '}
                              whenever you are ready to compare approaches.
                            </p>
                          ) : (
                            <div className="space-y-3">
                              <pre className="rounded-xl bg-[#0d0c14] border border-white/[0.08] p-3.5 font-mono text-[11.5px] leading-relaxed text-slate-200 overflow-x-auto max-h-[220px] overflow-y-auto">
                                {getDsaReferenceSolution(problem, dsaLang)}
                              </pre>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const sol = getDsaReferenceSolution(
                                      problem,
                                      dsaLang
                                    );
                                    navigator.clipboard
                                      ?.writeText(sol)
                                      .catch(() => {});
                                    setCopiedReferenceSolution(true);
                                    window.setTimeout(
                                      () => setCopiedReferenceSolution(false),
                                      1800
                                    );
                                  }}
                                  className="px-3.5 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <Check className="w-3.5 h-3.5 text-violet-300" />
                                  <span>
                                    {copiedReferenceSolution
                                      ? 'Copied'
                                      : 'Copy Solution'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setCodeBuffer(
                                      getDsaReferenceSolution(problem, dsaLang)
                                    );
                                    setTestResult(null);
                                    setSubmissionBanner(null);
                                  }}
                                  className="px-3.5 py-1.5 rounded-full bg-violet-500/18 hover:bg-violet-500/28 border border-violet-400/45 text-xs font-medium text-violet-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <Code2 className="w-3.5 h-3.5" />
                                  <span>Load Solution into Editor</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="rounded-2xl bg-[#07060d] border border-white/[0.07] p-4 space-y-2.5">
                          <div className="text-[11px] font-mono tracking-[0.12em] text-violet-300 uppercase">
                            Pattern Focus
                          </div>
                          <h3 className="text-sm font-display font-semibold text-white">
                            {problem.category} · {problem.difficulty}
                          </h3>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            Identify the core invariant for{' '}
                            <span className="text-white font-medium">
                              {problem.title}
                            </span>
                            , verify edge cases against the listed constraints,
                            and test with both default and custom inputs before
                            submitting for +{problem.xpReward} XP.
                          </p>
                        </div>

                        <div className="rounded-2xl bg-[#07060d] border border-white/[0.07] p-4 space-y-2.5">
                          <div className="text-[11px] font-mono tracking-[0.12em] text-slate-400 uppercase">
                            Supported Runtimes
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {problem.languages.map((lang) => (
                              <span
                                key={lang}
                                className="px-2.5 py-1 rounded-full bg-white/[0.03] border border-white/[0.08] font-mono text-[11px] text-slate-300"
                              >
                                {lang}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-2xl bg-[#07060d] border border-white/[0.07] p-4 space-y-2.5">
                          <div className="text-[11px] font-mono tracking-[0.12em] text-slate-400 uppercase">
                            Need Guided Intuition?
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSolverRightTab('hints');
                              if (!geminiHint && !isLoadingHint) {
                                void handleGetGeminiHint();
                              }
                            }}
                            className="w-full py-2.5 px-4 rounded-full bg-white/[0.04] hover:bg-violet-500/15 border border-white/[0.1] hover:border-violet-400/45 text-violet-200 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                          >
                            <Lightbulb className="w-3.5 h-3.5" />
                            <span>Open AI Hints &amp; Complexity Guide</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bottom Full-Width + Custom Test Case Action Pill */}
                  <button
                    type="button"
                    onClick={() => {
                      setSolverRightTab('cases');
                      setCustomCaseDraft(customTestInput);
                      setShowCustomCaseComposer((prev) => !prev);
                    }}
                    className="w-full py-2.5 px-4 rounded-full bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.09] hover:border-violet-400/45 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-violet-300" />
                    <span>Custom Test Case</span>
                  </button>
                </aside>
              </div>
            </div>
          );
        })()
      )}
    </div>
  );
};

// ============================================================================
// 7. LEADERBOARD VIEW (Live Authenticated User & Registered Accounts)
// ============================================================================
export const LeaderboardView: React.FC<{
  currentUser: UserProfile;
  currentUserXp: number;
  currentUserLevel: number;
}> = ({ currentUser, currentUserXp, currentUserLevel }) => {
  const activeProfiles: UserProfile[] = [
    {
      ...currentUser,
      xp: currentUserXp,
      level: currentUserLevel,
    },
  ];

  const entries = activeProfiles
    .map((prof) => {
      const isCurrentUser =
        prof.email.toLowerCase() === currentUser.email.toLowerCase();
      const lvl = calculateLevelFromXp(prof.xp ?? 0).level;
      return {
        uid: prof.uid,
        name: prof.name,
        email: prof.email,
        specialization: prof.isEduVerified
          ? 'Edu Verified Student'
          : 'Developer Account',
        solved: Array.isArray(prof.solvedDsaIds) ? prof.solvedDsaIds.length : 0,
        completedTopicsCount: Array.isArray(prof.completedTopics)
          ? prof.completedTopics.length
          : 0,
        level: lvl,
        xp: prof.xp ?? 0,
        isCurrentUser,
      };
    })
    .sort((a, b) => b.xp - a.xp || b.solved - a.solved);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div>
          <p className="text-xs font-mono text-cyan-400 tracking-wide">
            LIVE WORKSPACE STANDINGS
          </p>
          <h2 className="text-2xl font-display font-bold text-white mt-1">
            Student Developer Leaderboard
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Live progress for authenticated student accounts based on solved DSA problems, completed topics, and earned XP.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-amber-400 tabular-nums">
          <Trophy className="w-4 h-4" />
          <span>Your XP: {currentUserXp.toLocaleString()} XP</span>
        </div>
      </div>

      <div className="rounded-xl bg-[#0b101d] border border-slate-800/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-[#070a12] font-mono text-xs text-slate-400">
                <th className="py-3.5 px-5">Rank</th>
                <th className="py-3.5 px-5">Developer</th>
                <th className="py-3.5 px-5">Account Status</th>
                <th className="py-3.5 px-5 text-right">Topics Completed</th>
                <th className="py-3.5 px-5 text-right">Problems Solved</th>
                <th className="py-3.5 px-5 text-right">Level</th>
                <th className="py-3.5 px-5 text-right">Total XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 tabular-nums">
              {entries.map((entry, idx) => (
                <tr
                  key={entry.uid || entry.email}
                  className={
                    entry.isCurrentUser
                      ? 'bg-cyan-950/25 font-semibold'
                      : 'hover:bg-slate-800/30 transition-colors'
                  }
                >
                  <td className="py-3.5 px-5 font-mono text-xs text-slate-400">
                    #{idx + 1}
                  </td>
                  <td className="py-3.5 px-5 text-white">
                    {entry.name}{' '}
                    {entry.isCurrentUser && (
                      <span className="ml-1.5 text-xs font-mono text-cyan-400">
                        (You)
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-5 text-slate-400 text-xs">
                    {entry.specialization}
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono text-slate-200">
                    {entry.completedTopicsCount}
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono text-slate-200">
                    {entry.solved}
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono text-cyan-400">
                    Level {entry.level}
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono text-emerald-400">
                    {entry.xp.toLocaleString()} XP
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
