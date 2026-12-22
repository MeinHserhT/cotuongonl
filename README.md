# Cờ Tướng - Xiangqi Master

[Tiếng Việt](#tiếng-việt) | [English](#english)

---

## Tiếng Việt

Chơi Cờ Tướng (Xiangqi) và Cờ Úp (Jieqi) trực tuyến mà không sợ ai lật bàn giữa quán trà đá.

### Có gì trong này

- Cờ Ngửa đúng luật chuẩn, bắt đầy đủ lộ mặt tướng và trường chiếu lặp 3 lần để khỏi câu giờ tới sáng.
- Cờ Úp với 30 quân úp ngẫu nhiên: đi nước đầu mới lật mặt thật. Đi Xe mà mở ra Tốt là chuyện bình thường; Sĩ và Tượng mở ở sân nhà giữ nguyên không qua sông, còn khi mở ở sân đối phương được đi chéo tự do và có thể lùi về sân nhà.
- Đấu trực tuyến: ghép trận xếp hạng theo Elo, tạo phòng riêng 6 ký tự rủ bạn bè, hoặc vào làm khán giả ngồi chỉ trỏ miễn phí.
- Đấu với máy 4 cấp độ (Nhập Môn tới Kiện Tướng), từ đánh cho vui tới đánh xong muốn tắt máy.
- Đấu 2 người trên cùng một máy, có tự xoay bàn theo lượt để khỏi phải đọc ngược chữ Hán.
- Tách riêng Elo Cờ Ngửa và Cờ Úp, có cẩm nang khai cuộc, biên bản chuẩn Việt Nam, sao chép FEN, đổi giao diện Sáng/Tối, 4 mặt bàn cờ, và đăng nhập Firebase để lưu lại mấy ván bạn thề là sắp thắng.

---

## English

Play Chinese Chess (Xiangqi) and Blind Chess (Jieqi) online without flipping a wooden table in public.

### What you can do

- Play classic Xiangqi with real rules, including flying-general checks and 3-fold perpetual-check detection so nobody can stall forever.
- Play Jieqi (Cờ Úp), where 30 pieces start face-down until their first move. Your Chariot might be a Pawn; Advisors and Elephants revealed on your own side stay behind the river, while those revealed across the river roam diagonally freely.
- Queue for ranked Elo matches, open a 6-character private room for friends, or join as a spectator to backseat-coach for free.
- Challenge a 4-level bot (Easy to Master), ranging from polite warm-up to humbling.
- Share one screen in 2-player local mode with auto-flip so nobody has to read upside-down hanzi.
- Track separate Standard and Jieqi Elo, browse classic openings, copy FEN, switch light/dark themes and 4 board styles, or sign in with Firebase to save games you swear you were about to win.

---

## Chạy cục bộ / Run locally

```bash
npm install
cp .env.example .env # tùy chọn / optional (cho Firebase auth & lưu ván đấu)
npm run dev
```

Mở `http://localhost:3000` và thua máy trong yên bình. / Open `http://localhost:3000` and lose to the bot in peace.

---

## Vận hành & Triển khai / Operations

- Hướng dẫn triển khai, kiểm tra sức khỏe (`/api/health`, `/health`), ngưỡng giám sát và quy trình rollback: [docs/runbooks/deploy-and-rollback.md](docs/runbooks/deploy-and-rollback.md).
- Deployment, health probes (`/api/health`, `/health`), rollout thresholds, and rollback runbook: [docs/runbooks/deploy-and-rollback.md](docs/runbooks/deploy-and-rollback.md).

---

## Ghi công & Giấy phép / Credits & Licenses

- Nền hồ cá Koi pixel-art (triển khai độc lập bằng HTML5 Canvas 2D) lấy cảm hứng thẩm mỹ từ [Nagomi](https://github.com/msk1039/nagomi) của [Mayank Kadam](https://github.com/msk1039). / The pixel-art Koi Pond background (independently implemented with HTML5 Canvas 2D) is visually inspired by [Nagomi](https://github.com/msk1039/nagomi) by [Mayank Kadam](https://github.com/msk1039).
- Phông chữ quân cờ **Iansui** của justfont ([SIL Open Font License 1.1](public/fonts/OFL.txt)). / **Iansui** piece font by justfont ([SIL Open Font License 1.1](public/fonts/OFL.txt)).
- Công tắc Ngày/Đêm (`ReGGae/pen/MWOjoRL`, MIT) và công tắc trượt (`Uiverse.io by Cobp`, MIT). / Day/Night switch (`ReGGae/pen/MWOjoRL`, MIT) and toggle switch (`Uiverse.io by Cobp`, MIT).
- Biểu tượng [Lucide](https://lucide.dev/) (ISC License). / [Lucide](https://lucide.dev/) icons (ISC License).
