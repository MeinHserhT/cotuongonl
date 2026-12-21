import { PieceColor, PieceType, PIECES, PIECE_SHORT_CODE, Move, MoveNotation, createEmptyBoardMatrix } from './xiangqi-types';
import {
  isValidPos,
  findGeneral,
  areGeneralsFacing,
  getStandardPiecePseudoMoves,
  simulateMove,
  formatNotation
} from './xiangqi-rules';

/**
 * Bản đồ vị trí vai trò ban đầu của 32 vị trí trên bàn Cờ Tướng / Cờ Úp
 */
export const INITIAL_ROLE_BOARD: (PieceType | null)[][] = [
  ['r', 'h', 'e', 'a', 'k', 'a', 'e', 'h', 'r'],
  [null, null, null, null, null, null, null, null, null],
  [null, 'c', null, null, null, null, null, 'c', null],
  ['p', null, 'p', null, 'p', null, 'p', null, 'p'],
  [null, null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null, null],
  ['p', null, 'p', null, 'p', null, 'p', null, 'p'],
  [null, 'c', null, null, null, null, null, 'c', null],
  [null, null, null, null, null, null, null, null, null],
  ['r', 'h', 'e', 'a', 'k', 'a', 'e', 'h', 'r']
];

/**
 * Sinh số nguyên ngẫu nhiên không thiên lệch trong [0, maxExclusive) bằng CSPRNG (Web Crypto)
 */
function cryptoRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('CSPRNG (crypto.getRandomValues) is required for Jieqi shuffling.');
  }
  const maxUint32 = 0x100000000;
  const limit = maxUint32 - (maxUint32 % maxExclusive);
  const buf = new Uint32Array(1);
  while (true) {
    cryptoObj.getRandomValues(buf);
    if (buf[0] < limit) {
      return buf[0] % maxExclusive;
    }
  }
}

/**
 * Thuật toán xáo trộn ngẫu nhiên Fisher-Yates sử dụng CSPRNG
 */
function shuffleArray<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Tạo trạng thái mặt ngửa/úp ban đầu của bàn Cờ Úp từ INITIAL_ROLE_BOARD
 * (2 quân Tướng ngửa tại (0,4)/(9,4), 15 quân úp mỗi bên).
 */
export function createInitialJieqiVisibleBoard(): (string | null)[][] {
  return INITIAL_ROLE_BOARD.map((row, r) =>
    row.map((role) => {
      if (!role) return null;
      const color: PieceColor = r <= 4 ? 'b' : 'r';
      return role === 'k' ? `${color}_k` : `${color}_u`;
    })
  );
}

/**
 * Khởi tạo bàn cờ Cờ Úp (Jieqi):
 * - 2 quân Tướng (r_k và b_k) ngửa tại vị trí cung ban đầu.
 * - 15 quân còn lại mỗi bên được xáo trộn ngẫu nhiên và đặt úp (r_u / b_u).
 * - hiddenBoard lưu giữ chính xác quân cờ thật bên dưới từng ô úp.
 */
export function createInitialJieqiGame(): {
  board: (string | null)[][];
  hiddenBoard: (string | null)[][];
} {
  const redPool: string[] = [
    'r_r', 'r_r',
    'r_h', 'r_h',
    'r_e', 'r_e',
    'r_a', 'r_a',
    'r_c', 'r_c',
    'r_p', 'r_p', 'r_p', 'r_p', 'r_p'
  ];

  const blackPool: string[] = [
    'b_r', 'b_r',
    'b_h', 'b_h',
    'b_e', 'b_e',
    'b_a', 'b_a',
    'b_c', 'b_c',
    'b_p', 'b_p', 'b_p', 'b_p', 'b_p'
  ];

  const shuffledRed = shuffleArray(redPool);
  const shuffledBlack = shuffleArray(blackPool);

  const board = createEmptyBoardMatrix();
  const hiddenBoard = createEmptyBoardMatrix();

  // Đặt 2 quân Tướng (ngửa ngay từ đầu)
  board[0][4] = 'b_k';
  board[9][4] = 'r_k';

  // Đặt 15 quân Đen úp
  const blackPositions: [number, number][] = [
    [0, 0], [0, 1], [0, 2], [0, 3], [0, 5], [0, 6], [0, 7], [0, 8],
    [2, 1], [2, 7],
    [3, 0], [3, 2], [3, 4], [3, 6], [3, 8]
  ];
  blackPositions.forEach(([r, c], idx) => {
    board[r][c] = 'b_u';
    hiddenBoard[r][c] = shuffledBlack[idx];
  });

  // Đặt 15 quân Đỏ úp
  const redPositions: [number, number][] = [
    [9, 0], [9, 1], [9, 2], [9, 3], [9, 5], [9, 6], [9, 7], [9, 8],
    [7, 1], [7, 7],
    [6, 0], [6, 2], [6, 4], [6, 6], [6, 8]
  ];
  redPositions.forEach(([r, c], idx) => {
    board[r][c] = 'r_u';
    hiddenBoard[r][c] = shuffledRed[idx];
  });

  return { board, hiddenBoard };
}

/**
 * Kiểm tra xem một mã quân có phải là quân Úp hay không
 */
export function isPieceHidden(pieceCode: string | null): boolean {
  return pieceCode === 'r_u' || pieceCode === 'b_u';
}

/**
 * Kiểm tra xem một mã quân có phải là quân ảo vừa lật trong quá trình AI tìm kiếm (r_x/b_x) hay không
 */
export function isVirtualRevealedPiece(pieceCode: string | null): boolean {
  return pieceCode === 'r_x' || pieceCode === 'b_x';
}

/**
 * Kiểm tra xem hàng r có thuộc phần sân nhà của phe color hay không
 * (Đỏ: hàng 5..9, Đen: hàng 0..4)
 */
export function isOnOwnSide(color: PieceColor, r: number): boolean {
  return color === 'r' ? r >= 5 : r <= 4;
}

/**
 * Lấy danh sách nước đi thô (pseudo-legal) của một ô cờ trong Cờ Úp
 */
export function getJieqiPseudoLegalMoves(
  board: (string | null)[][],
  r: number,
  c: number
): Move[] {
  if (!isValidPos(r, c)) return [];
  const pieceCode = board[r]?.[c];
  if (!pieceCode) return [];

  const color: PieceColor = pieceCode.startsWith('r') ? 'r' : 'b';

  if (isPieceHidden(pieceCode)) {
    // Quân Úp: Di chuyển theo đúng luật Cờ Tướng dựa trên vai trò ô xuất phát ban đầu
    const role = INITIAL_ROLE_BOARD[r][c];
    if (!role || role === 'u') return [];
    return getStandardPiecePseudoMoves(board, r, c, role, color);
  }

  const moves: Move[] = [];
  const addMove = (tr: number, tc: number) => {
    if (!isValidPos(tr, tc)) return;
    const target = board[tr][tc];
    if (!target) {
      moves.push({ fromR: r, fromC: c, toR: tr, toC: tc, captured: null });
    } else {
      const targetColor: PieceColor = target.startsWith('r') ? 'r' : 'b';
      if (targetColor !== color) {
        moves.push({ fromR: r, fromC: c, toR: tr, toC: tc, captured: target });
      }
    }
  };

  if (isVirtualRevealedPiece(pieceCode)) {
    // Search-only virtual revealed piece ('r_x'/'b_x'):
    // Use a representative non-peeking local movement profile (1-step orthogonal + diagonal)
    // so AI lookahead at depth >= 2 keeps flipped pieces mobile without hallucinating long-range checks.
    const deltas = [
      [-1, 0], [1, 0], [0, -1], [0, 1],
      [-1, -1], [-1, 1], [1, -1], [1, 1]
    ];
    for (const [dr, dc] of deltas) {
      addMove(r + dr, c + dc);
    }
    return moves;
  }

  // Quân cờ đã lật: Đi theo quy tắc của quân thật
  const pieceInfo = PIECES[pieceCode];
  if (!pieceInfo || pieceInfo.type === 'u') return [];

  if (pieceInfo.type === 'a') {
    // Sĩ đã lật: Đi chéo 1 ô; nếu đang ở sân nhà thì không được vượt sông.
    // Nếu đang ở sân đối phương thì được đi chéo tự do và có thể lùi về sân nhà.
    const onOwnSide = isOnOwnSide(color, r);
    const deltas = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dr, dc] of deltas) {
      const tr = r + dr;
      const tc = c + dc;
      if (onOwnSide && !isOnOwnSide(color, tr)) continue;
      addMove(tr, tc);
    }
    return moves;
  }

  if (pieceInfo.type === 'e') {
    // Tượng đã lật: Đi chéo 2 ô (cản mắt tượng); nếu đang ở sân nhà thì không được vượt sông.
    // Nếu đang ở sân đối phương thì được đi chéo tự do và có thể lùi về sân nhà.
    const onOwnSide = isOnOwnSide(color, r);
    const deltas = [[-2, -2], [-2, 2], [2, -2], [2, 2]];
    for (const [dr, dc] of deltas) {
      const tr = r + dr;
      const tc = c + dc;
      if (onOwnSide && !isOnOwnSide(color, tr)) continue;
      if (isValidPos(tr, tc)) {
        const eyeR = r + dr / 2;
        const eyeC = c + dc / 2;
        if (board[eyeR][eyeC] === null) addMove(tr, tc);
      }
    }
    return moves;
  }

  return getStandardPiecePseudoMoves(board, r, c, pieceInfo.type, color);
}

/**
 * Kiểm tra xem Tướng của phe color có đang bị chiếu trong Cờ Úp hay không
 */
export function isJieqiKingInCheck(board: (string | null)[][], color: PieceColor): boolean {
  const kingPos = findGeneral(board, color);
  if (!kingPos) return true;

  const enemyColor: PieceColor = color === 'r' ? 'b' : 'r';

  if (areGeneralsFacing(board)) return true;

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const pieceCode = board[r][c];
      if (!pieceCode) continue;
      const pieceCol: PieceColor = pieceCode.startsWith('r') ? 'r' : 'b';
      if (pieceCol !== enemyColor) continue;

      const rawMoves = getJieqiPseudoLegalMoves(board, r, c);
      for (const m of rawMoves) {
        if (m.toR === kingPos.r && m.toC === kingPos.c) {
          return true;
        }
      }
    }
  }

  return false;
}

export function getJieqiLegalMoves(
  board: (string | null)[][],
  r: number,
  c: number
): Move[] {
  if (!isValidPos(r, c)) return [];
  const pieceCode = board[r]?.[c];
  if (!pieceCode) return [];
  const color: PieceColor = pieceCode.startsWith('r') ? 'r' : 'b';

  const rawMoves = getJieqiPseudoLegalMoves(board, r, c);
  const legal: Move[] = [];

  for (const m of rawMoves) {
    const simBoard = simulateMove(board, m);
    if (!isJieqiKingInCheck(simBoard, color)) {
      legal.push(m);
    }
  }

  return legal;
}

export function getAllJieqiLegalMoves(
  board: (string | null)[][],
  color: PieceColor
): Move[] {
  const allMoves: Move[] = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const pieceCode = board[r][c];
      if (!pieceCode) continue;
      const pieceCol: PieceColor = pieceCode.startsWith('r') ? 'r' : 'b';
      if (pieceCol === color) {
        const moves = getJieqiLegalMoves(board, r, c);
        allMoves.push(...moves);
      }
    }
  }
  return allMoves;
}

/**
 * Executes a Jieqi move: reveals moving hidden pieces from hiddenBoard
 * and resolves the true identity of any captured hidden piece.
 */
export function executeJieqiMove(
  board: (string | null)[][],
  hiddenBoard: (string | null)[][],
  move: Move
): {
  newBoard: (string | null)[][];
  newHiddenBoard: (string | null)[][];
  revealedPiece: string | null;
  capturedActual: string | null;
} {
  const newBoard = board.map(row => [...row]);
  const newHiddenBoard = hiddenBoard.map(row => [...row]);

  const movingPiece = board[move.fromR][move.fromC];
  const targetPiece = board[move.toR][move.toC];

  let revealedPiece: string | null = null;
  let capturedActual: string | null = null;

  if (targetPiece) {
    if (isPieceHidden(targetPiece)) {
      capturedActual = newHiddenBoard[move.toR][move.toC];
      newHiddenBoard[move.toR][move.toC] = null;
    } else {
      capturedActual = targetPiece;
    }
  }

  if (movingPiece && isPieceHidden(movingPiece)) {
    revealedPiece = newHiddenBoard[move.fromR][move.fromC];
    newBoard[move.toR][move.toC] = revealedPiece;
    newBoard[move.fromR][move.fromC] = null;
    newHiddenBoard[move.fromR][move.fromC] = null;
  } else {
    newBoard[move.toR][move.toC] = movingPiece;
    newBoard[move.fromR][move.fromC] = null;
  }

  return {
    newBoard,
    newHiddenBoard,
    revealedPiece,
    capturedActual
  };
}

const HIDDEN_ROLE_NAME_VN: Record<PieceType, string> = {
  k: 'Tướng',
  a: 'Sĩ úp',
  e: 'Tượng úp',
  h: 'Mã úp',
  r: 'Xe úp',
  c: 'Pháo úp',
  p: 'Tốt úp',
  u: 'Quân úp'
};

/**
 * Tạo ký hiệu biên bản nước đi cho Cờ Úp (có hiển thị kèm thông tin quân vừa lật)
 */
export function formatJieqiNotation(
  boardBefore: (string | null)[][],
  move: Move,
  revealedPiece: string | null,
  isCheck: boolean = false
): MoveNotation {
  const pieceCode = boardBefore[move.fromR]?.[move.fromC];
  if (!pieceCode || !PIECES[pieceCode]) {
    return { vn: 'Nước đi', vnShort: 'Nước', cn: '着', alg: '', isCheck, pieceNameVn: '' };
  }

  const isHidden = isPieceHidden(pieceCode);
  if (!isHidden && !revealedPiece) {
    return formatNotation(boardBefore, move, isCheck);
  }

  const color: PieceColor = pieceCode.startsWith('r') ? 'r' : 'b';
  const role: PieceType = isHidden
    ? INITIAL_ROLE_BOARD[move.fromR]?.[move.fromC] || 'p'
    : PIECES[pieceCode].type;

  const name = isHidden ? HIDDEN_ROLE_NAME_VN[role] : PIECES[pieceCode].nameVn;
  const roleShort = PIECE_SHORT_CODE[role] || role.toUpperCase();
  const colFrom = color === 'r' ? 9 - move.fromC : move.fromC + 1;
  const colTo = color === 'r' ? 9 - move.toC : move.toC + 1;

  let dirVn = '';
  let dirShort = '';
  let step: number;
  if (move.fromR === move.toR) {
    dirVn = 'bình';
    dirShort = '-';
    step = colTo;
  } else {
    const isAdvancing = color === 'r' ? move.toR < move.fromR : move.toR > move.fromR;
    const dist = Math.abs(move.toR - move.fromR);
    dirVn = isAdvancing ? 'tiến' : 'thoái';
    dirShort = isAdvancing ? '.' : '/';
    step = role === 'h' || role === 'a' || role === 'e' ? colTo : dist;
  }

  let vnBase = `${name} ${colFrom} ${dirVn} ${step}`;
  let vnShortBase = `${roleShort}${colFrom}${dirShort}${step}`;

  if (revealedPiece) {
    const actualPieceInfo = PIECES[revealedPiece];
    const revealedShort = actualPieceInfo ? PIECE_SHORT_CODE[actualPieceInfo.type] : '?';
    vnBase += ` (Mở ${actualPieceInfo ? actualPieceInfo.nameVn : '?'})`;
    vnShortBase += `(${revealedShort})`;
  } else if (isHidden) {
    vnShortBase += '(?)';
  }

  const vn = `${vnBase}${isCheck ? ' +' : ''}`;
  const vnShort = `${vnShortBase}${isCheck ? '+' : ''}`;
  const alg = `${String.fromCharCode(65 + move.fromC)}${10 - move.fromR} ${String.fromCharCode(65 + move.toC)}${10 - move.toR}${isCheck ? '+' : ''}`;

  return {
    vn,
    vnShort,
    cn: vn,
    alg,
    isCheck,
    pieceNameVn: name
  };
}
