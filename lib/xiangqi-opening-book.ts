import { PieceColor, Move, BotDifficulty, boardToFen } from './xiangqi-types';
import { getLegalMoves } from './xiangqi-rules';

export interface BookMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  weight: number;
  openingId: string;
  openingName: string;
  moveVn: string;
  notes?: string;
}

export const OPENING_BOOK: Record<string, BookMove[]> = {
  'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR r': [
    {
      fromR: 7, fromC: 7, toR: 7, toC: 4, weight: 50,
      openingId: 'trung-phao', openingName: 'Pháo Đầu (Hữu Pháo)', moveVn: 'Pháo 2 bình 5',
      notes: 'Thế cờ tấn công phổ biến nhất (chiếm 50% lựa chọn)'
    },
    {
      fromR: 7, fromC: 1, toR: 7, toC: 4, weight: 18,
      openingId: 'trung-phao', openingName: 'Pháo Đầu (Tả Pháo)', moveVn: 'Pháo 8 bình 5',
      notes: 'Trung Pháo cánh trái bất ngờ'
    },
    {
      fromR: 6, fromC: 2, toR: 5, toC: 2, weight: 14,
      openingId: 'tien-nhan-chi-lo', openingName: 'Tiên Nhân Chỉ Lộ', moveVn: 'Binh 7 tiến 1',
      notes: 'Ném đá dò đường, mở lộ cho Mã 8'
    },
    {
      fromR: 6, fromC: 6, toR: 5, toC: 6, weight: 8,
      openingId: 'tien-nhan-chi-lo', openingName: 'Tiên Nhân Chỉ Lộ', moveVn: 'Binh 3 tiến 1',
      notes: 'Tấn Binh 3 thăm dò ý đồ đối thủ'
    },
    {
      fromR: 9, fromC: 6, toR: 7, toC: 4, weight: 5,
      openingId: 'phi-tuong-cuoc', openingName: 'Phi Tượng Cuộc', moveVn: 'Tượng 3 tiến 5',
      notes: 'Lấy nhu thắng cương, củng cố trung tâm'
    },
    {
      fromR: 9, fromC: 7, toR: 7, toC: 6, weight: 3,
      openingId: 'khoi-ma-cuoc', openingName: 'Khởi Mã Cuộc', moveVn: 'Mã 2 tiến 3',
      notes: 'Phát triển Mã chính quy, chắc chắn'
    },
    {
      fromR: 7, fromC: 7, toR: 7, toC: 3, weight: 2,
      openingId: 'qua-cung-phao', openingName: 'Quá Cung Pháo', moveVn: 'Pháo 2 bình 6',
      notes: 'Dồn hỏa lực sang một cánh'
    }
  ],
  'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C4/9/RHEAKAEHR b': [
    {
      fromR: 0, fromC: 7, toR: 2, toC: 6, weight: 55,
      openingId: 'binh-phong-ma', openingName: 'Bình Phong Mã (Tả Mã)', moveVn: 'Mã 8 tiến 7',
      notes: 'Phản đòn tối ưu và kiên cố nhất chống Pháo Đầu'
    },
    {
      fromR: 0, fromC: 1, toR: 2, toC: 2, weight: 20,
      openingId: 'binh-phong-ma', openingName: 'Bình Phong Mã (Hữu Mã)', moveVn: 'Mã 2 tiến 3',
      notes: 'Lên Mã 2 giữ chốt chuẩn bị Bình Phong'
    },
    {
      fromR: 2, fromC: 7, toR: 2, toC: 4, weight: 15,
      openingId: 'thuan-phao', openingName: 'Thuận Pháo', moveVn: 'Pháo 8 bình 5',
      notes: 'Hào sảng cùng vào Pháo đầu nghênh chiến'
    },
    {
      fromR: 2, fromC: 1, toR: 2, toC: 4, weight: 10,
      openingId: 'nghich-phao', openingName: 'Nghịch Pháo', moveVn: 'Pháo 2 bình 5',
      notes: 'Đối công sinh tử nghênh chiến ngược chiều'
    }
  ],
  'rheakae1r/9/1c4hc1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C4/9/RHEAKAEHR r': [
    {
      fromR: 9, fromC: 7, toR: 7, toC: 6, weight: 70,
      openingId: 'binh-phong-ma', openingName: 'Trung Pháo Đối Bình Phong Mã', moveVn: 'Mã 2 tiến 3',
      notes: 'Chính cuộc chuẩn mực của bên Tiên'
    },
    {
      fromR: 6, fromC: 2, toR: 5, toC: 2, weight: 18,
      openingId: 'binh-phong-ma', openingName: 'Trung Pháo Tiến Thất Binh', moveVn: 'Binh 7 tiến 1',
      notes: 'Thúc Chốt 7 hãm Mã đối phương'
    },
    {
      fromR: 6, fromC: 6, toR: 5, toC: 6, weight: 12,
      openingId: 'binh-phong-ma', openingName: 'Trung Pháo Tiến Tam Binh', moveVn: 'Binh 3 tiến 1',
      notes: 'Thúc Chốt 3 mở đường Mã'
    }
  ],
  'rheakae1r/9/1c4hc1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C1H2/9/RHEAKAE1R b': [
    {
      fromR: 0, fromC: 1, toR: 2, toC: 2, weight: 65,
      openingId: 'binh-phong-ma', openingName: 'Bình Phong Mã Liên Hoàn', moveVn: 'Mã 2 tiến 3',
      notes: 'Hoàn thành cặp Mã bảo vệ Chốt trung lộ kiên cố'
    },
    {
      fromR: 3, fromC: 6, toR: 4, toC: 6, weight: 20,
      openingId: 'binh-phong-ma', openingName: 'Bình Phong Mã Tiến Tốt 7', moveVn: 'Binh 7 tiến 1',
      notes: 'Tiến chốt giải phóng lộ Mã 8'
    },
    {
      fromR: 3, fromC: 2, toR: 4, toC: 2, weight: 15,
      openingId: 'binh-phong-ma', openingName: 'Bình Phong Mã Tiến Tốt 3', moveVn: 'Binh 3 tiến 1',
      notes: 'Tiến chốt phong tỏa lộ đối thủ'
    }
  ],
  'r1eakae1r/9/1ch3hc1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C1H2/9/RHEAKAE1R r': [
    {
      fromR: 9, fromC: 8, toR: 9, toC: 7, weight: 70,
      openingId: 'binh-phong-ma', openingName: 'Trung Pháo Trực Xa', moveVn: 'Xe 1 bình 2',
      notes: 'Xuất Trực Xa lộ 2 uy hiếp cánh phải'
    },
    {
      fromR: 6, fromC: 2, toR: 5, toC: 2, weight: 20,
      openingId: 'binh-phong-ma', openingName: 'Trung Pháo Thất Binh', moveVn: 'Binh 7 tiến 1',
      notes: 'Thúc Chốt 7 khống chế'
    },
    {
      fromR: 6, fromC: 6, toR: 5, toC: 6, weight: 10,
      openingId: 'binh-phong-ma', openingName: 'Trung Pháo Tam Binh', moveVn: 'Binh 3 tiến 1',
      notes: 'Thúc Chốt 3 ghìm chân Mã 2'
    }
  ],
  'r1eakae1r/9/1ch3hc1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C1H2/9/RHEAKAER1 b': [
    {
      fromR: 0, fromC: 8, toR: 0, toC: 7, weight: 65,
      openingId: 'binh-phong-ma', openingName: 'Bình Phong Mã Đối Trực Xa', moveVn: 'Xe 9 bình 8',
      notes: 'Xuất Trực Xa lộ 8 đối chọi sòng phẳng Xe Đỏ'
    },
    {
      fromR: 2, fromC: 7, toR: 4, toC: 7, weight: 20,
      openingId: 'binh-phong-ma', openingName: 'Bình Phong Mã Tuần Hà Pháo', moveVn: 'Pháo 8 tiến 2',
      notes: 'Pháo tuần hà phong tỏa tuyến bờ sông'
    },
    {
      fromR: 3, fromC: 6, toR: 4, toC: 6, weight: 15,
      openingId: 'binh-phong-ma', openingName: 'Bình Phong Mã Thất Binh', moveVn: 'Binh 7 tiến 1',
      notes: 'Tiến Chốt khai thông lộ Mã'
    }
  ],
  'r1eakaer1/9/1ch3hc1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C1H2/9/RHEAKAER1 r': [
    {
      fromR: 6, fromC: 2, toR: 5, toC: 2, weight: 55,
      openingId: 'binh-phong-ma', openingName: 'Trung Pháo Tiến Thất Binh Đối Bình Phong Mã', moveVn: 'Binh 7 tiến 1',
      notes: 'Biến thể kinh điển nhất của lịch sử cờ tướng'
    },
    {
      fromR: 6, fromC: 6, toR: 5, toC: 6, weight: 30,
      openingId: 'binh-phong-ma', openingName: 'Trung Pháo Tiến Tam Binh Đối Bình Phong Mã', moveVn: 'Binh 3 tiến 1',
      notes: 'Đòn đánh phong tỏa cánh phải đối thủ'
    },
    {
      fromR: 9, fromC: 7, toR: 3, toC: 7, weight: 15,
      openingId: 'binh-phong-ma', openingName: 'Quá Hà Xa (Xe qua sông)', moveVn: 'Xe 2 tiến 6',
      notes: 'Xe qua sông trực tiếp đe dọa hàng chốt'
    }
  ],
  'rheakaehr/9/1c2c4/p1p1p1p1p/9/9/P1P1P1P1P/1C2C4/9/RHEAKAEHR r': [
    {
      fromR: 9, fromC: 7, toR: 7, toC: 6, weight: 70,
      openingId: 'thuan-phao', openingName: 'Thuận Pháo Chính Cuộc', moveVn: 'Mã 2 tiến 3',
      notes: 'Lên Mã giữ chốt đầu vững chắc'
    },
    {
      fromR: 9, fromC: 8, toR: 8, toC: 8, weight: 20,
      openingId: 'thuan-phao', openingName: 'Thuận Pháo Hoành Xa', moveVn: 'Xe 1 tiến 1',
      notes: 'Xuất Hoành Xa trước tranh tiên'
    },
    {
      fromR: 6, fromC: 2, toR: 5, toC: 2, weight: 10,
      openingId: 'thuan-phao', openingName: 'Thuận Pháo Thất Binh', moveVn: 'Binh 7 tiến 1',
      notes: 'Tiến chốt thông đường Mã'
    }
  ],
  'rheakaehr/9/1c2c4/p1p1p1p1p/9/9/P1P1P1P1P/1C2C1H2/9/RHEAKAE1R b': [
    {
      fromR: 0, fromC: 7, toR: 2, toC: 6, weight: 65,
      openingId: 'thuan-phao', openingName: 'Thuận Pháo Trực Xa Đối Hoành Xa', moveVn: 'Mã 8 tiến 7',
      notes: 'Lên Mã bảo vệ Chốt đầu sòng phẳng'
    },
    {
      fromR: 0, fromC: 8, toR: 1, toC: 8, weight: 25,
      openingId: 'thuan-phao', openingName: 'Thuận Pháo Hoành Xa', moveVn: 'Xe 9 tiến 1',
      notes: 'Hoành Xa cơ động chuyển cánh đánh úp'
    },
    {
      fromR: 0, fromC: 1, toR: 2, toC: 2, weight: 10,
      openingId: 'thuan-phao', openingName: 'Thuận Pháo Đơn Đề', moveVn: 'Mã 2 tiến 3',
      notes: 'Củng cố cánh trái'
    }
  ],
  'rheakae1r/9/1c2c1h2/p1p1p1p1p/9/9/P1P1P1P1P/1C2C1H2/9/RHEAKAE1R r': [
    {
      fromR: 9, fromC: 8, toR: 9, toC: 7, weight: 75,
      openingId: 'thuan-phao', openingName: 'Thuận Pháo Trực Xa Xuất Kích', moveVn: 'Xe 1 bình 2',
      notes: 'Chiếm cứ lộ 2 trọng yếu'
    },
    {
      fromR: 9, fromC: 1, toR: 7, toC: 2, weight: 25,
      openingId: 'thuan-phao', openingName: 'Thuận Pháo Lưỡng Mã', moveVn: 'Mã 8 tiến 7',
      notes: 'Lên đôi Mã giữ trung lộ'
    }
  ],
  'rheakaehr/9/4c2c1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C4/9/RHEAKAEHR r': [
    {
      fromR: 9, fromC: 7, toR: 7, toC: 6, weight: 65,
      openingId: 'nghich-phao', openingName: 'Nghịch Pháo Đối Công', moveVn: 'Mã 2 tiến 3',
      notes: 'Phát triển Mã giữ vững cứ điểm'
    },
    {
      fromR: 9, fromC: 8, toR: 8, toC: 8, weight: 25,
      openingId: 'nghich-phao', openingName: 'Nghịch Pháo Hoành Xa', moveVn: 'Xe 1 tiến 1',
      notes: 'Xuất Hoành Xa công phá cánh yếu của Nghịch Pháo'
    },
    {
      fromR: 6, fromC: 6, toR: 5, toC: 6, weight: 10,
      openingId: 'nghich-phao', openingName: 'Nghịch Pháo Tam Binh', moveVn: 'Binh 3 tiến 1',
      notes: 'Mở đường cho Mã nhảy'
    }
  ],
  'rheakaehr/9/1c5c1/p1p1p1p1p/9/2P6/P3P1P1P/1C5C1/9/RHEAKAEHR b': [
    {
      fromR: 3, fromC: 6, toR: 4, toC: 6, weight: 45,
      openingId: 'tien-nhan-chi-lo', openingName: 'Đối Binh Cuộc', moveVn: 'Binh 7 tiến 1',
      notes: 'Ăn miếng trả miếng bằng thế Đối Binh Cuộc'
    },
    {
      fromR: 2, fromC: 1, toR: 2, toC: 4, weight: 30,
      openingId: 'tien-nhan-chi-lo', openingName: 'Tốt Để Pháo (Trung Pháo đối Tiên Nhân)', moveVn: 'Pháo 2 bình 5',
      notes: 'Vào Pháo đầu tấn công thẳng vào trung lộ'
    },
    {
      fromR: 0, fromC: 6, toR: 2, toC: 4, weight: 15,
      openingId: 'tien-nhan-chi-lo', openingName: 'Phi Tượng đối Tiên Nhân', moveVn: 'Tượng 7 tiến 5',
      notes: 'Thế cờ hòa nhã, củng cố hàng thủ'
    },
    {
      fromR: 0, fromC: 7, toR: 2, toC: 6, weight: 10,
      openingId: 'tien-nhan-chi-lo', openingName: 'Khởi Mã đối Tiên Nhân', moveVn: 'Mã 8 tiến 7',
      notes: 'Nhảy Mã bảo vệ Chốt trung tâm'
    }
  ],
  'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C2E2C1/9/RHEAKA1HR b': [
    {
      fromR: 2, fromC: 7, toR: 2, toC: 4, weight: 45,
      openingId: 'phi-tuong-cuoc', openingName: 'Tả Trung Pháo Phá Phi Tượng', moveVn: 'Pháo 8 bình 5',
      notes: 'Đòn đánh chủ động vào trung lộ thử thách phòng thủ Tượng'
    },
    {
      fromR: 3, fromC: 6, toR: 4, toC: 6, weight: 25,
      openingId: 'phi-tuong-cuoc', openingName: 'Tiến Binh Đối Phi Tượng', moveVn: 'Binh 7 tiến 1',
      notes: 'Tiến Chốt phát triển quân hài hòa'
    },
    {
      fromR: 0, fromC: 7, toR: 2, toC: 6, weight: 20,
      openingId: 'phi-tuong-cuoc', openingName: 'Khởi Mã Đối Phi Tượng', moveVn: 'Mã 8 tiến 7',
      notes: 'Phát triển quân cờ chắc chắn'
    },
    {
      fromR: 2, fromC: 7, toR: 2, toC: 3, weight: 10,
      openingId: 'phi-tuong-cuoc', openingName: 'Quá Cung Pháo Đối Phi Tượng', moveVn: 'Pháo 8 bình 4',
      notes: 'Dồn quân sang cánh phải'
    }
  ],
  'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C4HC1/9/RHEAKAE1R b': [
    {
      fromR: 3, fromC: 6, toR: 4, toC: 6, weight: 40,
      openingId: 'khoi-ma-cuoc', openingName: 'Binh 7 tiến 1 Đối Khởi Mã', moveVn: 'Binh 7 tiến 1',
      notes: 'Hãm đường phát triển tiếp theo của Mã Đỏ'
    },
    {
      fromR: 2, fromC: 7, toR: 2, toC: 4, weight: 35,
      openingId: 'khoi-ma-cuoc', openingName: 'Trung Pháo Đối Khởi Mã', moveVn: 'Pháo 8 bình 5',
      notes: 'Giành quyền kiểm soát trung lộ'
    },
    {
      fromR: 0, fromC: 7, toR: 2, toC: 6, weight: 25,
      openingId: 'khoi-ma-cuoc', openingName: 'Đối Khởi Mã Cuộc', moveVn: 'Mã 8 tiến 7',
      notes: 'Hai bên cùng lên Mã so tài nội lực'
    }
  ],
  'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C1C5/9/RHEAKAEHR b': [
    {
      fromR: 2, fromC: 7, toR: 2, toC: 4, weight: 50,
      openingId: 'qua-cung-phao', openingName: 'Trung Pháo Phá Quá Cung Pháo', moveVn: 'Pháo 8 bình 5',
      notes: 'Đánh thẳng vào trung lộ đối thủ khi Pháo đã rời vị trí'
    },
    {
      fromR: 0, fromC: 7, toR: 2, toC: 6, weight: 30,
      openingId: 'qua-cung-phao', openingName: 'Khởi Mã Đối Quá Cung Pháo', moveVn: 'Mã 8 tiến 7',
      notes: 'Phát triển quân cờ vững vàng'
    },
    {
      fromR: 3, fromC: 6, toR: 4, toC: 6, weight: 20,
      openingId: 'qua-cung-phao', openingName: 'Tiến Binh Đối Quá Cung Pháo', moveVn: 'Binh 7 tiến 1',
      notes: 'Khai thông đường Mã'
    }
  ]
};

export interface OpeningBookResult {
  move: Move;
  openingId: string;
  variantName: string;
  notes?: string;
}

export function getOpeningBookMove(
  board: (string | null)[][],
  turn: PieceColor,
  difficulty: BotDifficulty = 'master',
  moveCount: number = 0
): OpeningBookResult | null {
  if (moveCount > 12) return null;

  if (difficulty === 'easy') {
    if (moveCount > 3 || Math.random() > 0.35) return null;
  } else if (difficulty === 'medium') {
    if (moveCount > 6 || Math.random() > 0.70) return null;
  } else if (difficulty === 'hard') {
    if (Math.random() > 0.90) return null;
  }

  const fen = boardToFen(board, turn);
  const rawCandidates = OPENING_BOOK[fen];
  if (!rawCandidates || rawCandidates.length === 0) return null;

  const candidates = rawCandidates.filter((c) => {
    const piece = board[c.fromR]?.[c.fromC];
    if (!piece || !piece.startsWith(`${turn}_`)) return false;
    const legal = getLegalMoves(board, c.fromR, c.fromC);
    return legal.some((m) => m.toR === c.toR && m.toC === c.toC);
  });
  if (candidates.length === 0) return null;

  let selected = candidates[0];
  if (candidates.length > 1) {
    if (difficulty === 'master' || difficulty === 'hard') {
      const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0);
      let rand = Math.random() * totalWeight;
      for (const c of candidates) {
        if (rand < c.weight) {
          selected = c;
          break;
        }
        rand -= c.weight;
      }
    } else {
      const idx = Math.floor(Math.random() * candidates.length);
      selected = candidates[idx];
    }
  }

  const move: Move = {
    fromR: selected.fromR,
    fromC: selected.fromC,
    toR: selected.toR,
    toC: selected.toC,
    captured: board[selected.toR][selected.toC]
  };

  return {
    move,
    openingId: selected.openingId,
    variantName: selected.openingName,
    notes: selected.notes
  };
}
