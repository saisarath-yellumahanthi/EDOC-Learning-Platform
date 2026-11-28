import type {
  CurriculumCourse,
  CurriculumLanguageId,
  CurriculumLanguageMeta,
  CurriculumTopic,
  CurriculumUnit,
} from '../data/curriculum';

export interface FlatCurriculumTopic {
  globalIndex: number;
  unitIndex: number;
  unitNumber: string;
  unitTitle: string;
  topic: CurriculumTopic;
  topicKey: string;
  anchorId: string;
}

export interface CourseCompletionStats {
  completedCount: number;
  totalCount: number;
  percent: number;
}

export interface AcademicCodeToken {
  type:
    | 'plain'
    | 'keyword'
    | 'preprocessor'
    | 'string'
    | 'comment'
    | 'number'
    | 'function'
    | 'tag'
    | 'property';
  text: string;
}

export interface CurriculumTerminalPayload {
  filename: string;
  language: string;
  code: string;
  command: string;
  output: string[];
  chapterTitle: string;
}

const COMPLETED_STORAGE_PREFIX = 'edoc_curriculum_completed_v1';

export function buildTopicKey(
  langId: CurriculumLanguageId,
  unitNumber: string,
  topicNumber: number
): string {
  return `${langId}::${unitNumber}::${topicNumber}`;
}

export function buildTopicAnchorId(
  langId: CurriculumLanguageId,
  unitNumber: string,
  topicNumber: number
): string {
  const safeUnit = unitNumber.replace(/[^A-Za-z0-9_-]/g, '');
  return `curriculum-${langId}-u${safeUnit}-t${topicNumber}`;
}

export function flattenCourseTopics(
  langId: CurriculumLanguageId,
  course: CurriculumCourse
): FlatCurriculumTopic[] {
  const result: FlatCurriculumTopic[] = [];
  let globalIndex = 0;

  course.units.forEach((unit, unitIndex) => {
    unit.topics.forEach((topic) => {
      result.push({
        globalIndex,
        unitIndex,
        unitNumber: unit.unit_number,
        unitTitle: unit.unit_title,
        topic,
        topicKey: buildTopicKey(langId, unit.unit_number, topic.topic_number),
        anchorId: buildTopicAnchorId(
          langId,
          unit.unit_number,
          topic.topic_number
        ),
      });
      globalIndex += 1;
    });
  });

  return result;
}

export function getAdjacentTopics(
  flatTopics: FlatCurriculumTopic[],
  currentTopicKey: string
): {
  currentIndex: number;
  prev: FlatCurriculumTopic | null;
  next: FlatCurriculumTopic | null;
} {
  const currentIndex = flatTopics.findIndex(
    (entry) => entry.topicKey === currentTopicKey
  );
  if (currentIndex === -1) {
    return { currentIndex: -1, prev: null, next: null };
  }
  return {
    currentIndex,
    prev: currentIndex > 0 ? flatTopics[currentIndex - 1] : null,
    next:
      currentIndex < flatTopics.length - 1
        ? flatTopics[currentIndex + 1]
        : null,
  };
}

export function getCourseCompletionStats(
  langId: CurriculumLanguageId,
  course: CurriculumCourse,
  completedKeys: ReadonlySet<string>
): CourseCompletionStats {
  const flat = flattenCourseTopics(langId, course);
  const totalCount = flat.length;
  if (totalCount === 0) {
    return { completedCount: 0, totalCount: 0, percent: 0 };
  }
  let completedCount = 0;
  for (const item of flat) {
    if (completedKeys.has(item.topicKey)) {
      completedCount += 1;
    }
  }
  return {
    completedCount,
    totalCount,
    percent: Math.round((completedCount / totalCount) * 100),
  };
}

export function getUnitCompletionCount(
  langId: CurriculumLanguageId,
  unit: CurriculumUnit,
  completedKeys: ReadonlySet<string>
): number {
  let count = 0;
  for (const topic of unit.topics) {
    if (
      completedKeys.has(
        buildTopicKey(langId, unit.unit_number, topic.topic_number)
      )
    ) {
      count += 1;
    }
  }
  return count;
}

export function loadCompletedTopicKeys(userScope?: string): Set<string> {
  if (typeof window === 'undefined' || !window.localStorage) {
    return new Set();
  }
  const storageKey = userScope
    ? `${COMPLETED_STORAGE_PREFIX}:${userScope}`
    : COMPLETED_STORAGE_PREFIX;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((v): v is string => typeof v === 'string'));
  } catch {
    return new Set();
  }
}

export function saveCompletedTopicKeys(
  keys: ReadonlySet<string>,
  userScope?: string
): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  const storageKey = userScope
    ? `${COMPLETED_STORAGE_PREFIX}:${userScope}`
    : COMPLETED_STORAGE_PREFIX;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(Array.from(keys)));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function buildTerminalPayloadForTopic(
  meta: CurriculumLanguageMeta,
  unit: CurriculumUnit,
  topic: CurriculumTopic,
  codeSnippet: string
): CurriculumTerminalPayload {
  const safeUnit = unit.unit_number.replace(/[^A-Za-z0-9]/g, '');
  const paddedTopic = String(topic.topic_number).padStart(2, '0');
  const filename =
    meta.id === 'java'
      ? 'Main.java'
      : `unit_${safeUnit}_topic_${paddedTopic}${meta.fileExtension}`;

  const commandByLang: Record<CurriculumLanguageId, string> = {
    c: `gcc ${filename} -o main && ./main`,
    cpp: `g++ -std=c++20 ${filename} -o main && ./main`,
    java: `javac Main.java && java Main`,
    python: `python3 ${filename}`,
    html: `open ${filename}`,
    css: `preview ${filename}`,
    javascript: `node ${filename}`,
    sql: `sqlite3 edoc.db < ${filename}`,
  };

  return {
    filename,
    language: meta.terminalLanguage,
    code: codeSnippet,
    command: commandByLang[meta.id],
    output: [],
    chapterTitle: `${meta.shortName} · Unit ${unit.unit_number}: ${topic.title}`,
  };
}

export function extractTableColumns(rows: Record<string, string>[]): string[] {
  const seen = new Set<string>();
  const cols: string[] = [];
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        cols.push(key);
      }
    }
  }
  return cols;
}

/**
 * Splits a verbatim point string into an optional bold label prefix and remainder
 * without omitting or changing a single character of the original text.
 */
export function splitPointLabel(point: string): {
  label: string | null;
  rest: string;
} {
  const colonIdx = point.indexOf(':');
  if (colonIdx > 0 && colonIdx <= 48) {
    const candidateLabel = point.slice(0, colonIdx + 1);
    const remainder = point.slice(colonIdx + 1);
    if (remainder.trim().length > 0 && !candidateLabel.includes('http')) {
      return { label: candidateLabel, rest: remainder };
    }
  }
  return { label: null, rest: point };
}

const KEYWORDS_BY_LANG: Record<CurriculumLanguageId, Set<string>> = {
  c: new Set([
    'auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'do',
    'double', 'else', 'enum', 'extern', 'float', 'for', 'goto', 'if', 'inline',
    'int', 'long', 'register', 'restrict', 'return', 'short', 'signed', 'sizeof',
    'static', 'struct', 'switch', 'typedef', 'union', 'unsigned', 'void',
    'volatile', 'while', 'NULL', 'FILE', 'size_t', 'true', 'false', 'bool',
  ]),
  cpp: new Set([
    'auto', 'bool', 'break', 'case', 'catch', 'char', 'class', 'const',
    'constexpr', 'continue', 'default', 'delete', 'do', 'double', 'else',
    'enum', 'explicit', 'extern', 'false', 'float', 'for', 'friend', 'if',
    'inline', 'int', 'long', 'namespace', 'new', 'nullptr', 'operator',
    'private', 'protected', 'public', 'return', 'short', 'signed', 'sizeof',
    'static', 'std', 'string', 'struct', 'switch', 'template', 'this', 'throw',
    'true', 'try', 'typedef', 'typename', 'unsigned', 'using', 'vector',
    'virtual', 'void', 'while',
  ]),
  java: new Set([
    'abstract', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class',
    'continue', 'default', 'do', 'double', 'else', 'enum', 'extends', 'false',
    'final', 'finally', 'float', 'for', 'if', 'implements', 'import',
    'instanceof', 'int', 'interface', 'long', 'new', 'null', 'package',
    'private', 'protected', 'public', 'return', 'short', 'static', 'String',
    'super', 'switch', 'System', 'this', 'throw', 'throws', 'true', 'try',
    'void', 'while',
  ]),
  python: new Set([
    'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue',
    'def', 'del', 'elif', 'else', 'except', 'False', 'finally', 'for', 'from',
    'global', 'if', 'import', 'in', 'is', 'lambda', 'None', 'nonlocal', 'not',
    'or', 'pass', 'raise', 'return', 'True', 'try', 'while', 'with', 'yield',
  ]),
  javascript: new Set([
    'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
    'default', 'delete', 'do', 'else', 'export', 'extends', 'false', 'finally',
    'for', 'from', 'function', 'if', 'import', 'in', 'instanceof', 'let', 'new',
    'null', 'of', 'return', 'static', 'super', 'switch', 'this', 'throw',
    'true', 'try', 'typeof', 'undefined', 'var', 'void', 'while', 'yield',
  ]),
  sql: new Set([
    'SELECT', 'FROM', 'WHERE', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL',
    'OUTER', 'ON', 'GROUP', 'BY', 'HAVING', 'ORDER', 'ASC', 'DESC', 'LIMIT',
    'OFFSET', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE',
    'ALTER', 'DROP', 'TABLE', 'INDEX', 'VIEW', 'PRIMARY', 'FOREIGN', 'KEY',
    'REFERENCES', 'NOT', 'NULL', 'UNIQUE', 'DEFAULT', 'CHECK', 'AS', 'AND',
    'OR', 'IN', 'BETWEEN', 'LIKE', 'IS', 'DISTINCT', 'UNION', 'ALL', 'CASE',
    'WHEN', 'THEN', 'ELSE', 'END', 'BEGIN', 'COMMIT', 'ROLLBACK', 'COUNT',
    'SUM', 'AVG', 'MIN', 'MAX', 'INTEGER', 'TEXT', 'VARCHAR', 'REAL', 'BOOLEAN',
  ]),
  html: new Set([]),
  css: new Set([
    'important', 'media', 'keyframes', 'from', 'to', 'root', 'hover', 'focus',
    'active', 'grid', 'flex', 'block', 'inline', 'none', 'auto', 'solid',
    'relative', 'absolute', 'fixed', 'sticky',
  ]),
};

export function tokenizeAcademicCodeLine(
  line: string,
  langId: CurriculumLanguageId
): AcademicCodeToken[] {
  const tokens: AcademicCodeToken[] = [];
  const keywords = KEYWORDS_BY_LANG[langId] ?? KEYWORDS_BY_LANG.c;
  const n = line.length;
  let i = 0;

  const push = (type: AcademicCodeToken['type'], text: string) => {
    if (!text) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === type) {
      prev.text += text;
    } else {
      tokens.push({ type, text });
    }
  };

  // Preprocessor line for C / C++
  if ((langId === 'c' || langId === 'cpp') && /^\s*#/.test(line)) {
    const commentIdx = line.indexOf('//');
    if (commentIdx !== -1) {
      push('preprocessor', line.slice(0, commentIdx));
      push('comment', line.slice(commentIdx));
    } else {
      push('preprocessor', line);
    }
    return tokens;
  }

  // HTML line tokenization
  if (langId === 'html') {
    while (i < n) {
      if (line.startsWith('<!--', i)) {
        const end = line.indexOf('-->', i + 4);
        if (end !== -1) {
          push('comment', line.slice(i, end + 3));
          i = end + 3;
          continue;
        }
        push('comment', line.slice(i));
        break;
      }
      if (line[i] === '<') {
        let j = i + 1;
        while (j < n && /[!/A-Za-z0-9_-]/.test(line[j])) j++;
        push('tag', line.slice(i, j));
        i = j;
        continue;
      }
      if (line[i] === '>') {
        push('tag', '>');
        i += 1;
        continue;
      }
      if (line[i] === '"' || line[i] === "'") {
        const quote = line[i];
        let j = i + 1;
        while (j < n && line[j] !== quote) j++;
        if (j < n) j++;
        push('string', line.slice(i, j));
        i = j;
        continue;
      }
      push('plain', line[i]);
      i += 1;
    }
    return tokens;
  }

  while (i < n) {
    // Line comments
    if (
      (langId === 'python' && line[i] === '#') ||
      ((langId === 'c' ||
        langId === 'cpp' ||
        langId === 'java' ||
        langId === 'javascript') &&
        line[i] === '/' &&
        line[i + 1] === '/') ||
      (langId === 'sql' && line[i] === '-' && line[i + 1] === '-')
    ) {
      push('comment', line.slice(i));
      break;
    }

    // Inline block comment /* ... */
    if (
      (langId === 'c' ||
        langId === 'cpp' ||
        langId === 'java' ||
        langId === 'javascript' ||
        langId === 'css') &&
      line[i] === '/' &&
      line[i + 1] === '*'
    ) {
      const end = line.indexOf('*/', i + 2);
      if (end !== -1) {
        push('comment', line.slice(i, end + 2));
        i = end + 2;
        continue;
      }
      push('comment', line.slice(i));
      break;
    }

    // Strings & char literals
    if (line[i] === '"' || line[i] === "'" || line[i] === '`') {
      const quote = line[i];
      let j = i + 1;
      while (j < n && line[j] !== quote) {
        if (line[j] === '\\' && j + 1 < n) j += 2;
        else j += 1;
      }
      if (j < n) j += 1;
      push('string', line.slice(i, j));
      i = j;
      continue;
    }

    // Numeric literals (including hex 0x..., floats, suffixes like 100UL or 3.14f)
    if (
      /[0-9]/.test(line[i]) &&
      (i === 0 || !/[A-Za-z_]/.test(line[i - 1]))
    ) {
      let j = i;
      while (j < n && /[0-9a-fA-FxX._uUlLfF]/.test(line[j])) j++;
      push('number', line.slice(i, j));
      i = j;
      continue;
    }

    // CSS property names before ':'
    if (langId === 'css' && /[A-Za-z-]/.test(line[i])) {
      let j = i;
      while (j < n && /[A-Za-z0-9_-]/.test(line[j])) j++;
      const word = line.slice(i, j);
      if (line[j] === ':') {
        push('property', word);
      } else if (keywords.has(word)) {
        push('keyword', word);
      } else {
        push('plain', word);
      }
      i = j;
      continue;
    }

    // Identifiers, keywords, function calls
    if (/[A-Za-z_]/.test(line[i])) {
      let j = i;
      while (j < n && /[A-Za-z0-9_]/.test(line[j])) j++;
      const word = line.slice(i, j);
      const isSqlKeyword =
        langId === 'sql' && keywords.has(word.toUpperCase());
      if (keywords.has(word) || isSqlKeyword) {
        push('keyword', word);
      } else if (line[j] === '(') {
        push('function', word);
      } else {
        push('plain', word);
      }
      i = j;
      continue;
    }

    push('plain', line[i]);
    i += 1;
  }

  return tokens;
}
