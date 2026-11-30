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

Đóng gói và build file `.exe` chạy độc lập cho Windows PC (WebView2 + .NET 8 Single-File Self-Contained):

```bash
npm run pack:pc
npm run build:exe
```

Các file phát hành sẵn trong `release/`:
- **Android APK (Offline Landscape)**: [DuckCatcher-Thawnnn-v1.0.apk](file:///d:/code/duckduck/release/DuckCatcher-Thawnnn-v1.0.apk) (`6,275,464` bytes)
- **Windows PC EXE (Offline Single-File Win64)**: [DuckCatcher-Thawnnn-v1.0-PC.exe](file:///d:/code/duckduck/release/DuckCatcher-Thawnnn-v1.0-PC.exe) (`74,953,410` bytes)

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

### 3. Bản Mở Rộng Thế Giới – World Expansion & Living Islands Update
- **Hồ nước mở rộng (`112m`) & 7 kiểu đảo nhỏ thủ công** ([MapManager.ts](file:///d:/code/duckduck/src/game/MapManager.ts), [IslandProps.ts](file:///d:/code/duckduck/src/game/models/IslandProps.ts), [LakeEnvironment.ts](file:///d:/code/duckduck/src/game/LakeEnvironment.ts)): bờ cát `sandbar`, chóp đá `rock_spire`, cổ thụ `ancient_tree`, thảm hoa `flower_meadow`, đầm sen `lotus_cove`, cầu gỗ `wooden_bridge_islet`, chòi nghỉ `rest_hut` kèm shader mặt nước mở rộng `uShores[18]` và giải phóng bộ nhớ `disposeObject3D` khi chuyển bản đồ.
- **Khu Thương Mại Bờ Hồ & 3 Cửa Hàng 3D Tương Tác** ([VillageBuildings.ts](file:///d:/code/duckduck/src/game/models/VillageBuildings.ts), [NPCModels.ts](file:///d:/code/duckduck/src/game/models/NPCModels.ts), [NPCManager.ts](file:///d:/code/duckduck/src/game/NPCManager.ts)):
  - `Xưởng Thuyền Mộc Lam` — NPC **Bác Lâm** ([NPCDialogueModal.tsx](file:///d:/code/duckduck/src/ui/screens/NPCDialogueModal.tsx), [GarageModal.tsx](file:///d:/code/duckduck/src/ui/screens/GarageModal.tsx) có xác nhận mua/nâng cấp).
  - `Tiệm Vợt Sóng Xanh` — NPC **Cô Hạnh** (mở quầy vợt 3D).
  - `Vựa Vịt Bờ Lau` — NPC **Chú Tư** ([DuckMarketModal.tsx](file:///d:/code/duckduck/src/ui/screens/DuckMarketModal.tsx) định giá theo loài vịt/bản đồ/Vợt Hoàng Kim, trừ vịt trên thuyền thực tế & chống bán trùng).
- **Tách biệt hoàn toàn Bến Thuyền & Bán Vịt** ([DockReturnModal.tsx](file:///d:/code/duckduck/src/ui/screens/DockReturnModal.tsx), [GameEngine.ts](file:///d:/code/duckduck/src/game/GameEngine.ts)): Cập bến `Bến Thuyền` (`E` / nút bấm) **chỉ** mở hộp thoại xác nhận rời hồ về Menu chính, giữ nguyên tiến trình và vịt đang chở — không tự động bán vịt hoặc cộng xu.
- **8 Bản Đồ Liên Thông, Nhiệm Vụ Hồ & Cổng Thủy Lộ** ([WorldQuestManager.ts](file:///d:/code/duckduck/src/game/WorldQuestManager.ts), [LivingWorldManager.ts](file:///d:/code/duckduck/src/game/LivingWorldManager.ts)): phao checkpoint phát sáng 3D, thanh chắn cổng thủy lộ Bắc/Nam, chuyển hồ mượt mà giữ nguyên thuyền/vợt/xu/vịt đang chở, cùng chim bay, bướm lượn, khói bếp, cây lau đung đưa và đèn lồng đêm.

### 4. Nội dung 3D, Âm thanh & Android APK Offline
- **10 Biến thể Vịt Voxel Bo Cạnh**: [DuckModel.ts](file:///d:/code/duckduck/src/game/models/DuckModel.ts).
- **Nhạc nền MP3 thực & SFX**: [BackgroundMusic.tsx](file:///d:/code/duckduck/src/game/BackgroundMusic.tsx) (`meadow_morning.mp3`, `island_breeze.mp3`, `verdant_bloom.mp3`) + [AudioManager.ts](file:///d:/code/duckduck/src/game/AudioManager.ts).
- **5 Thuyền 3D & 6 Vợt 3D (`.glb` + Xưởng 3D)**: [BoatModels.ts](file:///d:/code/duckduck/src/game/models/BoatModels.ts), [NetModels.ts](file:///d:/code/duckduck/src/game/models/NetModels.ts), [GarageModal.tsx](file:///d:/code/duckduck/src/ui/screens/GarageModal.tsx).
- **8 Bản đồ, 6 Thời tiết, 4 Buổi, 4 Mùa & 6 Chế độ chơi**: [MapManager.ts](file:///d:/code/duckduck/src/game/MapManager.ts), [WorldSelectionModal.tsx](file:///d:/code/duckduck/src/ui/screens/WorldSelectionModal.tsx).
- **Hiệu năng & FPS**: [PerformanceManager.ts](file:///d:/code/duckduck/src/game/PerformanceManager.ts), [GraphicsQualityManager.ts](file:///d:/code/duckduck/src/game/GraphicsQualityManager.ts), [PerfOverlay.tsx](file:///d:/code/duckduck/src/ui/components/PerfOverlay.tsx).
- **Android APK Wrapper**: [MainActivity.java](file:///d:/code/duckduck/android/app/src/main/java/com/thawnnn/duckcatcher/MainActivity.java) phục vụ toàn bộ bundle & asset offline qua `WebViewAssetLoader`.
- **Windows PC EXE Host**: [DuckCatcherPC.csproj](file:///d:/code/duckduck/desktop/DuckCatcherPC.csproj), [MainForm.cs](file:///d:/code/duckduck/desktop/MainForm.cs), [pack_pc_assets.mjs](file:///d:/code/duckduck/scripts/pack_pc_assets.mjs) nhúng trực tiếp toàn bộ bundle web/MP3/GLB (`www.zip`) và icon `app.ico` vào một file `.exe` duy nhất (`win-x64 --self-contained true`), tự giải nén sang `%LOCALAPPDATA%\DuckCatcher-Thawnnn\www\` và phục vụ qua `https://duckcatcher.local/index.html` trên Microsoft Edge WebView2.

---

## Điều khiển
- `W / A / S / D` hoặc phím mũi tên: Chèo và lái thuyền
- `Space` hoặc `Chuột Trái` (PC): Vung vợt bắt vịt
- `E`: Cập bến chốt điểm hoặc giao vịt tại phao
- `C`: Đổi góc camera (`Standard` / `Tactical` / `Cinematic`)
- `F11` (bản `.exe` PC): Bật/tắt toàn màn hình (Borderless Fullscreen)
- `Esc`: Tạm dừng / Tiếp tục
- **Mobile (Ngang)**: Joystick ảo (trái) + Nút Vợt / Cập Bến (phải)

---

## Kết quả Kiểm tra Thực tế
- **Kiểm chứng Ultra Realistic 3D Graphics & Extreme Performance Optimization**:
  - **Bảo toàn nguyên vẹn 100% Model Vịt**: [DuckModel.ts](file:///d:/code/duckduck/src/game/models/DuckModel.ts) (`SHA-256: AC7B33D290A644010A88052B67AC5567DAD254A9232BC01A96E5D517457E222D`) và [VoxelBuilder.ts](file:///d:/code/duckduck/src/game/utils/VoxelBuilder.ts) (`SHA-256: 5E29973EE1274FC035A337C83B7DA39F5EE6E04B91640AEC958C0DF1B62CE0B6`) giữ nguyên tuyệt đối (`git diff` rỗng); toàn bộ 10 biến thể vịt giữ đúng số mesh (`classic: 18`, `white: 20`, `pastel: 20`, `hat: 21`, `sunhat: 21`, `cool: 17`, `scarf: 20`, `aqua: 20`, `pink: 22`, `royal: 23`).
  - **Kiến trúc PBR, Shaders & Tối ưu**: [ProceduralTextures.ts](file:///d:/code/duckduck/src/game/materials/ProceduralTextures.ts) (Sobel tangent-space `normalMap`, `aoMap`, `roughnessMap`, 4 PMREM IBL theo thời gian trong ngày), [MaterialLibrary.ts](file:///d:/code/duckduck/src/game/materials/MaterialLibrary.ts), [WorldOptimizer.ts](file:///d:/code/duckduck/src/game/WorldOptimizer.ts) (`batchStaticGroup`, vertex height AO, grounding contact shadow, `DistanceLODController`), [LakeEnvironment.ts](file:///d:/code/duckduck/src/game/LakeEnvironment.ts) (nước GLSL 3 lớp + Beer-Lambert + caustics + sóng mũi/đuôi thuyền GPU), [GameScene.ts](file:///d:/code/duckduck/src/game/GameScene.ts) (`AgXToneMapping`, bầu trời Rayleigh/Mie, 90 cụm mây `InstancedMesh`, shadow bám texel, hậu kỳ `EffectComposer` riêng cho `cinematic_ultra`), và 5 preset đồ họa trong [GraphicsQualityManager.ts](file:///d:/code/duckduck/src/game/GraphicsQualityManager.ts) + [SettingsModal.tsx](file:///d:/code/duckduck/src/ui/screens/SettingsModal.tsx).
  - **So sánh Benchmark Chrome Headless `1280x720` (SwiftShader software WebGL2 — không thay thế GPU phần cứng thật)**:
    - *Trước tối ưu (`ultra` cũ)*: `frameMs ~200 ms`, `5 FPS`, `169 DC` (bản đồ cũ ít PBR/shadow/GLSL).
    - *Sau tối ưu*: `mobile_perf` đạt `renderMs: 6.0 ms`, `431 DC`, `170,342 triangles`; `high` đạt `renderMs: 16.6 ms`, `848 DC`; `ultra_perf` đạt `renderMs: 20.1 ms`, `697 DC` (`278,513 triangles`), `storm_night` `renderMs: 18.4 ms`; `cinematic_ultra` (`2048px` shadow + `EffectComposer` bloom) render nặng `11.1 s` trên SwiftShader CPU nên mặc định `Auto` chọn `ultra_perf` / giới hạn step-up để hướng tới 120+ FPS trên GPU phần cứng thật.
    - *Chu kỳ 8 bản đồ (`green_valley -> ... -> green_valley`)*: `geometries` ổn định từ `434` về `428` (không rò rỉ geometry), `textures` từ `270` lên `350` khi cache PBR theo từng biome rồi giữ phẳng (`346 -> 350`), `errorsCount: 0`.
  - **Build & Cross-Viewport UI**: `npx tsc --noEmit` + `npm run build` (`112 modules transformed`, `1,151.71 kB`, `0 lỗi`); `npm run sync:android` (`Synced 77 files (3.69 MB)`); `verify_world.ts` (`ALL_WORLD_EXPANSION_INVARIANTS_PASSED`); kiểm thử UI Chrome Headless đạt `0 overflow` / `0 outOfBoundsButtons` cho Menu, Settings (6 preset) và HUD trên `1280x720`, `844x390` và `667x375`.
- **Kiểm chứng World Expansion & Living Islands Update**:
  - `npx tsc --noEmit` & `npm run build`: **0 lỗi** (`100 modules transformed`, `dist/assets/index-CyTUX7sz.js 1,104.42 kB`, `built in 5.57s`).
  - `npm run sync:android`: **0 lỗi** (`Synced 77 files (3.67 MB) to D:\code\duckduck\android\app\src\main\assets`).
  - **Node Invariants Suite**: xác minh migrate Save cũ, công thức giá bán vịt tại `Vựa Vịt Bờ Lau`, trừ tồn kho nguyên tử & chống bán trùng, hoàn thành nhiệm vụ + mở khóa cổng thủy lộ trên cả 8 bản đồ, và kiểm tra không kẹt collider tại toàn bộ điểm spawn, 3 vùng NPC và checkpoint.
  - **Chrome Headless WebGL & UI Audit**: kiểm tra PC (`1280x720`), Mobile Landscape (`844x390` & `667x375`) cho Menu chính, Gameplay HUD (có Quest Pill) và hộp thoại xác nhận cập bến (`DockReturnModal`) đều đạt `overflowX: false`, `overflowY: false`, `outOfBoundsButtons: 0`, `errorsCount: 0`.
- `npx tsc --noEmit` & `npm run build` (bản trước): **0 lỗi** (`91 modules`, `dist/index.html 0.89 kB`, `dist/assets/index-B169_u9T.css 8.25 kB`, `dist/assets/index-BAsexrvS.js 1,031.87 kB`).
- **Kiểm thử tràn chữ & tràn khung trên Chrome Headless (18 trạng thái màn hình & modal)**:
  - PC `1280x720` (`profile: "pc"`), Mobile Landscape `844x390` & `667x375`, Tablet Landscape `1024x768` (`profile: "mobile-landscape"`): kiểm tra Menu chính, Cài đặt, Bản đồ, Xưởng 3D, Bộ sưu tập, Bảng xếp hạng, Hướng dẫn, HUD gameplay và Pause Modal đều đạt `docOverflowX: false`, `docOverflowY: false`, `panelIssues: []`, `textOverflows: []`, `Console Errors Count: 0`.
  - Kích thước thẻ thông báo mới (`.toast-card`): `height: 23px`, `width: 121px`.
- **Android APK Verification (bản mới nhất)** ([DuckCatcher-Thawnnn-v1.0.apk](file:///d:/code/duckduck/release/DuckCatcher-Thawnnn-v1.0.apk)):
  - Dung lượng: `6,317,170` bytes; đồng bộ `77` file (`3.69 MB`) qua `npm run build:apk`.
  - `aapt2 dump badging`: `package: name='com.thawnnn.duckcatcher'`, `versionCode='1'`, `versionName='1.0.0'`, `minSdkVersion:'24'`, `targetSdkVersion:'35'`, `compileSdkVersion:'36'`.
  - `apksigner verify`: `Verifies` (`APK Signature Scheme v2: true`, `Number of signers: 1`).
  - Bên trong APK xác nhận có `classes.dex` (`6,407,428` B), `assets/index.html` (`901` B), `assets/assets/index-TzP_S6dr.js` (`1,154,999` B), `assets/assets/audio/meadow_morning.mp3` (`744,657` B), `assets/assets/models/boats/boat_classic.glb` (`8,788` B), `assets/assets/models/nets/net_golden.glb` (`21,244` B).
- **Windows PC EXE Verification (bản mới nhất)** ([DuckCatcher-Thawnnn-v1.0-PC.exe](file:///d:/code/duckduck/release/DuckCatcher-Thawnnn-v1.0-PC.exe)):
  - Build single-file `win-x64 --self-contained true` qua `npm run build:exe` (`.NET SDK 8.0.406` + `Microsoft.Web.WebView2 1.0.2903.40`): dung lượng `74,994,882` bytes (`www.zip 2.76 MB`, `app.ico 13,088 bytes`).
  - PE `VersionInfo`: `CompanyName: Thawnnn`, `ProductName: DUCK CATCHER - Cuoc Dua Bat Vit`, `FileVersion: 1.0.0.0`.
  - Smoke test khởi chạy thực tế: tiến trình chạy ổn định (`PROCESS_RUNNING=True`), tự giải nén sang `%LOCALAPPDATA%\DuckCatcher-Thawnnn\www\` với bundle `index-TzP_S6dr.js` (`1,154,999` bytes) khớp hoàn toàn bản build mới nhất.
- **Phạm vi chưa kiểm thử thực địa**: chưa chơi tương tác trực tiếp bằng cửa sổ GUI desktop trên màn hình người dùng hoặc cài đặt APK trên thiết bị Android vật lý trong môi trường tự động này.
