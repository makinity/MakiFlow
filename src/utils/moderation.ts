const FLAGGED_PATTERNS = [
  "safety",
  "policy",
  "flagged",
  "moderation",
  "nsfw",
  "prohibited",
  "inappropriate",
  "violat",
  "blocked",
  "sensitive",
  "celebrity",
  "public figure",
  "copyright",
  "harmful",
  "unsafe",
  "content filter",
  "sexual",
  "violence",
];

export function isPolicyFlaggedError(
  errorMessage: string | null | undefined
): boolean {
  if (!errorMessage) return false;
  const lower = errorMessage.toLowerCase();
  return FLAGGED_PATTERNS.some((pattern) => lower.includes(pattern));
}
