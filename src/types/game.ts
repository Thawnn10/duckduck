export type GamePhase = 'menu' | 'playing' | 'paused' | 'result';
export type GraphicsQuality = 'cinematic_ultra' | 'ultra_perf' | 'high' | 'medium' | 'mobile_perf';
export type QualityPreset = 'auto' | GraphicsQuality;
export type TargetFPS = 30 | 60 | 90 | 120 | 0; // 0 = Unlimited
export type CameraViewMode = 'standard' | 'tactical' | 'cinematic';
export type Language = 'vi' | 'en';
export type StabilityLevel = 'safe' | 'warn' | 'danger';
export type NPCId = 'boat_builder' | 'net_maker' | 'duck_trader';

export interface NearbyInteractable {
  kind: 'npc' | 'dock' | 'gate' | 'delivery';
  id: string;
  label: { vi: string; en: string };
  sublabel?: { vi: string; en: string };
  locked?: boolean;
}

export type WorldQuestKind =
  | 'sell_ducks'
  | 'visit_checkpoints'
  | 'catch_ducks'
  | 'explore_and_rare'
  | 'wind_route'
  | 'storm_master';

export interface WorldQuestDef {
  id: MapId;
  title: { vi: string; en: string };
  desc: { vi: string; en: string };
  kind: WorldQuestKind;
  targetPrimary: number;
  targetSecondary?: number;
  rewardCoins: number;
  unlocksMap: MapId | null;
}

export interface WorldQuestState {
  mapId: MapId;
  primary: number;
  secondary: number;
  completed: boolean;
  rewardClaimed: boolean;
}

export interface DuckSaleRecord {
  id: string;
  totalDucks: number;
  coinsEarned: number;
  date: string;
  mapId: MapId;
}

export type MapId =
  | 'green_valley'
  | 'lotus_paradise'
  | 'misty_forest'
  | 'tropical_island'
  | 'autumn_lake'
  | 'frozen_lake'
  | 'night_glow'
  | 'stormy_ocean';

export type WeatherType = 'sunny' | 'cloudy' | 'rainy' | 'foggy' | 'windy' | 'stormy';
export type TimeOfDay = 'dawn' | 'daytime' | 'sunset' | 'night';
export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter';

export type GameMode =
  | 'classic'
  | 'time_attack'
  | 'rare_hunt'
  | 'storm_challenge'
  | 'dock_delivery'
  | 'daily_challenge';

export type MusicTrackId = 'auto' | 'meadow_morning' | 'island_breeze' | 'verdant_bloom';

export type DuckSpeciesId =
  | 'classic'
  | 'white'
  | 'pastel'
  | 'hat'
  | 'sunhat'
  | 'cool'
  | 'scarf'
  | 'aqua'
  | 'pink'
  | 'royal';

export type DuckRarity = 'common' | 'special' | 'rare';

export interface DuckSpeciesInfo {
  id: DuckSpeciesId;
  name: { vi: string; en: string };
  desc: { vi: string; en: string };
  rarity: DuckRarity;
  points: number;
  coins: number;
  spawnWeight: number;
  bodyColor: string;
  bellyColor: string;
  wingColor: string;
  beakColor: string;
  accessory: 'none' | 'hat' | 'sunhat' | 'cool' | 'scarf' | 'starfish' | 'ribbon' | 'crown';
}

export const DUCK_CATALOG: Record<DuckSpeciesId, DuckSpeciesInfo> = {
  classic: {
    id: 'classic',
    name: { vi: 'Vịt Vàng Cổ Điển', en: 'Classic Yellow Duck' },
    desc: { vi: 'Chú vịt cao su vàng nắng vui vẻ đạp nước khắp mặt hồ.', en: 'Cheerful sunlit yellow rubber duck paddling across the lake.' },
    rarity: 'common',
    points: 10,
    coins: 5,
    spawnWeight: 26,
    bodyColor: '#ffd426',
    bellyColor: '#ffe97d',
    wingColor: '#f2b118',
    beakColor: '#ff7a1a',
    accessory: 'none',
  },
  white: {
    id: 'white',
    name: { vi: 'Vịt Trắng Mỏ Cam', en: 'Cream White Duck' },
    desc: { vi: 'Bộ lông trắng kem mịn màng cùng đôi má hồng e ấp.', en: 'Velvety white plumage with rosy cheeks and bright orange bill.' },
    rarity: 'common',
    points: 15,
    coins: 7,
    spawnWeight: 18,
    bodyColor: '#fffbf2',
    bellyColor: '#ffffff',
    wingColor: '#ebe2cf',
    beakColor: '#ff7a1a',
    accessory: 'none',
  },
  pastel: {
    id: 'pastel',
    name: { vi: 'Vịt Vàng Nhạt Dịu', en: 'Buttercream Duck' },
    desc: { vi: 'Sắc vàng kem ngọt ngào, rất thích bơi gần những đóa sen.', en: 'Soft buttercream duck that loves cruising beside lotus blooms.' },
    rarity: 'common',
    points: 15,
    coins: 8,
    spawnWeight: 14,
    bodyColor: '#fff08a',
    bellyColor: '#fff8c7',
    wingColor: '#f6d55c',
    beakColor: '#ff8a33',
    accessory: 'none',
  },
  hat: {
    id: 'hat',
    name: { vi: 'Vịt Mũ Thủy Thủ', en: 'Sailor Hat Duck' },
    desc: { vi: 'Đội mũ thủy thủ xanh biển, say mê lướt sóng giữa hồ.', en: 'Sports a crisp navy sailor cap and rides every lake ripple.' },
    rarity: 'special',
    points: 25,
    coins: 14,
    spawnWeight: 10,
    bodyColor: '#ffdc3d',
    bellyColor: '#fff09c',
    wingColor: '#edb316',
    beakColor: '#ff7818',
    accessory: 'hat',
  },
  sunhat: {
    id: 'sunhat',
    name: { vi: 'Vịt Mũ Rộng Vành', en: 'Sunhat Summer Duck' },
    desc: { vi: 'Đội chiếc mũ cói rộng vành thắt nơ cực kỳ duyên dáng.', en: 'Wears a wide woven sunhat trimmed with a coral ribbon.' },
    rarity: 'special',
    points: 28,
    coins: 15,
    spawnWeight: 8,
    bodyColor: '#ffe359',
    bellyColor: '#fff4b3',
    wingColor: '#f2bf24',
    beakColor: '#ff7b22',
    accessory: 'sunhat',
  },
  cool: {
    id: 'cool',
    name: { vi: 'Vịt Kính Râm Ngầu', en: 'Cool Shades Duck' },
    desc: { vi: 'Đeo kính râm sành điệu, phản xạ nhanh nhẹn khi né vợt.', en: 'Stylish shades swimmer with nimble evasive turns.' },
    rarity: 'special',
    points: 35,
    coins: 18,
    spawnWeight: 7,
    bodyColor: '#ffcf24',
    bellyColor: '#ffe780',
    wingColor: '#e5a410',
    beakColor: '#ff7018',
    accessory: 'cool',
  },
  scarf: {
    id: 'scarf',
    name: { vi: 'Vịt Khăn Quàng Cổ', en: 'Cozy Scarf Duck' },
    desc: { vi: 'Quàng chiếc khăn san hô ấm áp bay phấp phới trong gió.', en: 'Cozy knitted coral scarf trailing behind every stroke.' },
    rarity: 'special',
    points: 30,
    coins: 16,
    spawnWeight: 8,
    bodyColor: '#ffdb42',
    bellyColor: '#fff099',
    wingColor: '#e9ad18',
    beakColor: '#ff6f15',
    accessory: 'scarf',
  },
  aqua: {
    id: 'aqua',
    name: { vi: 'Vịt Xanh Ngọc Biển', en: 'Lagoon Aqua Duck' },
    desc: { vi: 'Bộ lông xanh ngọc hiếm gặp kèm ngôi sao biển đáng yêu.', en: 'Vibrant turquoise plumage crowned with a tiny golden starfish.' },
    rarity: 'special',
    points: 40,
    coins: 22,
    spawnWeight: 5,
    bodyColor: '#43d2e3',
    bellyColor: '#a6f2fa',
    wingColor: '#1fb2c9',
    beakColor: '#ff8533',
    accessory: 'starfish',
  },
  pink: {
    id: 'pink',
    name: { vi: 'Vịt Hồng Anh Đào', en: 'Sakura Pink Duck' },
    desc: { vi: 'Sắc hồng phấn ngọt ngào cài nơ xinh tựa hoa anh đào.', en: 'Blossom-pink duck wearing a sweet satin hair bow.' },
    rarity: 'special',
    points: 45,
    coins: 25,
    spawnWeight: 4,
    bodyColor: '#ff9ec2',
    bellyColor: '#ffd4e5',
    wingColor: '#f071a0',
    beakColor: '#ff8a4c',
    accessory: 'ribbon',
  },
  royal: {
    id: 'royal',
    name: { vi: 'Vịt Hoàng Gia Lấp Lánh', en: 'Royal Crown Duck' },
    desc: { vi: 'Chú vịt huyền thoại đội vương miện vàng & áo choàng phát sáng!', en: 'Rare golden-crowned monarch duck shimmering across deep water!' },
    rarity: 'rare',
    points: 90,
    coins: 55,
    spawnWeight: 3,
    bodyColor: '#ffe74c',
    bellyColor: '#fff7ad',
    wingColor: '#ffb703',
    beakColor: '#ff6d00',
    accessory: 'crown',
  },
};

export const DUCK_SPECIES_ORDER: DuckSpeciesId[] = [
  'classic',
  'white',
  'pastel',
  'hat',
  'sunhat',
  'cool',
  'scarf',
  'aqua',
  'pink',
  'royal',
];

export type BoatId = 'classic' | 'fishing' | 'reinforced' | 'catamaran' | 'collector';
export type NetId = 'basic' | 'wide' | 'deep_basket' | 'long_reach' | 'double_hoop' | 'golden';
export type CosmeticId = 'sailor_flair' | 'shades_flair' | 'scarf_flair';
export type TrailId = 'none' | 'aqua_foam' | 'sakura_petals' | 'golden_spark';
export type FlagId = 'none' | 'duck_pennant' | 'pirate_gold' | 'emerald_wave';
export type AvatarFrameId = 'wood_classic' | 'aqua_pearl' | 'golden_crown' | 'storm_neon';
export type ShopRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface BoatInfo {
  id: BoatId;
  name: { vi: string; en: string };
  desc: { vi: string; en: string };
  cost: number;
  capacity: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  mass: number;
  stabilityFactor: number;
  colliderRadius: number;
  cameraDist: number;
  cameraHeight: number;
  hullColor: string;
  plankColor: string;
  trimColor: string;
  accentColor: string;
  glbPath: string;
  conceptPath: string;
}

export const BOAT_CATALOG: BoatInfo[] = [
  {
    id: 'classic',
    name: { vi: 'Thuyền Gỗ Cổ Điển', en: 'Classic Wooden Boat' },
    desc: { vi: 'Nhỏ gọn, nhẹ và linh hoạt — lý tưởng cho chuyến ra khơi đầu tiên.', en: 'Compact, light, and nimble — ideal for relaxed lake cruising.' },
    cost: 0,
    capacity: 8,
    maxSpeed: 12.6,
    accel: 24,
    turnRate: 2.5,
    mass: 1.0,
    stabilityFactor: 1.0,
    colliderRadius: 1.45,
    cameraDist: 11.2,
    cameraHeight: 8.6,
    hullColor: '#9c5a2d',
    plankColor: '#bf7942',
    trimColor: '#6b3917',
    accentColor: '#ff6b4a',
    glbPath: '/assets/models/boats/boat_classic.glb',
    conceptPath: '/assets/concepts/boats/boat_classic_concept.svg',
  },
  {
    id: 'fishing',
    name: { vi: 'Thuyền Đánh Cá Rộng', en: 'Wide Fishing Boat' },
    desc: { vi: 'Thân rộng, thành cao kèm cần câu & giỏ đồ, chở tối đa 15 vịt.', en: 'Broad beam and high gunwales with tackle gear — holds up to 15 ducks.' },
    cost: 160,
    capacity: 15,
    maxSpeed: 12.0,
    accel: 21,
    turnRate: 2.25,
    mass: 1.35,
    stabilityFactor: 1.18,
    colliderRadius: 1.72,
    cameraDist: 12.2,
    cameraHeight: 9.2,
    hullColor: '#7f4d28',
    plankColor: '#b97b45',
    trimColor: '#4c2c15',
    accentColor: '#38bdf8',
    glbPath: '/assets/models/boats/boat_fishing.glb',
    conceptPath: '/assets/concepts/boats/boat_fishing_concept.svg',
  },
  {
    id: 'reinforced',
    name: { vi: 'Thuyền Gia Cố Sắt', en: 'Reinforced Workboat' },
    desc: { vi: 'Mạn gỗ dày bọc đai sắt, phao hông & tời neo — cực kỳ đầm sóng.', en: 'Heavy iron-strapped timber hull with side bumpers for rough weather.' },
    cost: 340,
    capacity: 22,
    maxSpeed: 11.2,
    accel: 18.5,
    turnRate: 1.98,
    mass: 1.75,
    stabilityFactor: 1.42,
    colliderRadius: 1.92,
    cameraDist: 13.2,
    cameraHeight: 9.8,
    hullColor: '#64462c',
    plankColor: '#996c44',
    trimColor: '#3b2818',
    accentColor: '#f59e0b',
    glbPath: '/assets/models/boats/boat_reinforced.glb',
    conceptPath: '/assets/concepts/boats/boat_reinforced_concept.svg',
  },
  {
    id: 'catamaran',
    name: { vi: 'Thuyền Hai Thân Catamaran', en: 'Twin-Hull Catamaran' },
    desc: { vi: 'Hai phao song song cùng sàn gỗ rộng — cân bằng vượt trội, chở 30 vịt.', en: 'Twin-pontoon deck with exceptional roll stability and 30-duck capacity.' },
    cost: 620,
    capacity: 30,
    maxSpeed: 12.4,
    accel: 20,
    turnRate: 2.1,
    mass: 2.0,
    stabilityFactor: 1.7,
    colliderRadius: 2.1,
    cameraDist: 14.0,
    cameraHeight: 10.4,
    hullColor: '#1b9aaa',
    plankColor: '#d99e5b',
    trimColor: '#0e5866',
    accentColor: '#ffe066',
    glbPath: '/assets/models/boats/boat_catamaran.glb',
    conceptPath: '/assets/concepts/boats/boat_catamaran_concept.svg',
  },
  {
    id: 'collector',
    name: { vi: 'Thuyền Chuyên Dụng Bắt Vịt', en: 'Duck Collector Barge' },
    desc: { vi: 'Siêu thuyền có mái che, tượng vịt vàng mũi thuyền & khoang chứa 40 vịt!', en: 'Flagship expedition barge with shaded awning, duck figurehead & 40-duck hold!' },
    cost: 980,
    capacity: 40,
    maxSpeed: 10.8,
    accel: 17,
    turnRate: 1.82,
    mass: 2.5,
    stabilityFactor: 1.85,
    colliderRadius: 2.35,
    cameraDist: 15.2,
    cameraHeight: 11.2,
    hullColor: '#b97627',
    plankColor: '#eab34e',
    trimColor: '#6d3e0d',
    accentColor: '#ef4444',
    glbPath: '/assets/models/boats/boat_collector.glb',
    conceptPath: '/assets/concepts/boats/boat_collector_concept.svg',
  },
];

export interface NetInfo {
  id: NetId;
  name: { vi: string; en: string };
  desc: { vi: string; en: string };
  cost: number;
  catchRadius: number;
  catchReach: number;
  cooldown: number;
  swingDuration: number;
  maxMultiCatch: number;
  coinBonusPct: number;
  evasiveGrace: number;
  hoopColor: string;
  handleColor: string;
  meshColor: string;
  glbPath: string;
  conceptPath: string;
}

export const NET_CATALOG: NetInfo[] = [
  {
    id: 'basic',
    name: { vi: 'Vợt Cơ Bản', en: 'Basic Net' },
    desc: { vi: 'Vợt gỗ nhẹ nhàng, tốc độ vung nhanh nhất.', en: 'Lightweight wooden hoop with the snappiest swing cooldown.' },
    cost: 0,
    catchRadius: 2.6,
    catchReach: 2.75,
    cooldown: 0.42,
    swingDuration: 0.14,
    maxMultiCatch: 2,
    coinBonusPct: 0,
    evasiveGrace: 1.0,
    hoopColor: '#b9773a',
    handleColor: '#c88b4e',
    meshColor: '#f7f3e6',
    glbPath: '/assets/models/nets/net_basic.glb',
    conceptPath: '/assets/concepts/nets/net_basic_concept.svg',
  },
  {
    id: 'wide',
    name: { vi: 'Vợt Miệng Rộng', en: 'Wide Net' },
    desc: { vi: 'Vành rộng xanh ngọc giúp xúc vịt dễ hơn hẳn.', en: 'Broad turquoise hoop covering a generous scoop zone.' },
    cost: 140,
    catchRadius: 3.35,
    catchReach: 2.95,
    cooldown: 0.56,
    swingDuration: 0.17,
    maxMultiCatch: 2,
    coinBonusPct: 5,
    evasiveGrace: 1.05,
    hoopColor: '#38bdf8',
    handleColor: '#8d5524',
    meshColor: '#e0f7ff',
    glbPath: '/assets/models/nets/net_wide.glb',
    conceptPath: '/assets/concepts/nets/net_wide_concept.svg',
  },
  {
    id: 'deep_basket',
    name: { vi: 'Vợt Giỏ Sâu', en: 'Deep Basket Net' },
    desc: { vi: 'Túi lưới sâu có khung đỡ giúp giữ vịt đang bơi né rất tốt.', en: 'Deep reinforced basket pocket that traps darting ducks reliably.' },
    cost: 240,
    catchRadius: 3.15,
    catchReach: 3.0,
    cooldown: 0.64,
    swingDuration: 0.2,
    maxMultiCatch: 2,
    coinBonusPct: 10,
    evasiveGrace: 1.3,
    hoopColor: '#ea580c',
    handleColor: '#6d3f1d',
    meshColor: '#ffedd5',
    glbPath: '/assets/models/nets/net_deep_basket.glb',
    conceptPath: '/assets/concepts/nets/net_deep_basket_concept.svg',
  },
  {
    id: 'long_reach',
    name: { vi: 'Vợt Cán Dài', en: 'Long Reach Net' },
    desc: { vi: 'Cán dài đối trọng với tới những chú vịt ở xa mạn thuyền.', en: 'Extended counterweighted pole reaching distant ducks across waves.' },
    cost: 310,
    catchRadius: 2.95,
    catchReach: 3.95,
    cooldown: 0.6,
    swingDuration: 0.18,
    maxMultiCatch: 2,
    coinBonusPct: 10,
    evasiveGrace: 1.15,
    hoopColor: '#22c55e',
    handleColor: '#d4a373',
    meshColor: '#ecfdf5',
    glbPath: '/assets/models/nets/net_long_reach.glb',
    conceptPath: '/assets/concepts/nets/net_long_reach_concept.svg',
  },
  {
    id: 'double_hoop',
    name: { vi: 'Vợt Hai Vòng', en: 'Double Hoop Net' },
    desc: { vi: 'Hai vành song song vớt được tới 3 chú vịt trong 1 cú vung!', en: 'Twin linked hoops able to scoop up to 3 clustered ducks at once!' },
    cost: 460,
    catchRadius: 3.75,
    catchReach: 3.1,
    cooldown: 0.74,
    swingDuration: 0.22,
    maxMultiCatch: 3,
    coinBonusPct: 12,
    evasiveGrace: 1.1,
    hoopColor: '#a855f7',
    handleColor: '#4b5563',
    meshColor: '#f3e8ff',
    glbPath: '/assets/models/nets/net_double_hoop.glb',
    conceptPath: '/assets/concepts/nets/net_double_hoop_concept.svg',
  },
  {
    id: 'golden',
    name: { vi: 'Vợt Hoàng Kim', en: 'Golden Net' },
    desc: { vi: 'Vợt cao cấp cân bằng hoàn hảo + thưởng thêm 25% Xu mỗi chú vịt!', en: 'Artisan gilded net with balanced swing speed and +25% bonus Coins!' },
    cost: 760,
    catchRadius: 3.45,
    catchReach: 3.4,
    cooldown: 0.48,
    swingDuration: 0.15,
    maxMultiCatch: 3,
    coinBonusPct: 25,
    evasiveGrace: 1.25,
    hoopColor: '#ffd43b',
    handleColor: '#a16207',
    meshColor: '#fffbeb',
    glbPath: '/assets/models/nets/net_golden.glb',
    conceptPath: '/assets/concepts/nets/net_golden_concept.svg',
  },
];

export interface MapInfo {
  id: MapId;
  order: number;
  name: { vi: string; en: string };
  desc: { vi: string; en: string };
  challengeNote: { vi: string; en: string };
  difficulty: 1 | 2 | 3 | 4 | 5;
  defaultWeather: WeatherType;
  defaultTime: TimeOfDay;
  defaultSeason: SeasonType;
  defaultMusic: Exclude<MusicTrackId, 'auto'>;
  coinMultiplier: number;
  rareCount: number;
  duckSpeedMult: number;
  unlockRequirement: {
    minHighScore?: number;
    minTotalDocked?: number;
    coinUnlockCost: number;
  };
  palette: {
    sky: string;
    waterShallow: string;
    waterDeep: string;
    foliage: string;
    accent: string;
  };
}

export const MAP_CATALOG: MapInfo[] = [
  {
    id: 'green_valley',
    order: 1,
    name: { vi: 'Hồ Thung Lũng Xanh', en: 'Green Valley Lake' },
    desc: { vi: 'Hồ nước rộng mở với đồi xanh, đình gỗ, hoa súng & bến thuyền cổ điển.', en: 'Spacious emerald valley lake with scenic islands, wooden gazebo & classic pier.' },
    challengeNote: { vi: 'Khu vực khởi đầu lý tưởng để làm quen tay lái & giữ thăng bằng.', en: 'Beginner-friendly waters ideal for mastering boat handling & stability.' },
    difficulty: 1,
    defaultWeather: 'sunny',
    defaultTime: 'daytime',
    defaultSeason: 'spring',
    defaultMusic: 'meadow_morning',
    coinMultiplier: 1.0,
    rareCount: 2,
    duckSpeedMult: 1.0,
    unlockRequirement: { coinUnlockCost: 0 },
    palette: { sky: '#7fd4ff', waterShallow: '#3ad4df', waterDeep: '#136eb5', foliage: '#57b54a', accent: '#ff9ebb' },
  },
  {
    id: 'lotus_paradise',
    order: 2,
    name: { vi: 'Hồ Thiên Đường Sen', en: 'Lotus Paradise' },
    desc: { vi: 'Bạt ngàn lá sen khổng lồ và hoa sen nở rộ tạo nên những eo nước hẹp.', en: 'Lush lotus blooms & giant lily pads carving winding waterways for duck flocks.' },
    challengeNote: { vi: 'Lách qua các thảm lá sen dày đặc và săn đàn vịt tụ tập.', en: 'Navigate tight lily-pad channels without getting snagged.' },
    difficulty: 2,
    defaultWeather: 'sunny',
    defaultTime: 'dawn',
    defaultSeason: 'summer',
    defaultMusic: 'verdant_bloom',
    coinMultiplier: 1.15,
    rareCount: 2,
    duckSpeedMult: 1.05,
    unlockRequirement: { minTotalDocked: 12, coinUnlockCost: 120 },
    palette: { sky: '#9ce2ff', waterShallow: '#3ccfb8', waterDeep: '#158796', foliage: '#45ab4e', accent: '#ff85b3' },
  },
  {
    id: 'misty_forest',
    order: 3,
    name: { vi: 'Hồ Rừng Sương Mù', en: 'Misty Forest Lake' },
    desc: { vi: 'Rừng thông cổ thụ phủ rêu cùng làn sương bồng bềnh huyền ảo trên mặt hồ.', en: 'Towering mossy pines & drifting lake mist hiding surprise duck flocks.' },
    challengeNote: { vi: 'Tầm nhìn sương mù giảm nhẹ — chú ý radar minimap để phát hiện vịt!', en: 'Soft mist limits visibility — rely on your radar minimap to track ducks!' },
    difficulty: 2,
    defaultWeather: 'foggy',
    defaultTime: 'dawn',
    defaultSeason: 'spring',
    defaultMusic: 'verdant_bloom',
    coinMultiplier: 1.25,
    rareCount: 3,
    duckSpeedMult: 1.1,
    unlockRequirement: { minTotalDocked: 25, coinUnlockCost: 180 },
    palette: { sky: '#b5d6df', waterShallow: '#4da9a8', waterDeep: '#225e6b', foliage: '#2f7a49', accent: '#c9e4e7' },
  },
  {
    id: 'tropical_island',
    order: 4,
    name: { vi: 'Đảo Nhiệt Đới Xanh', en: 'Tropical Island' },
    desc: { vi: 'Nước xanh ngọc trong vắt, bãi cát trắng, cây dừa cong & vịt sặc sỡ.', en: 'Crystal lagoon waters, white sandy islets, swaying palms & speedy ducks.' },
    challengeNote: { vi: 'Vịt bơi nhanh hơn trên vùng nước mở rộng — cần phản xạ vung vợt chuẩn!', en: 'Ducks swim briskly across open turquoise lagoons.' },
    difficulty: 3,
    defaultWeather: 'sunny',
    defaultTime: 'daytime',
    defaultSeason: 'summer',
    defaultMusic: 'island_breeze',
    coinMultiplier: 1.35,
    rareCount: 3,
    duckSpeedMult: 1.22,
    unlockRequirement: { minHighScore: 220, coinUnlockCost: 240 },
    palette: { sky: '#58c7ff', waterShallow: '#2ee5d8', waterDeep: '#0984c7', foliage: '#48c456', accent: '#fde68a' },
  },
  {
    id: 'autumn_lake',
    order: 5,
    name: { vi: 'Hồ Mùa Thu Lá Đỏ', en: 'Autumn Lake' },
    desc: { vi: 'Rừng phong lá vàng cam rực rỡ, cầu gỗ cong và lá thu rơi nhẹ mặt hồ.', en: 'Golden-crimson maple groves, arched timber bridge & drifting autumn leaves.' },
    challengeNote: { vi: 'Gió thu nhẹ đẩy sóng và khiến vịt đổi hướng bất ngờ.', en: 'Brisk autumn breezes shift water ripples and duck paths.' },
    difficulty: 3,
    defaultWeather: 'windy',
    defaultTime: 'sunset',
    defaultSeason: 'autumn',
    defaultMusic: 'meadow_morning',
    coinMultiplier: 1.45,
    rareCount: 3,
    duckSpeedMult: 1.18,
    unlockRequirement: { minHighScore: 320, coinUnlockCost: 300 },
    palette: { sky: '#ffc78e', waterShallow: '#39a3b8', waterDeep: '#195c85', foliage: '#e87a24', accent: '#dc2626' },
  },
  {
    id: 'frozen_lake',
    order: 6,
    name: { vi: 'Hồ Băng Giá Mùa Đông', en: 'Frozen Lake' },
    desc: { vi: 'Bờ tuyết trắng, thông phủ tuyết và các tảng băng trôi tạo luồng nước lạnh.', en: 'Snow-frosted shores, ice floes carving channels & crisp winter sunlight.' },
    challengeNote: { vi: 'Tránh va tảng băng trôi; gần mép băng thuyền có độ trượt quán tính!', en: 'Steer clear of ice floes; icy waters add slippery drift inertia!' },
    difficulty: 4,
    defaultWeather: 'cloudy',
    defaultTime: 'daytime',
    defaultSeason: 'winter',
    defaultMusic: 'verdant_bloom',
    coinMultiplier: 1.6,
    rareCount: 4,
    duckSpeedMult: 1.15,
    unlockRequirement: { minHighScore: 420, coinUnlockCost: 380 },
    palette: { sky: '#cbe5ff', waterShallow: '#6ed3e8', waterDeep: '#206794', foliage: '#85c4a8', accent: '#f8fafc' },
  },
  {
    id: 'night_glow',
    order: 7,
    name: { vi: 'Hồ Đêm Ánh Đom Đóm', en: 'Night Glow Lake' },
    desc: { vi: 'Trăng sáng phản chiếu, đèn hoa đăng trôi, đom đóm & vịt phát sáng lung linh.', en: 'Moonlit sapphire waters, glowing lanterns, fireflies & luminous night ducks.' },
    challengeNote: { vi: 'Tầm nhìn ban đêm hạn chế quanh các cụm đèn — vịt hiếm xuất hiện nhiều!', en: 'Follow lantern pools and glowing ducks under the starry night sky.' },
    difficulty: 4,
    defaultWeather: 'sunny',
    defaultTime: 'night',
    defaultSeason: 'summer',
    defaultMusic: 'island_breeze',
    coinMultiplier: 1.75,
    rareCount: 4,
    duckSpeedMult: 1.2,
    unlockRequirement: { minHighScore: 520, coinUnlockCost: 460 },
    palette: { sky: '#182b52', waterShallow: '#1b6d96', waterDeep: '#0c2d59', foliage: '#1f5e48', accent: '#fde047' },
  },
  {
    id: 'stormy_ocean',
    order: 8,
    name: { vi: 'Hồ Biển Giông Bão', en: 'Stormy Ocean Lake' },
    desc: { vi: 'Sóng cao, mây giông, mưa rơi liên hồi & ngọn hải đăng rọi sáng giữa bão.', en: 'High rolling waves, squall winds, rain splashes & towering harbor lighthouse.' },
    challengeNote: { vi: 'Thử thách tối thượng: sóng lớn làm thuyền chòng chành mạnh hơn!', en: 'Ultimate test: heavy swells amplify boat roll and overload risk!' },
    difficulty: 5,
    defaultWeather: 'stormy',
    defaultTime: 'sunset',
    defaultSeason: 'autumn',
    defaultMusic: 'island_breeze',
    coinMultiplier: 2.0,
    rareCount: 5,
    duckSpeedMult: 1.28,
    unlockRequirement: { minHighScore: 650, coinUnlockCost: 560 },
    palette: { sky: '#475e78', waterShallow: '#287a8c', waterDeep: '#123e57', foliage: '#2d6644', accent: '#38bdf8' },
  },
];

export interface CosmeticItemInfo {
  id: CosmeticId;
  name: { vi: string; en: string };
  desc: { vi: string; en: string };
  cost: number;
  previewSpecies: DuckSpeciesId;
}

export const LAKE_COSMETICS: CosmeticItemInfo[] = [
  {
    id: 'sailor_flair',
    name: { vi: 'Trang Phục Vịt Mũ Thủy Thủ', en: 'Sailor Duck Flair' },
    desc: { vi: 'Tăng tỷ lệ gặp vịt mũ thủy thủ & mũ rộng vành trên hồ.', en: 'Boosts Sailor Hat & Sunhat duck appearances across the lake.' },
    cost: 140,
    previewSpecies: 'hat',
  },
  {
    id: 'shades_flair',
    name: { vi: 'Trang Phục Vịt Kính Râm', en: 'Cool Shades Flair' },
    desc: { vi: 'Nhiều vịt kính râm & vịt xanh ngọc xuất hiện hơn.', en: 'More Cool Shades & Lagoon Aqua ducks cruise the lake.' },
    cost: 180,
    previewSpecies: 'cool',
  },
  {
    id: 'scarf_flair',
    name: { vi: 'Trang Phục Vịt Khăn Quàng', en: 'Cozy Scarf Flair' },
    desc: { vi: 'Thu hút thêm vịt khăn quàng đỏ & vịt hồng anh đào.', en: 'Attracts extra Cozy Scarf & Sakura Pink ducks.' },
    cost: 150,
    previewSpecies: 'scarf',
  },
];

export type AchievementId =
  | 'first_catch'
  | 'royal_hunter'
  | 'big_haul'
  | 'safe_sailor'
  | 'collector_5'
  | 'world_explorer'
  | 'mp_first_match'
  | 'mp_first_win'
  | 'mp_circuit_finisher'
  | 'mp_catch_50'
  | 'mp_friendly_crew'
  | 'mp_fair_counter';

export type AchievementCategory = 'basic' | 'collection' | 'explore' | 'multiplayer';

export interface AchievementInfo {
  id: AchievementId;
  category: AchievementCategory;
  target: number;
  title: { vi: string; en: string };
  desc: { vi: string; en: string };
  rewardCoins: number;
  rewardXp: number;
}

export const ACHIEVEMENTS: Record<AchievementId, AchievementInfo> = {
  first_catch: {
    id: 'first_catch',
    category: 'basic',
    target: 1,
    title: { vi: 'Chuyến Ra Khơi Đầu Tiên', en: 'First Catch Aboard' },
    desc: { vi: 'Bắt thành công chú vịt đầu tiên lên thuyền!', en: 'Scoop your very first duck into the boat!' },
    rewardCoins: 20,
    rewardXp: 30,
  },
  royal_hunter: {
    id: 'royal_hunter',
    category: 'collection',
    target: 1,
    title: { vi: 'Thợ Săn Hoàng Gia', en: 'Royal Duck Hunter' },
    desc: { vi: 'Bắt được chú Vịt Hoàng Gia đội vương miện hiếm!', en: 'Catch a rare golden-crowned Royal Duck!' },
    rewardCoins: 60,
    rewardXp: 70,
  },
  big_haul: {
    id: 'big_haul',
    category: 'basic',
    target: 15,
    title: { vi: 'Đầy Khoang Chiến Lợi Phẩm', en: 'Brimming Boatload' },
    desc: { vi: 'Đưa từ 15 chú vịt trở lên về bến an toàn trong 1 lượt.', en: 'Dock safely with 15 or more ducks in a single run.' },
    rewardCoins: 90,
    rewardXp: 100,
  },
  safe_sailor: {
    id: 'safe_sailor',
    category: 'basic',
    target: 6,
    title: { vi: 'Thuyền Trưởng Vững Tay Lái', en: 'Steady Captain' },
    desc: { vi: 'Cập bến từ 6 vịt trở lên mà không làm rơi chú nào.', en: 'Dock 6+ ducks without dropping a single one.' },
    rewardCoins: 50,
    rewardXp: 60,
  },
  collector_5: {
    id: 'collector_5',
    category: 'collection',
    target: 5,
    title: { vi: 'Nhà Sưu Tầm Hồ Xanh', en: 'Lake Collector' },
    desc: { vi: 'Khám phá ít nhất 5 loài vịt khác nhau trong Bộ Sưu Tập.', en: 'Discover at least 5 distinct duck species.' },
    rewardCoins: 70,
    rewardXp: 80,
  },
  world_explorer: {
    id: 'world_explorer',
    category: 'explore',
    target: 3,
    title: { vi: 'Nhà Thám Hiểm 8 Vùng Hồ', en: 'Lake Explorer' },
    desc: { vi: 'Mở khóa ít nhất 3 bản đồ hồ nước khác nhau.', en: 'Unlock at least 3 distinct lake maps.' },
    rewardCoins: 100,
    rewardXp: 110,
  },
  mp_first_match: {
    id: 'mp_first_match',
    category: 'multiplayer',
    target: 1,
    title: { vi: 'Ra Khơi Đồng Đội', en: 'First Online Regatta' },
    desc: { vi: 'Hoàn thành trận đấu Multiplayer (2–4 người) đầu tiên.', en: 'Complete your first Multiplayer match (2–4 players).' },
    rewardCoins: 50,
    rewardXp: 60,
  },
  mp_first_win: {
    id: 'mp_first_win',
    category: 'multiplayer',
    target: 1,
    title: { vi: 'Quán Quân Hồ Vịt', en: 'Lake Champion' },
    desc: { vi: 'Giành Hạng 1 trong một trận đấu Multiplayer.', en: 'Win 1st place in a Multiplayer match.' },
    rewardCoins: 110,
    rewardXp: 120,
  },
  mp_circuit_finisher: {
    id: 'mp_circuit_finisher',
    category: 'multiplayer',
    target: 1,
    title: { vi: 'Chinh Phục Đường Thủy', en: 'Waterway Finisher' },
    desc: { vi: 'Hoàn thành cả 3 chặng ở chế độ Vượt Map & Bắt Vịt.', en: 'Finish all 3 stages in Map Circuit mode.' },
    rewardCoins: 100,
    rewardXp: 115,
  },
  mp_catch_50: {
    id: 'mp_catch_50',
    category: 'multiplayer',
    target: 50,
    title: { vi: 'Tay Vợt Cừ Khôi', en: 'Ace Net Scoper' },
    desc: { vi: 'Bắt tích lũy 50 chú vịt trong các trận đấu Online.', en: 'Catch 50 ducks across Online Multiplayer matches.' },
    rewardCoins: 120,
    rewardXp: 140,
  },
  mp_friendly_crew: {
    id: 'mp_friendly_crew',
    category: 'multiplayer',
    target: 3,
    title: { vi: 'Thuyền Đoàn Gắn Kết', en: 'Friendly Fleet' },
    desc: { vi: 'Kết bạn với ít nhất 3 người chơi trong Duck Catcher.', en: 'Add at least 3 friends in Duck Catcher.' },
    rewardCoins: 65,
    rewardXp: 75,
  },
  mp_fair_counter: {
    id: 'mp_fair_counter',
    category: 'multiplayer',
    target: 3,
    title: { vi: 'Phản Đòn Chuẩn Xác', en: 'Cool Under Pressure' },
    desc: { vi: 'Chủ động dùng Vợt Dự Phòng hoặc giảm tốc giữ vịt khi bị nhiễu.', en: 'Counter disruptor items cleanly with Backup Net or braking.' },
    rewardCoins: 80,
    rewardXp: 90,
  },
};

export interface TrailInfo {
  id: TrailId;
  rarity: ShopRarity;
  cost: number;
  color: string;
  name: { vi: string; en: string };
  desc: { vi: string; en: string };
}

export const TRAIL_CATALOG: TrailInfo[] = [
  {
    id: 'none',
    rarity: 'common',
    cost: 0,
    color: '#bae6fd',
    name: { vi: 'Sóng Nước Tự Nhiên', en: 'Natural Wake' },
    desc: { vi: 'Bọt sóng trắng cổ điển phía sau đuôi thuyền.', en: 'Clean white water foam behind your stern.' },
  },
  {
    id: 'aqua_foam',
    rarity: 'rare',
    cost: 160,
    color: '#38bdf8',
    name: { vi: 'Sóng Ngọc Lam', en: 'Aqua Prism Wake' },
    desc: { vi: 'Vệt bọt xanh ngọc phát sáng nhẹ trên mặt nước (Cosmetic).', en: 'Luminous turquoise water wake particles (Cosmetic).' },
  },
  {
    id: 'sakura_petals',
    rarity: 'epic',
    cost: 280,
    color: '#f9a8d4',
    name: { vi: 'Cánh Hoa Anh Đào', en: 'Sakura Petal Wake' },
    desc: { vi: 'Cánh hoa hồng lướt theo vệt sóng sau thuyền (Cosmetic).', en: 'Drifting blossom petals trailing your boat (Cosmetic).' },
  },
  {
    id: 'golden_spark',
    rarity: 'legendary',
    cost: 420,
    color: '#facc15',
    name: { vi: 'Ánh Vàng Hoàng Gia', en: 'Royal Gold Wake' },
    desc: { vi: 'Hạt ánh kim lấp lánh rực rỡ khi chèo thuyền (Cosmetic).', en: 'Golden shimmer trail across the waves (Cosmetic).' },
  },
];

export interface FlagInfo {
  id: FlagId;
  rarity: ShopRarity;
  cost: number;
  color: string;
  name: { vi: string; en: string };
  desc: { vi: string; en: string };
}

export const FLAG_CATALOG: FlagInfo[] = [
  {
    id: 'none',
    rarity: 'common',
    cost: 0,
    color: '#cbd5e1',
    name: { vi: 'Không Treo Cờ', en: 'No Stern Flag' },
    desc: { vi: 'Giữ mạn lái gọn nhẹ tối giản.', en: 'Keep the stern deck clean and minimal.' },
  },
  {
    id: 'duck_pennant',
    rarity: 'rare',
    cost: 140,
    color: '#fbbf24',
    name: { vi: 'Cờ Đuôi Nheo Vịt Vàng', en: 'Duckling Pennant' },
    desc: { vi: 'Cờ vàng tươi bay phấp phới sau lái (Cosmetic).', en: 'Sunny yellow pennant fluttering at the stern (Cosmetic).' },
  },
  {
    id: 'emerald_wave',
    rarity: 'epic',
    cost: 240,
    color: '#10b981',
    name: { vi: 'Cờ Sóng Xanh Biển', en: 'Emerald Wave Banner' },
    desc: { vi: 'Cờ ngọc lục bảo của những nhà thám hiểm hồ (Cosmetic).', en: 'Emerald explorer banner for lake navigators (Cosmetic).' },
  },
  {
    id: 'pirate_gold',
    rarity: 'legendary',
    cost: 380,
    color: '#ef4444',
    name: { vi: 'Cờ Vua Bắt Vịt', en: 'Royal Catcher Standard' },
    desc: { vi: 'Cờ đỏ viền vàng uy nghiêm trên mọi vùng hồ (Cosmetic).', en: 'Crimson & gold royal standard (Cosmetic).' },
  },
];

export interface AvatarFrameInfo {
  id: AvatarFrameId;
  rarity: ShopRarity;
  cost: number;
  borderColor: string;
  name: { vi: string; en: string };
}

export const FRAME_CATALOG: AvatarFrameInfo[] = [
  { id: 'wood_classic', rarity: 'common', cost: 0, borderColor: '#b4692c', name: { vi: 'Khung Gỗ Hồ Xanh', en: 'Classic Wood Frame' } },
  { id: 'aqua_pearl', rarity: 'rare', cost: 150, borderColor: '#38bdf8', name: { vi: 'Khung Ngọc Biển', en: 'Aqua Pearl Frame' } },
  { id: 'golden_crown', rarity: 'epic', cost: 300, borderColor: '#facc15', name: { vi: 'Khung Hoàng Gia', en: 'Royal Gold Frame' } },
  { id: 'storm_neon', rarity: 'legendary', cost: 450, borderColor: '#a855f7', name: { vi: 'Khung Bão Tố', en: 'Storm Crest Frame' } },
];

export type UILayoutMode = 'auto' | 'pc' | 'mobile';

export interface GameSettings {
  musicVolume: number;
  sfxVolume: number;
  musicMuted: boolean;
  sfxMuted: boolean;
  musicTrack: MusicTrackId;
  cameraShake: boolean;
  cameraView: CameraViewMode;
  qualityPreset: QualityPreset;
  targetFps: TargetFPS;
  dynamicResolution: boolean;
  showFpsCounter: boolean;
  hapticsEnabled: boolean;
  sensitivity: number;
  showJoystickOnDesktop: boolean;
  uiLayout: UILayoutMode;
  language: Language;
  reduceMotion: boolean;
  reduceFlash: boolean;
}

export interface LeaderboardEntry {
  id: string;
  score: number;
  docked: number;
  dropped: number;
  mode: GameMode;
  mapId: MapId;
  date: string;
}

export const MAP_SEQUENCE: MapId[] = [
  'green_valley',
  'lotus_paradise',
  'misty_forest',
  'tropical_island',
  'autumn_lake',
  'frozen_lake',
  'night_glow',
  'stormy_ocean',
];

export const WORLD_QUESTS: Record<MapId, WorldQuestDef> = {
  green_valley: {
    id: 'green_valley',
    title: { vi: 'Giúp Vựa Vịt Bờ Lau', en: 'Help Reed Shore Duck Market' },
    desc: {
      vi: 'Bắt vịt và mang tới Vựa Vịt Bờ Lau (bờ Tây) bán đủ 5 con vịt để mở đường thủy sang Hồ Thiên Đường Sen.',
      en: 'Catch ducks and sell 5 ducks at Reed Shore Market (West Cove) to open the gate to Lotus Paradise.',
    },
    kind: 'sell_ducks',
    targetPrimary: 5,
    rewardCoins: 90,
    unlocksMap: 'lotus_paradise',
  },
  lotus_paradise: {
    id: 'lotus_paradise',
    title: { vi: 'Khám Phá Luồng Sen', en: 'Explore Lotus Channels' },
    desc: {
      vi: 'Chèo thuyền xuyên qua các đầm sen và chạm 4 mốc hoa sen sáng trên hồ.',
      en: 'Sail through the narrow lily-pad channels and visit 4 glowing lotus checkpoints.',
    },
    kind: 'visit_checkpoints',
    targetPrimary: 4,
    rewardCoins: 120,
    unlocksMap: 'misty_forest',
  },
  misty_forest: {
    id: 'misty_forest',
    title: { vi: 'Săn Vịt Trong Sương Mù', en: 'Flock Hunt in the Mist' },
    desc: {
      vi: 'Dò tìm trên radar và bắt đủ 6 chú vịt giữa làn sương mù cổ thụ.',
      en: 'Track your radar and scoop up 6 ducks inside the misty pine forest lake.',
    },
    kind: 'catch_ducks',
    targetPrimary: 6,
    rewardCoins: 150,
    unlocksMap: 'tropical_island',
  },
  tropical_island: {
    id: 'tropical_island',
    title: { vi: 'Thám Hiểm Đảo & Vịt Quý', en: 'Tropical Islets & Rare Hunt' },
    desc: {
      vi: 'Thăm 3 cồn cát nhiệt đới (mốc sáng) và bắt 2 vịt đặc biệt/hiếm.',
      en: 'Explore 3 tropical sandbars and catch 2 special or rare ducks.',
    },
    kind: 'explore_and_rare',
    targetPrimary: 3,
    targetSecondary: 2,
    rewardCoins: 185,
    unlocksMap: 'autumn_lake',
  },
  autumn_lake: {
    id: 'autumn_lake',
    title: { vi: 'Vượt Luồng Gió Thu', en: 'Navigate Autumn Crosswinds' },
    desc: {
      vi: 'Chở tối thiểu 3 vịt trên thuyền khi đi qua 4 phao gió mùa thu.',
      en: 'Pass through all 4 autumn wind buoys while carrying at least 3 ducks onboard.',
    },
    kind: 'wind_route',
    targetPrimary: 4,
    targetSecondary: 3,
    rewardCoins: 220,
    unlocksMap: 'frozen_lake',
  },
  frozen_lake: {
    id: 'frozen_lake',
    title: { vi: 'Hành Trình Băng Giá', en: 'Ice Channel Passage' },
    desc: {
      vi: 'Điều khiển thuyền luồn lách an toàn qua 4 cửa băng trôi sáng trên mặt hồ.',
      en: 'Navigate smoothly around floating ice floes through 4 icy channel markers.',
    },
    kind: 'visit_checkpoints',
    targetPrimary: 4,
    rewardCoins: 260,
    unlocksMap: 'night_glow',
  },
  night_glow: {
    id: 'night_glow',
    title: { vi: 'Ánh Đèn Đom Đóm Đêm', en: 'Lantern & Glow Hunt' },
    desc: {
      vi: 'Ghé 3 vùng hoa đăng tỏa sáng và bắt 2 vịt đặc biệt/hiếm dưới ánh trăng.',
      en: 'Visit 3 glowing lantern coves and catch 2 special or rare ducks under the moonlight.',
    },
    kind: 'explore_and_rare',
    targetPrimary: 3,
    targetSecondary: 2,
    rewardCoins: 310,
    unlocksMap: 'stormy_ocean',
  },
  stormy_ocean: {
    id: 'stormy_ocean',
    title: { vi: 'Chinh Phục Biển Giông Bão', en: 'Master of Stormy Ocean' },
    desc: {
      vi: 'Hoàn thành thử thách tối thượng: thăm 2 ngọn hải đăng bão và bắt 8 chú vịt giữa sóng lớn!',
      en: 'Ultimate challenge: visit 2 storm lighthouses and catch 8 ducks across rolling squalls!',
    },
    kind: 'storm_master',
    targetPrimary: 8,
    targetSecondary: 2,
    rewardCoins: 450,
    unlocksMap: null,
  },
};

export interface SaveData {
  saveVersion: number;
  coins: number;
  highScore: number;
  bestDocked: number;
  totalDocked: number;
  totalRuns: number;
  unlockedMaps: MapId[];
  selectedMap: MapId;
  selectedWeather: WeatherType;
  selectedTime: TimeOfDay;
  selectedSeason: SeasonType;
  unlockedBoats: BoatId[];
  equippedBoat: BoatId;
  boatUpgrades: Record<BoatId, number>; // 1..3
  unlockedNets: NetId[];
  equippedNet: NetId;
  unlockedCosmetics: CosmeticId[];
  unlockedAchievements: AchievementId[];
  enabledCosmetics: CosmeticId[];
  unlockedTrails: TrailId[];
  equippedTrail: TrailId;
  unlockedFlags: FlagId[];
  equippedFlag: FlagId;
  unlockedFrames: AvatarFrameId[];
  avatarId: string;
  avatarFrame: AvatarFrameId;
  collectionCounts: Record<DuckSpeciesId, number>;
  mapBestScores: Partial<Record<MapId, number>>;
  completedDailyDate: string;
  leaderboard: LeaderboardEntry[];
  carriedDucks: DuckSpeciesId[];
  completedQuests: MapId[];
  questProgress: Partial<Record<MapId, { primary: number; secondary: number }>>;
  unlockedGates: MapId[];
  totalDucksSold: number;
  saleHistory: DuckSaleRecord[];
  linkedUserId?: string;
  lastCloudSyncAt?: string;
  settings: GameSettings;
}

export interface PerfMetrics {
  fps: number;
  avgFps: number;
  fps1Low: number;
  frameMs: number;
  physicsMs: number;
  renderMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  activeObjects: number;
  particleCount: number;
  textures: number;
  memoryMb: number;
  effectiveQuality: GraphicsQuality;
  resolutionScale: number;
  rendererBackend: 'WebGL2' | 'WebGL1';
}

export interface MinimapDuckBlip {
  x: number;
  z: number;
  rare: boolean;
}

export interface MissionProgress {
  mode: GameMode;
  targetDucks: number;
  targetRare: number;
  deliveriesDone: number;
  deliveriesTarget: number;
  activeDeliveryZone: { x: number; z: number; label: string } | null;
  completed: boolean;
  dailyTitle?: { vi: string; en: string };
}

export interface HUDState {
  caughtCount: number;
  maxCapacity: number;
  droppedCount: number;
  currentRunScore: number;
  rareCaughtCount: number;
  comboCount: number;
  stability: number;
  stabilityLevel: StabilityLevel;
  timerSeconds: number;
  mode: GameMode;
  mapId: MapId;
  weather: WeatherType;
  timeOfDay: TimeOfDay;
  season: SeasonType;
  canDock: boolean;
  duckInRange: boolean;
  netCooldownRatio: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  dockX: number;
  dockZ: number;
  minimapDucks: MinimapDuckBlip[];
  mission: MissionProgress;
  slippingWarning: boolean;
  cameraView: CameraViewMode;
  nearbyInteractable: NearbyInteractable | null;
  activeWorldQuest: WorldQuestState | null;
  minimapShops: { x: number; z: number; id: NPCId }[];
  minimapCheckpoints: { x: number; z: number; visited: boolean }[];
  minimapGates: { x: number; z: number; unlocked: boolean; isReturn: boolean }[];
  transitionBanner: { active: boolean; title: string; subtitle: string } | null;
}

export interface RunResult {
  dockedCount: number;
  droppedCount: number;
  baseScore: number;
  rareBonus: number;
  dockSafeBonus: number;
  missionBonus: number;
  totalScore: number;
  coinsEarned: number;
  isNewRecord: boolean;
  stars: 1 | 2 | 3;
  speciesBreakdown: Partial<Record<DuckSpeciesId, number>>;
  mode: GameMode;
  mapId: MapId;
  timeUsed: number;
  missionSuccess: boolean;
  newlyUnlockedMaps: MapId[];
}

export type ToastKind = 'catch' | 'drop' | 'bonus' | 'dock' | 'achievement';

export interface ToastEvent {
  id: number;
  kind: ToastKind;
  title: string;
  subtitle?: string;
}
