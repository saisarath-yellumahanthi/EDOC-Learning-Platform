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
  Loader2,
  Terminal as TerminalIcon,
  Search,
  X,
  Layers,
  Clock,
  RotateCcw,
  Sparkles,
  ExternalLink,
  Code2,
} from 'lucide-react';
import {
  CURRICULUM_LANGUAGES,
  CurriculumCourse,
  CurriculumLanguageId,
  CurriculumLanguageMeta,
  CurriculumLoadResult,
  CurriculumTopic,
  CurriculumUnit,
  PROGRAMMING_LANGUAGE_IDS,
  WEB_LANGUAGE_IDS,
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
import { XP_REWARDS } from '../utils/xpRewards';

function loadAwardedCurriculumXpKeys(userId?: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const storageKey = `edoc_curriculum_xp_awarded_v1_${userId || 'guest'}`;
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(
      Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === 'string')
        : []
    );
  } catch {
    return new Set();
  }
}

function saveAwardedCurriculumXpKeys(keys: Set<string>, userId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const storageKey = `edoc_curriculum_xp_awarded_v1_${userId || 'guest'}`;
    window.localStorage.setItem(storageKey, JSON.stringify(Array.from(keys)));
  } catch {
    // Ignore storage quota errors
  }
}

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
  keyword: 'text-violet-300 font-medium',
  preprocessor: 'text-amber-300',
  string: 'text-emerald-300',
  comment: 'text-slate-500 italic',
  number: 'text-amber-300',
  function: 'text-sky-300',
  tag: 'text-fuchsia-300',
  property: 'text-cyan-300',
};

const WEB_TRACK_SET = new Set<CurriculumLanguageId>(['html', 'css', 'javascript']);

function isWebTrackLanguage(langId: CurriculumLanguageId): boolean {
  return WEB_TRACK_SET.has(langId);
}

function getHeaderCopyForLanguage(
  langId: CurriculumLanguageId,
  meta: CurriculumLanguageMeta
): {
  moduleBadge: string;
  heading: string;
  subtitle: string;
} {
  if (isWebTrackLanguage(langId)) {
    return {
      moduleBadge: 'MODULE 02 · WEB DEVELOPMENT',
      heading: 'Web Development Curriculum & Sandbox',
      subtitle:
        'Explore structured HTML5, CSS3, and JavaScript lessons and test live code in the interactive DOM sandbox.',
    };
  }
  if (langId === 'sql') {
    return {
      moduleBadge: 'MODULE 03 · RELATIONAL DATABASES',
      heading: `${meta.name} Curriculum & Reference`,
      subtitle: meta.description,
    };
  }
  return {
    moduleBadge: 'MODULE 01 · PROGRAMMING LANGUAGES',
    heading: `${meta.name} Curriculum & Reference`,
    subtitle: meta.description,
  };
}

function getDefaultSandboxSnippet(
  langId: CurriculumLanguageId,
  topic: CurriculumTopic | undefined,
  meta: CurriculumLanguageMeta
): string {
  if (topic?.code_example && topic.code_example.trim().length > 0) {
    return topic.code_example;
  }
  if (topic?.code_examples && topic.code_examples.length > 0 && topic.code_examples[0].code.trim()) {
    return topic.code_examples[0].code;
  }
  if (langId === 'html') {
    return `<section class="card">\n  <span class="tag">EDOC DOM SANDBOX</span>\n  <h2>Semantic HTML5 Preview</h2>\n  <p>Edit this markup and click Run Sandbox to inspect live DOM output.</p>\n  <button onclick="this.textContent = 'Clicked!'">Test Interaction</button>\n</section>`;
  }
  if (langId === 'css') {
    return `.demo-card {\n  background: linear-gradient(135deg, #16132b, #0c0a18);\n  border: 1px solid rgba(167, 139, 250, 0.35);\n  border-radius: 12px;\n  padding: 16px;\n}\n.demo-title {\n  color: #e9d5ff;\n  margin: 0 0 6px;\n}\n.demo-btn {\n  background: #7c3aed;\n  color: #ffffff;\n  border: none;\n  border-radius: 8px;\n  padding: 6px 12px;\n  font-weight: 600;\n}`;
  }
  if (langId === 'javascript') {
    return `const tracks = ['HTML5', 'CSS3', 'ES2023'];\nconsole.log('Active tracks:', tracks.join(' · '));\n\nconst root = document.getElementById('app');\nroot.innerHTML = '<div style="padding:10px;border-radius:8px;background:#16132b;border:1px solid rgba(167,139,250,0.35);color:#e9d5ff;">Rendered ' + tracks.length + ' web tracks cleanly.</div>';`;
  }
  return meta.starterSnippet;
}

function buildLiveSandboxSrcDoc(
  langId: CurriculumLanguageId,
  code: string
): string {
  const baseStyles = `
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 14px;
      background: #07060f;
      color: #e2e8f0;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 13px;
      line-height: 1.55;
    }
    h1, h2, h3, h4 { color: #f8fafc; margin: 0 0 8px; line-height: 1.25; }
    p { color: #cbd5e1; margin: 0 0 10px; }
    a { color: #c4b5fd; }
    button, input[type="submit"] {
      background: linear-gradient(90deg, #7c3aed, #9333ea);
      color: #ffffff;
      border: 1px solid rgba(196, 181, 253, 0.35);
      border-radius: 8px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    input, select, textarea {
      background: #110f1f;
      color: #f1f5f9;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 6px;
      padding: 5px 8px;
      font-size: 12px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      margin-top: 8px;
    }
    th, td {
      border: 1px solid rgba(255, 255, 255, 0.12);
      padding: 6px 8px;
      text-align: left;
    }
    th { background: rgba(139, 92, 246, 0.16); color: #ddd6fe; }
    .card {
      background: #110f20;
      border: 1px solid rgba(167, 139, 250, 0.25);
      border-radius: 12px;
      padding: 14px;
    }
    .tag {
      display: inline-block;
      font-family: ui-monospace, SFMono-Regular, monospace;
      font-size: 10px;
      letter-spacing: 0.08em;
      color: #c4b5fd;
      margin-bottom: 6px;
    }
  `;

  if (langId === 'html') {
    const hasDocShell = /<html[\s>]|<!doctype/i.test(code);
    if (hasDocShell) {
      if (/<head[\s>]/i.test(code)) {
        return code.replace(/<head([^>]*)>/i, `<head$1><style>${baseStyles}</style>`);
      }
      return `<style>${baseStyles}</style>${code}`;
    }
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>${baseStyles}</style>
</head>
<body>${code}</body>
</html>`;
  }

  if (langId === 'css') {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
${baseStyles}
.preview-stack { display: flex; flex-direction: column; gap: 10px; }
.box, .container, .grid, .flex { padding: 10px; border-radius: 8px; border: 1px dashed rgba(167, 139, 250, 0.28); }
.item { padding: 6px 10px; border-radius: 6px; background: rgba(139, 92, 246, 0.18); color: #ede9fe; font-size: 12px; }
${code}
</style>
</head>
<body>
  <div class="preview-stack">
    <div class="demo-card card box">
      <h3 class="demo-title title">CSS Live Target</h3>
      <p class="demo-text">Styled with your active stylesheet rules.</p>
      <div class="container flex grid" style="display:flex;gap:8px;margin-bottom:10px;">
        <span class="item">Item A</span>
        <span class="item">Item B</span>
        <span class="item">Item C</span>
      </div>
      <button class="demo-btn btn">Action Button</button>
    </div>
  </div>
</body>
</html>`;
  }

  // JavaScript sandbox with safe console capture + live DOM mount
  const safeCode = code.replace(/<\/script>/gi, '<\\/script>');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
${baseStyles}
#app { margin-bottom: 10px; }
#console-box {
  background: #0c0a16;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 10px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11.5px;
  color: #a7f3d0;
  white-space: pre-wrap;
  word-break: break-word;
}
.log-err { color: #fda4af; }
.log-muted { color: #64748b; }
</style>
</head>
<body>
  <div id="app"></div>
  <div id="console-box"><span class="log-muted">// Console Output</span></div>
  <script>
    (function () {
      const box = document.getElementById('console-box');
      const lines = [];
      const render = () => {
        if (lines.length === 0) return;
        box.innerHTML = lines.map((entry) =>
          '<div class="' + (entry.err ? 'log-err' : '') + '">' +
          entry.text.replace(/&/g, '&amp;').replace(/</g, '&lt;') +
          '</div>'
        ).join('');
      };
      const fmt = (args) => args.map((a) => {
        if (typeof a === 'object' && a !== null) {
          try { return JSON.stringify(a, null, 2); } catch { return String(a); }
        }
        return String(a);
      }).join(' ');
      console.log = (...args) => { lines.push({ text: '> ' + fmt(args), err: false }); render(); };
      console.info = console.log;
      console.warn = (...args) => { lines.push({ text: '! ' + fmt(args), err: false }); render(); };
      console.error = (...args) => { lines.push({ text: 'Error: ' + fmt(args), err: true }); render(); };
      try {
        ${safeCode}
      } catch (err) {
        console.error(err && err.message ? err.message : String(err));
      }
      if (lines.length === 0 && !document.getElementById('app').innerHTML.trim()) {
        box.innerHTML = '<span class="log-muted">// Executed with no console output.</span>';
      }
    })();
  </script>
</body>
</html>`;
}

const AcademicCodeExampleBlock: React.FC<{
  code: string;
  langId: CurriculumLanguageId;
  meta: CurriculumLanguageMeta;
  unit: CurriculumUnit;
  topic: CurriculumTopic;
  blockTitle?: string;
  expectedOutput?: string;
  onTryInTerminal: (payload: CurriculumTerminalPayload) => void;
  onLoadInSandbox?: (code: string) => void;
}> = ({
  code,
  langId,
  meta,
  unit,
  topic,
  blockTitle,
  expectedOutput,
  onTryInTerminal,
  onLoadInSandbox,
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
      const el = document.createElement('textarea');
      el.value = code;
      el.setAttribute('readonly', '');
      el.className = 'fixed -left-[9999px] opacity-0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="rounded-xl bg-[#06050d] border border-white/[0.09] overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
      {/* macOS Window Header */}
      <div className="px-4 py-2.5 bg-[#0e0d1a] border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]/85" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]/85" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]/85" />
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-mono text-slate-200 truncate">
              {blockTitle || payload.filename}
            </span>
            <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap shrink-0">
              · {meta.shortName}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.09] text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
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

          {onLoadInSandbox && (
            <button
              type="button"
              onClick={() => onLoadInSandbox(code)}
              className="px-2.5 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-violet-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3 h-3" />
              <span>Run in Sandbox</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onTryInTerminal(payload)}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_0_16px_rgba(139,92,246,0.3)] transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>Try in Terminal</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto p-4 font-mono text-xs sm:text-[13px] leading-[1.68]">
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
        <div className="px-4 py-3 bg-[#0a0914] border-t border-white/[0.07]">
          <div className="text-[11px] font-mono text-violet-300/80 mb-1">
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
  onLoadInSandbox?: (code: string) => void;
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
  onLoadInSandbox,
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

  const parsedPoints = useMemo(
    () => (topic.points ? topic.points.map((pt) => ({ raw: pt, ...splitPointLabel(pt) })) : []),
    [topic.points]
  );

  const useStageCards = useMemo(() => {
    if (parsedPoints.length < 2 || parsedPoints.length > 4) return false;
    return parsedPoints.every((p) => Boolean(p.label));
  }, [parsedPoints]);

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
      concept: 'bg-violet-500/[0.06] border-violet-400/25 text-violet-200',
      tip: 'bg-emerald-500/[0.05] border-emerald-400/25 text-emerald-200',
      warning: 'bg-amber-500/[0.06] border-amber-400/30 text-amber-200',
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
      className="scroll-mt-24 rounded-2xl bg-[#0c0b16]/95 border border-white/[0.08] p-5 sm:p-7 space-y-6 shadow-[0_14px_40px_rgba(0,0,0,0.35)]"
    >
      {/* Optional section banner when a unit introduces a new thematic sub-section */}
      {showSectionHeading && topic.section && (
        <div className="pb-3 border-b border-white/[0.07] flex items-center gap-2 text-xs font-mono text-violet-300">
          <Layers className="w-3.5 h-3.5 shrink-0" />
          <span>SECTION · {topic.section}</span>
        </div>
      )}

      {/* Topic Header */}
      <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-white/[0.06]">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400 tabular-nums tracking-wider uppercase">
            <span className="text-violet-300 font-semibold">
              UNIT {unit.unit_number} • TOPIC{' '}
              {String(topic.topic_number).padStart(2, '0')}
            </span>
            {topic.section && (
              <>
                <span className="text-slate-600">·</span>
                <span className="text-fuchsia-300/90">{topic.section}</span>
              </>
            )}
          </div>
          <h3 className="text-xl sm:text-2xl font-display font-bold text-white leading-snug tracking-tight">
            {topic.topic_number}. {topic.title}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => onToggleComplete(topicKey, topicLabel)}
          className={`px-3.5 py-2 rounded-xl text-[11px] font-mono font-semibold tracking-wider uppercase inline-flex items-center gap-1.5 border transition-all cursor-pointer whitespace-nowrap shrink-0 self-start ${
            isCompleted
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/20'
              : 'bg-white/[0.03] border-white/[0.12] text-slate-200 hover:text-white hover:border-violet-400/50 hover:bg-violet-500/10'
          }`}
        >
          {isCompleted ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Completed</span>
            </>
          ) : (
            <>
              <Circle className="w-3.5 h-3.5 text-violet-300 shrink-0" />
              <span>Mark as Read (+{XP_REWARDS.CURRICULUM_TOPIC_READ} XP)</span>
            </>
          )}
        </button>
      </header>

      {/* Verbatim Academic Explanation */}
      <div className="space-y-3.5 max-w-[72ch]">
        {explanationParagraphs.map((paragraph, idx) => (
          <p
            key={idx}
            className="text-[15px] text-slate-200/95 leading-[1.78] whitespace-pre-line"
          >
            {paragraph}
          </p>
        ))}
      </div>

      {/* Verbatim Structured Points — Stage Cards for 2-4 labeled stages, or Bullet Breakdown */}
      {parsedPoints.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-violet-300">
            <Lightbulb className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span>Key Points &amp; Breakdown</span>
          </div>

          {useStageCards ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {parsedPoints.map((pt, pIdx) => (
                <div
                  key={pIdx}
                  className="rounded-xl bg-[#080712] border border-violet-500/20 p-4 space-y-1.5"
                >
                  <div className="flex items-center gap-2 text-xs font-mono text-violet-300 tabular-nums">
                    <span className="text-[10px] text-violet-400/80">
                      {String(pIdx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-semibold text-white">
                      {pt.label?.replace(/:$/, '')}
                    </span>
                  </div>
                  <p className="text-[13.5px] text-slate-300 leading-relaxed">
                    {pt.rest.trim()}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl bg-[#080712] border border-white/[0.07] p-4 sm:p-5">
              <ul className="space-y-2.5 max-w-[72ch]">
                {parsedPoints.map((pt, pIdx) => (
                  <li
                    key={pIdx}
                    className="flex items-start gap-2.5 text-[14.5px] text-slate-300 leading-[1.7]"
                  >
                    <span
                      className="mt-2.5 w-1.5 h-1.5 rounded-full bg-violet-400/85 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {pt.label ? (
                        <>
                          <strong className="font-semibold text-slate-100">
                            {pt.label}
                          </strong>
                          {pt.rest}
                        </>
                      ) : (
                        pt.raw
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Optional Key Concepts Callout */}
      {topic.key_concepts && topic.key_concepts.length > 0 && (
        <div className="rounded-xl bg-violet-500/[0.05] border border-violet-400/25 p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-violet-300">
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Core Concepts</span>
          </div>
          <ul className="space-y-2 max-w-[72ch]">
            {topic.key_concepts.map((concept, idx) => (
              <li
                key={idx}
                className="text-sm text-slate-200 leading-[1.7] flex items-start gap-2.5"
              >
                <span
                  className="mt-2.5 w-1.5 h-1.5 rounded-full bg-violet-400 shrink-0"
                  aria-hidden="true"
                />
                <span>{concept}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Optional Common Mistakes Callout */}
      {topic.common_mistakes && topic.common_mistakes.length > 0 && (
        <div className="rounded-xl bg-amber-500/[0.05] border border-amber-400/25 p-4 sm:p-5 space-y-2.5">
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
                <span
                  className="mt-2.5 w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"
                  aria-hidden="true"
                />
                <span>{mistake}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {renderCalloutBox()}

      {/* Optional Academic Notes */}
      {topic.notes && (
        <div className="rounded-xl bg-[#080712] border border-white/[0.07] p-4 sm:p-5 space-y-2">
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
        <div className="rounded-xl border border-white/[0.08] overflow-hidden bg-[#07060f]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
              <thead>
                <tr className="bg-[#110f20] border-b border-white/[0.08]">
                  {tableColumns.map((col) => (
                    <th
                      key={col}
                      className="py-3 px-4 font-mono text-[11px] font-semibold text-violet-300 tracking-wide whitespace-nowrap"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] tabular-nums">
                {topic.table.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="hover:bg-white/[0.025] transition-colors"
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
                              ? 'font-mono text-violet-200'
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

      {/* Optional Nested Subtopics */}
      {topic.subtopics && topic.subtopics.length > 0 && (
        <div className="space-y-4 pt-1">
          {topic.subtopics.map((sub, sIdx) => (
            <div
              key={sIdx}
              className="rounded-xl bg-[#080712] border border-white/[0.07] p-4 sm:p-5 space-y-3"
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
                      <span
                        className="mt-2.5 w-1.5 h-1.5 rounded-full bg-violet-400/70 shrink-0"
                        aria-hidden="true"
                      />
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
                  onLoadInSandbox={onLoadInSandbox}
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
          onLoadInSandbox={onLoadInSandbox}
        />
      )}

      {/* Multiple Code Examples */}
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
            onLoadInSandbox={onLoadInSandbox}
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
  const [readingMode, setReadingMode] = useState<'unit' | 'single'>('single');
  const [mobileOutlineOpen, setMobileOutlineOpen] = useState<boolean>(false);
  const [outlineFilter, setOutlineFilter] = useState<string>('');
  const [completedKeys, setCompletedKeys] = useState<Set<string>>(() =>
    loadCompletedTopicKeys(userId)
  );

  // Right-sidebar Sandbox / Live Snippet Launcher state
  const [sandboxCode, setSandboxCode] = useState<string>('');
  const [renderedSandboxCode, setRenderedSandboxCode] = useState<string>('');
  const [sandboxStatus, setSandboxStatus] = useState<string>('Ready');
  const [sandboxCopied, setSandboxCopied] = useState<boolean>(false);

  const readerTopRef = useRef<HTMLDivElement | null>(null);
  const lessonStageRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollAnchorRef = useRef<string | null>(null);
  const awardedXpKeysRef = useRef<Set<string>>(
    loadAwardedCurriculumXpKeys(userId)
  );

  // Sync completion and awarded-XP sets when user changes
  useEffect(() => {
    setCompletedKeys(loadCompletedTopicKeys(userId));
    awardedXpKeysRef.current = loadAwardedCurriculumXpKeys(userId);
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

  const headerCopy = useMemo(
    () => getHeaderCopyForLanguage(languageId, meta),
    [languageId, meta]
  );

  const isWebTrack = useMemo(() => isWebTrackLanguage(languageId), [languageId]);

  const flatTopics = useMemo(
    () => (readyCourse ? flattenCourseTopics(languageId, readyCourse) : []),
    [languageId, readyCourse]
  );

  const activeUnit: CurriculumUnit | null = readyCourse
    ? readyCourse.units[selectedUnitIdx] ?? readyCourse.units[0] ?? null
    : null;

  const activeSingleTopic: CurriculumTopic | undefined = useMemo(() => {
    if (!activeUnit) return undefined;
    return (
      activeUnit.topics.find(
        (t) =>
          buildTopicKey(languageId, activeUnit.unit_number, t.topic_number) ===
          activeTopicKey
      ) ?? activeUnit.topics[0]
    );
  }, [activeUnit, languageId, activeTopicKey]);

  // Seed sandbox / snippet launcher whenever language or active topic changes
  useEffect(() => {
    const initialSnippet = getDefaultSandboxSnippet(
      languageId,
      activeSingleTopic,
      meta
    );
    setSandboxCode(initialSnippet);
    setRenderedSandboxCode(initialSnippet);
    setSandboxStatus('Synced with active topic');
  }, [languageId, activeSingleTopic, meta]);

  const sandboxSrcDoc = useMemo(
    () =>
      isWebTrack
        ? buildLiveSandboxSrcDoc(languageId, renderedSandboxCode)
        : '',
    [isWebTrack, languageId, renderedSandboxCode]
  );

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

  // Scroll-spy in continuous Unit View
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
      const wasCompleted = completedKeys.has(topicKey);
      const next = new Set(completedKeys);
      if (wasCompleted) {
        next.delete(topicKey);
      } else {
        next.add(topicKey);
        onCompleteTopic?.(topicLabel);
        if (!awardedXpKeysRef.current.has(topicKey)) {
          awardedXpKeysRef.current.add(topicKey);
          saveAwardedCurriculumXpKeys(awardedXpKeysRef.current, userId);
          onAwardXp?.(
            XP_REWARDS.CURRICULUM_TOPIC_READ,
            `Topic Read: ${topicLabel}`
          );
        }
      }
      setCompletedKeys(next);
      saveCompletedTopicKeys(next, userId);
    },
    [completedKeys, onAwardXp, onCompleteTopic, userId]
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
    lessonStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
      lessonStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
      onOpenInTerminal(payload);
    },
    [onOpenInTerminal]
  );

  const handleStartLesson = () => {
    if (!readyCourse) return;
    const firstUncompleted = flatTopics.find(
      (entry) => !completedKeys.has(entry.topicKey)
    );
    if (firstUncompleted) {
      const unit = readyCourse.units[firstUncompleted.unitIndex];
      if (unit) {
        handleJumpToTopic(firstUncompleted.unitIndex, unit, firstUncompleted.topic);
        return;
      }
    }
    lessonStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleLaunchActiveInTerminal = (customCode?: string) => {
    const codeToRun =
      customCode ??
      (sandboxCode.trim().length > 0 ? sandboxCode : meta.starterSnippet);
    if (activeUnit && activeSingleTopic) {
      const payload = buildTerminalPayloadForTopic(
        meta,
        activeUnit,
        activeSingleTopic,
        codeToRun
      );
      handleTryInTerminal(payload);
      return;
    }
    handleTryInTerminal({
      filename: meta.defaultFilename,
      language: meta.terminalLanguage,
      code: codeToRun,
      command: meta.compilerTag,
      output: [],
      chapterTitle: `${meta.name} Practice Starter`,
    });
  };

  const handleRunSandbox = () => {
    setRenderedSandboxCode(sandboxCode);
    setSandboxStatus('DOM rendered cleanly');
  };

  const handleLoadCodeIntoSandbox = useCallback((code: string) => {
    setSandboxCode(code);
    setRenderedSandboxCode(code);
    setSandboxStatus('Loaded from lesson block');
  }, []);

  const handleCopySandboxSnippet = async () => {
    try {
      await navigator.clipboard.writeText(sandboxCode);
      setSandboxCopied(true);
      setTimeout(() => setSandboxCopied(false), 1800);
    } catch {
      const el = document.createElement('textarea');
      el.value = sandboxCode;
      el.setAttribute('readonly', '');
      el.className = 'fixed -left-[9999px] opacity-0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setSandboxCopied(true);
      setTimeout(() => setSandboxCopied(false), 1800);
    }
  };

  const renderTrackSwitcherHeader = () => (
    <header className="flex flex-col xl:flex-row xl:items-end justify-between gap-5 pb-1">
      <div className="space-y-2.5 min-w-0">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-400/25 text-[11px] font-mono font-semibold tracking-wider text-violet-300 uppercase">
          <Code2 className="w-3.5 h-3.5 text-violet-400 shrink-0" />
          <span>{headerCopy.moduleBadge}</span>
        </div>

        <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-display font-bold text-white tracking-tight leading-[1.14]">
          {headerCopy.heading}
        </h1>

        <p className="text-sm sm:text-[15px] text-slate-400 max-w-2xl leading-relaxed">
          {headerCopy.subtitle}
        </p>
      </div>

      {/* Right-aligned Obsidian Dark Pill Switcher exposing ALL 8 EDOC Languages */}
      {onSwitchLanguage && (
        <div
          role="tablist"
          aria-label="Curriculum Language Tracks"
          className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-2xl bg-[#0c0b16]/95 border border-white/[0.08] shadow-[0_8px_28px_rgba(0,0,0,0.35)] self-start xl:self-end shrink-0"
        >
          {PROGRAMMING_LANGUAGE_IDS.map((langId) => {
            const itemMeta = CURRICULUM_LANGUAGES[langId];
            const isSelected = langId === languageId;
            return (
              <button
                key={langId}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSwitchLanguage(langId)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white shadow-[0_0_20px_rgba(139,92,246,0.4)]'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {itemMeta.shortName}
              </button>
            );
          })}

          <span
            className="hidden sm:inline-block w-px h-4 bg-white/[0.1] mx-0.5"
            aria-hidden="true"
          />

          {WEB_LANGUAGE_IDS.map((langId) => {
            const itemMeta = CURRICULUM_LANGUAGES[langId];
            const isSelected = langId === languageId;
            const displayLabel = langId === 'javascript' ? 'JS' : itemMeta.shortName;
            return (
              <button
                key={langId}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSwitchLanguage(langId)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white shadow-[0_0_20px_rgba(139,92,246,0.4)]'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {displayLabel}
              </button>
            );
          })}

          <span
            className="hidden sm:inline-block w-px h-4 bg-white/[0.1] mx-0.5"
            aria-hidden="true"
          />

          <button
            type="button"
            role="tab"
            aria-selected={languageId === 'sql'}
            onClick={() => onSwitchLanguage('sql')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              languageId === 'sql'
                ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white shadow-[0_0_20px_rgba(139,92,246,0.4)]'
                : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            SQL
          </button>
        </div>
      )}
    </header>
  );

  // Loading State
  if (loadState.phase === 'loading') {
    return (
      <div ref={readerTopRef} className="space-y-6">
        {renderTrackSwitcherHeader()}
        <div className="rounded-2xl bg-[#0c0b16] border border-white/[0.08] p-12 flex flex-col items-center justify-center text-center gap-3">
          <Loader2 className="w-6 h-6 text-violet-400 animate-spin" />
          <p className="text-sm font-medium text-slate-200">
            Loading {meta.name} curriculum…
          </p>
          <p className="text-xs font-mono text-slate-500">
            src/data/curriculum/{meta.fileName}
          </p>
        </div>
      </div>
    );
  }

  // Error State
  if (loadState.phase === 'error') {
    return (
      <div ref={readerTopRef} className="space-y-6">
        {renderTrackSwitcherHeader()}
        <div className="rounded-2xl bg-[#0c0b16] border border-rose-500/30 p-8 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Unable to load {meta.name} curriculum</span>
          </div>
          <p className="text-xs text-slate-400 font-mono">{loadState.message}</p>
        </div>
      </div>
    );
  }

  // Clean "Coming Soon" State
  if (loadState.result.status === 'coming-soon') {
    const availableIds = getAvailableCurriculumIds();
    const firstAvailable = availableIds[0];

    return (
      <div ref={readerTopRef} className="space-y-6">
        {renderTrackSwitcherHeader()}
        <div className="rounded-2xl bg-[#0c0b16] border border-white/[0.08] p-7 sm:p-10">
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
                {meta.description}
              </p>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => handleLaunchActiveInTerminal(meta.starterSnippet)}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white text-xs font-semibold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0"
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
                    className="px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-slate-200 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-violet-400" />
                    <span>
                      Read {getCurriculumMeta(firstAvailable).name} Notes
                    </span>
                  </button>
                )}
            </div>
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

  const topicsToRender =
    readingMode === 'single'
      ? activeSingleTopic
        ? [activeSingleTopic]
        : []
      : activeUnit.topics;

  const activeUnitCompletedCount = getUnitCompletionCount(
    languageId,
    activeUnit,
    completedKeys
  );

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
                  <div className="pt-3 pb-1 px-2.5 text-[10px] font-mono font-semibold text-fuchsia-300/80 tracking-wider uppercase">
                    {topic.section}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() =>
                    handleJumpToTopic(selectedUnitIdx, activeUnit, topic)
                  }
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all flex items-start gap-2.5 cursor-pointer ${
                    isActive
                      ? 'bg-violet-500/20 text-violet-100 border border-violet-400/40 font-medium shadow-[0_0_16px_rgba(139,92,246,0.18)]'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <span className="mt-0.5 shrink-0">
                    {isDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <span
                        className={`inline-block w-4 text-center font-mono text-[10px] tabular-nums ${
                          isActive ? 'text-violet-300' : 'text-slate-500'
                        }`}
                      >
                        {String(topic.topic_number).padStart(2, '0')}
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
      {/* 2. Page Header & 8-Language Track Switcher */}
      {renderTrackSwitcherHeader()}

      {/* 3. Syllabus Overview Banner Card */}
      <section className="relative rounded-2xl bg-gradient-to-br from-[#121024]/95 via-[#0c0b16]/95 to-[#090812]/95 border border-white/[0.08] p-5 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.45)] overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-violet-600/[0.12] blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="space-y-2 max-w-[70ch]">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-violet-300/90 tabular-nums">
                <span>{meta.compilerTag}</span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span>{course.units.length} Units</span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span>{completionStats.totalCount} Topics</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-white leading-tight">
                {course.title}
              </h2>
              {course.description && (
                <p className="text-sm text-slate-300/90 leading-relaxed">
                  {course.description}
                </p>
              )}
            </div>

            {/* Real-time Course Progress Card */}
            <div className="lg:w-72 shrink-0 rounded-xl bg-[#07060f]/90 border border-white/[0.08] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-400">Course Progress</span>
                <span className="text-violet-300 font-semibold">
                  {completionStats.percent}%
                </span>
              </div>
              <div
                className="h-2 w-full rounded-full bg-white/[0.07] overflow-hidden"
                role="progressbar"
                aria-valuenow={completionStats.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${meta.name} completion progress`}
              >
                <svg
                  viewBox="0 0 100 8"
                  preserveAspectRatio="none"
                  className="w-full h-full block"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient
                      id="edoc-curriculum-progress-grad"
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="0%"
                    >
                      <stop offset="0%" stopColor="#7c3aed" />
                      <stop offset="60%" stopColor="#a78bfa" />
                      <stop offset="100%" stopColor="#e879f9" />
                    </linearGradient>
                  </defs>
                  <rect
                    x="0"
                    y="0"
                    width={Math.max(0, Math.min(100, completionStats.percent))}
                    height="8"
                    rx="4"
                    fill="url(#edoc-curriculum-progress-grad)"
                  />
                </svg>
              </div>
              <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                {completionStats.completedCount} of {completionStats.totalCount}{' '}
                topics completed
              </div>
            </div>
          </div>

          {/* Left Action Buttons + Right Unit Selector Pills & Reading Mode Toggle */}
          <div className="pt-5 border-t border-white/[0.07] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            {/* Left CTAs */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleStartLesson}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white text-xs font-mono font-semibold tracking-wider uppercase inline-flex items-center gap-2 shadow-[0_0_24px_rgba(139,92,246,0.38)] transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Lesson</span>
              </button>

              <button
                type="button"
                onClick={() => handleLaunchActiveInTerminal()}
                className="px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] text-slate-200 hover:text-white text-xs font-mono font-semibold tracking-wider uppercase inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <TerminalIcon className="w-3.5 h-3.5 text-violet-300" />
                <span>Open Terminal</span>
              </button>
            </div>

            {/* Right Unit Pills + View Toggle */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
              <div
                role="tablist"
                aria-label={`${meta.name} Course Units`}
                className="flex flex-wrap items-center gap-1.5"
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
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-mono font-semibold tracking-wide uppercase border transition-all inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-violet-500/20 text-violet-100 border-violet-400/50 shadow-[0_0_18px_rgba(139,92,246,0.22)]'
                          : 'bg-[#080710] text-slate-400 border-white/[0.08] hover:border-violet-400/30 hover:text-slate-200'
                      }`}
                    >
                      <span>UNIT {unit.unit_number}</span>
                      <span
                        className={`text-[10px] tabular-nums ${
                          isSelected
                            ? 'text-violet-200'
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
                className="inline-flex items-center p-1 rounded-xl bg-[#07060f] border border-white/[0.08] self-start sm:self-auto shrink-0"
                role="group"
                aria-label="Lesson Reading Mode"
              >
                <button
                  type="button"
                  onClick={() => setReadingMode('unit')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    readingMode === 'unit'
                      ? 'bg-violet-500/20 text-violet-200 border border-violet-400/35'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  Full Unit
                </button>
                <button
                  type="button"
                  onClick={() => setReadingMode('single')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    readingMode === 'single'
                      ? 'bg-violet-500/20 text-violet-200 border border-violet-400/35'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  Focused
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile / Tablet Collapsible "On This Page" */}
      <div className="lg:hidden rounded-2xl bg-[#0c0b16] border border-white/[0.08] overflow-hidden">
        <button
          type="button"
          onClick={() => setMobileOutlineOpen((prev) => !prev)}
          aria-expanded={mobileOutlineOpen}
          className="w-full px-4 py-3.5 flex items-center justify-between text-xs font-mono font-semibold text-slate-200 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <ListTree className="w-4 h-4 text-violet-400" />
            <span>
              ON THIS PAGE · UNIT {activeUnit.unit_number} (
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
          <div className="px-4 pb-4 space-y-3 border-t border-white/[0.07] pt-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={outlineFilter}
                onChange={(e) => setOutlineFilter(e.target.value)}
                placeholder="Jump to topic..."
                className="w-full pl-8 pr-8 py-2 rounded-xl bg-[#07060f] border border-white/[0.08] text-xs text-slate-200 placeholder:text-slate-500 outline-none focus:border-violet-400/50"
              />
              {outlineFilter && (
                <button
                  type="button"
                  onClick={() => setOutlineFilter('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 cursor-pointer"
                  aria-label="Clear topic filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="max-h-64 overflow-y-auto pr-1">
              {renderOutlineList()}
            </div>
          </div>
        )}
      </div>

      {/* 4. Two-Column Learning Workspace (~68% Left / ~32% Right Sticky) */}
      <div
        ref={lessonStageRef}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start scroll-mt-20"
      >
        {/* LEFT MAIN COLUMN (~68% width = 8/12) */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {/* Unit Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
            <div>
              <p className="text-[11px] font-mono font-semibold text-violet-400 tracking-wider uppercase">
                UNIT {activeUnit.unit_number} · {activeUnit.topics.length} TOPICS
              </p>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-white mt-0.5">
                {activeUnit.unit_title}
              </h2>
              {activeUnit.description && (
                <p className="text-sm text-slate-400 mt-1 max-w-[70ch] leading-relaxed">
                  {activeUnit.description}
                </p>
              )}
            </div>
            <div className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
              Unit Progress:{' '}
              <span className="text-violet-300 font-semibold">
                {activeUnitCompletedCount}/{activeUnit.topics.length} Completed
              </span>
            </div>
          </div>

          {/* Elevated Dark Topic Card(s) */}
          <div className="space-y-6">
            {topicsToRender.map((topic, idx) => {
              const key = buildTopicKey(
                languageId,
                activeUnit.unit_number,
                topic.topic_number
              );
              const anchor = buildTopicAnchorId(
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
                  anchorId={anchor}
                  topicKey={key}
                  isCompleted={completedKeys.has(key)}
                  showSectionHeading={showSectionHeading}
                  onToggleComplete={handleToggleComplete}
                  onTryInTerminal={handleTryInTerminal}
                  onLoadInSandbox={
                    isWebTrack ? handleLoadCodeIntoSandbox : undefined
                  }
                />
              );
            })}
          </div>

          {/* Bottom Unit Syllabus Checklist Pills for Quick Topic Switching */}
          <section
            aria-label={`Unit ${activeUnit.unit_number} Syllabus Checklist`}
            className="rounded-2xl bg-[#0c0b16]/95 border border-white/[0.08] p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-mono font-semibold tracking-wider uppercase text-violet-300">
                Unit {activeUnit.unit_number} Syllabus Checklist
              </h3>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                {activeUnitCompletedCount} / {activeUnit.topics.length} done
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {activeUnit.topics.map((topic) => {
                const key = buildTopicKey(
                  languageId,
                  activeUnit.unit_number,
                  topic.topic_number
                );
                const isActive = key === activeTopicKey;
                const isDone = completedKeys.has(key);

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      handleJumpToTopic(selectedUnitIdx, activeUnit, topic)
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs border transition-all inline-flex items-center gap-1.5 cursor-pointer max-w-full ${
                      isActive
                        ? 'bg-violet-500/20 border-violet-400/50 text-violet-100 font-medium shadow-[0_0_16px_rgba(139,92,246,0.2)]'
                        : isDone
                        ? 'bg-emerald-500/[0.08] border-emerald-500/25 text-emerald-200 hover:border-emerald-400/45'
                        : 'bg-[#080710] border-white/[0.08] text-slate-300 hover:border-violet-400/35 hover:text-white'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <span className="font-mono text-[10px] text-slate-500 tabular-nums shrink-0">
                        {String(topic.topic_number).padStart(2, '0')}
                      </span>
                    )}
                    <span className="truncate max-w-[240px]">{topic.title}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Previous / Next Topic Navigation */}
          <nav
            aria-label="Topic Sequence Navigation"
            className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1"
          >
            <button
              type="button"
              disabled={!adjacentTopics.prev}
              onClick={() => handleNavigateAdjacent('prev')}
              className={`flex-1 sm:flex-initial text-left px-4 py-3 rounded-xl border transition-colors flex items-center gap-3 ${
                adjacentTopics.prev
                  ? 'bg-[#0c0b16] border-white/[0.08] hover:border-violet-400/45 text-slate-200 cursor-pointer'
                  : 'bg-[#090812]/50 border-white/[0.05] text-slate-600 cursor-not-allowed'
              }`}
            >
              <ArrowLeft className="w-4 h-4 text-violet-400 shrink-0" />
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
                  ? 'bg-[#0c0b16] border-white/[0.08] hover:border-violet-400/45 text-slate-200 cursor-pointer'
                  : 'bg-[#090812]/50 border-white/[0.05] text-slate-600 cursor-not-allowed'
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
              <ArrowRight className="w-4 h-4 text-violet-400 shrink-0" />
            </button>
          </nav>
        </div>

        {/* RIGHT STICKY SIDEBAR (~32% width = 4/12) */}
        <aside
          aria-label="Lesson Outline and Interactive Sandbox"
          className="lg:col-span-4 lg:sticky lg:top-20 space-y-5 min-w-0"
        >
          {/* Card 1: ON THIS PAGE */}
          <div className="hidden lg:block rounded-2xl bg-[#0c0b16]/95 border border-white/[0.08] p-4 space-y-3 shadow-[0_12px_36px_rgba(0,0,0,0.35)]">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
              <div className="flex items-center gap-2 text-[11px] font-mono font-semibold tracking-wider text-violet-300 uppercase">
                <ListTree className="w-3.5 h-3.5 shrink-0 text-violet-400" />
                <span>On This Page</span>
              </div>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                Unit {activeUnit.unit_number}
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={outlineFilter}
                onChange={(e) => setOutlineFilter(e.target.value)}
                placeholder="Jump to topic..."
                className="w-full pl-8 pr-7 py-2 rounded-xl bg-[#07060f] border border-white/[0.08] text-xs text-slate-200 placeholder:text-slate-500 outline-none focus:border-violet-400/50 transition-colors"
              />
              {outlineFilter && (
                <button
                  type="button"
                  onClick={() => setOutlineFilter('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 cursor-pointer"
                  aria-label="Clear topic filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="max-h-[250px] overflow-y-auto pr-1">
              {renderOutlineList()}
            </div>
          </div>

          {/* Card 2: INTERACTIVE DOM SANDBOX (Web) OR LIVE SNIPPET LAUNCHER (C/C++/Java/Python/SQL) */}
          {isWebTrack ? (
            <section
              aria-label="Interactive DOM Sandbox"
              className="rounded-2xl bg-[#0c0b16]/95 border border-white/[0.08] p-4 space-y-3.5 shadow-[0_14px_40px_rgba(0,0,0,0.4)]"
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
                <div className="flex items-center gap-2 text-[11px] font-mono font-semibold tracking-wider text-violet-300 uppercase">
                  <Sparkles className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                  <span>Interactive DOM Sandbox</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const resetSnippet = getDefaultSandboxSnippet(
                      languageId,
                      activeSingleTopic,
                      meta
                    );
                    setSandboxCode(resetSnippet);
                    setRenderedSandboxCode(resetSnippet);
                    setSandboxStatus('Synced with topic');
                  }}
                  className="text-[11px] font-mono text-slate-400 hover:text-violet-300 inline-flex items-center gap-1 transition-colors cursor-pointer"
                  title="Reset snippet to active topic example"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>{meta.defaultFilename}</span>
                  <span className="text-violet-300/80">{meta.shortName}</span>
                </div>

                <label htmlFor="curriculum-dom-sandbox-editor" className="sr-only">
                  Interactive DOM Sandbox Code Editor
                </label>
                <textarea
                  id="curriculum-dom-sandbox-editor"
                  rows={7}
                  spellCheck={false}
                  value={sandboxCode}
                  onChange={(e) => setSandboxCode(e.target.value)}
                  className="w-full rounded-xl bg-[#06050d] border border-white/[0.09] focus:border-violet-400/55 p-3 font-mono text-xs text-slate-100 leading-relaxed outline-none resize-y"
                />

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleRunSandbox}
                    className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white text-xs font-mono font-semibold tracking-wider uppercase inline-flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(139,92,246,0.35)] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Run Sandbox</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleLaunchActiveInTerminal(sandboxCode)}
                    className="py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.09] text-slate-300 hover:text-white text-xs font-mono inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    title="Open snippet in full Coding Terminal"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>IDE</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-[10px] font-mono tracking-wider uppercase text-slate-400">
                  <span>DOM Live Render Target</span>
                  <span className="text-emerald-400 normal-case tracking-normal">
                    {sandboxStatus}
                  </span>
                </div>
                <iframe
                  title="Interactive DOM Live Render Target"
                  srcDoc={sandboxSrcDoc}
                  sandbox="allow-scripts"
                  className="w-full h-[215px] rounded-xl border border-white/[0.09] bg-[#07060f]"
                />
              </div>
            </section>
          ) : (
            <section
              aria-label="Live Terminal Snippet Launcher"
              className="rounded-2xl bg-[#0c0b16]/95 border border-white/[0.08] p-4 space-y-3.5 shadow-[0_14px_40px_rgba(0,0,0,0.4)]"
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
                <div className="flex items-center gap-2 text-[11px] font-mono font-semibold tracking-wider text-violet-300 uppercase">
                  <TerminalIcon className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                  <span>Live Snippet Launcher</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400 truncate max-w-[130px]">
                  {meta.compilerTag}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span className="truncate">
                    {activeSingleTopic
                      ? `Topic ${String(activeSingleTopic.topic_number).padStart(2, '0')} · ${meta.defaultFilename}`
                      : meta.defaultFilename}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySandboxSnippet}
                    className="text-slate-400 hover:text-violet-300 inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                  >
                    {sandboxCopied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span className="text-emerald-300">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <label htmlFor="curriculum-snippet-launcher-editor" className="sr-only">
                  Live Snippet Editor for Coding Terminal
                </label>
                <textarea
                  id="curriculum-snippet-launcher-editor"
                  rows={9}
                  spellCheck={false}
                  value={sandboxCode}
                  onChange={(e) => setSandboxCode(e.target.value)}
                  className="w-full rounded-xl bg-[#06050d] border border-white/[0.09] focus:border-violet-400/55 p-3 font-mono text-xs text-slate-100 leading-relaxed outline-none resize-y"
                />

                <button
                  type="button"
                  onClick={() => handleLaunchActiveInTerminal(sandboxCode)}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white text-xs font-mono font-semibold tracking-wider uppercase inline-flex items-center justify-center gap-2 shadow-[0_0_22px_rgba(139,92,246,0.36)] transition-all cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Launch in Coding Terminal</span>
                </button>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Loads this {meta.shortName} snippet straight into EDOC&apos;s
                  full Monaco IDE with {meta.compilerTag} execution.
                </p>
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
};
