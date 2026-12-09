import type {
  DsaCatalogProblem,
  DsaLanguageKey,
} from './dsaAndTerminalLogic';
import { getRunnableProblemTemplate } from './dsaAndTerminalLogic';

export const DSA_STARTER_MIGRATION_KEY = 'edoc_dsa_starter_v1';

const normalizeCodeForCompare = (code: string): string =>
  code.replace(/\r\n/g, '\n').trim();

/**
 * One-time localStorage cleanup for any stale pre-filled DSA draft keys
 * while preserving all auth, XP, saved_codes, and future user drafts.
 */
export function ensureDsaStarterDraftMigration(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (window.localStorage.getItem(DSA_STARTER_MIGRATION_KEY) === '1') {
      return;
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (
        key &&
        (key.startsWith('edoc_dsa_draft_') ||
          key.startsWith('edoc_dsa_code_') ||
          key.startsWith('dsa_code_draft_'))
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => window.localStorage.removeItem(key));
    window.localStorage.setItem(DSA_STARTER_MIGRATION_KEY, '1');
  } catch {
    // Ignore restricted browser storage environments
  }
}

/**
 * Extracts a clean function/class signature from `problem.starterTemplates[lang]`
 * and wraps it in clean, compilable starter boilerplate with NO working answer
 * and NO hardcoded expected output.
 */
export function getDsaStarterCode(
  problem: DsaCatalogProblem,
  lang: DsaLanguageKey
): string {
  const baseTemplate = (problem.starterTemplates?.[lang] || '').trim();

  switch (lang) {
    case 'python': {
      const hasTemplate = baseTemplate.includes('def ');
      const skeleton = hasTemplate
        ? baseTemplate.replace(
            /# Write your code here[\s\S]*/i,
            '# Write your solution here\n        pass'
          )
        : [
            'class Solution:',
            '    def solveProblem(self, nums: list[int]) -> int:',
            '        # Write your solution here',
            '        pass',
          ].join('\n');

      return `${skeleton}\n\n\nif __name__ == "__main__":\n    sol = Solution()\n    print(sol.solveProblem([1, 2, 3, 4]))`;
    }

    case 'javascript': {
      const hasTemplate = baseTemplate.includes('function ');
      const skeleton = hasTemplate
        ? baseTemplate.replace(
            /\/\/ Write your code here[\s\S]*?\}/i,
            '// Write your solution here\n    return null;\n}'
          )
        : [
            'function solveProblem(nums) {',
            '    // Write your solution here',
            '    return null;',
            '}',
          ].join('\n');

      return `${skeleton}\n\nconsole.log(solveProblem([1, 2, 3, 4]));`;
    }

    case 'cpp': {
      const hasTemplate = baseTemplate.includes('class Solution');
      const skeleton = hasTemplate
        ? baseTemplate.replace(
            /\/\/ Write your code here/i,
            '// Write your solution here\n        return 0;'
          )
        : [
            'class Solution {',
            'public:',
            '    int solveProblem(vector<int>& nums) {',
            '        // Write your solution here',
            '        return 0;',
            '    }',
            '};',
          ].join('\n');

      return `#include <iostream>\n#include <vector>\nusing namespace std;\n\n${skeleton}\n\nint main() {\n    Solution sol;\n    vector<int> nums = {1, 2, 3, 4};\n    cout << sol.solveProblem(nums) << endl;\n    return 0;\n}`;
    }

    case 'c': {
      const hasTemplate = baseTemplate.includes('solveProblem');
      const skeleton = hasTemplate
        ? baseTemplate.replace(
            /\/\/ Write your code here/i,
            '// Write your solution here\n    return 0;'
          )
        : [
            'int solveProblem(int* nums, int size) {',
            '    // Write your solution here',
            '    return 0;',
            '}',
          ].join('\n');

      return `#include <stdio.h>\n\n${skeleton}\n\nint main() {\n    int nums[] = {1, 2, 3, 4};\n    printf("%d\\n", solveProblem(nums, 4));\n    return 0;\n}`;
    }

    case 'java': {
      const hasTemplate = baseTemplate.includes('class Solution');
      const skeleton = hasTemplate
        ? baseTemplate.replace(
            /\/\/ Write your code here/i,
            '// Write your solution here\n        return 0;'
          )
        : [
            'class Solution {',
            '    public int solveProblem(int[] nums) {',
            '        // Write your solution here',
            '        return 0;',
            '    }',
            '}',
          ].join('\n');

      return `import java.util.*;\n\npublic class Main {\n    static ${skeleton}\n\n    public static void main(String[] args) {\n        Solution sol = new Solution();\n        System.out.println(sol.solveProblem(new int[]{1, 2, 3, 4}));\n    }\n}`;
    }

    case 'sql': {
      return [
        `-- Problem #${problem.id}: ${problem.title} (${problem.difficulty})`,
        '-- Write your SQL query below (available tables: problems, students, courses, submissions)',
        'SELECT ',
      ].join('\n');
    }
  }
}

/**
 * Returns the complete reference solution for a problem/language.
 * Shown ONLY behind an explicit user reveal toggle in the Solution/Approach tab.
 */
export function getDsaReferenceSolution(
  problem: DsaCatalogProblem,
  lang: DsaLanguageKey
): string {
  return getRunnableProblemTemplate(problem, lang);
}

/**
 * Detects whether the code buffer is still unmodified starter boilerplate
 * so running/submitting untouched templates never falsely passes or awards XP.
 */
export function isUnmodifiedDsaStarterCode(
  problem: DsaCatalogProblem,
  lang: DsaLanguageKey,
  code: string
): boolean {
  const normalized = normalizeCodeForCompare(code);
  if (!normalized) return true;

  const starter = normalizeCodeForCompare(getDsaStarterCode(problem, lang));
  if (normalized === starter) return true;

  const rawBase = normalizeCodeForCompare(problem.starterTemplates?.[lang] || '');
  if (rawBase && normalized === rawBase && lang !== 'sql') return true;

  if (
    lang === 'python' &&
    normalized.includes('# Write your solution here') &&
    /def\s+solveProblem[\s\S]*?\bpass\b/.test(normalized)
  ) {
    return true;
  }

  return false;
}
