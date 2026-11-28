export type CurriculumLanguageId =
  | 'c'
  | 'cpp'
  | 'java'
  | 'python'
  | 'html'
  | 'css'
  | 'javascript'
  | 'sql';

export type CurriculumCategory = 'languages' | 'webdev' | 'sql';

export interface CurriculumLanguageMeta {
  id: CurriculumLanguageId;
  name: string;
  shortName: string;
  fileName: string;
  fileExtension: string;
  defaultFilename: string;
  compilerTag: string;
  category: CurriculumCategory;
  terminalLanguage: string;
  description: string;
  starterSnippet: string;
}

export interface CurriculumCallout {
  title?: string;
  body: string;
  variant?: 'concept' | 'warning' | 'tip';
}

export interface CurriculumCodeBlock {
  title?: string;
  code: string;
  language?: string;
  output?: string;
}

export interface CurriculumSubtopic {
  title: string;
  explanation?: string;
  points?: string[];
  code_example?: string;
}

export interface CurriculumTopic {
  topic_number: number;
  title: string;
  section?: string;
  explanation: string;
  points?: string[];
  table?: Record<string, string>[];
  code_example?: string;
  code_examples?: CurriculumCodeBlock[];
  expected_output?: string;
  key_concepts?: string[];
  common_mistakes?: string[];
  callout?: string | CurriculumCallout;
  notes?: string | string[];
  subtopics?: CurriculumSubtopic[];
}

export interface CurriculumUnit {
  unit_number: string;
  unit_title: string;
  description?: string;
  topics: CurriculumTopic[];
}

export interface CurriculumCourse {
  title: string;
  description: string;
  units: CurriculumUnit[];
}

export type CurriculumLoadResult =
  | {
      status: 'ready';
      meta: CurriculumLanguageMeta;
      course: CurriculumCourse;
    }
  | {
      status: 'coming-soon';
      meta: CurriculumLanguageMeta;
    };

export const CURRICULUM_LANGUAGES: Record<
  CurriculumLanguageId,
  CurriculumLanguageMeta
> = {
  c: {
    id: 'c',
    name: 'C Programming',
    shortName: 'C',
    fileName: 'c.json',
    fileExtension: '.c',
    defaultFilename: 'main.c',
    compilerTag: 'GCC · ISO C11/C17',
    category: 'languages',
    terminalLanguage: 'c',
    description:
      'Low-level systems fundamentals, memory layout, pointers, structures, file I/O, and preprocessor mechanics.',
    starterSnippet: `#include <stdio.h>\n\nint main(void) {\n    printf("Hello from EDOC C Runtime!\\n");\n    return 0;\n}`,
  },
  cpp: {
    id: 'cpp',
    name: 'C++',
    shortName: 'C++',
    fileName: 'cpp_syllabus_guide.json',
    fileExtension: '.cpp',
    defaultFilename: 'main.cpp',
    compilerTag: 'G++ · ISO C++20',
    category: 'languages',
    terminalLanguage: 'cpp',
    description:
      'Object-oriented systems design, templates, RAII memory safety, and Standard Template Library internals.',
    starterSnippet: `#include <iostream>\n\nint main() {\n    std::cout << "Hello from EDOC C++20 Runtime!" << std::endl;\n    return 0;\n}`,
  },
  java: {
    id: 'java',
    name: 'Java',
    shortName: 'Java',
    fileName: 'java_syllabus_guide.json',
    fileExtension: '.java',
    defaultFilename: 'Main.java',
    compilerTag: 'OpenJDK 21 · JVM',
    category: 'languages',
    terminalLanguage: 'java',
    description:
      'JVM architecture, strong OOP patterns, generics, Collections Framework, and structured concurrency.',
    starterSnippet: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello from EDOC Java Runtime!");\n    }\n}`,
  },
  python: {
    id: 'python',
    name: 'Python',
    shortName: 'Python',
    fileName: 'python_programming_guide.json',
    fileExtension: '.py',
    defaultFilename: 'main.py',
    compilerTag: 'Python 3 · Pyodide',
    category: 'languages',
    terminalLanguage: 'python',
    description:
      'Idiomatic Python 3 data model, comprehensions, generators, functional patterns, and algorithmic fluency.',
    starterSnippet: `def main():\n    print("Hello from EDOC Python 3 Runtime!")\n\nif __name__ == "__main__":\n    main()`,
  },
  html: {
    id: 'html',
    name: 'HTML5',
    shortName: 'HTML',
    fileName: 'html5_syllabus_guide.json',
    fileExtension: '.html',
    defaultFilename: 'index.html',
    compilerTag: 'WHATWG HTML5 · DOM',
    category: 'webdev',
    terminalLanguage: 'html',
    description:
      'Semantic document architecture, accessible landmarks, forms, tables, and browser DOM parsing.',
    starterSnippet: `<!doctype html>\n<html lang="en">\n  <body>\n    <h1>Hello from EDOC HTML5!</h1>\n  </body>\n</html>`,
  },
  css: {
    id: 'css',
    name: 'CSS3',
    shortName: 'CSS',
    fileName: 'css_mastery_notes.json',
    fileExtension: '.css',
    defaultFilename: 'styles.css',
    compilerTag: 'CSS3 · Grid & Flexbox',
    category: 'webdev',
    terminalLanguage: 'css',
    description:
      'Cascade specificity, box model geometry, Flexbox & CSS Grid layouts, custom properties, and responsive rules.',
    starterSnippet: `/* EDOC CSS3 Starter */\nbody {\n  font-family: system-ui, sans-serif;\n  background: #060911;\n  color: #f8fafc;\n}`,
  },
  javascript: {
    id: 'javascript',
    name: 'JavaScript',
    shortName: 'JavaScript',
    fileName: 'javascript_fundamentals_guide.json',
    fileExtension: '.js',
    defaultFilename: 'script.js',
    compilerTag: 'ECMAScript · ES2023',
    category: 'webdev',
    terminalLanguage: 'javascript',
    description:
      'Closures, prototypes, the event loop, async/await concurrency, and modern browser DOM programming.',
    starterSnippet: `const greet = (name) => \`Hello from EDOC JavaScript, \${name}!\`;\nconsole.log(greet('Learner'));`,
  },
  sql: {
    id: 'sql',
    name: 'SQL',
    shortName: 'SQL',
    fileName: 'sql_fundamentals_handbook.json',
    fileExtension: '.sql',
    defaultFilename: 'query.sql',
    compilerTag: 'ANSI SQL · SQLite WASM',
    category: 'sql',
    terminalLanguage: 'sql',
    description:
      'Relational algebra, schema design, DDL/DML statements, multi-table joins, aggregations, and ACID transactions.',
    starterSnippet: `SELECT id, name, major, xp\nFROM students\nORDER BY xp DESC;`,
  },
};

export const PROGRAMMING_LANGUAGE_IDS: CurriculumLanguageId[] = [
  'c',
  'cpp',
  'java',
  'python',
];

export const WEB_LANGUAGE_IDS: CurriculumLanguageId[] = [
  'html',
  'css',
  'javascript',
];

interface RawArrayCurriculumEntry {
  language?: string;
  module: string;
  topics: string | string[];
  explanation: string;
  code_example?: string | null;
  'code example'?: string | null;
  points?: string[];
  table?: Record<string, string>[];
  section?: string;
  expected_output?: string;
  key_concepts?: string[];
  common_mistakes?: string[];
  callout?: string | CurriculumCallout;
  notes?: string | string[];
}

interface RawModuleTopicEntry {
  id?: string | number;
  topic_number?: number;
  title?: string;
  topic?: string;
  section?: string;
  explanation: string;
  points?: string[];
  table?: Record<string, string>[];
  code_example?: string | null;
  'code example'?: string | null;
  expected_output?: string;
  key_concepts?: string[];
  common_mistakes?: string[];
  callout?: string | CurriculumCallout;
  notes?: string | string[];
}

interface RawModuleUnitEntry {
  unit_number?: string | number;
  module_name?: string;
  unit_title?: string;
  description?: string;
  topics: RawModuleTopicEntry[];
}

interface RawModuleObjectCurriculum {
  language?: string;
  title?: string;
  description?: string;
  module: RawModuleUnitEntry[];
}

interface CurriculumJsonModule {
  default?:
    | CurriculumCourse
    | RawArrayCurriculumEntry[]
    | RawModuleObjectCurriculum;
  title?: string;
  description?: string;
  units?: CurriculumUnit[];
  module?: RawModuleUnitEntry[];
  language?: string;
}

/**
 * Dynamic lazy-import registry for local curriculum JSON files.
 * Zero Supabase queries are sent for curriculum text; each language JSON
 * is code-split and fetched only when the learner opens that track.
 *
 * Add future language JSON files under src/data/curriculum/ and register
 * them below with the exact same dynamic import pattern.
 */
const CURRICULUM_LOADERS: Partial<
  Record<CurriculumLanguageId, () => Promise<CurriculumJsonModule>>
> = {
  c: () => import('./c.json') as Promise<CurriculumJsonModule>,
  cpp: () => import('./cpp_syllabus_guide.json') as Promise<CurriculumJsonModule>,
  java: () => import('./java_syllabus_guide.json') as Promise<CurriculumJsonModule>,
  python: () =>
    import('./python_programming_guide.json') as Promise<CurriculumJsonModule>,
  html: () =>
    import('./html5_syllabus_guide.json') as Promise<CurriculumJsonModule>,
  css: () =>
    import('./css_mastery_notes.json') as Promise<CurriculumJsonModule>,
  javascript: () =>
    import('./javascript_fundamentals_guide.json') as Promise<CurriculumJsonModule>,
  sql: () =>
    import('./sql_fundamentals_handbook.json') as Promise<CurriculumJsonModule>,
};

const curriculumMemoryCache = new Map<CurriculumLanguageId, CurriculumCourse>();

export function isCurriculumAvailable(langId: CurriculumLanguageId): boolean {
  return Boolean(CURRICULUM_LOADERS[langId]);
}

export function getAvailableCurriculumIds(): CurriculumLanguageId[] {
  return (Object.keys(CURRICULUM_LOADERS) as CurriculumLanguageId[]).filter(
    (id) => Boolean(CURRICULUM_LOADERS[id])
  );
}

export function getCurriculumMeta(
  langId: CurriculumLanguageId
): CurriculumLanguageMeta {
  return CURRICULUM_LANGUAGES[langId];
}

function parseModuleHeading(
  rawModule: string,
  fallbackIndex: number
): { unit_number: string; unit_title: string } {
  const cleaned = rawModule.trim().replace(/^\d+\.\s*/, '');
  const match = cleaned.match(/^Unit\s+([A-Za-z0-9]+)\s*[:.-]\s*(.+)$/i);
  if (match) {
    return {
      unit_number: match[1].trim(),
      unit_title: match[2].trim(),
    };
  }
  return {
    unit_number: String(fallbackIndex + 1),
    unit_title: cleaned,
  };
}

function normalizeCodeSnippet(raw?: string | null): string | undefined {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return undefined;
  }
  return raw;
}

function normalizeModuleObjectCurriculum(
  raw: RawModuleObjectCurriculum,
  meta: CurriculumLanguageMeta
): CurriculumCourse {
  const units: CurriculumUnit[] = raw.module.map((modUnit, uIdx) => {
    const parsedHeading = modUnit.module_name
      ? parseModuleHeading(modUnit.module_name, uIdx)
      : {
          unit_number:
            modUnit.unit_number !== undefined
              ? String(modUnit.unit_number)
              : String(uIdx + 1),
          unit_title: modUnit.unit_title ?? `Unit ${uIdx + 1}`,
        };

    const topics: CurriculumTopic[] = (modUnit.topics ?? []).map(
      (entry, tIdx) => {
        const topicNumber =
          typeof entry.topic_number === 'number'
            ? entry.topic_number
            : tIdx + 1;
        const rawTitle = entry.title ?? entry.topic ?? `Topic ${topicNumber}`;
        const prefixedTitle =
          entry.id !== undefined &&
          !rawTitle.startsWith(String(entry.id))
            ? `${entry.id} ${rawTitle}`
            : rawTitle;

        return {
          topic_number: topicNumber,
          title: prefixedTitle,
          section: entry.section,
          explanation: entry.explanation ?? '',
          points: entry.points,
          table: entry.table,
          code_example: normalizeCodeSnippet(
            entry.code_example ?? entry['code example']
          ),
          expected_output: entry.expected_output,
          key_concepts: entry.key_concepts,
          common_mistakes: entry.common_mistakes,
          callout: entry.callout,
          notes: entry.notes,
        };
      }
    );

    return {
      unit_number: parsedHeading.unit_number,
      unit_title: parsedHeading.unit_title,
      description: modUnit.description,
      topics,
    };
  });

  const languageName = raw.language || meta.name;
  return {
    title: raw.title || `${languageName} Mastery Notes & Reference Guide`,
    description: raw.description || meta.description,
    units,
  };
}

function normalizeArrayCurriculum(
  entries: RawArrayCurriculumEntry[],
  meta: CurriculumLanguageMeta
): CurriculumCourse {
  const unitsByModule = new Map<string, CurriculumUnit>();

  for (const entry of entries) {
    const moduleKey = entry.module || 'Unit 1';
    let unit = unitsByModule.get(moduleKey);
    if (!unit) {
      const { unit_number, unit_title } = parseModuleHeading(
        moduleKey,
        unitsByModule.size
      );
      unit = {
        unit_number,
        unit_title,
        topics: [],
      };
      unitsByModule.set(moduleKey, unit);
    }

    const topicNumber = unit.topics.length + 1;
    const joinedTitle = Array.isArray(entry.topics)
      ? entry.topics.length > 0
        ? entry.topics.join(' · ')
        : `Topic ${topicNumber}`
      : typeof entry.topics === 'string' && entry.topics.trim().length > 0
      ? entry.topics.trim()
      : `Topic ${topicNumber}`;

    unit.topics.push({
      topic_number: topicNumber,
      title: joinedTitle,
      section: entry.section,
      explanation: entry.explanation ?? '',
      points: entry.points,
      table: entry.table,
      code_example: normalizeCodeSnippet(
        entry.code_example ?? entry['code example']
      ),
      expected_output: entry.expected_output,
      key_concepts: entry.key_concepts,
      common_mistakes: entry.common_mistakes,
      callout: entry.callout,
      notes: entry.notes,
    });
  }

  const languageName = entries[0]?.language || meta.name;
  return {
    title: `${languageName} Programming Syllabus & Reference Guide`,
    description: meta.description,
    units: Array.from(unitsByModule.values()),
  };
}

function unwrapCourseModule(
  mod: CurriculumJsonModule,
  meta: CurriculumLanguageMeta
): CurriculumCourse {
  const candidate = mod.default ?? mod;

  if (Array.isArray(candidate)) {
    return normalizeArrayCurriculum(candidate, meta);
  }

  if (
    candidate &&
    typeof candidate === 'object' &&
    'module' in candidate &&
    Array.isArray((candidate as RawModuleObjectCurriculum).module)
  ) {
    return normalizeModuleObjectCurriculum(
      candidate as RawModuleObjectCurriculum,
      meta
    );
  }

  const courseObj = candidate as Partial<CurriculumCourse>;
  if (
    !courseObj ||
    typeof courseObj.title !== 'string' ||
    !Array.isArray(courseObj.units)
  ) {
    throw new Error('Curriculum JSON does not match expected course schema.');
  }
  return {
    title: courseObj.title,
    description: courseObj.description ?? '',
    units: courseObj.units,
  };
}

export async function loadCurriculumByLanguage(
  langId: CurriculumLanguageId
): Promise<CurriculumLoadResult> {
  const meta = CURRICULUM_LANGUAGES[langId];
  const loader = CURRICULUM_LOADERS[langId];

  if (!loader) {
    return { status: 'coming-soon', meta };
  }

  const cached = curriculumMemoryCache.get(langId);
  if (cached) {
    return { status: 'ready', meta, course: cached };
  }

  const rawModule = await loader();
  const course = unwrapCourseModule(rawModule, meta);
  curriculumMemoryCache.set(langId, course);

  return { status: 'ready', meta, course };
}
