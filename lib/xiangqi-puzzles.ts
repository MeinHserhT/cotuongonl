import type { Move, PieceColor } from './xiangqi-types';

export type PuzzleDifficulty = 'easy' | 'medium' | 'hard';

export interface XiangqiPuzzle {
  id: string;
  slug: string;
  title: string;
  difficulty: PuzzleDifficulty;
  movesToMate: number; // 1, 2, or 3
  fen: string; // standard 10-row Xiangqi FEN board placement matching boardToFen in lib/xiangqi-types.ts
  sideToMove: PieceColor; // 'r'
  solution: Move[]; // alternating: [playerMove1, oppReply1, playerMove2, ...] ending in checkmate
  hintText: string; // Vietnamese hint
  explanation: string; // Vietnamese tactical explanation
  category: string;
}

const FEN_CHAR_TO_PIECE_TYPE: Record<string, string> = {
  k: 'k',
  a: 'a',
  e: 'e',
  b: 'e', // alias for standard UCCI FEN elephant/bishop
  h: 'h',
  n: 'h', // alias for standard UCCI FEN horse/knight
  r: 'r',
  c: 'c',
  p: 'p',
};

/**
 * Exact inverse of `boardToFen` in `lib/xiangqi-types.ts`.
 * Accepts either a 10-row board placement string or a full FEN string with side-to-move suffix.
 */
export function fenToBoard(fen: string): (string | null)[][] {
  const placement = fen.trim().split(/\s+/)[0] ?? '';
  const rows = placement.split('/');
  if (rows.length !== 10) {
    throw new Error(`Invalid Xiangqi FEN: expected 10 rows, got ${rows.length}`);
  }

  const board: (string | null)[][] = [];
  for (let r = 0; r < 10; r++) {
    const row: (string | null)[] = [];
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '9') {
        const emptyCount = Number(ch);
        for (let i = 0; i < emptyCount; i++) {
          row.push(null);
        }
      } else {
        const lower = ch.toLowerCase();
        const pieceType = FEN_CHAR_TO_PIECE_TYPE[lower];
        if (!pieceType) {
          throw new Error(`Invalid FEN character '${ch}' at row ${r}`);
        }
        const color: PieceColor = ch === ch.toUpperCase() ? 'r' : 'b';
        row.push(`${color}_${pieceType}`);
      }
    }
    if (row.length !== 9) {
      throw new Error(`Invalid Xiangqi FEN row ${r}: expected 9 columns, got ${row.length}`);
    }
    board.push(row);
  }
  return board;
}

export const XIANGQI_PUZZLES: XiangqiPuzzle[] = [
  // =========================================================================
  // EASY — 8 puzzles (Mate in 1)
  // =========================================================================
  {
    id: 'puzzle-01',
    slug: 'bach-kiem-tuong',
    title: 'Bạch Kiểm Tướng',
    difficulty: 'easy',
    movesToMate: 1,
    fen: '3rkh3/4h4/2e6/r8/4R4/9/9/9/9/3AK1E2',
    sideToMove: 'r',
    solution: [{ fromR: 4, fromC: 4, toR: 1, toC: 4 }],
    hintText: 'Tướng Đỏ đang khống chế lộ 5. Hãy dùng Xe đâm thẳng vào trung tâm!',
    explanation:
      'Xe 5 tiến 3 chém Mã chiếu bí. Tướng Đen không thể ăn Xe vì phạm luật Lộ Mặt Tướng (Bạch Kiểm Tướng), còn hai cánh trái phải bị chính quân nhà cản lối.',
    category: 'Bạch kiểm tướng',
  },
  {
    id: 'puzzle-02',
    slug: 'song-xe-thac',
    title: 'Song Xe Thác',
    difficulty: 'easy',
    movesToMate: 1,
    fen: '4k4/2R6/3a1a3/7R1/9/9/9/9/9/5K3',
    sideToMove: 'r',
    solution: [{ fromR: 3, fromC: 7, toR: 0, toC: 7 }],
    hintText: 'Một Xe đã khóa chặt tuyến 2. Hãy đưa Xe còn lại tiến thẳng xuống đáy!',
    explanation:
      'Xe 2 tiến 3 chiếu sát đáy. Xe còn lại ở hàng 2 bịt kín đường xuống của Tướng Đen, tạo thành sát chiêu Song Xe Thác kinh điển.',
    category: 'Song Xe đoạt mệnh',
  },
  {
    id: 'puzzle-03',
    slug: 'phao-trung-sat',
    title: 'Pháo Trùng Đáy',
    difficulty: 'easy',
    movesToMate: 1,
    fen: '2ek1C3/1R2a4/9/7C1/9/9/9/9/9/5K3',
    sideToMove: 'r',
    solution: [{ fromR: 3, fromC: 7, toR: 0, toC: 7 }],
    hintText: 'Đưa quân Pháo sau lên cùng hàng đáy với Pháo trước để tạo thế Trùng Pháo.',
    explanation:
      'Pháo 2 tiến 3 hình thành Trùng Pháo ngang đáy. Tướng Đen không thể sang phải vì vẫn dính chiếu Pháo, cũng không thể xuống hàng 2 do Xe Đỏ khống chế.',
    category: 'Pháo trùng',
  },
  {
    id: 'puzzle-04',
    slug: 'ma-hau-phao',
    title: 'Mã Hậu Pháo',
    difficulty: 'easy',
    movesToMate: 1,
    fen: '4k4/9/4H4/9/7C1/9/2p6/9/9/3KA4',
    sideToMove: 'r',
    solution: [{ fromR: 4, fromC: 7, toR: 4, toC: 4 }],
    hintText: 'Mã Đỏ đã khóa hai ô trái phải của Tướng Đen. Hãy bình Pháo vào trung lộ làm ngòi!',
    explanation:
      'Pháo 2 bình 5 tạo sát chiêu Mã Hậu Pháo trứ danh: Mã vừa làm ngòi cho Pháo chiếu dọc lộ 5, vừa khống chế hai cửa thoát bên cánh của Tướng Đen.',
    category: 'Mã hậu Pháo',
  },
  {
    id: 'puzzle-05',
    slug: 'ngo-tao-ma',
    title: 'Ngọa Tào Mã',
    difficulty: 'easy',
    movesToMate: 1,
    fen: '4ka3/4a4/9/1H7/3R5/9/9/9/9/5K3',
    sideToMove: 'r',
    solution: [{ fromR: 3, fromC: 1, toR: 1, toC: 2 }],
    hintText: 'Nhảy Mã vào vị trí Ngọa Tào (sát góc cung Tướng) để phối hợp với Xe lộ 6.',
    explanation:
      'Mã 8 tiến 7 (Ngọa Tào Mã) chiếu tướng. Tướng Đen không thể chạy sang trái vì Xe Đỏ khống chế cột 4, còn phía dưới và bên phải đã bị chính Sĩ Đen chặn kín.',
    category: 'Sát chiêu 1 nước',
  },
  {
    id: 'puzzle-06',
    slug: 'quai-giac-ma',
    title: 'Quải Giác Mã',
    difficulty: 'easy',
    movesToMate: 1,
    fen: '3akr3/4h4/9/9/4H4/9/9/9/9/3K5',
    sideToMove: 'r',
    solution: [{ fromR: 4, fromC: 4, toR: 2, toC: 3 }],
    hintText: 'Nhảy Mã vào góc cung Tướng (Quải Giác Mã) để chiếu bí khi Tướng Đen bị quân nhà vây kín!',
    explanation:
      'Mã 5 tiến 6 nhảy vào góc sĩ tượng (Quải Giác Mã) chiếu bí. Tướng Đen không thể di chuyển vì cả ba hướng thoát đều bị chính Sĩ, Xe và Mã nhà bít kín.',
    category: 'Sát chiêu 1 nước',
  },
  {
    id: 'puzzle-07',
    slug: 'thiet-mon-thuyen',
    title: 'Thiết Môn Thuyên',
    difficulty: 'easy',
    movesToMate: 1,
    fen: '3ak4/4a4/5R3/4P4/9/4C4/9/9/9/5K3',
    sideToMove: 'r',
    solution: [{ fromR: 2, fromC: 5, toR: 0, toC: 5 }],
    hintText: 'Sĩ Đen ở tâm cung đang bị Pháo đầu ghim cứng. Hãy đưa Xe tiến thẳng đáy khóa cửa cung!',
    explanation:
      'Xe 4 tiến 2 khóa chặt cửa cung (Thiết Môn Thuyên). Sĩ Đen ở tâm cung không dám ăn Xe vì sẽ hở mặt Pháo đầu, còn Tướng Đen cũng không thể ăn Xe vì phạm mặt Tướng Đỏ lộ 4.',
    category: 'Sát chiêu 1 nước',
  },
  {
    id: 'puzzle-08',
    slug: 'song-tot-lien-hoan',
    title: 'Song Tốt Đoạt Mệnh',
    difficulty: 'easy',
    movesToMate: 1,
    fen: '3k5/2P6/3P1a3/9/9/9/9/9/9/3AK4',
    sideToMove: 'r',
    solution: [{ fromR: 2, fromC: 3, toR: 1, toC: 3 }],
    hintText: 'Tướng Đỏ khóa chặt trung lộ. Hãy đẩy Tốt tiến 1 bước có Tốt cánh bảo vệ!',
    explanation:
      'Binh 6 tiến 1 chiếu sát. Hai Tốt liên hoàn yểm trợ nhau khiến Tướng Đen không thể ăn, đồng thời không thể bình vào lộ 5 vì gặp mặt Tướng Đỏ.',
    category: 'Tàn cuộc kinh điển',
  },

  // =========================================================================
  // MEDIUM — 7 puzzles (Mate in 2)
  // =========================================================================
  {
    id: 'puzzle-09',
    slug: 'song-xe-lien-hoan',
    title: 'Song Xe Liên Hoàn',
    difficulty: 'medium',
    movesToMate: 2,
    fen: '9/4k4/2R4R1/9/9/9/9/9/9/5K3',
    sideToMove: 'r',
    solution: [
      { fromR: 2, fromC: 7, toR: 1, toC: 7 },
      { fromR: 1, fromC: 4, toR: 0, toC: 4 },
      { fromR: 2, fromC: 2, toR: 0, toC: 2 },
    ],
    hintText: 'Dùng một Xe chiếu ép Tướng Đen lùi về tuyến đáy trước, rồi Xe kia kết liễu.',
    explanation:
      'Xe 2 tiến 1 chiếu buộc Tướng Đen thoái 1 về hàng đáy (tuyến 3 đã bị Xe 7 khóa). Sau đó Xe 7 tiến 2 hoàn thành sát chiêu Song Xe Thác.',
    category: 'Song Xe đoạt mệnh',
  },
  {
    id: 'puzzle-10',
    slug: 'thien-dia-phao',
    title: 'Thiên Địa Pháo',
    difficulty: 'medium',
    movesToMate: 2,
    fen: '4kH3/9/3P4C/4P4/9/7C1/9/9/9/5K3',
    sideToMove: 'r',
    solution: [
      { fromR: 5, fromC: 7, toR: 5, toC: 4 },
      { fromR: 0, fromC: 4, toR: 0, toC: 3 },
      { fromR: 2, fromC: 8, toR: 0, toC: 8 },
    ],
    hintText: 'Bình Pháo vào trung lộ chiếu ép Tướng Đen dạt cánh, rồi đưa Pháo biên lên đáy chiếu bí!',
    explanation:
      'Pháo 2 bình 5 tạo Pháo đầu chiếu ép Tướng Đen chạy sang lộ 4 (không dám ăn Mã vì lộ mặt Tướng Đỏ). Ngay sau đó Pháo 1 tiến 2 xuống đáy mượn Mã làm ngòi hoàn thành Thiên Địa Pháo tuyệt sát.',
    category: 'Pháo trùng',
  },
  {
    id: 'puzzle-11',
    slug: 'muon-tuong-sat-vuong',
    title: 'Mượn Tướng Sát Vương',
    difficulty: 'medium',
    movesToMate: 2,
    fen: '4kh3/4a2R1/9/9/3H5/9/9/9/9/4K4',
    sideToMove: 'r',
    solution: [
      { fromR: 1, fromC: 7, toR: 1, toC: 4 },
      { fromR: 0, fromC: 4, toR: 0, toC: 3 },
      { fromR: 4, fromC: 3, toR: 2, toC: 2 },
    ],
    hintText: 'Dùng Xe chém Sĩ tâm nhờ mặt Tướng Đỏ, ép Tướng Đen dạt cánh rồi nhảy Mã sát cục!',
    explanation:
      'Xe 2 bình 5 chém Sĩ chiếu tướng (Tướng Đen không dám ăn vì lộ mặt Tướng Đỏ), buộc Tướng Đen bình 4. Tiếp theo Mã 6 tiến 7 chiếu bí khi Xe Đỏ khóa hàng 2 và Tướng Đỏ giữ lộ 5.',
    category: 'Bạch kiểm tướng',
  },
  {
    id: 'puzzle-12',
    slug: 'xe-ma-lanh-sat',
    title: 'Xe Mã Lãnh Sát',
    difficulty: 'medium',
    movesToMate: 2,
    fen: '4k4/4a4/R2P5/1H7/9/9/9/9/9/5K3',
    sideToMove: 'r',
    solution: [
      { fromR: 3, fromC: 1, toR: 1, toC: 2 },
      { fromR: 0, fromC: 4, toR: 0, toC: 3 },
      { fromR: 2, fromC: 0, toR: 0, toC: 0 },
    ],
    hintText: 'Nhảy Ngọa Tào Mã ép Tướng Đen chạy sang trái, rồi đưa Xe biên tiến thẳng đáy!',
    explanation:
      'Mã 8 tiến 7 chiếu ép Tướng Đen chạy sang lộ 4 (lộ 6 đã bị Tướng Đỏ khóa). Xe 9 tiến 2 xuống đáy chiếu bí, còn ô xuống bị Tốt Đỏ kiểm soát hoàn toàn.',
    category: 'Mã hậu Pháo',
  },
  {
    id: 'puzzle-13',
    slug: 'song-ma-am-tuyen',
    title: 'Song Mã Ẩm Tuyền',
    difficulty: 'medium',
    movesToMate: 2,
    fen: '3a5/3ka4/5P3/9/9/1H7/3H5/9/9/5K3',
    sideToMove: 'r',
    solution: [
      { fromR: 5, fromC: 1, toR: 3, toC: 2 },
      { fromR: 1, fromC: 3, toR: 2, toC: 3 },
      { fromR: 6, fromC: 3, toR: 4, toC: 4 },
    ],
    hintText: 'Dùng Mã cánh trái nhảy chiếu ép Tướng Đen lên lầu 3, rồi tung Mã thứ hai khóa cổ!',
    explanation:
      'Mã 8 tiến 7 chiếu ép Tướng Đen tiến 1 lên tuyến 3. Sau đó Mã 6 tiến 5 chiếu bí: Mã trước khóa ô lùi, còn Tốt Đỏ giữ chặt ô bình sang trung lộ (Song Mã Ẩm Tuyền).',
    category: 'Tàn cuộc kinh điển',
  },
  {
    id: 'puzzle-14',
    slug: 'phao-ma-tranh-cong',
    title: 'Pháo Mã Tranh Công',
    difficulty: 'medium',
    movesToMate: 2,
    fen: '3k5/9/3P5/2H6/7C1/9/9/9/9/5K3',
    sideToMove: 'r',
    solution: [
      { fromR: 3, fromC: 2, toR: 2, toC: 4 },
      { fromR: 0, fromC: 3, toR: 0, toC: 4 },
      { fromR: 4, fromC: 7, toR: 4, toC: 4 },
    ],
    hintText: 'Nhảy Mã vào trung lộ ép Tướng Đen vào trục giữa, rồi bình Pháo hoàn thành Mã Hậu Pháo!',
    explanation:
      'Mã 7 tiến 5 chiếu ép Tướng Đen bình 5 (Tốt Đỏ đã chặn đường xuống). Kế tiếp Pháo 2 bình 5 lập tức tạo thế Mã Hậu Pháo tuyệt sát.',
    category: 'Mã hậu Pháo',
  },
  {
    id: 'puzzle-15',
    slug: 'trung-phao-doat-menh',
    title: 'Trùng Pháo Đoạt Mệnh',
    difficulty: 'medium',
    movesToMate: 2,
    fen: '2e2C3/3k5/1RP6/7C1/9/9/9/9/9/4K4',
    sideToMove: 'r',
    solution: [
      { fromR: 2, fromC: 1, toR: 1, toC: 1 },
      { fromR: 1, fromC: 3, toR: 0, toC: 3 },
      { fromR: 3, fromC: 7, toR: 0, toC: 7 },
    ],
    hintText: 'Dùng Xe chiếu hàng 2 đẩy Tướng Đen về đáy, sau đó đưa Pháo lên tạo Trùng Pháo ngang!',
    explanation:
      'Xe 8 tiến 1 chiếu buộc Tướng Đen thoái về đáy (Tốt Đỏ chặn ô tiến, Tướng Đỏ giữ lộ 5). Pháo 2 tiến 3 lập thành Trùng Pháo ngang đáy không thể hóa giải.',
    category: 'Pháo trùng',
  },

  // =========================================================================
  // HARD — 5 puzzles (Mate in 3)
  // =========================================================================
  {
    id: 'puzzle-16',
    slug: 'dai-dao-xuyen-tam',
    title: 'Đại Đao Xuyên Tâm',
    difficulty: 'hard',
    movesToMate: 3,
    fen: '3hkh3/1R2r2R1/3aPa3/9/9/9/9/9/9/4K4',
    sideToMove: 'r',
    solution: [
      { fromR: 1, fromC: 1, toR: 1, toC: 4 },
      { fromR: 2, fromC: 3, toR: 1, toC: 4 },
      { fromR: 1, fromC: 7, toR: 1, toC: 4 },
      { fromR: 2, fromC: 5, toR: 1, toC: 4 },
      { fromR: 2, fromC: 4, toR: 1, toC: 4 },
    ],
    hintText: 'Đừng tiếc quân! Phế liên tiếp cả hai Xe vào tâm cung để Tốt Đỏ kết liễu bằng mặt Tướng.',
    explanation:
      'Sát chiêu phế song Xe kinh điển: Xe 8 bình 5 ăn Xe (buộc Sĩ ăn lên), Xe 2 bình 5 tiếp tục phế (buộc Sĩ còn lại ăn lên), cuối cùng Binh 5 tiến 1 chém Sĩ chiếu bí nhờ mặt Tướng Đỏ.',
    category: 'Bạch kiểm tướng',
  },
  {
    id: 'puzzle-17',
    slug: 'song-xe-doat-thanh',
    title: 'Song Xe Đoạt Thành',
    difficulty: 'hard',
    movesToMate: 3,
    fen: '9/9/4k4/1R5R1/2e6/9/9/9/9/4AK3',
    sideToMove: 'r',
    solution: [
      { fromR: 3, fromC: 1, toR: 2, toC: 1 },
      { fromR: 2, fromC: 4, toR: 1, toC: 4 },
      { fromR: 3, fromC: 7, toR: 1, toC: 7 },
      { fromR: 1, fromC: 4, toR: 0, toC: 4 },
      { fromR: 2, fromC: 1, toR: 0, toC: 1 },
    ],
    hintText: 'Lần lượt dùng hai Xe bậc thang ép Tướng Đen lùi từng tuyến một cho tới đáy!',
    explanation:
      'Kỹ thuật Song Xe Thác 3 nhịp chuẩn mực: Xe 8 tiến 1 đẩy Tướng lên tuyến 2, Xe 2 tiến 2 đẩy tiếp về đáy, và Xe 8 tiến 2 khóa sổ tuyệt sát.',
    category: 'Song Xe đoạt mệnh',
  },
  {
    id: 'puzzle-18',
    slug: 'xe-phao-ma-lien-sat',
    title: 'Xe Pháo Mã Liên Sát',
    difficulty: 'hard',
    movesToMate: 3,
    fen: '5C3/4k4/7R1/1H2P4/9/8C/9/9/9/5K3',
    sideToMove: 'r',
    solution: [
      { fromR: 2, fromC: 7, toR: 1, toC: 7 },
      { fromR: 1, fromC: 4, toR: 0, toC: 4 },
      { fromR: 3, fromC: 1, toR: 1, toC: 2 },
      { fromR: 0, fromC: 4, toR: 0, toC: 3 },
      { fromR: 5, fromC: 8, toR: 0, toC: 8 },
    ],
    hintText: 'Xe chiếu ép Tướng về đáy, Mã nhảy Ngọa Tào đuổi Tướng sang trái, rồi Pháo biên lên đáy tạo Trùng Pháo!',
    explanation:
      'Ba binh chủng phối hợp nhịp nhàng: Xe 2 tiến 1 ép Tướng Đen về đáy (Tốt Đỏ khóa ô tiến); Mã 8 tiến 7 chiếu buộc Tướng bình 4 (không dám ăn Pháo đáy vì lộ mặt Tướng Đỏ); cuối cùng Pháo 1 tiến 5 tạo thế Trùng Pháo ngang đáy tuyệt sát.',
    category: 'Mã hậu Pháo',
  },
  {
    id: 'puzzle-19',
    slug: 'hoa-tam-tuong',
    title: 'Lão Tốt Đoạt Cung',
    difficulty: 'hard',
    movesToMate: 3,
    fen: '5a3/4k4/1R1P5/4P4/6H2/9/9/9/9/5K3',
    sideToMove: 'r',
    solution: [
      { fromR: 2, fromC: 1, toR: 1, toC: 1 },
      { fromR: 1, fromC: 4, toR: 0, toC: 4 },
      { fromR: 4, fromC: 6, toR: 2, toC: 5 },
      { fromR: 0, fromC: 4, toR: 0, toC: 3 },
      { fromR: 2, fromC: 3, toR: 1, toC: 3 },
    ],
    hintText: 'Xe ép Tướng về đáy, Mã nhảy Quải Giác dồn Tướng sang trái, rồi đẩy Tốt áp sát mặt Tướng!',
    explanation:
      'Xe 8 tiến 1 đẩy Tướng Đen về đáy (Tốt 5 khóa đường tiến), Mã 3 tiến 4 (Quải Giác Mã) ép Tướng bình 4. Cuối cùng Binh 6 tiến 1 áp sát chiếu bí nhờ Xe hàng 2 bảo vệ và Mã giữ kín cửa về lộ 5.',
    category: 'Tàn cuộc kinh điển',
  },
  {
    id: 'puzzle-20',
    slug: 'lien-hoan-truy-sat',
    title: 'Liên Hoàn Truy Sát',
    difficulty: 'hard',
    movesToMate: 3,
    fen: '5a3/4k4/7R1/1H2P4/3C5/9/7C1/9/9/5K3',
    sideToMove: 'r',
    solution: [
      { fromR: 2, fromC: 7, toR: 1, toC: 7 },
      { fromR: 1, fromC: 4, toR: 0, toC: 4 },
      { fromR: 3, fromC: 1, toR: 1, toC: 2 },
      { fromR: 0, fromC: 4, toR: 0, toC: 3 },
      { fromR: 6, fromC: 7, toR: 6, toC: 3 },
    ],
    hintText: 'Dùng Xe và Ngọa Tào Mã lùa Tướng Đen vào đúng lộ 6, nơi song Pháo đang chờ sẵn!',
    explanation:
      'Xe 2 tiến 1 ép Tướng về đáy, Mã 8 tiến 7 (Ngọa Tào) đuổi Tướng sang lộ 4 (bên phải bị Sĩ cản). Cuối cùng Pháo 2 bình 6 tạo thế Trùng Pháo dọc chiếu bí trong khi Mã vẫn giữ kín cửa về lộ 5.',
    category: 'Pháo trùng',
  },
];

export function getPuzzleBySlug(slug: string): XiangqiPuzzle | undefined {
  return XIANGQI_PUZZLES.find((puzzle) => puzzle.slug === slug);
}

export function getDailyPuzzle(date: Date = new Date()): XiangqiPuzzle {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const daySeed = Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
  const index = ((daySeed % XIANGQI_PUZZLES.length) + XIANGQI_PUZZLES.length) % XIANGQI_PUZZLES.length;
  return XIANGQI_PUZZLES[index];
}
