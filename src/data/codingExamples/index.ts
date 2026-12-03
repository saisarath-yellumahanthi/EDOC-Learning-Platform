import type { TerminalLanguageKey } from '../../utils/dsaAndTerminalLogic';
import type { CurriculumLanguageId } from '../curriculum';
import cRaw from './c.json';
import cppRaw from './cpp.json';
import javaRaw from './java.json';
import pythonRaw from './python.json';
import htmlRaw from './html.json';
import cssRaw from './css.json';
import javascriptRaw from './javascript.json';
import sqlRaw from './sql.json';

export type CodingExampleLanguageId =
  | 'c'
  | 'cpp'
  | 'java'
  | 'python'
  | 'html'
  | 'css'
  | 'javascript'
  | 'sql';

/**
 * Raw JSON schema matching the unit-wise coding examples repository structure.
 * Optional fields are intentionally permissive so languages without difficulty,
 * expected_output, key_takeaway, or summary fields load cleanly without errors.
 */
export interface RawCodingExamplesSummary {
  total_units?: number;
  total_subtopics?: number;
  total_examples?: number;
}

export interface RawCodingExampleItem {
  example_number?: number;
  id?: string;
  difficulty?: string;
  title?: string;
  problem_statement?: string;
  explanation?: string;
  code?: string;
  expected_output?: string;
  expectedOutput?: string;
  key_takeaway?: string;
  keyTakeaway?: string;
}

export interface RawCodingExampleSubtopic {
  subtopic_id?: string;
  id?: string;
  title?: string;
  examples?: RawCodingExampleItem[];
}

export interface RawCodingExampleUnit {
  unit?: string;
  id?: string;
  title?: string;
  description?: string;
  subtopics?: RawCodingExampleSubtopic[];
}

export interface RawCodingExamplesFile {
  repository?: string;
  title?: string;
  description?: string;
  standard?: string;
  summary?: RawCodingExamplesSummary;
  units?: RawCodingExampleUnit[];
  topics?: RawCodingExampleUnit[];
}

/**
 * Normalized internal types consumed by the Coding Examples UI.
 */
export interface CodingExampleItem {
  id: string;
  exampleNumber?: number;
  difficulty?: string;
  title: string;
  problemStatement?: string;
  code: string;
  expectedOutput?: string;
  keyTakeaway?: string;
}

export interface CodingExampleSubtopic {
  id: string;
  subtopicId?: string;
  title: string;
  examples: CodingExampleItem[];
}

export interface CodingExampleUnit {
  id: string;
  unitLabel?: string;
  title: string;
  description?: string;
  subtopics: CodingExampleSubtopic[];
}

export interface CodingExampleLanguageDataset {
  language: CodingExampleLanguageId;
  repository?: string;
  title?: string;
  description?: string;
  standard?: string;
  units: CodingExampleUnit[];
}

export interface CodingExampleLanguageMeta {
  id: CodingExampleLanguageId;
  label: string;
  filename: string;
  terminalLang: TerminalLanguageKey;
  curriculumLang: CurriculumLanguageId;
  runCommand: string;
}

export interface CodingExamplesStats {
  totalLanguages: number;
  populatedLanguagesCount: number;
  totalUnits: number;
  totalSubtopics: number;
  totalExamples: number;
  hasAnyExamples: boolean;
}

export const CODING_EXAMPLE_LANGUAGES: readonly CodingExampleLanguageMeta[] = [
  {
    id: 'c',
    label: 'C',
    filename: 'main.c',
    terminalLang: 'c',
    curriculumLang: 'c',
    runCommand: 'gcc main.c -o main && ./main',
  },
  {
    id: 'cpp',
    label: 'C++',
    filename: 'main.cpp',
    terminalLang: 'cpp',
    curriculumLang: 'cpp',
    runCommand: 'g++ -std=c++20 main.cpp -o main && ./main',
  },
  {
    id: 'java',
    label: 'Java',
    filename: 'Main.java',
    terminalLang: 'java',
    curriculumLang: 'java',
    runCommand: 'javac Main.java && java Main',
  },
  {
    id: 'python',
    label: 'Python',
    filename: 'main.py',
    terminalLang: 'python',
    curriculumLang: 'python',
    runCommand: 'python3 main.py',
  },
  {
    id: 'html',
    label: 'HTML',
    filename: 'index.html',
    terminalLang: 'web',
    curriculumLang: 'html',
    runCommand: 'preview index.html',
  },
  {
    id: 'css',
    label: 'CSS',
    filename: 'index.html',
    terminalLang: 'web',
    curriculumLang: 'css',
    runCommand: 'preview index.html',
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    filename: 'index.html',
    terminalLang: 'web',
    curriculumLang: 'javascript',
    runCommand: 'preview index.html',
  },
  {
    id: 'sql',
    label: 'SQL',
    filename: 'query.sql',
    terminalLang: 'sql',
    curriculumLang: 'sql',
    runCommand: 'sqlite3 edoc.db < query.sql',
  },
] as const;

function asNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function asCodeString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value.trim().length > 0 ? value : undefined;
}

function normalizeCodingExamplesFile(
  language: CodingExampleLanguageId,
  rawInput: unknown
): CodingExampleLanguageDataset {
  const raw =
    rawInput && typeof rawInput === 'object'
      ? (rawInput as RawCodingExamplesFile)
      : {};

  const rawUnits = Array.isArray(raw.units)
    ? raw.units
    : Array.isArray(raw.topics)
      ? raw.topics
      : [];

  const units: CodingExampleUnit[] = [];

  rawUnits.forEach((rawUnit, unitIdx) => {
    if (!rawUnit || typeof rawUnit !== 'object') return;
    const rawSubtopics = Array.isArray(rawUnit.subtopics)
      ? rawUnit.subtopics
      : [];

    const unitLabel = asNonEmptyString(rawUnit.unit);
    const unitTitle =
      asNonEmptyString(rawUnit.title) ?? unitLabel ?? `Unit ${unitIdx + 1}`;
    const unitId =
      asNonEmptyString(rawUnit.id) ??
      `${language}-unit-${unitIdx + 1}-${unitLabel ?? 'section'}`;

    const subtopics: CodingExampleSubtopic[] = [];

    rawSubtopics.forEach((rawSub, subIdx) => {
      if (!rawSub || typeof rawSub !== 'object') return;
      const rawExamples = Array.isArray(rawSub.examples) ? rawSub.examples : [];

      const subtopicCode = asNonEmptyString(rawSub.subtopic_id);
      const subtopicTitle =
        asNonEmptyString(rawSub.title) ??
        subtopicCode ??
        `Subtopic ${unitIdx + 1}.${subIdx + 1}`;
      const subtopicId =
        asNonEmptyString(rawSub.id) ??
        `${unitId}-sub-${subtopicCode ?? subIdx + 1}`;

      const examples: CodingExampleItem[] = [];

      rawExamples.forEach((rawEx, exIdx) => {
        if (!rawEx || typeof rawEx !== 'object') return;
        const code = asCodeString(rawEx.code);
        if (!code) return;

        const exampleNumber =
          typeof rawEx.example_number === 'number' &&
          Number.isFinite(rawEx.example_number)
            ? rawEx.example_number
            : undefined;

        const title =
          asNonEmptyString(rawEx.title) ??
          `Example ${exampleNumber ?? exIdx + 1}`;

        const id =
          asNonEmptyString(rawEx.id) ??
          `${subtopicId}-ex-${exampleNumber ?? exIdx + 1}`;

        const problemStatement =
          asNonEmptyString(rawEx.problem_statement) ??
          asNonEmptyString(rawEx.explanation);

        const expectedOutput =
          asCodeString(rawEx.expected_output) ??
          asCodeString(rawEx.expectedOutput);

        const keyTakeaway =
          asNonEmptyString(rawEx.key_takeaway) ??
          asNonEmptyString(rawEx.keyTakeaway);

        const difficulty = asNonEmptyString(rawEx.difficulty);

        examples.push({
          id,
          exampleNumber,
          difficulty,
          title,
          problemStatement,
          code,
          expectedOutput,
          keyTakeaway,
        });
      });

      if (examples.length > 0) {
        subtopics.push({
          id: subtopicId,
          subtopicId: subtopicCode,
          title: subtopicTitle,
          examples,
        });
      }
    });

    if (subtopics.length > 0) {
      units.push({
        id: unitId,
        unitLabel,
        title: unitTitle,
        description: asNonEmptyString(rawUnit.description),
        subtopics,
      });
    }
  });

  return {
    language,
    repository: asNonEmptyString(raw.repository),
    title: asNonEmptyString(raw.title),
    description: asNonEmptyString(raw.description),
    standard: asNonEmptyString(raw.standard),
    units,
  };
}

/**
 * Statically imported, normalized coding examples registry keyed by language ID.
 * Replacing any stub JSON file with populated `units` data automatically
 * switches that language from the Coming Soon view to the full live explorer.
 */
export const CODING_EXAMPLES_BY_LANGUAGE: Record<
  CodingExampleLanguageId,
  CodingExampleLanguageDataset
> = {
  c: normalizeCodingExamplesFile('c', cRaw),
  cpp: normalizeCodingExamplesFile('cpp', cppRaw),
  java: normalizeCodingExamplesFile('java', javaRaw),
  python: normalizeCodingExamplesFile('python', pythonRaw),
  html: normalizeCodingExamplesFile('html', htmlRaw),
  css: normalizeCodingExamplesFile('css', cssRaw),
  javascript: normalizeCodingExamplesFile('javascript', javascriptRaw),
  sql: normalizeCodingExamplesFile('sql', sqlRaw),
};

export function getCodingExampleLanguageMeta(
  language: CodingExampleLanguageId
): CodingExampleLanguageMeta {
  return (
    CODING_EXAMPLE_LANGUAGES.find((item) => item.id === language) ??
    CODING_EXAMPLE_LANGUAGES[0]
  );
}

export function getCodingExamplesDataset(
  language: CodingExampleLanguageId
): CodingExampleLanguageDataset {
  const dataset = CODING_EXAMPLES_BY_LANGUAGE[language];
  if (!dataset || !Array.isArray(dataset.units)) {
    return { language, units: [] };
  }
  return dataset;
}

export function countLanguageExamples(
  language: CodingExampleLanguageId
): number {
  const dataset = getCodingExamplesDataset(language);
  let total = 0;
  for (const unit of dataset.units) {
    if (!Array.isArray(unit.subtopics)) continue;
    for (const subtopic of unit.subtopics) {
      if (Array.isArray(subtopic.examples)) {
        total += subtopic.examples.length;
      }
    }
  }
  return total;
}

export function hasCodingExamples(language: CodingExampleLanguageId): boolean {
  return countLanguageExamples(language) > 0;
}

export function getCodingExamplesStats(): CodingExamplesStats {
  let populatedLanguagesCount = 0;
  let totalUnits = 0;
  let totalSubtopics = 0;
  let totalExamples = 0;

  for (const lang of CODING_EXAMPLE_LANGUAGES) {
    const dataset = getCodingExamplesDataset(lang.id);
    let langExamples = 0;
    for (const unit of dataset.units) {
      totalUnits += 1;
      for (const subtopic of unit.subtopics) {
        totalSubtopics += 1;
        langExamples += subtopic.examples.length;
      }
    }
    if (langExamples > 0) {
      populatedLanguagesCount += 1;
      totalExamples += langExamples;
    }
  }

  return {
    totalLanguages: CODING_EXAMPLE_LANGUAGES.length,
    populatedLanguagesCount,
    totalUnits,
    totalSubtopics,
    totalExamples,
    hasAnyExamples: totalExamples > 0,
  };
}
