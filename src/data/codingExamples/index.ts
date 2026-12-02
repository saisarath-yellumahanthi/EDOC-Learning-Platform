import type { TerminalLanguageKey } from '../../utils/dsaAndTerminalLogic';
import type { CurriculumLanguageId } from '../curriculum';

export type CodingExampleLanguageId =
  | 'c'
  | 'cpp'
  | 'java'
  | 'python'
  | 'html'
  | 'css'
  | 'javascript'
  | 'sql';

export type CodingExampleDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface CodingExampleItem {
  id: string;
  title: string;
  difficulty: CodingExampleDifficulty;
  explanation: string;
  code: string;
  expectedOutput: string;
}

export interface CodingExampleSubtopic {
  id: string;
  title: string;
  examples: CodingExampleItem[];
}

export interface CodingExampleTopic {
  id: string;
  title: string;
  description?: string;
  subtopics: CodingExampleSubtopic[];
}

export interface CodingExampleLanguageDataset {
  language: CodingExampleLanguageId;
  topics: CodingExampleTopic[];
}

export interface CodingExampleLanguageMeta {
  id: CodingExampleLanguageId;
  label: string;
  filename: string;
  terminalLang: TerminalLanguageKey;
  curriculumLang: CurriculumLanguageId;
  runCommand: string;
  sampleTopics: string[];
}

export const CODING_EXAMPLE_LANGUAGES: readonly CodingExampleLanguageMeta[] = [
  {
    id: 'c',
    label: 'C',
    filename: 'main.c',
    terminalLang: 'c',
    curriculumLang: 'c',
    runCommand: 'gcc main.c -o main && ./main',
    sampleTopics: ['Pointers & Memory', 'Control Flow', 'Structs & File I/O'],
  },
  {
    id: 'cpp',
    label: 'C++',
    filename: 'main.cpp',
    terminalLang: 'cpp',
    curriculumLang: 'cpp',
    runCommand: 'g++ -std=c++20 main.cpp -o main && ./main',
    sampleTopics: ['STL Containers', 'Classes & Templates', 'Algorithms'],
  },
  {
    id: 'java',
    label: 'Java',
    filename: 'Main.java',
    terminalLang: 'java',
    curriculumLang: 'java',
    runCommand: 'javac Main.java && java Main',
    sampleTopics: ['OOP & Interfaces', 'Collections Framework', 'Streams & Lambdas'],
  },
  {
    id: 'python',
    label: 'Python',
    filename: 'main.py',
    terminalLang: 'python',
    curriculumLang: 'python',
    runCommand: 'python3 main.py',
    sampleTopics: ['Lists & Dictionaries', 'Functions & Recursion', 'Comprehensions'],
  },
  {
    id: 'html',
    label: 'HTML',
    filename: 'index.html',
    terminalLang: 'web',
    curriculumLang: 'html',
    runCommand: 'preview index.html',
    sampleTopics: ['Semantic Layout', 'Forms & Inputs', 'Accessible Tables'],
  },
  {
    id: 'css',
    label: 'CSS',
    filename: 'index.html',
    terminalLang: 'web',
    curriculumLang: 'css',
    runCommand: 'preview index.html',
    sampleTopics: ['Flexbox & Grid', 'Responsive Breakpoints', 'Transitions'],
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    filename: 'index.html',
    terminalLang: 'web',
    curriculumLang: 'javascript',
    runCommand: 'preview index.html',
    sampleTopics: ['Closures & Scope', 'Async / Promises', 'DOM Manipulation'],
  },
  {
    id: 'sql',
    label: 'SQL',
    filename: 'query.sql',
    terminalLang: 'sql',
    curriculumLang: 'sql',
    runCommand: 'sqlite3 edoc.db < query.sql',
    sampleTopics: ['Joins & Aggregations', 'Subqueries & CTEs', 'Window Functions'],
  },
] as const;

/**
 * JSON-ready registry keyed by language ID.
 * Import future language JSON files (e.g. `./python.json`) and assign their
 * `topics` array here to automatically activate the full browsable view.
 */
export const CODING_EXAMPLES_BY_LANGUAGE: Record<
  CodingExampleLanguageId,
  CodingExampleLanguageDataset
> = {
  c: { language: 'c', topics: [] },
  cpp: { language: 'cpp', topics: [] },
  java: { language: 'java', topics: [] },
  python: { language: 'python', topics: [] },
  html: { language: 'html', topics: [] },
  css: { language: 'css', topics: [] },
  javascript: { language: 'javascript', topics: [] },
  sql: { language: 'sql', topics: [] },
};

export function getCodingExampleLanguageMeta(
  language: CodingExampleLanguageId
): CodingExampleLanguageMeta {
  return (
    CODING_EXAMPLE_LANGUAGES.find((item) => item.id === language) ??
    CODING_EXAMPLE_LANGUAGES[3]
  );
}

export function getCodingExamplesDataset(
  language: CodingExampleLanguageId
): CodingExampleLanguageDataset {
  const dataset = CODING_EXAMPLES_BY_LANGUAGE[language];
  if (!dataset || !Array.isArray(dataset.topics)) {
    return { language, topics: [] };
  }
  return dataset;
}

export function countLanguageExamples(
  language: CodingExampleLanguageId
): number {
  const dataset = getCodingExamplesDataset(language);
  let total = 0;
  for (const topic of dataset.topics) {
    if (!Array.isArray(topic.subtopics)) continue;
    for (const subtopic of topic.subtopics) {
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
