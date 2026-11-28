import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Copy,
  Check,
  Play,
  ArrowLeft,
  ArrowRight,
  ListTree,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  AlertTriangle,
  Info,
  FileCode2,
  Loader2,
  Terminal as TerminalIcon,
  Search,
  X,
  Layers,
  Clock,
} from 'lucide-react';
import {
  CurriculumCourse,
  CurriculumLanguageId,
  CurriculumLanguageMeta,
  CurriculumLoadResult,
  CurriculumTopic,
  CurriculumUnit,
  getAvailableCurriculumIds,
  getCurriculumMeta,
  loadCurriculumByLanguage,
} from '../data/curriculum';
import {
  AcademicCodeToken,
  buildTerminalPayloadForTopic,
  buildTopicAnchorId,
  buildTopicKey,
  CurriculumTerminalPayload,
  extractTableColumns,
  flattenCourseTopics,
  getAdjacentTopics,
  getCourseCompletionStats,
  getUnitCompletionCount,
  loadCompletedTopicKeys,
  saveCompletedTopicKeys,
  splitPointLabel,
  tokenizeAcademicCodeLine,
} from '../utils/curriculumHelpers';

interface AcademicCurriculumReaderProps {
  languageId: CurriculumLanguageId;
  userId?: string;
  onOpenInTerminal: (payload: CurriculumTerminalPayload) => void;
  onAwardXp?: (amount: number, reason: string) => void;
  onCompleteTopic?: (topicLabel: string) => void;
  onSwitchLanguage?: (langId: CurriculumLanguageId) => void;
}

const TOKEN_COLOR_MAP: Record<AcademicCodeToken['type'], string> = {
  plain: 'text-slate-200',
  keyword: 'text-cyan-300 font-medium',
  preprocessor: 'text-amber-300',
  string: 'text-emerald-300',
  comment: 'text-slate-500 italic',
  number: 'text-amber-300',
  function: 'text-sky-300',
  tag: 'text-cyan-400',
  property: 'text-sky-300',
};

const AcademicCodeExampleBlock: React.FC<{
  code: string;
  langId: CurriculumLanguageId;
  meta: CurriculumLanguageMeta;
  unit: CurriculumUnit;
  topic: CurriculumTopic;
  blockTitle?: string;
  expectedOutput?: string;
  onTryInTerminal: (payload: CurriculumTerminalPayload) => void;
}> = ({
  code,
  langId,
  meta,
  unit,
  topic,
  blockTitle,
  expectedOutput,
  onTryInTerminal,
}) => {
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => code.split('\n'), [code]);

  const payload = useMemo(
    () => buildTerminalPayloadForTopic(meta, unit, topic, code),
    [meta, unit, topic, code]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy via temporary textarea if clipboard API is blocked
      const el = document.createElement('textarea');
      el.value = code;
      el.setAttribute('readonly', '');
      el.style.position = 'absolute';
      el.style.left = '-9999px';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="rounded-xl bg-[#060911] border border-slate-800/90 overflow-hidden">
      <div className="px-4 py-2.5 bg-[#0a0f1c] border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="text-xs font-mono text-slate-200 truncate">
            {blockTitle || payload.filename}
          </span>
          <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap shrink-0">
            · {meta.shortName}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="px-2.5 py-1.5 rounded-lg bg-[#0d1424] hover:bg-slate-800 border border-slate-700/80 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            aria-label={`Copy ${topic.title} code`}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onTryInTerminal(payload)}
            className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>Try in Terminal</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto p-4 font-mono text-xs sm:text-[13px] leading-[1.65]">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, lineIdx) => {
              const tokens = tokenizeAcademicCodeLine(line, langId);
              return (
                <tr key={lineIdx} className="align-top">
                  <td
                    className="select-none pr-4 text-right text-[11px] text-slate-600 tabular-nums w-8 align-top"
                    aria-hidden="true"
                  >
                    {lineIdx + 1}
                  </td>
                  <td className="whitespace-pre text-slate-200">
                    {tokens.length === 0
                      ? ' '
                      : tokens.map((tok, tokIdx) => (
                          <span
                            key={tokIdx}
                            className={TOKEN_COLOR_MAP[tok.type]}
                          >
                            {tok.text}
                          </span>
                        ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {expectedOutput && (
        <div className="px-4 py-3 bg-[#080d18] border-t border-slate-800/80">
          <div className="text-[11px] font-mono text-slate-400 mb-1">
            Expected Output
          </div>
          <pre className="text-xs font-mono text-emerald-300 whitespace-pre-wrap leading-relaxed">
            {expectedOutput}
          </pre>
        </div>
      )}
    </div>
  );
};

const AcademicTopicArticle: React.FC<{
  langId: CurriculumLanguageId;
  meta: CurriculumLanguageMeta;
  unit: CurriculumUnit;
  topic: CurriculumTopic;
  anchorId: string;
  topicKey: string;
  isCompleted: boolean;
  showSectionHeading: boolean;
  onToggleComplete: (topicKey: string, topicLabel: string) => void;
  onTryInTerminal: (payload: CurriculumTerminalPayload) => void;
}> = ({
  langId,
  meta,
  unit,
  topic,
  anchorId,
  topicKey,
  isCompleted,
  showSectionHeading,
  onToggleComplete,
  onTryInTerminal,
}) => {
  const explanationParagraphs = useMemo(
    () =>
      topic.explanation
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean),
    [topic.explanation]
  );

  const tableColumns = useMemo(
    () => (topic.table && topic.table.length > 0 ? extractTableColumns(topic.table) : []),
    [topic.table]
  );

  const topicLabel = `${meta.shortName} · Unit ${unit.unit_number} · ${topic.topic_number}. ${topic.title}`;

  const renderCalloutBox = () => {
    const callout = topic.callout;
    if (!callout) return null;
    const title =
      typeof callout === 'string'
        ? 'Academic Note'
        : callout.title || 'Academic Note';
    const body = typeof callout === 'string' ? callout : callout.body;
    const variant: 'concept' | 'warning' | 'tip' =
      typeof callout === 'string' ? 'concept' : callout.variant || 'concept';

    const styleByVariant: Record<'concept' | 'warning' | 'tip', string> = {
      concept: 'bg-cyan-500/[0.04] border-cyan-500/25 text-cyan-200',
      tip: 'bg-emerald-500/[0.04] border-emerald-500/25 text-emerald-200',
      warning: 'bg-amber-500/[0.05] border-amber-500/30 text-amber-200',
    };

    return (
      <div className={`rounded-xl border p-4 sm:p-5 ${styleByVariant[variant]}`}>
        <div className="flex items-center gap-2 text-xs font-mono font-semibold mb-2">
          {variant === 'warning' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <Info className="w-4 h-4 shrink-0" />
          )}
          <span>{title}</span>
        </div>
        <p className="text-sm text-slate-200 leading-[1.75] max-w-[72ch] whitespace-pre-line">
          {body}
        </p>
      </div>
    );
  };

  return (
    <article
      id={anchorId}
      data-topic-key={topicKey}
      className="scroll-mt-6 rounded-2xl bg-[#0b101d] border border-slate-800/90 p-5 sm:p-7 space-y-5"
    >
      {/* Optional section banner when a unit introduces a new thematic sub-section */}
      {showSectionHeading && topic.section && (
        <div className="pb-3 border-b border-slate-800/80 flex items-center gap-2 text-xs font-mono text-amber-400">
          <Layers className="w-3.5 h-3.5 shrink-0" />
          <span>SECTION · {topic.section}</span>
        </div>
      )}

      {/* Topic Header */}
      <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400 tabular-nums">
            <span className="text-cyan-400 font-semibold">
              Unit {unit.unit_number} · Topic {String(topic.topic_number).padStart(2, '0')}
            </span>
            {topic.section && (
              <>
                <span className="text-slate-600">·</span>
                <span className="text-amber-300/90">{topic.section}</span>
              </>
            )}
          </div>
          <h3 className="text-xl sm:text-[22px] font-display font-bold text-white leading-snug">
            {topic.topic_number}. {topic.title}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => onToggleComplete(topicKey, topicLabel)}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start ${
            isCompleted
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/20'
              : 'bg-[#070b14] border-slate-700/80 text-slate-300 hover:text-white hover:border-cyan-500/40'
          }`}
        >
          {isCompleted ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Completed</span>
            </>
          ) : (
            <>
              <Circle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Mark Topic Complete</span>
            </>
          )}
        </button>
      </header>

      {/* Verbatim Academic Explanation (comfortable 72ch measure & 1.75 leading) */}
      <div className="space-y-3.5 max-w-[72ch]">
        {explanationParagraphs.map((paragraph, idx) => (
          <p
            key={idx}
            className="text-[15px] text-slate-200 leading-[1.75] whitespace-pre-line"
          >
            {paragraph}
          </p>
        ))}
      </div>

      {/* Verbatim Structured Points Callout */}
      {topic.points && topic.points.length > 0 && (
        <div className="rounded-xl bg-[#080d18] border border-cyan-500/20 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-cyan-300">
            <Lightbulb className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>Key Points &amp; Rules</span>
          </div>
          <ul className="space-y-2.5 max-w-[72ch]">
            {topic.points.map((point, pIdx) => {
              const { label, rest } = splitPointLabel(point);
              return (
                <li
                  key={pIdx}
                  className="flex items-start gap-2.5 text-[14.5px] text-slate-300 leading-[1.7]"
                >
                  <span
                    className="mt-2.5 w-1.5 h-1.5 rounded-full bg-cyan-400/80 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {label ? (
                      <>
                        <strong className="font-semibold text-slate-100">
                          {label}
                        </strong>
                        {rest}
                      </>
                    ) : (
                      point
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Optional Key Concepts Callout (for future language JSONs) */}
      {topic.key_concepts && topic.key_concepts.length > 0 && (
        <div className="rounded-xl bg-cyan-500/[0.04] border border-cyan-500/25 p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-cyan-300">
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Core Concepts</span>
          </div>
          <ul className="space-y-2 max-w-[72ch]">
            {topic.key_concepts.map((concept, idx) => (
              <li
                key={idx}
                className="text-sm text-slate-200 leading-[1.7] flex items-start gap-2.5"
              >
                <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                <span>{concept}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Optional Common Mistakes Callout (for future language JSONs) */}
      {topic.common_mistakes && topic.common_mistakes.length > 0 && (
        <div className="rounded-xl bg-amber-500/[0.04] border border-amber-500/25 p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>Common Pitfalls &amp; Mistakes</span>
          </div>
          <ul className="space-y-2 max-w-[72ch]">
            {topic.common_mistakes.map((mistake, idx) => (
              <li
                key={idx}
                className="text-sm text-slate-200 leading-[1.7] flex items-start gap-2.5"
              >
                <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                <span>{mistake}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {renderCalloutBox()}

      {/* Optional Academic Notes */}
      {topic.notes && (
        <div className="rounded-xl bg-[#080d18] border border-slate-800 p-4 sm:p-5 space-y-2">
          <div className="text-xs font-mono font-semibold text-slate-300">
            Study Notes
          </div>
          {Array.isArray(topic.notes) ? (
            <ul className="space-y-2 max-w-[72ch]">
              {topic.notes.map((note, idx) => (
                <li
                  key={idx}
                  className="text-sm text-slate-300 leading-[1.7]"
                >
                  {note}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-300 leading-[1.7] max-w-[72ch] whitespace-pre-line">
              {topic.notes}
            </p>
          )}
        </div>
      )}

      {/* Verbatim Academic Reference Table */}
      {topic.table && topic.table.length > 0 && tableColumns.length > 0 && (
        <div className="rounded-xl border border-slate-800/90 overflow-hidden bg-[#070a12]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
              <thead>
                <tr className="bg-[#0d1424] border-b border-slate-800">
                  {tableColumns.map((col) => (
                    <th
                      key={col}
                      className="py-3 px-4 font-mono text-[11px] font-semibold text-cyan-300 tracking-wide whitespace-nowrap"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 tabular-nums">
                {topic.table.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="hover:bg-slate-800/25 transition-colors"
                  >
                    {tableColumns.map((col, cIdx) => {
                      const val = row[col] ?? '';
                      const isCodeLike =
                        col.toLowerCase().includes('keyword') ||
                        col.toLowerCase().includes('symbol') ||
                        col.toLowerCase().includes('specifier') ||
                        col.toLowerCase().includes('operator') ||
                        col.toLowerCase().includes('syntax') ||
                        col.toLowerCase().includes('example');
                      return (
                        <td
                          key={col}
                          className={`py-2.5 px-4 align-top leading-relaxed ${
                            cIdx === 0
                              ? 'font-medium text-slate-100'
                              : isCodeLike
                              ? 'font-mono text-cyan-200'
                              : 'text-slate-300'
                          }`}
                        >
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Optional Nested Subtopics (for future JSONs) */}
      {topic.subtopics && topic.subtopics.length > 0 && (
        <div className="space-y-4 pt-1">
          {topic.subtopics.map((sub, sIdx) => (
            <div
              key={sIdx}
              className="rounded-xl bg-[#080d18] border border-slate-800/90 p-4 sm:p-5 space-y-3"
            >
              <h4 className="text-base font-display font-semibold text-white">
                {sub.title}
              </h4>
              {sub.explanation && (
                <p className="text-sm text-slate-300 leading-[1.75] max-w-[72ch] whitespace-pre-line">
                  {sub.explanation}
                </p>
              )}
              {sub.points && sub.points.length > 0 && (
                <ul className="space-y-1.5 max-w-[72ch]">
                  {sub.points.map((pt, idx) => (
                    <li
                      key={idx}
                      className="text-sm text-slate-300 leading-[1.7] flex items-start gap-2"
                    >
                      <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-cyan-400/70 shrink-0" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              )}
              {sub.code_example && (
                <AcademicCodeExampleBlock
                  code={sub.code_example}
                  langId={langId}
                  meta={meta}
                  unit={unit}
                  topic={topic}
                  blockTitle={sub.title}
                  onTryInTerminal={onTryInTerminal}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* Primary Verbatim Code Example */}
      {topic.code_example && (
        <AcademicCodeExampleBlock
          code={topic.code_example}
          langId={langId}
          meta={meta}
          unit={unit}
          topic={topic}
          expectedOutput={topic.expected_output}
          onTryInTerminal={onTryInTerminal}
        />
      )}

      {/* Multiple Code Examples (for future JSONs) */}
      {topic.code_examples &&
        topic.code_examples.length > 0 &&
        topic.code_examples.map((block, bIdx) => (
          <AcademicCodeExampleBlock
            key={bIdx}
            code={block.code}
            langId={langId}
            meta={meta}
            unit={unit}
            topic={topic}
            blockTitle={block.title}
            expectedOutput={block.output}
            onTryInTerminal={onTryInTerminal}
          />
        ))}
    </article>
  );
};

export const AcademicCurriculumReader: React.FC<
  AcademicCurriculumReaderProps
> = ({
  languageId,
  userId,
  onOpenInTerminal,
  onAwardXp,
  onCompleteTopic,
  onSwitchLanguage,
}) => {
  const [loadState, setLoadState] = useState<
    | { phase: 'loading' }
    | { phase: 'error'; message: string }
    | { phase: 'loaded'; result: CurriculumLoadResult }
  >({ phase: 'loading' });

  const [selectedUnitIdx, setSelectedUnitIdx] = useState<number>(0);
  const [activeTopicKey, setActiveTopicKey] = useState<string>('');
  const [readingMode, setReadingMode] = useState<'unit' | 'single'>('unit');
  const [mobileOutlineOpen, setMobileOutlineOpen] = useState<boolean>(false);
  const [outlineFilter, setOutlineFilter] = useState<string>('');
  const [completedKeys, setCompletedKeys] = useState<Set<string>>(() =>
    loadCompletedTopicKeys(userId)
  );

  const readerTopRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollAnchorRef = useRef<string | null>(null);

  // Sync completion set when user changes
  useEffect(() => {
    setCompletedKeys(loadCompletedTopicKeys(userId));
  }, [userId]);

  // Lazy-load the selected language JSON on demand (zero Supabase calls)
  useEffect(() => {
    let cancelled = false;
    setLoadState({ phase: 'loading' });
    setSelectedUnitIdx(0);
    setOutlineFilter('');
    setMobileOutlineOpen(false);

    loadCurriculumByLanguage(languageId)
      .then((result) => {
        if (cancelled) return;
        setLoadState({ phase: 'loaded', result });
        if (
          result.status === 'ready' &&
          result.course.units.length > 0 &&
          result.course.units[0].topics.length > 0
        ) {
          const firstUnit = result.course.units[0];
          const firstTopic = firstUnit.topics[0];
          setActiveTopicKey(
            buildTopicKey(
              languageId,
              firstUnit.unit_number,
              firstTopic.topic_number
            )
          );
        } else {
          setActiveTopicKey('');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadState({
          phase: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Failed to load curriculum module.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [languageId]);

  const readyCourse: CurriculumCourse | null =
    loadState.phase === 'loaded' && loadState.result.status === 'ready'
      ? loadState.result.course
      : null;

  const meta: CurriculumLanguageMeta = useMemo(
    () => getCurriculumMeta(languageId),
    [languageId]
  );

  const flatTopics = useMemo(
    () => (readyCourse ? flattenCourseTopics(languageId, readyCourse) : []),
    [languageId, readyCourse]
  );

  const activeUnit: CurriculumUnit | null = readyCourse
    ? readyCourse.units[selectedUnitIdx] ?? readyCourse.units[0] ?? null
    : null;

  const completionStats = useMemo(
    () =>
      readyCourse
        ? getCourseCompletionStats(languageId, readyCourse, completedKeys)
        : { completedCount: 0, totalCount: 0, percent: 0 },
    [languageId, readyCourse, completedKeys]
  );

  const adjacentTopics = useMemo(
    () => getAdjacentTopics(flatTopics, activeTopicKey),
    [flatTopics, activeTopicKey]
  );

  // Execute pending cross-unit scroll after unit renders
  useEffect(() => {
    if (!pendingScrollAnchorRef.current) return;
    const anchor = pendingScrollAnchorRef.current;
    pendingScrollAnchorRef.current = null;
    requestAnimationFrame(() => {
      const target = document.getElementById(anchor);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }, [selectedUnitIdx, readingMode, activeTopicKey]);

  // Scroll-spy in continuous Unit View so "On This Page" highlights the topic being read
  useEffect(() => {
    if (readingMode !== 'unit' || !activeUnit) return;
    const articleNodes = Array.from(
      document.querySelectorAll<HTMLElement>('article[data-topic-key]')
    );
    if (articleNodes.length === 0 || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top
          );
        if (visible.length > 0) {
          const key = visible[0].target.getAttribute('data-topic-key');
          if (key) {
            setActiveTopicKey(key);
          }
        }
      },
      {
        rootMargin: '-12% 0px -65% 0px',
        threshold: 0.05,
      }
    );

    articleNodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [readingMode, activeUnit, selectedUnitIdx]);

  const handleToggleComplete = useCallback(
    (topicKey: string, topicLabel: string) => {
      setCompletedKeys((prev) => {
        const next = new Set(prev);
        const wasCompleted = next.has(topicKey);
        if (wasCompleted) {
          next.delete(topicKey);
        } else {
          next.add(topicKey);
          onCompleteTopic?.(topicLabel);
          onAwardXp?.(15, `Completed ${topicLabel}`);
        }
        saveCompletedTopicKeys(next, userId);
        return next;
      });
    },
    [onAwardXp, onCompleteTopic, userId]
  );

  const handleSelectUnit = (unitIndex: number) => {
    setSelectedUnitIdx(unitIndex);
    setOutlineFilter('');
    if (readyCourse && readyCourse.units[unitIndex]?.topics[0]) {
      const unit = readyCourse.units[unitIndex];
      const firstTopic = unit.topics[0];
      setActiveTopicKey(
        buildTopicKey(languageId, unit.unit_number, firstTopic.topic_number)
      );
    }
    readerTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleJumpToTopic = (
    unitIndex: number,
    unit: CurriculumUnit,
    topic: CurriculumTopic
  ) => {
    const key = buildTopicKey(languageId, unit.unit_number, topic.topic_number);
    const anchor = buildTopicAnchorId(
      languageId,
      unit.unit_number,
      topic.topic_number
    );
    setActiveTopicKey(key);
    setMobileOutlineOpen(false);

    if (unitIndex !== selectedUnitIdx) {
      pendingScrollAnchorRef.current = anchor;
      setSelectedUnitIdx(unitIndex);
    } else if (readingMode === 'unit') {
      const target = document.getElementById(anchor);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else {
      readerTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleNavigateAdjacent = (direction: 'prev' | 'next') => {
    const target =
      direction === 'prev' ? adjacentTopics.prev : adjacentTopics.next;
    if (!target || !readyCourse) return;
    const targetUnit = readyCourse.units[target.unitIndex];
    if (!targetUnit) return;
    handleJumpToTopic(target.unitIndex, targetUnit, target.topic);
  };

  const handleTryInTerminal = useCallback(
    (payload: CurriculumTerminalPayload) => {
      onAwardXp?.(25, `Opened ${payload.filename} in Terminal`);
      onOpenInTerminal(payload);
    },
    [onAwardXp, onOpenInTerminal]
  );

  // Loading State
  if (loadState.phase === 'loading') {
    return (
      <div className="rounded-2xl bg-[#0b101d] border border-slate-800/90 p-10 flex flex-col items-center justify-center text-center gap-3">
        <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
        <p className="text-sm font-medium text-slate-200">
          Loading {meta.name} academic curriculum…
        </p>
        <p className="text-xs font-mono text-slate-500">
          src/data/curriculum/{meta.fileName}
        </p>
      </div>
    );
  }

  // Error State
  if (loadState.phase === 'error') {
    return (
      <div className="rounded-2xl bg-[#0b101d] border border-rose-500/30 p-8 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Unable to load {meta.name} curriculum</span>
        </div>
        <p className="text-xs text-slate-400 font-mono">{loadState.message}</p>
      </div>
    );
  }

  // Clean "Coming Soon" State for any of the 8 languages whose JSON is not yet added
  if (loadState.result.status === 'coming-soon') {
    const availableIds = getAvailableCurriculumIds();
    const firstAvailable = availableIds[0];

    return (
      <div className="rounded-2xl bg-[#0b101d] border border-slate-800/90 p-7 sm:p-10">
        <div className="max-w-[64ch] space-y-5">
          <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
            <Clock className="w-4 h-4 shrink-0" />
            <span>ACADEMIC CURRICULUM · COMING SOON</span>
          </div>

          <div className="space-y-2">
            <h3 className="text-2xl font-display font-bold text-white">
              {meta.name} Course Notes Are Being Prepared
            </h3>
            <p className="text-sm text-slate-300 leading-[1.75]">
              {meta.description} The complete unit-by-unit academic reference
              notes for <span className="text-white font-medium">{meta.name}</span>{' '}
              have not been published yet. Once{' '}
              <code className="font-mono text-xs text-cyan-300">
                src/data/curriculum/{meta.fileName}
              </code>{' '}
              is added, it will load here automatically.
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                handleTryInTerminal({
                  filename: meta.defaultFilename,
                  language: meta.terminalLanguage,
                  code: meta.starterSnippet,
                  command: meta.compilerTag,
                  output: [],
                  chapterTitle: `${meta.name} Practice Starter`,
                })
              }
              className="px-4 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <TerminalIcon className="w-3.5 h-3.5" />
              <span>Practice {meta.shortName} in Terminal</span>
            </button>

            {onSwitchLanguage &&
              firstAvailable &&
              firstAvailable !== languageId && (
                <button
                  type="button"
                  onClick={() => onSwitchLanguage(firstAvailable)}
                  className="px-4 py-2.5 rounded-lg bg-[#070b14] hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                  <span>
                    Read {getCurriculumMeta(firstAvailable).name} Notes
                  </span>
                </button>
              )}
          </div>
        </div>
      </div>
    );
  }

  // Ready Course View
  const course = loadState.result.course;
  if (!activeUnit) return null;

  const normalizedFilter = outlineFilter.trim().toLowerCase();
  const filteredUnitTopics = activeUnit.topics.filter(
    (t) =>
      !normalizedFilter ||
      t.title.toLowerCase().includes(normalizedFilter) ||
      (t.section && t.section.toLowerCase().includes(normalizedFilter)) ||
      String(t.topic_number).includes(normalizedFilter)
  );

  // Topics to render in main reading column
  const activeSingleTopic =
    activeUnit.topics.find(
      (t) =>
        buildTopicKey(languageId, activeUnit.unit_number, t.topic_number) ===
        activeTopicKey
    ) ?? activeUnit.topics[0];

  const topicsToRender =
    readingMode === 'single'
      ? activeSingleTopic
        ? [activeSingleTopic]
        : []
      : activeUnit.topics;

  const renderOutlineList = () => {
    let lastRenderedSection: string | undefined;

    return (
      <div className="space-y-1">
        {filteredUnitTopics.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 px-2">
            No topics match &ldquo;{outlineFilter}&rdquo;.
          </p>
        ) : (
          filteredUnitTopics.map((topic) => {
            const key = buildTopicKey(
              languageId,
              activeUnit.unit_number,
              topic.topic_number
            );
            const isActive = key === activeTopicKey;
            const isDone = completedKeys.has(key);
            const showGroupLabel =
              Boolean(topic.section) && topic.section !== lastRenderedSection;
            lastRenderedSection = topic.section;

            return (
              <React.Fragment key={key}>
                {showGroupLabel && (
                  <div className="pt-3 pb-1 px-2.5 text-[10px] font-mono font-semibold text-amber-400/90 tracking-wider uppercase">
                    {topic.section}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() =>
                    handleJumpToTopic(selectedUnitIdx, activeUnit, topic)
                  }
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-start gap-2 cursor-pointer ${
                    isActive
                      ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/35 font-medium'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 border border-transparent'
                  }`}
                >
                  <span className="mt-0.5 shrink-0">
                    {isDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <span className="inline-block w-3.5 text-center font-mono text-[10px] text-slate-500 tabular-nums">
                        {topic.topic_number}
                      </span>
                    )}
                  </span>
                  <span className="leading-snug">{topic.title}</span>
                </button>
              </React.Fragment>
            );
          })
        )}
      </div>
    );
  };

  return (
    <div ref={readerTopRef} className="space-y-6">
      {/* Course Title, Verbatim Description & Course Progress Bar */}
      <section className="rounded-2xl bg-[#0b101d] border border-slate-800/90 p-5 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2 max-w-[72ch]">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-cyan-400 tabular-nums">
              <span>{meta.compilerTag}</span>
              <span className="text-slate-600">·</span>
              <span>{course.units.length} Units</span>
              <span className="text-slate-600">·</span>
              <span>{completionStats.totalCount} Topics</span>
            </div>
            <h2 className="text-2xl sm:text-[26px] font-display font-bold text-white leading-tight">
              {course.title}
            </h2>
            {course.description && (
              <p className="text-sm text-slate-300 leading-[1.75]">
                {course.description}
              </p>
            )}
          </div>

          {/* Course Progress Card */}
          <div className="lg:w-72 shrink-0 rounded-xl bg-[#070a12] border border-slate-800/90 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-slate-400">Course Progress</span>
              <span className="text-cyan-300 font-semibold">
                {completionStats.percent}%
              </span>
            </div>
            <div
              className="h-2 w-full rounded-full bg-slate-800/90 overflow-hidden"
              role="progressbar"
              aria-valuenow={completionStats.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${meta.name} completion progress`}
            >
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${completionStats.percent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
              <span>
                {completionStats.completedCount} of {completionStats.totalCount}{' '}
                topics completed
              </span>
            </div>
          </div>
        </div>

        {/* Unit Selector Strip + Reading Mode Toggle */}
        <div className="pt-4 border-t border-slate-800/80 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label={`${meta.name} Course Units`}
            className="flex flex-wrap items-center gap-2"
          >
            {course.units.map((unit, idx) => {
              const isSelected = idx === selectedUnitIdx;
              const unitDone = getUnitCompletionCount(
                languageId,
                unit,
                completedKeys
              );
              const allUnitDone =
                unit.topics.length > 0 && unitDone === unit.topics.length;

              return (
                <button
                  key={unit.unit_number}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectUnit(idx)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.22)]'
                      : 'bg-[#070b14] text-slate-300 border-slate-800 hover:border-cyan-500/40 hover:text-white'
                  }`}
                >
                  <span>Unit {unit.unit_number}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      isSelected
                        ? 'text-slate-900 font-bold'
                        : allUnitDone
                        ? 'text-emerald-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {unitDone}/{unit.topics.length}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className="inline-flex items-center p-1 rounded-lg bg-[#070a12] border border-slate-800 self-start xl:self-auto shrink-0"
            role="group"
            aria-label="Lesson Reading Mode"
          >
            <button
              type="button"
              onClick={() => setReadingMode('unit')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                readingMode === 'unit'
                  ? 'bg-slate-800 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Full Unit View
            </button>
            <button
              type="button"
              onClick={() => setReadingMode('single')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                readingMode === 'single'
                  ? 'bg-slate-800 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Focused Topic
            </button>
          </div>
        </div>
      </section>

      {/* Active Unit Banner */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
        <div>
          <p className="text-xs font-mono text-cyan-400 tracking-wide">
            UNIT {activeUnit.unit_number} · {activeUnit.topics.length} TOPICS
          </p>
          <h3 className="text-xl sm:text-2xl font-display font-bold text-white mt-0.5">
            {activeUnit.unit_title}
          </h3>
          {activeUnit.description && (
            <p className="text-sm text-slate-400 mt-1 max-w-[72ch] leading-relaxed">
              {activeUnit.description}
            </p>
          )}
        </div>
        <div className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
          Unit Progress:{' '}
          <span className="text-emerald-400 font-semibold">
            {getUnitCompletionCount(languageId, activeUnit, completedKeys)} /{' '}
            {activeUnit.topics.length}
          </span>
        </div>
      </div>

      {/* Mobile / Tablet Collapsible "On This Page / Topic Outline" */}
      <div className="lg:hidden rounded-xl bg-[#0b101d] border border-slate-800/90 overflow-hidden">
        <button
          type="button"
          onClick={() => setMobileOutlineOpen((prev) => !prev)}
          aria-expanded={mobileOutlineOpen}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-slate-200 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <ListTree className="w-4 h-4 text-cyan-400" />
            <span>
              On This Page · Unit {activeUnit.unit_number} Outline (
              {activeUnit.topics.length})
            </span>
          </span>
          {mobileOutlineOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {mobileOutlineOpen && (
          <div className="px-3 pb-3 pt-1 border-t border-slate-800/80 max-h-80 overflow-y-auto space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={outlineFilter}
                onChange={(e) => setOutlineFilter(e.target.value)}
                placeholder="Filter topics in this unit…"
                className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[#060911] border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 outline-none focus:border-cyan-500/50"
              />
              {outlineFilter && (
                <button
                  type="button"
                  onClick={() => setOutlineFilter('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 cursor-pointer"
                  aria-label="Clear filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {renderOutlineList()}
          </div>
        )}
      </div>

      {/* Main 2-Column Academic Reader Layout (Reading Canvas + Sticky Topic Outline) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Long-Form Reading Column */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-6 min-w-0">
          {topicsToRender.map((topic, idx) => {
            const key = buildTopicKey(
              languageId,
              activeUnit.unit_number,
              topic.topic_number
            );
            const anchorId = buildTopicAnchorId(
              languageId,
              activeUnit.unit_number,
              topic.topic_number
            );
            const prevTopic = idx > 0 ? topicsToRender[idx - 1] : null;
            const showSectionHeading =
              Boolean(topic.section) &&
              (!prevTopic || prevTopic.section !== topic.section);

            return (
              <AcademicTopicArticle
                key={key}
                langId={languageId}
                meta={meta}
                unit={activeUnit}
                topic={topic}
                anchorId={anchorId}
                topicKey={key}
                isCompleted={completedKeys.has(key)}
                showSectionHeading={showSectionHeading}
                onToggleComplete={handleToggleComplete}
                onTryInTerminal={handleTryInTerminal}
              />
            );
          })}

          {/* Previous Topic / Next Topic Course Navigation Bar */}
          <nav
            aria-label="Topic Navigation"
            className="rounded-2xl bg-[#0b101d] border border-slate-800/90 p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
          >
            <button
              type="button"
              disabled={!adjacentTopics.prev}
              onClick={() => handleNavigateAdjacent('prev')}
              className={`flex-1 sm:flex-initial text-left px-4 py-3 rounded-xl border transition-colors flex items-center gap-3 ${
                adjacentTopics.prev
                  ? 'bg-[#070b14] border-slate-800 hover:border-cyan-500/40 text-slate-200 cursor-pointer'
                  : 'bg-[#070a12]/50 border-slate-800/50 text-slate-600 cursor-not-allowed'
              }`}
            >
              <ArrowLeft className="w-4 h-4 text-cyan-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-mono text-slate-500">
                  Previous Topic
                </div>
                <div className="text-xs font-semibold truncate max-w-[220px]">
                  {adjacentTopics.prev
                    ? `Unit ${adjacentTopics.prev.unitNumber} · ${adjacentTopics.prev.topic.topic_number}. ${adjacentTopics.prev.topic.title}`
                    : 'Start of Course'}
                </div>
              </div>
            </button>

            <div className="text-center text-[11px] font-mono text-slate-500 tabular-nums whitespace-nowrap">
              {adjacentTopics.currentIndex >= 0
                ? `Topic ${adjacentTopics.currentIndex + 1} of ${flatTopics.length}`
                : `${flatTopics.length} Topics`}
            </div>

            <button
              type="button"
              disabled={!adjacentTopics.next}
              onClick={() => handleNavigateAdjacent('next')}
              className={`flex-1 sm:flex-initial text-right px-4 py-3 rounded-xl border transition-colors flex items-center justify-end gap-3 ${
                adjacentTopics.next
                  ? 'bg-[#070b14] border-slate-800 hover:border-cyan-500/40 text-slate-200 cursor-pointer'
                  : 'bg-[#070a12]/50 border-slate-800/50 text-slate-600 cursor-not-allowed'
              }`}
            >
              <div className="min-w-0">
                <div className="text-[10px] font-mono text-slate-500">
                  Next Topic
                </div>
                <div className="text-xs font-semibold truncate max-w-[220px]">
                  {adjacentTopics.next
                    ? `Unit ${adjacentTopics.next.unitNumber} · ${adjacentTopics.next.topic.topic_number}. ${adjacentTopics.next.topic.title}`
                    : 'End of Course'}
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-cyan-400 shrink-0" />
            </button>
          </nav>
        </div>

        {/* Sticky Desktop "On This Page / Topic Outline" Sidebar */}
        <aside
          aria-label="On This Page Topic Outline"
          className="hidden lg:block lg:col-span-4 xl:col-span-3 sticky top-6 rounded-2xl bg-[#0b101d] border border-slate-800/90 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-cyan-400">
              <ListTree className="w-3.5 h-3.5 shrink-0" />
              <span>ON THIS PAGE</span>
            </div>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              Unit {activeUnit.unit_number}
            </span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={outlineFilter}
              onChange={(e) => setOutlineFilter(e.target.value)}
              placeholder="Jump to topic…"
              className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[#060911] border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 outline-none focus:border-cyan-500/50"
            />
            {outlineFilter && (
              <button
                type="button"
                onClick={() => setOutlineFilter('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 cursor-pointer"
                aria-label="Clear topic filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-[calc(100vh-16rem)] overflow-y-auto pr-1">
            {renderOutlineList()}
          </div>
        </aside>
      </div>
    </div>
  );
};
