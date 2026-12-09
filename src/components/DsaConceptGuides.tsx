import React, { useState, useEffect } from 'react';
import {
  GitBranch,
  Search,
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Code2,
  Copy,
  Check,
  Terminal as TerminalIcon,
  ArrowRight,
  Compass,
  Layers,
  Brackets,
  ArrowLeftRight,
  Network,
  Grid2x2,
} from 'lucide-react';
import {
  DSA_CONCEPT_MODULES,
  ConceptModuleId,
  CodeTemplateLang,
  TreeVisualConfig,
  TreeNodeVisual,
  BinarySearchVisualConfig,
  getConceptModuleById,
} from '../utils/dsaConceptsData';
import type { TerminalCodePayload } from './WorkspaceViews';

interface DsaConceptGuidesProps {
  onOpenInTerminal?: (payload: TerminalCodePayload) => void;
  onPracticeCategory?: (category: string) => void;
}

const InlineCodeText: React.FC<{ text: string }> = ({ text }) => {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, idx) =>
        part.startsWith('`') && part.endsWith('`') && part.length > 2 ? (
          <code
            key={idx}
            className="px-1.5 py-0.5 mx-0.5 rounded-md bg-[#161326] border border-violet-400/20 font-mono text-[12px] text-violet-200"
          >
            {part.slice(1, -1)}
          </code>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
};

// ============================================================================
// HELPER: Render code lines with subtle inline comment highlighting
// ============================================================================
const AnnotatedCodeBlock: React.FC<{
  code: string;
  lang: CodeTemplateLang;
  compact?: boolean;
}> = ({ code, lang, compact = false }) => {
  const lines = code.split('\n');
  const commentToken = lang === 'python' ? '#' : '//';

  return (
    <div
      className={`overflow-x-auto bg-[#07060d] font-mono text-xs leading-6 ${
        compact ? 'max-h-[240px] overflow-y-auto' : ''
      }`}
    >
      <table className="w-full border-collapse">
        <tbody>
          {lines.map((line, idx) => {
            const commentIdx = line.indexOf(commentToken);
            const hasComment = commentIdx !== -1;
            const codePart = hasComment ? line.slice(0, commentIdx) : line;
            const commentPart = hasComment ? line.slice(commentIdx) : '';

            return (
              <tr
                key={idx}
                className="hover:bg-white/[0.03] transition-colors"
              >
                <td className="select-none text-right pr-3 pl-3.5 py-0.5 text-[#514b6b] w-9 align-top border-r border-white/[0.06] tabular-nums">
                  {idx + 1}
                </td>
                <td className="pl-3.5 pr-4 py-0.5 whitespace-pre text-slate-100">
                  <span>{codePart}</span>
                  {hasComment && (
                    <span className="text-violet-300/70 italic">
                      {commentPart}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

// ============================================================================
// HELPER: Single Tree SVG Renderer (Obsidian + Luminous Violet Palette)
// ============================================================================
const renderTreeSvgGraph = (
  nodes: TreeNodeVisual[],
  activeNodeId: string | undefined,
  visitedSet: Set<string>,
  prunedSet: Set<string>,
  highlightEdgeSet: Set<string>,
  viewBoxWidth: number,
  viewBoxHeight: number
) => {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  const edges: { from: TreeNodeVisual; to: TreeNodeVisual; key: string }[] = [];
  for (const node of nodes) {
    if (node.leftId && nodeMap.has(node.leftId)) {
      edges.push({
        from: node,
        to: nodeMap.get(node.leftId)!,
        key: `${node.id}-${node.leftId}`,
      });
    }
    if (node.rightId && nodeMap.has(node.rightId)) {
      edges.push({
        from: node,
        to: nodeMap.get(node.rightId)!,
        key: `${node.id}-${node.rightId}`,
      });
    }
  }

  return (
    <svg
      viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
      className="w-full h-auto max-h-[270px]"
      role="img"
      aria-label="Interactive Tree Traversal Diagram"
    >
      {/* Edges */}
      {edges.map(({ from, to, key }) => {
        const isHighlighted = highlightEdgeSet.has(key);
        const isPruned = prunedSet.has(from.id) || prunedSet.has(to.id);
        return (
          <line
            key={key}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke={
              isHighlighted
                ? '#a855f7'
                : isPruned
                ? '#1c182b'
                : '#35304a'
            }
            strokeWidth={isHighlighted ? 2.5 : 1.75}
            strokeDasharray={isPruned ? '4 4' : undefined}
          />
        );
      })}

      {/* Nodes */}
      {nodes.map((node) => {
        const isActive = node.id === activeNodeId;
        const isVisited = visitedSet.has(node.id);
        const isPruned = prunedSet.has(node.id);

        let fill = '#12101e';
        let stroke = '#4f4969';
        let textFill = '#e9e6f7';

        if (isActive) {
          fill = '#23163d';
          stroke = '#c084fc';
          textFill = '#ffffff';
        } else if (isVisited) {
          fill = '#1b1433';
          stroke = '#8b5cf6';
          textFill = '#ddd6fe';
        } else if (isPruned) {
          fill = '#090811';
          stroke = '#231f33';
          textFill = '#514b6b';
        }

        return (
          <g key={node.id}>
            {isActive && (
              <circle
                cx={node.x}
                cy={node.y}
                r={27}
                fill="rgba(168, 85, 247, 0.14)"
                stroke="#a855f7"
                strokeOpacity={0.45}
                strokeWidth={2.5}
              />
            )}
            <circle
              cx={node.x}
              cy={node.y}
              r={20}
              fill={fill}
              stroke={stroke}
              strokeWidth={isActive ? 2.4 : 1.8}
            />
            <text
              x={node.x}
              y={node.y + 4}
              textAnchor="middle"
              fill={textFill}
              fontSize="13"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              {node.label}
            </text>
            {node.meta && (
              <text
                x={node.x}
                y={node.y + 33}
                textAnchor="middle"
                fill={isActive ? '#d8b4fe' : '#7b7496'}
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {node.meta}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

// ============================================================================
// INTERACTIVE TREE SVG VISUALIZER
// ============================================================================
const TreeSvgVisualizer: React.FC<{
  visual: TreeVisualConfig;
  stepIdx: number;
}> = ({ visual, stepIdx }) => {
  const safeIdx = Math.min(stepIdx, visual.steps.length - 1);
  const step = visual.steps[safeIdx] || visual.steps[0];
  const visitedSet = new Set(step.visitedNodeIds);
  const prunedSet = new Set(step.prunedNodeIds || []);
  const highlightEdgeSet = new Set(step.highlightEdgeIds || []);

  return (
    <div className="space-y-4">
      {visual.mode === 'comparison' && visual.comparisonNodes ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#07060d] border border-violet-400/25 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-violet-200 font-semibold">
                {visual.comparisonTitleLeft}
              </span>
              <span className="text-emerald-400">Optimal</span>
            </div>
            {renderTreeSvgGraph(
              visual.nodes,
              step.activeNodeId,
              visitedSet,
              prunedSet,
              highlightEdgeSet,
              260,
              225
            )}
            <p className="text-[11px] font-mono text-slate-400 text-center">
              {visual.comparisonMetaLeft}
            </p>
          </div>

          <div className="rounded-2xl bg-[#07060d] border border-rose-500/25 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-rose-200 font-semibold">
                {visual.comparisonTitleRight}
              </span>
              <span className="text-rose-400">Worst Case</span>
            </div>
            {renderTreeSvgGraph(
              visual.comparisonNodes,
              step.activeNodeId,
              visitedSet,
              prunedSet,
              highlightEdgeSet,
              300,
              225
            )}
            <p className="text-[11px] font-mono text-slate-400 text-center">
              {visual.comparisonMetaRight}
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#07060d]/90 border border-white/[0.06] p-4 sm:p-5">
          {renderTreeSvgGraph(
            visual.nodes,
            step.activeNodeId,
            visitedSet,
            prunedSet,
            highlightEdgeSet,
            520,
            240
          )}
        </div>
      )}

      {/* Sequence & Active Step Strip */}
      <div className="space-y-2.5">
        <div className="rounded-xl bg-[#07060d] border border-white/[0.07] px-4 py-3 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <span className="text-slate-400">
            {step.outputSequence && step.outputSequence.length > 0
              ? 'Sequence'
              : step.structureLabel || 'Active State'}
          </span>
          <span className="text-violet-200 font-medium break-all">
            {step.outputSequence && step.outputSequence.length > 0
              ? `[${step.outputSequence.join(', ')}]`
              : step.structureItems && step.structureItems.length > 0
              ? step.structureItems.join(' · ')
              : `Step ${safeIdx + 1} of ${visual.steps.length}`}
          </span>
        </div>

        <div className="rounded-xl bg-[#07060d] border border-white/[0.06] p-3.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-display font-semibold text-violet-200">
              {step.title}
            </span>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
              Step {safeIdx + 1} / {visual.steps.length}
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {step.description}
          </p>
          {step.structureLabel &&
            step.structureItems &&
            step.outputSequence &&
            step.outputSequence.length > 0 && (
              <div className="pt-2 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06]">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mr-1">
                  {step.structureLabel}:
                </span>
                {step.structureItems.map((item, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded-md bg-violet-500/15 border border-violet-400/30 text-violet-200 font-mono text-[11px]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            )}
        </div>
      </div>

      {/* Subtle Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-slate-400 px-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-violet-400" />
          Active
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-violet-700 border border-violet-400" />
          Visited
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#12101e] border border-[#4f4969]" />
          Unvisited
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#090811] border border-[#231f33]" />
          Pruned
        </span>
      </div>
    </div>
  );
};

// ============================================================================
// INTERACTIVE BINARY SEARCH POINTER SVG VISUALIZER (Obsidian + Violet)
// ============================================================================
const BinarySearchSvgVisualizer: React.FC<{
  visual: BinarySearchVisualConfig;
  stepIdx: number;
}> = ({ visual, stepIdx }) => {
  const safeIdx = Math.min(stepIdx, visual.steps.length - 1);
  const step = visual.steps[safeIdx] || visual.steps[0];
  const eliminatedSet = new Set(step.eliminatedIndices);

  const count = visual.arrayValues.length;
  const cellW = 58;
  const gap = 10;
  const padX = 24;
  const totalW = padX * 2 + count * cellW + (count - 1) * gap;
  const cellY = 64;
  const cellH = 48;
  const svgH = 178;

  const getCellX = (idx: number) => padX + idx * (cellW + gap);
  const getCellCenterX = (idx: number) => getCellX(idx) + cellW / 2;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#07060d] border border-white/[0.06] p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <span className="text-violet-200 font-semibold">
            {visual.targetLabel}
          </span>
          <span className="text-slate-400">{visual.axisCaption}</span>
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${totalW} ${svgH}`}
            className="w-full min-w-[500px] h-auto max-h-[215px]"
            role="img"
            aria-label="Interactive Binary Search Pointer Diagram"
          >
            {/* Active Search Window Bracket Background */}
            {step.low <= step.high && step.high < count && (
              <rect
                x={getCellX(step.low) - 5}
                y={cellY - 6}
                width={
                  getCellX(step.high) - getCellX(step.low) + cellW + 10
                }
                height={cellH + 12}
                rx={12}
                fill="rgba(168, 85, 247, 0.08)"
                stroke="rgba(192, 132, 252, 0.4)"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            )}

            {/* Sorted Half Highlight */}
            {step.sortedHalfRange && (
              <g>
                <line
                  x1={getCellX(step.sortedHalfRange[0])}
                  y1={cellY - 14}
                  x2={getCellX(step.sortedHalfRange[1]) + cellW}
                  y2={cellY - 14}
                  stroke="#34d399"
                  strokeWidth={2.5}
                />
                <text
                  x={
                    (getCellX(step.sortedHalfRange[0]) +
                      getCellX(step.sortedHalfRange[1]) +
                      cellW) /
                    2
                  }
                  y={cellY - 20}
                  textAnchor="middle"
                  fill="#34d399"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  SORTED HALF
                </text>
              </g>
            )}

            {/* Top Pointer: MID (Luminous Violet) */}
            {step.mid >= 0 && step.mid < count && (
              <g>
                <rect
                  x={getCellCenterX(step.mid) - 24}
                  y={8}
                  width={48}
                  height={20}
                  rx={6}
                  fill="#a855f7"
                />
                <text
                  x={getCellCenterX(step.mid)}
                  y={22}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  mid={step.mid}
                </text>
                <line
                  x1={getCellCenterX(step.mid)}
                  y1={28}
                  x2={getCellCenterX(step.mid)}
                  y2={cellY - 6}
                  stroke="#c084fc"
                  strokeWidth={2}
                />
              </g>
            )}

            {/* Array / Answer Space Cells */}
            {visual.arrayValues.map((val, idx) => {
              const x = getCellX(idx);
              const isMid = idx === step.mid;
              const isFound = idx === step.foundIndex;
              const isEliminated = eliminatedSet.has(idx) && !isFound;
              const pred = step.predicateStatus?.[idx];

              let fill = '#12101e';
              let stroke = '#3d3756';
              let textFill = '#f3f1ff';

              if (isFound) {
                fill = '#0a2f27';
                stroke = '#34d399';
                textFill = '#6ee7b7';
              } else if (isMid) {
                fill = '#251742';
                stroke = '#c084fc';
                textFill = '#ffffff';
              } else if (isEliminated) {
                fill = '#090811';
                stroke = '#1e1b2d';
                textFill = '#4b4564';
              }

              return (
                <g key={idx}>
                  <rect
                    x={x}
                    y={cellY}
                    width={cellW}
                    height={cellH}
                    rx={10}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isFound || isMid ? 2.2 : 1.5}
                  />
                  <text
                    x={x + cellW / 2}
                    y={cellY + 23}
                    textAnchor="middle"
                    fill={textFill}
                    fontSize="14"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {val}
                  </text>
                  <text
                    x={x + cellW / 2}
                    y={cellY + 40}
                    textAnchor="middle"
                    fill={isEliminated ? '#342f4a' : '#7b7496'}
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {visual.isAnswerSpace ? `k=${val}` : `[${idx}]`}
                  </text>

                  {/* Predicate Badge (F/T) */}
                  {pred && pred !== '?' && (
                    <g>
                      <rect
                        x={x + cellW - 18}
                        y={cellY - 8}
                        width={18}
                        height={16}
                        rx={4}
                        fill={pred === 'T' ? '#10b981' : '#f43f5e'}
                      />
                      <text
                        x={x + cellW - 9}
                        y={cellY + 3}
                        textAnchor="middle"
                        fill="#090811"
                        fontSize="10"
                        fontWeight="800"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {pred}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Bottom Pointers: LOW & HIGH */}
            {step.low === step.high && step.low < count ? (
              <g>
                <line
                  x1={getCellCenterX(step.low)}
                  y1={cellY + cellH + 4}
                  x2={getCellCenterX(step.low)}
                  y2={140}
                  stroke="#a78bfa"
                  strokeWidth={2}
                />
                <rect
                  x={getCellCenterX(step.low) - 38}
                  y={140}
                  width={76}
                  height={22}
                  rx={6}
                  fill="#1e1538"
                  stroke="#a78bfa"
                />
                <text
                  x={getCellCenterX(step.low)}
                  y={155}
                  textAnchor="middle"
                  fill="#e9d5ff"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  low=high={step.low}
                </text>
              </g>
            ) : (
              <>
                {step.low >= 0 && step.low < count && (
                  <g>
                    <line
                      x1={getCellCenterX(step.low)}
                      y1={cellY + cellH + 4}
                      x2={getCellCenterX(step.low)}
                      y2={140}
                      stroke="#a78bfa"
                      strokeWidth={2}
                    />
                    <rect
                      x={getCellCenterX(step.low) - 26}
                      y={140}
                      width={52}
                      height={22}
                      rx={6}
                      fill="#1e1538"
                      stroke="#a78bfa"
                    />
                    <text
                      x={getCellCenterX(step.low)}
                      y={155}
                      textAnchor="middle"
                      fill="#e9d5ff"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      low={step.low}
                    </text>
                  </g>
                )}

                {step.high >= 0 && step.high < count && (
                  <g>
                    <line
                      x1={getCellCenterX(step.high)}
                      y1={cellY + cellH + 4}
                      x2={getCellCenterX(step.high)}
                      y2={140}
                      stroke="#38bdf8"
                      strokeWidth={2}
                    />
                    <rect
                      x={getCellCenterX(step.high) - 28}
                      y={140}
                      width={56}
                      height={22}
                      rx={6}
                      fill="#0b2436"
                      stroke="#38bdf8"
                    />
                    <text
                      x={getCellCenterX(step.high)}
                      y={155}
                      textAnchor="middle"
                      fill="#bae6fd"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      high={step.high}
                    </text>
                  </g>
                )}
              </>
            )}
          </svg>
        </div>
      </div>

      {/* Formula & Active Step Strip */}
      <div className="space-y-2.5">
        <div className="rounded-xl bg-[#07060d] border border-white/[0.07] px-4 py-3 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <span className="text-slate-400">Invariant</span>
          <span className="text-violet-200 break-words">{step.formulaNote}</span>
        </div>

        <div className="rounded-xl bg-[#07060d] border border-white/[0.06] p-3.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-display font-semibold text-violet-200">
              {step.title}
            </span>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
              Step {safeIdx + 1} / {visual.steps.length}
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {step.description}
          </p>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// COMPLETE DSA CONCEPT ATLAS CARDS (Wired to live DSA Practice categories)
// ============================================================================
const CONCEPT_ATLAS_CARDS: {
  index: string;
  title: string;
  subtitle: string;
  practiceCategory: string;
  targetModule?: ConceptModuleId;
  icon: React.ReactNode;
}[] = [
  {
    index: '01',
    title: 'Arrays & Hashing',
    subtitle: 'O(1) lookups, prefix sums, frequency maps',
    practiceCategory: 'Arrays & Hashing',
    icon: <Brackets className="w-4 h-4 text-violet-300" />,
  },
  {
    index: '02',
    title: 'Two Pointers & Binary Search',
    subtitle: 'Subarray optimization, O(log n) search space pruning',
    practiceCategory: 'Binary Search',
    targetModule: 'binary-search',
    icon: <ArrowLeftRight className="w-4 h-4 text-violet-300" />,
  },
  {
    index: '03',
    title: 'Stacks & Monotonic Queues',
    subtitle: 'Next greater element, expression parsing',
    practiceCategory: 'Stack',
    icon: <Layers className="w-4 h-4 text-violet-300" />,
  },
  {
    index: '04',
    title: 'Trees & Tries',
    subtitle: 'Hierarchical data, prefix matching, LCA',
    practiceCategory: 'Trees',
    targetModule: 'trees',
    icon: <GitBranch className="w-4 h-4 text-violet-300" />,
  },
  {
    index: '05',
    title: 'Graphs & Shortest Path',
    subtitle: 'BFS, DFS, Dijkstra, Topological Sort',
    practiceCategory: 'Graphs',
    icon: <Network className="w-4 h-4 text-violet-300" />,
  },
  {
    index: '06',
    title: 'Dynamic Programming',
    subtitle: 'Memoization, tabulation, state transitions',
    practiceCategory: '1D Dynamic Programming',
    icon: <Grid2x2 className="w-4 h-4 text-violet-300" />,
  },
];

// ============================================================================
// MAIN CONCEPT GUIDES COMPONENT (Obsidian Dark + Luminous Violet Studio)
// ============================================================================
export const DsaConceptGuides: React.FC<DsaConceptGuidesProps> = ({
  onOpenInTerminal,
  onPracticeCategory,
}) => {
  const [activeModuleId, setActiveModuleId] =
    useState<ConceptModuleId>('trees');
  const activeModule = getConceptModuleById(activeModuleId);

  const [activeTopicId, setActiveTopicId] = useState<string>(
    DSA_CONCEPT_MODULES[0].topics[0].id
  );
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const [codeLang, setCodeLang] = useState<CodeTemplateLang>('python');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [expandCode, setExpandCode] = useState<boolean>(false);

  const activeTopic =
    activeModule.topics.find((t) => t.id === activeTopicId) ||
    activeModule.topics[0];

  const totalSteps = activeTopic.visual.steps.length;

  useEffect(() => {
    if (!isAutoPlaying) return;
    const timer = window.setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= totalSteps - 1) {
          setIsAutoPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1800);
    return () => window.clearInterval(timer);
  }, [isAutoPlaying, totalSteps]);

  const handleSelectModule = (moduleId: ConceptModuleId) => {
    const mod = getConceptModuleById(moduleId);
    setActiveModuleId(moduleId);
    setActiveTopicId(mod.topics[0].id);
    setStepIdx(0);
    setIsAutoPlaying(false);
  };

  const handleSelectTopic = (topicId: string) => {
    setActiveTopicId(topicId);
    setStepIdx(0);
    setIsAutoPlaying(false);
  };

  const handleCopyCode = () => {
    const code = activeTopic.codeTemplates[codeLang];
    navigator.clipboard?.writeText(code).catch(() => {});
    const key = `${activeTopic.id}-${codeLang}`;
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleSendToTerminal = () => {
    if (!onOpenInTerminal) return;
    const langLabel =
      codeLang === 'python' ? 'Python' : codeLang === 'cpp' ? 'C++' : 'C';
    const ext = codeLang === 'python' ? 'py' : codeLang === 'cpp' ? 'cpp' : 'c';
    const slug = activeTopic.id.replace(/[^a-z0-9]+/gi, '_');
    const filename = `${slug}.${ext}`;
    const command =
      codeLang === 'python'
        ? `python3 ${filename}`
        : codeLang === 'cpp'
        ? `g++ -std=c++17 ${filename} -o main && ./main`
        : `gcc ${filename} -o main && ./main`;

    onOpenInTerminal({
      filename,
      language: langLabel,
      chapterTitle: `DSA Concept: ${activeTopic.title}`,
      code: activeTopic.codeTemplates[codeLang],
      command,
      output: [
        `Loaded ${activeTopic.title} (${langLabel}) template into Terminal.`,
        'Add a main() driver or call the function with sample test data and click Run Code.',
      ],
    });
  };

  // Build up to 4 concise Complexity Matrix cards from activeTopic.complexityTable
  const complexityHighlights = activeTopic.complexityTable.slice(0, 3).map((row) => ({
    label: row.operation.split('(')[0].trim(),
    value: row.timeAverage,
  }));
  if (activeTopic.complexityTable[0]) {
    complexityHighlights.push({
      label: 'Space',
      value: activeTopic.complexityTable[0].space,
    });
  }

  return (
    <div className="relative max-w-[1260px] mx-auto w-full space-y-8">
      {/* Subtle ambient violet top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-[72%] h-40 rounded-full bg-violet-600/20 blur-3xl -z-10"
      />

      {/* ====================================================================
          STUDIO HEADER + MODULE SWITCHER + TOPIC PILLS
         ==================================================================== */}
      <header className="space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white leading-tight text-balance">
              {activeModule.id === 'trees'
                ? 'Trees & DSA Studio'
                : 'Binary Search & DSA Studio'}
            </h1>
            <p className="text-sm sm:text-[15px] text-slate-400 leading-relaxed max-w-2xl">
              Visual intuition, traversal mechanics, and algorithmic complexity
              — all in one place.
            </p>
          </div>

          {/* Interactive Module Switcher (Trees | Binary Search Strategies) */}
          <div
            role="tablist"
            aria-label="DSA Concept Modules"
            className="inline-flex items-center gap-1 p-1 rounded-full bg-[#0d0c14] border border-white/[0.09] self-start md:self-auto shrink-0"
          >
            {DSA_CONCEPT_MODULES.map((mod) => {
              const isSelected = mod.id === activeModule.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectModule(mod.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-violet-500/20 border border-violet-400/55 text-violet-100 shadow-[0_0_18px_rgba(139,92,246,0.28)]'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {mod.id === 'trees' ? (
                    <GitBranch className="w-3.5 h-3.5 text-violet-300" />
                  ) : (
                    <Search className="w-3.5 h-3.5 text-violet-300" />
                  )}
                  <span>
                    {mod.id === 'trees' ? 'Trees' : 'Binary Search'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Topic Pills Row */}
        <div
          role="tablist"
          aria-label="Concept Guide Topics"
          className="flex flex-wrap items-center gap-2.5"
        >
          {activeModule.topics.map((topic, idx) => {
            const isActive = topic.id === activeTopic.id;
            return (
              <button
                key={topic.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectTopic(topic.id)}
                className={`px-4 py-2 rounded-full text-xs font-medium inline-flex items-center gap-2 border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-violet-500/18 border-violet-400/60 text-violet-100 shadow-[0_0_20px_rgba(139,92,246,0.26)]'
                    : 'bg-[#0d0c14] border-white/[0.08] text-slate-300 hover:text-white hover:border-white/[0.18]'
                }`}
              >
                <span className="font-mono text-[10px] text-violet-300/80 tabular-nums">
                  0{idx + 1}
                </span>
                <span>{topic.shortTitle}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* ====================================================================
          PRIMARY 2-COLUMN STUDIO: INTERACTIVE VISUALIZER | CONCEPT & CODE DECK
         ==================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT CARD (7 Cols): Interactive Visualizer */}
        <section
          aria-label="Interactive Concept Visualizer"
          className="lg:col-span-7 rounded-[22px] bg-[#0d0c14]/95 border border-white/[0.08] shadow-[0_20px_60px_rgba(0,0,0,0.55)] p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0"
        >
          <div className="space-y-4">
            {/* Visualizer Header + Playback Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-300 shrink-0">
                  {activeTopic.visual.kind === 'tree' ? (
                    <GitBranch className="w-4 h-4" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                </span>
                <h2 className="text-base sm:text-lg font-display font-semibold text-white truncate">
                  {activeTopic.shortTitle} Visualizer
                </h2>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-mono shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsAutoPlaying(false);
                    setStepIdx((prev) => Math.max(0, prev - 1));
                  }}
                  disabled={stepIdx === 0}
                  aria-label="Previous visual step"
                  className="p-2 rounded-full bg-[#07060d] hover:bg-white/[0.06] border border-white/[0.09] text-slate-300 disabled:opacity-35 cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (stepIdx >= totalSteps - 1) {
                      setStepIdx(0);
                      setIsAutoPlaying(true);
                    } else {
                      setIsAutoPlaying((prev) => !prev);
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-violet-500/18 hover:bg-violet-500/28 border border-violet-400/45 text-violet-100 font-sans font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  {isAutoPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Animate</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsAutoPlaying(false);
                    setStepIdx((prev) => Math.min(totalSteps - 1, prev + 1));
                  }}
                  disabled={stepIdx >= totalSteps - 1}
                  aria-label="Next visual step"
                  className="p-2 rounded-full bg-[#07060d] hover:bg-white/[0.06] border border-white/[0.09] text-slate-300 disabled:opacity-35 cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsAutoPlaying(false);
                    setStepIdx(0);
                  }}
                  aria-label="Reset visual steps"
                  title="Reset diagram"
                  className="p-2 rounded-full bg-[#07060d] hover:bg-white/[0.06] border border-white/[0.09] text-slate-400 hover:text-white cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Interactive SVG Diagram */}
            {activeTopic.visual.kind === 'tree' ? (
              <TreeSvgVisualizer visual={activeTopic.visual} stepIdx={stepIdx} />
            ) : (
              <BinarySearchSvgVisualizer
                visual={activeTopic.visual}
                stepIdx={stepIdx}
              />
            )}
          </div>

          {/* Interactive Step Pills Strip */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/[0.06]">
            {activeTopic.visual.steps.map((_, idx) => {
              const active = idx === stepIdx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setIsAutoPlaying(false);
                    setStepIdx(idx);
                  }}
                  className={`px-3 py-1 rounded-full font-mono text-[11px] transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-violet-500/22 border border-violet-400/55 text-violet-100 font-semibold'
                      : 'bg-[#07060d] border border-white/[0.07] text-slate-400 hover:text-white'
                  }`}
                >
                  Step {idx + 1}
                </button>
              );
            })}
          </div>
        </section>

        {/* RIGHT CARD (5 Cols): Concept Summary + Complexity Matrix + Code Preview + Practice CTA */}
        <aside
          aria-label="Concept Overview and Code Template"
          className="lg:col-span-5 rounded-[22px] bg-[#0d0c14]/95 border border-white/[0.08] shadow-[0_20px_60px_rgba(0,0,0,0.55)] p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0"
        >
          <div className="space-y-5">
            {/* Title, Quiet Metadata & Summary */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="text-violet-300 font-medium">
                  {activeModule.id === 'trees' ? 'Trees' : 'Binary Search'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeTopic.level}</span>
              </div>
              <h2 className="text-xl sm:text-[22px] font-display font-bold text-white leading-snug">
                {activeTopic.title}
              </h2>
              <p className="text-xs text-violet-200/85 leading-relaxed">
                <InlineCodeText text={activeTopic.subtitle} />
              </p>
              <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed pt-1">
                <InlineCodeText text={activeTopic.summary} />
              </p>
            </div>

            {/* 2x2 Complexity Matrix Cards */}
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-slate-400">
                Complexity Matrix
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {complexityHighlights.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[#07060d] border border-white/[0.07] px-3.5 py-2.5 flex items-center justify-between gap-2 min-w-0"
                  >
                    <span className="text-xs text-slate-400 truncate">
                      {item.label}
                    </span>
                    <span className="font-mono text-xs font-semibold text-violet-200 whitespace-nowrap tabular-nums">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Embedded Multi-Language Annotated Code Block */}
            <div className="rounded-2xl bg-[#07060d] border border-white/[0.08] overflow-hidden">
              <div className="px-3.5 py-2.5 bg-[#0a0912] border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Code template language"
                  className="inline-flex items-center gap-1"
                >
                  {(
                    [
                      { id: 'python', label: 'Python' },
                      { id: 'cpp', label: 'C++' },
                      { id: 'c', label: 'C' },
                    ] as { id: CodeTemplateLang; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={codeLang === item.id}
                      onClick={() => setCodeLang(item.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                        codeLang === item.id
                          ? 'bg-violet-500/20 border border-violet-400/50 text-violet-100'
                          : 'text-slate-400 hover:text-white border border-transparent'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExpandCode((prev) => !prev)}
                    className="px-2 py-1 rounded-md text-[11px] font-mono text-slate-400 hover:text-violet-200 transition-colors cursor-pointer"
                    title={expandCode ? 'Compact code view' : 'Expand full code'}
                  >
                    {expandCode ? 'Compact' : 'Expand'}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[11px] font-mono text-slate-300 inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    {copiedKey === `${activeTopic.id}-${codeLang}` ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span className="text-emerald-300">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 text-violet-300" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  {onOpenInTerminal && (
                    <button
                      type="button"
                      onClick={handleSendToTerminal}
                      title="Open in EDOC Terminal"
                      className="p-1.5 rounded-full bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-violet-200 cursor-pointer transition-colors"
                    >
                      <TerminalIcon className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <AnnotatedCodeBlock
                code={activeTopic.codeTemplates[codeLang]}
                lang={codeLang}
                compact={!expandCode}
              />
            </div>
          </div>

          {/* Full-Width Glowing Violet Practice CTA */}
          {onPracticeCategory && (
            <button
              type="button"
              onClick={() =>
                onPracticeCategory(activeTopic.practiceFilterCategory)
              }
              className="w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#8b5cf6] via-[#a855f7] to-[#c084fc] hover:from-[#9d68ff] hover:via-[#b66dff] hover:to-[#d8b4fe] text-white font-display font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-[0_0_30px_rgba(168,85,247,0.48)] hover:shadow-[0_0_40px_rgba(192,132,252,0.65)] transition-all cursor-pointer whitespace-nowrap"
            >
              <span>
                Practice {activeTopic.practiceFilterCategory} Problems
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </aside>
      </div>

      {/* ====================================================================
          CORE STRATEGY & COMMON PITFALLS (Full Topic Content Preserved)
         ==================================================================== */}
      <section
        aria-label="Core Strategy and Pattern Recognition"
        className="grid grid-cols-1 lg:grid-cols-2 gap-5"
      >
        <div className="rounded-[22px] bg-[#0d0c14]/95 border border-white/[0.08] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-white/[0.07] pb-3">
            <Compass className="w-4 h-4 text-violet-400 shrink-0" />
            <h3 className="text-sm sm:text-base font-display font-semibold text-white">
              When to Use This Pattern
            </h3>
          </div>
          <ul className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
            {activeTopic.whenToUse.map((point, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <InlineCodeText text={point} />
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-[22px] bg-[#0d0c14]/95 border border-white/[0.08] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-white/[0.07] pb-3">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <h3 className="text-sm sm:text-base font-display font-semibold text-white">
              Common Pitfalls &amp; Edge Cases
            </h3>
          </div>
          <ul className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
            {activeTopic.commonPitfalls.map((pitfall, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  !
                </span>
                <span>
                  <InlineCodeText text={pitfall} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ====================================================================
          FULL COMPLEXITY ANALYSIS TABLE (Best · Average · Worst · Space)
         ==================================================================== */}
      <section
        aria-label="Time and Space Complexity Table"
        className="rounded-[22px] bg-[#0d0c14]/95 border border-white/[0.08] overflow-hidden"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-violet-400" />
            <h3 className="text-sm sm:text-base font-display font-semibold text-white">
              Complexity Analysis (Best · Average · Worst)
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            h = tree height · w = max width · R = answer range
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#07060d] border-b border-white/[0.07] font-mono text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Operation / Variant</th>
                <th className="py-3 px-4">Time (Best)</th>
                <th className="py-3 px-4">Time (Average)</th>
                <th className="py-3 px-4">Time (Worst)</th>
                <th className="py-3 px-4">Space</th>
                <th className="py-3 px-4">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] font-mono text-xs tabular-nums">
              {activeTopic.complexityTable.map((row, idx) => (
                <tr key={idx} className="hover:bg-white/[0.025] transition-colors">
                  <td className="py-3 px-4 font-sans font-medium text-white">
                    {row.operation}
                  </td>
                  <td className="py-3 px-4 text-emerald-300 whitespace-nowrap">
                    {row.timeBest}
                  </td>
                  <td className="py-3 px-4 text-violet-200 whitespace-nowrap">
                    {row.timeAverage}
                  </td>
                  <td
                    className={`py-3 px-4 whitespace-nowrap ${
                      row.timeWorst.includes('²') || row.timeWorst === 'O(n)'
                        ? 'text-amber-300'
                        : 'text-violet-200'
                    }`}
                  >
                    {row.timeWorst}
                  </td>
                  <td className="py-3 px-4 text-slate-200 whitespace-nowrap">
                    {row.space}
                  </td>
                  <td className="py-3 px-4 font-sans text-slate-400">
                    {row.notes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ====================================================================
          COMPLETE DSA CONCEPT ATLAS (2x3 Interactive Grid Matching Mockup)
         ==================================================================== */}
      <section aria-label="Complete DSA Concept Atlas" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl sm:text-2xl font-display font-bold text-white tracking-tight">
            Complete DSA Concept Atlas
          </h2>
          <span className="text-xs text-slate-400">
            Select any pattern to jump into curated problems or visualizers
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CONCEPT_ATLAS_CARDS.map((card) => {
            const isCurrentModule =
              card.targetModule && card.targetModule === activeModule.id;
            return (
              <button
                key={card.index}
                type="button"
                onClick={() => {
                  if (card.targetModule && card.targetModule !== activeModule.id) {
                    handleSelectModule(card.targetModule);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  } else if (onPracticeCategory) {
                    onPracticeCategory(card.practiceCategory);
                  } else if (card.targetModule) {
                    handleSelectModule(card.targetModule);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className={`group text-left rounded-[20px] p-5 border transition-all cursor-pointer space-y-4 ${
                  isCurrentModule
                    ? 'bg-[#12101f] border-violet-400/40 shadow-[0_0_24px_rgba(139,92,246,0.16)]'
                    : 'bg-[#0d0c14]/95 border-white/[0.08] hover:border-violet-400/40 hover:bg-[#131120]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.08] group-hover:border-violet-400/40 group-hover:bg-violet-500/10 flex items-center justify-center transition-colors">
                    {card.icon}
                  </span>
                  <span className="font-mono text-xs text-slate-500 group-hover:text-violet-300 tabular-nums transition-colors">
                    {card.index}
                  </span>
                </div>

                <div className="space-y-1">
                  <h3 className="font-display font-semibold text-base text-white group-hover:text-violet-100 transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {card.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Open Full Template in Terminal Footer Strip */}
      {onOpenInTerminal && (
        <div className="rounded-2xl bg-[#0d0c14]/95 border border-white/[0.08] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs text-slate-300">
            <Code2 className="w-4 h-4 text-violet-400 shrink-0" />
            <span>
              Want to experiment with{' '}
              <span className="text-white font-medium">{activeTopic.title}</span>{' '}
              in the live multi-language compiler?
            </span>
          </div>
          <button
            type="button"
            onClick={handleSendToTerminal}
            className="px-4 py-1.5 rounded-full bg-white/[0.04] hover:bg-violet-500/18 border border-white/[0.1] hover:border-violet-400/45 text-xs font-medium text-violet-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <TerminalIcon className="w-3.5 h-3.5" />
            <span>Open Template in Terminal</span>
          </button>
        </div>
      )}
    </div>
  );
};
