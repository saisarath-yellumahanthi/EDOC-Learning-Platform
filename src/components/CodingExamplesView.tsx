import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  FileCode2,
  FolderTree,
  Layers,
  Play,
  Search,
  Sparkles,
  Terminal as TerminalIcon,
} from 'lucide-react';
import {
  CODING_EXAMPLE_LANGUAGES,
  type CodingExampleDifficulty,
  type CodingExampleItem,
  type CodingExampleLanguageId,
  countLanguageExamples,
  getCodingExampleLanguageMeta,
  getCodingExamplesDataset,
  hasCodingExamples,
} from '../data/codingExamples';
import type { CurriculumLanguageId } from '../data/curriculum';
import type { TerminalCodePayload } from './WorkspaceViews';

interface CodingExamplesViewProps {
  onExploreCurriculum: (langId: CurriculumLanguageId) => void;
  onOpenTerminal: () => void;
  onOpenInTerminal: (payload: TerminalCodePayload) => void;
}

const KEYWORD_SET = new Set([
  'int',
  'float',
  'double',
  'char',
  'void',
  'bool',
  'return',
  'if',
  'else',
  'for',
  'while',
  'do',
  'switch',
  'case',
  'break',
  'continue',
  'struct',
  'class',
  'public',
  'private',
  'protected',
  'static',
  'final',
  'const',
  'let',
  'var',
  'function',
  'async',
  'await',
  'def',
  'import',
  'from',
  'as',
  'in',
  'not',
  'and',
  'or',
  'True',
  'False',
  'None',
  'true',
  'false',
  'null',
  'new',
  'try',
  'catch',
  'except',
  'SELECT',
  'FROM',
  'WHERE',
  'JOIN',
  'ON',
  'GROUP',
  'ORDER',
  'BY',
  'INSERT',
  'INTO',
  'VALUES',
  'CREATE',
  'TABLE',
  'AS',
  'AND',
  'OR',
  'DESC',
  'ASC',
  'LIMIT',
  '#include',
  'using',
  'namespace',
]);

function renderHighlightedCodeLine(line: string): React.ReactNode {
  const trimmed = line.trim();
  if (
    trimmed.startsWith('//') ||
    trimmed.startsWith('# ') ||
    trimmed.startsWith('--') ||
    trimmed.startsWith('/*')
  ) {
    return <span className="text-slate-500 italic">{line}</span>;
  }

  const tokenRegex =
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|#include|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('"') || token.startsWith("'")) {
      parts.push(
        <span key={match.index} className="text-emerald-300">
          {token}
        </span>
      );
    } else if (/^\d/.test(token)) {
      parts.push(
        <span key={match.index} className="text-amber-300">
          {token}
        </span>
      );
    } else if (KEYWORD_SET.has(token)) {
      parts.push(
        <span key={match.index} className="text-violet-300 font-semibold">
          {token}
        </span>
      );
    } else {
      parts.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts.length > 0 ? parts : ' ';
}

function getDifficultyTextClass(difficulty: CodingExampleDifficulty): string {
  if (difficulty === 'Beginner') return 'text-emerald-300';
  if (difficulty === 'Intermediate') return 'text-amber-300';
  return 'text-rose-300';
}

export const CodingExamplesView: React.FC<CodingExamplesViewProps> = ({
  onExploreCurriculum,
  onOpenTerminal,
  onOpenInTerminal,
}) => {
  const [selectedLang, setSelectedLang] =
    useState<CodingExampleLanguageId>('python');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [selectedSubtopicId, setSelectedSubtopicId] = useState<string | null>(
    null
  );
  const [selectedExampleId, setSelectedExampleId] = useState<string | null>(
    null
  );
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>(
    {}
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const langMeta = useMemo(
    () => getCodingExampleLanguageMeta(selectedLang),
    [selectedLang]
  );
  const dataset = useMemo(
    () => getCodingExamplesDataset(selectedLang),
    [selectedLang]
  );
  const hasExamplesForLang = useMemo(
    () => hasCodingExamples(selectedLang),
    [selectedLang]
  );

  // Filter topics/subtopics/examples when search query is active
  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return dataset.topics;
    return dataset.topics
      .map((topic) => {
        const topicMatch = topic.title.toLowerCase().includes(q);
        const filteredSubtopics = topic.subtopics
          .map((subtopic) => {
            const subtopicMatch = subtopic.title.toLowerCase().includes(q);
            const matchingExamples =
              topicMatch || subtopicMatch
                ? subtopic.examples
                : subtopic.examples.filter(
                    (ex) =>
                      ex.title.toLowerCase().includes(q) ||
                      ex.explanation.toLowerCase().includes(q) ||
                      ex.code.toLowerCase().includes(q)
                  );
            return { ...subtopic, examples: matchingExamples };
          })
          .filter((sub) => sub.examples.length > 0);
        return { ...topic, subtopics: filteredSubtopics };
      })
      .filter((topic) => topic.subtopics.length > 0);
  }, [dataset.topics, searchQuery]);

  // Synchronize default selected topic, subtopic, and example when switching languages or filtering
  useEffect(() => {
    if (filteredTopics.length === 0) {
      setSelectedTopicId(null);
      setSelectedSubtopicId(null);
      setSelectedExampleId(null);
      return;
    }

    const nextExpanded: Record<string, boolean> = {};
    filteredTopics.forEach((topic, idx) => {
      nextExpanded[topic.id] = idx === 0 || Boolean(searchQuery.trim());
    });
    setExpandedTopics(nextExpanded);

    const activeTopic =
      filteredTopics.find((t) => t.id === selectedTopicId) ?? filteredTopics[0];
    const activeSubtopic =
      activeTopic.subtopics.find((s) => s.id === selectedSubtopicId) ??
      activeTopic.subtopics[0] ??
      null;
    const activeExample =
      activeSubtopic?.examples.find((ex) => ex.id === selectedExampleId) ??
      activeSubtopic?.examples[0] ??
      null;

    setSelectedTopicId(activeTopic.id);
    setSelectedSubtopicId(activeSubtopic?.id ?? null);
    setSelectedExampleId(activeExample?.id ?? null);
  }, [selectedLang, filteredTopics, searchQuery]);

  const activeTopic = useMemo(
    () =>
      filteredTopics.find((t) => t.id === selectedTopicId) ??
      filteredTopics[0] ??
      null,
    [filteredTopics, selectedTopicId]
  );

  const activeSubtopic = useMemo(
    () =>
      activeTopic?.subtopics.find((s) => s.id === selectedSubtopicId) ??
      activeTopic?.subtopics[0] ??
      null,
    [activeTopic, selectedSubtopicId]
  );

  const activeExample: CodingExampleItem | null = useMemo(
    () =>
      activeSubtopic?.examples.find((ex) => ex.id === selectedExampleId) ??
      activeSubtopic?.examples[0] ??
      null,
    [activeSubtopic, selectedExampleId]
  );

  const handleCopyCode = async (example: CodingExampleItem) => {
    try {
      await navigator.clipboard.writeText(example.code);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = example.code;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    setCopiedId(example.id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === example.id ? null : prev));
    }, 1800);
  };

  const handleLaunchInTerminal = (example: CodingExampleItem) => {
    onOpenInTerminal({
      filename: langMeta.filename,
      language: langMeta.terminalLang,
      code: example.code,
      command: langMeta.runCommand,
      output: example.expectedOutput
        ? example.expectedOutput.split('\n')
        : [],
      chapterTitle: `${langMeta.label} Examples · ${example.title}`,
    });
  };

  const handleLanguageChange = (nextLang: CodingExampleLanguageId) => {
    setSelectedLang(nextLang);
    setSearchQuery('');
    setSelectedTopicId(null);
    setSelectedSubtopicId(null);
    setSelectedExampleId(null);
  };

  return (
    <div className="relative space-y-7">
      {/* Subtle Obsidian Violet Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 right-8 w-80 h-56 rounded-full bg-violet-600/12 blur-3xl -z-10"
      />

      {/* ================================================================= */}
      {/* HEADER & 8-LANGUAGE PILL SWITCHER                                 */}
      {/* ================================================================= */}
      <div className="flex flex-col gap-5 pb-2">
        <div className="space-y-2.5 max-w-3xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono text-violet-300 tracking-wider uppercase">
            <FileCode2 className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span>MODULE 07</span>
            <span className="text-slate-600" aria-hidden="true">
              •
            </span>
            <span className="text-slate-300">CODE EXAMPLES VAULT</span>
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-display font-bold tracking-tight text-white text-balance">
            Coding Examples by Language &amp; Topic
          </h1>

          <p className="text-sm sm:text-[15px] text-slate-400 leading-relaxed max-w-2xl">
            Curated, runnable code examples organized by language, topic, and
            subtopic so you can study clean patterns and launch them straight in
            the EDOC Terminal.
          </p>
        </div>

        {/* 8-Language Switcher Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Coding Examples Languages"
            className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-2xl bg-[#0c0b16] border border-white/[0.08] shadow-[0_8px_30px_rgba(0,0,0,0.35)]"
          >
            {CODING_EXAMPLE_LANGUAGES.map((lang) => {
              const active = selectedLang === lang.id;
              const exampleCount = countLanguageExamples(lang.id);
              return (
                <button
                  key={lang.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleLanguageChange(lang.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-gradient-to-r from-violet-500 to-purple-500 text-white shadow-[0_0_20px_rgba(139,92,246,0.45)]'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  <span>{lang.label}</span>
                  {exampleCount > 0 && (
                    <span
                      className={`text-[10px] tabular-nums ${
                        active ? 'text-violet-100' : 'text-slate-500'
                      }`}
                    >
                      {exampleCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="text-xs font-mono text-slate-400 tabular-nums">
            {hasExamplesForLang ? (
              <span>
                {langMeta.label} · {countLanguageExamples(selectedLang)}{' '}
                examples ready
              </span>
            ) : (
              <span>{langMeta.label} Track · Vault compiling</span>
            )}
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* DUAL-MODE STAGE: LIVE BROWSABLE VIEW OR OBSIDIAN "COMING SOON"    */}
      {/* ================================================================= */}
      {!hasExamplesForLang ? (
        /* COMING SOON TWO-COLUMN OBSIDIAN PREVIEW */
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_328px] gap-6 items-start">
          {/* Left Main Card */}
          <section
            aria-label={`${langMeta.label} Coding Examples Coming Soon`}
            className="relative rounded-2xl bg-[#0c0b16] border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.45)] p-7 sm:p-10 overflow-hidden space-y-7"
          >
            {/* Subtle top hairline glow */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/50 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 right-6 w-64 h-64 rounded-full bg-violet-600/12 blur-3xl"
            />

            <div className="relative space-y-4 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-500/15 border border-violet-400/40 text-violet-200 text-xs font-mono font-semibold tracking-wide shadow-[0_0_24px_rgba(139,92,246,0.28)]">
                <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                <span>Coming Soon</span>
              </div>

              <h2 className="text-2xl sm:text-[28px] font-display font-bold text-white tracking-tight text-balance">
                {langMeta.label} Coding Examples Are Being Compiled
              </h2>

              <p className="text-sm sm:text-[15px] text-slate-300/90 leading-relaxed">
                Curated, runnable {langMeta.label} code examples organized by
                every language, topic, and subtopic are currently being compiled
                and verified for our vault and will launch shortly. Once
                published, each snippet will include concise explanations,
                expected output, one-click copy, and direct execution inside the
                EDOC Terminal.
              </p>
            </div>

            {/* Quiet Unboxed Feature Highlights */}
            <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-5 pt-5 border-t border-white/[0.07]">
              <div className="space-y-1">
                <div className="text-xs font-mono text-violet-300 font-semibold">
                  01 · Topic Hierarchy
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Structured cleanly across {langMeta.sampleTopics.join(', ')}{' '}
                  and more.
                </p>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-mono text-violet-300 font-semibold">
                  02 · Verified Output
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Every example pairs clean code with expected runtime output
                  and notes.
                </p>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-mono text-violet-300 font-semibold">
                  03 · Terminal Launch
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Load any example straight into{' '}
                  <span className="text-slate-200 font-mono">
                    {langMeta.filename}
                  </span>{' '}
                  and run live.
                </p>
              </div>
            </div>

            {/* Two Working Action Pills */}
            <div className="relative flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onExploreCurriculum(langMeta.curriculumLang)}
                className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#7c3aed] via-[#8b5cf6] to-[#a78bfa] hover:from-[#8b5cf6] hover:to-[#c4b5fd] text-white font-display font-semibold text-xs tracking-[0.1em] uppercase inline-flex items-center gap-2 shadow-[0_0_28px_rgba(139,92,246,0.42)] transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>EXPLORE CURRICULUM</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onOpenTerminal}
                className="px-5 py-2.5 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.12] hover:border-violet-400/45 text-slate-100 font-display font-semibold text-xs tracking-[0.1em] uppercase inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
              >
                <TerminalIcon className="w-3.5 h-3.5 text-violet-300" />
                <span>OPEN TERMINAL</span>
              </button>
            </div>
          </section>

          {/* Right Sidebar Card: STRUCTURE PREVIEW */}
          <aside
            aria-label="Coding Examples Structure Preview"
            className="rounded-2xl bg-[#0c0b16] border border-white/[0.08] shadow-[0_16px_40px_rgba(0,0,0,0.4)] p-5 space-y-5"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-200 tracking-wider uppercase">
                <FolderTree className="w-4 h-4 text-violet-400 shrink-0" />
                <span>STRUCTURE PREVIEW</span>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                3 steps
              </span>
            </div>

            <ol className="space-y-4">
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-lg bg-violet-500/15 border border-violet-400/35 text-violet-200 font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  1
                </span>
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-semibold text-white">
                    1. Select Language
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Choose across all 8 EDOC tracks. Currently viewing{' '}
                    <span className="text-violet-300 font-mono">
                      {langMeta.label}
                    </span>
                    .
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-lg bg-white/[0.04] border border-white/[0.1] text-slate-300 font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  2
                </span>
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-semibold text-slate-200">
                    2. Choose Topic
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Filter into focused concepts such as{' '}
                    {langMeta.sampleTopics[0]} or {langMeta.sampleTopics[1]}.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-lg bg-white/[0.04] border border-white/[0.1] text-slate-300 font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  3
                </span>
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-semibold text-slate-200">
                    3. Pick Subtopic &amp; Run
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Inspect difficulty, explanation, expected output, copy
                    cleanly, or launch straight into the live terminal.
                  </p>
                </div>
              </li>
            </ol>

            <div className="pt-3 border-t border-white/[0.07] text-[11px] font-mono text-slate-500 flex items-center justify-between gap-2">
              <span className="truncate">Target file: {langMeta.filename}</span>
              <span className="text-violet-300/80 shrink-0">JSON-ready</span>
            </div>
          </aside>
        </div>
      ) : (
        /* LIVE BROWSABLE EXAMPLES VIEW (AUTO-ACTIVATED WHEN JSON ENTRIES EXIST) */
        <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-6 items-start">
          {/* Left Topic & Subtopic Filter Sidebar */}
          <aside
            aria-label="Topics and Subtopics Filter"
            className="rounded-2xl bg-[#0c0b16] border border-white/[0.08] p-4 space-y-4"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Filter ${langMeta.label} examples...`}
                aria-label={`Filter ${langMeta.label} examples`}
                className="w-full rounded-xl bg-[#06050d] border border-white/[0.08] focus:border-violet-400/50 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none transition-colors"
              />
            </div>

            {filteredTopics.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 space-y-2">
                <p>No examples match &ldquo;{searchQuery}&rdquo;.</p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-violet-300 hover:text-violet-200 font-mono underline cursor-pointer"
                >
                  Clear filter
                </button>
              </div>
            ) : (
              <nav className="space-y-2 max-h-[560px] overflow-y-auto pr-0.5">
                {filteredTopics.map((topic) => {
                  const isOpen = Boolean(expandedTopics[topic.id]);
                  const topicCount = topic.subtopics.reduce(
                    (acc, sub) => acc + sub.examples.length,
                    0
                  );
                  return (
                    <div key={topic.id} className="space-y-1">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTopics((prev) => ({
                            ...prev,
                            [topic.id]: !prev[topic.id],
                          }))
                        }
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-200 hover:bg-white/[0.04] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {isOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          <span className="truncate">{topic.title}</span>
                        </span>
                        <span className="font-mono text-[10px] text-slate-500 tabular-nums shrink-0">
                          {topicCount}
                        </span>
                      </button>

                      {isOpen && (
                        <div className="pl-4 space-y-1">
                          {topic.subtopics.map((subtopic) => {
                            const subActive =
                              activeTopic?.id === topic.id &&
                              activeSubtopic?.id === subtopic.id;
                            return (
                              <button
                                key={subtopic.id}
                                type="button"
                                onClick={() => {
                                  setSelectedTopicId(topic.id);
                                  setSelectedSubtopicId(subtopic.id);
                                  setSelectedExampleId(
                                    subtopic.examples[0]?.id ?? null
                                  );
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-all cursor-pointer ${
                                  subActive
                                    ? 'bg-violet-500/15 border border-violet-400/40 text-violet-100 font-semibold'
                                    : 'border border-transparent text-slate-400 hover:text-slate-100 hover:bg-white/[0.03]'
                                }`}
                              >
                                <span className="truncate">{subtopic.title}</span>
                                <span className="font-mono text-[10px] tabular-nums shrink-0">
                                  {subtopic.examples.length}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
            )}
          </aside>

          {/* Right Main Example Viewer */}
          <section
            aria-label="Code Example Viewer"
            className="min-w-0 space-y-5"
          >
            {/* Subtopic Example Selector Tabs */}
            {activeSubtopic && activeSubtopic.examples.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                {activeSubtopic.examples.map((ex) => {
                  const selected = activeExample?.id === ex.id;
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => setSelectedExampleId(ex.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-violet-500/20 border border-violet-400/45 text-white'
                          : 'bg-[#0c0b16] border border-white/[0.08] text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {ex.title}
                    </button>
                  );
                })}
              </div>
            )}

            {activeExample && (
              <div className="rounded-2xl bg-[#0c0b16] border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.45)] overflow-hidden">
                {/* Example Header */}
                <div className="px-6 py-5 border-b border-white/[0.07] space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                    <span>{langMeta.label}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeTopic?.title}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeSubtopic?.title}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${getDifficultyTextClass(
                        activeExample.difficulty
                      )}`}
                    >
                      {activeExample.difficulty}
                    </span>
                  </div>

                  <h2 className="text-xl font-display font-bold text-white">
                    {activeExample.title}
                  </h2>

                  <p className="text-sm text-slate-300 leading-relaxed">
                    {activeExample.explanation}
                  </p>
                </div>

                {/* Syntax-Highlighted Code Block Toolbar */}
                <div className="px-4 py-2.5 bg-[#0a0914] border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs font-mono text-slate-300">
                    <Code2 className="w-4 h-4 text-violet-400 shrink-0" />
                    <span className="font-semibold text-white">
                      {langMeta.filename}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      {activeExample.code.split('\n').length} lines
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyCode(activeExample)}
                      className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.09] text-xs font-mono text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      {copiedId === activeExample.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-300">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleLaunchInTerminal(activeExample)}
                      className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-violet-500 to-purple-500 hover:from-violet-400 hover:to-purple-400 text-white font-display font-semibold text-xs inline-flex items-center gap-1.5 shadow-[0_0_20px_rgba(139,92,246,0.4)] cursor-pointer transition-all whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Open in Terminal</span>
                    </button>
                  </div>
                </div>

                {/* Code Surface with Line Numbers */}
                <div className="bg-[#06050d] overflow-x-auto p-4 font-mono text-xs sm:text-[13px] leading-relaxed">
                  {activeExample.code.split('\n').map((line, lineIdx) => (
                    <div key={lineIdx} className="flex items-start gap-4">
                      <span className="w-7 text-right text-slate-600 select-none tabular-nums shrink-0">
                        {lineIdx + 1}
                      </span>
                      <span className="text-slate-100 whitespace-pre">
                        {renderHighlightedCodeLine(line)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Expected Output Section */}
                {activeExample.expectedOutput && (
                  <div className="px-5 py-4 bg-[#0a0914] border-t border-white/[0.07] space-y-2">
                    <div className="flex items-center gap-2 text-[11px] font-mono text-violet-300 uppercase tracking-wider">
                      <Layers className="w-3.5 h-3.5" />
                      <span>Expected Output</span>
                    </div>
                    <pre className="rounded-xl bg-[#06050d] border border-white/[0.07] px-3.5 py-2.5 text-xs font-mono text-emerald-300 whitespace-pre-wrap break-words m-0">
                      {activeExample.expectedOutput}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
