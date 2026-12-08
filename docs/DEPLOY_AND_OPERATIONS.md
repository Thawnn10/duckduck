# DUCK CATCHER: Vận Hành, Triển Khai Supabase & Cloudflare

Tài liệu hướng dẫn thiết lập môi trường `dev`, `staging`, `production` cho kiến trúc **Supabase (Auth + Postgres RLS + Storage)** kết hợp **Cloudflare Workers + Durable Objects (`GameRoomDO`)**.

---

## 1. Tổng Quan Kiến Trúc & Nguồn Sự Thật (Single Source of Truth)

```text
[Client: Web / Android APK / Windows EXE]
   │
   ├── Auth (Email+Password, Email OTP) & Realtime Inbox ──▶ Supabase Auth / Realtime
   │                                                          (chỉ presence & room invite inbox)
   │
   └── REST API (/api/*) & Room WebSocket (/api/rooms/:code/ws)
         └──▶ Cloudflare Worker Gateway (kiểm tra JWT, CORS, rate limit, ký WS ticket 45s)
                └──▶ GameRoomDO (Durable Object + SQLite + WebSocket Hibernation + Alarms)
                       ├── Điều phối phòng tối đa 4 người, ready, đếm ngược 3s
                       ├── Mô phỏng 10 Hz có thẩm quyền phía server (Mode A & Mode B)
                       ├── Phát vật phẩm cân bằng, chat lọc PII, relay WebRTC voice signaling
                       └── Kết thúc trận -> RPC idempotent ghi DB Postgres bằng service_role
```

- **Chống tin cậy client:** Điểm số, vịt bắt được, checkpoint, mở cổng thủy lộ, rơi vịt/cướp vịt và kết quả cuối đều được tính và xác thực bởi `AuthoritativeMatchSim` trong `GameRoomDO`.
- **Không lộ secret lên client:** Client chỉ dùng `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`. `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `ROOM_TICKET_SECRET` chỉ nằm trong Cloudflare Worker Secrets.

---

## 2. Thiết Lập Supabase Project

### 2.1. Tạo Project & Chạy Migrations
1. Tạo project mới trên [Supabase Dashboard](https://supabase.com/dashboard) (khuyến nghị region gần Việt Nam: `ap-southeast-1` Singapore).
2. Mở **SQL Editor** hoặc dùng Supabase CLI (`supabase db push`) để chạy tuần tự 2 file migration có version:
   - `supabase/migrations/0001_initial_schema.sql`: tạo 12 bảng (`profiles`, `friendships`, `player_blocks`, `player_reports`, `room_invites`, `matches`, `match_participants`, `player_achievements`, `daily_missions`, `player_daily_progress`, `player_daily_streaks`, `leaderboard_entries`), index, trigger chống sửa chỉ số server từ client (`guard_authoritative_profile_columns`), trigger tự dọn quan hệ khi block (`cleanup_on_player_block`) và bật **Row Level Security (`ENABLE ROW LEVEL SECURITY`)** với policy quyền tối thiểu cho toàn bộ 12 bảng.
   - `supabase/migrations/0002_rpc_and_storage.sql`: tạo trigger `handle_new_user`, các RPC server-only (`record_match_result_idempotent`, `claim_daily_mission_reward`, `claim_achievement_reward`, `soft_delete_player_data`) và private storage bucket `avatars` giới hạn <= 512 KB (PNG/JPEG/WebP).

### 2.2. Cấu Hình Authentication & Redirect URLs
1. Vào **Authentication → Providers → Email**:
   - Bật **Enable Email provider**.
   - Bật **Confirm email** để bảo vệ tài khoản mới.
   - Hỗ trợ đồng thời đăng nhập **Email + Password** và **Email OTP** (cấu hình Email Templates chèn `{{ .Token }}` mã 6 chữ số để hoạt động mượt trên cả WebView Android & Windows EXE mà không phụ thuộc mở trình duyệt ngoài).
2. Vào **Authentication → URL Configuration**:
   - Thêm Redirect URLs cho native deep-link và WebView:
     - `duckcatcher://auth-callback` (Android APK intent filter)
     - `https://duckcatcher.local/` (Windows EXE WebView2)
     - `https://appassets.androidplatform.net/` (Android WebViewAssetLoader)
     - `http://localhost:5173/` (local dev)

### 2.3. Tùy Chọn Realtime Nhẹ
Vào **Database → Replication** và bật Supabase Realtime cho 2 bảng:
- `public.room_invites`
- `public.friendships`

Client chỉ lắng nghe kênh `player-inbox:<userId>` để nhận thông báo lời mời kết bạn / lời mời vào phòng. Toàn bộ gameplay chạy qua Cloudflare `GameRoomDO`.

---

## 3. Cấu Hình & Triển Khai Cloudflare Worker + Durable Objects

File cấu hình nằm ở `backend/worker/wrangler.jsonc`, hỗ trợ 3 môi trường: `dev` (mặc định), `staging` và `production`.

### 3.1. Tạo Biến Local Khi Phát Triển
1. Copy `.env.example` ở thư mục gốc thành `.env.local` và điền placeholder:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_BASE_URL` (ví dụ `http://127.0.0.1:8787` khi test local)
   - `VITE_WS_BASE_URL` (ví dụ `ws://127.0.0.1:8787`)
2. Copy `backend/worker/.dev.vars.example` thành `backend/worker/.dev.vars` và điền:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_JWT_SECRET`
   - `ROOM_TICKET_SECRET` (chuỗi random >= 32 ký tự)

### 3.2. Nạp Secrets Cho Staging / Production
Chạy trong `backend/worker/`:
```powershell
npx wrangler secret put SUPABASE_URL --env staging
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY --env staging
npx wrangler secret put SUPABASE_JWT_SECRET --env staging
npx wrangler secret put ROOM_TICKET_SECRET --env staging
```
Lặp lại với `--env production` cho bản phát hành chính thức. Khi xoay JWT secret, cần cập nhật `SUPABASE_JWT_SECRET` khớp với JWT Legacy/JWKS của Supabase project.

### 3.3. Deploy & Rollback
```powershell
# Kiểm tra TypeScript Worker
npm --prefix backend/worker run typecheck

# Deploy staging
npx --prefix backend/worker wrangler deploy --env staging

# Deploy production
npx --prefix backend/worker wrangler deploy --env production

# Rollback nhanh về phiên bản liền trước nếu có sự cố
npx --prefix backend/worker wrangler rollback --env production
```

> Lưu ý: `GameRoomDO` dùng Durable Object SQLite storage (`new_sqlite_classes: ["GameRoomDO"]`) và WebSocket Hibernation API. Nếu đổi tên class Durable Object về sau, cần thêm block `migrations` mới trong `wrangler.jsonc`.

---

## 4. Chi Phí & Phụ Thuộc Vận Hành (Free Tier & Scale)

| Thành Phần | Gói Miễn Phí (Ước Lượng) | Điểm Cần Theo Dõi Khi Tăng Trưởng |
|---|---|---|
| **Supabase Auth & Postgres** | 50.000 MAU, 500 MB Postgres, 1 GB Storage | Các bảng `matches` / `leaderboard_entries` tăng theo số trận; theo dõi dung lượng DB & index. |
| **Cloudflare Workers** | 100.000 requests/ngày (Free) hoặc Workers Paid (\$5/tháng gồm 10M requests) | Kiểm soát rate limit mỗi IP & mỗi user đã tích hợp sẵn ở gateway (`checkRateLimit`). |
| **Cloudflare Durable Objects** | Yêu cầu Workers Paid (\$5/tháng) để chạy DO trên edge ở quy mô production, gồm 1M requests + 400k GB-s/tháng | Mỗi trận 2–4 phút gửi ~10 Hz state delta (`setAlarm` 100ms). Phòng nhàn rỗi ở lobby tự hibernate, chi phí CPU gần như 0. |
| **Voice Chat (WebRTC P2P)** | Miễn phí qua STUN (`stun.l.google.com`, `stun.cloudflare.com`) | Người dùng sau NAT đối xứng (symmetric NAT / 4G doanh nghiệp) có thể cần cấu hình thêm Cloudflare Calls TURN và đặt URL vào `VITE_TURN_URL`. |

---

## 5. Xác Thực & Build Phát Hành Đa Nền Tảng

```powershell
# Unit & invariant tests (offline, solo, save merge, authoritative match sim, RLS SQL hygiene)
npm test

# Tích hợp 4-client thật với Cloudflare Worker & GameRoomDO cục bộ
npm run test:worker

# Audit UI/UX 5 màn hình (667x375, 844x390, 1024x768, 1280x720, 1920x1080) qua Chrome Headless
npm run audit:ui

# Đồng bộ web assets sang Android
npm run sync:android

# Build Android APK (yêu cầu JDK 17 + Android SDK trong android/local.properties)
npm run build:apk

# Đóng gói Windows EXE (.NET 8 Self-Contained WinForms/WebView2)
npm run build:exe
```
