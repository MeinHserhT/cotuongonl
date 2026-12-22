import type { Move } from './xiangqi-types';

export interface OpeningInfo {
  id: string;
  nameVn: string;
  nameCn: string;
  tagline: string;
  description: string;
  principles: string[];
  counters: string;
  difficultyToMaster: 'Dễ' | 'Trung bình' | 'Khó' | 'Cao cấp';
}

export const OPENING_CATALOG: Record<string, OpeningInfo> = {
  'trung-phao': {
    id: 'trung-phao',
    nameVn: 'Pháo Đầu (Trung Pháo)',
    nameCn: '当头炮',
    tagline: 'Khai cuộc tấn công trực diện, kiểm soát trung lộ ngay từ nước đầu',
    description:
      'Pháo 2 bình 5 (hoặc Pháo 8 bình 5) là khai cuộc tấn công phổ biến bậc nhất trong lịch sử cờ tướng. Ngay từ nước đầu tiên, Pháo nhắm thẳng vào Tốt đầu và cung Tướng của đối phương, giành quyền chủ động trung lộ và buộc đối thủ sớm phòng ngự hoặc đối công.',
    principles: [
      'Khống chế chặt đường trung tâm (cột 5).',
      'Phát triển nhanh cặp Mã (Mã 2 tiến 3, Mã 8 tiến 7) để giữ Tốt đầu và yểm trợ Pháo.',
      'Xuất Xe lộ 2 hoặc lộ 8 chiếm giữ lộ thoáng (Trực Xa hoặc Hoành Xa).',
      'Đẩy Tốt 7 hoặc Tốt 3 qua sông mở đường cho Mã phát triển.'
    ],
    counters:
      'Bên Hậu thường sử dụng Bình Phong Mã (chắc chắn), Thuận Pháo (đối công), Nghịch Pháo (đối xứng ngược), hoặc Phản Cung Mã.',
    difficultyToMaster: 'Trung bình'
  },
  'binh-phong-ma': {
    id: 'binh-phong-ma',
    nameVn: 'Bình Phong Mã',
    nameCn: '屏风马',
    tagline: 'Thế trận phòng ngự chắc chắn, đối trọng kinh điển của Pháo Đầu',
    description:
      'Bên Hậu phát triển hai Mã lên hàng 2 cột 2 và 6 (Mã 8 tiến 7 và Mã 2 tiến 3), tạo thành một bình phong vững chắc bảo vệ Tốt giữa. Đây là thế trận phòng ngự phản công cân bằng và rất phổ biến trong các giải đấu chuyên nghiệp.',
    principles: [
      'Hai Mã liên kết bảo vệ Tốt đầu, không để Pháo đối phương phá vỡ trung lộ.',
      'Pháo hai cánh làm ngòi bảo vệ Mã và sẵn sàng cơ động (Pháo tuần hà, Pháo quá hà, Pháo thoái 1).',
      'Xuất nhanh Xe lộ 8 hoặc lộ 2 đối chọi Trực Xa của đối phương.',
      'Tấn Tốt 7 hoặc Tốt 3 đúng thời điểm để giải phóng chân Mã.'
    ],
    counters:
      'Bên Tiên thường dùng Trung Pháo tiến Thất Binh, Ngũ Lục Pháo, hoặc Quá Hà Xa để ép cánh.',
    difficultyToMaster: 'Cao cấp'
  },
  'thuan-phao': {
    id: 'thuan-phao',
    nameVn: 'Thuận Pháo (Thuận Thủ Pháo)',
    nameCn: '顺手炮',
    tagline: 'Khai cuộc cổ điển đối công trực diện ở cả hai cánh',
    description:
      'Khi bên Tiên đi Pháo 2 bình 5, bên Hậu lập tức đáp trả bằng Pháo 8 bình 5 (cùng vào trung lộ cùng hướng). Hai bên cùng nhắm vào trung lộ của nhau, dẫn đến thế cờ đối công trực diện, đòi hỏi tính toán chiến thuật chính xác từng nước đi.',
    principles: [
      'Sau khi vào Pháo, cần xuất quân nhanh: Mã giữ Tốt, Xe xuất trận sớm.',
      'Phân định rõ chiến thuật Trực Xa (Xe đi thẳng kiểm soát lộ thông) hay Hoành Xa (Xe tiến 1 rồi bình sang cánh sườn).',
      'Không vội dùng Pháo ăn Tốt đầu quá sớm khi chưa phát triển Xe Mã.'
    ],
    counters:
      'Bên phòng thủ cần chú ý bảo vệ sườn, tránh để đối phương tạo thế Pháo Trống (Trung Pháo không có quân cản).',
    difficultyToMaster: 'Khó'
  },
  'nghich-phao': {
    id: 'nghich-phao',
    nameVn: 'Nghịch Pháo (Nghịch Thủ Pháo)',
    nameCn: '逆手炮',
    tagline: 'Thế trận đối công chéo cánh quyết liệt, ít khả năng hòa cờ',
    description:
      'Bên Tiên đi Pháo 2 bình 5, bên Hậu đi Pháo 2 bình 5 (cùng vào trung lộ nhưng ngược hướng). Cấu trúc quân hai bên đối xứng nghịch đảo, dẫn đến các đòn đánh chéo cánh căng thẳng và hiếm khi hòa cờ.',
    principles: [
      'Công phá mạnh vào cánh yếu của đối phương (nơi Pháo đối phương đã rời đi).',
      'Thường dùng Xe Hoành hoặc Xe Trực áp sát hàng Tốt.',
      'Giữ vững nhịp độ tấn công; chậm nhịp dễ bị phản công vỡ trận.'
    ],
    counters:
      'Cần sớm củng cố Tượng Sĩ cánh bị tấn công và phản kích trung lộ.',
    difficultyToMaster: 'Cao cấp'
  },
  'phan-cung-ma': {
    id: 'phan-cung-ma',
    nameVn: 'Phản Cung Mã (Nửa Bình Phong)',
    nameCn: '反宫马',
    tagline: 'Linh hoạt chuyển hóa thế cờ, gắn liền với danh thủ Hồ Vinh Hoa',
    description:
      'Một Mã giữ Tốt đầu, một Mã quỳ cánh biên, một Pháo kẹp giữa Mã và Xe (Pháo 8 bình 6 hoặc Pháo 2 bình 4). Thế trận này dẻo dai, dễ chuyển hóa và gài bẫy phản kích khi đối phương ham công.',
    principles: [
      'Sử dụng Sĩ Tượng linh hoạt bảo vệ cung Tướng.',
      'Pháo kẹp sườn có thể lùi chuyển cánh gây sức ép lên Xe đối phương.',
      'Chờ đối phương sơ hở để đưa Mã nhảy qua sông phản công.'
    ],
    counters:
      'Bên Tiên thường đánh Ngũ Thất Pháo hoặc thúc Tốt ép Mã quỳ.',
    difficultyToMaster: 'Cao cấp'
  },
  'don-de-ma': {
    id: 'don-de-ma',
    nameVn: 'Đơn Đề Mã',
    nameCn: '单提马',
    tagline: 'Phòng thủ lệch cánh, mở thoáng cột dọc cho Xe xuất trận sớm',
    description:
      'Một Mã lên giữ trung lộ, một Mã nhảy ra biên (Mã 2 tiến 1). Dù giảm bớt lực giữ trung lộ nhưng lại giải phóng hoàn toàn cột dọc cho Xe sớm nhập cuộc.',
    principles: [
      'Phát triển Xe nhanh để bù đắp điểm yếu trung lộ.',
      'Dùng Pháo và Tốt ghìm chân cánh tấn công của đối thủ.'
    ],
    counters:
      'Đối phương dễ tập trung đánh thẳng vào trung lộ nếu bên Đơn Đề Mã chậm xuất Xe.',
    difficultyToMaster: 'Trung bình'
  },
  'tien-nhan-chi-lo': {
    id: 'tien-nhan-chi-lo',
    nameVn: 'Tiên Nhân Chỉ Lộ (Tấn Binh Cuộc)',
    nameCn: '仙人指路',
    tagline: 'Thăm dò ý đồ đối thủ, mở đường cho nhiều biến hóa linh hoạt',
    description:
      'Nước cờ mở màn bằng Tốt 7 tiến 1 (hoặc Tốt 3 tiến 1). Nước đi thăm dò ý đồ chiến thuật của đối phương, thông đường cho Mã nhảy lên, đồng thời sẵn sàng chuyển hóa thành Trung Pháo, Phi Tượng hoặc Khởi Mã tùy theo phản ứng của bên Hậu.',
    principles: [
      'Quan sát nước cờ của đối thủ để chọn kế sách tiếp ứng.',
      'Nếu đối thủ vào Pháo đầu: chuyển thành thế cờ Tốt Để Pháo.',
      'Nếu đối thủ cũng tiến Tốt: đi vào thế Đối Binh Cuộc cân bằng.'
    ],
    counters:
      'Bên Hậu có thể đối bằng Đối Binh Cuộc, Tốt Để Pháo, hoặc Phi Tượng.',
    difficultyToMaster: 'Khó'
  },
  'phi-tuong-cuoc': {
    id: 'phi-tuong-cuoc',
    nameVn: 'Phi Tượng Cuộc',
    nameCn: '飞象局',
    tagline: 'Lấy nhu thắng cương, củng cố phòng ngự trước khi phản công',
    description:
      'Nước đầu tiên bay Tượng (Tượng 3 tiến 5 hoặc Tượng 7 tiến 5). Đây là khai cuộc chắc chắn của bên Tiên, lập tức liên kết hàng thủ, giữ an toàn cho Tướng và mở đường cho Pháo Mã phát triển hài hòa.',
    principles: [
      'Củng cố trung lộ chắc chắn ngay từ đầu.',
      'Không vội giao tranh sớm, đợi đối phương lộ điểm yếu.',
      'Phối hợp nhịp nhàng giữa Pháo giác, Mã trung tâm và Xe lộ thoáng.'
    ],
    counters:
      'Bên Hậu thường dùng Tả Trung Pháo hoặc Quá Cung Pháo để phá vỡ thế cân bằng.',
    difficultyToMaster: 'Trung bình'
  },
  'khoi-ma-cuoc': {
    id: 'khoi-ma-cuoc',
    nameVn: 'Khởi Mã Cuộc',
    nameCn: '起马局',
    tagline: 'Chắc chắn, kín kẽ, phù hợp lối đánh kiểm soát thế trận',
    description:
      'Nước đầu tiên nhảy Mã 2 tiến 3 (hoặc Mã 8 tiến 7). Giữ kín ý đồ chiến lược, dễ chuyển đổi phương án ở các nước sau, được nhiều kỳ thủ ưa chuộng khi ưu tiên thế trận vững chắc.',
    principles: [
      'Bảo vệ sớm Tốt 3 hoặc Tốt 7.',
      'Linh hoạt kết hợp với Pháo đầu hoặc Phi Tượng ở các nước sau.'
    ],
    counters:
      'Bên Hậu có thể tấn Tốt đối diện hoặc vào Trung Pháo giành quyền chủ động.',
    difficultyToMaster: 'Dễ'
  },
  'qua-cung-phao': {
    id: 'qua-cung-phao',
    nameVn: 'Quá Cung Pháo',
    nameCn: '过宫炮',
    tagline: 'Tập trung lực lượng một cánh, phối hợp công thủ cân bằng',
    description:
      'Đi Pháo 2 bình 6 (hoặc Pháo 8 bình 4) đưa Pháo qua cung sang cánh đối diện. Tạo ưu thế quân số ở một cánh, dễ dàng tạo thế gọng kìm cô lập cánh bên kia của đối thủ.',
    principles: [
      'Tập trung Xe Pháo Mã cùng công kích một bên sườn đối phương.',
      'Củng cố Sĩ Tượng phía sau Pháo để giữ vững trận địa.'
    ],
    counters:
      'Bên Hậu thường vào Trung Pháo đánh thẳng trung lộ để phân tán lực lượng của Quá Cung Pháo.',
    difficultyToMaster: 'Khó'
  },
  'si-giac-phao': {
    id: 'si-giac-phao',
    nameVn: 'Sĩ Giác Pháo',
    nameCn: '士角炮',
    tagline: 'Gác Pháo góc Sĩ, che chắn cung Tướng và dễ chuyển cánh',
    description:
      'Nước đầu đi Pháo 2 bình 4 (hoặc Pháo 8 bình 6) đặt Pháo ngay trên đầu Sĩ. Vừa che chắn cung Tướng, vừa có thể hỗ trợ trung lộ hoặc lùi Pháo chuyển cánh khi cần.',
    principles: [
      'Dễ chuyển hóa thành Bình Phong Mã hoặc Phản Cung Mã.',
      'Thích hợp cho lối đánh phòng ngự phản kích linh hoạt.'
    ],
    counters:
      'Bên Hậu thường phát triển nhanh Mã trung tâm và kiểm soát các lộ thoáng.',
    difficultyToMaster: 'Trung bình'
  },
  'thiet-hoat-xa': {
    id: 'thiet-hoat-xa',
    nameVn: 'Thiết Hoạt Xa',
    nameCn: '铁滑车',
    tagline: 'Thí Mã tranh tiên, đưa Xe áp sát nhanh tuyến đầu',
    description:
      'Khai cuộc tấn công mạo hiểm: bên Tiên đi Pháo đầu rồi bỏ không giữ Mã để sớm đưa Xe thốc lên khống chế chiến trường. Tuy chấp nhận thiệt quân sớm nhưng tạo sức ép lớn nếu đối phương phòng thủ thiếu chính xác.',
    principles: [
      'Dùng tốc độ của Xe bù đắp cho việc thiệt quân.',
      'Tạo áp lực liên tục không cho đối thủ kịp củng cố thế trận.'
    ],
    counters:
      'Bình tĩnh củng cố phòng ngự, ăn quân có chọn lọc và đổi bớt Xe của đối phương.',
    difficultyToMaster: 'Cao cấp'
  }
};

export interface OpeningPracticePreset {
  mode: 'pve-red' | 'pve-black';
  moves: Move[];
}

export const OPENING_PRACTICE_PRESETS: Record<string, OpeningPracticePreset> = {
  'trung-phao': {
    mode: 'pve-red',
    moves: [{ fromR: 7, fromC: 7, toR: 7, toC: 4 }]
  },
  'tien-nhan-chi-lo': {
    mode: 'pve-red',
    moves: [{ fromR: 6, fromC: 2, toR: 5, toC: 2 }]
  },
  'phi-tuong-cuoc': {
    mode: 'pve-red',
    moves: [{ fromR: 9, fromC: 6, toR: 7, toC: 4 }]
  },
  'khoi-ma-cuoc': {
    mode: 'pve-red',
    moves: [{ fromR: 9, fromC: 7, toR: 7, toC: 6 }]
  },
  'qua-cung-phao': {
    mode: 'pve-red',
    moves: [{ fromR: 7, fromC: 7, toR: 7, toC: 3 }]
  },
  'si-giac-phao': {
    mode: 'pve-red',
    moves: [{ fromR: 7, fromC: 7, toR: 7, toC: 5 }]
  },
  'thiet-hoat-xa': {
    mode: 'pve-red',
    moves: [
      { fromR: 7, fromC: 7, toR: 7, toC: 4 },
      { fromR: 0, fromC: 7, toR: 2, toC: 6 },
      { fromR: 9, fromC: 8, toR: 8, toC: 8 }
    ]
  },
  'binh-phong-ma': {
    mode: 'pve-black',
    moves: [
      { fromR: 7, fromC: 7, toR: 7, toC: 4 },
      { fromR: 0, fromC: 7, toR: 2, toC: 6 }
    ]
  },
  'thuan-phao': {
    mode: 'pve-black',
    moves: [
      { fromR: 7, fromC: 7, toR: 7, toC: 4 },
      { fromR: 2, fromC: 7, toR: 2, toC: 4 }
    ]
  },
  'nghich-phao': {
    mode: 'pve-black',
    moves: [
      { fromR: 7, fromC: 7, toR: 7, toC: 4 },
      { fromR: 2, fromC: 1, toR: 2, toC: 4 }
    ]
  },
  'phan-cung-ma': {
    mode: 'pve-black',
    moves: [
      { fromR: 7, fromC: 7, toR: 7, toC: 4 },
      { fromR: 0, fromC: 1, toR: 2, toC: 2 },
      { fromR: 9, fromC: 7, toR: 7, toC: 6 },
      { fromR: 2, fromC: 7, toR: 2, toC: 5 }
    ]
  },
  'don-de-ma': {
    mode: 'pve-black',
    moves: [
      { fromR: 7, fromC: 7, toR: 7, toC: 4 },
      { fromR: 0, fromC: 1, toR: 2, toC: 2 },
      { fromR: 9, fromC: 7, toR: 7, toC: 6 },
      { fromR: 0, fromC: 7, toR: 2, toC: 8 }
    ]
  }
};
