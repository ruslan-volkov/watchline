const MAX_REPAIRS = 2;
const SHORTEST_REPAIR_MS = 5 * 60_000;

export interface FailedCheck {
  name: string;
  output: string;
}

interface RepairOptions<Review> {
  review: Review;
  runChecks: () => FailedCheck[];
  repair: (review: Review, failed: FailedCheck[]) => Promise<Review>;
  timeLeft: () => number;
}

export const repairChecks = async <Review>({
  review: firstReview,
  runChecks,
  repair,
  timeLeft,
}: RepairOptions<Review>): Promise<{ review: Review; failed: FailedCheck[] }> => {
  let review = firstReview;
  let failed = runChecks();
  for (let repairs = 0; repairs < MAX_REPAIRS; repairs += 1) {
    if (failed.length === 0 || timeLeft() < SHORTEST_REPAIR_MS) break;
    try {
      review = await repair(review, failed);
    } catch (error) {
      console.error('The repair broke off:', error);
    }
    failed = runChecks();
  }
  return { review, failed };
};
