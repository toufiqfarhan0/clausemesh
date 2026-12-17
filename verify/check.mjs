import { allocateBudgetItem, createBudgetState, sealBudget } from '../src/lib/budget-state.mjs';

for (const invalidMax of [-1, 0, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '3', 4_000_001]) {
  let threw = false;
  try {
    createBudgetState(invalidMax);
  } catch {
    threw = true;
  }
  if (!threw) {
    throw new Error(`createBudgetState should reject invalid maxTokens: ${String(invalidMax)}`);
  }
}

for (const validMax of [1, 3_800_000, 4_000_000]) {
  const s = createBudgetState(validMax);
  if (s.maxTokens !== validMax || s.usedTokens !== 0 || s.status !== 'open' || s.acceptedItems !== 0) {
    throw new Error(`Malformed createBudgetState(${validMax}): ${JSON.stringify(s)}`);
  }
}

function keyOf(s) {
  return `${s.status}:${s.usedTokens}:${s.acceptedItems}`;
}

function assertInvariant(s) {
  if (s.usedTokens < 0 || s.usedTokens > s.maxTokens) {
    throw new Error(`Invariant never-overflows violated: ${JSON.stringify(s)}`);
  }
  if (s.status === 'full' && s.usedTokens !== s.maxTokens) {
    throw new Error(`Invariant full-status-exact violated: ${JSON.stringify(s)}`);
  }
  if (s.acceptedItems < 0 || s.acceptedItems > s.usedTokens) {
    throw new Error(`Invariant accepted-within-tokens violated: ${JSON.stringify(s)}`);
  }
}

const init = createBudgetState(3);
const queue = [init];
const seen = new Map([[keyOf(init), init]]);
let transitions = 0;

while (queue.length > 0) {
  const cur = queue.shift();
  assertInvariant(cur);

  for (const itemTokens of [-1, 0, 0.5, 1, 2, 3, 4]) {
    const allowed = cur.status === 'open' && Number.isInteger(itemTokens) && itemTokens >= 1 && cur.usedTokens + itemTokens <= cur.maxTokens;
    let next = null;
    let threw = false;
    try {
      next = allocateBudgetItem(cur, itemTokens);
    } catch {
      threw = true;
    }
    if (allowed && threw) throw new Error(`allocateBudgetItem refused legal transition: ${JSON.stringify(cur)} + ${itemTokens}`);
    if (!allowed && !threw) throw new Error(`allocateBudgetItem permitted illegal transition: ${JSON.stringify(cur)} + ${itemTokens}`);
    if (allowed && next) {
      transitions += 1;
      assertInvariant(next);
      const k = keyOf(next);
      if (!seen.has(k)) {
        seen.set(k, next);
        queue.push(next);
      }
    }
  }

  const canSeal = cur.status !== 'sealed';
  let sealed = null;
  let threwSeal = false;
  try {
    sealed = sealBudget(cur);
  } catch {
    threwSeal = true;
  }
  if (canSeal && threwSeal) throw new Error(`sealBudget refused legal seal: ${JSON.stringify(cur)}`);
  if (!canSeal && !threwSeal) throw new Error(`sealBudget permitted illegal double-seal: ${JSON.stringify(cur)}`);
  if (canSeal && sealed) {
    transitions += 1;
    assertInvariant(sealed);
    const k = keyOf(sealed);
    if (!seen.has(k)) {
      seen.set(k, sealed);
      queue.push(sealed);
    }
  }
}

console.log(`[exhaustive] verified ${seen.size} reachable states and ${transitions} transitions across ClauseMesh budget-state invariants (0 violations)`);
