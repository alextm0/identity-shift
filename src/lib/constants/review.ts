/**
 * Review Phase Constants
 * 
 * Centralized configuration for the review wizard and related functionality.
 */

/** What the steps are called in the bar at the top. */
export const REVIEW_STEP_NAMES = ["Look back", "Wheel of life", "Wins", "Your year"] as const;
export const REVIEW_WIZARD_STEPS = REVIEW_STEP_NAMES.length;
export const DIMENSIONS_COUNT = 8;
export const DEFAULT_RATING = 5;
export const DEFAULT_MAX_WINS = 10; // Soft default, not hard cap
/** The longest texts the server takes. A longer one would keep the whole review from being saved. */
export const MAX_WIN_LENGTH = 1000;
export const MAX_DETAILS_LENGTH = 5000;

/**
 * Word limits for different review fields
 */
export const WORD_LIMITS = {
  wheelAudit: 200,
  win: 100, // For individual wins
  otherDetails: 500,
} as const;

/**
 * Minimum score to be considered "strong" dimension
 */
export const STRONG_DIMENSION_THRESHOLD = 8;

/**
 * Maximum score to be considered "weak" dimension
 */
export const WEAK_DIMENSION_THRESHOLD = 5;

