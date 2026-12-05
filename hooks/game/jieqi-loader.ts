import { INITIAL_BOARD } from '@/lib/xiangqi-types';

export type JieqiRulesModule = typeof import('@/lib/jieqi-rules');

let cachedJieqiRules: JieqiRulesModule | null = null;
let jieqiRulesPromise: Promise<JieqiRulesModule> | null = null;

export function getCachedJieqiRules(): JieqiRulesModule | null {
  return cachedJieqiRules;
}

export function loadJieqiRules(): Promise<JieqiRulesModule> {
  if (cachedJieqiRules) return Promise.resolve(cachedJieqiRules);
  if (!jieqiRulesPromise) {
    jieqiRulesPromise = import('@/lib/jieqi-rules')
      .then((mod) => {
        cachedJieqiRules = mod;
        return mod;
      })
      .catch((err) => {
        jieqiRulesPromise = null;
        throw err;
      });
  }
  return jieqiRulesPromise;
}

export function isHiddenPieceCode(pieceCode: string | null | undefined): boolean {
  return pieceCode === 'r_u' || pieceCode === 'b_u';
}

export function createInitialJieqiVisibleBoardFallback(): (string | null)[][] {
  return INITIAL_BOARD.map((row) =>
    row.map((cell) => {
      if (!cell) return null;
      if (cell === 'r_k' || cell === 'b_k') return cell;
      return cell.startsWith('r') ? 'r_u' : 'b_u';
    })
  );
}
