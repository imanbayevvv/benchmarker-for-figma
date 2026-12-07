// How many screens to take from each group for the summary: the budget is split evenly,
// what small groups don't use goes to the others. Within a group — evenly: first, last and in between.
// The budget (how many screens go to the model in total) is set in the server settings: summaryScreens.

/** With fewer than two screens per group the flow can't be understood */
export const MIN_PER_GROUP = 2;

/** More groups don't fit into this budget */
export function maxGroups(budget: number): number {
  return Math.floor(budget / MIN_PER_GROUP);
}

/** How many screens to take from each group, in group order */
export function allocate(counts: number[], budget: number): number[] {
  const taken = counts.map(() => 0);
  let left = budget;
  // One screen at a time, round-robin, while there is budget and screens
  while (left > 0) {
    let gave = false;
    for (const [index, count] of counts.entries()) {
      if (left === 0) break;
      if ((taken[index] ?? 0) < count) {
        taken[index] = (taken[index] ?? 0) + 1;
        left -= 1;
        gave = true;
      }
    }
    if (!gave) break;
  }
  return taken;
}

/** k indexes out of n, evenly: first, last and in between */
export function evenly(n: number, k: number): number[] {
  if (k >= n) return Array.from({ length: n }, (_, index) => index);
  if (k === 1) return [0];
  return Array.from({ length: k }, (_, index) => Math.round((index * (n - 1)) / (k - 1)));
}
