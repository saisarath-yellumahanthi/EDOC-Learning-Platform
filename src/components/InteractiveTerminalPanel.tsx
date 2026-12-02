import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Terminal as TerminalIcon,
  Trash2,
  Copy,
  Check,
  CheckCircle2,
  Minus,
  Plus,
  Maximize2,
  Minimize2,
  Square,
  CornerDownLeft,
  Bug,
  Sparkles,
  Loader2,
  GripHorizontal,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Crosshair,
  Keyboard,
} from 'lucide-react';
import type { TerminalLanguageKey } from '../utils/dsaAndTerminalLogic';
import {
  TerminalEntry,
  TERMINAL_DEFAULT_FONT_SIZE,
  TERMINAL_MIN_FONT_SIZE,
  TERMINAL_MAX_FONT_SIZE,
  TERMINAL_DEFAULT_HEIGHT,
  TERMINAL_EXPANDED_HEIGHT,
  clampTerminalFontSize,
  clampTerminalHeight,
  parseErrorLineSegments,
  navigateCommandHistory,
  formatTerminalEntriesForCopy,
  getTerminalRuntimeLabel,
} from '../utils/interactiveTerminalLogic';
import { GEMINI_BYOK_MODEL, type ByokErrorInfo } from '../lib/geminiByok';
import { MissingKeyPrompt, ByokErrorBanner } from './ApiKeySettingsModal';

export interface InteractiveTerminalPanelProps {
  language: TerminalLanguageKey;
  filename: string;
  userName: string;
  entries: TerminalEntry[];
  isRunning: boolean;
  awaitingInput: boolean;
  activePromptLabel: string | null;
  promptSequenceKey: number;
  exitCode: number | null;
  executionTimeMs: number | null;
  engineLabel: string;
  runningStatusMessage?: string | null;
  onSubmitInlineStdin: (value: string) => void;
  onSubmitShellCommand: (value: string) => void;
  onStopExecution: () => void;
  onClearOutput: () => void;
  onJumpToLine?: (lineNumber: number) => void;
  // BYOK AI Debugger props (preserved unchanged)
  hasErrorOutput: boolean;
  isLoadingAiDebug: boolean;
  aiDebugOutput: string | null;
  aiDebugMissingKey: boolean;
  aiDebugError: ByokErrorInfo | null;
  onExplainError: () => void;
  onClearAiDebug: () => void;
  onDismissMissingKey: () => void;
  onDismissAiError: () => void;
  onOpenApiKeyModal?: () => void;
}

type TerminalPanelTab = 'terminal' | 'stdin';

export const InteractiveTerminalPanel: React.FC<
  InteractiveTerminalPanelProps
> = ({
  language,
  filename,
  userName,
  entries,
  isRunning,
  awaitingInput,
  activePromptLabel,
  promptSequenceKey,
  exitCode,
  executionTimeMs,
  engineLabel,
  runningStatusMessage,
  onSubmitInlineStdin,
  onSubmitShellCommand,
  onStopExecution,
  onClearOutput,
  onJumpToLine,
  hasErrorOutput,
  isLoadingAiDebug,
  aiDebugOutput,
  aiDebugMissingKey,
  aiDebugError,
  onExplainError,
  onClearAiDebug,
  onDismissMissingKey,
  onDismissAiError,
  onOpenApiKeyModal,
}) => {
  const [activeTab, setActiveTab] = useState<TerminalPanelTab>('terminal');
  const [fontSize, setFontSize] = useState<number>(TERMINAL_DEFAULT_FONT_SIZE);
  const [terminalHeight, setTerminalHeight] = useState<number>(
    TERMINAL_DEFAULT_HEIGHT
  );
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [copiedOutput, setCopiedOutput] = useState<boolean>(false);

  // Seamless inline program stdin input (rendered directly at end of active prompt line)
  const [inlineStdinValue, setInlineStdinValue] = useState<string>('');
  const [isInlineFocused, setIsInlineFocused] = useState<boolean>(false);

  // Idle shell command bar & Up/Down history state
  const [shellInput, setShellInput] = useState<string>('');
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [draftBeforeHistory, setDraftBeforeHistory] = useState<string>('');
  const [isShellFocused, setIsShellFocused] = useState<boolean>(false);

  // Drag resize state
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartYRef = useRef<number>(0);
  const dragStartHeightRef = useRef<number>(TERMINAL_DEFAULT_HEIGHT);

  const outputContainerRef = useRef<HTMLDivElement | null>(null);
  const inlineStdinRef = useRef<HTMLInputElement | null>(null);
  const shellTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const runtimeLabel = getTerminalRuntimeLabel(language);
  const safeUserHandle =
    userName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '') || 'edoc';

  const stdinEntries = useMemo(
    () => entries.filter((entry) => entry.type === 'prompt-echo'),
    [entries]
  );

  // Identify latest stdout entry to render in the clean obsidian output highlight card when finished cleanly
  const latestStdoutId = useMemo(() => {
    for (let i = entries.length - 1; i >= 0; i -= 1) {
      if (entries[i].type === 'stdout' && entries[i].text.trim().length > 0) {
        return entries[i].id;
      }
      if (entries[i].type === 'stderr' || entries[i].type === 'error-report') {
        return null;
      }
    }
    return null;
  }, [entries]);

  // Switch back to main Terminal tab automatically when execution starts or awaits inline input
  useEffect(() => {
    if (isRunning || awaitingInput) {
      setActiveTab('terminal');
    }
  }, [isRunning, awaitingInput]);

  // Auto-scroll to newest output line on every update
  useEffect(() => {
    if (isCollapsed || activeTab !== 'terminal') return;
    const container = outputContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [
    entries,
    isRunning,
    awaitingInput,
    activePromptLabel,
    promptSequenceKey,
    isCollapsed,
    activeTab,
  ]);

  // Auto-focus inline stdin input immediately when program waits for input (and on every loop prompt)
  useEffect(() => {
    if (!awaitingInput) {
      setInlineStdinValue('');
      return;
    }
    setIsCollapsed(false);
    setActiveTab('terminal');
    setInlineStdinValue('');
    requestAnimationFrame(() => {
      inlineStdinRef.current?.focus();
    });
  }, [awaitingInput, promptSequenceKey]);

  // Auto-grow idle shell textarea up to 4 lines
  useEffect(() => {
    const el = shellTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxPx = Math.round(fontSize * 1.55 * 4);
    el.style.height = `${Math.min(el.scrollHeight, maxPx)}px`;
  }, [shellInput, fontSize]);

  // Pointer drag resizing handler
  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      const deltaY = e.clientY - dragStartYRef.current;
      const nextHeight = clampTerminalHeight(
        dragStartHeightRef.current + deltaY
      );
      setTerminalHeight(nextHeight);
      setIsExpanded(nextHeight >= TERMINAL_EXPANDED_HEIGHT - 20);
    };

    const handlePointerUp = () => {
      setIsDragging(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDragging]);

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (isCollapsed) setIsCollapsed(false);
    dragStartYRef.current = e.clientY;
    dragStartHeightRef.current = terminalHeight;
    setIsDragging(true);
  };

  const handleToggleExpand = () => {
    if (isCollapsed) {
      setIsCollapsed(false);
      setTerminalHeight(TERMINAL_EXPANDED_HEIGHT);
      setIsExpanded(true);
      return;
    }
    if (isExpanded) {
      setTerminalHeight(TERMINAL_DEFAULT_HEIGHT);
      setIsExpanded(false);
    } else {
      setTerminalHeight(TERMINAL_EXPANDED_HEIGHT);
      setIsExpanded(true);
    }
  };

  const handleCopyOutput = async () => {
    const plain = formatTerminalEntriesForCopy(entries);
    if (!plain) return;
    try {
      await navigator.clipboard.writeText(plain);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = plain;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    setCopiedOutput(true);
    window.setTimeout(() => setCopiedOutput(false), 1800);
  };

  const pushToHistory = useCallback((value: string) => {
    if (!value.trim()) return;
    setCommandHistory((prev) => {
      if (prev.length > 0 && prev[prev.length - 1] === value) return prev;
      return [...prev.slice(-99), value];
    });
  }, []);

  const handleInlineStdinSubmit = useCallback(() => {
    const submitted = inlineStdinValue;
    pushToHistory(submitted);
    setInlineStdinValue('');
    onSubmitInlineStdin(submitted);
  }, [inlineStdinValue, pushToHistory, onSubmitInlineStdin]);

  const handleInlineStdinKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      setInlineStdinValue('');
      onStopExecution();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setInlineStdinValue('');
      onStopExecution();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      handleInlineStdinSubmit();
    }
  };

  const submitShellCommand = useCallback(() => {
    const trimmed = shellInput.trim();
    if (!trimmed) return;
    pushToHistory(shellInput);
    setHistoryIndex(-1);
    setDraftBeforeHistory('');
    setShellInput('');
    onSubmitShellCommand(shellInput);
  }, [shellInput, pushToHistory, onSubmitShellCommand]);

  const handleShellKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      onClearOutput();
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitShellCommand();
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const target = e.currentTarget;
      const selStart = target.selectionStart ?? 0;
      const selEnd = target.selectionEnd ?? 0;
      const beforeCursor = shellInput.slice(0, selStart);
      const afterCursor = shellInput.slice(selEnd);
      const isOnFirstLine = !beforeCursor.includes('\n');
      const isOnLastLine = !afterCursor.includes('\n');

      if (e.key === 'ArrowUp' && isOnFirstLine && commandHistory.length > 0) {
        e.preventDefault();
        const nav = navigateCommandHistory(
          commandHistory,
          historyIndex,
          'up',
          shellInput,
          draftBeforeHistory
        );
        setHistoryIndex(nav.nextIndex);
        setShellInput(nav.nextValue);
        setDraftBeforeHistory(nav.nextDraft);
        return;
      }

      if (e.key === 'ArrowDown' && isOnLastLine && historyIndex !== -1) {
        e.preventDefault();
        const nav = navigateCommandHistory(
          commandHistory,
          historyIndex,
          'down',
          shellInput,
          draftBeforeHistory
        );
        setHistoryIndex(nav.nextIndex);
        setShellInput(nav.nextValue);
        setDraftBeforeHistory(nav.nextDraft);
      }
    }
  };

  const handleConsoleAreaClick = () => {
    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) return;
    if (awaitingInput) {
      inlineStdinRef.current?.focus();
    } else {
      shellTextareaRef.current?.focus();
    }
  };

  const statusText = isRunning
    ? 'Running'
    : awaitingInput
    ? 'Awaiting STDIN'
    : exitCode === null
    ? 'Ready'
    : exitCode === 0
    ? 'Exit 0 (OK)'
    : `Exit ${exitCode}`;

  const statusDotClass = isRunning
    ? 'bg-violet-400 animate-pulse'
    : awaitingInput
    ? 'bg-amber-400 animate-pulse'
    : exitCode === null
    ? 'bg-slate-400'
    : exitCode === 0
    ? 'bg-emerald-400'
    : 'bg-rose-400';

  const statusTextClass = isRunning
    ? 'text-violet-300'
    : awaitingInput
    ? 'text-amber-300'
    : exitCode === null
    ? 'text-slate-300'
    : exitCode === 0
    ? 'text-emerald-300'
    : 'text-rose-300';

  const renderStderrLine = (line: string, lineIdx: number) => {
    const segments = parseErrorLineSegments(line);
    return (
      <div
        key={lineIdx}
        className="text-rose-300/95 bg-rose-950/25 px-2.5 py-0.5 rounded-md leading-relaxed break-words"
      >
        {segments.map((seg, segIdx) => {
          if (seg.isLineRef) {
            if (seg.lineNumber && onJumpToLine) {
              return (
                <button
                  key={segIdx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onJumpToLine(seg.lineNumber!);
                  }}
                  title={`Jump to line ${seg.lineNumber} in editor`}
                  className="inline px-1.5 py-0.5 mx-0.5 rounded bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/45 text-rose-100 font-semibold underline decoration-rose-300/70 underline-offset-2 cursor-pointer transition-colors"
                >
                  {seg.text}
                </button>
              );
            }
            return (
              <span
                key={segIdx}
                className="inline px-1.5 py-0.5 mx-0.5 rounded bg-rose-500/25 border border-rose-400/40 text-rose-100 font-semibold"
              >
                {seg.text}
              </span>
            );
          }
          return <React.Fragment key={segIdx}>{seg.text}</React.Fragment>;
        })}
      </div>
    );
  };

  return (
    <section
      aria-label="Interactive Terminal"
      className={`rounded-2xl bg-[#0c0b16] border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col min-w-0 ${
        isDragging ? 'select-none' : ''
      }`}
    >
      {/* Obsidian Top Tab & Utility Bar */}
      <div className="px-4 py-2.5 bg-[#0a0914] border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
        {/* Left Zone: Real Terminal Tabs + Live Awaiting Input Badge */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono min-w-0">
          <div
            role="tablist"
            aria-label="Terminal Views"
            className="inline-flex items-center gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'terminal'}
              onClick={() => setActiveTab('terminal')}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'terminal'
                  ? 'bg-violet-500/15 border border-violet-400/35 text-violet-100 shadow-[0_0_16px_rgba(139,92,246,0.16)]'
                  : 'border border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
              }`}
            >
              <TerminalIcon className="w-3.5 h-3.5 text-violet-400 shrink-0" />
              <span className="font-semibold">Terminal</span>
              <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] text-violet-200/90 font-medium">
                {runtimeLabel}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'stdin'}
              onClick={() => setActiveTab('stdin')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'stdin'
                  ? 'bg-violet-500/15 border border-violet-400/35 text-violet-100'
                  : 'border border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
              }`}
            >
              <span>STDIN Stream</span>
              {stdinEntries.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-violet-500/25 text-[10px] text-violet-200 tabular-nums">
                  {stdinEntries.length}
                </span>
              )}
            </button>
          </div>

          {awaitingInput && (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[11px] font-semibold whitespace-nowrap shrink-0"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 edoc-terminal-cursor" />
              <span>Waiting for input...</span>
            </span>
          )}
        </div>

        {/* Right Zone: Stop (when active) + Font Size + Copy + Clear + Expand/Collapse */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {(isRunning || awaitingInput) && (
            <button
              type="button"
              onClick={onStopExecution}
              title="Stop execution / cancel waiting input"
              aria-label="Stop execution"
              className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 text-xs font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop</span>
            </button>
          )}

          {/* Font Size Controls (- / px / +) */}
          <div
            role="group"
            aria-label="Terminal font size controls"
            className="inline-flex items-center rounded-lg bg-[#06050d] border border-white/[0.08] overflow-hidden shrink-0"
          >
            <button
              type="button"
              onClick={() => setFontSize((s) => clampTerminalFontSize(s - 1))}
              disabled={fontSize <= TERMINAL_MIN_FONT_SIZE}
              aria-label="Decrease terminal font size"
              title="Decrease font size"
              className="px-2 py-1.5 text-slate-400 hover:text-white hover:bg-white/[0.05] disabled:opacity-35 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="px-2 text-[11px] font-mono text-slate-300 tabular-nums select-none border-x border-white/[0.07]">
              {fontSize}px
            </span>
            <button
              type="button"
              onClick={() => setFontSize((s) => clampTerminalFontSize(s + 1))}
              disabled={fontSize >= TERMINAL_MAX_FONT_SIZE}
              aria-label="Increase terminal font size"
              title="Increase font size"
              className="px-2 py-1.5 text-slate-400 hover:text-white hover:bg-white/[0.05] disabled:opacity-35 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          {/* Copy Output */}
          <button
            type="button"
            onClick={() => void handleCopyOutput()}
            title="Copy terminal output"
            aria-label="Copy terminal output"
            className="px-2.5 py-1.5 rounded-lg bg-[#06050d] hover:bg-white/[0.06] border border-white/[0.08] text-slate-300 hover:text-white text-xs font-mono inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70"
          >
            {copiedOutput ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Copy</span>
              </>
            )}
          </button>

          {/* Clear Output */}
          <button
            type="button"
            onClick={onClearOutput}
            title="Clear terminal (Ctrl+L)"
            aria-label="Clear terminal output"
            className="px-2.5 py-1.5 rounded-lg bg-[#06050d] hover:bg-white/[0.06] border border-white/[0.08] text-slate-300 hover:text-white text-xs font-mono inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>

          {/* Expand / Standard Height Toggle */}
          <button
            type="button"
            onClick={handleToggleExpand}
            title={isExpanded ? 'Restore terminal height' : 'Expand terminal'}
            aria-label={isExpanded ? 'Restore terminal height' : 'Expand terminal'}
            className="p-1.5 rounded-lg bg-[#06050d] hover:bg-white/[0.06] border border-white/[0.08] text-slate-300 hover:text-white cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70"
          >
            {isExpanded ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Collapse / Show Panel Toggle */}
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            title={isCollapsed ? 'Show terminal panel' : 'Collapse terminal panel'}
            aria-label={
              isCollapsed ? 'Show terminal panel' : 'Collapse terminal panel'
            }
            className="p-1.5 rounded-lg bg-[#06050d] hover:bg-white/[0.06] border border-white/[0.08] text-slate-300 hover:text-white cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70"
          >
            {isCollapsed ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Console Body */}
      {!isCollapsed && (
        <div
          className="flex flex-col bg-[#06050d] overflow-hidden"
          style={{ height: `${terminalHeight}px` }}
        >
          {activeTab === 'stdin' ? (
            /* Real STDIN Stream Inspector Tab */
            <div className="flex-1 overflow-y-auto px-4 py-3.5 font-mono text-xs space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400 pb-2 border-b border-white/[0.06]">
                <span className="inline-flex items-center gap-1.5 text-violet-300 font-semibold">
                  <Keyboard className="w-3.5 h-3.5" />
                  <span>Captured Inline STDIN Prompts</span>
                </span>
                <span className="tabular-nums text-slate-500">
                  {stdinEntries.length}{' '}
                  {stdinEntries.length === 1 ? 'token' : 'tokens'} buffered
                </span>
              </div>

              {stdinEntries.length === 0 ? (
                <div className="py-8 text-center text-slate-500 space-y-1.5">
                  <p className="text-slate-300">
                    No inline STDIN values captured in this session yet.
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Run a program using{' '}
                    <span className="text-violet-300">input()</span>,{' '}
                    <span className="text-violet-300">scanf()</span>,{' '}
                    <span className="text-violet-300">cin</span>, or{' '}
                    <span className="text-violet-300">Scanner</span> to enter values inline in the Terminal tab.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {stdinEntries.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0c0b16] border border-white/[0.07]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/[0.05] text-slate-400 tabular-nums shrink-0">
                          #{idx + 1}
                        </span>
                        <span className="text-slate-300 truncate">
                          {item.promptLabel?.trim() || 'STDIN Prompt'}
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-md bg-violet-500/20 border border-violet-400/35 text-violet-100 font-semibold">
                        {item.text || '(empty)'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Scrollback Output Buffer with Seamless Inline Active Prompt Line */
            <div
              ref={outputContainerRef}
              onClick={handleConsoleAreaClick}
              aria-label="Interactive Terminal Output Console"
              role="log"
              aria-live="polite"
              style={{ fontSize: `${fontSize}px` }}
              className="flex-1 overflow-y-auto px-4 py-3.5 font-mono leading-relaxed space-y-1.5 cursor-text"
            >
              {entries.length === 0 && !isRunning && !awaitingInput ? (
                <div className="text-slate-500 text-xs py-2">
                  Terminal cleared. Press{' '}
                  <span className="text-violet-300 font-semibold">Run Code</span>{' '}
                  (<span className="text-slate-300">Ctrl+Enter</span>) or type{' '}
                  <span className="text-violet-300">run</span> /{' '}
                  <span className="text-violet-300">help</span> below to execute{' '}
                  <span className="text-slate-300">{filename}</span>.
                </div>
              ) : (
                entries.map((entry) => {
                  // Detailed formatted Error Report Card
                  if (entry.type === 'error-report' && entry.parsedError) {
                    const err = entry.parsedError;
                    return (
                      <div
                        key={entry.id}
                        role="alert"
                        className="my-1.5 rounded-xl bg-rose-950/35 border border-rose-500/40 px-3.5 py-2.5 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-300">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            <span>Error Type: {err.errorType}</span>
                          </span>
                          <span className="text-rose-500/60" aria-hidden="true">
                            |
                          </span>
                          {err.lineNumber !== null ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onJumpToLine?.(err.lineNumber!);
                              }}
                              title={`Click to scroll to and focus Line ${err.lineNumber} in the code editor`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/50 text-rose-100 font-semibold cursor-pointer transition-colors"
                            >
                              <Crosshair className="w-3 h-3 shrink-0" />
                              <span>Line {err.lineNumber}</span>
                            </button>
                          ) : (
                            <span className="text-rose-200/90 font-semibold">
                              Line N/A
                            </span>
                          )}
                          <span className="text-rose-500/60" aria-hidden="true">
                            |
                          </span>
                          <span className="text-rose-100 break-words">
                            <span className="text-rose-300/90 font-semibold">
                              Details:{' '}
                            </span>
                            {err.message}
                          </span>
                        </div>
                      </div>
                    );
                  }

                  // Echoed inline interactive prompt + user-entered value pill on the exact same line
                  if (entry.type === 'prompt-echo') {
                    return (
                      <div
                        key={entry.id}
                        className="whitespace-pre-wrap break-words leading-relaxed flex flex-wrap items-baseline gap-1"
                      >
                        <span className="text-slate-300">{entry.promptLabel}</span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-violet-500/20 border border-violet-400/35 text-violet-100 font-semibold">
                          {entry.text}
                        </span>
                      </div>
                    );
                  }

                  if (entry.type === 'stderr') {
                    const errLines = entry.text.replace(/\r\n/g, '\n').split('\n');
                    return (
                      <div key={entry.id} className="space-y-0.5 py-0.5">
                        {errLines.map((ln, idx) =>
                          ln.length > 0 ? renderStderrLine(ln, idx) : null
                        )}
                      </div>
                    );
                  }

                  if (entry.type === 'stdout') {
                    const isHighlightedResult =
                      entry.id === latestStdoutId &&
                      exitCode === 0 &&
                      !isRunning &&
                      !awaitingInput;

                    if (isHighlightedResult) {
                      return (
                        <div
                          key={entry.id}
                          className="my-2 rounded-xl bg-[#0e0d1b] border border-violet-400/25 px-3.5 py-3 shadow-[inset_0_1px_0_rgba(167,139,250,0.12)] space-y-1.5"
                        >
                          <div className="flex items-start gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
                            <pre className="whitespace-pre-wrap break-words text-white font-mono font-medium m-0 flex-1">
                              {entry.text}
                            </pre>
                          </div>
                          {executionTimeMs !== null && (
                            <div className="pl-6 text-[11px] text-slate-400 flex flex-wrap items-center gap-2">
                              <span>
                                &gt;&gt;&gt; Completed in {executionTimeMs}ms ·{' '}
                                {runtimeLabel}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    }

                    return (
                      <pre
                        key={entry.id}
                        className="whitespace-pre-wrap break-words text-slate-100 font-mono m-0"
                      >
                        {entry.text}
                      </pre>
                    );
                  }

                  if (entry.type === 'input') {
                    return (
                      <div
                        key={entry.id}
                        className="flex items-start gap-2 text-violet-200 whitespace-pre-wrap break-words"
                      >
                        <span className="text-violet-400 font-semibold select-none shrink-0">
                          {entry.prefix || '❯'}
                        </span>
                        <span className="font-medium">{entry.text}</span>
                      </div>
                    );
                  }

                  // system
                  return (
                    <div
                      key={entry.id}
                      className="text-slate-400 whitespace-pre-wrap break-words"
                    >
                      {entry.prefix === '$' ? (
                        <span className="inline-flex items-center gap-2">
                          <span className="text-violet-400 font-semibold select-none">
                            {safeUserHandle}@edoc:~$
                          </span>
                          <span className="text-slate-100 font-medium">
                            {entry.text}
                          </span>
                        </span>
                      ) : (
                        <>
                          {entry.prefix && (
                            <span className="text-violet-400/80 mr-1.5 select-none">
                              {entry.prefix}
                            </span>
                          )}
                          <span className="text-violet-300/85">{entry.text}</span>
                        </>
                      )}
                    </div>
                  );
                })
              )}

              {/* SEAMLESS INLINE INPUT DIRECTLY AT THE END OF THE CURRENT TERMINAL OUTPUT LINE */}
              {awaitingInput && (
                <div className="flex items-center flex-wrap gap-1 leading-relaxed pt-0.5">
                  <span className="text-slate-200 whitespace-pre">
                    {activePromptLabel ?? ''}
                  </span>
                  <span className="relative inline-flex items-center flex-1 min-w-[160px] px-2 py-0.5 rounded-md bg-violet-500/10 border border-violet-400/35">
                    <input
                      ref={inlineStdinRef}
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      aria-label="Inline interactive terminal input"
                      value={inlineStdinValue}
                      onChange={(e) => setInlineStdinValue(e.target.value)}
                      onFocus={() => setIsInlineFocused(true)}
                      onBlur={() => setIsInlineFocused(false)}
                      onKeyDown={handleInlineStdinKeyDown}
                      style={{ fontSize: `${fontSize}px` }}
                      className="w-full bg-transparent text-violet-100 font-mono font-semibold outline-none caret-violet-400"
                    />
                    {!inlineStdinValue && (
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute left-2 w-[7px] h-[16px] bg-violet-400/90 edoc-terminal-cursor ${
                          isInlineFocused ? 'opacity-100' : 'opacity-65'
                        }`}
                      />
                    )}
                  </span>
                </div>
              )}

              {isRunning && (
                <div className="flex items-center gap-2 text-violet-300 pt-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>{runningStatusMessage || `Executing ${filename}...`}</span>
                </div>
              )}
            </div>
          )}

          {/* Bottom Interactive Shell Prompt Bar (visible when not paused mid-program for inline stdin) */}
          {!awaitingInput && activeTab === 'terminal' && (
            <div className="border-t border-white/[0.07] bg-[#080712] px-4 py-2.5">
              <div className="flex items-start gap-2.5 font-mono rounded-xl bg-[#0e0c1a] border border-white/[0.08] focus-within:border-violet-400/45 px-3 py-2 transition-colors">
                <span
                  className="pt-0.5 text-violet-400 font-semibold select-none shrink-0 whitespace-nowrap"
                  style={{ fontSize: `${fontSize}px` }}
                >
                  {safeUserHandle}@edoc:~$
                </span>

                <div className="relative flex-1 min-w-0 flex items-start">
                  <textarea
                    ref={shellTextareaRef}
                    rows={1}
                    aria-label="Interactive terminal command input"
                    value={shellInput}
                    onChange={(e) => {
                      setShellInput(e.target.value);
                      if (historyIndex !== -1) setHistoryIndex(-1);
                    }}
                    onFocus={() => setIsShellFocused(true)}
                    onBlur={() => setIsShellFocused(false)}
                    onKeyDown={handleShellKeyDown}
                    placeholder="Type command (run, help, ls, clear)… ↑/↓ history"
                    style={{ fontSize: `${fontSize}px` }}
                    className="w-full bg-transparent text-slate-100 placeholder:text-slate-500 font-mono leading-relaxed outline-none resize-none caret-violet-400 py-0.5 pr-4"
                  />
                  {!shellInput && (
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-0 top-1 w-[7px] h-[15px] bg-violet-400/90 edoc-terminal-cursor ${
                        isShellFocused ? 'opacity-100' : 'opacity-55'
                      }`}
                    />
                  )}
                </div>

                <button
                  type="button"
                  onClick={submitShellCommand}
                  disabled={isRunning}
                  title="Submit command (Enter)"
                  aria-label="Submit terminal command"
                  className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-violet-500/20 border border-white/[0.09] hover:border-violet-400/40 text-slate-300 hover:text-violet-100 text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0 whitespace-nowrap disabled:opacity-45"
                >
                  <CornerDownLeft className="w-3 h-3" />
                  <span className="hidden sm:inline">Enter</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Obsidian Footer Status Bar + BYOK AI Debugger Strip (preserved intact) */}
      <div className="px-4 py-2.5 bg-[#0a0914] border-t border-white/[0.07] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-400">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span className={`inline-flex items-center gap-1.5 font-semibold ${statusTextClass}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${statusDotClass}`} />
              <span>Status: {statusText}</span>
            </span>

            {executionTimeMs !== null && !isRunning && !awaitingInput && (
              <>
                <span className="text-slate-700" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-300 tabular-nums">
                  Execution: {executionTimeMs}ms
                </span>
              </>
            )}

            <span className="text-slate-700 hidden md:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-500 hidden md:inline truncate max-w-[260px]">
              {engineLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {stdinEntries.length > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-[10px] text-slate-300 tabular-nums">
                STDIN: {stdinEntries.length}{' '}
                {stdinEntries.length === 1 ? 'token' : 'tokens'}
              </span>
            )}

            <button
              type="button"
              disabled={isLoadingAiDebug}
              onClick={onExplainError}
              className="px-3 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-violet-200 font-mono text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-55 whitespace-nowrap"
            >
              {isLoadingAiDebug ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  {hasErrorOutput ? (
                    <Bug className="w-3.5 h-3.5 text-amber-300" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                  )}
                  <span>
                    {hasErrorOutput ? 'AI Explain Error' : 'AI Debug / Review'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        {aiDebugMissingKey && (
          <MissingKeyPrompt
            featureName="AI Debugger"
            onOpenApiKeyModal={() => onOpenApiKeyModal?.()}
            onDismiss={onDismissMissingKey}
          />
        )}

        {aiDebugError && (
          <ByokErrorBanner
            error={aiDebugError}
            onOpenApiKeyModal={() => onOpenApiKeyModal?.()}
            onRetry={onExplainError}
            onDismiss={onDismissAiError}
          />
        )}

        {aiDebugOutput && (
          <div className="rounded-xl bg-[#06050d] border border-violet-500/35 p-3.5 text-xs text-slate-200 leading-relaxed max-h-[200px] overflow-y-auto space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-violet-300 pb-1.5 border-b border-white/[0.07]">
              <span>AI Debugger · {GEMINI_BYOK_MODEL}</span>
              <button
                type="button"
                onClick={onClearAiDebug}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                Clear
              </button>
            </div>
            <div className="whitespace-pre-wrap">{aiDebugOutput}</div>
          </div>
        )}
      </div>

      {/* Bottom Vertical Drag Resize Handle */}
      {!isCollapsed && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Drag to resize terminal height"
          onPointerDown={handleDragStart}
          title="Drag vertically to resize terminal"
          className="h-3.5 bg-[#07060f] hover:bg-violet-500/15 border-t border-white/[0.06] flex items-center justify-center cursor-ns-resize transition-colors group"
        >
          <GripHorizontal className="w-4 h-3.5 text-slate-600 group-hover:text-violet-400 transition-colors" />
        </div>
      )}
    </section>
  );
};
