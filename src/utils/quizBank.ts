import cQuizRaw from '../data/quizzes/c.json';
import cppQuizRaw from '../data/quizzes/cpp.json';
import javaQuizRaw from '../data/quizzes/java.json';
import pythonQuizRaw from '../data/quizzes/python.json';
import javascriptQuizRaw from '../data/quizzes/javascript.json';
import sqlQuizRaw from '../data/quizzes/sql.json';
import htmlQuizRaw from '../data/quizzes/html.json';
import cssQuizRaw from '../data/quizzes/css.json';
import { XP_REWARDS } from './xpRewards';

export type QuizDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface RawQuizOptionsMap {
  A?: string;
  B?: string;
  C?: string;
  D?: string;
  [key: string]: string | undefined;
}

export interface RawQuizQuestionRecord {
  id?: number | string;
  question_number?: number;
  question?: string;
  question_text?: string;
  options?: RawQuizOptionsMap | string[];
  correct_option?: string;
  correct_answer?: string;
  answer?: string;
  difficulty?: string;
  explanation?: string;
  hint?: string;
  code?: string;
  code_snippet?: string;
  snippet?: string;
}

export interface RawQuizSubtopicRecord {
  id?: string;
  subtopic_id?: string;
  title?: string;
  subtopic_title?: string;
  questions?: RawQuizQuestionRecord[];
}

export interface RawQuizUnitRecord {
  unit?: string;
  unit_number?: string;
  title?: string;
  unit_title?: string;
  subtopics?: RawQuizSubtopicRecord[];
}

export interface RawQuizCurriculumFile {
  title?: string;
  subtitle?: string;
  subject?: string;
  curriculum_level?: string;
  metadata?: Record<string, unknown>;
  units?: RawQuizUnitRecord[];
}

export interface QuizBankQuestion {
  id: string;
  questionNumber: number;
  question: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  correctOptionLetter: string;
  difficulty: QuizDifficulty;
  topicId: string;
  topicTitle: string;
  unitLabel: string;
  explanation?: string;
  hint?: string;
}

export interface QuizBankTopic {
  id: string;
  subtopicCode: string;
  title: string;
  unitOrModule: string;
  questions: QuizBankQuestion[];
}

export interface QuizBankTrack {
  id: string;
  name: string;
  shortLabel: string;
  compactLabel: string;
  title: string;
  totalQuestions: number;
  topics: QuizBankTopic[];
  allQuestions: QuizBankQuestion[];
}

export interface QuizTopicFilterPill {
  id: string;
  title: string;
  count: number;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function stripLeadingOptionPrefix(opt: string): string {
  return opt.replace(/^[A-D][).:\-\s]+\s*/i, '').trim();
}

function normalizeOptions(
  rawOptions: RawQuizOptionsMap | string[] | undefined
): string[] {
  if (Array.isArray(rawOptions)) {
    return rawOptions
      .slice(0, 4)
      .map((item) => stripLeadingOptionPrefix(String(item ?? '')));
  }

  if (rawOptions && typeof rawOptions === 'object') {
    const letters = OPTION_LETTERS.filter(
      (letter) => rawOptions[letter] !== undefined && rawOptions[letter] !== null
    );
    if (letters.length >= 2) {
      return letters.map((letter) => String(rawOptions[letter] ?? '').trim());
    }
  }

  return [];
}

function parseOptionLetterToIndex(
  letter: string | undefined,
  optionCount: number
): number | null {
  if (!letter) return null;
  const trimmed = letter.trim().toUpperCase();
  if (/^[A-D]$/.test(trimmed)) {
    const idx = trimmed.charCodeAt(0) - 65;
    if (idx >= 0 && idx < optionCount) {
      return idx;
    }
  }
  return null;
}

function resolveCorrectIndex(
  rawQ: RawQuizQuestionRecord,
  options: string[]
): number {
  const fromCorrectOption = parseOptionLetterToIndex(
    rawQ.correct_option,
    options.length
  );
  if (fromCorrectOption !== null) return fromCorrectOption;

  const fromCorrectAnswerLetter = parseOptionLetterToIndex(
    rawQ.correct_answer,
    options.length
  );
  if (fromCorrectAnswerLetter !== null) return fromCorrectAnswerLetter;

  const fromAnswerLetter = parseOptionLetterToIndex(
    rawQ.answer,
    options.length
  );
  if (fromAnswerLetter !== null) return fromAnswerLetter;

  if (typeof rawQ.correct_answer === 'string' && rawQ.correct_answer.trim()) {
    const needle = rawQ.correct_answer.trim().toLowerCase();
    const matchedIdx = options.findIndex(
      (opt) => opt.trim().toLowerCase() === needle
    );
    if (matchedIdx !== -1) return matchedIdx;
  }

  return 0;
}

function resolveQuestionDifficulty(
  rawDifficulty: string | undefined,
  unitIndex: number
): QuizDifficulty {
  const normalized = (rawDifficulty || '').trim().toLowerCase();
  if (normalized === 'easy') return 'Easy';
  if (normalized === 'medium') return 'Medium';
  if (normalized === 'hard') return 'Hard';

  // Syllabus unit progression fallback when raw JSON omits explicit per-question difficulty:
  // Units I-II -> Easy (foundations), Units III-IV -> Medium (core/intermediate), Unit V+ -> Hard (advanced)
  if (unitIndex <= 1) return 'Easy';
  if (unitIndex <= 3) return 'Medium';
  return 'Hard';
}

function normalizeOptionalText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

interface QuizDatasetEntry {
  id: string;
  name: string;
  shortLabel: string;
  compactLabel: string;
  raw: RawQuizCurriculumFile;
}

const RAW_QUIZ_DATASETS: QuizDatasetEntry[] = [
  {
    id: 'c',
    name: 'C Language',
    shortLabel: 'C',
    compactLabel: 'C',
    raw: cQuizRaw as RawQuizCurriculumFile,
  },
  {
    id: 'cpp',
    name: 'C++',
    shortLabel: 'C++',
    compactLabel: 'C++',
    raw: cppQuizRaw as RawQuizCurriculumFile,
  },
  {
    id: 'java',
    name: 'Java',
    shortLabel: 'Java',
    compactLabel: 'Java',
    raw: javaQuizRaw as RawQuizCurriculumFile,
  },
  {
    id: 'python',
    name: 'Python',
    shortLabel: 'Python',
    compactLabel: 'Python',
    raw: pythonQuizRaw as RawQuizCurriculumFile,
  },
  {
    id: 'javascript',
    name: 'JavaScript',
    shortLabel: 'JavaScript',
    compactLabel: 'JS',
    raw: javascriptQuizRaw as RawQuizCurriculumFile,
  },
  {
    id: 'sql',
    name: 'SQL',
    shortLabel: 'SQL',
    compactLabel: 'SQL',
    raw: sqlQuizRaw as RawQuizCurriculumFile,
  },
  {
    id: 'html',
    name: 'HTML5',
    shortLabel: 'HTML5',
    compactLabel: 'HTML',
    raw: htmlQuizRaw as RawQuizCurriculumFile,
  },
  {
    id: 'css',
    name: 'CSS3',
    shortLabel: 'CSS3',
    compactLabel: 'CSS',
    raw: cssQuizRaw as RawQuizCurriculumFile,
  },
];

function buildTrackFromJson(entry: QuizDatasetEntry): QuizBankTrack {
  const topics: QuizBankTopic[] = [];
  const allQuestions: QuizBankQuestion[] = [];
  const units = Array.isArray(entry.raw?.units) ? entry.raw.units : [];
  let runningQuestionNum = 0;

  units.forEach((unit, unitIdx) => {
    const unitCode = String(
      unit.unit || unit.unit_number || `UNIT-${unitIdx + 1}`
    ).trim();
    const unitTitle = String(
      unit.title || unit.unit_title || unitCode
    ).trim();
    const unitLabel = `${unitCode}: ${unitTitle}`;
    const subtopics = Array.isArray(unit.subtopics) ? unit.subtopics : [];

    subtopics.forEach((sub, subIdx) => {
      const subCode = String(
        sub.id || sub.subtopic_id || `${unitIdx + 1}.${subIdx + 1}`
      ).trim();
      const topicTitle = String(
        sub.title || sub.subtopic_title || `Topic ${subCode}`
      ).trim();
      const topicId = `${entry.id}-topic-${subCode.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
      const rawQuestions = Array.isArray(sub.questions) ? sub.questions : [];
      const topicQuestions: QuizBankQuestion[] = [];

      rawQuestions.forEach((rawQ, qIdx) => {
        const questionText = String(
          rawQ.question ?? rawQ.question_text ?? ''
        ).trim();
        const options = normalizeOptions(rawQ.options);
        if (!questionText || options.length < 2) return;

        runningQuestionNum += 1;
        const correctIndex = resolveCorrectIndex(rawQ, options);
        const correctOptionLetter =
          OPTION_LETTERS[correctIndex] || String.fromCharCode(65 + correctIndex);
        const difficulty = resolveQuestionDifficulty(rawQ.difficulty, unitIdx);
        const rawCode = rawQ.code ?? rawQ.code_snippet ?? rawQ.snippet;

        const normalizedQuestion: QuizBankQuestion = {
          id: `${entry.id}-${subCode}-q${rawQ.id ?? rawQ.question_number ?? qIdx + 1}`,
          questionNumber:
            typeof rawQ.question_number === 'number'
              ? rawQ.question_number
              : typeof rawQ.id === 'number'
              ? rawQ.id
              : runningQuestionNum,
          question: questionText,
          codeSnippet: normalizeOptionalText(rawCode),
          options,
          correctIndex,
          correctOptionLetter,
          difficulty,
          topicId,
          topicTitle,
          unitLabel,
          explanation: normalizeOptionalText(rawQ.explanation),
          hint: normalizeOptionalText(rawQ.hint),
        };

        topicQuestions.push(normalizedQuestion);
        allQuestions.push(normalizedQuestion);
      });

      if (topicQuestions.length > 0) {
        topics.push({
          id: topicId,
          subtopicCode: subCode,
          title: topicTitle,
          unitOrModule: unitLabel,
          questions: topicQuestions,
        });
      }
    });
  });

  return {
    id: entry.id,
    name: entry.name,
    shortLabel: entry.shortLabel,
    compactLabel: entry.compactLabel,
    title: String(entry.raw?.title || `${entry.name} Quiz Bank`),
    totalQuestions: allQuestions.length,
    topics,
    allQuestions,
  };
}

export const QUIZ_BANK_TRACKS: QuizBankTrack[] = RAW_QUIZ_DATASETS.map(
  buildTrackFromJson
);

export function getQuizTrackById(trackId: string): QuizBankTrack {
  const needle = (trackId || '').trim().toLowerCase();
  return (
    QUIZ_BANK_TRACKS.find((t) => t.id.toLowerCase() === needle) ||
    QUIZ_BANK_TRACKS[0]
  );
}

export function filterQuizQuestionsByDifficulty(
  track: QuizBankTrack,
  difficulty: string
): QuizBankQuestion[] {
  const needle = (difficulty || '').trim().toLowerCase();
  if (!needle || needle === 'all') {
    return track.allQuestions;
  }
  return track.allQuestions.filter(
    (q) => q.difficulty.toLowerCase() === needle
  );
}

export function getUniqueTopicsForQuestions(
  questions: QuizBankQuestion[]
): QuizTopicFilterPill[] {
  const topicMap = new Map<string, QuizTopicFilterPill>();
  for (const q of questions) {
    const existing = topicMap.get(q.topicId);
    if (existing) {
      existing.count += 1;
    } else {
      topicMap.set(q.topicId, {
        id: q.topicId,
        title: q.topicTitle,
        count: 1,
      });
    }
  }
  return Array.from(topicMap.values());
}

export function getQuizQuestionsForTopic(
  trackId: string,
  topicId: string
): { track: QuizBankTrack; topic: QuizBankTopic; questions: QuizBankQuestion[] } {
  const track = getQuizTrackById(trackId);
  const topic =
    track.topics.find((t) => t.id === topicId) || track.topics[0];
  return {
    track,
    topic,
    questions: topic ? topic.questions : [],
  };
}

export interface QuizScoreBreakdown {
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  accuracyPercent: number;
  xpEarned: number;
  gradeLabel: string;
}

export function calculateQuizScoreBreakdown(
  questions: QuizBankQuestion[],
  userAnswers: Record<string | number, number>
): QuizScoreBreakdown {
  const totalQuestions = questions.length;
  let answeredCount = 0;
  let correctCount = 0;

  questions.forEach((q, idx) => {
    const chosen =
      userAnswers[q.id] !== undefined ? userAnswers[q.id] : userAnswers[idx];
    if (chosen !== undefined) {
      answeredCount += 1;
      if (chosen === q.correctIndex) {
        correctCount += 1;
      }
    }
  });

  const incorrectCount = answeredCount - correctCount;
  const unansweredCount = totalQuestions - answeredCount;
  const accuracyPercent =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const xpEarned = correctCount * XP_REWARDS.QUIZ_CORRECT;

  let gradeLabel = 'Needs Review';
  if (accuracyPercent >= 80) gradeLabel = 'Mastered · Distinction';
  else if (accuracyPercent >= 60) gradeLabel = 'Proficient';

  return {
    totalQuestions,
    answeredCount,
    correctCount,
    incorrectCount,
    unansweredCount,
    accuracyPercent,
    xpEarned,
    gradeLabel,
  };
}
