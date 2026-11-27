# DUCK CATCHER – Cuộc Đua Bắt Vịt (3D Stylized PBR Expansion)

**Tác giả / Author:** **Thawnnn**

Trò chơi 3D **DUCK CATCHER – Cuộc Đua Bắt Vịt** được xây dựng bằng **Three.js + React 18 + TypeScript + Vite**, đi kèm **gói Android APK chạy offline** (`com.thawnnn.duckcatcher`). Trò chơi kết hợp phong cách voxel bo cạnh dễ thương kiểu Crossy Road cho đàn vịt, 5 mẫu thuyền và 6 mẫu vợt 3D xuất `.glb` tham gia gameplay, 8 bản đồ hồ nước với thời tiết/mùa/thời gian động, nhạc nền MP3 đa bài, **2 giao diện hài hòa cho PC & Mobile (xoay ngang)** và hệ thống tối ưu hiệu năng **Adaptive Quality**.

---

## Cài đặt, Build Web & Đóng gói Android APK

```bash
npm install
npm run dev
```

Xuất lại 11 mô hình `.glb` thuyền/vợt và 11 bản vẽ concept SVG:

```bash
node scripts/export_glb_assets.mjs
```

Kiểm tra TypeScript, build bản Production & chạy Preview:

```bash
npx tsc --noEmit
npm run build
npm run preview
```

Đồng bộ asset web sang Android và build file `.apk` offline:

```bash
npm run sync:android
npm run build:apk
```

File APK đóng gói sẵn: [DuckCatcher-Thawnnn-v1.0.apk](file:///d:/code/duckduck/release/DuckCatcher-Thawnnn-v1.0.apk) (`6,275,464` bytes).

---

## Các hệ thống chính

### 1. Sửa lỗi Vật lý Va chạm & Kẹt Thuyền
- **Loại bỏ bẫy kẹt & vật cản chồng chéo** ([MapManager.ts](file:///d:/code/duckduck/src/game/MapManager.ts)): hàm `hasSafeClearance` kiểm tra khoảng hở tối thiểu giữa phao/thùng/khúc gỗ và đảo/bến trước khi đăng ký collider.
- **Bộ giải va chạm đa vòng trượt mượt** ([LakeEnvironment.ts](file:///d:/code/duckduck/src/game/LakeEnvironment.ts)): `resolveBoatCollision` chạy tối đa 4 vòng lặp với `SEP_EPS = 0.04`, đẩy ra theo cạnh gần nhất khi tâm thuyền chạm `BoxCollider`.
- **Trượt tiếp tuyến, bẻ mũi quanh đảo & chống chìm/rung** ([BoatPhysicsController.ts](file:///d:/code/duckduck/src/game/BoatPhysicsController.ts), [GameEngine.ts](file:///d:/code/duckduck/src/game/GameEngine.ts)): xuất phát tại bến quay mũi hướng ra hồ (`yaw = 0`), trượt tiếp tuyến và tự bẻ mũi quanh vật cản tròn, `collisionCooldown = 0.42s`, tự giải kẹt `0.35s`, giới hạn nhún dọc `joltOffset` (`[-0.22, 0.24]`) và `draftSink <= 0.18`.

### 2. Hai Giao Diện Riêng (PC & Mobile Landscape) + Thông Báo Gọn + Tác Giả **Thawnnn**
- **Tự động tách 2 chế độ PC & Mobile** ([ResponsiveUIManager.ts](file:///d:/code/duckduck/src/ui/ResponsiveUIManager.ts), [UIManager.tsx](file:///d:/code/duckduck/src/ui/UIManager.tsx)): `'pc'` (dùng [MainMenu.tsx](file:///d:/code/duckduck/src/ui/screens/MainMenu.tsx) + [GameHUD.tsx](file:///d:/code/duckduck/src/ui/screens/GameHUD.tsx)) và `'mobile'` (dùng [MobileMainMenu.tsx](file:///d:/code/duckduck/src/ui/screens/MobileMainMenu.tsx) + [MobileGameHUD.tsx](file:///d:/code/duckduck/src/ui/screens/MobileGameHUD.tsx)); có nút chuyển `Tự động / PC / Mobile` trong [SettingsModal.tsx](file:///d:/code/duckduck/src/ui/screens/SettingsModal.tsx).
- **Mobile Landscape mặc định (hài hòa từ điện thoại tới tablet)** + khóa `android:screenOrientation="sensorLandscape"` trong [AndroidManifest.xml](file:///d:/code/duckduck/android/app/src/main/AndroidManifest.xml):
  - Menu ngang 2 cột cân đối, chống cắt chữ bằng `minWidth: 0` + `textOverflow: 'ellipsis'` trên [SpriteButton.tsx](file:///d:/code/duckduck/src/ui/components/SpriteButton.tsx).
  - Toàn bộ modal ([PauseMenu.tsx](file:///d:/code/duckduck/src/ui/screens/PauseMenu.tsx), [ResultMenu.tsx](file:///d:/code/duckduck/src/ui/screens/ResultMenu.tsx), [WorldSelectionModal.tsx](file:///d:/code/duckduck/src/ui/screens/WorldSelectionModal.tsx), [GarageModal.tsx](file:///d:/code/duckduck/src/ui/screens/GarageModal.tsx), [SettingsModal.tsx](file:///d:/code/duckduck/src/ui/screens/SettingsModal.tsx), [CollectionModal.tsx](file:///d:/code/duckduck/src/ui/screens/CollectionModal.tsx), [LeaderboardModal.tsx](file:///d:/code/duckduck/src/ui/screens/LeaderboardModal.tsx), [GuideModal.tsx](file:///d:/code/duckduck/src/ui/screens/GuideModal.tsx)) giới hạn `calc(100dvh - 16px)` và cuộn nội bộ chống tràn khung.
- **Thông báo bắt vịt / rơi vịt thu gọn 1 dòng** ([FloatingPopups.tsx](file:///d:/code/duckduck/src/ui/components/FloatingPopups.tsx), [GameState.ts](file:///d:/code/duckduck/src/game/GameState.ts), [index.css](file:///d:/code/duckduck/src/index.css)): thanh pill mảnh cao `~23px`, giữ tối đa 2 dòng sát mép trên trong `1.45s` để giữ thoáng tầm nhìn chèo thuyền phía trước.
- **Tác giả `Thawnnn`**: hiển thị trên Menu chính, [LoadingScreen.tsx](file:///d:/code/duckduck/src/ui/screens/LoadingScreen.tsx), [SettingsModal.tsx](file:///d:/code/duckduck/src/ui/screens/SettingsModal.tsx), [GuideModal.tsx](file:///d:/code/duckduck/src/ui/screens/GuideModal.tsx), [index.html](file:///d:/code/duckduck/index.html), [package.json](file:///d:/code/duckduck/package.json) và Android metadata.

### 3. Nội dung 3D, Âm thanh & Android APK Offline
- **10 Biến thể Vịt Voxel Bo Cạnh**: [DuckModel.ts](file:///d:/code/duckduck/src/game/models/DuckModel.ts).
- **Nhạc nền MP3 thực & SFX**: [BackgroundMusic.tsx](file:///d:/code/duckduck/src/game/BackgroundMusic.tsx) (`meadow_morning.mp3`, `island_breeze.mp3`, `verdant_bloom.mp3`) + [AudioManager.ts](file:///d:/code/duckduck/src/game/AudioManager.ts).
- **5 Thuyền 3D & 6 Vợt 3D (`.glb` + Xưởng 3D)**: [BoatModels.ts](file:///d:/code/duckduck/src/game/models/BoatModels.ts), [NetModels.ts](file:///d:/code/duckduck/src/game/models/NetModels.ts), [GarageModal.tsx](file:///d:/code/duckduck/src/ui/screens/GarageModal.tsx).
- **8 Bản đồ, 6 Thời tiết, 4 Buổi, 4 Mùa & 6 Chế độ chơi**: [MapManager.ts](file:///d:/code/duckduck/src/game/MapManager.ts), [WorldSelectionModal.tsx](file:///d:/code/duckduck/src/ui/screens/WorldSelectionModal.tsx).
- **Hiệu năng & FPS**: [PerformanceManager.ts](file:///d:/code/duckduck/src/game/PerformanceManager.ts), [GraphicsQualityManager.ts](file:///d:/code/duckduck/src/game/GraphicsQualityManager.ts), [PerfOverlay.tsx](file:///d:/code/duckduck/src/ui/components/PerfOverlay.tsx).
- **Android APK Wrapper**: [MainActivity.java](file:///d:/code/duckduck/android/app/src/main/java/com/thawnnn/duckcatcher/MainActivity.java) phục vụ toàn bộ bundle & asset offline qua `WebViewAssetLoader`.

---

## Điều khiển
- `W / A / S / D` hoặc phím mũi tên: Chèo và lái thuyền
- `Space` hoặc `Chuột Trái` (PC): Vung vợt bắt vịt
- `E`: Cập bến chốt điểm hoặc giao vịt tại phao
- `C`: Đổi góc camera (`Standard` / `Tactical` / `Cinematic`)
- `Esc`: Tạm dừng / Tiếp tục
- **Mobile (Ngang)**: Joystick ảo (trái) + Nút Vợt / Cập Bến (phải)

---

## Kết quả Kiểm tra Thực tế
- `npx tsc --noEmit` & `npm run build`: **0 lỗi** (`91 modules`, `dist/index.html 0.89 kB`, `dist/assets/index-B169_u9T.css 8.25 kB`, `dist/assets/index-BAsexrvS.js 1,031.87 kB`).
- **Kiểm thử tràn chữ & tràn khung trên Chrome Headless (18 trạng thái màn hình & modal)**:
  - PC `1280x720` (`profile: "pc"`), Mobile Landscape `844x390` & `667x375`, Tablet Landscape `1024x768` (`profile: "mobile-landscape"`): kiểm tra Menu chính, Cài đặt, Bản đồ, Xưởng 3D, Bộ sưu tập, Bảng xếp hạng, Hướng dẫn, HUD gameplay và Pause Modal đều đạt `docOverflowX: false`, `docOverflowY: false`, `panelIssues: []`, `textOverflows: []`, `Console Errors Count: 0`.
  - Kích thước thẻ thông báo mới (`.toast-card`): `height: 23px`, `width: 121px`.
- **Android APK Verification** ([DuckCatcher-Thawnnn-v1.0.apk](file:///d:/code/duckduck/release/DuckCatcher-Thawnnn-v1.0.apk)):
  - Dung lượng: `6,275,464` bytes; đồng bộ `77` file (`3.60 MB`).
  - `aapt2 dump badging`: `package: name='com.thawnnn.duckcatcher'`, `versionCode='1'`, `versionName='1.0.0'`, `minSdkVersion:'24'`, `targetSdkVersion:'35'`, `compileSdkVersion:'36'`, `application-label:'Duck Catcher'`.
  - `apksigner verify`: `Verifies` (`APK Signature Scheme v2: true`, `Number of signers: 1`).
  - Bên trong APK xác nhận có `classes.dex`, `assets/index.html`, `assets/assets/audio/meadow_morning.mp3`, `assets/assets/models/boats/boat_classic.glb`.
- **Phạm vi chưa kiểm thử phần cứng thực**: chưa cài và chơi trực tiếp trên điện thoại Android vật lý trong môi trường hiện tại.
