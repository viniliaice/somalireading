/**
 * Stars on the finish screen: how many graded steps were right on the first try.
 * 3 stars from 90 %, 2 from 60 %, 1 for at least one; none when nothing was right first time
 * or the lesson has nothing graded.
 */
export function starsFor(firstTryCorrect: number, graded: number): 0 | 1 | 2 | 3 {
  if (graded <= 0 || firstTryCorrect <= 0) return 0;
  const r = firstTryCorrect / graded;
  return r >= 0.9 ? 3 : r >= 0.6 ? 2 : 1;
}
