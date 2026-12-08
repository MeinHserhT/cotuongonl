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
    tagline: 'Đệ nhất khai cuộc tấn công, kiểm soát trung lộ sấm sét',
    description:
      'Pháo 2 bình 5 (hoặc Pháo 8 bình 5) là nước cờ khai cuộc phổ biến nhất trong lịch sử cờ tướng (chiếm hơn 70% các ván đấu). Ngay từ nước đầu tiên, Pháo nhắm thẳng vào Chốt đầu và Cung Tướng của đối phương, giành thế chủ động tấn công trung lộ, ép đối phương phải sớm phòng ngự hoặc nghênh chiến.',
    principles: [
      'Khống chế chặt chẽ đường trung tâm (cột 5).',
      'Phát triển nhanh chóng cặp Mã (Mã 2 tiến 3, Mã 8 tiến 7) để giữ chốt đầu và yểm trợ Pháo.',
      'Xuất Xe lộ 2 hoặc lộ 8 chiếm giữ lộ thoáng (Trực Xa hoặc Hoành Xa).',
      'Đẩy Binh 7 hoặc Binh 3 qua sông mở đường cho Mã xông trận.'
    ],
    counters:
      'Bên Hậu thường sử dụng Bình Phong Mã (chắc chắn nhất), Thuận Pháo (đối công), Nghịch Pháo (sinh tử), hoặc Phản Cung Mã.',
    difficultyToMaster: 'Trung bình'
  },
  'binh-phong-ma': {
    id: 'binh-phong-ma',
    nameVn: 'Bình Phong Mã',
    nameCn: '屏风马',
    tagline: 'Tường thành bất khả xâm phạm, khắc tinh của Pháo Đầu',
    description:
      'Bên Hậu phát triển hai Mã lên hàng 2 cột 2 và 6 (Mã 8 tiến 7 và Mã 2 tiến 3), tạo thành một bình phong vững chắc bảo vệ Chốt giữa. Đây là thế trận phòng ngự phản công hoàn chỉnh và có tỷ lệ bất bại cao nhất trong các giải vô địch cờ tướng đỉnh cao.',
    principles: [
      'Hai Mã liên kết bảo vệ Chốt đầu, không để Pháo đối phương đục thủng trung lộ.',
      'Pháo hai cánh làm ngòi bảo vệ Mã và sẵn sàng cơ động (Pháo tuần hà, Pháo quá hà, Pháo thoái 1).',
      'Xuất nhanh Xe lộ 8 hoặc lộ 2 đối chọi Trực Xa của đối phương.',
      'Tấn Chốt 7 hoặc Chốt 3 đúng thời điểm để giải phóng chân Mã.'
    ],
    counters:
      'Bên Tiên thường dùng Trung Pháo tiến Thất Binh, Ngũ Lục Pháo, hoặc Quá Hà Xa để ép cánh.',
    difficultyToMaster: 'Cao cấp'
  },
  'thuan-phao': {
    id: 'thuan-phao',
    nameVn: 'Thuận Pháo (Thuận Thủ Pháo)',
    nameCn: '顺手炮',
    tagline: 'Khai cuộc cổ điển hào sảng, đôi bên so tài tấn công',
    description:
      'Khi bên Tiên đi Pháo 2 bình 5, bên Hậu lập tức đáp trả bằng Pháo 8 bình 5 (cùng vào trung lộ cùng hướng). Hai bên cùng nhắm vào tim của nhau, dẫn đến cuộc so tài công phá trực diện, đòi hỏi tính toán chiến thuật chính xác từng nước đi.',
    principles: [
      'Sau khi vào Pháo, phải xuất quân nhanh: Mã giữ chốt, Xe xuất trận tức khắc.',
      'Phân định rõ chiến thuật Trực Xa (Xe đi thẳng kiểm soát lộ thông) hay Hoành Xa (Xe tiến 1 rồi bình sang cánh sườn).',
      'Tuyệt đối không vội vã dùng Pháo ăn Chốt đầu quá sớm khi chưa phát triển Xe Mã.'
    ],
    counters:
      'Bên phòng thủ cần chú ý bảo vệ sườn, tránh để đối phương tạo thế Pháo Trống (Trung Pháo không có quân cản).',
    difficultyToMaster: 'Khó'
  },
  'nghich-phao': {
    id: 'nghich-phao',
    nameVn: 'Nghịch Pháo (Nghịch Thủ Pháo)',
    nameCn: '逆手炮',
    tagline: 'Quyết đấu sinh tử một mất một còn, công kích cánh sườn mãnh liệt',
    description:
      'Bên Tiên đi Pháo 2 bình 5, bên Hậu đi Pháo 2 bình 5 (cùng vào trung lộ nhưng ngược hướng). Cấu trúc quân hai bên đối xứng nghịch đảo, dẫn đến các đòn đánh chéo cánh cực kỳ gay cấn, hiếm khi hòa cờ.',
    principles: [
      'Công phá mạnh vào cánh yếu của đối phương (nơi Pháo đối phương đã rời đi).',
      'Thường dùng Xe Hoành hoặc Xe Trực thọc sâu hàng chốt.',
      'Phải giữ vững nhịp độ tấn công, bên nào chậm 1 nước là nguy cơ vỡ trận.'
    ],
    counters:
      'Cần sớm củng cố Tượng Sĩ cánh bị tấn công và phản kích trung lộ.',
    difficultyToMaster: 'Cao cấp'
  },
  'phan-cung-ma': {
    id: 'phan-cung-ma',
    nameVn: 'Phản Cung Mã (Nửa Bình Phong)',
    nameCn: '反宫马',
    tagline: 'Linh hoạt uyển chuyển, thế trận ưa thích của đại sư Hồ Vinh Hoa',
    description:
      'Một Mã giữ chốt đầu, một Mã quỳ cánh biên, một Pháo kẹp giữa Mã và Xe (Pháo 8 bình 6 hoặc Pháo 2 bình 4). Thế trận này rất dẻo dai, dễ chuyển hóa thế cờ và gài bẫy phản kích bất ngờ khi đối phương ham công.',
    principles: [
      'Sử dụng sĩ tượng linh hoạt bảo vệ cung cấm.',
      'Pháo kẹp sườn có thể thối thoái chuyển cánh bắn phá Xe địch.',
      'Chờ đợi đối phương nôn nóng sơ hở để tung đòn Mã nhảy qua sông.'
    ],
    counters:
      'Bên Tiên thường đánh ngũ thất pháo hoặc thúc chốt ép mã quỳ.',
    difficultyToMaster: 'Cao cấp'
  },
  'don-de-ma': {
    id: 'don-de-ma',
    nameVn: 'Đơn Đề Mã',
    nameCn: '单提马',
    tagline: 'Phòng thủ lệch cánh, mở đường cho Xe Pháo tung hoành',
    description:
      'Một Mã lên giữ trung lộ, một Mã nhảy ra biên (Mã 2 tiến 1). Dù giảm bớt lực giữ trung lộ nhưng lại giải phóng hoàn toàn cột dọc cho Xe xuất trận thần tốc.',
    principles: [
      'Phát triển Xe cực nhanh để bù đắp điểm yếu trung lộ.',
      'Dùng Pháo và Chốt ghìm chân cánh tấn công của đối thủ.'
    ],
    counters:
      'Đối phương dễ tập trung đánh thẳng vào điểm yếu trung lộ nếu bên Đơn Đề Mã chậm xuất Xe.',
    difficultyToMaster: 'Trung bình'
  },
  'tien-nhan-chi-lo': {
    id: 'tien-nhan-chi-lo',
    nameVn: 'Tiên Nhân Chỉ Lộ (Tấn Binh Cuộc)',
    nameCn: '仙人指路',
    tagline: 'Ném đá dò đường, khai cuộc trí tuệ và biến hóa khôn lường',
    description:
      'Nước cờ mở màn bằng Binh 7 tiến 1 (hoặc Binh 3 tiến 1). Nước đi thăm dò ý đồ chiến thuật của đối phương, thông đường cho Mã nhảy lên, đồng thời sẵn sàng chuyển hóa thành Trung Pháo, Phi Tượng hoặc Khởi Mã tùy theo phản ứng của bên Hậu.',
    principles: [
      'Quan sát nước cờ của đối thủ để chọn kế sách tiếp ứng.',
      'Nếu đối thủ vào Pháo đầu -> Chuyển thành thế cờ Tốt Để Pháo.',
      'Nếu đối thủ cũng tiến Chốt -> Đi vào thế Đối Binh Cuộc thanh thoát.'
    ],
    counters:
      'Bên Hậu có thể đối bằng Đối Binh Cuộc, Tốt Để Pháo, hoặc Phi Tượng.',
    difficultyToMaster: 'Khó'
  },
  'phi-tuong-cuoc': {
    id: 'phi-tuong-cuoc',
    nameVn: 'Phi Tượng Cuộc',
    nameCn: '飞象局',
    tagline: 'Lấy nhu thắng cương, phòng ngự kiên cố chờ thời cơ',
    description:
      'Nước đầu tiên bay Tượng (Tượng 3 tiến 5 hoặc Tượng 7 tiến 5). Đây là khai cuộc chắc chắn nhất của bên Tiên, ngay lập tức liên kết hàng thủ, giữ an toàn tuyệt đối cho Tướng và mở đường cho Pháo Mã phát triển hài hòa.',
    principles: [
      'Củng cố trung lộ vững như bàn thạch.',
      'Không vội giao tranh sớm, đợi đối phương để lộ nhược điểm.',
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
    tagline: 'Chắc chắn, kín kẽ, phong cách của những kỳ thủ kỳ cựu',
    description:
      'Nước đầu tiên nhảy Mã 2 tiến 3 (hoặc Mã 8 tiến 7). Giữ kín ý đồ chiến lược, chuẩn bị sẵn sàng cho mọi kịch bản, là vũ khí ưa chuộng của các danh thủ trường phái cờ chắc chắn.',
    principles: [
      'Bảo vệ sớm chốt 3 hoặc chốt 7.',
      'Linh hoạt kết hợp với Pháo đầu hoặc Phi tượng ở các nước sau.'
    ],
    counters:
      'Bên Hậu có thể tấn chốt đối diện hoặc vào Trung Pháo giành quyền chủ động.',
    difficultyToMaster: 'Dễ'
  },
  'qua-cung-phao': {
    id: 'qua-cung-phao',
    nameVn: 'Quá Cung Pháo',
    nameCn: '过宫炮',
    tagline: 'Tập trung hỏa lực một cánh, phòng ngự phản kích sắc bén',
    description:
      'Đi Pháo 2 bình 6 (hoặc Pháo 8 bình 4) đưa Pháo qua khỏi nóc cung sang cánh đối diện. Tạo ưu thế quân số vượt trội ở một cánh, dễ dàng tạo thế gọng kìm cô lập cánh bên kia của đối thủ.',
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
    tagline: 'Gác Pháo góc Sĩ, linh hoạt biến hóa vô cùng',
    description:
      'Nước đầu đi Pháo 2 bình 4 (hoặc Pháo 8 bình 6) đặt Pháo ngay trên đầu Sĩ. Vừa che chắn cung Tướng, vừa có thể bắn chéo hoặc lùi Pháo chuyển cánh bất kỳ lúc nào.',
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
    tagline: 'Thí Mã tranh tiên, xuất Xe nhanh như vũ bão',
    description:
      'Khai cuộc tấn công cuồng phong: bên Tiên đi Pháo đầu rồi bỏ không giữ Mã, lập tức đưa Xe thốc lên làm chủ chiến trường. Tuy mạo hiểm nhưng có sức công phá cực kỳ mãnh liệt nếu đối phương không phòng thủ chuẩn xác.',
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
