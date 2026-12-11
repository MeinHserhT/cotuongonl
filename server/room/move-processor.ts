import type { Move, MoveRecord, PieceColor } from '../../lib/xiangqi-types';
import {
  detectPerpetualCheck,
  formatNotation,
  getAllLegalMoves,
  getLegalMoves,
  isKingInCheck
} from '../../lib/xiangqi-rules';
import {
  executeJieqiMove,
  formatJieqiNotation,
  getAllJieqiLegalMoves,
  getJieqiLegalMoves,
  isJieqiKingInCheck
} from '../../lib/jieqi-rules';
import {
  type ClientSocket,
  MAX_ROOM_MOVES,
  NO_CAPTURE_DRAW_PLIES,
  safeSend
} from '../security';
import { redactMoveRecordFor } from '../room-serialization';
import {
  MOVE_TIME_LIMIT,
  type InternalRoom,
  type RoomSession,
  broadcastPerRecipient,
  broadcastToRoom,
  clearRoomTimers,
  getPlayerByToken
} from './room-types';
import { createPerpetualCheckWarningChat, pushRoomChat } from './room-chat';

export interface ExecuteRoomMoveParams {
  ws: ClientSocket;
  move: Move;
  session: RoomSession;
  room: InternalRoom;
  settleElo: (
    room: InternalRoom,
    winner: PieceColor | 'draw',
    options?: { isDecisiveBoardResult?: boolean }
  ) => void;
}

export function executeRoomMove({
  ws,
  move,
  session,
  room,
  settleElo
}: ExecuteRoomMoveParams): void {
  if (session.isSpectator) return;
  if (!room.isGameStarted || room.isGameOver) return;

  const player = getPlayerByToken(room, session.token);
  if (!player || player.color !== room.turn) {
    safeSend(ws, { type: 'ERROR', message: 'Chưa tới lượt đi của bạn!' });
    return;
  }

  if (
    !move ||
    typeof move !== 'object' ||
    !Number.isInteger(move.fromR) ||
    !Number.isInteger(move.fromC) ||
    !Number.isInteger(move.toR) ||
    !Number.isInteger(move.toC) ||
    move.fromR < 0 ||
    move.fromR > 9 ||
    move.toR < 0 ||
    move.toR > 9 ||
    move.fromC < 0 ||
    move.fromC > 8 ||
    move.toC < 0 ||
    move.toC > 8
  ) {
    safeSend(ws, { type: 'ERROR', message: 'Tọa độ nước đi không hợp lệ!' });
    return;
  }

  const cleanMove: Move = {
    fromR: move.fromR,
    fromC: move.fromC,
    toR: move.toR,
    toC: move.toC
  };

  const movingPiece = room.board[cleanMove.fromR]?.[cleanMove.fromC];
  if (!movingPiece || !movingPiece.startsWith(`${player.color}_`)) {
    safeSend(ws, { type: 'ERROR', message: 'Không thể đi quân của đối thủ!' });
    return;
  }

  const isJieqi = room.variant === 'jieqi';
  const legalMoves = isJieqi
    ? getJieqiLegalMoves(room.board, cleanMove.fromR, cleanMove.fromC)
    : getLegalMoves(room.board, cleanMove.fromR, cleanMove.fromC);
  const isValid = legalMoves.some((m) => m.toR === cleanMove.toR && m.toC === cleanMove.toC);

  if (!isValid) {
    safeSend(ws, { type: 'ERROR', message: 'Nước đi không hợp lệ!' });
    return;
  }

  const capturedPiece = room.board[cleanMove.toR][cleanMove.toC];
  let nextBoard: (string | null)[][];
  let revealedPiece: string | null = null;
  let capturedActual: string | null = null;

  if (isJieqi && room.hiddenBoard) {
    const res = executeJieqiMove(room.board, room.hiddenBoard, cleanMove);
    nextBoard = res.newBoard;
    room.hiddenBoard = res.newHiddenBoard;
    revealedPiece = res.revealedPiece;
    capturedActual = res.capturedActual;
  } else {
    nextBoard = room.board.map((r) => [...r]);
    nextBoard[cleanMove.toR][cleanMove.toC] = movingPiece;
    nextBoard[cleanMove.fromR][cleanMove.fromC] = null;
    capturedActual = capturedPiece;
  }

  const boardBefore = room.board;
  const nextTurn: PieceColor = room.turn === 'r' ? 'b' : 'r';
  const inCheck = isJieqi
    ? isJieqiKingInCheck(nextBoard, nextTurn)
    : isKingInCheck(nextBoard, nextTurn);

  const moveNotation = isJieqi
    ? formatJieqiNotation(boardBefore, cleanMove, revealedPiece, inCheck)
    : formatNotation(boardBefore, cleanMove, inCheck);

  room.board = nextBoard;
  room.lastMove = cleanMove;
  room.turn = nextTurn;
  room.inCheck = inCheck;
  room.drawOffer = null;

  const historyBeforeThis = room.moveHistory.slice();
  const moveRecord: MoveRecord = {
    move: cleanMove,
    piece: movingPiece,
    captured: capturedPiece,
    revealedPiece,
    capturedActual,
    notation: moveNotation
  };
  room.moveHistory.push(moveRecord);

  // Check mate/stalemate before perpetual check so a mating check always wins.
  const nextLegalMoves = isJieqi
    ? getAllJieqiLegalMoves(nextBoard, nextTurn)
    : getAllLegalMoves(nextBoard, nextTurn);
  if (nextLegalMoves.length === 0 && !room.isGameOver) {
    room.isGameOver = true;
    room.finishedAt = Date.now();
    room.winner = player.color;
    const winnerName = player.color === 'r' ? 'Đỏ' : 'Đen';
    room.gameOverReason = inCheck
      ? `Chiếu bí! Bên ${winnerName} đã giành chiến thắng.`
      : `Khốn bí (Hết nước đi)! Bên ${winnerName} đã giành chiến thắng.`;
    clearRoomTimers(room);
    settleElo(room, room.winner, { isDecisiveBoardResult: true });
  }

  if (!room.isGameOver && inCheck) {
    const perpetual = detectPerpetualCheck(
      historyBeforeThis,
      { ...cleanMove, captured: capturedPiece },
      movingPiece,
      nextBoard,
      true,
      player.color
    );

    if (perpetual.status === 'loss') {
      room.isGameOver = true;
      room.finishedAt = Date.now();
      room.winner = nextTurn;
      const checkerName = player.color === 'r' ? 'Đỏ' : 'Đen';
      const winnerName = nextTurn === 'r' ? 'Đỏ' : 'Đen';
      room.gameOverReason = `Phạm luật Trường chiếu! Bên ${checkerName} chiếu lặp lại ${perpetual.repeatCount} lần không đổi nước và bị xử Thua. Bên ${winnerName} giành chiến thắng.`;
      clearRoomTimers(room);
      settleElo(room, nextTurn);
    } else if (perpetual.status === 'mutual_draw') {
      room.isGameOver = true;
      room.finishedAt = Date.now();
      room.winner = 'draw';
      room.gameOverReason =
        'Hòa cờ (Lưỡng chiếu lặp lại)! Cả hai bên liên tục chiếu Tướng không thay đổi thế cờ.';
      clearRoomTimers(room);
      settleElo(room, 'draw');
    } else if (perpetual.status === 'warning') {
      const warnMsg = createPerpetualCheckWarningChat(player.color);
      pushRoomChat(room, warnMsg);
      broadcastToRoom(room, {
        type: 'CHAT_BROADCAST',
        message: warnMsg
      });
    }
  }

  if (!room.isGameOver) {
    let nonCapturePlies = 0;
    for (let i = room.moveHistory.length - 1; i >= 0; i--) {
      if (room.moveHistory[i]?.captured) {
        break;
      }
      nonCapturePlies += 1;
    }

    if (nonCapturePlies >= NO_CAPTURE_DRAW_PLIES) {
      room.isGameOver = true;
      room.finishedAt = Date.now();
      room.winner = 'draw';
      room.gameOverReason = 'Hòa cờ theo luật 60 hiệp không ăn quân!';
      clearRoomTimers(room);
      settleElo(room, 'draw');
    } else if (room.moveHistory.length >= MAX_ROOM_MOVES) {
      room.isGameOver = true;
      room.finishedAt = Date.now();
      room.winner = 'draw';
      room.gameOverReason = 'Hòa cờ do đạt giới hạn số nước tối đa (400 nước).';
      clearRoomTimers(room);
      settleElo(room, 'draw');
    }
  }

  room.turnTimer = room.moveTimeLimit || MOVE_TIME_LIMIT;

  broadcastPerRecipient(room, (viewerColor) => {
    const redacted = redactMoveRecordFor(moveRecord, viewerColor, isJieqi);
    return {
      type: 'MOVE_BROADCAST',
      move: cleanMove,
      notation: moveNotation,
      board: room.board.map((row) => [...row]),
      turn: room.turn,
      inCheck: room.inCheck,
      redTimer: room.redTimer,
      blackTimer: room.blackTimer,
      turnTimer: room.turnTimer,
      lastMoveRecord: redacted,
      moveCount: room.moveHistory.length,
      byColor: player.color,
      capturedPiece,
      revealedPiece,
      capturedActualPiece: redacted.capturedActual ?? null
    };
  });

  if (room.isGameOver) {
    broadcastToRoom(room, {
      type: 'GAME_OVER',
      winner: room.winner!,
      reason: room.gameOverReason!,
      redEloDelta: room.redEloDelta,
      blackEloDelta: room.blackEloDelta
    });
  }
}
