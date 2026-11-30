export type QuestObjectiveType = 'Keycard' | 'HackTerminal' | 'EvadePatrol' | 'PhotoEvidence' | 'ReachExit';

export type NpcTargetState = 'Idle' | 'Patrol' | 'Suspicious' | 'Alert' | 'Ally' | 'Disabled';

export interface LevelRoomDef {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  accent: string;
}

export interface LevelConnectionDef {
  id: string;
  fromRoomId: string;
  toRoomId: string;
  doorLabel: string;
  requiredFlag: string;
}

export interface NpcStateTrigger {
  npcId: string;
  targetState: NpcTargetState;
  dialogueHint: string;
}

export interface QuestNodeDef {
  id: string;
  title: string;
  roomId: string;
  type: QuestObjectiveType;
  x: number;
  y: number;
  prerequisiteIds: string[];
  rewardFlag: string;
  npcTrigger: NpcStateTrigger;
}

export interface AffinityHistoryPoint {
  timestamp: string;
  recordedAtMs: number;
  score: number;
  source: 'vn' | 'studio' | 'reset' | 'default';
}

export interface WorldQuestSchema {
  rooms: LevelRoomDef[];
  connections: LevelConnectionDef[];
  quests: QuestNodeDef[];
  npcInitialStates: Record<string, NpcTargetState>;
  characterAffinity?: Record<string, number>;
  characterAffinityHistory?: Record<string, AffinityHistoryPoint[]>;
}

export const DEFAULT_WORLD_CHARACTER_AFFINITY: Record<string, number> = {
  yuna_pixel: 35,
  kaede_lit: 30,
  rina_romance: 35,
  nadia_cafe: 30,
  kaito_music: 30,
};

export interface PlayerStatDef {
  id: string;
  key: string;
  label: string;
  type: 'int' | 'double';
  defaultValue: number;
  min: number;
  max: number;
}

export interface ProgressFlagDef {
  id: string;
  key: string;
  description: string;
  defaultValue: boolean;
}

export interface SerializableInventoryItem {
  id: string;
  name: string;
  category: 'KeyItem' | 'Gadget' | 'Evidence';
  qty: number;
  maxStack: number;
  isKeyItem: boolean;
  metadata: string;
}

export interface SaveDaoSchema {
  schemaVersion: number;
  stats: PlayerStatDef[];
  flags: ProgressFlagDef[];
  inventoryItems: SerializableInventoryItem[];
}

export interface LiveGameSaveSlot {
  savedAt: string;
  activeRoomId: string;
  playerX: number;
  playerY: number;
  elapsedSec: number;
  stats: Record<string, number>;
  flags: Record<string, boolean>;
  completedQuests: string[];
  inventory: SerializableInventoryItem[];
  npcStates: Record<string, NpcTargetState>;
}

export const STUDIO_WORLD_SCHEMA_KEY = 'flame_studio_world_schema_v2';
export const STUDIO_SAVE_SCHEMA_KEY = 'flame_studio_save_dao_schema_v2';
export const STUDIO_LIVE_SAVE_SLOT_KEY = 'flame_studio_live_game_slot_v2';

export const DEFAULT_WORLD_SCHEMA: WorldQuestSchema = {
  rooms: [
    { id: 'room_corridor', name: 'Koridor Barat', x: 20, y: 20, width: 540, height: 380, accent: '#38bdf8' },
    { id: 'room_security', name: 'Ruang Sekuriti', x: 580, y: 20, width: 640, height: 380, accent: '#fbbf24' },
    { id: 'room_vault', name: 'Ruang Server VIP', x: 580, y: 420, width: 640, height: 380, accent: '#f43f5e' },
    { id: 'room_rooftop', name: 'Area Ekstraksi Atap', x: 20, y: 420, width: 540, height: 380, accent: '#34d399' },
  ],
  connections: [
    {
      id: 'conn_1',
      fromRoomId: 'room_corridor',
      toRoomId: 'room_security',
      doorLabel: 'Pintu Koridor Timur',
      requiredFlag: '',
    },
    {
      id: 'conn_2',
      fromRoomId: 'room_security',
      toRoomId: 'room_vault',
      doorLabel: 'Pintu Akses Server',
      requiredFlag: 'has_lvl2_keycard',
    },
    {
      id: 'conn_3',
      fromRoomId: 'room_corridor',
      toRoomId: 'room_rooftop',
      doorLabel: 'Tangga Darurat Atap',
      requiredFlag: 'server_decrypted',
    },
  ],
  quests: [
    {
      id: 'q_infiltrate',
      title: 'Susupi Koridor Barat',
      roomId: 'room_corridor',
      type: 'EvadePatrol',
      x: 34,
      y: 90,
      prerequisiteIds: [],
      rewardFlag: 'entered_facility',
      npcTrigger: {
        npcId: 'rina_leader',
        targetState: 'Ally',
        dialogueHint: 'Rina membuka komunikasi radio koridor.',
      },
    },
    {
      id: 'q_keycard',
      title: 'Ambil Keycard Sektor B',
      roomId: 'room_security',
      type: 'Keycard',
      x: 205,
      y: 42,
      prerequisiteIds: ['q_infiltrate'],
      rewardFlag: 'has_lvl2_keycard',
      npcTrigger: {
        npcId: 'guard_roni',
        targetState: 'Suspicious',
        dialogueHint: 'Satpam Roni menyadari kartu akses hilang.',
      },
    },
    {
      id: 'q_photo',
      title: 'Foto Bukti Server / Arsip',
      roomId: 'room_security',
      type: 'PhotoEvidence',
      x: 205,
      y: 165,
      prerequisiteIds: ['q_infiltrate'],
      rewardFlag: 'evidence_photographed',
      npcTrigger: {
        npcId: 'bima_archivist',
        targetState: 'Ally',
        dialogueHint: 'Bima membocorkan kode bypass terminal VIP.',
      },
    },
    {
      id: 'q_hack',
      title: 'Retas Terminal Server VIP',
      roomId: 'room_vault',
      type: 'HackTerminal',
      x: 375,
      y: 105,
      prerequisiteIds: ['q_keycard'],
      rewardFlag: 'server_decrypted',
      npcTrigger: {
        npcId: 'guard_roni',
        targetState: 'Alert',
        dialogueHint: 'Alarm server memicu patroli waspada penuh!',
      },
    },
    {
      id: 'q_extract',
      title: 'Ekstraksi di Helipad Atap',
      roomId: 'room_rooftop',
      type: 'ReachExit',
      x: 535,
      y: 105,
      prerequisiteIds: ['q_hack', 'q_photo'],
      rewardFlag: 'mission_complete',
      npcTrigger: {
        npcId: 'rina_leader',
        targetState: 'Idle',
        dialogueHint: 'Helikopter ekstraksi mendarat untuk penjemputan.',
      },
    },
  ],
  npcInitialStates: {
    rina_leader: 'Idle',
    bima_archivist: 'Idle',
    guard_roni: 'Patrol',
  },
  characterAffinity: { ...DEFAULT_WORLD_CHARACTER_AFFINITY },
  characterAffinityHistory: {
    yuna_pixel: [{ timestamp: '00:00', recordedAtMs: Date.now(), score: 35, source: 'default' }],
    kaede_lit: [{ timestamp: '00:00', recordedAtMs: Date.now(), score: 30, source: 'default' }],
    rina_romance: [{ timestamp: '00:00', recordedAtMs: Date.now(), score: 35, source: 'default' }],
    nadia_cafe: [{ timestamp: '00:00', recordedAtMs: Date.now(), score: 30, source: 'default' }],
    kaito_music: [{ timestamp: '00:00', recordedAtMs: Date.now(), score: 30, source: 'default' }],
  },
};

export const DEFAULT_SAVE_SCHEMA: SaveDaoSchema = {
  schemaVersion: 2,
  stats: [
    { id: 'st_hp', key: 'stealthIntegrity', label: 'Integritas Stealth', type: 'int', defaultValue: 100, min: 0, max: 100 },
    { id: 'st_emp', key: 'empCharges', label: 'Muatan EMP Jammer', type: 'int', defaultValue: 2, min: 0, max: 5 },
    { id: 'st_photos', key: 'validPhotos', label: 'Foto Bukti Valid', type: 'int', defaultValue: 0, min: 0, max: 10 },
    { id: 'st_score', key: 'missionScore', label: 'Skor Misi', type: 'int', defaultValue: 0, min: 0, max: 9999 },
  ],
  flags: [
    { id: 'fl_1', key: 'entered_facility', description: 'Masuk area Koridor Barat', defaultValue: false },
    { id: 'fl_2', key: 'has_lvl2_keycard', description: 'Memiliki Keycard Sektor B', defaultValue: false },
    { id: 'fl_3', key: 'evidence_photographed', description: 'Bukti dokumen rahasia terfoto', defaultValue: false },
    { id: 'fl_4', key: 'server_decrypted', description: 'Terminal Server VIP diretas', defaultValue: false },
    { id: 'fl_5', key: 'mission_complete', description: 'Ekstraksi atap berhasil', defaultValue: false },
  ],
  inventoryItems: [
    { id: 'item_dslr', name: 'Kamera DSLR REC', category: 'Evidence', qty: 1, maxStack: 1, isKeyItem: true, metadata: 'flash_sync=true' },
    { id: 'item_emp', name: 'Mini EMP Jammer', category: 'Gadget', qty: 2, maxStack: 4, isKeyItem: false, metadata: 'disable_sec=7.0' },
  ],
};

export function loadWorldSchema(): WorldQuestSchema {
  try {
    const raw = localStorage.getItem(STUDIO_WORLD_SCHEMA_KEY);
    if (!raw) return DEFAULT_WORLD_SCHEMA;
    const parsed = JSON.parse(raw) as WorldQuestSchema;
    if (Array.isArray(parsed.quests) && Array.isArray(parsed.rooms)) {
      const affinity = {
        ...DEFAULT_WORLD_CHARACTER_AFFINITY,
        ...(parsed.characterAffinity ?? {}),
      };
      const history: Record<string, AffinityHistoryPoint[]> = {};
      const nowStr = new Date().toLocaleTimeString('id-ID', { hour12: false });
      const nowMs = Date.now();
      Object.keys(affinity).forEach((charId) => {
        const existing = parsed.characterAffinityHistory?.[charId];
        if (Array.isArray(existing) && existing.length > 0) {
          history[charId] = existing.slice(0, 24);
        } else {
          history[charId] = [
            {
              timestamp: nowStr,
              recordedAtMs: nowMs,
              score: affinity[charId],
              source: 'default',
            },
          ];
        }
      });
      return {
        ...parsed,
        characterAffinity: affinity,
        characterAffinityHistory: history,
      };
    }
  } catch {
    // fallback to default
  }
  return DEFAULT_WORLD_SCHEMA;
}

export function saveWorldSchema(schema: WorldQuestSchema): void {
  try {
    localStorage.setItem(STUDIO_WORLD_SCHEMA_KEY, JSON.stringify(schema));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSaveDaoSchema(): SaveDaoSchema {
  try {
    const raw = localStorage.getItem(STUDIO_SAVE_SCHEMA_KEY);
    if (!raw) return DEFAULT_SAVE_SCHEMA;
    const parsed = JSON.parse(raw) as SaveDaoSchema;
    if (Array.isArray(parsed.stats) && Array.isArray(parsed.flags) && Array.isArray(parsed.inventoryItems)) {
      return parsed;
    }
  } catch {
    // fallback
  }
  return DEFAULT_SAVE_SCHEMA;
}

export function saveSaveDaoSchema(schema: SaveDaoSchema): void {
  try {
    localStorage.setItem(STUDIO_SAVE_SCHEMA_KEY, JSON.stringify(schema));
  } catch {
    // ignore
  }
}

export function loadLiveSaveSlot(): LiveGameSaveSlot | null {
  try {
    const raw = localStorage.getItem(STUDIO_LIVE_SAVE_SLOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveGameSaveSlot;
    if (parsed && typeof parsed.playerX === 'number' && Array.isArray(parsed.completedQuests)) {
      return parsed;
    }
  } catch {
    // corrupted JSON
  }
  return null;
}

export function saveLiveSaveSlot(slot: LiveGameSaveSlot): void {
  try {
    localStorage.setItem(STUDIO_LIVE_SAVE_SLOT_KEY, JSON.stringify(slot));
  } catch {
    // ignore
  }
}

export function clearLiveSaveSlot(): void {
  try {
    localStorage.removeItem(STUDIO_LIVE_SAVE_SLOT_KEY);
  } catch {
    // ignore
  }
}

export type CameraFollowMode = 'deadzone_lerp' | 'look_ahead' | 'lock_on';
export type ShaderMode = 'normal' | 'night_vision' | 'thermal' | 'crt_vignette';
export type DeviceTier = 'entry' | 'mid' | 'flagship';
export type LocaleCode = 'id' | 'en';

export interface StudioModulePrefs {
  cameraEnabled: boolean;
  cameraMode: CameraFollowMode;
  deadzoneW: number;
  deadzoneH: number;
  cameraLerp: number;
  vfxEnabled: boolean;
  shaderEnabled: boolean;
  shaderMode: ShaderMode;
  schedulingEnabled: boolean;
  timeMinutes: number;
  autoTimeCycle: boolean;
  cameraShakeEnabled: boolean;
  hapticsEnabled: boolean;
  masterVolume: number;
  sfxVolume: number;
  muted: boolean;
  joystickEnabled: boolean;
  locale: LocaleCode;
  deviceTier: DeviceTier;
  skipIntroCutscene: boolean;
  updatedAt: string;
}

export const STUDIO_MODULE_PREFS_KEY = 'flame_studio_module_prefs_dao_v1';

export const DEFAULT_STUDIO_MODULE_PREFS: StudioModulePrefs = {
  cameraEnabled: true,
  cameraMode: 'deadzone_lerp',
  deadzoneW: 96,
  deadzoneH: 60,
  cameraLerp: 0.14,
  vfxEnabled: true,
  shaderEnabled: true,
  shaderMode: 'normal',
  schedulingEnabled: true,
  timeMinutes: 23 * 60 + 15,
  autoTimeCycle: false,
  cameraShakeEnabled: true,
  hapticsEnabled: true,
  masterVolume: 0.8,
  sfxVolume: 0.75,
  muted: false,
  joystickEnabled: true,
  locale: 'id',
  deviceTier: 'mid',
  skipIntroCutscene: false,
  updatedAt: 'Default Studio',
};

export function loadStudioModulePrefs(): StudioModulePrefs {
  try {
    const raw = localStorage.getItem(STUDIO_MODULE_PREFS_KEY);
    if (!raw) return DEFAULT_STUDIO_MODULE_PREFS;
    const parsed = JSON.parse(raw) as Partial<StudioModulePrefs>;
    return { ...DEFAULT_STUDIO_MODULE_PREFS, ...parsed };
  } catch {
    return DEFAULT_STUDIO_MODULE_PREFS;
  }
}

export function saveStudioModulePrefs(prefs: StudioModulePrefs): StudioModulePrefs {
  const stamped: StudioModulePrefs = {
    ...prefs,
    updatedAt: new Date().toLocaleTimeString('id-ID', { hour12: false }),
  };
  try {
    localStorage.setItem(STUDIO_MODULE_PREFS_KEY, JSON.stringify(stamped));
  } catch {
    // ignore storage errors
  }
  return stamped;
}

export function resetStudioModulePrefs(): StudioModulePrefs {
  const reset = {
    ...DEFAULT_STUDIO_MODULE_PREFS,
    updatedAt: new Date().toLocaleTimeString('id-ID', { hour12: false }),
  };
  try {
    localStorage.setItem(STUDIO_MODULE_PREFS_KEY, JSON.stringify(reset));
  } catch {
    // ignore
  }
  return reset;
}

export interface AgentSkillsState {
  silentStep: number; // 0..3
  fastHacker: number; // 0..3
  wideScanner: number; // 0..3
}

export interface CraftedGadgetsState {
  empExtra: number;
  decoyCharges: number;
  smokeCharges: number;
}

export interface SpeedrunRecord {
  id: string;
  chapterId: 'chapter_1' | 'chapter_2' | 'daily_challenge';
  chapterLabel: string;
  timeSec: number;
  score: number;
  ghostClear: boolean;
  rank: 'S' | 'A' | 'B';
  recordedAt: string;
}

export interface AgentProgressionDao {
  intelScrap: number;
  unlockedChapters: number;
  skills: AgentSkillsState;
  craftedGadgets: CraftedGadgetsState;
  speedrunRecords: SpeedrunRecord[];
  dailyCompletedDates: string[];
}

export const AGENT_PROGRESSION_DAO_KEY = 'flame_agent_progression_dao_v1';

export const DEFAULT_AGENT_PROGRESSION: AgentProgressionDao = {
  intelScrap: 45,
  unlockedChapters: 1,
  skills: {
    silentStep: 0,
    fastHacker: 0,
    wideScanner: 0,
  },
  craftedGadgets: {
    empExtra: 0,
    decoyCharges: 1,
    smokeCharges: 1,
  },
  speedrunRecords: [],
  dailyCompletedDates: [],
};

export function loadAgentProgressionDao(): AgentProgressionDao {
  try {
    const raw = localStorage.getItem(AGENT_PROGRESSION_DAO_KEY);
    if (!raw) return DEFAULT_AGENT_PROGRESSION;
    const parsed = JSON.parse(raw) as Partial<AgentProgressionDao>;
    return {
      ...DEFAULT_AGENT_PROGRESSION,
      ...parsed,
      skills: { ...DEFAULT_AGENT_PROGRESSION.skills, ...(parsed.skills ?? {}) },
      craftedGadgets: {
        ...DEFAULT_AGENT_PROGRESSION.craftedGadgets,
        ...(parsed.craftedGadgets ?? {}),
      },
      speedrunRecords: Array.isArray(parsed.speedrunRecords) ? parsed.speedrunRecords : [],
      dailyCompletedDates: Array.isArray(parsed.dailyCompletedDates)
        ? parsed.dailyCompletedDates
        : [],
    };
  } catch {
    return DEFAULT_AGENT_PROGRESSION;
  }
}

export function saveAgentProgressionDao(prog: AgentProgressionDao): void {
  try {
    localStorage.setItem(AGENT_PROGRESSION_DAO_KEY, JSON.stringify(prog));
  } catch {
    // ignore
  }
}

export interface DailyChallengeConfig {
  dateKey: string;
  titleId: string;
  titleEn: string;
  descId: string;
  descEn: string;
  modifier: 'blackout_night' | 'overclocked_patrol' | 'zero_emp';
  scoreBonus: number;
}

const DAILY_MODIFIERS: Omit<DailyChallengeConfig, 'dateKey'>[] = [
  {
    titleId: 'Malam Pemadaman Total',
    titleEn: 'Blackout Night Protocol',
    descId: 'Pukul 02:00 gelap pekat · Jarak pandang berkurang namun deteksi alarm lebih cepat.',
    descEn: '02:00 pitch dark · Reduced cone range with faster alarm buildup.',
    modifier: 'blackout_night',
    scoreBonus: 400,
  },
  {
    titleId: 'Patroli Overclocked',
    titleEn: 'Overclocked Patrols',
    descId: 'Satpam bergerak 25% lebih cepat · Bonus skor +500 saat ekstraksi.',
    descEn: 'Guards patrol 25% faster · +500 bonus points on extraction.',
    modifier: 'overclocked_patrol',
    scoreBonus: 500,
  },
  {
    titleId: 'Operasi Tanpa EMP',
    titleEn: 'Zero-EMP Infiltration',
    descId: 'Muatan EMP dinonaktifkan · Gunakan Decoy, Smoke & Lockpick untuk menyusup.',
    descEn: 'EMP disabled · Rely on Decoy, Smoke & Lockpick.',
    modifier: 'zero_emp',
    scoreBonus: 650,
  },
];

export function getDailyChallengeForToday(): DailyChallengeConfig {
  const now = new Date();
  const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) % 997;
  }
  const chosen = DAILY_MODIFIERS[hash % DAILY_MODIFIERS.length];
  return { dateKey, ...chosen };
}

export const CHAPTER_2_WORLD_SCHEMA: WorldQuestSchema = {
  rooms: [
    { id: 'ch2_airlock', name: 'Airlock Sektor Inti', x: 20, y: 20, width: 540, height: 380, accent: '#38bdf8' },
    { id: 'ch2_drone_bay', name: 'Hanggar Boss Drone', x: 580, y: 20, width: 640, height: 380, accent: '#f43f5e' },
    { id: 'ch2_core_vault', name: 'Brankas Data Pusat', x: 580, y: 420, width: 640, height: 380, accent: '#fbbf24' },
    { id: 'ch2_evac', name: 'Dek Evakuasi Bawah', x: 20, y: 420, width: 540, height: 380, accent: '#34d399' },
  ],
  connections: [
    {
      id: 'ch2_conn_1',
      fromRoomId: 'ch2_airlock',
      toRoomId: 'ch2_drone_bay',
      doorLabel: 'Gerbang Hanggar',
      requiredFlag: '',
    },
    {
      id: 'ch2_conn_2',
      fromRoomId: 'ch2_drone_bay',
      toRoomId: 'ch2_core_vault',
      doorLabel: 'Pintu Brankas Inti',
      requiredFlag: 'has_lvl2_keycard',
    },
    {
      id: 'ch2_conn_3',
      fromRoomId: 'ch2_airlock',
      toRoomId: 'ch2_evac',
      doorLabel: 'Lorong Evakuasi',
      requiredFlag: 'server_decrypted',
    },
  ],
  quests: [
    {
      id: 'q_infiltrate',
      title: 'Masuki Airlock Sektor Inti',
      roomId: 'ch2_airlock',
      type: 'EvadePatrol',
      x: 40,
      y: 90,
      prerequisiteIds: [],
      rewardFlag: 'entered_facility',
      npcTrigger: {
        npcId: 'rina_leader',
        targetState: 'Ally',
        dialogueHint: 'Rina memperingatkan patroli Boss Drone Sentinel-X di Hanggar!',
      },
    },
    {
      id: 'q_keycard',
      title: 'Ambil Override Key & Lumpuhkan Boss Drone',
      roomId: 'ch2_drone_bay',
      type: 'Keycard',
      x: 205,
      y: 42,
      prerequisiteIds: ['q_infiltrate'],
      rewardFlag: 'has_lvl2_keycard',
      npcTrigger: {
        npcId: 'guard_roni',
        targetState: 'Alert',
        dialogueHint: 'Boss Drone Sentinel-X meningkatkan rotasi laser!',
      },
    },
    {
      id: 'q_photo',
      title: 'Foto Skema Reaktor Sentinel-X',
      roomId: 'ch2_core_vault',
      type: 'PhotoEvidence',
      x: 205,
      y: 165,
      prerequisiteIds: ['q_infiltrate'],
      rewardFlag: 'evidence_photographed',
      npcTrigger: {
        npcId: 'bima_archivist',
        targetState: 'Ally',
        dialogueHint: 'Bima menganalisis frekuensi perisai Boss Drone.',
      },
    },
    {
      id: 'q_hack',
      title: 'Dekripsi Mainframe Brankas Pusat',
      roomId: 'ch2_core_vault',
      type: 'HackTerminal',
      x: 375,
      y: 105,
      prerequisiteIds: ['q_keycard'],
      rewardFlag: 'server_decrypted',
      npcTrigger: {
        npcId: 'guard_roni',
        targetState: 'Alert',
        dialogueHint: 'Protokol evakuasi darurat aktif!',
      },
    },
    {
      id: 'q_extract',
      title: 'Ekstraksi di Dek Evakuasi Bawah',
      roomId: 'ch2_evac',
      type: 'ReachExit',
      x: 535,
      y: 105,
      prerequisiteIds: ['q_hack', 'q_photo'],
      rewardFlag: 'mission_complete',
      npcTrigger: {
        npcId: 'rina_leader',
        targetState: 'Idle',
        dialogueHint: 'Chapter 2 tuntas! Sentinel-X berhasil dilumpuhkan.',
      },
    },
  ],
  npcInitialStates: {
    rina_leader: 'Ally',
    bima_archivist: 'Idle',
    guard_roni: 'Patrol',
  },
  characterAffinity: { ...DEFAULT_WORLD_CHARACTER_AFFINITY },
};

export type RomanceCharacterId =
  | 'rina_romance'
  | 'nadia_cafe'
  | 'kaito_music'
  | 'yuna_pixel'
  | 'kaede_lit';
export type RomanceGiftId = 'matcha_latte' | 'classic_novel' | 'sakura_bouquet' | 'instax_film';

export interface RomanceScheduleSlot {
  roomId: string;
  x: number;
  y: number;
  activity: string;
}

export interface RomanceCharacterDef {
  id: RomanceCharacterId;
  name: string;
  role: string;
  color: string;
  hairColor: string;
  eyeColor: string;
  outfitColor: string;
  favoriteGift: RomanceGiftId;
  schedule: {
    morning: RomanceScheduleSlot;   // 07:00 - 11:59
    afternoon: RomanceScheduleSlot; // 12:00 - 16:59
    evening: RomanceScheduleSlot;   // 17:00 - 20:59
    night: RomanceScheduleSlot;     // 21:00 - 06:59
  };
  endingTitle: string;
  endingQuote: string;
}

export const ROMANCE_GIFTS: {
  id: RomanceGiftId;
  name: string;
  cost: number;
  desc: string;
}[] = [
  { id: 'matcha_latte', name: 'Matcha Latte', cost: 20, desc: 'Minuman hangat favorit di Kafe Senja' },
  { id: 'classic_novel', name: 'Novel Klasik', cost: 25, desc: 'Buku sastra edisi terbatas Perpustakaan' },
  { id: 'sakura_bouquet', name: 'Buket Sakura', cost: 30, desc: 'Rangkaian bunga taman musim semi' },
  { id: 'instax_film', name: 'Film Instax', cost: 22, desc: 'Kertas foto kenangan instan' },
];

export const ROMANCE_CHARACTERS: RomanceCharacterDef[] = [
  {
    id: 'yuna_pixel',
    name: 'Yuna',
    role: 'Tetangga Asrama & Kurir Kampus',
    color: '#fb7185',
    hairColor: '#dc2626',
    eyeColor: '#eab308',
    outfitColor: '#272030',
    favoriteGift: 'sakura_bouquet',
    schedule: {
      morning: { roomId: 'campus_dorm', x: 255, y: 185, activity: 'Mengantarkan paket pagi ke kamarmu' },
      afternoon: { roomId: 'campus_cafe', x: 930, y: 170, activity: 'Membantu di konter Kafe Senja' },
      evening: { roomId: 'campus_park', x: 560, y: 170, activity: 'Jalan sore melewati gerbang sakura' },
      night: { roomId: 'campus_dorm', x: 265, y: 240, activity: 'Mengobrol santai di kamar apartemen' },
    },
    endingTitle: 'Senja di Jendela Apartemen Bersama Yuna',
    endingQuote: 'Awalnya aku cuma mengantar paket salah alamat, tapi sekarang aku ingin selalu pulang ke ruangan ini bersamamu.',
  },
  {
    id: 'kaede_lit',
    name: 'Kaede',
    role: 'Mahasiswi Sastra Klasik',
    color: '#a78bfa',
    hairColor: '#854d27',
    eyeColor: '#38bdf8',
    outfitColor: '#1e3a5f',
    favoriteGift: 'classic_novel',
    schedule: {
      morning: { roomId: 'campus_library', x: 810, y: 540, activity: 'Membaca The Brothers Karamazov' },
      afternoon: { roomId: 'campus_dorm', x: 230, y: 245, activity: 'Bertamu membahas novel bersama Yuna' },
      evening: { roomId: 'campus_library', x: 960, y: 615, activity: 'Menulis esai di sudut baca tenang' },
      night: { roomId: 'campus_observatory', x: 350, y: 550, activity: 'Mengutip sastra di bawah langit malam' },
    },
    endingTitle: 'Halaman Terakhir Bersama Kaede',
    endingQuote: 'Di antara halaman-halaman tebal karya klasik, bab paling indah ternyata adalah percakapan jujur kita berdua.',
  },
  {
    id: 'rina_romance',
    name: 'Rina',
    role: 'Ketua Klub Fotografi',
    color: '#f472b6',
    hairColor: '#6d28d9',
    eyeColor: '#f43f5e',
    outfitColor: '#1e293b',
    favoriteGift: 'instax_film',
    schedule: {
      morning: { roomId: 'campus_park', x: 525, y: 130, activity: 'Memotret bunga sakura pagi' },
      afternoon: { roomId: 'campus_library', x: 1030, y: 540, activity: 'Menyusun album kliping klub' },
      evening: { roomId: 'campus_cafe', x: 900, y: 260, activity: 'Menikmati senja sambil review foto' },
      night: { roomId: 'campus_observatory', x: 240, y: 545, activity: 'Menunggu di Atap Observatorium' },
    },
    endingTitle: 'Lensa Senja Bersama Rina',
    endingQuote: 'Di antara ribuan jepretan kamera malam ini, potret kita berdua adalah bingkai terbaik yang pernah kuabadikan.',
  },
  {
    id: 'nadia_cafe',
    name: 'Nadia',
    role: 'Barista & Peracik Kafe Senja',
    color: '#fbbf24',
    hairColor: '#d97706',
    eyeColor: '#10b981',
    outfitColor: '#14532d',
    favoriteGift: 'matcha_latte',
    schedule: {
      morning: { roomId: 'campus_cafe', x: 980, y: 140, activity: 'Menyiapkan racikan kopi pagi' },
      afternoon: { roomId: 'campus_park', x: 640, y: 185, activity: 'Membaca puisi di bangku taman' },
      evening: { roomId: 'campus_cafe', x: 1020, y: 290, activity: 'Shift sore spesial Kafe Senja' },
      night: { roomId: 'campus_observatory', x: 430, y: 630, activity: 'Menatap lampu kota dari Atap' },
    },
    endingTitle: 'Aroma Matcha di Bawah Bintang',
    endingQuote: 'Setiap cangkir yang kuracik selalu punya cerita, tapi malam ini cerita favoritku dimulai bersamamu.',
  },
  {
    id: 'kaito_music',
    name: 'Kaito',
    role: 'Komposer & Pengamat Bintang',
    color: '#38bdf8',
    hairColor: '#1d4ed8',
    eyeColor: '#67e8f9',
    outfitColor: '#0f172a',
    favoriteGift: 'classic_novel',
    schedule: {
      morning: { roomId: 'campus_library', x: 710, y: 670, activity: 'Mencari partitur klasik tua' },
      afternoon: { roomId: 'campus_cafe', x: 890, y: 280, activity: 'Menulis melodi di pojok kafe' },
      evening: { roomId: 'campus_park', x: 560, y: 290, activity: 'Bermain gitar akustik di taman' },
      night: { roomId: 'campus_observatory', x: 165, y: 690, activity: 'Menyetel teleskop rasi bintang' },
    },
    endingTitle: 'Simfoni Langit Observatorium',
    endingQuote: 'Nada terakhir lagu ini baru terasa lengkap saat kau duduk mendengarkannya di sisiku.',
  },
];

export interface InteractionHistoryEntry {
  id: string;
  dayCount: number;
  dayLabel: string;
  slotKey: 'morning' | 'afternoon' | 'evening' | 'night';
  characterId: RomanceCharacterId;
  characterName: string;
  actionLabel: string;
  affectionDelta: number;
  resultingAffection: number;
  timestamp: string;
  entryType?: 'dialogue_choice' | 'gift' | 'minigame' | 'event';
  dialoguePrompt?: string;
  choiceLabel?: string;
  roomId?: string;
  branchFlag?: string;
}

export type DailySupplyId =
  | 'battery_pack'
  | 'energy_drink'
  | 'gourmet_bento'
  | 'stealth_charm';

export interface DailySupplyDef {
  id: DailySupplyId;
  name: string;
  costCoins: number;
  description: string;
  effectSummary: string;
}

export interface CharacterAccessoryDef {
  id: string;
  name: string;
  costCoins: number;
  slotLabel: string;
  description: string;
  statBonus: {
    intelligence?: number;
    dexterity?: number;
    charm?: number;
    suspicionReductionPct?: number;
  };
}

export type VipContractTierId = 'starter' | 'silver' | 'gold' | 'platinum';

export type WeatherCondition = 'clear' | 'rain' | 'fog';

export type AliasIdentityId = 'casual_student' | 'stealth_operative' | 'formal_rep';

export interface CampusGazetteEntry {
  id: string;
  dayCount: number;
  timestamp: string;
  category: 'heist' | 'blunder' | 'romance' | 'event';
  headline: string;
  summary: string;
  impactLabel: string;
}

export interface VipContractTierDef {
  id: VipContractTierId;
  tierNumber: number;
  name: string;
  dailyCoinBonus: number;
  weeklyRentBase: number;
  campusTubeBonusPct: number;
  minReputation: number;
  activationCost: number;
  extraMemorySlots: number;
  autoGraceBonus: number;
  perksSummary: string;
}

export const VIP_CONTRACT_TIERS: VipContractTierDef[] = [
  {
    id: 'starter',
    tierNumber: 1,
    name: 'Kontrak Perintis',
    dailyCoinBonus: 10,
    weeklyRentBase: 220,
    campusTubeBonusPct: 0,
    minReputation: 0,
    activationCost: 0,
    extraMemorySlots: 0,
    autoGraceBonus: 0,
    perksSummary: 'Sewa standar kampus + bonus harian ¢10.',
  },
  {
    id: 'silver',
    tierNumber: 2,
    name: 'VIP Perak',
    dailyCoinBonus: 30,
    weeklyRentBase: 270,
    campusTubeBonusPct: 8,
    minReputation: 25,
    activationCost: 85,
    extraMemorySlots: 0,
    autoGraceBonus: 0,
    perksSummary: '+¢30/hari & +8% payout unggahan CampusTube.',
  },
  {
    id: 'gold',
    tierNumber: 3,
    name: 'VIP Emas',
    dailyCoinBonus: 65,
    weeklyRentBase: 340,
    campusTubeBonusPct: 16,
    minReputation: 50,
    activationCost: 160,
    extraMemorySlots: 1,
    autoGraceBonus: 0,
    perksSummary: '+¢65/hari, +16% CampusTube & +1 slot memori DSLR.',
  },
  {
    id: 'platinum',
    tierNumber: 4,
    name: 'VIP Platinum',
    dailyCoinBonus: 115,
    weeklyRentBase: 430,
    campusTubeBonusPct: 28,
    minReputation: 75,
    activationCost: 260,
    extraMemorySlots: 2,
    autoGraceBonus: 1,
    perksSummary: '+¢115/hari, +28% CampusTube, +2 memori & 1 hari tenggang otomatis.',
  },
];

export interface NightRumorStaminaStakeOption {
  id: string;
  label: string;
  staminaCost: number;
  statFocus: 'charm' | 'intelligence';
  baseChancePct: number;
  successText: string;
  failText: string;
  bonusCoins: number;
  bonusReputation: number;
}

export interface NightRumorPatrolModifier {
  speedMult: number;
  blindSpotBonusDeg: number;
  label: string;
}

export interface NightRumorDef {
  id: string;
  title: string;
  targetRoomId: string;
  targetRoomLabel: string;
  description: string;
  viewMultiplier: number;
  reputationMin: number;
  patrolModifier: NightRumorPatrolModifier;
  staminaStakeOptions: NightRumorStaminaStakeOption[];
}

export const NIGHT_RUMORS_CATALOG: NightRumorDef[] = [
  {
    id: 'rumor_yuna_package',
    title: 'Rumor Paket Rahasia Kamar Yuna',
    targetRoomId: 'infil_yuna_room',
    targetRoomLabel: 'Kamar Yuna (Apartemen Barat)',
    description: 'Penghuni membicarakan paket misterius di Kamar Yuna—nilai foto rahasia melonjak malam ini.',
    viewMultiplier: 1.35,
    reputationMin: 0,
    patrolModifier: {
      speedMult: 0.72,
      blindSpotBonusDeg: 24,
      label: 'Penghuni Terkecoh · Kecepatan Patroli -28% & Titik Buta +24°',
    },
    staminaStakeOptions: [
      {
        id: 'stake_charm_gossip',
        label: 'Taruhan Stamina -14⚡ · Pancing Gosip Tetangga (Charm)',
        staminaCost: 14,
        statFocus: 'charm',
        baseChancePct: 58,
        successText: 'Tetangga kamar membocorkan jam keluar Yuna! Patroli kamar melambat malam ini.',
        failText: 'Tetangga curiga, tapi kamu tetap mencatat pola lampu lorong (+1 Charm).',
        bonusCoins: 18,
        bonusReputation: 3,
      },
      {
        id: 'stake_int_cctv',
        label: 'Taruhan Stamina -20⚡ · Analisis Jadwal Kurir (Intelligence)',
        staminaCost: 20,
        statFocus: 'intelligence',
        baseChancePct: 52,
        successText: 'Log pengiriman terbaca! Titik buta kamera kamar Yuna melebar & nilai scoop naik.',
        failText: 'Catatan resi terpotong sebagian, namun kamu paham rute koridor (+1 Intelligence).',
        bonusCoins: 24,
        bonusReputation: 4,
      },
    ],
  },
  {
    id: 'rumor_rina_scrapbook',
    title: 'Gosip Kliping Rahasia Asrama Putri',
    targetRoomId: 'infil_rina_room',
    targetRoomLabel: 'Kamar Rina (Asrama Putri Lt. 2)',
    description: 'Satpam asrama sering lengah saat hujan deras—rekam album rahasia Rina tanpa ketahuan!',
    viewMultiplier: 1.45,
    reputationMin: 15,
    patrolModifier: {
      speedMult: 0.68,
      blindSpotBonusDeg: 28,
      label: 'Satpam Lengah · Kecepatan Patroli -32% & Titik Buta +28°',
    },
    staminaStakeOptions: [
      {
        id: 'stake_charm_guard',
        label: 'Taruhan Stamina -16⚡ · Alihkan Obrolan Satpam (Charm)',
        staminaCost: 16,
        statFocus: 'charm',
        baseChancePct: 54,
        successText: 'Satpam asrama asyik bercerita dan lalai mengawasi sayap kamar Rina!',
        failText: 'Satpam buru-buru kembali berjaga, namun gerak-gerikmu tetap rapi (+1 Charm).',
        bonusCoins: 24,
        bonusReputation: 4,
      },
      {
        id: 'stake_int_blindspot',
        label: 'Taruhan Stamina -22⚡ · Petakan Sudut Lensa Rina (Intelligence)',
        staminaCost: 22,
        statFocus: 'intelligence',
        baseChancePct: 50,
        successText: 'Titik buta kamar Rina terpetakan sempurna untuk bidikan REC tanpa terdeteksi!',
        failText: 'Sketsa denah belum utuh, namun refleks menyusupmu bertambah (+1 Intelligence).',
        bonusCoins: 30,
        bonusReputation: 5,
      },
    ],
  },
  {
    id: 'rumor_nadia_recipe',
    title: 'Rahasia Resep Studio Kafe Senja',
    targetRoomId: 'infil_nadia_studio',
    targetRoomLabel: 'Studio Belakang Kafe Nadia',
    description: 'Pecinta kuliner CampusTube memburu foto buku resep rahasia di ruang belakang kafe.',
    viewMultiplier: 1.4,
    reputationMin: 10,
    patrolModifier: {
      speedMult: 0.74,
      blindSpotBonusDeg: 22,
      label: 'Shift Dapur Sibuk · Kecepatan Patroli -26% & Titik Buta +22°',
    },
    staminaStakeOptions: [
      {
        id: 'stake_charm_barista',
        label: 'Taruhan Stamina -14⚡ · Ajak Diskusi Racikan Kopi (Charm)',
        staminaCost: 14,
        statFocus: 'charm',
        baseChancePct: 56,
        successText: 'Nadia meninggalkan meja studio belakang lebih lama untuk meracik pesanan!',
        failText: 'Obrolan singkat berakhir, namun kamu mendapat inspirasi kafe (+1 Charm).',
        bonusCoins: 20,
        bonusReputation: 3,
      },
      {
        id: 'stake_int_inventory',
        label: 'Taruhan Stamina -19⚡ · Lacak Rak Buku Resep (Intelligence)',
        staminaCost: 19,
        statFocus: 'intelligence',
        baseChancePct: 53,
        successText: 'Lokasi buku resep rahasia & celah ventilasi studio berhasil dipastikan!',
        failText: 'Hanya mendapat petunjuk kode loker dapur (+1 Intelligence).',
        bonusCoins: 26,
        bonusReputation: 4,
      },
    ],
  },
  {
    id: 'rumor_kaede_manuscript',
    title: 'Bisikan Manuskrip Terlarang Kaede',
    targetRoomId: 'infil_kaede_study',
    targetRoomLabel: 'Ruang Sastra Kaede (Perpus Malam)',
    description: 'Mahasiswa membicarakan naskah rahasia di ruang sastra yang hanya bisa dibobol fotografer andal.',
    viewMultiplier: 1.45,
    reputationMin: 20,
    patrolModifier: {
      speedMult: 0.7,
      blindSpotBonusDeg: 26,
      label: 'Lampu Perpus Redup · Patroli -30% & Titik Buta +26°',
    },
    staminaStakeOptions: [
      {
        id: 'stake_int_catalog',
        label: 'Taruhan Stamina -18⚡ · Retas Indeks Arsip Malam (Intelligence)',
        staminaCost: 18,
        statFocus: 'intelligence',
        baseChancePct: 52,
        successText: 'Kamu menemukan jadwal pemadaman lorong sastra & posisi manuskrip Kaede!',
        failText: 'Katalog lama terkunci, tapi kecepatan analisismu meningkat (+1 Intelligence).',
        bonusCoins: 28,
        bonusReputation: 4,
      },
      {
        id: 'stake_charm_librarian',
        label: 'Taruhan Stamina -15⚡ · Bujuk Pustakawan Malam (Charm)',
        staminaCost: 15,
        statFocus: 'charm',
        baseChancePct: 55,
        successText: 'Pustakawan memberi izin akses malam dan mengendurkan patroli lorong!',
        failText: 'Pustakawan menolak ramah, tetapi tidak menaruh curiga (+1 Charm).',
        bonusCoins: 22,
        bonusReputation: 4,
      },
    ],
  },
  {
    id: 'rumor_kaito_observatory',
    title: 'Rumor Demo Rahasia Loteng Kaito',
    targetRoomId: 'infil_kaito_loft',
    targetRoomLabel: 'Loteng Musik & Atap Kaito',
    description: 'Penonton CampusTube mencari rekaman demo eksklusif Kaito dan teleskop atap saat pemadaman.',
    viewMultiplier: 1.55,
    reputationMin: 30,
    patrolModifier: {
      speedMult: 0.65,
      blindSpotBonusDeg: 30,
      label: 'Akustik Loteng · Patroli -35% & Titik Buta +30°',
    },
    staminaStakeOptions: [
      {
        id: 'stake_charm_acoustic',
        label: 'Taruhan Stamina -18⚡ · Puji Aransemen Akustik (Charm)',
        staminaCost: 18,
        statFocus: 'charm',
        baseChancePct: 50,
        successText: 'Kaito terhanyut menyetem gitarnya—kesempatan emas memotret dari titik buta!',
        failText: 'Kaito tersenyum singkat dan tetap waspada (+1 Charm).',
        bonusCoins: 32,
        bonusReputation: 5,
      },
      {
        id: 'stake_int_signal',
        label: 'Taruhan Stamina -24⚡ · Sinkronkan Rekaman Demo (Intelligence)',
        staminaCost: 24,
        statFocus: 'intelligence',
        baseChancePct: 48,
        successText: 'Frekuensi studio loteng & jeda patroli atap terbuka lebar untuk kamera REC!',
        failText: 'Sinyal noise mengganggu, tetapi trik penyusupanmu bertambah (+1 Intelligence).',
        bonusCoins: 36,
        bonusReputation: 6,
      },
    ],
  },
];

export interface RivalPhotographerDef {
  id: string;
  name: string;
  handle: string;
  specialty: string;
  baseViews: number;
  dailyGrowth: number;
  accentColor: string;
}

export const RIVAL_PHOTOGRAPHERS: RivalPhotographerDef[] = [
  {
    id: 'rival_sora',
    name: 'Sora Night',
    handle: '@sora_lens',
    specialty: 'Fotografer Atap & Observatorium',
    baseViews: 1200,
    dailyGrowth: 420,
    accentColor: '#38bdf8',
  },
  {
    id: 'rival_mika',
    name: 'Mika Lens',
    handle: '@mikacampus',
    specialty: 'Jurnalis Kafe & Event Kampus',
    baseViews: 2400,
    dailyGrowth: 640,
    accentColor: '#fb7185',
  },
  {
    id: 'rival_reza',
    name: 'Reza "Flash"',
    handle: '@reza_rec_pro',
    specialty: 'Juara CampusTube Musim Lalu',
    baseViews: 4200,
    dailyGrowth: 880,
    accentColor: '#f59e0b',
  },
];

export interface AngryCharacterState {
  severity: 1 | 2 | 3;
  reason: string;
  angrySinceDay: number;
}

export interface VantageSpotDef {
  id: string;
  roomId: string;
  title: string;
  clueId: string;
  x: number;
  y: number;
  coinBonus: number;
  description: string;
}

export const VANTAGE_SPOTS_CATALOG: VantageSpotDef[] = [
  {
    id: 'vs_hallway_vent',
    roomId: 'infil_hallway',
    title: 'Celah Kisi Tangga Kos',
    clueId: 'clue_yuna_delivery',
    x: 225,
    y: 92,
    coinBonus: 18,
    description: 'Titik pengintaian tersembunyi menghadap jalur patroli satpam koridor lantai 1.',
  },
  {
    id: 'vs_yuna_curtain',
    roomId: 'infil_yuna_room',
    title: 'Balik Tirai Apartemen Yuna',
    clueId: 'clue_yuna_delivery',
    x: 740,
    y: 295,
    coinBonus: 22,
    description: 'Sudut blind-spot sempurna di balik tirai untuk memotret meja paket Yuna.',
  },
  {
    id: 'vs_rina_wardrobe',
    roomId: 'infil_rina_room',
    title: 'Sela Lemari Kamar Gelap Rina',
    clueId: 'clue_rina_darkroom',
    x: 865,
    y: 295,
    coinBonus: 24,
    description: 'Melindungi kamera dari sapuan CCTV asrama putri saat membidik kliping Rina.',
  },
  {
    id: 'vs_nadia_pantry',
    roomId: 'infil_nadia_studio',
    title: 'Rak Kopi Studio Nadia',
    clueId: 'clue_nadia_safe',
    x: 325,
    y: 470,
    coinBonus: 22,
    description: 'Celah rak biji kopi tepat di belakang meja kasir & brankas resep Nadia.',
  },
  {
    id: 'vs_kaede_archive',
    roomId: 'infil_kaede_study',
    title: 'Balkon Rak Sastra Kaede',
    clueId: 'clue_kaede_manuscript',
    x: 745,
    y: 475,
    coinBonus: 28,
    description: 'Sudut tinggi di sayap utara perpustakaan untuk memantau pergerakan Kaede.',
  },
  {
    id: 'vs_kaito_speaker',
    roomId: 'infil_kaito_loft',
    title: 'Balik Speaker Panggung Kaito',
    clueId: 'clue_kaito_demo',
    x: 865,
    y: 710,
    coinBonus: 30,
    description: 'Titik senyap di dekat peralatan akustik untuk merekam demo malam Kaito.',
  },
  {
    id: 'vs_campus_park_bench',
    roomId: 'campus_park',
    title: 'Semak Bangku Taman Sakura',
    clueId: 'clue_rina_darkroom',
    x: 560,
    y: 240,
    coinBonus: 16,
    description: 'Spot foto alami mahasiswa tanpa mencolok di dekat taman kampus.',
  },
  {
    id: 'vs_campus_library_loft',
    roomId: 'campus_library',
    title: 'Sudut Baca Lantai Atas Perpus',
    clueId: 'clue_kaede_manuscript',
    x: 940,
    y: 620,
    coinBonus: 18,
    description: 'Lokasi ideal membaca catatan jadwal kampus dari kejauhan.',
  },
];

export interface HiddenCameraDevice {
  id: string;
  roomId: string;
  x: number;
  y: number;
  angleRad: number;
  fovDeg: number;
  batteryPct: number;
  active: boolean;
  capturedCount: number;
  lastCapturedDay: number;
}

export interface DiaryClueDef {
  id: string;
  charId: RomanceCharacterId;
  title: string;
  locationHint: string;
  scheduleHint: string;
  secretFact: string;
}

export const DIARY_CLUES_CATALOG: DiaryClueDef[] = [
  {
    id: 'clue_yuna_delivery',
    charId: 'yuna_pixel',
    title: 'Catatan Paket Rahasia Yuna',
    locationHint: 'Kamar Yuna (Apartemen Barat Lt. 2) · Ventilasi dari Koridor Utama',
    scheduleHint: 'Pagi di Kamar Apartemen, Malam di Koridor & Kamar Barat',
    secretFact: 'Yuna selalu meletakkan paket misteriusnya di meja timur saat lampu koridor redup.',
  },
  {
    id: 'clue_rina_darkroom',
    charId: 'rina_romance',
    title: 'Kliping Kamera Rahasia Rina',
    locationHint: 'Kamar Rina (Asrama Putri Lt. 2) · Terhubung Jembatan Barat & Ventilasi Atap',
    scheduleHint: 'Siang di Taman Kampus, Malam di Sayap Timur Asrama Putri',
    secretFact: 'Rina memasang CCTV sapuan sudut kanan; loker dan balik lemari memblokir sorotannya.',
  },
  {
    id: 'clue_nadia_safe',
    charId: 'nadia_cafe',
    title: 'Kode Brankas Resep Nadia',
    locationHint: 'Studio Belakang Kafe Nadia · Tangga Belakang atau Ventilasi Dapur',
    scheduleHint: 'Siang & Senja di Kafe Senja, Malam memeriksa brankas studio belakang',
    secretFact: 'Nadia sering membawa catatan rasa saat shift kafe malam—peluang emas saat dia membelakangi rak kopi.',
  },
  {
    id: 'clue_kaede_manuscript',
    charId: 'kaede_lit',
    title: 'Arsip Manuskrip Terlarang Kaede',
    locationHint: 'Ruang Sastra Kaede (Perpus Malam) · Akses Sayap Utara',
    scheduleHint: 'Pagi/Sore di Perpustakaan Sastra, Malam menyortir manuskrip langka',
    secretFact: 'Kamera sudut kiri atas bisa dinetralkan atau dihindari lewat jalur rak buku selatan.',
  },
  {
    id: 'clue_kaito_demo',
    charId: 'kaito_music',
    title: 'Rekaman Demo Akustik Kaito',
    locationHint: 'Loteng Musik & Menara Observatorium Kaito',
    scheduleHint: 'Senja di Kafe, Malam di Atap Observatorium & Loteng Musik',
    secretFact: 'Lagu demo Kaito paling jelas terekam dari balik speaker selatan saat ia menyetem gitar.',
  },
];

export type ClipEditHookStyle = 'documentary' | 'viral_scoop' | 'cinematic';
export type ClipEditFilter = 'night_lut' | 'raw_sharp' | 'warm_retro';

export interface RentCycleState {
  weekNumber: number;
  rentAmount: number;
  dueDayCount: number;
  totalPaidCount: number;
  graceDaysLeft: number;
  overdue: boolean;
  vipTier: VipContractTierId;
}

export interface StudentStats {
  intelligence: number;
  dexterity: number;
  charm: number;
}

export interface CameraGearState {
  lensLevel: number; // 1..4
  batteryLevel: number; // 1..4
  memoryLevel: number; // 1..4
  nightVisionLevel: number; // 0..3
  silentShutterLevel: number; // 0..3
  currentBattery: number; // 0..maxBattery
}

export interface StealthSkillTree {
  lockpickMastery: number; // 0..3
  shadowStep: number; // 0..3
  silentShutter: number; // 0..3
  quickHands: number; // 0..3
}

export interface CapturedMediaEntry {
  id: string;
  title: string;
  mediaType: 'photo' | 'video';
  roomId: string;
  targetName: string;
  qualityScore: number;
  stealthBonus: boolean;
  baseRewardCoins: number;
  estimatedViews: number;
  capturedDay: number;
  slotKey: 'morning' | 'afternoon' | 'evening' | 'night';
  uploaded: boolean;
  suspicionHeat: number; // 0..100
  exifScrubbed: boolean;
  alibiCrafted: boolean;
  blackmailResolved?: boolean;
  edited?: boolean;
  editHookStyle?: ClipEditHookStyle;
  editFilter?: ClipEditFilter;
  viralEditMultiplier?: number;
  distancePx?: number;
  angleDeltaDeg?: number;
  earnedCoins?: number;
  thumbnailDataUrl?: string;
}

export const DAILY_SUPPLY_ITEMS: DailySupplyDef[] = [
  {
    id: 'battery_pack',
    name: 'Baterai Cadangan DSLR',
    costCoins: 28,
    description: 'Mengisi ulang daya baterai kamera malam untuk misi jepretan & rekaman.',
    effectSummary: '+55% Baterai Kamera',
  },
  {
    id: 'energy_drink',
    name: 'Kopi Espresso Kaleng',
    costCoins: 24,
    description: 'Minuman cepat penambah tenaga saat jadwal kuliah dan shift padat.',
    effectSummary: '+35 Stamina',
  },
  {
    id: 'gourmet_bento',
    name: 'Bento Spesial Kampus',
    costCoins: 42,
    description: 'Bekal bergizi tinggi untuk menjaga stamina penuh dan aura percaya diri.',
    effectSummary: '+60 Stamina & +2 Charm',
  },
  {
    id: 'stealth_charm',
    name: 'Jimat Peredam Kecurigaan',
    costCoins: 38,
    description: 'Menenangkan situasi saat misi malam dan menurunkan kewaspadaan patroli.',
    effectSummary: '+20 Baterai & +1 Skill Point',
  },
];

export const CHARACTER_ACCESSORIES: CharacterAccessoryDef[] = [
  {
    id: 'acc_lens_strap',
    name: 'Tali Lensa Kulit Vintage',
    costCoins: 65,
    slotLabel: 'Kamera & Gaya',
    description: 'Memantapkan genggaman kamera dan memberi kesan fotografer profesional.',
    statBonus: { dexterity: 4, charm: 3 },
  },
  {
    id: 'acc_smart_glasses',
    name: 'Kacamata Baca Cerdas',
    costCoins: 70,
    slotLabel: 'Wajah',
    description: 'Membantu analisis kode dan catatan kuliah lebih cepat.',
    statBonus: { intelligence: 6, charm: 2 },
  },
  {
    id: 'acc_velvet_ribbon',
    name: 'Aksesori Pita Beludru',
    costCoins: 80,
    slotLabel: 'Kostum Harian',
    description: 'Meningkatkan daya tarik di Kafe Senja serta bonus penonton Portal Unggah.',
    statBonus: { charm: 7 },
  },
  {
    id: 'acc_midnight_hoodie',
    name: 'Jaket Stealth Tengah Malam',
    costCoins: 110,
    slotLabel: 'Stealth Malam',
    description: 'Mengurangi deteksi siluet saat misi malam dan menambah kelincahan.',
    statBonus: { dexterity: 5, suspicionReductionPct: 20 },
  },
];

export const STEALTH_SKILL_TREE_NODES: Array<{
  key: keyof StealthSkillTree;
  title: string;
  category: 'lockpick' | 'stealth';
  maxLevel: number;
  costSpPerLevel: number;
  costCoinsPerLevel: number;
  effectPerLevel: string;
}> = [
  {
    key: 'lockpickMastery',
    title: 'Ahli Pembobol Kunci',
    category: 'lockpick',
    maxLevel: 3,
    costSpPerLevel: 1,
    costCoinsPerLevel: 35,
    effectPerLevel: 'Memperlebar zona pin lockpick +14% & memperlambat jarum.',
  },
  {
    key: 'shadowStep',
    title: 'Langkah Bayangan',
    category: 'stealth',
    maxLevel: 3,
    costSpPerLevel: 1,
    costCoinsPerLevel: 40,
    effectPerLevel: 'Menurunkan laju meter kecurigaan patroli & CCTV sebesar 14% per level.',
  },
  {
    key: 'silentShutter',
    title: 'Rana Kamera Senyap',
    category: 'stealth',
    maxLevel: 3,
    costSpPerLevel: 1,
    costCoinsPerLevel: 35,
    effectPerLevel: 'Menghemat konsumsi baterai DSLR -15% & meredam lonjakan curiga saat memotret.',
  },
  {
    key: 'quickHands',
    title: 'Tangan Cekatan (Pickpocket)',
    category: 'lockpick',
    maxLevel: 3,
    costSpPerLevel: 1,
    costCoinsPerLevel: 45,
    effectPerLevel: 'Bonus koin +15% saat shift/mencopet kunci dan bonus zona mini-game dapur.',
  },
];

export interface RomanceProgressDao {
  playerName: string;
  nameConfirmed: boolean;
  dayCount: number;
  stamina: number;
  allowanceCoins: number;
  autoSkip: boolean;
  affectionMap: Record<RomanceCharacterId, number>;
  giftsInventory: Record<RomanceGiftId, number>;
  unlockedEndings: RomanceCharacterId[];
  unlockedAffectionEvents: string[];
  completedDateQuests: string[];
  branchFlags: Record<string, boolean | string>;
  interactionHistory: InteractionHistoryEntry[];
  completedWeekendEvents: string[];
  rentState: RentCycleState;
  studentStats: StudentStats;
  cameraGear: CameraGearState;
  stealthSkills: StealthSkillTree;
  capturedMediaQueue: CapturedMediaEntry[];
  dailySuppliesInventory: Record<DailySupplyId, number>;
  ownedAccessories: string[];
  equippedAccessoryId: string | null;
  roomCleanliness: number;
  lastCleanedDay: number;
  skillPoints: number;
  campusReputation: number;
  activeRumorId: string;
  totalCampusTubeViews: number;
  exposureRate: number;
  alibiHeatRisk: number;
  rivalDailyScores: Record<string, number>;
  rumorPatrolOverride?: {
    rumorId: string;
    roomId: string;
    speedMult: number;
    blindSpotBonusDeg: number;
    label: string;
  } | null;
  weatherPreference: WeatherCondition;
  angryCharacters: Partial<Record<RomanceCharacterId, AngryCharacterState>>;
  jealousyMap: Record<RomanceCharacterId, number>;
  discoveredVantageIds: string[];
  hiddenCameras: HiddenCameraDevice[];
  unlockedDiaryClues: string[];
  partTimeShiftsToday: number;
  partTimeTotalShifts: number;
  onboardingState: OnboardingState;
  relationshipAffinity: RelationshipAffinityMap;
  consequenceState: ConsequenceState;
  mysteryArc: MysteryArcState;
  stealthPoints: number;
  workshopUpgrades: WorkshopUpgradeState;
  prologueCompleted: boolean;
  prologueBackground?: string;
  activeAliasId: AliasIdentityId;
  unlockedMemoryFragments: string[];
  decryptedArchiveIds: string[];
  campusGazetteLog: CampusGazetteEntry[];
  socialPressureScore: number;
  safeChoiceLockRemaining: number;
}



export type WorkshopUpgradeKey =
  | 'viewfinderDurationLv'
  | 'batteryCapacityLv'
  | 'tacticalPackLv';

export interface WorkshopUpgradeState {
  viewfinderDurationLv: number; // 0..4
  batteryCapacityLv: number; // 0..4
  tacticalPackLv: number; // 0..4
}

export interface WorkshopUpgradeDef {
  key: WorkshopUpgradeKey;
  title: string;
  subtitle: string;
  maxLevel: number;
  baseCostSp: number;
  stepCostSp: number;
  effectPerLevel: string;
}

export const WORKSHOP_UPGRADES_CATALOG: WorkshopUpgradeDef[] = [
  {
    key: 'viewfinderDurationLv',
    title: 'Stabilizer Lensa & Viewfinder',
    subtitle: 'Mode Viewfinder Slow-Mo [V]',
    maxLevel: 4,
    baseCostSp: 20,
    stepCostSp: 15,
    effectPerLevel: '+2.5 detik durasi Slow-Mo Viewfinder & +3 zona sweet-spot fokus.',
  },
  {
    key: 'batteryCapacityLv',
    title: 'Sel Baterai Gadget Stealth',
    subtitle: 'Kapasitas Daya DSLR & Spy Cam',
    maxLevel: 4,
    baseCostSp: 25,
    stepCostSp: 15,
    effectPerLevel: '+25% kapasitas baterai maksimal & hemat konsumsi daya jepretan.',
  },
  {
    key: 'tacticalPackLv',
    title: 'Paket Taktis Lapangan',
    subtitle: 'Muatan Awal EMP, Decoy & Smoke',
    maxLevel: 4,
    baseCostSp: 30,
    stepCostSp: 20,
    effectPerLevel: '+1 muatan ekstra gadget taktis (EMP/Decoy/Smoke) di setiap misi.',
  },
];

export interface CaseBoardLinkDef {
  id: string;
  charId: RomanceCharacterId;
  clueId: string;
  codename: string;
  motive: string;
  connectionToMystery: string;
  targetRoomId: string;
  targetRoomLabel: string;
  linkedToCharId: RomanceCharacterId;
  xPct: number;
  yPct: number;
}

export const CASE_BOARD_LINKS: CaseBoardLinkDef[] = [
  {
    id: 'link_yuna',
    charId: 'yuna_pixel',
    clueId: 'clue_yuna_delivery',
    codename: 'Titik Nol · Paket Anonim',
    motive: 'Menerima paket berisi peta kampus yang disensor & kartu akses lama di depan kamar.',
    connectionToMystery: 'Resi paket mengarah langsung ke studio fotografi milik Rina di Sayap Timur.',
    targetRoomId: 'infil_yuna_room',
    targetRoomLabel: 'Kamar Yuna (Apartemen Barat)',
    linkedToCharId: 'rina_romance',
    xPct: 16,
    yPct: 26,
  },
  {
    id: 'link_rina',
    charId: 'rina_romance',
    clueId: 'clue_rina_darkroom',
    codename: 'Lensa Pengintai Kampus',
    motive: 'Menemukan kamera tersembunyi tanpa pemilik resmi terpasang di asrama putri.',
    connectionToMystery: 'Foto kliping Rina menangkap kurir bayangan memasok komponen lewat Kafe Senja.',
    targetRoomId: 'infil_rina_room',
    targetRoomLabel: 'Kamar Rina (Asrama Putri Lt.2)',
    linkedToCharId: 'nadia_cafe',
    xPct: 50,
    yPct: 18,
  },
  {
    id: 'link_nadia',
    charId: 'nadia_cafe',
    clueId: 'clue_nadia_safe',
    codename: 'Log Transaksi Malam',
    motive: 'Mencatat tamu misterius yang membayar tunai untuk menyewa ruang belakang kafe tiap malam.',
    connectionToMystery: 'Buku catatan kafe menyebut transaksi kunci arsip tua Perpustakaan Sastra.',
    targetRoomId: 'infil_nadia_studio',
    targetRoomLabel: 'Studio Belakang Kafe Nadia',
    linkedToCharId: 'kaede_lit',
    xPct: 84,
    yPct: 28,
  },
  {
    id: 'link_kaede',
    charId: 'kaede_lit',
    clueId: 'clue_kaede_manuscript',
    codename: 'Arsip Dewan Pengawas',
    motive: 'Menyembunyikan manuskrip sejarah Dewan Pengawas Kampus yang membungkam pers mahasiswa.',
    connectionToMystery: 'Blueprint lama menunjukkan kabel pemancar utama ditarik naik ke loteng Observatorium.',
    targetRoomId: 'infil_kaede_study',
    targetRoomLabel: 'Ruang Sastra Kaede (Perpus Malam)',
    linkedToCharId: 'kaito_music',
    xPct: 30,
    yPct: 74,
  },
  {
    id: 'link_kaito',
    charId: 'kaito_music',
    clueId: 'clue_kaito_demo',
    codename: 'Pemancar Atap Observatorium',
    motive: 'Menangkap interferensi sinyal radio terenkripsi yang mengganggu mikrofon studio musiknya.',
    connectionToMystery: 'Menjadi titik temu klimaks Bab 4 untuk membongkar seluruh jaringan kamera ilegal.',
    targetRoomId: 'infil_kaito_loft',
    targetRoomLabel: 'Loteng Musik & Observatorium',
    linkedToCharId: 'yuna_pixel',
    xPct: 72,
    yPct: 74,
  },
];

export type OnboardingTier = 1 | 2 | 3;

export interface OnboardingState {
  unlockedTier: OnboardingTier;
  completedSteps: string[];
  studioUnlockAll: boolean;
}

export type AffinityIntimacyTier = 'kenalan' | 'akrab' | 'sahabat' | 'kepercayaan_penuh';

export interface CharacterAffinityEntry {
  intimacyTier: AffinityIntimacyTier;
  memoryNotes: string[];
  unlockedSecretRoutes: string[];
  totalInteractions: number;
  giftCount: number;
}

export type RelationshipAffinityMap = Record<RomanceCharacterId, CharacterAffinityEntry>;

export type EmergencyPenaltyType = 'rent_overdue' | 'heat_raid' | 'patrol_caught';

export interface ConsequenceState {
  activePenalty: EmergencyPenaltyType | null;
  lockedRooms: string[];
  lockedFeatures: string[];
  confiscatedCoins: number;
  confiscatedGadgets: number;
  recoveryObjective: string;
  triggeredDay: number;
}

export interface MysteryArcState {
  currentChapter: 1 | 2 | 3 | 4;
  cluesFound: string[];
  climaxUnlocked: boolean;
  resolvedEnding: string | null;
}

export interface MysteryChapterDef {
  chapter: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  summary: string;
  requiredClues: number;
  requiredDay: number;
  rewardCoins: number;
}

export const MYSTERY_CHAPTERS: MysteryChapterDef[] = [
  {
    chapter: 1,
    title: 'Bab 1: Paket & Bisikan Asrama',
    subtitle: 'Hari #1 · Awal Penyelidikan',
    summary: 'Paket misterius di depan kamar membuka jejak jaringan kamera rahasia di sekitar apartemen dan kampus.',
    requiredClues: 1,
    requiredDay: 1,
    rewardCoins: 35,
  },
  {
    chapter: 2,
    title: 'Bab 2: Lensa Tersembunyi & Arsip',
    subtitle: 'Hari #2 · Memori & Alibi',
    summary: 'Kliping kamera Rina dan manuskrip Kaede mengungkap keterlibatan pihak yang mengintai aktivitas mahasiswa malam hari.',
    requiredClues: 2,
    requiredDay: 2,
    rewardCoins: 55,
  },
  {
    chapter: 3,
    title: 'Bab 3: Sinyal Loteng & Konspirasi',
    subtitle: 'Hari #3 · Operasi Malam',
    summary: 'Frekuensi pemancar di Menara Observatorium menautkan semua bukti foto kamar ke satu dalang pengawas kampus.',
    requiredClues: 4,
    requiredDay: 3,
    rewardCoins: 80,
  },
  {
    chapter: 4,
    title: 'Bab 4: Malam Terakhir di Menara (Klimaks)',
    subtitle: 'Bab Klimaks · Pengungkapan Kebenaran',
    summary: 'Hadapi konfrontasi puncak di Menara Observatorium dengan dukungan sekutu yang memiliki Afinitas Sahabat atau lebih.',
    requiredClues: 5,
    requiredDay: 3,
    rewardCoins: 150,
  },
];

export const AFFINITY_TIER_LABELS: Record<AffinityIntimacyTier, { label: string; minScore: number; color: string }> = {
  kenalan: { label: 'Kenalan', minScore: 0, color: '#94a3b8' },
  akrab: { label: 'Akrab', minScore: 30, color: '#38bdf8' },
  sahabat: { label: 'Sahabat', minScore: 55, color: '#f59e0b' },
  kepercayaan_penuh: { label: 'Kepercayaan Penuh', minScore: 80, color: '#fb7185' },
};

export function computeAffinityTier(score: number): AffinityIntimacyTier {
  if (score >= 80) return 'kepercayaan_penuh';
  if (score >= 55) return 'sahabat';
  if (score >= 30) return 'akrab';
  return 'kenalan';
}

export function createDefaultRelationshipAffinity(
  affectionMap: Record<RomanceCharacterId, number>
): RelationshipAffinityMap {
  return {
    yuna_pixel: {
      intimacyTier: computeAffinityTier(affectionMap.yuna_pixel ?? 35),
      memoryNotes: ['Mengantarkan paket misterius di pagi pertama.'],
      unlockedSecretRoutes: [],
      totalInteractions: 1,
      giftCount: 0,
    },
    kaede_lit: {
      intimacyTier: computeAffinityTier(affectionMap.kaede_lit ?? 30),
      memoryNotes: ['Membahas The Brothers Karamazov di apartemen.'],
      unlockedSecretRoutes: [],
      totalInteractions: 0,
      giftCount: 0,
    },
    rina_romance: {
      intimacyTier: computeAffinityTier(affectionMap.rina_romance ?? 35),
      memoryNotes: ['Ketua klub fotografi yang mengenal teknik kamera malam.'],
      unlockedSecretRoutes: [],
      totalInteractions: 0,
      giftCount: 0,
    },
    nadia_cafe: {
      intimacyTier: computeAffinityTier(affectionMap.nadia_cafe ?? 30),
      memoryNotes: ['Barista andalan di Kafe Senja.'],
      unlockedSecretRoutes: [],
      totalInteractions: 0,
      giftCount: 0,
    },
    kaito_music: {
      intimacyTier: computeAffinityTier(affectionMap.kaito_music ?? 30),
      memoryNotes: ['Musisi yang sering berlatih di Atap Observatorium.'],
      unlockedSecretRoutes: [],
      totalInteractions: 0,
      giftCount: 0,
    },
  };
}

export const ROMANCE_PROGRESS_DAO_KEY = 'flame_romance_vn_dao_v2';

export const DEFAULT_ROMANCE_PROGRESS: RomanceProgressDao = {
  playerName: 'Nita',
  nameConfirmed: false,
  dayCount: 1,
  stamina: 100,
  allowanceCoins: 50,
  autoSkip: false,
  affectionMap: {
    yuna_pixel: 35,
    kaede_lit: 30,
    rina_romance: 35,
    nadia_cafe: 30,
    kaito_music: 30,
  },
  giftsInventory: {
    matcha_latte: 1,
    classic_novel: 1,
    sakura_bouquet: 1,
    instax_film: 1,
  },
  unlockedEndings: [],
  unlockedAffectionEvents: [],
  completedDateQuests: ['rq_arrive'],
  branchFlags: {},
  interactionHistory: [],
  completedWeekendEvents: [],
  rentState: {
    weekNumber: 1,
    rentAmount: 220,
    dueDayCount: 7,
    totalPaidCount: 0,
    graceDaysLeft: 0,
    overdue: false,
    vipTier: 'starter',
  },
  studentStats: {
    intelligence: 18,
    dexterity: 16,
    charm: 20,
  },
  cameraGear: {
    lensLevel: 1,
    batteryLevel: 1,
    memoryLevel: 1,
    nightVisionLevel: 0,
    silentShutterLevel: 0,
    currentBattery: 100,
  },
  stealthSkills: {
    lockpickMastery: 0,
    shadowStep: 0,
    silentShutter: 0,
    quickHands: 0,
  },
  capturedMediaQueue: [],
  dailySuppliesInventory: {
    battery_pack: 1,
    energy_drink: 1,
    gourmet_bento: 0,
    stealth_charm: 0,
  },
  ownedAccessories: [],
  equippedAccessoryId: null,
  roomCleanliness: 82,
  lastCleanedDay: 1,
  skillPoints: 2,
  campusReputation: 22,
  activeRumorId: 'rumor_yuna_package',
  totalCampusTubeViews: 0,
  exposureRate: 18,
  alibiHeatRisk: 0,
  rivalDailyScores: {
    rival_sora: 1200,
    rival_mika: 2400,
    rival_reza: 4200,
  },
  rumorPatrolOverride: null,
  weatherPreference: 'clear',
  angryCharacters: {},
  jealousyMap: {
    yuna_pixel: 0,
    kaede_lit: 0,
    rina_romance: 0,
    nadia_cafe: 0,
    kaito_music: 0,
  },
  discoveredVantageIds: [],
  hiddenCameras: [],
  unlockedDiaryClues: ['clue_yuna_delivery'],
  partTimeShiftsToday: 0,
  partTimeTotalShifts: 0,
  onboardingState: {
    unlockedTier: 1,
    completedSteps: ['prologue_start'],
    studioUnlockAll: false,
  },
  relationshipAffinity: createDefaultRelationshipAffinity({
    yuna_pixel: 35,
    kaede_lit: 30,
    rina_romance: 35,
    nadia_cafe: 30,
    kaito_music: 30,
  }),
  consequenceState: {
    activePenalty: null,
    lockedRooms: [],
    lockedFeatures: [],
    confiscatedCoins: 0,
    confiscatedGadgets: 0,
    recoveryObjective: '',
    triggeredDay: 0,
  },
  mysteryArc: {
    currentChapter: 1,
    cluesFound: ['clue_yuna_delivery'],
    climaxUnlocked: false,
    resolvedEnding: null,
  },
  stealthPoints: 25,
  workshopUpgrades: {
    viewfinderDurationLv: 0,
    batteryCapacityLv: 0,
    tacticalPackLv: 0,
  },
  prologueCompleted: false,
  prologueBackground: 'mysterious_photographer',
  activeAliasId: 'casual_student',
  unlockedMemoryFragments: [],
  decryptedArchiveIds: ['arch_1'],
  campusGazetteLog: [
    {
      id: 'gaz_init_1',
      dayCount: 1,
      timestamp: '08:00',
      category: 'event',
      headline: 'EDISI PERDANA: Paket Misterius & Kamera Pengawas Kampus',
      summary: 'Mahasiswa baru mulai memperhatikan kamera tanpa izin di area asrama timur.',
      impactLabel: 'Tekanan Sosial +5',
    },
  ],
  socialPressureScore: 15,
  safeChoiceLockRemaining: 0,
};

export function normalizeRomanceProgressDao(
  parsed: Partial<RomanceProgressDao>
): RomanceProgressDao {
  const batteryLv = Math.max(1, Math.min(4, Number(parsed.cameraGear?.batteryLevel ?? 1)));
  const workshopBatteryLv = Math.max(0, Math.min(4, Number(parsed.workshopUpgrades?.batteryCapacityLv ?? 0)));
  const maxBattery = 100 + (batteryLv - 1) * 35 + workshopBatteryLv * 25;

  return {
    ...DEFAULT_ROMANCE_PROGRESS,
    ...parsed,
    playerName:
      typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.trim().slice(0, 16)
        : DEFAULT_ROMANCE_PROGRESS.playerName,
    dayCount: Math.max(1, Number(parsed.dayCount) || 1),
    stamina: Math.max(0, Math.min(100, Number(parsed.stamina ?? 100))),
    allowanceCoins: Math.max(0, Number(parsed.allowanceCoins ?? 50)),
    affectionMap: { ...DEFAULT_ROMANCE_PROGRESS.affectionMap, ...(parsed.affectionMap ?? {}) },
    giftsInventory: { ...DEFAULT_ROMANCE_PROGRESS.giftsInventory, ...(parsed.giftsInventory ?? {}) },
    unlockedEndings: Array.isArray(parsed.unlockedEndings) ? parsed.unlockedEndings : [],
    unlockedAffectionEvents: Array.isArray(parsed.unlockedAffectionEvents)
      ? parsed.unlockedAffectionEvents
      : [],
    completedDateQuests: Array.isArray(parsed.completedDateQuests)
      ? parsed.completedDateQuests
      : ['rq_arrive'],
    branchFlags:
      parsed.branchFlags && typeof parsed.branchFlags === 'object' ? parsed.branchFlags : {},
    interactionHistory: Array.isArray(parsed.interactionHistory)
      ? parsed.interactionHistory.slice(0, 40)
      : [],
    completedWeekendEvents: Array.isArray(parsed.completedWeekendEvents)
      ? parsed.completedWeekendEvents
      : [],
    rentState: {
      ...DEFAULT_ROMANCE_PROGRESS.rentState,
      ...(parsed.rentState ?? {}),
      weekNumber: Math.max(1, Number(parsed.rentState?.weekNumber ?? 1)),
      rentAmount: Math.max(100, Number(parsed.rentState?.rentAmount ?? 220)),
      dueDayCount: Math.max(1, Number(parsed.rentState?.dueDayCount ?? 7)),
      totalPaidCount: Math.max(0, Number(parsed.rentState?.totalPaidCount ?? 0)),
      graceDaysLeft: Math.max(0, Number(parsed.rentState?.graceDaysLeft ?? 0)),
      overdue: Boolean(parsed.rentState?.overdue),
      vipTier: (['starter', 'silver', 'gold', 'platinum'].includes(
        String(parsed.rentState?.vipTier)
      )
        ? parsed.rentState?.vipTier
        : 'starter') as VipContractTierId,
    },
    studentStats: {
      intelligence: Math.max(0, Math.min(100, Number(parsed.studentStats?.intelligence ?? 18))),
      dexterity: Math.max(0, Math.min(100, Number(parsed.studentStats?.dexterity ?? 16))),
      charm: Math.max(0, Math.min(100, Number(parsed.studentStats?.charm ?? 20))),
    },
    cameraGear: {
      lensLevel: Math.max(1, Math.min(4, Number(parsed.cameraGear?.lensLevel ?? 1))),
      batteryLevel: batteryLv,
      memoryLevel: Math.max(1, Math.min(4, Number(parsed.cameraGear?.memoryLevel ?? 1))),
      nightVisionLevel: Math.max(0, Math.min(3, Number(parsed.cameraGear?.nightVisionLevel ?? 0))),
      silentShutterLevel: Math.max(0, Math.min(3, Number(parsed.cameraGear?.silentShutterLevel ?? 0))),
      currentBattery: Math.max(
        0,
        Math.min(maxBattery, Number(parsed.cameraGear?.currentBattery ?? maxBattery))
      ),
    },
    stealthSkills: {
      lockpickMastery: Math.max(0, Math.min(3, Number(parsed.stealthSkills?.lockpickMastery ?? 0))),
      shadowStep: Math.max(0, Math.min(3, Number(parsed.stealthSkills?.shadowStep ?? 0))),
      silentShutter: Math.max(0, Math.min(3, Number(parsed.stealthSkills?.silentShutter ?? 0))),
      quickHands: Math.max(0, Math.min(3, Number(parsed.stealthSkills?.quickHands ?? 0))),
    },
    capturedMediaQueue: Array.isArray(parsed.capturedMediaQueue)
      ? parsed.capturedMediaQueue.slice(0, 40).map((m) => ({
          ...m,
          suspicionHeat: Number(m.suspicionHeat ?? 28),
          exifScrubbed: Boolean(m.exifScrubbed),
          alibiCrafted: Boolean(m.alibiCrafted),
        }))
      : [],
    dailySuppliesInventory: {
      ...DEFAULT_ROMANCE_PROGRESS.dailySuppliesInventory,
      ...(parsed.dailySuppliesInventory ?? {}),
    },
    ownedAccessories: Array.isArray(parsed.ownedAccessories) ? parsed.ownedAccessories : [],
    equippedAccessoryId:
      typeof parsed.equippedAccessoryId === 'string' ? parsed.equippedAccessoryId : null,
    roomCleanliness: Math.max(0, Math.min(100, Number(parsed.roomCleanliness ?? 82))),
    lastCleanedDay: Math.max(1, Number(parsed.lastCleanedDay ?? 1)),
    skillPoints: Math.max(0, Number(parsed.skillPoints ?? 2)),
    campusReputation: Math.max(0, Math.min(100, Number(parsed.campusReputation ?? 22))),
    activeRumorId:
      typeof parsed.activeRumorId === 'string' && parsed.activeRumorId && parsed.activeRumorId !== 'rumor_corridor_archive'
        ? parsed.activeRumorId
        : 'rumor_yuna_package',
    totalCampusTubeViews: Math.max(0, Number(parsed.totalCampusTubeViews ?? 0)),
    exposureRate: Math.max(0, Math.min(100, Number(parsed.exposureRate ?? 18))),
    alibiHeatRisk: Math.max(0, Math.min(100, Number(parsed.alibiHeatRisk ?? 0))),
    rivalDailyScores: {
      ...DEFAULT_ROMANCE_PROGRESS.rivalDailyScores,
      ...(parsed.rivalDailyScores ?? {}),
    },
    rumorPatrolOverride: parsed.rumorPatrolOverride ?? null,
    weatherPreference: (['clear', 'rain', 'fog'].includes(String(parsed.weatherPreference))
      ? parsed.weatherPreference
      : 'clear') as WeatherCondition,
    angryCharacters:
      parsed.angryCharacters && typeof parsed.angryCharacters === 'object'
        ? parsed.angryCharacters
        : {},
    jealousyMap: {
      ...DEFAULT_ROMANCE_PROGRESS.jealousyMap,
      ...(parsed.jealousyMap ?? {}),
    },
    discoveredVantageIds: Array.isArray(parsed.discoveredVantageIds)
      ? parsed.discoveredVantageIds
      : [],
    hiddenCameras: Array.isArray(parsed.hiddenCameras) ? parsed.hiddenCameras.slice(0, 6) : [],
    unlockedDiaryClues: Array.isArray(parsed.unlockedDiaryClues)
      ? parsed.unlockedDiaryClues
      : ['clue_yuna_delivery'],
    partTimeShiftsToday: Math.max(0, Number(parsed.partTimeShiftsToday ?? 0)),
    partTimeTotalShifts: Math.max(0, Number(parsed.partTimeTotalShifts ?? 0)),
    onboardingState: {
      unlockedTier: (
        parsed.onboardingState?.unlockedTier === 3 || (Number(parsed.dayCount) || 1) >= 3
          ? 3
          : parsed.onboardingState?.unlockedTier === 2 || (Number(parsed.dayCount) || 1) >= 2
            ? 2
            : 1
      ) as OnboardingTier,
      completedSteps: Array.isArray(parsed.onboardingState?.completedSteps)
        ? parsed.onboardingState.completedSteps.slice(0, 20)
        : ['prologue_start'],
      studioUnlockAll: Boolean(parsed.onboardingState?.studioUnlockAll),
    },
    relationshipAffinity: (() => {
      const mergedAff = { ...DEFAULT_ROMANCE_PROGRESS.affectionMap, ...(parsed.affectionMap ?? {}) };
      const base = createDefaultRelationshipAffinity(mergedAff);
      const src = parsed.relationshipAffinity;
      if (!src || typeof src !== 'object') return base;
      (['yuna_pixel', 'kaede_lit', 'rina_romance', 'nadia_cafe', 'kaito_music'] as RomanceCharacterId[]).forEach((cid) => {
        const entry = src[cid];
        if (entry) {
          base[cid] = {
            intimacyTier: computeAffinityTier(mergedAff[cid] ?? 30),
            memoryNotes: Array.isArray(entry.memoryNotes) ? entry.memoryNotes.slice(0, 8) : base[cid].memoryNotes,
            unlockedSecretRoutes: Array.isArray(entry.unlockedSecretRoutes) ? entry.unlockedSecretRoutes.slice(0, 6) : [],
            totalInteractions: Math.max(0, Number(entry.totalInteractions ?? 0)),
            giftCount: Math.max(0, Number(entry.giftCount ?? 0)),
          };
        }
      });
      return base;
    })(),
    consequenceState: {
      activePenalty:
        parsed.consequenceState?.activePenalty === 'rent_overdue' ||
        parsed.consequenceState?.activePenalty === 'heat_raid' ||
        parsed.consequenceState?.activePenalty === 'patrol_caught'
          ? parsed.consequenceState.activePenalty
          : null,
      lockedRooms: Array.isArray(parsed.consequenceState?.lockedRooms)
        ? parsed.consequenceState.lockedRooms.slice(0, 10)
        : [],
      lockedFeatures: Array.isArray(parsed.consequenceState?.lockedFeatures)
        ? parsed.consequenceState.lockedFeatures.slice(0, 10)
        : [],
      confiscatedCoins: Math.max(0, Number(parsed.consequenceState?.confiscatedCoins ?? 0)),
      confiscatedGadgets: Math.max(0, Number(parsed.consequenceState?.confiscatedGadgets ?? 0)),
      recoveryObjective:
        typeof parsed.consequenceState?.recoveryObjective === 'string'
          ? parsed.consequenceState.recoveryObjective.slice(0, 180)
          : '',
      triggeredDay: Math.max(0, Number(parsed.consequenceState?.triggeredDay ?? 0)),
    },
    mysteryArc: {
      currentChapter: ([1, 2, 3, 4].includes(Number(parsed.mysteryArc?.currentChapter))
        ? Number(parsed.mysteryArc?.currentChapter)
        : 1) as 1 | 2 | 3 | 4,
      cluesFound: Array.isArray(parsed.mysteryArc?.cluesFound)
        ? parsed.mysteryArc.cluesFound.slice(0, 15)
        : ['clue_yuna_delivery'],
      climaxUnlocked: Boolean(parsed.mysteryArc?.climaxUnlocked),
      resolvedEnding:
        typeof parsed.mysteryArc?.resolvedEnding === 'string'
          ? parsed.mysteryArc.resolvedEnding
          : null,
    },
    stealthPoints: Math.max(0, Number(parsed.stealthPoints ?? 25)),
    workshopUpgrades: {
      viewfinderDurationLv: Math.max(
        0,
        Math.min(4, Number(parsed.workshopUpgrades?.viewfinderDurationLv ?? 0))
      ),
      batteryCapacityLv: workshopBatteryLv,
      tacticalPackLv: Math.max(
        0,
        Math.min(4, Number(parsed.workshopUpgrades?.tacticalPackLv ?? 0))
      ),
    },
    prologueCompleted: Boolean(parsed.prologueCompleted),
    prologueBackground:
      typeof parsed.prologueBackground === 'string' && parsed.prologueBackground.trim()
        ? parsed.prologueBackground
        : 'mysterious_photographer',
    activeAliasId: (['casual_student', 'stealth_operative', 'formal_rep'].includes(
      String(parsed.activeAliasId)
    )
      ? parsed.activeAliasId
      : 'casual_student') as AliasIdentityId,
    unlockedMemoryFragments: Array.isArray(parsed.unlockedMemoryFragments)
      ? parsed.unlockedMemoryFragments.slice(0, 20)
      : [],
    decryptedArchiveIds: Array.isArray(parsed.decryptedArchiveIds)
      ? parsed.decryptedArchiveIds.length > 0
        ? parsed.decryptedArchiveIds.slice(0, 12)
        : ['arch_1']
      : ['arch_1'],
    campusGazetteLog: Array.isArray(parsed.campusGazetteLog)
      ? parsed.campusGazetteLog.slice(0, 15)
      : DEFAULT_ROMANCE_PROGRESS.campusGazetteLog,
    socialPressureScore: Math.max(0, Math.min(100, Number(parsed.socialPressureScore ?? 15))),
    safeChoiceLockRemaining: Math.max(0, Math.min(5, Number(parsed.safeChoiceLockRemaining ?? 0))),
  };
}

export function loadRomanceProgressDao(): RomanceProgressDao {
  try {
    const raw =
      localStorage.getItem(ROMANCE_PROGRESS_DAO_KEY) ||
      localStorage.getItem('flame_romance_vn_dao_v1');
    if (!raw) return DEFAULT_ROMANCE_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<RomanceProgressDao>;
    return normalizeRomanceProgressDao(parsed);
  } catch {
    return DEFAULT_ROMANCE_PROGRESS;
  }
}

export function saveRomanceProgressDao(prog: RomanceProgressDao): void {
  try {
    localStorage.setItem(ROMANCE_PROGRESS_DAO_KEY, JSON.stringify(prog));
  } catch {
    // ignore
  }
}

export const ROMANCE_CAMPUS_SCHEMA: WorldQuestSchema = {
  rooms: [
    { id: 'campus_dorm', name: 'Kamar Apartemen', x: 20, y: 20, width: 360, height: 380, accent: '#f59e0b' },
    { id: 'campus_park', name: 'Taman Kampus', x: 400, y: 20, width: 400, height: 380, accent: '#fb7185' },
    { id: 'campus_cafe', name: 'Kafe Senja', x: 820, y: 20, width: 400, height: 380, accent: '#fbbf24' },
    { id: 'campus_library', name: 'Perpustakaan Sastra', x: 580, y: 420, width: 640, height: 380, accent: '#a78bfa' },
    { id: 'campus_observatory', name: 'Atap Observatorium', x: 20, y: 420, width: 540, height: 380, accent: '#34d399' },
  ],
  connections: [
    {
      id: 'rom_conn_0',
      fromRoomId: 'campus_dorm',
      toRoomId: 'campus_park',
      doorLabel: 'Keluar ke Taman Kampus',
      requiredFlag: '',
    },
    {
      id: 'rom_conn_1',
      fromRoomId: 'campus_park',
      toRoomId: 'campus_cafe',
      doorLabel: 'Jalan ke Kafe Senja',
      requiredFlag: '',
    },
    {
      id: 'rom_conn_2',
      fromRoomId: 'campus_cafe',
      toRoomId: 'campus_library',
      doorLabel: 'Lorong Perpustakaan',
      requiredFlag: '',
    },
    {
      id: 'rom_conn_3',
      fromRoomId: 'campus_park',
      toRoomId: 'campus_observatory',
      doorLabel: 'Tangga Atap Observatorium',
      requiredFlag: '',
    },
  ],
  quests: [
    {
      id: 'rq_arrive',
      title: 'Konfirmasi Nama & Temui Yuna di Kamar',
      roomId: 'campus_dorm',
      type: 'EvadePatrol',
      x: 40,
      y: 90,
      prerequisiteIds: [],
      rewardFlag: 'campus_entered',
      npcTrigger: {
        npcId: 'yuna_pixel',
        targetState: 'Ally',
        dialogueHint: 'Temui Yuna, Kaede, Rina, Nadia, atau Kaito sesuai jam 24 jam.',
      },
    },
    {
      id: 'rq_gift',
      title: 'Beri Hadiah Kesukaan ke Salah Satu Karakter',
      roomId: 'campus_park',
      type: 'Keycard',
      x: 445,
      y: 290,
      prerequisiteIds: ['rq_arrive'],
      rewardFlag: 'gift_given',
      npcTrigger: {
        npcId: 'nadia_cafe',
        targetState: 'Ally',
        dialogueHint: 'Afeksi meningkat +25% saat item favorit diberikan!',
      },
    },
    {
      id: 'rq_photo',
      title: 'Picu Affection Event atau Foto Kenangan [Space]',
      roomId: 'campus_library',
      type: 'PhotoEvidence',
      x: 780,
      y: 540,
      prerequisiteIds: ['rq_arrive'],
      rewardFlag: 'memory_snapped',
      npcTrigger: {
        npcId: 'kaede_lit',
        targetState: 'Ally',
        dialogueHint: 'Momen spesial tersimpan ke Album CG Romantis.',
      },
    },
    {
      id: 'rq_date',
      title: 'Menangkan Mini-Game Chat Quiz / Cafe Memory',
      roomId: 'campus_cafe',
      type: 'HackTerminal',
      x: 960,
      y: 160,
      prerequisiteIds: ['rq_arrive'],
      rewardFlag: 'date_cleared',
      npcTrigger: {
        npcId: 'kaito_music',
        targetState: 'Ally',
        dialogueHint: 'Skor mini-game dikirim langsung ke RelationshipEngine!',
      },
    },
    {
      id: 'rq_ending',
      title: 'Raih 100% Afeksi & Buka Ending CG Spesial',
      roomId: 'campus_observatory',
      type: 'ReachExit',
      x: 155,
      y: 620,
      prerequisiteIds: ['rq_date', 'rq_gift'],
      rewardFlag: 'ending_unlocked',
      npcTrigger: {
        npcId: 'rina_romance',
        targetState: 'Idle',
        dialogueHint: 'Ending CG Romantis khusus berhasil dibuka!',
      },
    },
  ],
  npcInitialStates: {
    yuna_pixel: 'Ally',
    kaede_lit: 'Idle',
    rina_romance: 'Idle',
    nadia_cafe: 'Idle',
    kaito_music: 'Idle',
  },
  characterAffinity: { ...DEFAULT_WORLD_CHARACTER_AFFINITY },
};

export interface NightInfiltrationTargetDef {
  roomId: string;
  charId: RomanceCharacterId;
  charName: string;
  roomName: string;
  locationZone: string;
  lockFlag: string;
  lockDifficulty: 1 | 2 | 3;
  targetX: number;
  targetY: number;
  charX: number;
  charY: number;
  secretLabel: string;
  mediaType: 'photo' | 'video';
  baseRewardCoins: number;
  estimatedViews: number;
  suspicionRisk: number;
  accentColor: string;
}

export const NIGHT_INFILTRATION_TARGETS: NightInfiltrationTargetDef[] = [
  {
    roomId: 'infil_yuna_room',
    charId: 'yuna_pixel',
    charName: 'Yuna',
    roomName: 'Kamar Yuna (Apartemen Sayap Barat)',
    locationZone: 'Apartemen Mahasiswa Lt. 2',
    lockFlag: 'lock_yuna',
    lockDifficulty: 1,
    targetX: 675,
    targetY: 120,
    charX: 540,
    charY: 260,
    secretLabel: 'Paket Misterius & Catatan Yuna',
    mediaType: 'photo',
    baseRewardCoins: 58,
    estimatedViews: 1650,
    suspicionRisk: 16,
    accentColor: '#fb7185',
  },
  {
    roomId: 'infil_rina_room',
    charId: 'rina_romance',
    charName: 'Rina',
    roomName: 'Kamar Rina (Asrama Putri Lt. 2)',
    locationZone: 'Sayap Timur Asrama Putri',
    lockFlag: 'lock_rina',
    lockDifficulty: 2,
    targetX: 1110,
    targetY: 120,
    charX: 980,
    charY: 255,
    secretLabel: 'Album Kliping & Kamera Rahasia Rina',
    mediaType: 'video',
    baseRewardCoins: 72,
    estimatedViews: 2250,
    suspicionRisk: 22,
    accentColor: '#f59e0b',
  },
  {
    roomId: 'infil_nadia_studio',
    charId: 'nadia_cafe',
    charName: 'Nadia',
    roomName: 'Studio Belakang Kafe Nadia',
    locationZone: 'Lantai Atas Kafe Senja',
    lockFlag: 'lock_nadia',
    lockDifficulty: 2,
    targetX: 135,
    targetY: 685,
    charX: 255,
    charY: 545,
    secretLabel: 'Buku Resep Rahasia & Brankas Kafe',
    mediaType: 'photo',
    baseRewardCoins: 68,
    estimatedViews: 1980,
    suspicionRisk: 20,
    accentColor: '#fbbf24',
  },
  {
    roomId: 'infil_kaede_study',
    charId: 'kaede_lit',
    charName: 'Kaede',
    roomName: 'Ruang Sastra Kaede (Perpus Malam)',
    locationZone: 'Sayap Utara Perpustakaan',
    lockFlag: 'lock_kaede',
    lockDifficulty: 3,
    targetX: 680,
    targetY: 690,
    charX: 535,
    charY: 550,
    secretLabel: 'Manuskrip Terlarang & Arsip Sastra',
    mediaType: 'video',
    baseRewardCoins: 84,
    estimatedViews: 2650,
    suspicionRisk: 26,
    accentColor: '#38bdf8',
  },
  {
    roomId: 'infil_kaito_loft',
    charId: 'kaito_music',
    charName: 'Kaito',
    roomName: 'Loteng Musik & Observatorium Kaito',
    locationZone: 'Menara Atap Observatorium',
    lockFlag: 'lock_kaito',
    lockDifficulty: 3,
    targetX: 1105,
    targetY: 685,
    charX: 955,
    charY: 555,
    secretLabel: 'Rekaman Demo Rahasia & Teleskop Malam',
    mediaType: 'video',
    baseRewardCoins: 92,
    estimatedViews: 3100,
    suspicionRisk: 28,
    accentColor: '#a78bfa',
  },
];

export const NIGHT_INFILTRATION_WORLD_SCHEMA: WorldQuestSchema = {
  rooms: [
    { id: 'infil_hallway', name: 'Koridor Utama & Tangga Kos', x: 20, y: 20, width: 360, height: 380, accent: '#38bdf8' },
    { id: 'infil_yuna_room', name: 'Kamar Yuna (Apartemen Barat)', x: 400, y: 20, width: 400, height: 380, accent: '#fb7185' },
    { id: 'infil_rina_room', name: 'Kamar Rina (Asrama Putri Lt.2)', x: 820, y: 20, width: 400, height: 380, accent: '#f59e0b' },
    { id: 'infil_nadia_studio', name: 'Studio Belakang Kafe Nadia', x: 20, y: 420, width: 360, height: 380, accent: '#fbbf24' },
    { id: 'infil_kaede_study', name: 'Ruang Sastra Kaede (Perpus Malam)', x: 400, y: 420, width: 400, height: 380, accent: '#38bdf8' },
    { id: 'infil_kaito_loft', name: 'Loteng Musik & Atap Kaito', x: 820, y: 420, width: 400, height: 380, accent: '#a78bfa' },
  ],
  connections: [
    {
      id: 'infil_c1',
      fromRoomId: 'infil_hallway',
      toRoomId: 'infil_yuna_room',
      doorLabel: 'Pintu Kamar Yuna',
      requiredFlag: 'lock_yuna',
    },
    {
      id: 'infil_c2',
      fromRoomId: 'infil_yuna_room',
      toRoomId: 'infil_rina_room',
      doorLabel: 'Jembatan ke Kamar Rina',
      requiredFlag: 'lock_rina',
    },
    {
      id: 'infil_c3',
      fromRoomId: 'infil_hallway',
      toRoomId: 'infil_nadia_studio',
      doorLabel: 'Tangga Belakang Kafe Nadia',
      requiredFlag: 'lock_nadia',
    },
    {
      id: 'infil_c4',
      fromRoomId: 'infil_nadia_studio',
      toRoomId: 'infil_kaede_study',
      doorLabel: 'Pintu Sayap Perpus Kaede',
      requiredFlag: 'lock_kaede',
    },
    {
      id: 'infil_c5',
      fromRoomId: 'infil_kaede_study',
      toRoomId: 'infil_kaito_loft',
      doorLabel: 'Tangga Loteng Musik Kaito',
      requiredFlag: 'lock_kaito',
    },
    {
      id: 'infil_c6',
      fromRoomId: 'infil_rina_room',
      toRoomId: 'infil_kaito_loft',
      doorLabel: 'Akses Atap ke Loteng Kaito',
      requiredFlag: 'lock_kaito',
    },
  ],
  quests: [
    {
      id: 'nq_lockpick',
      title: 'Bobol Kunci Pintu Kamar Target [E]',
      roomId: 'infil_hallway',
      type: 'Keycard',
      x: 356,
      y: 205,
      prerequisiteIds: [],
      rewardFlag: 'infil_door_opened',
      npcTrigger: {
        npcId: 'guard_roni',
        targetState: 'Patrol',
        dialogueHint: 'Kunci pintu berhasil dibobol diam-diam!',
      },
    },
    {
      id: 'nq_snap_secret',
      title: 'Potret / Rekam Karakter & Rahasia Kamar [Space]',
      roomId: 'infil_yuna_room',
      type: 'PhotoEvidence',
      x: 675,
      y: 120,
      prerequisiteIds: ['nq_lockpick'],
      rewardFlag: 'infil_evidence_snapped',
      npcTrigger: {
        npcId: 'yuna_pixel',
        targetState: 'Suspicious',
        dialogueHint: 'Rekaman rahasia berhasil masuk memori DSLR!',
      },
    },
    {
      id: 'nq_escape',
      title: 'Kabur ke Titik Keluar Koridor Utama [E]',
      roomId: 'infil_hallway',
      type: 'ReachExit',
      x: 95,
      y: 315,
      prerequisiteIds: ['nq_snap_secret'],
      rewardFlag: 'infil_escaped',
      npcTrigger: {
        npcId: 'rina_romance',
        targetState: 'Idle',
        dialogueHint: 'Berhasil keluar dari lokasi tanpa tertangkap!',
      },
    },
  ],
  npcInitialStates: {
    yuna_pixel: 'Patrol',
    rina_romance: 'Patrol',
    nadia_cafe: 'Patrol',
    kaede_lit: 'Patrol',
    kaito_music: 'Patrol',
    guard_roni: 'Patrol',
  },
  characterAffinity: { ...DEFAULT_WORLD_CHARACTER_AFFINITY },
};

export function generateStudioSettingsDaoDart(prefs: StudioModulePrefs): string {
  return `import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

/// Auto-generated by Flame 2D Studio In-Game Settings Menu
/// Last persisted at: ${prefs.updatedAt}
class StudioSettingsDao {
  static const String _prefsKey = 'flame_studio_module_prefs_dao_v1';

  static const Map<String, dynamic> defaultPrefs = {
    'cameraEnabled': ${prefs.cameraEnabled},
    'cameraMode': '${prefs.cameraMode}',
    'deadzoneW': ${prefs.deadzoneW},
    'deadzoneH': ${prefs.deadzoneH},
    'cameraLerp': ${prefs.cameraLerp},
    'vfxEnabled': ${prefs.vfxEnabled},
    'shaderEnabled': ${prefs.shaderEnabled},
    'shaderMode': '${prefs.shaderMode}',
    'schedulingEnabled': ${prefs.schedulingEnabled},
    'timeMinutes': ${prefs.timeMinutes},
    'autoTimeCycle': ${prefs.autoTimeCycle},
    'cameraShakeEnabled': ${prefs.cameraShakeEnabled},
    'hapticsEnabled': ${prefs.hapticsEnabled},
    'masterVolume': ${prefs.masterVolume},
    'sfxVolume': ${prefs.sfxVolume},
    'muted': ${prefs.muted},
    'joystickEnabled': ${prefs.joystickEnabled},
    'locale': '${prefs.locale}',
    'deviceTier': '${prefs.deviceTier}',
    'skipIntroCutscene': ${prefs.skipIntroCutscene},
  };

  Future<void> saveModulePrefs(Map<String, dynamic> modulePrefs) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_prefsKey, jsonEncode(modulePrefs));
  }

  Future<Map<String, dynamic>> loadModulePrefs() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_prefsKey);
    if (raw == null) return Map<String, dynamic>.from(defaultPrefs);
    try {
      final decoded = jsonDecode(raw) as Map<String, dynamic>;
      return {...defaultPrefs, ...decoded};
    } catch (_) {
      return Map<String, dynamic>.from(defaultPrefs);
    }
  }

  Future<void> resetToDefaults() async {
    await saveModulePrefs(defaultPrefs);
  }
}
`;
}
