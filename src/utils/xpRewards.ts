/**
 * Single source of truth for EDOC XP reward values across all modules.
 */
export const XP_REWARDS = {
  QUIZ_CORRECT: 10,
  CURRICULUM_TOPIC_READ: 25,
  DSA_PROBLEM_SOLVED: 30,
} as const;

/**
 * One-time localStorage migration marker used to clear pre-rebalance cached XP
 * so stale browser cache cannot overwrite a fresh Supabase XP reset.
 */
export const XP_REBALANCE_CACHE_VERSION_KEY = 'edoc_xp_rebalance_v1';
