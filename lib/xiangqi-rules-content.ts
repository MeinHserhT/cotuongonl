export interface RuleItem {
  title: string;
  symbol?: string;
  summary: string;
}

export const STANDARD_PIECE_RULES: RuleItem[] = [
  {
    title: 'Tướng',
    symbol: '帥 / 將',
    summary:
      'Di chuyển từng ô một theo chiều dọc hoặc ngang trong phạm vi Cung (3×3). Hai quân Tướng không được nhìn thấy nhau trực tiếp trên cùng cột dọc nếu không có quân cản giữa (luật Lộ mặt tướng).',
  },
  {
    title: 'Sĩ',
    symbol: '仕 / 士',
    summary:
      'Đi chéo từng ô một trong 5 giao điểm cố định của Cung Tướng để bảo vệ trung lộ và che chắn nước chiếu.',
  },
  {
    title: 'Tượng',
    symbol: '相 / 象',
    summary:
      'Đi chéo 2 ô theo hình chữ Điền (2×2), bị chặn nếu có quân đứng ở tâm đường chéo (Cản mắt tượng). Trong Cờ Ngửa, Tượng không được vượt qua sông.',
  },
  {
    title: 'Mã',
    symbol: '傌 / 馬',
    summary:
      'Đi theo hình chữ Nhật (1 ô thẳng rồi 1 ô chéo). Nếu ô liền kề theo hướng bước thẳng có quân đứng, Mã bị cản chân không thể nhảy qua hướng đó.',
  },
  {
    title: 'Xe',
    symbol: '俥 / 車',
    summary:
      'Quân chủ lực mạnh nhất trên bàn cờ, đi và ăn quân theo đường ngang hoặc dọc không giới hạn số ô miễn là không có quân chắn đường.',
  },
  {
    title: 'Pháo',
    symbol: '炮 / 包',
    summary:
      'Di chuyển tự do theo đường ngang dọc như Xe khi không ăn quân; khi ăn quân bắt buộc phải nhảy qua đúng một quân bất kỳ làm ngòi (Giá pháo).',
  },
  {
    title: 'Tốt / Binh',
    symbol: '兵 / 卒',
    summary:
      'Chưa qua sông chỉ được tiến 1 ô; sau khi vượt sông có thể tiến 1 ô hoặc đi ngang 1 ô. Tốt không bao giờ được đi lùi.',
  },
];

export const STANDARD_SPECIAL_RULES: RuleItem[] = [
  {
    title: 'Hết nước đi (Khốn bí)',
    summary:
      'Khác với Cờ Vua, trong Cờ Tướng nếu tới lượt mà một bên không còn nước đi hợp lệ nào (kể cả khi Tướng không bị chiếu) thì bên đó bị xử thua.',
  },
  {
    title: 'Luật Trường chiếu',
    summary:
      'Không được chiếu lặp lại cùng một thế cờ 3 lần liên tiếp; bên chiếu trường bị xử thua. Nếu cả hai bên cùng buộc chiếu lặp lại qua lại, ván cờ xử hòa.',
  },
  {
    title: 'Lộ mặt tướng',
    summary:
      'Mọi nước đi khiến hai Tướng đối diện trực tiếp trên cùng một cột dọc mà không có quân nào ngăn cách đều là nước đi phạm luật.',
  },
];

export interface RuleComparisonRow {
  criterion: string;
  standard: string;
  jieqi: string;
}

export const JIEQI_RULES: RuleItem[] = [
  {
    title: 'Khởi tạo 30 quân úp ngẫu nhiên',
    summary:
      'Hai quân Tướng (帥/將) được mở sẵn ở vị trí gốc trong Cung. 15 quân còn lại của mỗi bên được xáo trộn ngẫu nhiên và úp kín xuống các vị trí xuất phát chuẩn.',
  },
  {
    title: 'Nước đi đầu tiên đúng luật Cờ Tướng',
    summary:
      'Quân úp chưa lật bắt buộc đi nước đầu tiên theo đúng luật Cờ Tướng của vị trí xuất phát: quân úp ở ô Sĩ phải đi chéo trong Cung 3×3, ô Tượng đi chéo 2 ô trong sân nhà, còn ô Xe, Mã, Pháo và Tốt đi đúng luật gốc.',
  },
  {
    title: 'Lật mở ngay sau nước đi đầu',
    summary:
      'Khi hoàn thành nước đi đầu tiên, quân úp lập tức lật mặt thật. Từ lượt sau trở đi, quân đó di chuyển theo chức năng thực sự của mình.',
  },
  {
    title: 'Sĩ mở không qua sông khi ở sân nhà',
    summary:
      'Sĩ sau khi lật ngửa đi chéo 1 ô. Nếu đang nằm trên phần sân nhà, Sĩ được đi chéo tự do trong nửa sân nhà nhưng không được vượt sông. Nếu lật ra ở sân đối phương, Sĩ được đi chéo tự do và có thể lùi về sân nhà (về sân nhà rồi không được sang lại).',
  },
  {
    title: 'Tượng mở không qua sông khi ở sân nhà',
    summary:
      'Tượng sau khi lật ngửa đi chéo 2 ô (vẫn áp dụng luật cản mắt tượng). Nếu đang nằm trên phần sân nhà thì không được sang sông; nếu lật ra ở sân đối phương thì được đi chéo tự do và có thể lùi về sân nhà (về sân nhà rồi không được sang lại).',
  },
  {
    title: 'Sương mù thông tin (Fog of War)',
    summary:
      'Khi bạn ăn một quân còn úp của đối thủ, chỉ bạn nhìn thấy mặt thật của quân vừa ăn trong khay quân; đối thủ và khán giả chỉ thấy quân úp cho đến khi hết ván.',
  },
];

export const JIEQI_COMPARISON_ROWS: RuleComparisonRow[] = [
  {
    criterion: 'Khởi đầu ván cờ',
    standard: 'Cả 32 quân mở mặt sẵn tại vị trí chuẩn trên bàn cờ.',
    jieqi: 'Chỉ 2 quân Tướng mở sẵn; 30 quân còn lại xáo trộn ngẫu nhiên và úp kín.',
  },
  {
    criterion: 'Nước đi đầu tiên',
    standard: 'Mỗi quân đi ngay theo chức năng cố định từ lượt đầu.',
    jieqi: 'Quân úp đi theo luật vị trí xuất phát, rồi lật mặt thật ngay sau nước đi đầu.',
  },
  {
    criterion: 'Phạm vi Sĩ và Tượng',
    standard: 'Sĩ luôn ở trong Cung 3×3; Tượng không vượt sông.',
    jieqi: 'Sĩ và Tượng mở ở sân nhà không qua sông; mở ở sân đối phương đi chéo tự do và có thể lùi về sân nhà.',
  },
  {
    criterion: 'Thông tin quân bị ăn',
    standard: 'Hai người chơi và khán giả đều nhìn thấy rõ mọi quân đã ăn.',
    jieqi: 'Quân úp bị ăn chỉ lộ mặt thật với người ăn cho đến khi kết thúc ván.',
  },
  {
    criterion: 'Xếp hạng Elo',
    standard: 'Tính điểm Elo và bảng xếp hạng riêng cho thể loại Cờ Ngửa.',
    jieqi: 'Tách biệt hoàn toàn điểm Elo và bảng xếp hạng riêng cho Cờ Úp.',
  },
];

export type OpeningCategoryId = 'attack' | 'defense' | 'tactical';

export const OPENING_CATEGORIES: Record<
  OpeningCategoryId,
  { label: string; description: string; ids: string[] }
> = {
  attack: {
    label: 'Khai cuộc tấn công',
    description: 'Chủ động đánh trung lộ, đối công trực diện và áp đặt nhịp độ.',
    ids: ['trung-phao', 'thuan-phao', 'nghich-phao', 'thiet-hoat-xa'],
  },
  defense: {
    label: 'Khai cuộc phòng thủ và phản công',
    description: 'Củng cố trung lộ vững chắc, hóa giải Pháo đầu rồi phản đòn.',
    ids: ['binh-phong-ma', 'phan-cung-ma', 'don-de-ma', 'phi-tuong-cuoc'],
  },
  tactical: {
    label: 'Khai cuộc linh hoạt và biến hóa',
    description: 'Thăm dò ý đồ đối thủ và chuyển hóa trận hình theo thế cờ.',
    ids: ['tien-nhan-chi-lo', 'khoi-ma-cuoc', 'qua-cung-phao', 'si-giac-phao'],
  },
};

export function getOpeningCategory(id: string): OpeningCategoryId {
  if (OPENING_CATEGORIES.attack.ids.includes(id)) return 'attack';
  if (OPENING_CATEGORIES.defense.ids.includes(id)) return 'defense';
  return 'tactical';
}
