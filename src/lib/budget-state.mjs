export const SAVANT_WINDOW_LIMIT = 4_000_000;
export const CLAUSEMESH_CORPUS_CAP = 3_800_000;

export function createBudgetState(maxTokens) {
  if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > SAVANT_WINDOW_LIMIT) {
    throw new Error(`Invalid maxTokens: ${String(maxTokens)}`);
  }
  return {
    maxTokens,
    usedTokens: 0,
    status: 'open',
    acceptedItems: 0,
  };
}

export function allocateBudgetItem(state, itemTokens) {
  if (state.status !== 'open') {
    throw new Error('Cannot allocate into finalized budget');
  }
  if (!Number.isInteger(itemTokens) || itemTokens < 1) {
    throw new Error('itemTokens must be a positive integer');
  }
  if (state.usedTokens + itemTokens > state.maxTokens) {
    throw new Error('Document exceeds remaining corpus token budget');
  }
  const usedTokens = state.usedTokens + itemTokens;
  return {
    ...state,
    usedTokens,
    acceptedItems: state.acceptedItems + 1,
    status: usedTokens === state.maxTokens ? 'full' : 'open',
  };
}

export function sealBudget(state) {
  if (state.status === 'sealed') {
    throw new Error('Budget already sealed');
  }
  return {
    ...state,
    status: 'sealed',
  };
}
