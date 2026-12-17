export interface BudgetState {
  maxTokens: number;
  usedTokens: number;
  status: 'open' | 'full' | 'sealed';
  acceptedItems: number;
}

export const SAVANT_WINDOW_LIMIT: number;
export const CLAUSEMESH_CORPUS_CAP: number;
export function createBudgetState(maxTokens: number): BudgetState;
export function allocateBudgetItem(state: BudgetState, itemTokens: number): BudgetState;
export function sealBudget(state: BudgetState): BudgetState;
