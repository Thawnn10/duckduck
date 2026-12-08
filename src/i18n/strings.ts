import { Language } from '../types/game';

export interface UIStrings {
  gameSubtitle: string;
  playNow: string;
  worldMapBtn: string;
  garageBtn: string;
  collection: string;
  leaderboard: string;
  guide: string;
  settings: string;
  resume: string;
  restart: string;
  backToMenu: string;
  pauseTitle: string;
  catchBtn: string;
  dockBtn: string;
  dockPrompt: string;
  deliveryPrompt: string;
  ducksLabel: string;
  stabilityLabel: string;
  overloadWarn: string;
  slippingWarn: string;
  scoreLabel: string;
  coinsLabel: string;
  bestLabel: string;
  dockedDucks: string;
  droppedDucks: string;
  rareBonus: string;
  dockBonus: string;
  missionBonus: string;
  totalScore: string;
  coinsReward: string;
  newRecord: string;
  resultTitle: string;
  missionCleared: string;
  missionFailed: string;
  playAgain: string;
  musicVolume: string;
  sfxVolume: string;
  musicTrackLabel: string;
  cameraShake: string;
  qualityPresetLabel: string;
  targetFpsLabel: string;
  dynamicResLabel: string;
  fpsCounterLabel: string;
  hapticsLabel: string;
  sensitivity: string;
  showJoystick: string;
  languageLabel: string;
  on: string;
  off: string;
  close: string;
  boatsTab: string;
  netsTab: string;
  flairTab: string;
  owned: string;
  equipped: string;
  equip: string;
  buy: string;
  upgrade: string;
  maxLevel: string;
  enabled: string;
  enable: string;
  caughtTimes: string;
  undiscovered: string;
  rarityCommon: string;
  raritySpecial: string;
  rarityRare: string;
  noRecordsYet: string;
  totalRescued: string;
  bestHaul: string;
  guideControlsTitle: string;
  guideGameplayTitle: string;
  guideRiskTitle: string;
  guideControlsBody: string[];
  guideGameplayBody: string[];
  guideRiskBody: string[];
  toastCaught: string;
  toastDropped: string;
  toastBonus: string;
  toastRare: string;
  toastDockReady: string;
  toastBoatFull: string;
  toastDeliveryDone: string;
  toastMapUnlocked: string;
  achievementUnlocked: string;
  loadingLake: string;
  speciesCollected: string;
  worldSelectTitle: string;
  weatherLabel: string;
  timeLabel: string;
  seasonLabel: string;
  modeLabel: string;
  capacityLabel: string;
  speedLabel: string;
  handlingLabel: string;
  hoopLabel: string;
  reachLabel: string;
  swingSpeedLabel: string;
  multiCatchLabel: string;
  difficultyLabel: string;
  unlockWithCoins: string;
  lockedMilestone: string;
  dragRotateHint: string;
  cameraViewLabel: string;
  authorLabel: string;
  authorName: string;
  uiLayoutLabel: string;
  uiLayoutAuto: string;
  uiLayoutPC: string;
  uiLayoutMobile: string;
  rotateLandscapeHint: string;
  navWorlds: string;
  navGarage: string;
  navCollection: string;
  navRank: string;
  navGuide: string;
  shopBoatName: string;
  shopNetName: string;
  shopDuckMarketName: string;
  npcBoatBuilderName: string;
  npcNetMakerName: string;
  npcDuckTraderName: string;
  talkPromptBtn: string;
  pressEToTalk: string;
  dockMenuConfirmTitle: string;
  dockMenuConfirmDesc: string;
  dockReturnToMenuBtn: string;
  keepExploringBtn: string;
  duckMarketEmpty: string;
  duckMarketCarry: string;
  duckMarketUnitPrice: string;
  duckMarketTotalValue: string;
  sellOneSpeciesBtn: string;
  sellAllDucksBtn: string;
  confirmTradeBtn: string;
  cancelTradeBtn: string;
  confirmSalePrompt: string;
  confirmBuyPrompt: string;
  tradeSuccessToast: string;
  questTrackerPrefix: string;
  questGateOpenBadge: string;
  gateLockedPrompt: string;
  gateEnterPrompt: string;
  gateReturnPrompt: string;
  transitionEntering: string;
  checkpointReachedToast: string;
  worldQuestRewardToast: string;
  askBoatAdviceBtn: string;
  askNetAdviceBtn: string;
  askPriceListBtn: string;
  openShopBtn: string;
  openMarketBtn: string;
  farewellBtn: string;
  // Online, Auth, Profile, Friends, Lobby, Multiplayer, Voice/Chat, Achievements, Dailies
  onlinePlayBtn: string;
  soloPlayBtn: string;
  accountBtn: string;
  signInBtn: string;
  signUpBtn: string;
  recoverBtn: string;
  signOutBtn: string;
  guestLabel: string;
  offlineModeBanner: string;
  emailLabel: string;
  passwordLabel: string;
  confirmPasswordLabel: string;
  usernameLabel: string;
  displayNameLabel: string;
  otpCodeLabel: string;
  useOtpMode: string;
  usePasswordMode: string;
  sendOtpBtn: string;
  verifyOtpBtn: string;
  recoverHint: string;
  recoverSentGeneric: string;
  newPasswordLabel: string;
  changePasswordBtn: string;
  deleteAccountBtn: string;
  deleteAccountConfirm: string;
  saveMergeTitle: string;
  saveMergeDesc: string;
  mergeAndSyncBtn: string;
  keepCloudBtn: string;
  localProgressLabel: string;
  cloudProgressLabel: string;
  profileTitle: string;
  friendCodeLabel: string;
  copyCodeBtn: string;
  copiedToast: string;
  levelLabel: string;
  matchesPlayedLabel: string;
  winsLabel: string;
  lossesLabel: string;
  recentMatchesTitle: string;
  privacyTitle: string;
  privacyShowOnline: string;
  privacyAllowFriendReq: string;
  privacyAllowChat: string;
  privacyAllowVoice: string;
  privacyPublicBoard: string;
  friendsTitle: string;
  friendsTab: string;
  requestsTab: string;
  blockedTab: string;
  searchFriendPlaceholder: string;
  addFriendBtn: string;
  inviteToRoomBtn: string;
  acceptBtn: string;
  declineBtn: string;
  cancelBtn: string;
  unfriendBtn: string;
  blockBtn: string;
  unblockBtn: string;
  reportBtn: string;
  reportTitle: string;
  reportSubmitBtn: string;
  lobbyTitle: string;
  createRoomBtn: string;
  joinRoomBtn: string;
  roomCodePlaceholder: string;
  roomCodeLabel: string;
  modeATitle: string;
  modeADesc: string;
  modeBTitle: string;
  modeBDesc: string;
  privacyPrivate: string;
  privacyFriendsOnly: string;
  readyBtn: string;
  unreadyBtn: string;
  startMatchBtn: string;
  leaveRoomBtn: string;
  kickBtn: string;
  hostLabel: string;
  countdownTitle: string;
  itemOddsBtn: string;
  itemOddsTitle: string;
  itemBlindName: string;
  itemBlindDesc: string;
  itemWaveName: string;
  itemWaveDesc: string;
  itemSnatchName: string;
  itemSnatchDesc: string;
  itemJamName: string;
  itemJamDesc: string;
  backupNetBtn: string;
  backupNetActive: string;
  reclaimBuffLabel: string;
  useItemBtn: string;
  chatTitle: string;
  chatPlaceholder: string;
  voiceMicOn: string;
  voiceMicOff: string;
  voiceDeafen: string;
  voiceJoin: string;
  voiceLeave: string;
  achievementsTitle: string;
  claimRewardBtn: string;
  claimedBadge: string;
  lockedBadge: string;
  dailiesTitle: string;
  streakLabel: string;
  resetsInUtc: string;
  scopeWeekly: string;
  scopeSeason: string;
  scopeAllTime: string;
  scopeFriends: string;
  scopeLocal: string;
  trailsTab: string;
  framesTab: string;
  cosmeticTag: string;
  gameplayTag: string;
  fairPlayNote: string;
  reduceMotionLabel: string;
  reduceFlashLabel: string;
  rematchBtn: string;
  backToLobbyBtn: string;
  stageLabel: string;
  gateGuideFollow: string;
  tieBadge: string;
}

export const STRINGS: Record<Language, UIStrings> = {
  vi: {
    gameSubtitle: 'DUCK CATCHER – CUỘC ĐUA BẮT VỊT',
    playNow: 'Chơi Ngay',
    worldMapBtn: 'Bản Đồ (8 Hồ)',
    garageBtn: 'Xưởng Thuyền & Vợt',
    collection: 'Bộ Sưu Tập',
    leaderboard: 'Bảng Xếp Hạng',
    guide: 'Hướng Dẫn',
    settings: 'Cài Đặt',
    resume: 'Tiếp Tục',
    restart: 'Chơi Lại',
    backToMenu: 'Về Menu',
    pauseTitle: 'TẠM DỪNG',
    catchBtn: 'BẮT VỊT',
    dockBtn: 'CẬP BẾN (E)',
    dockPrompt: 'Đã vào vùng bến! Nhấn E hoặc nút CẬP BẾN để chốt điểm',
    deliveryPrompt: 'Đã tới Trạm Giao Vịt! Nhấn E hoặc nút Giao Vịt!',
    ducksLabel: 'Vịt trên thuyền',
    stabilityLabel: 'ĐỘ ỔN ĐỊNH',
    overloadWarn: 'Thuyền sắp quá tải! Hãy giảm tốc hoặc quay về bến!',
    slippingWarn: 'Cẩn thận! Có chú vịt sắp trượt rơi xuống hồ!',
    scoreLabel: 'Điểm',
    coinsLabel: 'Xu',
    bestLabel: 'Kỷ lục',
    dockedDucks: 'Vịt về bến an toàn',
    droppedDucks: 'Vịt bị rơi xuống hồ',
    rareBonus: 'Thưởng vịt đặc biệt & hiếm',
    dockBonus: 'Thưởng cập bến an toàn',
    missionBonus: 'Thưởng hoàn thành nhiệm vụ',
    totalScore: 'TỔNG ĐIỂM',
    coinsReward: 'TIỀN THƯỞNG',
    newRecord: 'KỶ LỤC MỚI!',
    resultTitle: 'KẾT QUẢ CHUYẾN ĐI',
    missionCleared: 'Hoàn thành xuất sắc nhiệm vụ!',
    missionFailed: 'Chưa hoàn thành mục tiêu — thử lại nhé!',
    playAgain: 'Chơi Lại',
    musicVolume: 'Âm lượng nhạc nền',
    sfxVolume: 'Âm lượng hiệu ứng',
    musicTrackLabel: 'Nhạc nền',
    cameraShake: 'Rung camera nhẹ',
    qualityPresetLabel: 'Đồ họa thích ứng',
    targetFpsLabel: 'Mục tiêu FPS',
    dynamicResLabel: 'Phân giải động (Auto Scale)',
    fpsCounterLabel: 'Hiện bộ đo FPS',
    hapticsLabel: 'Rung phản hồi (Mobile)',
    sensitivity: 'Độ nhạy điều khiển',
    showJoystick: 'Hiện joystick trên PC',
    languageLabel: 'Ngôn ngữ',
    on: 'BẬT',
    off: 'TẮT',
    close: 'Đóng',
    boatsTab: 'Xưởng Thuyền (5)',
    netsTab: 'Xưởng Vợt (6)',
    flairTab: 'Trang Phục Vịt',
    owned: 'Đã sở hữu',
    equipped: 'Đang dùng',
    equip: 'Trang bị',
    buy: 'Mua',
    upgrade: 'Nâng Cấp',
    maxLevel: 'Tối Đa',
    enabled: 'Đang bật',
    enable: 'Bật',
    caughtTimes: 'Đã bắt',
    undiscovered: 'Chưa gặp trên hồ',
    rarityCommon: 'Thường',
    raritySpecial: 'Đặc biệt',
    rarityRare: 'Hiếm',
    noRecordsYet: 'Chưa có lượt chơi nào. Hãy ra khơi bắt vịt ngay!',
    totalRescued: 'Tổng vịt đã cứu',
    bestHaul: 'Chở nhiều nhất',
    guideControlsTitle: 'Điều Khiển Thuyền & Vợt (PC & Mobile)',
    guideGameplayTitle: '8 Bản Đồ, 5 Thuyền, 6 Vợt & 6 Chế Độ',
    guideRiskTitle: 'Hệ Thống Quá Tải, Thời Tiết & Hiệu Năng',
    guideControlsBody: [
      'W / A / S / D hoặc Phím Mũi Tên: Lái thuyền linh hoạt',
      'Space hoặc Chuột Trái: Vung vợt bắt vịt (nhiều vợt bắt được 2-3 vịt cùng lúc)',
      'E: Cập bến chốt điểm hoặc giao vịt tại điểm hẹn',
      'C: Đổi góc nhìn Camera (Chuẩn / Chiến Thuật / Điện Ảnh)',
      'Điện thoại: Hỗ trợ đa chạm đồng thời Joystick ảo (trái) + Nút Vợt (phải)',
    ],
    guideGameplayBody: [
      'Mở khóa 8 hồ nước độc đáo từ Thung Lũng Xanh, Hồ Sen, Rừng Sương Mù, Nhiệt Đới, Mùa Thu, Hồ Băng Giá, Hồ Đêm tới Biển Giông Bão.',
      'Nâng cấp thuyền trong Xưởng để tăng sức chứa từ 8 lên tới 40 vịt và đổi vợt chuyên dụng (Vợt Rộng, Giỏ Sâu, Cán Dài, Hai Vòng, Hoàng Kim).',
      'Chinh phục 6 chế độ: Cổ Điển, Đua Thời Gian, Săn Vịt Hiếm, Bão Tố, Giao Hàng Bến và Thử Thách Hằng Ngày.',
    ],
    guideRiskBody: [
      'Mỗi thuyền có khối lượng, độ đầm sóng và sức chứa riêng; chạy nhanh/cua gắt khi chở đầy sẽ tụt Độ Ổn Định.',
      'Trong Cài Đặt có Adaptive Graphics (Auto/Ultra/High/Medium/Low), Target FPS 30–120/Unlimited và FPS Monitor thời gian thực.',
    ],
    toastCaught: 'Đã bắt được vịt!',
    toastDropped: 'Rơi rồi!',
    toastBonus: 'Thưởng thêm!',
    toastRare: 'Vịt Hoàng Gia Hiếm!',
    toastDockReady: 'Vào vùng bến — Nhấn E!',
    toastBoatFull: 'Thuyền đã đầy — mau về bến!',
    toastDeliveryDone: 'Giao vịt thành công! Điểm tiếp theo đã mở!',
    toastMapUnlocked: 'Mở khóa bản đồ mới!',
    achievementUnlocked: 'Mở Khóa Thành Tích!',
    loadingLake: 'Đang tải thế giới hồ 3D...',
    speciesCollected: 'Loài đã khám phá',
    worldSelectTitle: 'CHỌN BẢN ĐỒ & MÔI TRƯỜNG',
    weatherLabel: 'Thời tiết',
    timeLabel: 'Buổi',
    seasonLabel: 'Mùa',
    modeLabel: 'Chế độ chơi',
    capacityLabel: 'Sức chứa',
    speedLabel: 'Tốc độ',
    handlingLabel: 'Lái & Ổn định',
    hoopLabel: 'Miệng vợt',
    reachLabel: 'Tầm với',
    swingSpeedLabel: 'Tốc độ vung',
    multiCatchLabel: 'Bắt tối đa',
    difficultyLabel: 'Độ khó',
    unlockWithCoins: 'Mở khóa',
    lockedMilestone: 'Đạt mốc hoặc mở bằng Xu',
    dragRotateHint: 'Kéo để xoay mô hình 3D 360°',
    cameraViewLabel: 'Góc máy',
    authorLabel: 'Tác giả',
    authorName: 'Thawnnn',
    uiLayoutLabel: 'Giao diện thiết bị',
    uiLayoutAuto: 'Tự động',
    uiLayoutPC: 'PC / Laptop',
    uiLayoutMobile: 'Mobile (Ngang)',
    rotateLandscapeHint: 'Xoay ngang màn hình để chơi thoải mái nhất',
    navWorlds: '8 Hồ',
    navGarage: 'Xưởng 3D',
    navCollection: 'Vịt',
    navRank: 'Xếp Hạng',
    navGuide: 'Hướng Dẫn',
    shopBoatName: 'Xưởng Thuyền Mộc Lam',
    shopNetName: 'Tiệm Vợt Sóng Xanh',
    shopDuckMarketName: 'Vựa Vịt Bờ Lau',
    npcBoatBuilderName: 'Bác Lâm (Thợ Thuyền)',
    npcNetMakerName: 'Cô Hạnh (Thợ Vợt)',
    npcDuckTraderName: 'Chú Tư (Thương Lái)',
    talkPromptBtn: 'NÓI CHUYỆN (E)',
    pressEToTalk: 'Nhấn E để trò chuyện',
    dockMenuConfirmTitle: 'RỜI HỒ & VỀ MENU CHÍNH',
    dockMenuConfirmDesc:
      'Tiến trình khám phá, nhiệm vụ và đàn vịt đang chở trên thuyền sẽ được giữ nguyên an toàn. Lưu ý: Cập bến không tự động bán vịt — hãy ghé Vựa Vịt Bờ Lau để bán vịt lấy Xu!',
    dockReturnToMenuBtn: 'Về Menu Chính',
    keepExploringBtn: 'Chèo Tiếp',
    duckMarketEmpty: 'Trên thuyền chưa có chú vịt nào! Hãy chèo ra hồ bắt vịt rồi quay lại bán cho chú Tư nhé.',
    duckMarketCarry: 'Vịt đang chở trên thuyền',
    duckMarketUnitPrice: 'Đơn giá',
    duckMarketTotalValue: 'Tổng tiền thu mua',
    sellOneSpeciesBtn: 'Bán loại này',
    sellAllDucksBtn: 'Bán Toàn Bộ',
    confirmTradeBtn: 'Xác Nhận',
    cancelTradeBtn: 'Hủy',
    confirmSalePrompt: 'Xác nhận bán số vịt đã chọn để nhận Xu?',
    confirmBuyPrompt: 'Xác nhận chi Xu cho trang bị này?',
    tradeSuccessToast: 'Giao dịch thành công!',
    questTrackerPrefix: 'Nhiệm vụ',
    questGateOpenBadge: 'Cửa ngõ đã mở!',
    gateLockedPrompt: 'Cửa ngõ đang khóa — Hoàn thành nhiệm vụ hồ để mở!',
    gateEnterPrompt: 'Nhấn E hoặc lái thẳng qua cổng để sang hồ mới!',
    gateReturnPrompt: 'Cổng quay lại hồ trước — Lái qua hoặc nhấn E',
    transitionEntering: 'Đang tiến vào vùng nước mới...',
    checkpointReachedToast: 'Đã qua điểm khám phá!',
    worldQuestRewardToast: 'Hoàn thành nhiệm vụ bản đồ!',
    askBoatAdviceBtn: 'Hỏi về các loại thuyền',
    askNetAdviceBtn: 'Hỏi về các loại vợt',
    askPriceListBtn: 'Hỏi giá thu mua vịt',
    openShopBtn: 'Xem cửa hàng 3D',
    openMarketBtn: 'Mở quầy thu mua',
    farewellBtn: 'Để lần sau',
    onlinePlayBtn: 'Đua Online 2–4P',
    soloPlayBtn: 'Chơi Đơn',
    accountBtn: 'Tài Khoản',
    signInBtn: 'Đăng Nhập',
    signUpBtn: 'Tạo Tài Khoản',
    recoverBtn: 'Khôi Phục Tài Khoản',
    signOutBtn: 'Đăng Xuất',
    guestLabel: 'Chế độ Khách (Offline)',
    offlineModeBanner: 'Chưa kết nối máy chủ Online — Chơi đơn Offline hoạt động bình thường.',
    emailLabel: 'Email',
    passwordLabel: 'Mật khẩu',
    confirmPasswordLabel: 'Xác nhận mật khẩu',
    usernameLabel: 'Tên người dùng (@username)',
    displayNameLabel: 'Tên hiển thị',
    otpCodeLabel: 'Mã OTP 6 số',
    useOtpMode: 'Đăng nhập bằng OTP Email',
    usePasswordMode: 'Dùng Email + Mật khẩu',
    sendOtpBtn: 'Gửi Mã OTP',
    verifyOtpBtn: 'Xác Minh OTP',
    recoverHint: 'Nhập Email hoặc @username đã đăng ký để nhận mã đặt lại mật khẩu.',
    recoverSentGeneric: 'Nếu tài khoản hợp lệ tồn tại, hướng dẫn/OTP khôi phục đã được gửi tới email đã đăng ký.',
    newPasswordLabel: 'Mật khẩu mới (>= 8 ký tự)',
    changePasswordBtn: 'Đổi Mật Khẩu',
    deleteAccountBtn: 'Xóa Tài Khoản',
    deleteAccountConfirm: 'Nhập DELETE để xác nhận xóa vĩnh viễn tài khoản và dữ liệu cá nhân:',
    saveMergeTitle: 'HỢP NHẤT TIẾN TRÌNH OFFLINE & CLOUD',
    saveMergeDesc: 'Phát hiện tiến trình chơi cục bộ chưa đồng bộ. Chọn cách hợp nhất an toàn:',
    mergeAndSyncBtn: 'Hợp Nhất & Đồng Bộ',
    keepCloudBtn: 'Giữ Dữ Liệu Cloud',
    localProgressLabel: 'Dữ liệu Cục bộ',
    cloudProgressLabel: 'Dữ liệu Cloud',
    profileTitle: 'HỒ SƠ THUYỀN TRƯỞNG',
    friendCodeLabel: 'Mã kết bạn',
    copyCodeBtn: 'Sao chép',
    copiedToast: 'Đã sao chép!',
    levelLabel: 'Cấp',
    matchesPlayedLabel: 'Tổng trận',
    winsLabel: 'Thắng',
    lossesLabel: 'Thua',
    recentMatchesTitle: 'Lịch sử trận gần đây',
    privacyTitle: 'Quyền riêng tư & An toàn',
    privacyShowOnline: 'Hiện trạng thái Online',
    privacyAllowFriendReq: 'Nhận lời mời kết bạn',
    privacyAllowChat: 'Cho phép chat trong phòng',
    privacyAllowVoice: 'Cho phép Voice Chat',
    privacyPublicBoard: 'Hiện trên BXH công khai',
    friendsTitle: 'BẠN BÈ & LỜI MỜI',
    friendsTab: 'Bạn Bè',
    requestsTab: 'Lời Mời',
    blockedTab: 'Đã Chặn',
    searchFriendPlaceholder: 'Tìm @username hoặc mã DC-...',
    addFriendBtn: 'Kết Bạn',
    inviteToRoomBtn: 'Mời Vào Phòng',
    acceptBtn: 'Chấp Nhận',
    declineBtn: 'Từ Chối',
    cancelBtn: 'Hủy',
    unfriendBtn: 'Bỏ Bạn',
    blockBtn: 'Chặn',
    unblockBtn: 'Bỏ Chặn',
    reportBtn: 'Báo Cáo',
    reportTitle: 'Báo Cáo Người Chơi',
    reportSubmitBtn: 'Gửi Báo Cáo',
    lobbyTitle: 'PHÒNG ĐUA MULTIPLAYER (2–4P)',
    createRoomBtn: 'Tạo Phòng Mới',
    joinRoomBtn: 'Vào Phòng',
    roomCodePlaceholder: 'Nhập mã 6 ký tự',
    roomCodeLabel: 'Mã phòng',
    modeATitle: 'Mode A — Đua Bắt Vịt Trong Hồ',
    modeADesc: 'Đàn vịt đồng bộ từ server, thi đấu 120s tính điểm & combo công bằng.',
    modeBTitle: 'Mode B — Vượt Map & Bắt Vịt',
    modeBDesc: 'Chinh phục 3 chặng hồ + checkpoint + cổng thủy lộ theo độ khó tăng dần!',
    privacyPrivate: 'Phòng Riêng (Mã)',
    privacyFriendsOnly: 'Chỉ Bạn Bè',
    readyBtn: 'Sẵn Sàng',
    unreadyBtn: 'Hủy Sẵn Sàng',
    startMatchBtn: 'Bắt Đầu Trận',
    leaveRoomBtn: 'Rời Phòng',
    kickBtn: 'Mời Ra',
    hostLabel: 'Chủ phòng',
    countdownTitle: 'TRẬN ĐẤU BẮT ĐẦU SAU',
    itemOddsBtn: 'Tỉ lệ Vật Phẩm',
    itemOddsTitle: 'VẬT PHẨM GÂY NHIỄU CÔNG BẰNG',
    itemBlindName: 'Sương Mù (32%)',
    itemBlindDesc: 'Che mờ tầm nhìn đối thủ tối đa 2 giây (giảm sáng khi bật Giảm Flash).',
    itemWaveName: 'Sóng Lắc Thuyền (30%)',
    itemWaveDesc: 'Cảnh báo 0.8s rồi tạo sóng lắc; giảm tốc giúp giảm tỉ lệ rơi tối đa 1 vịt từ 40% xuống 10%.',
    itemSnatchName: 'Trộm Vịt (23%)',
    itemSnatchDesc: 'Lấy tối đa 1 vịt (không nhắm người cuối bảng); nạn nhân nhận Buff +15% tốc độ & +5 điểm trong 6s.',
    itemJamName: 'Khóa Vợt Ngắn (15%)',
    itemJamDesc: 'Khóa vợt chính 3s — bấm nút Vợt Dự Phòng Miễn Phí để vung ngay lập tức!',
    backupNetBtn: 'VỢT DỰ PHÒNG FREE',
    backupNetActive: 'Đang dùng Vợt Dự Phòng!',
    reclaimBuffLabel: 'Buff Phản Đòn (+15% Tốc, +5đ)',
    useItemBtn: 'Dùng Vật Phẩm (Q)',
    chatTitle: 'Trò Chuyện',
    chatPlaceholder: 'Nhắn tin trong phòng...',
    voiceMicOn: 'Mic Bật',
    voiceMicOff: 'Mic Tắt',
    voiceDeafen: 'Tắt Loa',
    voiceJoin: 'Vào Voice',
    voiceLeave: 'Rời Voice',
    achievementsTitle: 'THÀNH TÍCH THUYỀN TRƯỞNG',
    claimRewardBtn: 'Nhận Thưởng',
    claimedBadge: 'Đã Nhận',
    lockedBadge: 'Chưa Mở',
    dailiesTitle: 'NHIỆM VỤ HẰNG NGÀY (UTC)',
    streakLabel: 'Chuỗi ngày',
    resetsInUtc: 'Làm mới sau',
    scopeWeekly: 'Tuần',
    scopeSeason: 'Mùa',
    scopeAllTime: 'Tổng',
    scopeFriends: 'Bạn Bè',
    scopeLocal: 'Cục Bộ',
    trailsTab: 'Đuôi & Cờ',
    framesTab: 'Avatar & Khung',
    cosmeticTag: 'Trang Trí',
    gameplayTag: 'Thông Số',
    fairPlayNote: 'Multiplayer tự động cân bằng chỉ số thuyền & vợt để đảm bảo công bằng.',
    reduceMotionLabel: 'Giảm chuyển động UI',
    reduceFlashLabel: 'Giảm nhấp nháy & hiệu ứng Mù',
    rematchBtn: 'Đấu Lại (Lobby)',
    backToLobbyBtn: 'Về Phòng Chờ',
    stageLabel: 'Chặng',
    gateGuideFollow: 'Đi theo mũi tên tới Cổng Thủy Lộ!',
    tieBadge: 'Hòa Điểm',
  },
  en: {
    gameSubtitle: 'DUCK CATCHER – LAKE EXPEDITION',
    playNow: 'Play Now',
    worldMapBtn: 'World Map (8)',
    garageBtn: 'Boat & Net Garage',
    collection: 'Collection',
    leaderboard: 'Leaderboard',
    guide: 'How to Play',
    settings: 'Settings',
    resume: 'Resume',
    restart: 'Restart',
    backToMenu: 'Main Menu',
    pauseTitle: 'PAUSED',
    catchBtn: 'CATCH',
    dockBtn: 'DOCK BOAT (E)',
    dockPrompt: 'In Dock Zone! Press E or tap DOCK BOAT to bank your haul',
    deliveryPrompt: 'At Delivery Buoy! Press E or tap Deliver!',
    ducksLabel: 'Ducks Onboard',
    stabilityLabel: 'STABILITY',
    overloadWarn: 'Boat overloaded! Slow down or head back to dock!',
    slippingWarn: 'Watch out! A duck is slipping overboard!',
    scoreLabel: 'Score',
    coinsLabel: 'Coins',
    bestLabel: 'Best',
    dockedDucks: 'Ducks Safely Docked',
    droppedDucks: 'Ducks Dropped',
    rareBonus: 'Special & Rare Bonus',
    dockBonus: 'Safe Dock Bonus',
    missionBonus: 'Mission Completion Bonus',
    totalScore: 'TOTAL SCORE',
    coinsReward: 'COINS EARNED',
    newRecord: 'NEW RECORD!',
    resultTitle: 'EXPEDITION SUMMARY',
    missionCleared: 'Mission Accomplished!',
    missionFailed: 'Mission incomplete — try another run!',
    playAgain: 'Play Again',
    musicVolume: 'Music Volume',
    sfxVolume: 'SFX Volume',
    musicTrackLabel: 'Music Track',
    cameraShake: 'Camera Micro-Shake',
    qualityPresetLabel: 'Adaptive Quality',
    targetFpsLabel: 'Target FPS',
    dynamicResLabel: 'Dynamic Resolution',
    fpsCounterLabel: 'Show FPS Monitor',
    hapticsLabel: 'Haptic Vibration',
    sensitivity: 'Steering Sensitivity',
    showJoystick: 'Show Virtual Joystick on PC',
    languageLabel: 'Language',
    on: 'ON',
    off: 'OFF',
    close: 'Close',
    boatsTab: 'Boat Garage (5)',
    netsTab: 'Net Workshop (6)',
    flairTab: 'Duck Flair',
    owned: 'Owned',
    equipped: 'Equipped',
    equip: 'Equip',
    buy: 'Buy',
    upgrade: 'Upgrade',
    maxLevel: 'Max Lv',
    enabled: 'Active',
    enable: 'Enable',
    caughtTimes: 'Caught',
    undiscovered: 'Not discovered yet',
    rarityCommon: 'Common',
    raritySpecial: 'Special',
    rarityRare: 'Rare',
    noRecordsYet: 'No runs recorded yet. Launch your boat and start catching!',
    totalRescued: 'Total Rescued',
    bestHaul: 'Biggest Haul',
    guideControlsTitle: 'PC & Touch Controls',
    guideGameplayTitle: '8 Maps, 5 Boats, 6 Nets & 6 Modes',
    guideRiskTitle: 'Stability, Weather & Performance',
    guideControlsBody: [
      'W / A / S / D or Arrow Keys: Steer & row boat',
      'Space or Left Click: Swing scoop net (multi-catch up to 3 ducks with advanced nets)',
      'E: Dock boat at pier or complete Dock Delivery stop',
      'C: Cycle Camera angle (Standard / Tactical / Cinematic)',
      'Mobile: True multi-touch analog Joystick (left) + Net Catch button (right)',
    ],
    guideGameplayBody: [
      'Unlock 8 distinct lake maps: Green Valley, Lotus Paradise, Misty Forest, Tropical Island, Autumn Lake, Frozen Lake, Night Glow & Stormy Ocean.',
      'Upgrade 5 unique 3D boats (8 to 40 duck capacity) and equip 6 specialized 3D nets in the Garage & Workshop.',
      'Play 6 modes: Classic, Time Attack, Rare Duck Hunt, Storm Challenge, Dock Delivery & Daily Challenge.',
    ],
    guideRiskBody: [
      'Each boat has distinct mass, turn rate, speed, and wave stability; watch the Stability gauge when fully loaded.',
      'Configure Adaptive Graphics (Auto/Ultra/High/Medium/Low), Target FPS (30–120/Unlimited), and live FPS telemetry in Settings.',
    ],
    toastCaught: 'Duck Caught!',
    toastDropped: 'Fell Overboard!',
    toastBonus: 'Bonus Points!',
    toastRare: 'Rare Royal Duck!',
    toastDockReady: 'In Dock Zone — Press E!',
    toastBoatFull: 'Boat Full — Head to Dock!',
    toastDeliveryDone: 'Delivery Complete! Next buoy active!',
    toastMapUnlocked: 'New Map Unlocked!',
    achievementUnlocked: 'Achievement Unlocked!',
    loadingLake: 'Loading 3D Lake World...',
    speciesCollected: 'Species Discovered',
    worldSelectTitle: 'WORLD MAP & ENVIRONMENT',
    weatherLabel: 'Weather',
    timeLabel: 'Time',
    seasonLabel: 'Season',
    modeLabel: 'Game Mode',
    capacityLabel: 'Capacity',
    speedLabel: 'Top Speed',
    handlingLabel: 'Stability',
    hoopLabel: 'Hoop Size',
    reachLabel: 'Reach',
    swingSpeedLabel: 'Swing Speed',
    multiCatchLabel: 'Multi-Catch',
    difficultyLabel: 'Difficulty',
    unlockWithCoins: 'Unlock',
    lockedMilestone: 'Milestone or Coins',
    dragRotateHint: 'Drag to rotate 3D model 360°',
    cameraViewLabel: 'Camera',
    authorLabel: 'Author',
    authorName: 'Thawnnn',
    uiLayoutLabel: 'Device UI Layout',
    uiLayoutAuto: 'Auto',
    uiLayoutPC: 'PC / Desktop',
    uiLayoutMobile: 'Mobile (Landscape)',
    rotateLandscapeHint: 'Rotate to Landscape for best view',
    navWorlds: 'Maps',
    navGarage: 'Garage',
    navCollection: 'Ducks',
    navRank: 'Ranks',
    navGuide: 'Guide',
    shopBoatName: 'Moc Lam Boatyard',
    shopNetName: 'Blue Wave Net Shop',
    shopDuckMarketName: 'Reed Shore Duck Market',
    npcBoatBuilderName: 'Master Lam (Boatwright)',
    npcNetMakerName: 'Miss Hanh (Net Weaver)',
    npcDuckTraderName: 'Uncle Tu (Duck Trader)',
    talkPromptBtn: 'TALK (E)',
    pressEToTalk: 'Press E to talk',
    dockMenuConfirmTitle: 'RETURN TO MAIN MENU?',
    dockMenuConfirmDesc:
      'Your map quests, unlocked gear, and ducks carried onboard are saved safely. Note: Docking does NOT auto-sell ducks — visit Reed Shore Duck Market to sell them for Coins!',
    dockReturnToMenuBtn: 'Return to Menu',
    keepExploringBtn: 'Keep Sailing',
    duckMarketEmpty: 'Your boat hold is empty! Catch ducks out on the lake and bring them back to trade.',
    duckMarketCarry: 'Ducks Carried Onboard',
    duckMarketUnitPrice: 'Price',
    duckMarketTotalValue: 'Total Payout',
    sellOneSpeciesBtn: 'Sell',
    sellAllDucksBtn: 'Sell All',
    confirmTradeBtn: 'Confirm',
    cancelTradeBtn: 'Cancel',
    confirmSalePrompt: 'Confirm selling the selected ducks for Coins?',
    confirmBuyPrompt: 'Confirm spending Coins on this item?',
    tradeSuccessToast: 'Trade completed!',
    questTrackerPrefix: 'Quest',
    questGateOpenBadge: 'Gate Open!',
    gateLockedPrompt: 'Gate Locked — Complete this lake quest first!',
    gateEnterPrompt: 'Sail through or press E to enter next lake!',
    gateReturnPrompt: 'Return Gate — Sail through to go back',
    transitionEntering: 'Sailing into new waters...',
    checkpointReachedToast: 'Checkpoint cleared!',
    worldQuestRewardToast: 'Lake Quest Completed!',
    askBoatAdviceBtn: 'Ask about boat specs',
    askNetAdviceBtn: 'Ask about scoop nets',
    askPriceListBtn: 'Ask duck market prices',
    openShopBtn: 'Browse 3D Shop',
    openMarketBtn: 'Open Duck Counter',
    farewellBtn: 'Maybe later',
    onlinePlayBtn: 'Online Race 2–4P',
    soloPlayBtn: 'Solo Play',
    accountBtn: 'Account',
    signInBtn: 'Sign In',
    signUpBtn: 'Create Account',
    recoverBtn: 'Recover Account',
    signOutBtn: 'Sign Out',
    guestLabel: 'Guest Mode (Offline)',
    offlineModeBanner: 'Online server not configured — Offline Solo mode works normally.',
    emailLabel: 'Email',
    passwordLabel: 'Password',
    confirmPasswordLabel: 'Confirm Password',
    usernameLabel: 'Username (@username)',
    displayNameLabel: 'Display Name',
    otpCodeLabel: '6-Digit Email OTP',
    useOtpMode: 'Sign in with Email OTP',
    usePasswordMode: 'Use Email + Password',
    sendOtpBtn: 'Send OTP Code',
    verifyOtpBtn: 'Verify OTP',
    recoverHint: 'Enter your registered Email or @username to receive a recovery code.',
    recoverSentGeneric: 'If a matching account exists, recovery instructions/OTP have been sent to its registered email.',
    newPasswordLabel: 'New Password (>= 8 chars)',
    changePasswordBtn: 'Change Password',
    deleteAccountBtn: 'Delete Account',
    deleteAccountConfirm: 'Type DELETE to permanently delete your account and personal data:',
    saveMergeTitle: 'MERGE OFFLINE & CLOUD PROGRESS',
    saveMergeDesc: 'Unsynced local progress detected. Choose how to merge safely:',
    mergeAndSyncBtn: 'Merge & Sync',
    keepCloudBtn: 'Keep Cloud Data',
    localProgressLabel: 'Local Save',
    cloudProgressLabel: 'Cloud Save',
    profileTitle: 'CAPTAIN PROFILE',
    friendCodeLabel: 'Friend Code',
    copyCodeBtn: 'Copy',
    copiedToast: 'Copied!',
    levelLabel: 'Lv',
    matchesPlayedLabel: 'Matches',
    winsLabel: 'Wins',
    lossesLabel: 'Losses',
    recentMatchesTitle: 'Recent Matches',
    privacyTitle: 'Privacy & Safety',
    privacyShowOnline: 'Show Online Status',
    privacyAllowFriendReq: 'Allow Friend Requests',
    privacyAllowChat: 'Allow Room Text Chat',
    privacyAllowVoice: 'Allow Room Voice Chat',
    privacyPublicBoard: 'Show on Public Leaderboard',
    friendsTitle: 'FRIENDS & INVITES',
    friendsTab: 'Friends',
    requestsTab: 'Requests',
    blockedTab: 'Blocked',
    searchFriendPlaceholder: 'Search @username or DC-...',
    addFriendBtn: 'Add Friend',
    inviteToRoomBtn: 'Invite',
    acceptBtn: 'Accept',
    declineBtn: 'Decline',
    cancelBtn: 'Cancel',
    unfriendBtn: 'Remove',
    blockBtn: 'Block',
    unblockBtn: 'Unblock',
    reportBtn: 'Report',
    reportTitle: 'Report Player',
    reportSubmitBtn: 'Submit Report',
    lobbyTitle: 'MULTIPLAYER LOBBY (2–4P)',
    createRoomBtn: 'Create Room',
    joinRoomBtn: 'Join Room',
    roomCodePlaceholder: '6-char code',
    roomCodeLabel: 'Room Code',
    modeATitle: 'Mode A — Lake Duck Race',
    modeADesc: 'Server-seeded shared duck flock, 120s fair competitive scoring.',
    modeBTitle: 'Mode B — Map Circuit & Duck Hunt',
    modeBDesc: 'Race across 3 lake stages, checkpoints & waterway gates with escalating mechanics!',
    privacyPrivate: 'Private (Code)',
    privacyFriendsOnly: 'Friends Only',
    readyBtn: 'Ready',
    unreadyBtn: 'Unready',
    startMatchBtn: 'Start Match',
    leaveRoomBtn: 'Leave',
    kickBtn: 'Kick',
    hostLabel: 'Host',
    countdownTitle: 'MATCH STARTING IN',
    itemOddsBtn: 'Item Odds',
    itemOddsTitle: 'BALANCED MULTIPLAYER ITEMS',
    itemBlindName: 'Mist Splash (32%)',
    itemBlindDesc: 'Softly blurs opponent view for max 2s (gentle vignette if Reduce Flash is on).',
    itemWaveName: 'Wave Rock (30%)',
    itemWaveDesc: '0.8s warning then rocks boat; braking reduces single-duck drop chance from 40% to 10%.',
    itemSnatchName: 'Duck Snatch (23%)',
    itemSnatchDesc: 'Takes max 1 duck (shields last place); victim gains 6s Reclaim Buff (+15% speed & +5 pts).',
    itemJamName: 'Brief Net Jam (15%)',
    itemJamDesc: 'Locks primary net for 3s — tap FREE Backup Net immediately to keep catching!',
    backupNetBtn: 'FREE BACKUP NET',
    backupNetActive: 'Backup Net Active!',
    reclaimBuffLabel: 'Reclaim Buff (+15% Speed, +5 pts)',
    useItemBtn: 'Use Item (Q)',
    chatTitle: 'Room Chat',
    chatPlaceholder: 'Message room...',
    voiceMicOn: 'Mic On',
    voiceMicOff: 'Mic Muted',
    voiceDeafen: 'Deafen',
    voiceJoin: 'Join Voice',
    voiceLeave: 'Leave Voice',
    achievementsTitle: 'CAPTAIN ACHIEVEMENTS',
    claimRewardBtn: 'Claim Reward',
    claimedBadge: 'Claimed',
    lockedBadge: 'Locked',
    dailiesTitle: 'DAILY MISSIONS (UTC)',
    streakLabel: 'Day Streak',
    resetsInUtc: 'Resets in',
    scopeWeekly: 'Weekly',
    scopeSeason: 'Season',
    scopeAllTime: 'All-Time',
    scopeFriends: 'Friends',
    scopeLocal: 'Offline Local',
    trailsTab: 'Trails & Flags',
    framesTab: 'Avatars & Frames',
    cosmeticTag: 'Cosmetic',
    gameplayTag: 'Stats',
    fairPlayNote: 'Multiplayer balances boat & net stats automatically for fair competition.',
    reduceMotionLabel: 'Reduce UI Motion',
    reduceFlashLabel: 'Reduce Flash & Blind Glare',
    rematchBtn: 'Back to Lobby',
    backToLobbyBtn: 'Lobby',
    stageLabel: 'Stage',
    gateGuideFollow: 'Follow arrow to Waterway Gate!',
    tieBadge: 'Tie',
  },
};

export const WEATHER_LABELS: Record<string, { vi: string; en: string; icon: string }> = {
  sunny: { vi: 'Nắng Đẹp', en: 'Sunny', icon: '☀️' },
  cloudy: { vi: 'Nhiều Mây', en: 'Cloudy', icon: '☁️' },
  rainy: { vi: 'Mưa Rào', en: 'Rainy', icon: '🌧️' },
  foggy: { vi: 'Sương Mù', en: 'Foggy', icon: '🌫️' },
  windy: { vi: 'Gió Lớn', en: 'Windy', icon: '🍃' },
  stormy: { vi: 'Giông Bão', en: 'Stormy', icon: '⛈️' },
};

export const TIME_LABELS: Record<string, { vi: string; en: string; icon: string }> = {
  dawn: { vi: 'Bình Minh', en: 'Dawn', icon: '🌅' },
  daytime: { vi: 'Ban Ngày', en: 'Daytime', icon: '🌞' },
  sunset: { vi: 'Hoàng Hôn', en: 'Sunset', icon: '🌇' },
  night: { vi: 'Ban Đêm', en: 'Night', icon: '🌙' },
};

export const SEASON_LABELS: Record<string, { vi: string; en: string; icon: string }> = {
  spring: { vi: 'Xuân', en: 'Spring', icon: '🌸' },
  summer: { vi: 'Hạ', en: 'Summer', icon: '☀️' },
  autumn: { vi: 'Thu', en: 'Autumn', icon: '🍁' },
  winter: { vi: 'Đông', en: 'Winter', icon: '❄️' },
};

export const MODE_LABELS: Record<string, { vi: string; en: string; descVi: string; descEn: string }> = {
  classic: {
    vi: 'Cổ Điển',
    en: 'Classic',
    descVi: 'Tự do bắt vịt, giữ ổn định và cập bến lúc thích hợp.',
    descEn: 'Catch as many ducks as you dare and dock safely.',
  },
  time_attack: {
    vi: 'Đua Thời Gian',
    en: 'Time Attack',
    descVi: 'Thu thập tối thiểu 10 vịt và cập bến trong 75 giây!',
    descEn: 'Catch at least 10 ducks and dock within 75 seconds!',
  },
  rare_hunt: {
    vi: 'Săn Vịt Hiếm',
    en: 'Rare Hunt',
    descVi: 'Tìm & bắt tối thiểu 3 Vịt Hoàng Gia lấp lánh trên hồ!',
    descEn: 'Track down and catch at least 3 rare Royal Ducks!',
  },
  storm_challenge: {
    vi: 'Thử Thách Bão',
    en: 'Storm Challenge',
    descVi: 'Sóng to gió lớn! Đưa 8 vịt về bến trong 80 giây.',
    descEn: 'Brave squall waves! Dock 8 ducks within 80 seconds.',
  },
  dock_delivery: {
    vi: 'Giao Vịt Bến',
    en: 'Dock Delivery',
    descVi: 'Bắt vịt rồi ghé 2 Trạm Phao Sáng trên hồ trước khi cập bến!',
    descEn: 'Scoop ducks and visit 2 glowing Harbor Buoys before docking!',
  },
  daily_challenge: {
    vi: 'Nhiệm Vụ Ngày',
    en: 'Daily Challenge',
    descVi: 'Thử thách đặc biệt hôm nay với phần thưởng Xu lớn!',
    descEn: "Today's special expedition with bonus Coin payout!",
  },
};
