import { computeDayNightLighting } from '../components/DayNightTimeSlider';
import {
  HEATMAP_COLS,
  HEATMAP_ROWS,
  getHeatColorRgba,
} from '../components/StealthActivityHeatmap';
import {
  PERF_HEAT_COLS,
  PERF_HEAT_ROWS,
  getPerfDrawCallColor,
} from '../components/FlamePerformanceHeatmap';
import {
  CapturedReplayFrame,
  CapturedReplaySession,
  GuardFsmState,
  loadStoredReplaySessions,
} from '../types/replaySession';
import {
  NpcPersonaType,
  assignDefaultGuardPersona,
  getNpcPersonaProfile,
  loadNpcPersonaOverrides,
  saveNpcPersonaOverrides,
} from './NpcPersonaManager';
import {
  AgentProgressionDao,
  CHAPTER_2_WORLD_SCHEMA,
  DailyChallengeConfig,
  EmergencyPenaltyType,
  LevelRoomDef,
  NIGHT_INFILTRATION_TARGETS,
  NIGHT_INFILTRATION_WORLD_SCHEMA,
  NpcTargetState,
  ROMANCE_CAMPUS_SCHEMA,
  ROMANCE_CHARACTERS,
  ROMANCE_GIFTS,
  RomanceCharacterDef,
  RomanceCharacterId,
  RomanceGiftId,
  RomanceProgressDao,
  RomanceScheduleSlot,
  SaveDaoSchema,
  SerializableInventoryItem,
  StudioModulePrefs,
  VANTAGE_SPOTS_CATALOG,
  WeatherCondition,
  WorldQuestSchema,
  loadRomanceProgressDao,
  saveRomanceProgressDao,
} from '../types/studioGameSchema';
import { MiniGameResult } from './MiniGameModule';
import {
  DynamicEnvironmentState,
  applyDeployHiddenCamera,
  applyDiscoverVantageSpot,
  applyEmergencyConsequence,
  applyTieredAffectionPenalty,
  computeSlotWeather,
  evaluateDayAdvanceRentState,
  getCameraEffectiveSpecs,
  getEnvironmentModifiers,
  getEffectiveStudentStats,
  getWorkshopEffectiveBonuses,
  recordCapturedNightMedia,
} from './RecLifeCycleManager';
import {
  pushCampusGazetteEntry,
  tryUnlockMemoryFragmentForContext,
} from './MemoryFragmentsCatalog';
import { AliasIdentityId } from '../types/studioGameSchema';

export type GamePhase =
  | 'TITLE_MENU'
  | 'CUTSCENE'
  | 'PLAYING'
  | 'MINI_GAME'
  | 'PAUSED'
  | 'VICTORY'
  | 'GAME_OVER';

export type MissionMode =
  | 'romance_vn'
  | 'night_infiltration'
  | 'chapter_1'
  | 'chapter_2'
  | 'daily_challenge';

export function getScheduleSlotKey(
  timeMinutes: number
): 'morning' | 'afternoon' | 'evening' | 'night' {
  const m = ((timeMinutes % 1440) + 1440) % 1440;
  if (m >= 420 && m < 720) return 'morning';
  if (m >= 720 && m < 1020) return 'afternoon';
  if (m >= 1020 && m < 1260) return 'evening';
  return 'night';
}

export interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

export interface GuardEntity {
  id: string;
  name: string;
  roomId: string;
  x: number;
  y: number;
  angle: number;
  waypoints: { x: number; y: number }[];
  wpIdx: number;
  speed: number;
  state: 'PATROL' | 'INVESTIGATE' | 'CHASE' | 'STUNNED';
  suspicion: number;
  stunTimer: number;
  investigateTarget: { x: number; y: number } | null;
  investigateTimer: number;
  persona?: NpcPersonaType;
  pauseTimer?: number;
}

export interface BossDroneEntity {
  active: boolean;
  roomId: string;
  x: number;
  y: number;
  angle: number;
  sweepSpeed: number;
  laserRange: number;
  shieldHp: number;
  maxShieldHp: number;
  disabledTimer: number;
  waypoints: { x: number; y: number }[];
  wpIdx: number;
  state: 'PATROL' | 'ALERT' | 'DISABLED';
}

export interface CctvCamera {
  id: string;
  roomId: string;
  x: number;
  y: number;
  baseAngle: number;
  sweepRange: number;
  sweepSpeed: number;
  range: number;
  fovRad: number;
  disabledTimer: number;
}

export interface DoorPortal {
  id: string;
  connId: string;
  fromRoomId: string;
  toRoomId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  spawnX: number;
  spawnY: number;
  label: string;
  requiredFlag: string;
}

export interface ScrapPickup {
  id: string;
  roomId: string;
  x: number;
  y: number;
  amount: number;
  collected: boolean;
}

export interface DecoyGadget {
  x: number;
  y: number;
  ttl: number;
  pulsePhase: number;
}

export interface SmokeCloud {
  x: number;
  y: number;
  radius: number;
  ttl: number;
}

export interface HidingLocker {
  id: string;
  roomId: string;
  x: number;
  y: number;
  label: string;
}

export interface VentNode {
  id: string;
  fromRoomId: string;
  toRoomId: string;
  x: number;
  y: number;
  spawnX: number;
  spawnY: number;
  label: string;
}

export interface ParticleEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface SandboxDebugState {
  wireframeAndRaycast: boolean;
  stealthHeatmap: boolean;
  perfHeatmap: boolean;
  pathfindingWaypoints: boolean;
  questHudOverlay: boolean;
  liveInspectorPanel: boolean;
}

export interface EngineTelemetry {
  fps: number;
  frameTimeMs: number;
  activeParticles: number;
  activeGuards: number;
  activeDrawCalls: number;
  playerX: number;
  playerY: number;
  camX: number;
  camY: number;
  activeRoomId: string;
  bossState: string;
  bossShieldHp: number;
}

export interface RecCameraAimTelemetry {
  targetLabel: string;
  distancePx: number;
  maxRangePx: number;
  angleDeltaDeg: number;
  inRange: boolean;
  inBlindSpot: boolean;
  readyToSnap: boolean;
  statusLabel: string;
}

export interface EngineSnapshot {
  phase: GamePhase;
  missionMode: MissionMode;
  activeRoomId: string;
  isSneaking: boolean;
  suspicion: number;
  empCharges: number;
  decoyCharges: number;
  smokeCharges: number;
  hackProgress: number;
  photoCount: number;
  elapsedSec: number;
  missionScore: number;
  scrapEarned: number;
  completedQuests: string[];
  flags: Record<string, boolean>;
  unlockedDoorIds: string[];
  inventory: SerializableInventoryItem[];
  npcStates: Record<string, NpcTargetState>;
  contextHint: string;
  cutsceneCaption: string;
  chaseTriggered: boolean;
  isRecordingReplay: boolean;
  recordedFrameCount: number;
  romanceProgress: RomanceProgressDao;
  scheduleSlotKey: 'morning' | 'afternoon' | 'evening' | 'night';
  environment: DynamicEnvironmentState;
  targetNightRoomId: string | null;
  capturedInfilRoomIds: string[];
  recCameraAim: RecCameraAimTelemetry | null;
  isHiddenInLocker: boolean;
  activeVentHint: string | null;
  activeVantageSpotId: string | null;
  viewfinderActive: boolean;
  viewfinderZoom: number;
  viewfinderTimeLeftSec: number;
  viewfinderMaxSec: number;
  lensFocusValue: number;
  lensTargetFocus: number;
  lensTolerance: number;
  lensInSweetSpot: boolean;
  ghostReplayEnabled: boolean;
  ghostReplayFrameIndex: number;
  ghostReplayTotalFrames: number;
  guardsMeta: Array<{
    id: string;
    name: string;
    roomId: string;
    persona: NpcPersonaType;
    state: GuardEntity['state'];
  }>;
  telemetry: EngineTelemetry;
}

export interface EngineCallbacks {
  onSnapshot: (snapshot: EngineSnapshot) => void;
  onToast: (title: string, detail: string, tone: 'info' | 'success' | 'warning') => void;
  onFlash: () => void;
  onPhotoCaptured: (dataUrl: string, roomName: string, validEvidence: boolean) => void;
  onTriggerDialogue: (npcId: 'rina_leader' | 'bima_archivist') => void;
  onTriggerRomanceDialogue?: (char: RomanceCharacterDef, slot: RomanceScheduleSlot) => void;
  onOpenGiftShop?: () => void;
  onTriggerDateMiniGame?: (charId: RomanceCharacterId) => void;
  onRomanceEnding?: (char: RomanceCharacterDef) => void;
  onTimeSlotOrRoomSync?: (slotKey: 'morning' | 'afternoon' | 'evening' | 'night', roomId: string) => void;
  onTriggerHackMiniGame: () => void;
  onTriggerLockpickMiniGame: (door: DoorPortal) => void;
  onQuestCompleted: (questId: string, customNote?: string) => void;
  onAchievement: (achId: string) => void;
  onScrapEarned: (amount: number) => void;
  onMissionVictory: (summary: {
    missionMode: MissionMode;
    elapsedSec: number;
    missionScore: number;
    ghostClear: boolean;
    scrapEarned: number;
  }) => void;
  onReplaySaved?: (session: CapturedReplaySession) => void;
  onEmergencyConsequence?: (penalty: EmergencyPenaltyType, detail: string) => void;
  onWeatherChanged?: (weather: WeatherCondition, source: 'auto' | 'manual') => void;
  onTriggerStealthQte?: (
    contextLabel: string,
    onWin: () => void,
    onLose: () => void
  ) => void;
  onRiskFxTriggered?: (fx: 'glitched_heart' | 'tense_shutter') => void;
}

const WORLD_W = 1240;
const WORLD_H = 820;

const TIER_FPS = { entry: 30, mid: 60, flagship: 120 } as const;
const TIER_PARTICLES = { entry: 18, mid: 48, flagship: 96 } as const;

const CH1_OBSTACLES: WallRect[] = [
  { x: 185, y: 95, w: 100, h: 52, label: 'Meja Lobi' },
  { x: 350, y: 110, w: 80, h: 60, label: 'Loker' },
  { x: 175, y: 255, w: 130, h: 48, label: 'Sofa Ruang' },
  { x: 385, y: 250, w: 75, h: 75, label: 'Pilar Beton' },
  { x: 690, y: 95, w: 115, h: 55, label: 'Konsol CCTV' },
  { x: 910, y: 90, w: 95, h: 65, label: 'Meja Brankas' },
  { x: 745, y: 245, w: 95, h: 55, label: 'Rak Senjata' },
  { x: 1000, y: 235, w: 90, h: 55, label: 'Meja Arsip' },
  { x: 700, y: 495, w: 75, h: 120, label: 'Server Rack A' },
  { x: 870, y: 495, w: 75, h: 120, label: 'Server Rack B' },
  { x: 745, y: 695, w: 110, h: 45, label: 'Peti Logistik' },
  { x: 1030, y: 500, w: 85, h: 55, label: 'Pendingin' },
  { x: 120, y: 495, w: 120, h: 48, label: 'Unit AC' },
  { x: 360, y: 540, w: 90, h: 80, label: 'Menara Antena' },
];

const CH2_OBSTACLES: WallRect[] = [
  { x: 170, y: 100, w: 95, h: 55, label: 'Peti Airlock' },
  { x: 375, y: 240, w: 85, h: 75, label: 'Konduktor Inti' },
  { x: 170, y: 265, w: 110, h: 44, label: 'Penyekat Baja' },
  { x: 700, y: 100, w: 85, h: 95, label: 'Pilar Hanggar A' },
  { x: 985, y: 100, w: 85, h: 95, label: 'Pilar Hanggar B' },
  { x: 740, y: 265, w: 115, h: 48, label: 'Baterai Drone' },
  { x: 700, y: 495, w: 75, h: 120, label: 'Mainframe A' },
  { x: 880, y: 495, w: 75, h: 120, label: 'Mainframe B' },
  { x: 760, y: 695, w: 105, h: 45, label: 'Brankas Emas' },
  { x: 135, y: 505, w: 110, h: 50, label: 'Kontainer Evac' },
  { x: 365, y: 555, w: 85, h: 75, label: 'Turbin Udara' },
];

const ROMANCE_OBSTACLES: WallRect[] = [
  { x: 60, y: 100, w: 96, h: 48, label: 'Meja Belajar' },
  { x: 205, y: 270, w: 120, h: 52, label: 'Tempat Tidur' },
  { x: 460, y: 95, w: 72, h: 64, label: 'Pohon Sakura' },
  { x: 625, y: 240, w: 96, h: 38, label: 'Bangku Taman' },
  { x: 875, y: 105, w: 120, h: 46, label: 'Meja Barista' },
  { x: 870, y: 265, w: 84, h: 44, label: 'Meja Kafe' },
  { x: 685, y: 515, w: 64, h: 125, label: 'Rak Sastra A' },
  { x: 865, y: 515, w: 64, h: 125, label: 'Rak Sastra B' },
  { x: 1055, y: 635, w: 92, h: 46, label: 'Meja Baca' },
  { x: 245, y: 475, w: 92, h: 48, label: 'Bangku Atap' },
  { x: 390, y: 695, w: 90, h: 45, label: 'Pagar Langit' },
];

const NIGHT_INFIL_OBSTACLES: WallRect[] = [
  { x: 165, y: 85, w: 92, h: 46, label: 'Rak Sepatu Kos' },
  { x: 245, y: 240, w: 72, h: 52, label: 'Loker Koridor' },
  { x: 460, y: 85, w: 88, h: 48, label: 'Lemari Yuna' },
  { x: 590, y: 175, w: 96, h: 48, label: 'Ranjang Yuna' },
  { x: 890, y: 85, w: 88, h: 48, label: 'Lemari Asrama' },
  { x: 1030, y: 185, w: 94, h: 46, label: 'Meja Rias' },
  { x: 80, y: 495, w: 94, h: 46, label: 'Meja Oven' },
  { x: 215, y: 625, w: 96, h: 48, label: 'Rak Bahan' },
  { x: 485, y: 465, w: 84, h: 46, label: 'Rak Manuskrip' },
  { x: 605, y: 585, w: 88, h: 48, label: 'Meja Baca' },
  { x: 895, y: 475, w: 84, h: 46, label: 'Rak Vinyl' },
  { x: 1030, y: 585, w: 94, h: 46, label: 'Meja Mixer' },
];

export function buildDynamicDoorsFromSchema(schema: WorldQuestSchema): DoorPortal[] {
  const portals: DoorPortal[] = [];
  const roomMap = new Map<string, LevelRoomDef>();
  schema.rooms.forEach((r) => roomMap.set(r.id, r));

  schema.connections.forEach((conn) => {
    const a = roomMap.get(conn.fromRoomId);
    const b = roomMap.get(conn.toRoomId);
    if (!a || !b) return;

    const aRight = a.x + a.width;
    const bRight = b.x + b.width;
    const aBottom = a.y + a.height;
    const bBottom = b.y + b.height;

    const overlapYStart = Math.max(a.y + 36, b.y + 36);
    const overlapYEnd = Math.min(aBottom - 36, bBottom - 36);
    const overlapXStart = Math.max(a.x + 36, b.x + 36);
    const overlapXEnd = Math.min(aRight - 36, bRight - 36);

    if (Math.abs(aRight - b.x) <= 50 && overlapYEnd > overlapYStart) {
      const doorY = Math.round((overlapYStart + overlapYEnd) / 2 - 33);
      const midY = doorY + 33;
      portals.push({
        id: `${conn.id}_fwd`,
        connId: conn.id,
        fromRoomId: a.id,
        toRoomId: b.id,
        x: aRight - 24,
        y: doorY,
        w: 24,
        h: 66,
        spawnX: b.x + 42,
        spawnY: midY,
        label: conn.doorLabel || `Ke ${b.name}`,
        requiredFlag: conn.requiredFlag,
      });
      portals.push({
        id: `${conn.id}_rev`,
        connId: conn.id,
        fromRoomId: b.id,
        toRoomId: a.id,
        x: b.x,
        y: doorY,
        w: 24,
        h: 66,
        spawnX: aRight - 44,
        spawnY: midY,
        label: `Kembali: ${a.name}`,
        requiredFlag: '',
      });
      return;
    }

    if (Math.abs(bRight - a.x) <= 50 && overlapYEnd > overlapYStart) {
      const doorY = Math.round((overlapYStart + overlapYEnd) / 2 - 33);
      const midY = doorY + 33;
      portals.push({
        id: `${conn.id}_fwd`,
        connId: conn.id,
        fromRoomId: a.id,
        toRoomId: b.id,
        x: a.x,
        y: doorY,
        w: 24,
        h: 66,
        spawnX: bRight - 44,
        spawnY: midY,
        label: conn.doorLabel || `Ke ${b.name}`,
        requiredFlag: conn.requiredFlag,
      });
      portals.push({
        id: `${conn.id}_rev`,
        connId: conn.id,
        fromRoomId: b.id,
        toRoomId: a.id,
        x: bRight - 24,
        y: doorY,
        w: 24,
        h: 66,
        spawnX: a.x + 44,
        spawnY: midY,
        label: `Kembali: ${a.name}`,
        requiredFlag: '',
      });
      return;
    }

    if (Math.abs(aBottom - b.y) <= 50 && overlapXEnd > overlapXStart) {
      const doorX = Math.round((overlapXStart + overlapXEnd) / 2 - 36);
      const midX = doorX + 36;
      portals.push({
        id: `${conn.id}_fwd`,
        connId: conn.id,
        fromRoomId: a.id,
        toRoomId: b.id,
        x: doorX,
        y: aBottom - 24,
        w: 72,
        h: 24,
        spawnX: midX,
        spawnY: b.y + 42,
        label: conn.doorLabel || `Ke ${b.name}`,
        requiredFlag: conn.requiredFlag,
      });
      portals.push({
        id: `${conn.id}_rev`,
        connId: conn.id,
        fromRoomId: b.id,
        toRoomId: a.id,
        x: doorX,
        y: b.y,
        w: 72,
        h: 24,
        spawnX: midX,
        spawnY: aBottom - 44,
        label: `Kembali: ${a.name}`,
        requiredFlag: '',
      });
      return;
    }

    if (Math.abs(bBottom - a.y) <= 50 && overlapXEnd > overlapXStart) {
      const doorX = Math.round((overlapXStart + overlapXEnd) / 2 - 36);
      const midX = doorX + 36;
      portals.push({
        id: `${conn.id}_fwd`,
        connId: conn.id,
        fromRoomId: a.id,
        toRoomId: b.id,
        x: doorX,
        y: a.y,
        w: 72,
        h: 24,
        spawnX: midX,
        spawnY: bBottom - 44,
        label: conn.doorLabel || `Ke ${b.name}`,
        requiredFlag: conn.requiredFlag,
      });
      portals.push({
        id: `${conn.id}_rev`,
        connId: conn.id,
        fromRoomId: b.id,
        toRoomId: a.id,
        x: doorX,
        y: bBottom - 24,
        w: 72,
        h: 24,
        spawnX: midX,
        spawnY: a.y + 44,
        label: `Kembali: ${a.name}`,
        requiredFlag: '',
      });
      return;
    }

    const aPortalX = a.x + Math.round(a.width / 2) - 24;
    const aPortalY = aBottom - 26;
    const bPortalX = b.x + Math.round(b.width / 2) - 24;
    const bPortalY = b.y + 2;
    portals.push({
      id: `${conn.id}_fwd`,
      connId: conn.id,
      fromRoomId: a.id,
      toRoomId: b.id,
      x: aPortalX,
      y: aPortalY,
      w: 48,
      h: 24,
      spawnX: bPortalX + 24,
      spawnY: bPortalY + 46,
      label: conn.doorLabel || `Portal: ${b.name}`,
      requiredFlag: conn.requiredFlag,
    });
    portals.push({
      id: `${conn.id}_rev`,
      connId: conn.id,
      fromRoomId: b.id,
      toRoomId: a.id,
      x: bPortalX,
      y: bPortalY,
      w: 48,
      h: 24,
      spawnX: aPortalX + 24,
      spawnY: aPortalY - 24,
      label: `Portal: ${a.name}`,
      requiredFlag: '',
    });
  });

  return portals;
}

export class GameEngine {
  private canvas: HTMLCanvasElement | null = null;
  private rafId = 0;
  private lastTime = 0;
  private timerAcc = 0;
  private timeCycleAcc = 0;
  private fpsFrames = 0;
  private fpsAcc = 0;

  private worldSchema: WorldQuestSchema;
  private saveSchema: SaveDaoSchema;
  private studioPrefs: StudioModulePrefs;
  private progression: AgentProgressionDao;
  private debugState: SandboxDebugState;
  private dailyConfig: DailyChallengeConfig | null = null;
  private callbacks: EngineCallbacks;

  private doors: DoorPortal[] = [];
  private obstacles: WallRect[] = CH1_OBSTACLES;
  private guards: GuardEntity[] = [];
  private cctvs: CctvCamera[] = [];
  private scraps: ScrapPickup[] = [];
  private lockers: HidingLocker[] = [];
  private vents: VentNode[] = [];
  private decoys: DecoyGadget[] = [];
  private smokes: SmokeCloud[] = [];
  private particles: ParticleEntity[] = [];
  private bossDrone: BossDroneEntity = {
    active: false,
    roomId: 'ch2_drone_bay',
    x: 890,
    y: 205,
    angle: 0,
    sweepSpeed: 1.5,
    laserRange: 195,
    shieldHp: 2,
    maxShieldHp: 2,
    disabledTimer: 0,
    waypoints: [
      { x: 890, y: 120 },
      { x: 1120, y: 205 },
      { x: 890, y: 315 },
      { x: 645, y: 205 },
    ],
    wpIdx: 0,
    state: 'PATROL',
  };

  private phase: GamePhase = 'TITLE_MENU';
  private missionMode: MissionMode = 'chapter_1';
  private activeRoomId = 'room_corridor';
  private isSneaking = false;
  private suspicion = 0;
  private empCharges = 2;
  private decoyCharges = 1;
  private smokeCharges = 1;
  private hackProgress = 0;
  private hackSpeedMult = 1.0;
  private photoCount = 0;
  private elapsedSec = 0;
  private missionScore = 0;
  private scrapEarned = 0;
  private completedQuests: string[] = ['q_infiltrate'];
  private flags: Record<string, boolean> = {};
  private unlockedDoorIds: string[] = [];
  private inventory: SerializableInventoryItem[] = [];
  private npcStates: Record<string, NpcTargetState> = {};
  private npcAffection: Record<string, number> = {
    rina_leader: 55,
    bima_archivist: 45,
    guard_roni: 25,
  };
  private romanceProgress: RomanceProgressDao = loadRomanceProgressDao();
  private ambientSakuraCooldown = 0;
  private weatherShiftAcc = 0;
  private environment: DynamicEnvironmentState = {
    weather: 'clear',
    blackoutActive: false,
    autoWeatherEnabled: true,
    blackoutSecondsLeft: 0,
    ...getEnvironmentModifiers('clear', false),
  };
  private contextHint = '';
  private cutsceneCaption = '';
  private chaseTriggered = false;
  private activeNightTargetRoomId: string | null = null;
  private capturedInfilRoomIds: string[] = [];
  private isHiddenInLocker = false;
  private caughtPenaltyApplied = false;
  private activeVentHint: string | null = null;
  private activeVantageSpotId: string | null = null;
  private lastFacingAngle = 0;

  private player = { x: 96, y: 198, vx: 0, vy: 0, radius: 13, speed: 158, sneakSpeed: 86 };
  private cam = { x: 290, y: 210 };
  private shakeTrauma = 0;
  private cutsceneTimer = 0;
  private doorCooldown = 0;
  private dustCooldown = 0;
  private empWave = { x: 0, y: 0, r: 0, maxR: 195, active: false };

  private keys: Record<string, boolean> = {};
  private dpad = { dx: 0, dy: 0 };
  private joystick = { dx: 0, dy: 0 };

  private heatmapGrid = new Float32Array(HEATMAP_COLS * HEATMAP_ROWS);
  private perfHeatmapGrid = new Float32Array(PERF_HEAT_COLS * PERF_HEAT_ROWS);

  private isRecordingReplay = false;
  private recordedFrames: CapturedReplayFrame[] = [];
  private lastRecordTs = 0;
  private recordStartTs = 0;
  private prevRecordedSuspicion = 0;

  private personaOverrides: Record<string, NpcPersonaType> = loadNpcPersonaOverrides();
  private viewfinderActive = false;
  private viewfinderZoom = 1.0;
  private viewfinderTimeLeftSec = 0;
  private viewfinderMaxSec = 6.5;
  private lensFocusValue = 50;
  private lensTargetFocus = 56;
  private lensOscPhase = 0;
  private stealthQteCooldown = 0;
  private shutterAnimProgress = 0;
  private ghostReplayEnabled = false;
  private ghostFrames: CapturedReplayFrame[] = [];
  private ghostFrameAcc = 0;
  private ghostFrameIdx = 0;

  private telemetry: EngineTelemetry = {
    fps: 60,
    frameTimeMs: 16.6,
    activeParticles: 0,
    activeGuards: 4,
    activeDrawCalls: 28,
    playerX: 96,
    playerY: 198,
    camX: 290,
    camY: 210,
    activeRoomId: 'room_corridor',
    bossState: 'INACTIVE',
    bossShieldHp: 0,
  };

  constructor(opts: {
    worldSchema: WorldQuestSchema;
    saveSchema: SaveDaoSchema;
    studioPrefs: StudioModulePrefs;
    progression: AgentProgressionDao;
    debugState: SandboxDebugState;
    callbacks: EngineCallbacks;
  }) {
    this.worldSchema = opts.worldSchema;
    this.saveSchema = opts.saveSchema;
    this.studioPrefs = opts.studioPrefs;
    this.progression = opts.progression;
    this.debugState = opts.debugState;
    this.callbacks = opts.callbacks;
    this.doors = buildDynamicDoorsFromSchema(this.worldSchema);
    this.activeRoomId = this.worldSchema.rooms[0]?.id ?? 'room_corridor';
    const initWeather = this.romanceProgress.weatherPreference ?? 'clear';
    this.environment = {
      weather: initWeather,
      blackoutActive: false,
      autoWeatherEnabled: true,
      blackoutSecondsLeft: 0,
      ...getEnvironmentModifiers(initWeather, false),
    };
    this.resetEntities('chapter_1');
  }

  public attachCanvas(canvas: HTMLCanvasElement | null): void {
    this.canvas = canvas;
    if (!this.rafId) {
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  public destroy(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.canvas = null;
  }

  public updateWorldSchema(schema: WorldQuestSchema): void {
    if (
      this.missionMode === 'chapter_2' ||
      this.missionMode === 'romance_vn' ||
      this.missionMode === 'night_infiltration'
    ) {
      return;
    }
    this.worldSchema = schema;
    this.doors = buildDynamicDoorsFromSchema(schema);
    this.emitSnapshot();
  }

  public updateSaveSchema(schema: SaveDaoSchema): void {
    this.saveSchema = schema;
  }

  public updateProgression(prog: AgentProgressionDao): void {
    this.progression = prog;
    this.emitSnapshot();
  }

  public updateModuleSettings(nextPrefs: StudioModulePrefs): void {
    const prevSlot = getScheduleSlotKey(this.studioPrefs.timeMinutes);
    this.studioPrefs = nextPrefs;
    const nextSlot = getScheduleSlotKey(nextPrefs.timeMinutes);
    if (prevSlot !== nextSlot) {
      if (this.missionMode === 'romance_vn') {
        this.callbacks.onTimeSlotOrRoomSync?.(nextSlot, this.activeRoomId);
      }
      if (this.environment.autoWeatherEnabled) {
        const slotWeather = computeSlotWeather(this.romanceProgress.dayCount, nextSlot);
        if (slotWeather !== this.environment.weather) {
          this.setWeatherOverride(slotWeather, true);
        }
      }
    }
    this.emitSnapshot();
  }

  public navigateToRoom(roomId: string): void {
    const targetRoom = this.worldSchema.rooms.find((r) => r.id === roomId);
    if (!targetRoom) return;
    this.activeRoomId = targetRoom.id;
    this.player.x = targetRoom.x + Math.min(110, targetRoom.width / 2);
    this.player.y = targetRoom.y + Math.min(180, targetRoom.height / 2);
    this.cam.x = targetRoom.x + targetRoom.width / 2;
    this.cam.y = targetRoom.y + targetRoom.height / 2;
    const slotKey = getScheduleSlotKey(
      this.studioPrefs.schedulingEnabled ? this.studioPrefs.timeMinutes : 12 * 60
    );
    if (this.missionMode === 'romance_vn') {
      this.callbacks.onTimeSlotOrRoomSync?.(slotKey, this.activeRoomId);
    }
    this.spawnParticles(this.player.x, this.player.y, 10, '#f59e0b', 70, 2.5, 0.45);
    this.emitSnapshot();
  }

  public applyMiniGameResult(result: MiniGameResult): void {
    const prevAff = this.romanceProgress.affectionMap[result.characterId] ?? 0;
    const nextAff = Math.min(100, prevAff + result.affectionGain);
    const nextQuests =
      result.passed && !this.romanceProgress.completedDateQuests.includes('rq_date')
        ? [...this.romanceProgress.completedDateQuests, 'rq_date']
        : this.romanceProgress.completedDateQuests;

    this.romanceProgress = {
      ...this.romanceProgress,
      stamina: Math.max(0, this.romanceProgress.stamina - result.staminaSpent),
      allowanceCoins: this.romanceProgress.allowanceCoins + result.coinsEarned,
      affectionMap: { ...this.romanceProgress.affectionMap, [result.characterId]: nextAff },
      completedDateQuests: nextQuests,
    };
    saveRomanceProgressDao(this.romanceProgress);
    this.completedQuests = [...nextQuests];
    if (result.passed) this.flags.date_cleared = true;
    this.missionScore += result.score * 3;
    if (nextAff >= 65) this.callbacks.onAchievement('ach_ally_bond');
    this.spawnParticles(this.player.x, this.player.y, 20, '#fb7185', 115, 3.5, 0.75);
    this.playSfx(result.passed ? 840 : 480, 'sine', 0.18);
    this.phase = 'PLAYING';
    this.emitSnapshot();
  }

  public setDebugOverlays(nextDebug: SandboxDebugState): void {
    this.debugState = nextDebug;
    this.emitSnapshot();
  }

  public setAffectionMap(aff: Record<string, number>): void {
    this.npcAffection = { ...aff };
  }

  public setKey(key: string, down: boolean): void {
    this.keys[key] = down;
  }

  public setDpad(dx: number, dy: number): void {
    this.dpad = { dx, dy };
  }

  public setJoystick(dx: number, dy: number): void {
    this.joystick = { dx, dy };
  }

  public toggleSneak(): void {
    this.isSneaking = !this.isSneaking;
    this.emitSnapshot();
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    this.emitSnapshot();
  }

  public syncRomanceProgress(nextProgress: RomanceProgressDao): void {
    this.romanceProgress = nextProgress;
    this.emitSnapshot();
  }

  public deployHiddenCameraHere(): void {
    const res = applyDeployHiddenCamera(
      this.romanceProgress,
      this.activeRoomId,
      this.player.x,
      this.player.y,
      this.lastFacingAngle
    );
    if (!res.ok) {
      this.callbacks.onToast('Tanam Spy Cam Gagal', res.message, 'warning');
      return;
    }
    this.romanceProgress = res.nextProgress;
    saveRomanceProgressDao(this.romanceProgress);
    this.spawnParticles(this.player.x, this.player.y, 12, '#38bdf8', 75, 2.6, 0.45);
    this.playSfx(780, 'sine', 0.12);
    this.callbacks.onToast('Spy Cam Terpasang!', res.message, 'success');
    this.emitSnapshot();
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public isLensInSweetSpot(): boolean {
    const tol = getWorkshopEffectiveBonuses(this.romanceProgress).viewfinderTolerance;
    return Math.abs(this.lensFocusValue - this.lensTargetFocus) <= tol;
  }

  public toggleViewfinder(force?: boolean): void {
    if (this.phase !== 'PLAYING') return;
    const next = force !== undefined ? force : !this.viewfinderActive;
    this.viewfinderActive = next;
    if (next) {
      const bonuses = getWorkshopEffectiveBonuses(this.romanceProgress);
      this.viewfinderMaxSec = bonuses.viewfinderMaxDurationSec;
      this.viewfinderTimeLeftSec = bonuses.viewfinderMaxDurationSec;
      this.lensTargetFocus = 34 + Math.round(Math.random() * 36);
      this.playSfx(640, 'sine', 0.08);
      this.callbacks.onToast(
        `Viewfinder Aktif (${this.viewfinderMaxSec.toFixed(1)}d)`,
        'Waktu melambat 0.35x. Arahkan Fokus Lensa ke Zona Hijau sebelum menekan [Space]!',
        'info'
      );
    } else {
      this.viewfinderTimeLeftSec = 0;
      this.playSfx(460, 'sine', 0.06);
    }
    this.emitSnapshot();
  }

  public setLensFocusValue(val: number): void {
    this.lensFocusValue = Math.max(0, Math.min(100, Math.round(val)));
    this.emitSnapshot();
  }

  public nudgeLensFocus(delta: number): void {
    this.setLensFocusValue(this.lensFocusValue + delta);
  }

  public setActiveAliasId(aliasId: AliasIdentityId): void {
    this.romanceProgress = {
      ...this.romanceProgress,
      activeAliasId: aliasId,
    };
    saveRomanceProgressDao(this.romanceProgress);
    this.emitSnapshot();
  }

  public setGuardPersonaOverride(guardId: string, persona: NpcPersonaType): void {
    this.personaOverrides = { ...this.personaOverrides, [guardId]: persona };
    saveNpcPersonaOverrides(this.personaOverrides);
    for (const g of this.guards) {
      if (g.id === guardId) {
        g.persona = persona;
      }
    }
    const profile = getNpcPersonaProfile(persona);
    this.callbacks.onToast(
      `Persona NPC Diubah: ${profile.shortTag}`,
      profile.description,
      'info'
    );
    this.emitSnapshot();
  }

  public toggleGhostReplay(force?: boolean): void {
    const next = force !== undefined ? force : !this.ghostReplayEnabled;
    if (next) {
      const sessions = loadStoredReplaySessions();
      const bestSession =
        [...sessions].sort((a, b) => b.frames.length - a.frames.length)[0] ?? sessions[0];
      this.ghostFrames = bestSession?.frames ?? [];
      this.ghostFrameIdx = 0;
      this.ghostFrameAcc = 0;
      if (this.ghostFrames.length === 0) {
        this.callbacks.onToast('Ghost Replay Kosong', 'Belum ada rekaman rute stealth tersimpan.', 'warning');
        return;
      }
      this.callbacks.onToast(
        'Ghost Replay Rute Terbaik Aktif',
        `Memutar siluet rute "${bestSession.name}" (${this.ghostFrames.length} frame).`,
        'info'
      );
    }
    this.ghostReplayEnabled = next;
    this.emitSnapshot();
  }

  public setGhostReplayFrames(frames: CapturedReplayFrame[]): void {
    this.ghostFrames = frames;
    this.ghostFrameIdx = 0;
    this.emitSnapshot();
  }

  public getPlayerPosition(): { activeRoomId: string; playerX: number; playerY: number } {
    return {
      activeRoomId: this.activeRoomId,
      playerX: Math.round(this.player.x),
      playerY: Math.round(this.player.y),
    };
  }

  public restoreCloudPosition(activeRoomId: string, x: number, y: number): void {
    const matchingRoom = this.worldSchema.rooms.find((r) => r.id === activeRoomId);
    if (matchingRoom) {
      this.activeRoomId = matchingRoom.id;
      this.player.x = Math.max(matchingRoom.x + 24, Math.min(matchingRoom.x + matchingRoom.width - 24, x));
      this.player.y = Math.max(matchingRoom.y + 24, Math.min(matchingRoom.y + matchingRoom.height - 24, y));
      this.cam.x = this.player.x;
      this.cam.y = this.player.y;
    }
    this.emitSnapshot();
  }

  private evaluateRecCameraAim(effMin: number): RecCameraAimTelemetry | null {
    const specs = getCameraEffectiveSpecs(
      this.romanceProgress.cameraGear,
      this.romanceProgress.stealthSkills,
      this.romanceProgress.rentState.vipTier,
      this.romanceProgress.workshopUpgrades
    );
    const lighting = computeDayNightLighting(effMin);
    const darkPenalty =
      this.environment.blackoutActive || lighting.visionRangeMultiplier < 0.75
        ? Math.max(0.75, 0.8 + specs.nightVisionLevel * 0.12)
        : 1.0;
    const maxRangePx = Math.round(
      (specs.lensRangePx + this.progression.skills.wideScanner * 22) * darkPenalty
    );

    if (this.missionMode === 'night_infiltration') {
      const target = NIGHT_INFILTRATION_TARGETS.find((t) => t.roomId === this.activeRoomId);
      const roomGuard = this.guards.find((g) => g.roomId === this.activeRoomId);
      if (!target) return null;

      const dSecret = Math.hypot(target.targetX - this.player.x, target.targetY - this.player.y);
      const dGuard = roomGuard
        ? Math.hypot(roomGuard.x - this.player.x, roomGuard.y - this.player.y)
        : Infinity;
      const aimAtGuard = Boolean(roomGuard && dGuard < dSecret);
      const distancePx = Math.round(aimAtGuard ? dGuard : dSecret);

      let angleDeltaDeg = 180;
      let inBlindSpot = true;
      if (roomGuard && roomGuard.state !== 'STUNNED') {
        const angFromGuardToPlayer = Math.atan2(
          this.player.y - roomGuard.y,
          this.player.x - roomGuard.x
        );
        let diff = Math.abs(angFromGuardToPlayer - roomGuard.angle);
        while (diff > Math.PI) diff = Math.abs(Math.PI * 2 - diff);
        angleDeltaDeg = Math.round((diff * 180) / Math.PI);
        const rumorBonusDeg =
          this.romanceProgress.rumorPatrolOverride?.roomId === this.activeRoomId
            ? this.romanceProgress.rumorPatrolOverride.blindSpotBonusDeg
            : 0;
        const guardVisionDeg = Math.max(24, 42 - rumorBonusDeg * 0.5);
        inBlindSpot = angleDeltaDeg > guardVisionDeg;
      }

      const inRange = distancePx <= maxRangePx;
      const readyToSnap = inRange && inBlindSpot;
      const statusLabel = !inRange
        ? `TERLALU JAUH (${distancePx}/${maxRangePx}px)`
        : !inBlindSpot
          ? `BAHAYA · MASUK SUDUT PANDANG (${angleDeltaDeg}°)`
          : `SIAP BIDIK · TITIK BUTA (${angleDeltaDeg}°)`;

      return {
        targetLabel: aimAtGuard ? target.charName : `${target.charName} · ${target.secretLabel}`,
        distancePx,
        maxRangePx,
        angleDeltaDeg,
        inRange,
        inBlindSpot,
        readyToSnap,
        statusLabel,
      };
    }

    if (this.missionMode === 'romance_vn') {
      const slotKey = getScheduleSlotKey(effMin);
      const nearChar = ROMANCE_CHARACTERS.find((c) => c.schedule[slotKey].roomId === this.activeRoomId);
      if (!nearChar) return null;
      const slot = nearChar.schedule[slotKey];
      const distancePx = Math.round(Math.hypot(slot.x - this.player.x, slot.y - this.player.y));
      const inRange = distancePx <= maxRangePx + 15;
      return {
        targetLabel: nearChar.name,
        distancePx,
        maxRangePx: maxRangePx + 15,
        angleDeltaDeg: 180,
        inRange,
        inBlindSpot: true,
        readyToSnap: inRange,
        statusLabel: inRange ? 'POSISI POTRET IDEAL' : `DEKATI TARGET (${distancePx}px)`,
      };
    }

    return null;
  }

  public getSnapshot(): EngineSnapshot {
    const effMin =
      this.dailyConfig?.modifier === 'blackout_night'
        ? 120
        : this.studioPrefs.schedulingEnabled
          ? this.studioPrefs.timeMinutes
          : 12 * 60;
    return {
      phase: this.phase,
      missionMode: this.missionMode,
      activeRoomId: this.activeRoomId,
      isSneaking: this.isSneaking,
      suspicion: this.suspicion,
      empCharges: this.empCharges,
      decoyCharges: this.decoyCharges,
      smokeCharges: this.smokeCharges,
      hackProgress: this.hackProgress,
      photoCount: this.photoCount,
      elapsedSec: this.elapsedSec,
      missionScore: this.missionScore,
      scrapEarned: this.scrapEarned,
      completedQuests: [...this.completedQuests],
      flags: { ...this.flags },
      unlockedDoorIds: [...this.unlockedDoorIds],
      inventory: this.inventory.map((i) => ({ ...i })),
      npcStates: { ...this.npcStates },
      contextHint: this.contextHint,
      cutsceneCaption: this.cutsceneCaption,
      chaseTriggered: this.chaseTriggered,
      isRecordingReplay: this.isRecordingReplay,
      recordedFrameCount: this.recordedFrames.length,
      romanceProgress: {
        ...this.romanceProgress,
        affectionMap: { ...this.romanceProgress.affectionMap },
        giftsInventory: { ...this.romanceProgress.giftsInventory },
        unlockedEndings: [...this.romanceProgress.unlockedEndings],
        completedDateQuests: [...this.romanceProgress.completedDateQuests],
        rentState: { ...this.romanceProgress.rentState },
        studentStats: { ...this.romanceProgress.studentStats },
        cameraGear: { ...this.romanceProgress.cameraGear },
        stealthSkills: { ...this.romanceProgress.stealthSkills },
        capturedMediaQueue: [...this.romanceProgress.capturedMediaQueue],
        dailySuppliesInventory: { ...this.romanceProgress.dailySuppliesInventory },
        ownedAccessories: [...this.romanceProgress.ownedAccessories],
        angryCharacters: { ...(this.romanceProgress.angryCharacters ?? {}) },
        jealousyMap: { ...(this.romanceProgress.jealousyMap ?? {}) },
        discoveredVantageIds: [...(this.romanceProgress.discoveredVantageIds ?? [])],
        hiddenCameras: [...(this.romanceProgress.hiddenCameras ?? [])],
        unlockedDiaryClues: [...(this.romanceProgress.unlockedDiaryClues ?? [])],
        workshopUpgrades: { ...(this.romanceProgress.workshopUpgrades ?? { viewfinderDurationLv: 0, batteryCapacityLv: 0, tacticalPackLv: 0 }) },
      },
      scheduleSlotKey: getScheduleSlotKey(effMin),
      environment: { ...this.environment },
      targetNightRoomId: this.activeNightTargetRoomId,
      capturedInfilRoomIds: [...this.capturedInfilRoomIds],
      recCameraAim: this.evaluateRecCameraAim(effMin),
      isHiddenInLocker: this.isHiddenInLocker,
      activeVentHint: this.activeVentHint,
      activeVantageSpotId: this.activeVantageSpotId,
      viewfinderActive: this.viewfinderActive,
      viewfinderZoom: Number(this.viewfinderZoom.toFixed(2)),
      viewfinderTimeLeftSec: Number(Math.max(0, this.viewfinderTimeLeftSec).toFixed(1)),
      viewfinderMaxSec: Number(this.viewfinderMaxSec.toFixed(1)),
      lensFocusValue: this.lensFocusValue,
      lensTargetFocus: this.lensTargetFocus,
      lensTolerance: getWorkshopEffectiveBonuses(this.romanceProgress).viewfinderTolerance,
      lensInSweetSpot: this.isLensInSweetSpot(),
      ghostReplayEnabled: this.ghostReplayEnabled,
      ghostReplayFrameIndex: this.ghostFrameIdx,
      ghostReplayTotalFrames: this.ghostFrames.length,
      guardsMeta: this.guards.map((g, idx) => ({
        id: g.id,
        name: g.name,
        roomId: g.roomId,
        persona: g.persona ?? assignDefaultGuardPersona(g.id, idx),
        state: g.state,
      })),
      telemetry: { ...this.telemetry },
    };
  }

  public setWeatherOverride(weather: WeatherCondition, silent = false): void {
    const mods = getEnvironmentModifiers(weather, this.environment.blackoutActive);
    this.environment = {
      ...this.environment,
      weather,
      ...mods,
    };
    this.romanceProgress = { ...this.romanceProgress, weatherPreference: weather };
    saveRomanceProgressDao(this.romanceProgress);
    this.callbacks.onWeatherChanged?.(weather, silent ? 'auto' : 'manual');
    if (!silent) {
      this.callbacks.onToast(
        `Cuaca: ${mods.weatherLabel}`,
        weather === 'rain'
          ? 'Suara langkah teredam 35% + Bonus Foto 25% & SP +20%.'
          : weather === 'fog'
            ? 'Pandang penjaga/CCTV menyusut 32% + Bonus Foto 30% & SP +25%.'
            : 'Visibilitas normal kembali.',
        'info'
      );
    }
    this.emitSnapshot();
  }

  public toggleBlackout(force?: boolean): void {
    const nextBlackout = force !== undefined ? force : !this.environment.blackoutActive;
    const mods = getEnvironmentModifiers(this.environment.weather, nextBlackout);
    this.environment = {
      ...this.environment,
      blackoutActive: nextBlackout,
      blackoutSecondsLeft: nextBlackout ? 20 : 0,
      ...mods,
    };
    this.playSfx(nextBlackout ? 140 : 420, nextBlackout ? 'sawtooth' : 'sine', 0.22);
    this.callbacks.onToast(
      nextBlackout ? '⚡ Pemadaman Listrik!' : '💡 Listrik Kembali Normal',
      nextBlackout
        ? 'Lampu padam 20 detik! Radius pandang CCTV & penjaga turun drastis.'
        : 'Penerangan gedung menyala kembali.',
      nextBlackout ? 'warning' : 'success'
    );
    this.emitSnapshot();
  }

  public setAutoWeather(enabled: boolean): void {
    this.environment = {
      ...this.environment,
      autoWeatherEnabled: enabled,
    };
    this.emitSnapshot();
  }

  public updateRomanceProgress(next: RomanceProgressDao): void {
    this.romanceProgress = next;
    saveRomanceProgressDao(next);
    if (next.weatherPreference && next.weatherPreference !== this.environment.weather) {
      const mods = getEnvironmentModifiers(next.weatherPreference, this.environment.blackoutActive);
      this.environment = {
        ...this.environment,
        weather: next.weatherPreference,
        ...mods,
      };
    }
    this.emitSnapshot();
  }

  public giveGiftToRomanceNpc(charId: RomanceCharacterId, giftId: RomanceGiftId): void {
    const charDef = ROMANCE_CHARACTERS.find((c) => c.id === charId);
    const giftDef = ROMANCE_GIFTS.find((g) => g.id === giftId);
    if (!charDef || !giftDef) return;
    if ((this.romanceProgress.giftsInventory[giftId] ?? 0) <= 0) {
      this.callbacks.onToast('Stok Hadiah Kosong', `Beli ${giftDef.name} di Toko Hadiah Taman.`, 'warning');
      return;
    }

    const isFav = charDef.favoriteGift === giftId;
    const gain = isFav ? 25 : 12;
    const prevAff = this.romanceProgress.affectionMap[charId] ?? 0;
    const nextAff = Math.min(100, prevAff + gain);
    const nextQuests = this.romanceProgress.completedDateQuests.includes('rq_gift')
      ? this.romanceProgress.completedDateQuests
      : [...this.romanceProgress.completedDateQuests, 'rq_gift'];

    this.romanceProgress = {
      ...this.romanceProgress,
      stamina: Math.max(0, this.romanceProgress.stamina - 5),
      affectionMap: { ...this.romanceProgress.affectionMap, [charId]: nextAff },
      giftsInventory: {
        ...this.romanceProgress.giftsInventory,
        [giftId]: this.romanceProgress.giftsInventory[giftId] - 1,
      },
      completedDateQuests: nextQuests,
    };
    saveRomanceProgressDao(this.romanceProgress);
    this.completedQuests = [...nextQuests];
    this.flags.gift_given = true;
    this.missionScore += isFav ? 220 : 120;

    this.spawnParticles(this.player.x, this.player.y, 18, isFav ? '#fb7185' : '#fbbf24', 110, 3.4, 0.7);
    this.playSfx(isFav ? 780 : 620, 'sine', 0.16);
    if (nextAff >= 65) this.callbacks.onAchievement('ach_ally_bond');
    this.callbacks.onToast(
      isFav ? `Hadiah Favorit ${charDef.name}!` : `Hadiah Diberikan ke ${charDef.name}`,
      `${giftDef.name} diterima (${isFav ? '+25%' : '+12%'} Afeksi · Total ${nextAff}%).`,
      'success'
    );
    this.emitSnapshot();
  }

  public addRomanceAffection(charId: RomanceCharacterId, delta: number, reason?: string): void {
    const charDef = ROMANCE_CHARACTERS.find((c) => c.id === charId);
    if (!charDef) return;
    const prevAff = this.romanceProgress.affectionMap[charId] ?? 0;
    const nextAff = Math.max(0, Math.min(100, prevAff + delta));
    this.romanceProgress = {
      ...this.romanceProgress,
      affectionMap: { ...this.romanceProgress.affectionMap, [charId]: nextAff },
    };
    saveRomanceProgressDao(this.romanceProgress);
    if (nextAff >= 65) this.callbacks.onAchievement('ach_ally_bond');
    if (delta > 0) {
      this.spawnParticles(this.player.x, this.player.y, 12, '#fb7185', 85, 3, 0.55);
      this.playSfx(720, 'sine', 0.12);
    }
    if (reason) {
      this.callbacks.onToast(
        `${charDef.name} (${nextAff}%)`,
        reason,
        delta > 0 ? 'success' : 'info'
      );
    }
    this.emitSnapshot();
  }

  public buyGiftItem(giftId: RomanceGiftId): void {
    const giftDef = ROMANCE_GIFTS.find((g) => g.id === giftId);
    if (!giftDef) return;
    if (this.romanceProgress.allowanceCoins < giftDef.cost) {
      this.callbacks.onToast('Koin Tidak Cukup', `Butuh ${giftDef.cost} Koin untuk ${giftDef.name}.`, 'warning');
      return;
    }
    this.romanceProgress = {
      ...this.romanceProgress,
      allowanceCoins: this.romanceProgress.allowanceCoins - giftDef.cost,
      giftsInventory: {
        ...this.romanceProgress.giftsInventory,
        [giftId]: (this.romanceProgress.giftsInventory[giftId] ?? 0) + 1,
      },
    };
    saveRomanceProgressDao(this.romanceProgress);
    this.playSfx(680, 'triangle', 0.1);
    this.callbacks.onToast('Hadiah Dibeli', `${giftDef.name} masuk tas (+1 stok).`, 'success');
    this.emitSnapshot();
  }

  public startDateMiniGame(charId: RomanceCharacterId): void {
    if (this.romanceProgress.stamina < 15) {
      this.callbacks.onToast(
        'Stamina Rendah',
        'Butuh 15 Stamina untuk berkencan! Istirahat dulu di Kafe Senja.',
        'warning'
      );
      return;
    }
    this.phase = 'MINI_GAME';
    this.callbacks.onTriggerDateMiniGame?.(charId);
    this.emitSnapshot();
  }

  public completeDateMiniGame(
    charId: RomanceCharacterId,
    success: boolean,
    affectionGain: number
  ): void {
    const charDef = ROMANCE_CHARACTERS.find((c) => c.id === charId);
    const prevAff = this.romanceProgress.affectionMap[charId] ?? 0;
    const nextAff = Math.min(100, prevAff + affectionGain);
    const nextQuests =
      success && !this.romanceProgress.completedDateQuests.includes('rq_date')
        ? [...this.romanceProgress.completedDateQuests, 'rq_date']
        : this.romanceProgress.completedDateQuests;
    const coinReward = success ? 15 : 5;

    this.romanceProgress = {
      ...this.romanceProgress,
      stamina: Math.max(0, this.romanceProgress.stamina - 15),
      allowanceCoins: this.romanceProgress.allowanceCoins + coinReward,
      affectionMap: { ...this.romanceProgress.affectionMap, [charId]: nextAff },
      completedDateQuests: nextQuests,
    };
    saveRomanceProgressDao(this.romanceProgress);
    this.completedQuests = [...nextQuests];
    if (success) this.flags.date_cleared = true;
    this.missionScore += success ? 280 : 90;
    if (nextAff >= 65) this.callbacks.onAchievement('ach_ally_bond');
    this.spawnParticles(this.player.x, this.player.y, 20, '#fb7185', 120, 3.6, 0.75);
    this.playSfx(success ? 840 : 480, 'sine', 0.18);
    this.callbacks.onToast(
      success ? `Kencan Romantis Berhasil!` : `Momen Hangat Bersama ${charDef?.name ?? ''}`,
      `${charDef?.name ?? 'Pasangan'} +${affectionGain}% Afeksi & +${coinReward} Koin!`,
      success ? 'success' : 'info'
    );
    this.phase = 'PLAYING';
    this.emitSnapshot();
  }

  public restAtCafeOrNextDay(): void {
    const nextProg = evaluateDayAdvanceRentState(this.romanceProgress);
    this.romanceProgress = nextProg;
    const nextWeather = this.environment.autoWeatherEnabled
      ? computeSlotWeather(nextProg.dayCount, 'morning')
      : nextProg.weatherPreference ?? 'clear';
    this.romanceProgress = { ...nextProg, weatherPreference: nextWeather };
    saveRomanceProgressDao(this.romanceProgress);
    this.environment = {
      ...this.environment,
      weather: nextWeather,
      blackoutActive: false,
      blackoutSecondsLeft: 0,
      ...getEnvironmentModifiers(nextWeather, false),
    };
    this.callbacks.onWeatherChanged?.(nextWeather, 'auto');
    if (this.studioPrefs.schedulingEnabled) {
      this.studioPrefs = { ...this.studioPrefs, timeMinutes: 8 * 60 };
    }
    this.spawnParticles(this.player.x, this.player.y, 16, '#34d399', 95, 3.2, 0.65);
    this.playSfx(640, 'triangle', 0.14);
    const daysLeft = nextProg.rentState.dueDayCount - nextProg.dayCount;
    if (nextProg.rentState.overdue) {
      this.callbacks.onToast(
        `Hari ke-${nextProg.dayCount} · Sewa Jatuh Tempo!`,
        `Tagihan sewa Pekan #${nextProg.rentState.weekNumber} (¢${nextProg.rentState.rentAmount}) belum dibayar!`,
        'warning'
      );
    } else {
      this.callbacks.onToast(
        `Hari ke-${nextProg.dayCount} Dimulai`,
        `Stamina ${nextProg.stamina}%, +${15} koin dasar + bonus kontrak VIP. Tenggat sewa: ${Math.max(0, daysLeft)} hari lagi.`,
        'success'
      );
    }
    this.emitSnapshot();
  }

  public triggerEndingForChar(charId: RomanceCharacterId): void {
    const charDef = ROMANCE_CHARACTERS.find((c) => c.id === charId);
    if (!charDef) return;
    const nextEndings = this.romanceProgress.unlockedEndings.includes(charId)
      ? this.romanceProgress.unlockedEndings
      : [...this.romanceProgress.unlockedEndings, charId];
    const nextQuests = this.romanceProgress.completedDateQuests.includes('rq_ending')
      ? this.romanceProgress.completedDateQuests
      : [...this.romanceProgress.completedDateQuests, 'rq_ending'];
    this.romanceProgress = {
      ...this.romanceProgress,
      unlockedEndings: nextEndings,
      completedDateQuests: nextQuests,
    };
    saveRomanceProgressDao(this.romanceProgress);
    this.completedQuests = [...nextQuests];
    this.flags.ending_unlocked = true;
    this.missionScore += 500;
    this.spawnParticles(this.player.x, this.player.y, 28, '#fb7185', 145, 4, 0.9);
    this.playSfx(880, 'sine', 0.25);
    this.phase = 'VICTORY';
    this.callbacks.onRomanceEnding?.(charDef);
    this.emitSnapshot();
  }

  public setHackSpeedMultiplier(mult: number): void {
    this.hackSpeedMult = mult;
  }

  public addEmpCharge(delta: number): void {
    this.empCharges = Math.max(0, this.empCharges + delta);
    this.emitSnapshot();
  }

  public unlockDoorByLockpick(doorId: string): void {
    if (!this.unlockedDoorIds.includes(doorId)) {
      this.unlockedDoorIds.push(doorId);
    }
    const doorObj = this.doors.find((d) => d.id === doorId);
    if (doorObj?.requiredFlag) {
      this.flags[doorObj.requiredFlag] = true;
    }

    if (this.missionMode === 'night_infiltration') {
      this.completeQuest('nq_lockpick');
      this.romanceProgress = {
        ...this.romanceProgress,
        allowanceCoins: this.romanceProgress.allowanceCoins + 15,
      };
      saveRomanceProgressDao(this.romanceProgress);
      this.missionScore += 200;
      this.playSfx(740, 'triangle', 0.14);
      this.callbacks.onToast(
        'Kunci Kamar Dibobol!',
        `${doorObj?.label ?? 'Pintu target'} terbuka diam-diam (+15 Koin).`,
        'success'
      );
    } else {
      this.flags.has_lvl2_keycard = true;
      this.scrapEarned += 15;
      this.missionScore += 180;
      this.callbacks.onScrapEarned(15);
      this.playSfx(720, 'triangle', 0.14);
      this.callbacks.onToast(
        this.t('Kunci Dibobol', 'Lock Picked'),
        this.t('Pintu sekuriti terbuka tanpa Keycard (+15 Scrap).', 'Security door bypassed (+15 Scrap).'),
        'success'
      );
    }
    this.phase = 'PLAYING';
    this.emitSnapshot();
  }

  public finishHackMiniGame(success: boolean): void {
    if (success) {
      const skillBonus = this.progression.skills.fastHacker * 12;
      const inc = Math.round((36 + skillBonus) * this.hackSpeedMult);
      this.hackProgress = Math.min(100, this.hackProgress + inc);
      this.playSfx(520 + this.hackProgress * 4, 'square', 0.1);
      const tx = this.missionMode === 'chapter_2' ? 1090 : 1090;
      const ty = this.missionMode === 'chapter_2' ? 620 : 620;
      this.spawnParticles(tx, ty, 14, '#34d399', 95, 2.8, 0.45);
      if (this.hackProgress >= 100) {
        this.callbacks.onAchievement('ach_vip_hacker');
        this.completeQuest('q_hack');
        this.scrapEarned += 25;
        this.callbacks.onScrapEarned(25);
        const existingArchives = this.romanceProgress.decryptedArchiveIds ?? ['arch_1'];
        const nextArchive = !existingArchives.includes('arch_2')
          ? 'arch_2'
          : !existingArchives.includes('arch_3')
            ? 'arch_3'
            : null;
        let nextProg: RomanceProgressDao = {
          ...this.romanceProgress,
          decryptedArchiveIds: nextArchive ? [...existingArchives, nextArchive] : existingArchives,
          stealthPoints: (this.romanceProgress.stealthPoints ?? 0) + 15,
        };
        nextProg = pushCampusGazetteEntry(nextProg, {
          category: 'heist',
          headline: 'PERETASAN TERMINAL SUKSES: Berkas Dewan Pengawas Bocor!',
          summary: nextArchive
            ? 'Terminal server didekripsi 100% dan membuka arsip baru di Midnight Archives.'
            : 'Terminal server berhasil didekripsi tanpa meninggalkan jejak.',
          impactLabel: '+15 SP · Arsip Terdekripsi',
        });
        this.romanceProgress = nextProg;
        saveRomanceProgressDao(this.romanceProgress);
        if (nextArchive) {
          this.callbacks.onToast(
            'Midnight Archives Terbuka!',
            'Berkas dekripsi baru dapat dibaca & diputar di Ponsel In-Game.',
            'success'
          );
        }
      } else {
        this.callbacks.onToast(
          'Terminal Cipher',
          `Dekripsi ${this.hackProgress}% — Interaksi [E] lagi untuk lapisan berikutnya.`,
          'info'
        );
      }
    } else {
      // Failed cipher injection alerts nearby guard slightly
      this.playSfx(175, 'sawtooth', 0.16);
      this.callbacks.onRiskFxTriggered?.('tense_shutter');
      const near = this.guards.find((g) => g.roomId === this.activeRoomId);
      if (near && near.state !== 'STUNNED') {
        near.suspicion = Math.min(0.9, near.suspicion + 0.35);
        near.investigateTarget = { x: this.player.x, y: this.player.y };
        near.investigateTimer = 4.0;
      }
      this.romanceProgress = pushCampusGazetteEntry(
        {
          ...this.romanceProgress,
          exposureRate: Math.min(100, (this.romanceProgress.exposureRate ?? 18) + 8),
        },
        {
          category: 'blunder',
          headline: 'PERINGATAN KEAMANAN: Upaya Peretasan Terminal Terdeteksi',
          summary: 'Alarm kecil berbunyi saat penyusup gagal memecahkan cipher server malam.',
          impactLabel: 'Kecurigaan +8%',
        }
      );
      saveRomanceProgressDao(this.romanceProgress);
      this.callbacks.onToast(
        this.t('Cipher Gagal!', 'Cipher Failed!'),
        this.t('Terminal mengeluarkan bunyi alarm kecil.', 'Terminal emitted an alert chirp.'),
        'warning'
      );
    }
    this.phase = 'PLAYING';
    this.emitSnapshot();
  }

  public startMission(opts: {
    mode: MissionMode;
    studioSchema: WorldQuestSchema;
    daily?: DailyChallengeConfig | null;
    withCutscene?: boolean;
    targetRoomId?: string;
  }): void {
    this.missionMode = opts.mode;
    this.dailyConfig = opts.daily ?? null;
    this.worldSchema =
      opts.mode === 'romance_vn'
        ? ROMANCE_CAMPUS_SCHEMA
        : opts.mode === 'night_infiltration'
          ? NIGHT_INFILTRATION_WORLD_SCHEMA
          : opts.mode === 'chapter_2'
            ? CHAPTER_2_WORLD_SCHEMA
            : opts.studioSchema;
    this.doors = buildDynamicDoorsFromSchema(this.worldSchema);
    this.resetEntities(opts.mode);

    this.activeNightTargetRoomId =
      opts.mode === 'night_infiltration'
        ? opts.targetRoomId ?? NIGHT_INFILTRATION_TARGETS[0].roomId
        : null;
    this.capturedInfilRoomIds = [];

    const startRoom = this.worldSchema.rooms[0];
    this.activeRoomId =
      startRoom?.id ??
      (opts.mode === 'romance_vn'
        ? 'campus_park'
        : opts.mode === 'night_infiltration'
          ? 'infil_hallway'
          : 'room_corridor');
    this.player.x = (startRoom?.x ?? 20) + 76;
    this.player.y = (startRoom?.y ?? 20) + 178;
    this.cam.x = this.player.x + 150;
    this.cam.y = this.player.y;

    const baseEmp = this.saveSchema.stats.find((s) => s.key === 'empCharges')?.defaultValue ?? 2;
    const workshopExtraCharges = getWorkshopEffectiveBonuses(this.romanceProgress).extraTacticalCharges;
    this.empCharges =
      this.dailyConfig?.modifier === 'zero_emp'
        ? 0
        : baseEmp + this.progression.craftedGadgets.empExtra + workshopExtraCharges;
    this.decoyCharges = this.progression.craftedGadgets.decoyCharges + workshopExtraCharges;
    this.smokeCharges = this.progression.craftedGadgets.smokeCharges + workshopExtraCharges;

    this.isSneaking = false;
    this.isHiddenInLocker = false;
    this.caughtPenaltyApplied = false;
    this.activeVentHint = null;
    this.activeVantageSpotId = null;
    this.suspicion = 0;
    this.hackProgress = 0;
    this.hackSpeedMult = 1.0;
    this.photoCount = 0;
    this.elapsedSec = 0;
    this.missionScore = 100;
    this.scrapEarned = 0;
    this.chaseTriggered = false;
    this.unlockedDoorIds = [];

    if (opts.mode === 'romance_vn') {
      this.romanceProgress = loadRomanceProgressDao();
      this.completedQuests = [...this.romanceProgress.completedDateQuests];
      this.flags = {
        campus_entered: true,
        gift_given: this.romanceProgress.completedDateQuests.includes('rq_gift'),
        memory_snapped: this.romanceProgress.completedDateQuests.includes('rq_photo'),
        date_cleared: this.romanceProgress.completedDateQuests.includes('rq_date'),
        ending_unlocked: this.romanceProgress.completedDateQuests.includes('rq_ending'),
      };
      this.inventory = ROMANCE_GIFTS.map((g) => ({
        id: g.id,
        name: g.name,
        category: 'KeyItem',
        qty: this.romanceProgress.giftsInventory[g.id] ?? 0,
        maxStack: 10,
        isKeyItem: false,
        metadata: `cost=${g.cost}`,
      }));
      this.npcStates = { ...ROMANCE_CAMPUS_SCHEMA.npcInitialStates };
    } else if (opts.mode === 'night_infiltration') {
      this.romanceProgress = loadRomanceProgressDao();
      this.completedQuests = [];
      this.flags = {
        lock_yuna: false,
        lock_rina: false,
        lock_nadia: false,
        lock_kaede: false,
        lock_kaito: false,
        infil_door_opened: false,
        infil_evidence_snapped: false,
        infil_escaped: false,
      };
      this.inventory = this.saveSchema.inventoryItems.map((i) => ({ ...i }));
      this.npcStates = { ...NIGHT_INFILTRATION_WORLD_SCHEMA.npcInitialStates };
    } else {
      this.completedQuests = ['q_infiltrate'];
      this.flags = {
        ...Object.fromEntries(this.saveSchema.flags.map((f) => [f.key, f.defaultValue])),
        entered_facility: true,
      };
      this.inventory = this.saveSchema.inventoryItems.map((i) => ({ ...i }));
      this.npcStates = { ...this.worldSchema.npcInitialStates };
    }

    this.cutsceneTimer = 0;
    this.weatherShiftAcc = 0;
    const isNightBlackoutMod = this.dailyConfig?.modifier === 'blackout_night';
    const currentSlotKey = getScheduleSlotKey(
      this.studioPrefs.schedulingEnabled ? this.studioPrefs.timeMinutes : 12 * 60
    );
    const startWeather = this.environment.autoWeatherEnabled
      ? computeSlotWeather(this.romanceProgress.dayCount, currentSlotKey)
      : this.romanceProgress.weatherPreference ?? 'clear';
    this.environment = {
      ...this.environment,
      weather: startWeather,
      blackoutActive: isNightBlackoutMod,
      blackoutSecondsLeft: isNightBlackoutMod ? 45 : 0,
      ...getEnvironmentModifiers(startWeather, isNightBlackoutMod),
    };
    this.callbacks.onWeatherChanged?.(startWeather, 'auto');
    this.heatmapGrid.fill(0);
    this.perfHeatmapGrid.fill(0);

    const activeTarget = NIGHT_INFILTRATION_TARGETS.find(
      (t) => t.roomId === this.activeNightTargetRoomId
    );

    if (opts.withCutscene !== false && !this.studioPrefs.skipIntroCutscene) {
      this.phase = 'CUTSCENE';
      this.cutsceneCaption =
        opts.mode === 'romance_vn'
          ? this.t(
              'Semester Musim Semi · Taman Kampus — Yuna, Kaede, Rina, Nadia, dan Kaito menantimu sesuai jadwal kampus.',
              'Spring Semester · Campus Park — Yuna, Kaede, Rina, Nadia, and Kaito await.'
            )
          : opts.mode === 'night_infiltration'
            ? `23:45 · Operasi Kamera Malam — Bobol pintu kamar ${activeTarget?.charName ?? 'target'}, potret/rekam rahasia diam-diam [Space], lalu kabur!`
            : opts.mode === 'chapter_2'
              ? this.t(
                  'Chapter 2 · Hanggar Sektor Inti — Boss Drone Sentinel-X berpatroli di sekitar Brankas Pusat.',
                  'Chapter 2 · Core Sector — Boss Drone Sentinel-X patrols the Central Vault.'
                )
              : this.t(
                  '23:15 · Koridor Barat — Rina melaporkan sistem keamanan Sektor B aktif.',
                  '23:15 · West Corridor — Rina reports Sector B security grid is online.'
                );
    } else {
      this.phase = 'PLAYING';
      this.callbacks.onToast(
        opts.mode === 'romance_vn'
          ? 'Campus Heartbeat Dimulai'
          : opts.mode === 'night_infiltration'
            ? 'Infiltrasi Kamar Malam Dimulai'
            : this.t('Misi Dimulai', 'Mission Started'),
        opts.mode === 'romance_vn'
          ? 'Temui 5 karakter sesuai jam kampus, beri hadiah, dan raih 100% Afeksi!'
          : opts.mode === 'night_infiltration'
            ? `Target kontrak: ${activeTarget?.roomName ?? 'Kamar Karakter'}. Bobol kunci [E], rekam rahasia [Space], lalu kabur ke Koridor!`
            : opts.mode === 'chapter_2'
              ? this.t('Lumpuhkan Boss Drone Sentinel-X dan retas Brankas Pusat!', 'Disable Boss Drone Sentinel-X and hack Central Vault!')
              : this.t('Cari Keycard, foto bukti, dan retas Server VIP.', 'Find Keycard, snap evidence, and hack VIP Server.'),
        'info'
      );
    }

    this.playSfx(520, 'triangle', 0.12);
    this.emitSnapshot();
  }

  public loadFromSaveSlot(slot: {
    activeRoomId: string;
    playerX: number;
    playerY: number;
    elapsedSec: number;
    stats: Record<string, number>;
    flags: Record<string, boolean>;
    completedQuests: string[];
    inventory: SerializableInventoryItem[];
    npcStates: Record<string, NpcTargetState>;
  }): void {
    this.missionMode = 'chapter_1';
    this.resetEntities('chapter_1');
    this.player.x = slot.playerX;
    this.player.y = slot.playerY;
    this.cam = { x: slot.playerX, y: slot.playerY };
    this.activeRoomId = slot.activeRoomId;
    this.elapsedSec = slot.elapsedSec;
    this.empCharges = slot.stats.empCharges ?? 2;
    this.photoCount = slot.stats.validPhotos ?? 0;
    this.missionScore = slot.stats.missionScore ?? 0;
    this.flags = { ...slot.flags };
    this.hackProgress = slot.flags.server_decrypted ? 100 : 0;
    this.completedQuests = [...slot.completedQuests];
    this.inventory = slot.inventory.map((i) => ({ ...i }));
    this.npcStates = { ...slot.npcStates };
    this.suspicion = 0;
    this.phase = 'PLAYING';
    this.playSfx(580, 'triangle', 0.12);
    this.emitSnapshot();
  }

  public triggerEmp(): void {
    if (this.phase !== 'PLAYING') return;
    if (this.empCharges <= 0) {
      this.callbacks.onToast(
        'EMP Habis',
        this.t('Cari baterai cadangan atau craft di Safe House.', 'Find battery or craft at Safe House.'),
        'warning'
      );
      this.playSfx(180, 'sawtooth', 0.12);
      return;
    }

    this.empCharges = Math.max(0, this.empCharges - 1);
    this.inventory = this.inventory.map((item) =>
      item.id === 'item_emp' ? { ...item, qty: Math.max(0, item.qty - 1) } : item
    );
    const p = this.player;
    this.empWave = { x: p.x, y: p.y, r: 8, maxR: 205, active: true };

    let stunned = 0;
    for (const g of this.guards) {
      if (Math.hypot(g.x - p.x, g.y - p.y) <= 205) {
        g.state = 'STUNNED';
        g.stunTimer = 5.5;
        g.suspicion = Math.max(0, g.suspicion - 0.5);
        stunned++;
      }
    }
    let camDisabled = 0;
    for (const c of this.cctvs) {
      if (Math.hypot(c.x - p.x, c.y - p.y) <= 230) {
        c.disabledTimer = 7.5;
        camDisabled++;
      }
    }

    let bossHit = false;
    if (this.bossDrone.active && this.bossDrone.roomId === this.activeRoomId) {
      if (Math.hypot(this.bossDrone.x - p.x, this.bossDrone.y - p.y) <= 235) {
        this.bossDrone.shieldHp = Math.max(0, this.bossDrone.shieldHp - 1);
        this.bossDrone.disabledTimer = this.bossDrone.shieldHp === 0 ? 8.5 : 3.5;
        this.bossDrone.state = 'DISABLED';
        bossHit = true;
      }
    }

    this.spawnParticles(p.x, p.y, 20, '#38bdf8', 165, 3.6, 0.65);
    this.triggerShake(0.45);
    this.triggerHaptic([40, 25, 60]);
    this.playSfx(320, 'sawtooth', 0.22);

    if (stunned > 0 || camDisabled > 0 || bossHit) {
      this.callbacks.onAchievement('ach_emp_master');
    }

    this.callbacks.onToast(
      'EMP Jammer Aktif',
      bossHit
        ? `Boss Drone Sentinel-X terkena EMP! Perisai: ${this.bossDrone.shieldHp}/${this.bossDrone.maxShieldHp}`
        : `${stunned} Satpam lumpuh & ${camDisabled} CCTV nonaktif.`,
      'info'
    );
    this.emitSnapshot();
  }

  public triggerDecoy(): void {
    if (this.phase !== 'PLAYING') return;
    if (this.decoyCharges <= 0) {
      this.callbacks.onToast('Noise Decoy Kosong', 'Craft Noise Decoy di Safe House.', 'warning');
      return;
    }
    this.decoyCharges--;
    this.decoys.push({ x: this.player.x, y: this.player.y, ttl: 7.5, pulsePhase: 0 });
    this.playSfx(880, 'sine', 0.14);
    this.spawnParticles(this.player.x, this.player.y, 10, '#fbbf24', 75, 2.5, 0.45);

    let luredCount = 0;
    for (let idx = 0; idx < this.guards.length; idx++) {
      const g = this.guards[idx];
      const profile = getNpcPersonaProfile(g.persona ?? assignDefaultGuardPersona(g.id, idx));
      const dToDecoy = Math.hypot(g.x - this.player.x, g.y - this.player.y);
      if (g.roomId === this.activeRoomId && g.state !== 'STUNNED' && dToDecoy <= profile.decoySensitivityRadius) {
        g.investigateTarget = { x: this.player.x, y: this.player.y };
        g.investigateTimer = profile.investigateDurationSec;
        g.pauseTimer = 0;
        g.state = 'INVESTIGATE';
        luredCount++;
      }
    }
    this.callbacks.onToast(
      'Noise Decoy Terpasang',
      luredCount > 0
        ? `${luredCount} NPC terpancing suara umpan (sensitif persona Curious).`
        : 'Umpan aktif — penjaga di luar radius pendengaran.',
      'info'
    );
    this.emitSnapshot();
  }

  public triggerSmoke(): void {
    if (this.phase !== 'PLAYING') return;
    if (this.smokeCharges <= 0) {
      this.callbacks.onToast('Smoke Capsule Kosong', 'Craft Smoke Capsule di Safe House.', 'warning');
      return;
    }
    this.smokeCharges--;
    this.smokes.push({ x: this.player.x, y: this.player.y, radius: 92, ttl: 8.5 });
    this.playSfx(240, 'triangle', 0.22);
    this.spawnParticles(this.player.x, this.player.y, 18, '#94a3b8', 60, 5.0, 0.85);
    this.callbacks.onToast('Smoke Capsule Aktif', 'Asap taktis memutus garis pandang CCTV & Satpam.', 'info');
    this.emitSnapshot();
  }

  public triggerPhoto(): void {
    if (this.phase !== 'PLAYING') return;
    this.shutterAnimProgress = 1.0;
    this.callbacks.onFlash();
    this.playShutterSfx();
    this.triggerShake(0.18);
    this.triggerHaptic(22);

    const sweetSpotBonus = this.viewfinderActive && this.isLensInSweetSpot();
    const missedViewfinderTiming = this.viewfinderActive && !sweetSpotBonus;
    const weatherPhotoMult = this.environment.photoScoreMultiplier ?? 1.0;
    const focusCoinMultiplier = (sweetSpotBonus ? 1.35 : 1.0) * weatherPhotoMult;

    if (missedViewfinderTiming) {
      const roomGuard = this.guards.find((g) => g.roomId === this.activeRoomId);
      if (roomGuard && roomGuard.state !== 'STUNNED') {
        roomGuard.suspicion = Math.min(0.95, roomGuard.suspicion + 0.35);
        roomGuard.investigateTarget = { x: this.player.x, y: this.player.y };
        roomGuard.investigateTimer = 4.5;
      }
      this.suspicion = Math.min(0.95, this.suspicion + 0.28);
      this.callbacks.onRiskFxTriggered?.('tense_shutter');
      this.romanceProgress = pushCampusGazetteEntry(
        {
          ...this.romanceProgress,
          exposureRate: Math.min(100, (this.romanceProgress.exposureRate ?? 18) + 10),
          socialPressureScore: Math.min(100, (this.romanceProgress.socialPressureScore ?? 15) + 6),
        },
        {
          category: 'blunder',
          headline: 'KILATAN LENSA CEROBOH: Pemotretan Meleset Memicu Kecurigaan!',
          summary: 'Rana kamera berbunyi di luar fokus Viewfinder sehingga menarik perhatian sekitar.',
          impactLabel: 'Kecurigaan +10% · Tense Shutter',
        }
      );
      saveRomanceProgressDao(this.romanceProgress);
      this.callbacks.onToast(
        'Timing Viewfinder Meleset!',
        'Reticle di luar zona hijau! Kecurigaan melonjak drastis.',
        'warning'
      );
    }

    const p = this.player;
    this.spawnParticles(
      p.x,
      p.y,
      14,
      this.missionMode === 'romance_vn' ? '#fda4af' : '#e0f2fe',
      115,
      3.0,
      0.5
    );
    const cameraSpecs = getCameraEffectiveSpecs(
      this.romanceProgress.cameraGear,
      this.romanceProgress.stealthSkills,
      this.romanceProgress.rentState.vipTier,
      this.romanceProgress.workshopUpgrades
    );
    const rangeBoost =
      this.progression.skills.wideScanner * 22 + Math.max(0, cameraSpecs.lensRangePx - 155);

    let dataUrl = '';
    if (this.canvas) {
      try {
        dataUrl = this.canvas.toDataURL('image/png');
      } catch {
        dataUrl = '';
      }
    }

    const roomLabel =
      this.worldSchema.rooms.find((r) => r.id === this.activeRoomId)?.name ?? this.activeRoomId;
    const slotKey = getScheduleSlotKey(
      this.studioPrefs.schedulingEnabled ? this.studioPrefs.timeMinutes : 12 * 60
    );

    if (this.missionMode === 'night_infiltration') {
      const target = NIGHT_INFILTRATION_TARGETS.find((t) => t.roomId === this.activeRoomId);
      const roomGuard = this.guards.find((g) => g.roomId === this.activeRoomId);
      const effMin = this.studioPrefs.schedulingEnabled ? this.studioPrefs.timeMinutes : 23 * 60;
      const aim = this.evaluateRecCameraAim(effMin);
      const snapRadius = aim?.maxRangePx ?? (148 + rangeBoost);
      const nearTargetSecret =
        target && Math.hypot(target.targetX - p.x, target.targetY - p.y) <= snapRadius;
      const nearTargetChar =
        roomGuard && Math.hypot(roomGuard.x - p.x, roomGuard.y - p.y) <= snapRadius;

      if (target && (nearTargetSecret || nearTargetChar)) {
        const isBlindSpotClean = aim ? aim.inBlindSpot : true;
        if (!isBlindSpotClean && roomGuard && roomGuard.state !== 'STUNNED') {
          roomGuard.suspicion = Math.min(0.95, roomGuard.suspicion + 0.42);
          roomGuard.investigateTarget = { x: p.x, y: p.y };
          roomGuard.investigateTimer = 4.5;
          const pen = applyTieredAffectionPenalty(this.romanceProgress, target.charId, {
            source: 'caught_camera_cone',
            reason: `Memotret langsung dari sudut depan (${aim?.angleDeltaDeg ?? 0}°) di ${target.roomName}`,
            roomId: target.roomId,
            slotKey: 'night',
          });
          this.romanceProgress = pen.nextProgress;
          saveRomanceProgressDao(this.romanceProgress);
          this.callbacks.onToast(
            'Terdeteksi Sudut Pandang NPC!',
            `Kamu memotret dari sudut depan (${aim?.angleDeltaDeg ?? 0}°)! ${pen.summary}.`,
            'warning'
          );
        }

        this.photoCount++;
        const isNewRoom = !this.capturedInfilRoomIds.includes(target.roomId);
        if (isNewRoom) {
          this.capturedInfilRoomIds.push(target.roomId);
        }
        const stealthCleanShot = isBlindSpotClean && this.suspicion < 0.4;
        const rawHeat = stealthCleanShot ? Math.max(14, target.suspicionRisk - 10) : target.suspicionRisk + 26;
        const mediaSave = recordCapturedNightMedia(this.romanceProgress, {
          title: nearTargetSecret
            ? `${target.secretLabel} · ${target.charName}`
            : `Potret Diam-Diam ${target.charName}`,
          mediaType: target.mediaType,
          roomId: target.roomId,
          targetName: target.charName,
          baseRewardCoins: Math.round(
            (nearTargetSecret ? target.baseRewardCoins : Math.round(target.baseRewardCoins * 0.8)) *
              focusCoinMultiplier
          ),
          estimatedViews: Math.round(
            (nearTargetSecret ? target.estimatedViews : Math.round(target.estimatedViews * 0.85)) *
              focusCoinMultiplier
          ),
          stealthBonus: stealthCleanShot || sweetSpotBonus,
          slotKey: 'night',
          suspicionHeat: rawHeat,
          distancePx: aim?.distancePx,
          angleDeltaDeg: aim?.angleDeltaDeg,
          thumbnailDataUrl: dataUrl || undefined,
        });
        const stealthSpGain = Math.round(
          (stealthCleanShot ? 10 : 5) *
            (this.environment.stealthScoreMultiplier ?? 1.0) *
            (sweetSpotBonus ? 1.35 : 1.0)
        );
        let nextNightProg: RomanceProgressDao = mediaSave.ok ? mediaSave.nextProgress : this.romanceProgress;
        if (sweetSpotBonus) {
          const prevCharAff = nextNightProg.affectionMap[target.charId] ?? 30;
          nextNightProg = {
            ...nextNightProg,
            affectionMap: {
              ...nextNightProg.affectionMap,
              [target.charId]: Math.min(100, prevCharAff + 6),
            },
          };
        }
        const fragRes = tryUnlockMemoryFragmentForContext(nextNightProg, target.roomId, target.charId);
        nextNightProg = fragRes.nextProgress;
        if (fragRes.unlocked) {
          this.callbacks.onToast(
            'Fragmen Memori Terbuka!',
            `${fragRes.unlocked.title} tersimpan di tab Memori Ponsel.`,
            'success'
          );
        }
        if (stealthCleanShot || sweetSpotBonus) {
          nextNightProg = pushCampusGazetteEntry(nextNightProg, {
            category: 'heist',
            headline: `SCOOP EKSKLUSIF: Bukti Rahasia ${target.charName} Terekam Tanpa Jejak`,
            summary: sweetSpotBonus
              ? 'Jepretan Perfect Timing menghasilkan detail tajam untuk investigasi CaseMap.'
              : `Foto senyap dari ${target.roomName} meningkatkan pamor CampusTube.`,
            impactLabel: `+${stealthSpGain} SP${sweetSpotBonus ? ' · Perfect Timing' : ''}`,
          });
        }
        const existingNightArch = nextNightProg.decryptedArchiveIds ?? ['arch_1'];
        if (!existingNightArch.includes('arch_2')) {
          nextNightProg = {
            ...nextNightProg,
            decryptedArchiveIds: [...existingNightArch, 'arch_2'],
          };
        }
        this.romanceProgress = {
          ...nextNightProg,
          stealthPoints: (nextNightProg.stealthPoints ?? 0) + stealthSpGain,
        };
        if (
          (this.romanceProgress.alibiHeatRisk ?? 0) >= 100 &&
          !this.romanceProgress.consequenceState?.activePenalty
        ) {
          const raid = applyEmergencyConsequence(this.romanceProgress, 'heat_raid', this.activeRoomId);
          this.romanceProgress = raid.nextProgress;
          this.callbacks.onEmergencyConsequence?.('heat_raid', raid.summary);
        }
        saveRomanceProgressDao(this.romanceProgress);
        if (dataUrl) {
          this.callbacks.onPhotoCaptured(
            dataUrl,
            `${target.roomName} · ${target.charName}`,
            true
          );
        }
        const shutterNoise = Math.max(
          0.05,
          0.26 -
            (this.romanceProgress.stealthSkills?.silentShutter ?? 0) * 0.05 -
            (this.romanceProgress.cameraGear.silentShutterLevel ?? 0) * 0.05
        );
        if (roomGuard && roomGuard.state !== 'STUNNED' && isBlindSpotClean) {
          roomGuard.suspicion = Math.min(0.88, roomGuard.suspicion + shutterNoise);
        }
        this.missionScore += Math.round((isNewRoom ? (stealthCleanShot ? 280 : 180) : 90) * weatherPhotoMult);
        this.completeQuest('nq_snap_secret');
        this.callbacks.onAchievement('ach_first_photo');
        if (isBlindSpotClean) {
          const bonusTag =
            this.environment.bonusLabel && weatherPhotoMult > 1
              ? ` · ${this.environment.bonusLabel}`
              : '';
          this.callbacks.onToast(
            mediaSave.ok ? `Rahasia ${target.charName} Terekam!` : 'Memori DSLR Penuh!',
            mediaSave.ok
              ? `Jarak ${aim?.distancePx ?? 0}px · Sudut ${aim?.angleDeltaDeg ?? 180}° aman · +${stealthSpGain} SP Workshop${bonusTag}!`
              : `${mediaSave.message} (+${stealthSpGain} SP Workshop)`,
            mediaSave.ok ? 'success' : 'warning'
          );
        }
      } else {
        this.callbacks.onToast(
          'Di Luar Jarak Lensa Kamera',
          target
            ? `Jarak ${aim?.distancePx ?? '?'}px > batas lensa ${snapRadius}px. Dekati ${target.secretLabel} atau upgrade Lensa/Night-Vision.`
            : 'Bobol pintu kamar karakter terlebih dahulu, lalu bidik objek rahasia atau karakter di dalamnya.',
          'warning'
        );
      }
      this.emitSnapshot();
      return;
    }

    if (this.missionMode === 'romance_vn') {
      const nearChar = ROMANCE_CHARACTERS.find((c) => {
        const slot = c.schedule[slotKey];
        return slot.roomId === this.activeRoomId && Math.hypot(slot.x - p.x, slot.y - p.y) < 165 + rangeBoost;
      });
      this.photoCount++;
      if (nearChar) {
        this.missionScore += sweetSpotBonus ? 220 : 150;
        const usedFilm = (this.romanceProgress.giftsInventory.instax_film ?? 0) > 0;
        const affBoost = (usedFilm ? 10 : 6) + (sweetSpotBonus ? 6 : 0);
        const nextQuests = this.romanceProgress.completedDateQuests.includes('rq_photo')
          ? this.romanceProgress.completedDateQuests
          : [...this.romanceProgress.completedDateQuests, 'rq_photo'];
        const prevAff = this.romanceProgress.affectionMap[nearChar.id] ?? 0;
        const nextAff = Math.min(100, prevAff + affBoost);
        let updatedProg: RomanceProgressDao = {
          ...this.romanceProgress,
          stamina: Math.max(0, this.romanceProgress.stamina - 4),
          affectionMap: { ...this.romanceProgress.affectionMap, [nearChar.id]: nextAff },
          completedDateQuests: nextQuests,
        };
        const mediaSave = recordCapturedNightMedia(updatedProg, {
          title: `Potret ${nearChar.name} · ${roomLabel}`,
          mediaType: 'photo',
          roomId: this.activeRoomId,
          targetName: nearChar.name,
          baseRewardCoins: Math.round(32 * focusCoinMultiplier),
          estimatedViews: Math.round(980 * focusCoinMultiplier),
          stealthBonus: slotKey === 'night' || sweetSpotBonus,
          slotKey,
          thumbnailDataUrl: dataUrl || undefined,
        });
        if (mediaSave.ok) {
          updatedProg = mediaSave.nextProgress;
        }
        const fragRes = tryUnlockMemoryFragmentForContext(updatedProg, this.activeRoomId, nearChar.id);
        updatedProg = fragRes.nextProgress;
        if (sweetSpotBonus) {
          updatedProg = pushCampusGazetteEntry(updatedProg, {
            category: 'romance',
            headline: `LENSA EMAS KAMPUS: Potret Sempurna ${nearChar.name} Viral`,
            summary: `Jepretan Perfect Timing bersama ${nearChar.name} di ${roomLabel} memikat pembaca Gazette.`,
            impactLabel: `Afeksi +${affBoost}%`,
          });
        }
        this.romanceProgress = updatedProg;
        saveRomanceProgressDao(this.romanceProgress);
        this.completedQuests = [...nextQuests];
        this.flags.memory_snapped = true;
        if (dataUrl) {
          this.callbacks.onPhotoCaptured(dataUrl, `${roomLabel} · ${nearChar.name}`, true);
        }
        this.callbacks.onAchievement('ach_first_photo');
        if (fragRes.unlocked) {
          this.callbacks.onToast(
            'Fragmen Memori Terbuka!',
            `${fragRes.unlocked.title} bisa diputar di Ponsel -> tab Memori.`,
            'success'
          );
        } else {
          this.callbacks.onToast(
            sweetSpotBonus
              ? `PERFECT TIMING! Potret ${nearChar.name}`
              : `Foto Kenangan Bersama ${nearChar.name}!`,
            `Tersimpan ke Album CG & Portal REC (+${affBoost}% Afeksi · Total ${nextAff}%).`,
            'success'
          );
        }
      } else {
        this.missionScore += 40;
        const mediaSave = recordCapturedNightMedia(this.romanceProgress, {
          title: `Suasana ${roomLabel}`,
          mediaType: 'photo',
          roomId: this.activeRoomId,
          targetName: roomLabel,
          baseRewardCoins: 20,
          estimatedViews: 520,
          stealthBonus: slotKey === 'night',
          slotKey,
          thumbnailDataUrl: dataUrl || undefined,
        });
        if (mediaSave.ok) {
          this.romanceProgress = mediaSave.nextProgress;
          saveRomanceProgressDao(this.romanceProgress);
        }
        if (dataUrl) {
          this.callbacks.onPhotoCaptured(dataUrl, roomLabel, false);
        }
        this.callbacks.onToast(
          'Foto Kampus Tersimpan',
          mediaSave.ok
            ? 'Foto masuk memori DSLR (siap diunggah di Portal REC)!'
            : mediaSave.message,
          mediaSave.ok ? 'info' : 'warning'
        );
      }
      this.emitSnapshot();
      return;
    }

    const nearEvidence1 = Math.hypot(p.x - 960, p.y - 300) < 98 + rangeBoost;
    const nearEvidence2 = Math.hypot(p.x - 940, p.y - 720) < 98 + rangeBoost;
    const nearGuard = this.guards.some(
      (g) => Math.hypot(g.x - p.x, g.y - p.y) < 165 + rangeBoost
    );
    const validEvidence = nearEvidence1 || nearEvidence2;

    if (validEvidence || nearGuard) {
      this.photoCount++;
      this.missionScore += Math.round(120 * weatherPhotoMult);
      const chapterSpGain = Math.round(
        (validEvidence ? 6 : 3) * (this.environment.stealthScoreMultiplier ?? 1.0)
      );
      const mediaSave = recordCapturedNightMedia(this.romanceProgress, {
        title: validEvidence ? `Bukti Rahasia · ${roomLabel}` : `Rekaman Patroli · ${roomLabel}`,
        mediaType: validEvidence ? 'video' : 'photo',
        roomId: this.activeRoomId,
        targetName: validEvidence ? 'Dokumen Rahasia' : 'Patroli Keamanan',
        baseRewardCoins: Math.round((validEvidence ? 62 : 42) * focusCoinMultiplier),
        estimatedViews: Math.round((validEvidence ? 1950 : 1200) * focusCoinMultiplier),
        stealthBonus: this.suspicion < 0.35 || sweetSpotBonus,
        slotKey,
        thumbnailDataUrl: dataUrl || undefined,
      });
      if (mediaSave.ok) {
        this.romanceProgress = {
          ...mediaSave.nextProgress,
          stealthPoints: (mediaSave.nextProgress.stealthPoints ?? 0) + chapterSpGain,
        };
        saveRomanceProgressDao(this.romanceProgress);
      } else {
        this.romanceProgress = {
          ...this.romanceProgress,
          stealthPoints: (this.romanceProgress.stealthPoints ?? 0) + chapterSpGain,
        };
        saveRomanceProgressDao(this.romanceProgress);
      }
      if (dataUrl) {
        this.callbacks.onPhotoCaptured(dataUrl, roomLabel, validEvidence);
      }
      if (validEvidence) {
        this.callbacks.onAchievement('ach_first_photo');
        this.completeQuest('q_photo');
      } else {
        this.callbacks.onToast(
          'DSLR Capture',
          mediaSave.ok
            ? `Foto patroli masuk Portal REC (+${chapterSpGain} SP Workshop).`
            : `${mediaSave.message} (+${chapterSpGain} SP)`,
          mediaSave.ok ? 'info' : 'warning'
        );
      }
    } else {
      this.callbacks.onToast('DSLR Flash', 'Arahkan lebih dekat ke Dokumen Bukti atau Satpam.', 'warning');
    }
    this.emitSnapshot();
  }

  public handleCanvasClick(canvasX: number, canvasY: number): void {
    if (this.phase !== 'PLAYING') return;
    const vpW = this.canvas?.width ?? 680;
    const vpH = this.canvas?.height ?? 420;
    const worldX = canvasX + this.cam.x - vpW / 2;
    const worldY = canvasY + this.cam.y - vpH / 2;

    if (this.missionMode === 'romance_vn') {
      const slotKey = getScheduleSlotKey(
        this.studioPrefs.schedulingEnabled ? this.studioPrefs.timeMinutes : 12 * 60
      );
      for (const ch of ROMANCE_CHARACTERS) {
        const slot = ch.schedule[slotKey];
        if (slot.roomId === this.activeRoomId && Math.hypot(worldX - slot.x, worldY - slot.y) < 42) {
          this.callbacks.onTriggerRomanceDialogue?.(ch, slot);
          return;
        }
      }
      return;
    }

    if (this.missionMode === 'chapter_1' || this.missionMode === 'daily_challenge') {
      if (Math.hypot(worldX - 110, worldY - 100) < 42 && Math.hypot(this.player.x - 110, this.player.y - 100) < 110) {
        this.callbacks.onTriggerDialogue('rina_leader');
        return;
      }
      if (Math.hypot(worldX - 665, worldY - 725) < 42 && Math.hypot(this.player.x - 665, this.player.y - 725) < 110) {
        this.callbacks.onTriggerDialogue('bima_archivist');
        return;
      }
    }
  }

  public triggerContextAction(): void {
    if (this.phase !== 'PLAYING') return;
    const p = this.player;

    if (this.missionMode === 'romance_vn') {
      const slotKey = getScheduleSlotKey(
        this.studioPrefs.schedulingEnabled ? this.studioPrefs.timeMinutes : 12 * 60
      );

      // 1. Romance NPCs based on 24h Schedule
      for (const ch of ROMANCE_CHARACTERS) {
        const slot = ch.schedule[slotKey];
        if (slot.roomId === this.activeRoomId && Math.hypot(p.x - slot.x, p.y - slot.y) < 72) {
          this.callbacks.onTriggerRomanceDialogue?.(ch, slot);
          return;
        }
      }

      // 2. Campus Gift Shop Stall (445, 290) in campus_park
      if (this.activeRoomId === 'campus_park' && Math.hypot(p.x - 445, p.y - 290) < 68) {
        this.callbacks.onOpenGiftShop?.();
        return;
      }

      // 3. Cafe Rest / Next Day Table (1080, 120) in campus_cafe
      if (this.activeRoomId === 'campus_cafe' && Math.hypot(p.x - 1080, p.y - 120) < 68) {
        this.restAtCafeOrNextDay();
        return;
      }

      // 4. Observatory Finale Telescope (155, 620) in campus_observatory
      if (this.activeRoomId === 'campus_observatory' && Math.hypot(p.x - 155, p.y - 620) < 82) {
        const readyChar = ROMANCE_CHARACTERS.find(
          (c) => (this.romanceProgress.affectionMap[c.id] ?? 0) >= 100
        );
        if (readyChar) {
          this.triggerEndingForChar(readyChar.id);
        } else {
          const top = ROMANCE_CHARACTERS.slice().sort(
            (a, b) =>
              (this.romanceProgress.affectionMap[b.id] ?? 0) -
              (this.romanceProgress.affectionMap[a.id] ?? 0)
          )[0];
          const topScore = top ? this.romanceProgress.affectionMap[top.id] ?? 0 : 0;
          this.callbacks.onToast(
            'Observatorium Menanti',
            `Capai 100% Afeksi dengan salah satu karakter dulu (${top?.name ?? 'Rina'}: ${topScore}%).`,
            'warning'
          );
        }
        return;
      }
      const campusVantage = VANTAGE_SPOTS_CATALOG.find(
        (v) => v.roomId === this.activeRoomId && Math.hypot(p.x - v.x, p.y - v.y) < 56
      );
      if (campusVantage) {
        const res = applyDiscoverVantageSpot(this.romanceProgress, campusVantage.id);
        this.romanceProgress = res.nextProgress;
        saveRomanceProgressDao(this.romanceProgress);
        this.spawnParticles(campusVantage.x, campusVantage.y, 12, '#34d399', 80, 2.8, 0.45);
        this.playSfx(740, 'triangle', 0.12);
        this.callbacks.onToast('Titik Pengintaian', res.message, res.alreadyMapped ? 'info' : 'success');
        this.emitSnapshot();
        return;
      }
      return;
    }

    if (this.missionMode === 'night_infiltration') {
      // 0A. Toggle exit locker if currently hidden inside one
      if (this.isHiddenInLocker) {
        this.isHiddenInLocker = false;
        this.playSfx(360, 'sine', 0.08);
        this.callbacks.onToast('Keluar Loker', 'Kamu kembali keluar dari tempat persembunyian.', 'info');
        this.emitSnapshot();
        return;
      }

      // 0B. Enter hiding locker nearby
      const nearLocker = this.lockers.find(
        (lk) => lk.roomId === this.activeRoomId && Math.hypot(p.x - lk.x, p.y - lk.y) < 48
      );
      if (nearLocker) {
        this.isHiddenInLocker = true;
        this.isSneaking = true;
        this.suspicion = Math.max(0, this.suspicion - 0.15);
        this.playSfx(300, 'triangle', 0.09);
        this.callbacks.onToast(
          `Bersembunyi: ${nearLocker.label}`,
          'Terlindung dari sapuan kerucut pandang & CCTV. Tekan [E] lagi untuk keluar.',
          'success'
        );
        this.emitSnapshot();
        return;
      }

      // 0C. Multi-floor Ventilation Shaft Shortcut
      const nearVent = this.vents.find(
        (vt) => vt.fromRoomId === this.activeRoomId && Math.hypot(p.x - vt.x, p.y - vt.y) < 52
      );
      if (nearVent) {
        this.activeRoomId = nearVent.toRoomId;
        this.player.x = nearVent.spawnX;
        this.player.y = nearVent.spawnY;
        this.doorCooldown = 0.6;
        this.playSfx(540, 'sine', 0.1);
        this.spawnParticles(this.player.x, this.player.y, 10, '#38bdf8', 75, 2.5, 0.4);
        this.callbacks.onToast('Jalur Ventilasi Multi-Lantai', `Menyelinap melalui ${nearVent.label}`, 'success');
        this.emitSnapshot();
        return;
      }

      // 0D. Secret Vantage Spot Mapping
      const nearVantage = VANTAGE_SPOTS_CATALOG.find(
        (v) => v.roomId === this.activeRoomId && Math.hypot(p.x - v.x, p.y - v.y) < 52
      );
      if (nearVantage) {
        const res = applyDiscoverVantageSpot(this.romanceProgress, nearVantage.id);
        this.romanceProgress = res.nextProgress;
        saveRomanceProgressDao(this.romanceProgress);
        this.spawnParticles(nearVantage.x, nearVantage.y, 12, '#fbbf24', 85, 2.8, 0.45);
        this.playSfx(760, 'triangle', 0.12);
        this.callbacks.onToast(
          'Pemetaan Titik Intai',
          res.message,
          res.alreadyMapped ? 'info' : 'success'
        );
        this.emitSnapshot();
        return;
      }

      // 1. Locked Door Lockpick Opportunity
      for (const door of this.doors) {
        if (
          door.fromRoomId === this.activeRoomId &&
          door.requiredFlag &&
          !this.flags[door.requiredFlag] &&
          !this.unlockedDoorIds.includes(door.id)
        ) {
          const cx = door.x + door.w / 2;
          const cy = door.y + door.h / 2;
          if (Math.hypot(p.x - cx, p.y - cy) < 58) {
            this.phase = 'MINI_GAME';
            this.callbacks.onTriggerLockpickMiniGame(door);
            this.emitSnapshot();
            return;
          }
        }
      }

      // 2. Exit Extraction Point in Koridor Utama (95, 315)
      if (this.activeRoomId === 'infil_hallway' && Math.hypot(p.x - 95, p.y - 315) < 72) {
        if (this.capturedInfilRoomIds.length > 0) {
          if (!this.chaseTriggered) this.callbacks.onAchievement('ach_ghost_clear');
          this.completeQuest('nq_escape');
          const extractSp = Math.round(
            (12 + (!this.chaseTriggered ? 8 : 0)) * (this.environment.stealthScoreMultiplier ?? 1.0)
          );
          this.romanceProgress = {
            ...this.romanceProgress,
            allowanceCoins: this.romanceProgress.allowanceCoins + 35,
            campusReputation: Math.min(100, (this.romanceProgress.campusReputation ?? 20) + 4),
            skillPoints: (this.romanceProgress.skillPoints ?? 0) + 1,
            stealthPoints: (this.romanceProgress.stealthPoints ?? 0) + extractSp,
          };
          saveRomanceProgressDao(this.romanceProgress);
          this.phase = 'VICTORY';
          this.callbacks.onMissionVictory({
            missionMode: this.missionMode,
            elapsedSec: this.elapsedSec,
            missionScore: Math.round(
              (this.missionScore + this.capturedInfilRoomIds.length * 140) *
                (this.environment.stealthScoreMultiplier ?? 1.0)
            ),
            ghostClear: !this.chaseTriggered,
            scrapEarned: 35,
          });
          this.emitSnapshot();
        } else {
          this.callbacks.onToast(
            'Belum Ada Rekaman Rahasia',
            'Bobol minimal 1 kamar karakter dan potret/rekam rahasia [Space] sebelum kabur!',
            'warning'
          );
        }
        return;
      }

      this.callbacks.onToast(
        'Tips Infiltrasi',
        'Gunakan [E] untuk Lockpick, Loker Persembunyian, Ventilasi, atau Titik Intai; [Space] untuk memotret; [C] tanam Spy Cam.',
        'info'
      );
      return;
    }

    // 1. Scrap pickups nearby
    for (const sc of this.scraps) {
      if (!sc.collected && Math.hypot(p.x - sc.x, p.y - sc.y) < 52) {
        sc.collected = true;
        const quickBonus = (this.romanceProgress.stealthSkills?.quickHands ?? 0) * 2;
        const totalScrap = sc.amount + quickBonus;
        this.scrapEarned += totalScrap;
        this.callbacks.onScrapEarned(totalScrap);
        this.spawnParticles(sc.x, sc.y, 10, '#fbbf24', 85, 2.8, 0.45);
        this.playSfx(760, 'sine', 0.09);
        this.callbacks.onToast(
          'Intel Scrap',
          quickBonus > 0
            ? `+${totalScrap} Intel Scrap (Bonus Tangan Cekatan +${quickBonus}).`
            : `+${totalScrap} Intel Scrap untuk Safe House.`,
          'success'
        );
        this.emitSnapshot();
        return;
      }
    }

    // 2. Keycard pickup (1080, 95)
    if (!this.flags.has_lvl2_keycard && Math.hypot(p.x - 1080, p.y - 95) < 58) {
      if (!this.inventory.some((i) => i.id === 'item_card_lvl2')) {
        this.inventory.push({
          id: 'item_card_lvl2',
          name: 'Keycard Sektor B',
          category: 'KeyItem',
          qty: 1,
          maxStack: 1,
          isKeyItem: true,
          metadata: 'unlocks=vault',
        });
      }
      this.spawnParticles(1080, 95, 14, '#fbbf24', 95, 3, 0.5);
      this.completeQuest('q_keycard');
      this.emitSnapshot();
      return;
    }

    // 3. EMP Refill (720, 320)
    if (!this.flags.emp_refill_taken && Math.hypot(p.x - 720, p.y - 320) < 52) {
      this.flags.emp_refill_taken = true;
      if (this.dailyConfig?.modifier !== 'zero_emp') {
        this.empCharges++;
        this.inventory = this.inventory.map((i) =>
          i.id === 'item_emp' ? { ...i, qty: i.qty + 1 } : i
        );
      }
      this.spawnParticles(720, 320, 12, '#38bdf8', 90, 2.8, 0.45);
      this.playSfx(680, 'sine', 0.1);
      this.callbacks.onToast('EMP Supply', '+1 Baterai EMP diambil.', 'success');
      this.emitSnapshot();
      return;
    }

    // 4. Locked Door Lockpick Opportunity (if standing right next to a locked door)
    for (const door of this.doors) {
      if (
        door.fromRoomId === this.activeRoomId &&
        door.requiredFlag &&
        !this.flags[door.requiredFlag] &&
        !this.unlockedDoorIds.includes(door.id)
      ) {
        const cx = door.x + door.w / 2;
        const cy = door.y + door.h / 2;
        if (Math.hypot(p.x - cx, p.y - cy) < 54) {
          this.phase = 'MINI_GAME';
          this.callbacks.onTriggerLockpickMiniGame(door);
          this.emitSnapshot();
          return;
        }
      }
    }

    // 5. NPC Rina (110, 100)
    if (Math.hypot(p.x - 110, p.y - 100) < 66) {
      this.callbacks.onTriggerDialogue('rina_leader');
      return;
    }

    // 6. NPC Bima (665, 725)
    if (Math.hypot(p.x - 665, p.y - 725) < 66) {
      this.callbacks.onTriggerDialogue('bima_archivist');
      return;
    }

    // 7. VIP Terminal Hack -> Opens Interactive Cipher Mini-Game!
    if (!this.flags.server_decrypted && Math.hypot(p.x - 1090, p.y - 620) < 68) {
      this.phase = 'MINI_GAME';
      this.callbacks.onTriggerHackMiniGame();
      this.emitSnapshot();
      return;
    }

    // 8. Extraction Helipad (155, 620)
    if (Math.hypot(p.x - 155, p.y - 620) < 82) {
      if (this.flags.server_decrypted && this.flags.evidence_photographed) {
        if (!this.chaseTriggered) this.callbacks.onAchievement('ach_ghost_clear');
        const chapterClearSp = Math.round(
          (10 + (!this.chaseTriggered ? 6 : 0)) * (this.environment.stealthScoreMultiplier ?? 1.0)
        );
        this.romanceProgress = {
          ...this.romanceProgress,
          stealthPoints: (this.romanceProgress.stealthPoints ?? 0) + chapterClearSp,
        };
        saveRomanceProgressDao(this.romanceProgress);
        this.completeQuest('q_extract');
        this.phase = 'VICTORY';
        this.callbacks.onMissionVictory({
          missionMode: this.missionMode,
          elapsedSec: this.elapsedSec,
          missionScore: Math.round(
            (this.missionScore + (this.dailyConfig?.scoreBonus ?? 0)) *
              (this.environment.stealthScoreMultiplier ?? 1.0)
          ),
          ghostClear: !this.chaseTriggered,
          scrapEarned: this.scrapEarned + 30,
        });
        this.emitSnapshot();
      } else {
        this.callbacks.onToast(
          'Ekstraksi Terkunci',
          'Retas Server VIP DAN foto minimal 1 Bukti terlebih dahulu!',
          'warning'
        );
      }
    }
  }

  public toggleReplayRecording(): void {
    if (!this.isRecordingReplay) {
      this.recordedFrames = [];
      this.recordStartTs = performance.now();
      this.lastRecordTs = 0;
      this.prevRecordedSuspicion = this.suspicion;
      this.isRecordingReplay = true;
      this.callbacks.onToast('Replay 5Hz Recorder', 'Rekaman frame stealth dimulai.', 'info');
    } else {
      this.isRecordingReplay = false;
      if (this.recordedFrames.length > 0 && this.callbacks.onReplaySaved) {
        this.callbacks.onReplaySaved({
          id: `engine_replay_${Date.now()}`,
          name: `Misi ${this.missionMode} (${this.recordedFrames.length}f)`,
          source: 'sandbox',
          createdAt: new Date().toLocaleTimeString('id-ID', { hour12: false }),
          frames: [...this.recordedFrames],
        });
        this.callbacks.onToast(
          'Replay Tersimpan',
          `${this.recordedFrames.length} frame dikirim ke Replay Debugger.`,
          'success'
        );
      }
    }
    this.emitSnapshot();
  }

  private completeQuest(questId: string): void {
    if (this.completedQuests.includes(questId)) return;
    this.completedQuests.push(questId);
    const node = this.worldSchema.quests.find((q) => q.id === questId);
    if (node) {
      if (node.rewardFlag) this.flags[node.rewardFlag] = true;
      if (node.npcTrigger?.npcId) {
        this.npcStates[node.npcTrigger.npcId] = node.npcTrigger.targetState;
      }
      this.missionScore += 250;
    }
    this.playSfx(740, 'triangle', 0.14);
    this.callbacks.onQuestCompleted(questId);
  }

  private resetEntities(mode: MissionMode): void {
    this.obstacles =
      mode === 'romance_vn'
        ? ROMANCE_OBSTACLES
        : mode === 'night_infiltration'
          ? NIGHT_INFIL_OBSTACLES
          : mode === 'chapter_2'
            ? CH2_OBSTACLES
            : CH1_OBSTACLES;
    const speedMult = this.dailyConfig?.modifier === 'overclocked_patrol' ? 1.25 : 1.0;

    if (mode === 'romance_vn') {
      this.guards = [];
      this.cctvs = [];
      this.scraps = [];
      this.lockers = [];
      this.vents = [];
      this.bossDrone.active = false;
      this.decoys = [];
      this.smokes = [];
      this.particles = [];
      this.empWave.active = false;
      return;
    }

    if (mode === 'night_infiltration') {
      this.guards = [
        {
          id: 'infil_guard_hall',
          name: 'Satpam Koridor Kos',
          roomId: 'infil_hallway',
          x: 280,
          y: 165,
          angle: Math.PI,
          waypoints: [
            { x: 295, y: 155 },
            { x: 295, y: 345 },
            { x: 145, y: 345 },
            { x: 145, y: 165 },
          ],
          wpIdx: 0,
          speed: 52,
          state: 'PATROL',
          suspicion: 0,
          stunTimer: 0,
          investigateTarget: null,
          investigateTimer: 0,
        },
        ...NIGHT_INFILTRATION_TARGETS.map((t) => ({
          id: `occupant_${t.charId}`,
          name: `${t.charName} (Penghuni)`,
          roomId: t.roomId,
          x: t.charX,
          y: t.charY,
          angle: 0,
          waypoints: [
            { x: t.charX - 42, y: t.charY },
            { x: t.charX + 42, y: t.charY },
            { x: t.charX + 42, y: t.charY + 46 },
            { x: t.charX - 42, y: t.charY + 46 },
          ],
          wpIdx: 0,
          speed: 36 + t.lockDifficulty * 6,
          state: 'PATROL' as const,
          suspicion: 0,
          stunTimer: 0,
          investigateTarget: null,
          investigateTimer: 0,
        })),
      ];
      this.cctvs = [
        {
          id: 'cctv_rina',
          roomId: 'infil_rina_room',
          x: 1185,
          y: 55,
          baseAngle: Math.PI * 0.75,
          sweepRange: 0.72,
          sweepSpeed: 1.05,
          range: 170,
          fovRad: 0.65,
          disabledTimer: 0,
        },
        {
          id: 'cctv_kaede',
          roomId: 'infil_kaede_study',
          x: 425,
          y: 445,
          baseAngle: Math.PI * 0.25,
          sweepRange: 0.78,
          sweepSpeed: 1.15,
          range: 175,
          fovRad: 0.68,
          disabledTimer: 0,
        },
        {
          id: 'cctv_kaito',
          roomId: 'infil_kaito_loft',
          x: 1185,
          y: 445,
          baseAngle: Math.PI * 0.75,
          sweepRange: 0.8,
          sweepSpeed: 1.25,
          range: 180,
          fovRad: 0.7,
          disabledTimer: 0,
        },
      ];
      this.bossDrone.active = false;
      this.scraps = [];
      this.lockers = [
        { id: 'locker_hall', roomId: 'infil_hallway', x: 75, y: 80, label: 'Loker Koridor' },
        { id: 'locker_yuna', roomId: 'infil_yuna_room', x: 438, y: 295, label: 'Lemari Pakaian Yuna' },
        { id: 'locker_rina', roomId: 'infil_rina_room', x: 1175, y: 295, label: 'Loker Gelap Rina' },
        { id: 'locker_nadia', roomId: 'infil_nadia_studio', x: 75, y: 745, label: 'Loker Pantry Nadia' },
        { id: 'locker_kaede', roomId: 'infil_kaede_study', x: 440, y: 745, label: 'Loker Arsip Kaede' },
        { id: 'locker_kaito', roomId: 'infil_kaito_loft', x: 1175, y: 745, label: 'Box Panggung Kaito' },
      ];
      this.vents = [
        {
          id: 'vent_hall_yuna',
          fromRoomId: 'infil_hallway',
          toRoomId: 'infil_yuna_room',
          x: 345,
          y: 72,
          spawnX: 435,
          spawnY: 72,
          label: 'Ventilasi Atap ↔ Kamar Yuna',
        },
        {
          id: 'vent_yuna_hall',
          fromRoomId: 'infil_yuna_room',
          toRoomId: 'infil_hallway',
          x: 435,
          y: 72,
          spawnX: 345,
          spawnY: 72,
          label: 'Ventilasi ↔ Koridor Utama',
        },
        {
          id: 'vent_hall_nadia',
          fromRoomId: 'infil_hallway',
          toRoomId: 'infil_nadia_studio',
          x: 335,
          y: 365,
          spawnX: 335,
          spawnY: 452,
          label: 'Saluran Bawah ↔ Studio Nadia',
        },
        {
          id: 'vent_nadia_hall',
          fromRoomId: 'infil_nadia_studio',
          toRoomId: 'infil_hallway',
          x: 335,
          y: 452,
          spawnX: 335,
          spawnY: 365,
          label: 'Saluran ↔ Koridor Utama',
        },
        {
          id: 'vent_rina_kaito',
          fromRoomId: 'infil_rina_room',
          toRoomId: 'infil_kaito_loft',
          x: 1165,
          y: 365,
          spawnX: 1165,
          spawnY: 452,
          label: 'Corong Atap ↔ Loteng Kaito',
        },
        {
          id: 'vent_kaito_rina',
          fromRoomId: 'infil_kaito_loft',
          toRoomId: 'infil_rina_room',
          x: 1165,
          y: 452,
          spawnX: 1165,
          spawnY: 365,
          label: 'Corong Atap ↔ Kamar Rina',
        },
        {
          id: 'vent_nadia_kaede',
          fromRoomId: 'infil_nadia_studio',
          toRoomId: 'infil_kaede_study',
          x: 345,
          y: 745,
          spawnX: 435,
          spawnY: 745,
          label: 'Saluran Bawah ↔ Perpus Kaede',
        },
        {
          id: 'vent_kaede_nadia',
          fromRoomId: 'infil_kaede_study',
          toRoomId: 'infil_nadia_studio',
          x: 435,
          y: 745,
          spawnX: 345,
          spawnY: 745,
          label: 'Saluran Bawah ↔ Studio Nadia',
        },
      ];
      this.decoys = [];
      this.smokes = [];
      this.particles = [];
      this.empWave.active = false;
      return;
    }

    if (mode === 'chapter_2') {
      this.guards = [
        {
          id: 'g_ch2_airlock',
          name: 'Penjaga Airlock',
          roomId: 'ch2_airlock',
          x: 330,
          y: 205,
          angle: Math.PI,
          waypoints: [
            { x: 490, y: 205 },
            { x: 490, y: 345 },
            { x: 150, y: 345 },
            { x: 150, y: 205 },
          ],
          wpIdx: 0,
          speed: 62 * speedMult,
          state: 'PATROL',
          suspicion: 0,
          stunTimer: 0,
          investigateTarget: null,
          investigateTimer: 0,
        },
        {
          id: 'g_ch2_vault',
          name: 'Elite Brankas',
          roomId: 'ch2_core_vault',
          x: 1020,
          y: 660,
          angle: Math.PI,
          waypoints: [
            { x: 1140, y: 660 },
            { x: 980, y: 660 },
            { x: 980, y: 470 },
            { x: 1160, y: 470 },
          ],
          wpIdx: 0,
          speed: 72 * speedMult,
          state: 'PATROL',
          suspicion: 0,
          stunTimer: 0,
          investigateTarget: null,
          investigateTimer: 0,
        },
        {
          id: 'g_ch2_evac',
          name: 'Patroli Dek Evac',
          roomId: 'ch2_evac',
          x: 310,
          y: 680,
          angle: Math.PI,
          waypoints: [
            { x: 480, y: 680 },
            { x: 480, y: 490 },
            { x: 260, y: 720 },
          ],
          wpIdx: 0,
          speed: 64 * speedMult,
          state: 'PATROL',
          suspicion: 0,
          stunTimer: 0,
          investigateTarget: null,
          investigateTimer: 0,
        },
      ];
      this.cctvs = [
        {
          id: 'cctv_ch2_1',
          roomId: 'ch2_core_vault',
          x: 825,
          y: 440,
          baseAngle: Math.PI / 2,
          sweepRange: 0.9,
          sweepSpeed: 1.35,
          range: 200,
          fovRad: 0.72,
          disabledTimer: 0,
        },
      ];
      this.bossDrone = {
        active: true,
        roomId: 'ch2_drone_bay',
        x: 890,
        y: 205,
        angle: 0,
        sweepSpeed: 1.65,
        laserRange: 195,
        shieldHp: 2,
        maxShieldHp: 2,
        disabledTimer: 0,
        waypoints: [
          { x: 890, y: 115 },
          { x: 1120, y: 205 },
          { x: 890, y: 315 },
          { x: 645, y: 205 },
        ],
        wpIdx: 0,
        state: 'PATROL',
      };
      this.scraps = [
        { id: 'sc_1', roomId: 'ch2_airlock', x: 465, y: 95, amount: 20, collected: false },
        { id: 'sc_2', roomId: 'ch2_drone_bay', x: 1130, y: 310, amount: 30, collected: false },
        { id: 'sc_3', roomId: 'ch2_core_vault', x: 650, y: 640, amount: 25, collected: false },
      ];
    } else {
      this.guards = [
        {
          id: 'guard_lobi',
          name: 'Satpam Lobi',
          roomId: 'room_corridor',
          x: 330,
          y: 205,
          angle: Math.PI,
          waypoints: [
            { x: 490, y: 205 },
            { x: 490, y: 345 },
            { x: 150, y: 345 },
            { x: 150, y: 205 },
          ],
          wpIdx: 0,
          speed: 58 * speedMult,
          state: 'PATROL',
          suspicion: 0,
          stunTimer: 0,
          investigateTarget: null,
          investigateTimer: 0,
        },
        {
          id: 'guard_roni',
          name: 'Satpam Roni',
          roomId: 'room_security',
          x: 860,
          y: 205,
          angle: 0,
          waypoints: [
            { x: 1120, y: 185 },
            { x: 1120, y: 335 },
            { x: 660, y: 335 },
            { x: 660, y: 185 },
          ],
          wpIdx: 0,
          speed: 64 * speedMult,
          state: 'PATROL',
          suspicion: 0,
          stunTimer: 0,
          investigateTarget: null,
          investigateTimer: 0,
        },
        {
          id: 'guard_vip',
          name: 'Satpam Server VIP',
          roomId: 'room_vault',
          x: 1020,
          y: 660,
          angle: Math.PI,
          waypoints: [
            { x: 1140, y: 660 },
            { x: 980, y: 660 },
            { x: 980, y: 470 },
            { x: 1160, y: 470 },
          ],
          wpIdx: 0,
          speed: 68 * speedMult,
          state: 'PATROL',
          suspicion: 0,
          stunTimer: 0,
          investigateTarget: null,
          investigateTimer: 0,
        },
        {
          id: 'guard_roof',
          name: 'Patroli Atap',
          roomId: 'room_rooftop',
          x: 310,
          y: 680,
          angle: Math.PI,
          waypoints: [
            { x: 480, y: 680 },
            { x: 480, y: 490 },
            { x: 260, y: 720 },
          ],
          wpIdx: 0,
          speed: 60 * speedMult,
          state: 'PATROL',
          suspicion: 0,
          stunTimer: 0,
          investigateTarget: null,
          investigateTimer: 0,
        },
      ];
      this.cctvs = [
        {
          id: 'cctv_sec',
          roomId: 'room_security',
          x: 860,
          y: 42,
          baseAngle: Math.PI / 2,
          sweepRange: 0.95,
          sweepSpeed: 1.05,
          range: 195,
          fovRad: 0.72,
          disabledTimer: 0,
        },
        {
          id: 'cctv_vip',
          roomId: 'room_vault',
          x: 825,
          y: 440,
          baseAngle: Math.PI / 2,
          sweepRange: 0.85,
          sweepSpeed: 1.25,
          range: 195,
          fovRad: 0.72,
          disabledTimer: 0,
        },
      ];
      this.bossDrone.active = false;
      this.scraps = [
        { id: 'sc_1', roomId: 'room_corridor', x: 475, y: 80, amount: 15, collected: false },
        { id: 'sc_2', roomId: 'room_security', x: 1125, y: 340, amount: 20, collected: false },
        { id: 'sc_3', roomId: 'room_vault', x: 645, y: 500, amount: 25, collected: false },
      ];
    }

    this.guards.forEach((g, idx) => {
      g.persona = this.personaOverrides[g.id] ?? assignDefaultGuardPersona(g.id, idx);
      g.pauseTimer = 0;
    });

    this.decoys = [];
    this.smokes = [];
    this.particles = [];
    this.empWave.active = false;
  }

  private loop = (now: number): void => {
    const prefs = this.studioPrefs;
    const targetFps = TIER_FPS[prefs.deviceTier];
    const minFrameMs = 1000 / targetFps;
    const elapsedFrameMs = now - this.lastTime;

    if (elapsedFrameMs < minFrameMs * 0.92) {
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    const rawDt = Math.min(0.055, Math.max(0.008, elapsedFrameMs / 1000));
    const worldTimeScale = this.viewfinderActive && this.phase === 'PLAYING' ? 0.35 : 1.0;
    const dt = rawDt * worldTimeScale;
    this.lastTime = now;

    // Smooth cinematic camera zoom, Viewfinder duration timer & shutter blade animation (runs on real frame time)
    const targetZoom = this.viewfinderActive && this.phase === 'PLAYING' ? 1.36 : 1.0;
    this.viewfinderZoom += (targetZoom - this.viewfinderZoom) * Math.min(1, rawDt * 7.5);
    if (this.viewfinderActive && this.phase === 'PLAYING') {
      this.viewfinderTimeLeftSec = Math.max(0, this.viewfinderTimeLeftSec - rawDt);
      this.lensOscPhase += rawDt * 2.6;
      this.lensFocusValue = Math.round(50 + Math.sin(this.lensOscPhase) * 44);
      if (this.viewfinderTimeLeftSec <= 0) {
        this.toggleViewfinder(false);
        this.callbacks.onToast(
          'Durasi Lensa Viewfinder Selesai',
          'Upgrade Lensa Viewfinder di Workshop Ponsel untuk memperlama mode slow-motion.',
          'info'
        );
      }
    }
    if (this.stealthQteCooldown > 0 && this.phase === 'PLAYING') {
      this.stealthQteCooldown = Math.max(0, this.stealthQteCooldown - rawDt);
    }
    if (this.shutterAnimProgress > 0) {
      this.shutterAnimProgress = Math.max(0, this.shutterAnimProgress - rawDt * 3.6);
    }
    if (this.ghostReplayEnabled && this.ghostFrames.length > 0 && this.phase === 'PLAYING') {
      this.ghostFrameAcc += rawDt;
      if (this.ghostFrameAcc >= 0.2) {
        this.ghostFrameAcc -= 0.2;
        this.ghostFrameIdx = (this.ghostFrameIdx + 1) % this.ghostFrames.length;
      }
    }

    this.fpsFrames++;
    this.fpsAcc += rawDt;
    if (this.fpsAcc >= 0.45) {
      this.telemetry.fps = Math.round(this.fpsFrames / this.fpsAcc);
      this.telemetry.frameTimeMs = Number((elapsedFrameMs).toFixed(1));
      this.fpsFrames = 0;
      this.fpsAcc = 0;
    }

    if (this.shakeTrauma > 0) {
      this.shakeTrauma = Math.max(0, this.shakeTrauma - rawDt * 1.9);
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.93;
      pt.vy *= 0.93;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Update decoys & smokes
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      this.decoys[i].ttl -= dt;
      this.decoys[i].pulsePhase += dt * 4;
      if (this.decoys[i].ttl <= 0) this.decoys.splice(i, 1);
    }
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      this.smokes[i].ttl -= dt;
      if (this.smokes[i].ttl <= 0) this.smokes.splice(i, 1);
    }

    const effTimeMinutes =
      this.dailyConfig?.modifier === 'blackout_night' || this.missionMode === 'night_infiltration'
        ? 120
        : prefs.schedulingEnabled
          ? prefs.timeMinutes
          : 12 * 60;
    const lighting = computeDayNightLighting(effTimeMinutes);

    // Cutscene Update
    if (this.phase === 'CUTSCENE') {
      this.cutsceneTimer += dt;
      const rooms = this.worldSchema.rooms;
      const prog = Math.min(1, this.cutsceneTimer / 4.8);
      const idxFloat = prog * Math.max(1, rooms.length - 1);
      const i0 = Math.min(rooms.length - 1, Math.floor(idxFloat));
      const i1 = Math.min(rooms.length - 1, i0 + 1);
      const frac = idxFloat - i0;
      const r0 = rooms[i0];
      const r1 = rooms[i1];
      if (r0 && r1) {
        this.cam.x = r0.x + r0.width / 2 + (r1.x + r1.width / 2 - (r0.x + r0.width / 2)) * frac;
        this.cam.y = r0.y + r0.height / 2 + (r1.y + r1.height / 2 - (r0.y + r0.height / 2)) * frac;
      }
      if (prog >= 1) {
        this.phase = 'PLAYING';
        this.callbacks.onToast(
          this.t('Cutscene Selesai', 'Cutscene Complete'),
          this.t('Kendalikan Agen Nara sekarang!', 'Take control of Agent Nara!'),
          'info'
        );
        this.emitSnapshot();
      }
    }

    // Gameplay Simulation
    if (this.phase === 'PLAYING') {
      this.timerAcc += dt;
      if (this.timerAcc >= 1.0) {
        this.timerAcc -= 1.0;
        this.elapsedSec++;
        this.emitSnapshot();
      }

      if (prefs.schedulingEnabled && prefs.autoTimeCycle && this.dailyConfig?.modifier !== 'blackout_night') {
        this.timeCycleAcc += dt;
        if (this.timeCycleAcc >= 0.45) {
          this.timeCycleAcc = 0;
          const prevSlot = getScheduleSlotKey(this.studioPrefs.timeMinutes);
          const nextTime = (this.studioPrefs.timeMinutes + 3) % 1440;
          this.studioPrefs = {
            ...this.studioPrefs,
            timeMinutes: nextTime,
          };
          const nextSlot = getScheduleSlotKey(nextTime);
          if (prevSlot !== nextSlot) {
            if (this.missionMode === 'romance_vn') {
              this.callbacks.onTimeSlotOrRoomSync?.(nextSlot, this.activeRoomId);
            }
            if (this.environment.autoWeatherEnabled) {
              const slotWeather = computeSlotWeather(this.romanceProgress.dayCount, nextSlot);
              if (slotWeather !== this.environment.weather) {
                this.setWeatherOverride(slotWeather, true);
              }
            }
          }
        }
      }

      // Dynamic Weather & Random Power Blackout Simulation
      if (this.environment.blackoutActive && this.environment.blackoutSecondsLeft > 0) {
        this.environment.blackoutSecondsLeft = Math.max(0, this.environment.blackoutSecondsLeft - dt);
        if (this.environment.blackoutSecondsLeft <= 0 && this.dailyConfig?.modifier !== 'blackout_night') {
          this.toggleBlackout(false);
        }
      }
      if (this.environment.autoWeatherEnabled) {
        this.weatherShiftAcc += dt;
        if (this.weatherShiftAcc >= 24) {
          this.weatherShiftAcc = 0;
          if (!this.environment.blackoutActive && this.missionMode !== 'romance_vn' && Math.random() < 0.25) {
            this.toggleBlackout(true);
          }
        }
      }

      if (this.doorCooldown > 0) this.doorCooldown -= dt;

      // Player Movement
      let dx = this.dpad.dx + this.joystick.dx;
      let dy = this.dpad.dy + this.joystick.dy;
      if (this.keys['a'] || this.keys['arrowleft']) dx -= 1;
      if (this.keys['d'] || this.keys['arrowright']) dx += 1;
      if (this.keys['w'] || this.keys['arrowup']) dy -= 1;
      if (this.keys['s'] || this.keys['arrowdown']) dy += 1;

      if (this.isHiddenInLocker) {
        dx = 0;
        dy = 0;
      }

      const mag = Math.hypot(dx, dy);
      if (mag > 1) {
        dx /= mag;
        dy /= mag;
      }

      const spd = this.isSneaking ? this.player.sneakSpeed : this.player.speed;
      this.player.vx = dx * spd;
      this.player.vy = dy * spd;

      if (mag > 0.15) {
        this.lastFacingAngle = Math.atan2(dy, dx);
        this.dustCooldown -= dt;
        if (this.dustCooldown <= 0) {
          this.dustCooldown = this.isSneaking ? 0.42 : 0.22;
          this.spawnParticles(this.player.x, this.player.y + 8, 2, 'rgba(148,163,184,0.45)', 22, 2.2, 0.35);
        }
      }

      const curRoom =
        this.worldSchema.rooms.find((r) => r.id === this.activeRoomId) ?? this.worldSchema.rooms[0];

      const testBox = (tx: number, ty: number) => {
        if (
          tx - this.player.radius < curRoom.x + 6 ||
          tx + this.player.radius > curRoom.x + curRoom.width - 6 ||
          ty - this.player.radius < curRoom.y + 6 ||
          ty + this.player.radius > curRoom.y + curRoom.height - 6
        ) {
          return true;
        }
        return this.obstacles.some(
          (obs) =>
            tx + this.player.radius > obs.x &&
            tx - this.player.radius < obs.x + obs.w &&
            ty + this.player.radius > obs.y &&
            ty - this.player.radius < obs.y + obs.h
        );
      };

      const nx = this.player.x + this.player.vx * dt;
      const ny = this.player.y + this.player.vy * dt;
      if (!testBox(nx, this.player.y)) this.player.x = nx;
      if (!testBox(this.player.x, ny)) this.player.y = ny;

      // Heatmap accumulation
      const hmCol = Math.min(HEATMAP_COLS - 1, Math.max(0, Math.floor((this.player.x / WORLD_W) * HEATMAP_COLS)));
      const hmRow = Math.min(HEATMAP_ROWS - 1, Math.max(0, Math.floor((this.player.y / WORLD_H) * HEATMAP_ROWS)));
      const hmIdx = hmRow * HEATMAP_COLS + hmCol;
      this.heatmapGrid[hmIdx] = Math.min(1, this.heatmapGrid[hmIdx] + dt * 0.45);

      // Door Transitions
      if (this.doorCooldown <= 0) {
        for (const door of this.doors) {
          if (
            door.fromRoomId === this.activeRoomId &&
            this.player.x >= door.x &&
            this.player.x <= door.x + door.w &&
            this.player.y >= door.y &&
            this.player.y <= door.y + door.h
          ) {
            const consequenceLocked =
              this.romanceProgress.consequenceState?.lockedRooms?.includes(door.toRoomId) ?? false;
            const isUnlocked =
              !consequenceLocked &&
              (!door.requiredFlag ||
                Boolean(this.flags[door.requiredFlag]) ||
                this.unlockedDoorIds.includes(door.id));
            if (consequenceLocked) {
              this.callbacks.onToast(
                'Ruangan Disegel (Penalti Darurat)',
                this.romanceProgress.consequenceState?.recoveryObjective ||
                  'Selesaikan status penalti di Ponsel In-Game untuk membuka akses ruangan ini.',
                'warning'
              );
              this.playSfx(185, 'sawtooth', 0.11);
              this.doorCooldown = 1.0;
            } else if (!isUnlocked) {
              this.callbacks.onToast(
                this.t('Pintu Terkunci', 'Door Locked'),
                this.t(
                  `Tekan [E] di pintu untuk Lockpick atau cari ${door.requiredFlag}.`,
                  `Press [E] to Lockpick or obtain ${door.requiredFlag}.`
                ),
                'warning'
              );
              this.playSfx(210, 'sawtooth', 0.09);
              this.doorCooldown = 0.85;
            } else {
              this.activeRoomId = door.toRoomId;
              this.player.x = door.spawnX;
              this.player.y = door.spawnY;
              this.doorCooldown = 0.65;
              this.playSfx(480, 'sine', 0.08);
              this.spawnParticles(this.player.x, this.player.y, 8, '#34d399', 65, 2.5, 0.35);
              const destName =
                this.worldSchema.rooms.find((r) => r.id === door.toRoomId)?.name ?? door.toRoomId;
              this.callbacks.onToast(this.t('Transisi Ruangan', 'Room Transition'), destName, 'info');
              this.emitSnapshot();
            }
            break;
          }
        }
      }

      if (this.empWave.active) {
        this.empWave.r += 340 * dt;
        if (this.empWave.r >= this.empWave.maxR) this.empWave.active = false;
      }

      const playerInSmoke =
        this.isHiddenInLocker ||
        this.smokes.some((sm) => Math.hypot(this.player.x - sm.x, this.player.y - sm.y) <= sm.radius);

      // CCTVs
      let maxSusp = 0;
      const roniBonus = (this.npcAffection.guard_roni ?? 25) >= 50 ? 0.78 : 1.0;
      const blackoutRateMult = this.dailyConfig?.modifier === 'blackout_night' ? 1.25 : 1.0;
      const effStats = getEffectiveStudentStats(this.romanceProgress);
      const aliasSuspMult =
        this.romanceProgress.activeAliasId === 'stealth_operative'
          ? 0.75
          : this.romanceProgress.activeAliasId === 'formal_rep'
            ? 0.85
            : 1.0;
      const skillSuspicionMult =
        Math.max(0.35, 1 - effStats.suspicionReductionPct / 100) * aliasSuspMult;
      const envMods = getEnvironmentModifiers(this.environment.weather, this.environment.blackoutActive);

      for (const c of this.cctvs) {
        if (c.disabledTimer > 0) {
          c.disabledTimer = Math.max(0, c.disabledTimer - dt);
        } else if (c.roomId === this.activeRoomId && !playerInSmoke) {
          const curAngle = c.baseAngle + Math.sin((now / 1000) * c.sweepSpeed) * c.sweepRange;
          const effRange = c.range * lighting.visionRangeMultiplier * envMods.visionMultiplier;
          const dToP = Math.hypot(this.player.x - c.x, this.player.y - c.y);
          if (dToP <= effRange) {
            let diff = Math.abs(Math.atan2(this.player.y - c.y, this.player.x - c.x) - curAngle);
            while (diff > Math.PI) diff = Math.abs(Math.PI * 2 - diff);
            if (diff <= c.fovRad / 2) {
              maxSusp = Math.max(maxSusp, 0.72);
              const nearest = this.guards.find((g) => g.roomId === c.roomId);
              if (nearest && nearest.state !== 'STUNNED') {
                nearest.suspicion = Math.min(
                  1.0,
                  nearest.suspicion +
                    0.92 *
                      lighting.detectionRateMultiplier *
                      envMods.detectionRateMultiplier *
                      blackoutRateMult *
                      skillSuspicionMult *
                      dt
                );
                nearest.investigateTarget = { x: this.player.x, y: this.player.y };
                nearest.investigateTimer = 4.0;
              }
            }
          }
        }
      }

      // Boss Security Drone Sentinel-X (Chapter 2)
      if (this.bossDrone.active) {
        if (this.bossDrone.disabledTimer > 0) {
          this.bossDrone.disabledTimer = Math.max(0, this.bossDrone.disabledTimer - dt);
          this.bossDrone.state = this.bossDrone.disabledTimer > 0 ? 'DISABLED' : 'PATROL';
        } else {
          this.bossDrone.angle += this.bossDrone.sweepSpeed * dt;
          const wp = this.bossDrone.waypoints[this.bossDrone.wpIdx];
          const decoyInRoom = this.decoys[0];
          const target = decoyInRoom ?? wp;
          const bx = target.x - this.bossDrone.x;
          const by = target.y - this.bossDrone.y;
          const bd = Math.hypot(bx, by);
          if (bd < 10) {
            if (!decoyInRoom) {
              this.bossDrone.wpIdx = (this.bossDrone.wpIdx + 1) % this.bossDrone.waypoints.length;
            }
          } else {
            this.bossDrone.x += (bx / bd) * 76 * dt;
            this.bossDrone.y += (by / bd) * 76 * dt;
          }

          if (this.bossDrone.roomId === this.activeRoomId && !playerInSmoke) {
            const distP = Math.hypot(this.player.x - this.bossDrone.x, this.player.y - this.bossDrone.y);
            if (distP <= this.bossDrone.laserRange * envMods.visionMultiplier) {
              const pAng = Math.atan2(this.player.y - this.bossDrone.y, this.player.x - this.bossDrone.x);
              let d1 = Math.abs(pAng - this.bossDrone.angle);
              while (d1 > Math.PI) d1 = Math.abs(Math.PI * 2 - d1);
              let d2 = Math.abs(pAng - (this.bossDrone.angle + Math.PI));
              while (d2 > Math.PI) d2 = Math.abs(Math.PI * 2 - d2);
              if (d1 <= 0.36 || d2 <= 0.36) {
                this.bossDrone.state = 'ALERT';
                maxSusp = Math.min(1.0, Math.max(maxSusp, 0.85));
                if (distP < 130) {
                  this.suspicion = Math.min(1.0, this.suspicion + 0.9 * envMods.detectionRateMultiplier * dt);
                  if (this.suspicion >= 0.98) {
                    this.phase = 'GAME_OVER';
                    this.playSfx(130, 'sawtooth', 0.35);
                    this.emitSnapshot();
                  }
                }
              } else {
                this.bossDrone.state = 'PATROL';
              }
            }
          }
        }
      }

      // Guards AI
      let primaryGuard = this.guards.find((g) => g.roomId === this.activeRoomId) ?? this.guards[0];
      let primaryOccluded = false;
      let primaryInCone = false;
      const noiseRadius = Math.max(
        20,
        Math.round((68 - this.progression.skills.silentStep * 11) * envMods.noiseMultiplier)
      );

      const rumorOverride = this.romanceProgress.rumorPatrolOverride;

      for (let gi = 0; gi < this.guards.length; gi++) {
        const g = this.guards[gi];
        if (g.state === 'STUNNED') {
          g.stunTimer -= dt;
          if (g.stunTimer <= 0) g.state = 'PATROL';
          continue;
        }

        const personaProfile = getNpcPersonaProfile(
          g.persona ?? assignDefaultGuardPersona(g.id, gi)
        );
        const hasRumorMod = Boolean(rumorOverride && rumorOverride.roomId === g.roomId);
        const rumorSpeedMult = hasRumorMod && rumorOverride ? rumorOverride.speedMult : 1.0;
        const baseHalfFov = 0.66 * personaProfile.fovMult;
        const guardHalfFovRad =
          hasRumorMod && rumorOverride
            ? Math.max(0.32, baseHalfFov - (rumorOverride.blindSpotBonusDeg * Math.PI) / 360)
            : baseHalfFov;

        let targetPt = g.waypoints[g.wpIdx];
        let moveSpd = g.speed * rumorSpeedMult * personaProfile.speedMult;
        const effViewDist =
          175 * lighting.visionRangeMultiplier * envMods.visionMultiplier * personaProfile.viewDistMult;

        if (g.roomId === this.activeRoomId) {
          primaryGuard = g;
          const distP = Math.hypot(this.player.x - g.x, this.player.y - g.y);
          const angP = Math.atan2(this.player.y - g.y, this.player.x - g.x);
          let angDiff = Math.abs(angP - g.angle);
          while (angDiff > Math.PI) angDiff = Math.abs(Math.PI * 2 - angDiff);

          let blocked = playerInSmoke;
          if (!blocked && distP <= effViewDist && angDiff <= guardHalfFovRad) {
            for (const obs of this.obstacles) {
              const mx = obs.x + obs.w / 2;
              const my = obs.y + obs.h / 2;
              const dObs = Math.hypot(mx - g.x, my - g.y);
              if (dObs < distP) {
                let oDiff = Math.abs(Math.atan2(my - g.y, mx - g.x) - angP);
                while (oDiff > Math.PI) oDiff = Math.abs(Math.PI * 2 - oDiff);
                if (oDiff < 0.25) {
                  blocked = true;
                  break;
                }
              }
            }
          }

          const seen = distP <= effViewDist && angDiff <= guardHalfFovRad && !blocked;
          const heard =
            !this.isSneaking &&
            !this.isHiddenInLocker &&
            distP <= noiseRadius * personaProfile.hearingMult;
          primaryOccluded = blocked;
          primaryInCone = seen;

          // Curious persona responds strongly to active Audio Decoys inside radius
          const activeDecoy = this.decoys[0];
          if (
            activeDecoy &&
            Math.hypot(activeDecoy.x - g.x, activeDecoy.y - g.y) <= personaProfile.decoySensitivityRadius &&
            !seen
          ) {
            g.investigateTarget = { x: activeDecoy.x, y: activeDecoy.y };
            g.investigateTimer = Math.max(g.investigateTimer, personaProfile.investigateDurationSec);
          }

          if (seen) {
            const rate =
              (this.isSneaking ? 0.58 : 1.24) *
              lighting.detectionRateMultiplier *
              envMods.detectionRateMultiplier *
              blackoutRateMult *
              roniBonus *
              skillSuspicionMult *
              personaProfile.suspicionRateMult;
            g.suspicion = Math.min(1.0, g.suspicion + rate * dt);
            g.investigateTarget = { x: this.player.x, y: this.player.y };
            g.investigateTimer = personaProfile.investigateDurationSec;
            g.pauseTimer = 0;
          } else if (heard) {
            g.suspicion = Math.min(0.85, g.suspicion + 0.55 * personaProfile.suspicionRateMult * dt);
            g.investigateTarget = { x: this.player.x, y: this.player.y };
            g.investigateTimer = personaProfile.investigateDurationSec;
            g.pauseTimer = 0;
          } else {
            g.suspicion = Math.max(
              0,
              g.suspicion - (this.isHiddenInLocker ? 0.55 : 0.35) * personaProfile.suspicionDecayMult * dt
            );
          }

          if (g.suspicion >= 0.96) {
            if (
              g.state !== 'CHASE' &&
              this.stealthQteCooldown <= 0 &&
              this.callbacks.onTriggerStealthQte
            ) {
              this.stealthQteCooldown = 14;
              this.phase = 'MINI_GAME';
              this.playSfx(580, 'square', 0.14);
              this.callbacks.onTriggerStealthQte(
                `${g.name} memergokimu! Reaksi cepat untuk melumpuhkannya!`,
                () => {
                  g.state = 'STUNNED';
                  g.stunTimer = 4.5;
                  g.suspicion = 0.24;
                  this.suspicion = 0.24;
                  this.romanceProgress = pushCampusGazetteEntry(
                    {
                      ...this.romanceProgress,
                      stealthPoints: (this.romanceProgress.stealthPoints ?? 0) + 10,
                    },
                    {
                      category: 'heist',
                      headline: 'AKSI KILAT KAMPUS: Penyusup Lolos Dari Sergapan Malam',
                      summary: `Gerakan refleks cepat berhasil mengecoh ${g.name} tanpa menimbulkan alarm penuh.`,
                      impactLabel: '+10 SP · Patroli Lumpuh 4.5d',
                    }
                  );
                  saveRomanceProgressDao(this.romanceProgress);
                  this.phase = 'PLAYING';
                  this.callbacks.onToast(
                    'Stealth QTE Berhasil!',
                    `${g.name} dilumpuhkan 4.5 detik (+10 SP).`,
                    'success'
                  );
                  this.emitSnapshot();
                },
                () => {
                  this.chaseTriggered = true;
                  g.state = 'CHASE';
                  g.suspicion = 1.0;
                  this.triggerShake(0.45);
                  this.callbacks.onRiskFxTriggered?.('tense_shutter');
                  this.romanceProgress = pushCampusGazetteEntry(
                    {
                      ...this.romanceProgress,
                      exposureRate: Math.min(100, (this.romanceProgress.exposureRate ?? 18) + 12),
                    },
                    {
                      category: 'blunder',
                      headline: 'KEJARAN MALAM: Patroli Mengidentifikasi Sosok Misterius',
                      summary: `${g.name} memicu pengejaran setelah penyusup gagal menghindari sorotan senter.`,
                      impactLabel: 'Kecurigaan +12% · CHASE',
                    }
                  );
                  saveRomanceProgressDao(this.romanceProgress);
                  this.phase = 'PLAYING';
                  this.emitSnapshot();
                }
              );
              this.emitSnapshot();
              break;
            }

            if (g.state !== 'CHASE') {
              this.chaseTriggered = true;
              this.triggerShake(0.38);
              this.triggerHaptic([60, 40, 80]);
              this.spawnParticles(g.x, g.y, 10, '#f43f5e', 90, 3, 0.45);
            }
            g.state = 'CHASE';
            g.pauseTimer = 0;
            targetPt = { x: this.player.x, y: this.player.y };
            moveSpd = g.speed * 1.48 * personaProfile.speedMult;
            if (distP < 24) {
              if (!this.caughtPenaltyApplied) {
                this.caughtPenaltyApplied = true;
                this.callbacks.onRiskFxTriggered?.('tense_shutter');
                if (this.missionMode === 'night_infiltration') {
                  const roomTarget =
                    NIGHT_INFILTRATION_TARGETS.find((t) => t.roomId === this.activeRoomId) ??
                    NIGHT_INFILTRATION_TARGETS[0];
                  const pen = applyTieredAffectionPenalty(this.romanceProgress, roomTarget.charId, {
                    source: 'caught_stealth',
                    reason: `Tertangkap basah menyusup di ${roomTarget.roomName}`,
                    roomId: this.activeRoomId,
                    slotKey: 'night',
                  });
                  this.romanceProgress = pen.nextProgress;
                  this.callbacks.onToast('Tertangkap Kamera Malam!', pen.summary, 'warning');
                }
                const conseq = applyEmergencyConsequence(
                  this.romanceProgress,
                  'patrol_caught',
                  this.activeRoomId
                );
                this.romanceProgress = conseq.nextProgress;
                saveRomanceProgressDao(this.romanceProgress);
                this.callbacks.onEmergencyConsequence?.('patrol_caught', conseq.summary);
              }
              this.phase = 'GAME_OVER';
              this.playSfx(140, 'sawtooth', 0.35);
              this.emitSnapshot();
            }
          } else if (g.investigateTarget && g.investigateTimer > 0) {
            g.state = 'INVESTIGATE';
            targetPt = g.investigateTarget;
            g.investigateTimer -= dt;
            moveSpd = g.speed * 1.12 * personaProfile.speedMult;
          } else {
            g.state = 'PATROL';
          }
        } else {
          g.suspicion = Math.max(0, g.suspicion - 0.5 * personaProfile.suspicionDecayMult * dt);
          g.state = 'PATROL';
        }

        maxSusp = Math.max(maxSusp, g.suspicion);
        if ((g.pauseTimer ?? 0) > 0 && g.state === 'PATROL') {
          g.pauseTimer = Math.max(0, (g.pauseTimer ?? 0) - dt);
          continue;
        }
        const toX = targetPt.x - g.x;
        const toY = targetPt.y - g.y;
        const dWp = Math.hypot(toX, toY);
        if (dWp < 8) {
          if (g.state === 'PATROL') {
            g.wpIdx = (g.wpIdx + 1) % g.waypoints.length;
            g.pauseTimer = personaProfile.waypointPauseSec;
          }
        } else {
          const desiredAngle = Math.atan2(toY, toX);
          let aDiff = desiredAngle - g.angle;
          while (aDiff > Math.PI) aDiff -= Math.PI * 2;
          while (aDiff < -Math.PI) aDiff += Math.PI * 2;
          g.angle += aDiff * Math.min(1, dt * (personaProfile.id === 'strict' ? 8 : 5.5));
          g.x += (toX / dWp) * moveSpd * dt;
          g.y += (toY / dWp) * moveSpd * dt;
        }
      }
      this.suspicion = maxSusp;

      // 5Hz Replay Frame Recording
      if (this.isRecordingReplay && now - this.lastRecordTs >= 200 && primaryGuard) {
        this.lastRecordTs = now;
        const idx = this.recordedFrames.length;
        const distToPlayer = Math.round(Math.hypot(this.player.x - primaryGuard.x, this.player.y - primaryGuard.y));
        let angDiff = Math.abs(Math.atan2(this.player.y - primaryGuard.y, this.player.x - primaryGuard.x) - primaryGuard.angle);
        while (angDiff > Math.PI) angDiff = Math.abs(Math.PI * 2 - angDiff);
        const mappedFsm: GuardFsmState =
          primaryGuard.state === 'CHASE'
            ? 'CHASE'
            : primaryGuard.state === 'INVESTIGATE'
              ? 'SUSPICIOUS'
              : 'PATROL';
        this.recordedFrames.push({
          tick: idx,
          timestampMs: Math.round(now - this.recordStartTs),
          gameTimeMinutes: effTimeMinutes,
          playerX: Math.round(this.player.x),
          playerY: Math.round(this.player.y),
          isSneaking: this.isSneaking,
          guardX: Math.round(primaryGuard.x),
          guardY: Math.round(primaryGuard.y),
          guardAngleRad: Number(primaryGuard.angle.toFixed(3)),
          fovDegrees: 75,
          viewDistance: Math.round(175 * lighting.visionRangeMultiplier),
          suspicionMeter: Number(primaryGuard.suspicion.toFixed(2)),
          fsmState: mappedFsm,
          distToPlayer,
          angleDiffDeg: Math.round((angDiff * 180) / Math.PI),
          inVisionCone: primaryInCone,
          wallOccluded: primaryOccluded,
          suspicionDelta: Number((primaryGuard.suspicion - this.prevRecordedSuspicion).toFixed(2)),
          eventNote: primaryOccluded ? 'Terhalang dinding/asap' : `Room: ${this.activeRoomId}`,
        });
        this.prevRecordedSuspicion = primaryGuard.suspicion;
      }

      // Context Hint Detection
      let nextHint = '';
      this.activeVentHint = null;
      this.activeVantageSpotId = null;
      if (this.missionMode === 'romance_vn') {
        const slotKey = getScheduleSlotKey(effTimeMinutes);
        const nearChar = ROMANCE_CHARACTERS.find((ch) => {
          const slot = ch.schedule[slotKey];
          return (
            slot.roomId === this.activeRoomId &&
            Math.hypot(this.player.x - slot.x, this.player.y - slot.y) < 72
          );
        });
        const nearCampusVantage = VANTAGE_SPOTS_CATALOG.find(
          (v) => v.roomId === this.activeRoomId && Math.hypot(this.player.x - v.x, this.player.y - v.y) < 56
        );
        if (nearChar) {
          nextHint = this.t(
            `[E] Sapa ${nearChar.name} · [Space] Foto Kenangan`,
            `[E] Talk to ${nearChar.name} · [Space] Memory Photo`
          );
        } else if (
          this.activeRoomId === 'campus_park' &&
          Math.hypot(this.player.x - 445, this.player.y - 290) < 68
        ) {
          nextHint = this.t('[E] Buka Toko Hadiah Kampus', '[E] Open Campus Gift Shop');
        } else if (
          this.activeRoomId === 'campus_cafe' &&
          Math.hypot(this.player.x - 1080, this.player.y - 120) < 68
        ) {
          nextHint = this.t(
            '[E] Istirahat Kafe (+Stamina / Hari Baru)',
            '[E] Rest at Cafe (+Stamina / Next Day)'
          );
        } else if (
          this.activeRoomId === 'campus_observatory' &&
          Math.hypot(this.player.x - 155, this.player.y - 620) < 82
        ) {
          nextHint = this.t(
            '[E] Teleskop Observatorium (Buka Ending CG)',
            '[E] Observatory Telescope (Unlock Ending CG)'
          );
        } else if (nearCampusVantage) {
          this.activeVantageSpotId = nearCampusVantage.id;
          nextHint = `[E] Petakan Titik Intai: ${nearCampusVantage.title}`;
        }
      } else if (this.missionMode === 'night_infiltration') {
        const lockedDoor = this.doors.find(
          (d) =>
            d.fromRoomId === this.activeRoomId &&
            d.requiredFlag &&
            !this.flags[d.requiredFlag] &&
            !this.unlockedDoorIds.includes(d.id) &&
            Math.hypot(this.player.x - (d.x + d.w / 2), this.player.y - (d.y + d.h / 2)) < 58
        );
        const nearLocker = this.lockers.find(
          (lk) => lk.roomId === this.activeRoomId && Math.hypot(this.player.x - lk.x, this.player.y - lk.y) < 48
        );
        const nearVent = this.vents.find(
          (vt) => vt.fromRoomId === this.activeRoomId && Math.hypot(this.player.x - vt.x, this.player.y - vt.y) < 52
        );
        const nearVantage = VANTAGE_SPOTS_CATALOG.find(
          (v) => v.roomId === this.activeRoomId && Math.hypot(this.player.x - v.x, this.player.y - v.y) < 52
        );
        const roomTarget = NIGHT_INFILTRATION_TARGETS.find((t) => t.roomId === this.activeRoomId);
        const roomGuard = this.guards.find((g) => g.roomId === this.activeRoomId);

        if (this.isHiddenInLocker) {
          nextHint = '[E] Keluar dari Loker Persembunyian';
        } else if (nearLocker) {
          nextHint = `[E] Sembunyi di ${nearLocker.label}`;
        } else if (nearVent) {
          this.activeVentHint = nearVent.label;
          nextHint = `[E] Masuk Ventilasi: ${nearVent.label}`;
        } else if (nearVantage) {
          this.activeVantageSpotId = nearVantage.id;
          nextHint = `[E] Petakan Titik Intai: ${nearVantage.title}`;
        } else if (lockedDoor) {
          nextHint = `[E] Bobol Kunci (${lockedDoor.label})`;
        } else if (this.activeRoomId === 'infil_hallway' && Math.hypot(this.player.x - 95, this.player.y - 315) < 72) {
          nextHint =
            this.capturedInfilRoomIds.length > 0
              ? '[E] Kabur dari Lokasi (+35 Koin & Reputasi)'
              : 'Rekam minimal 1 kamar rahasia sebelum kabur!';
        } else if (
          roomTarget &&
          (Math.hypot(this.player.x - roomTarget.targetX, this.player.y - roomTarget.targetY) < 148 ||
            (roomGuard && Math.hypot(this.player.x - roomGuard.x, this.player.y - roomGuard.y) < 148))
        ) {
          nextHint = `[Space] Potret/Rekam Rahasia ${roomTarget.charName} · [C] Tanam Spy Cam`;
        }
      } else {
        if (this.scraps.some((s) => !s.collected && Math.hypot(this.player.x - s.x, this.player.y - s.y) < 52)) {
          nextHint = this.t('[E] Ambil Intel Scrap', '[E] Collect Intel Scrap');
        } else if (!this.flags.has_lvl2_keycard && Math.hypot(this.player.x - 1080, this.player.y - 95) < 58) {
          nextHint = this.t('[E] Ambil Keycard Sektor', '[E] Take Sector Keycard');
        } else if (!this.flags.emp_refill_taken && Math.hypot(this.player.x - 720, this.player.y - 320) < 52) {
          nextHint = this.t('[E] Ambil Baterai EMP +1', '[E] Take EMP Battery +1');
        } else if (
          this.doors.some(
            (d) =>
              d.fromRoomId === this.activeRoomId &&
              d.requiredFlag &&
              !this.flags[d.requiredFlag] &&
              !this.unlockedDoorIds.includes(d.id) &&
              Math.hypot(this.player.x - (d.x + d.w / 2), this.player.y - (d.y + d.h / 2)) < 54
          )
        ) {
          nextHint = this.t('[E] Lockpick Pintu Terkunci', '[E] Lockpick Locked Door');
        } else if (Math.hypot(this.player.x - 110, this.player.y - 100) < 66) {
          nextHint = this.t('[E] Bicara dengan Rina', '[E] Talk to Rina');
        } else if (Math.hypot(this.player.x - 665, this.player.y - 725) < 66) {
          nextHint = this.t('[E] Bicara dengan Bima', '[E] Talk to Bima');
        } else if (!this.flags.server_decrypted && Math.hypot(this.player.x - 1090, this.player.y - 620) < 68) {
          nextHint = `[E] Hack Cipher (${this.hackProgress}%)`;
        } else if (
          Math.hypot(this.player.x - 960, this.player.y - 300) < 92 + this.progression.skills.wideScanner * 22 ||
          Math.hypot(this.player.x - 940, this.player.y - 720) < 92 + this.progression.skills.wideScanner * 22
        ) {
          nextHint = this.t('[Space] Foto Bukti Dokumen', '[Space] Snap Evidence');
        } else if (Math.hypot(this.player.x - 155, this.player.y - 620) < 82) {
          nextHint = this.t('[E] Ekstraksi', '[E] Extract');
        }
      }
      if (nextHint !== this.contextHint) {
        this.contextHint = nextHint;
        this.emitSnapshot();
      }

      // Ambient drifting Sakura / Firefly VFX in Romance VN mode
      if (this.missionMode === 'romance_vn' && prefs.vfxEnabled) {
        this.ambientSakuraCooldown -= dt;
        if (this.ambientSakuraCooldown <= 0) {
          this.ambientSakuraCooldown = 0.28;
          const curRoom =
            this.worldSchema.rooms.find((r) => r.id === this.activeRoomId) ?? this.worldSchema.rooms[0];
          const isNight = effTimeMinutes >= 1140 || effTimeMinutes < 360;
          this.particles.push({
            x: curRoom.x + Math.random() * curRoom.width,
            y: curRoom.y + 18,
            vx: (Math.random() - 0.3) * 26,
            vy: 18 + Math.random() * 22,
            life: 2.2,
            maxLife: 2.2,
            size: isNight ? 2.6 : 3.2,
            color: isNight ? '#fde047' : '#fda4af',
          });
        }
      }

      // Camera Update
      const vpW = 680;
      const vpH = 420;
      if (!prefs.cameraEnabled || prefs.cameraMode === 'lock_on') {
        this.cam.x += (this.player.x - this.cam.x) * (prefs.cameraEnabled ? 0.32 : 1.0);
        this.cam.y += (this.player.y - this.cam.y) * (prefs.cameraEnabled ? 0.32 : 1.0);
      } else if (prefs.cameraMode === 'look_ahead') {
        const tx = this.player.x + this.player.vx * 0.28;
        const ty = this.player.y + this.player.vy * 0.28;
        this.cam.x += (tx - this.cam.x) * prefs.cameraLerp;
        this.cam.y += (ty - this.cam.y) * prefs.cameraLerp;
      } else {
        let tx = this.cam.x;
        let ty = this.cam.y;
        if (Math.abs(this.player.x - this.cam.x) > prefs.deadzoneW / 2) {
          tx = this.player.x - (this.player.x > this.cam.x ? prefs.deadzoneW / 2 : -prefs.deadzoneW / 2);
        }
        if (Math.abs(this.player.y - this.cam.y) > prefs.deadzoneH / 2) {
          ty = this.player.y - (this.player.y > this.cam.y ? prefs.deadzoneH / 2 : -prefs.deadzoneH / 2);
        }
        this.cam.x += (tx - this.cam.x) * prefs.cameraLerp;
        this.cam.y += (ty - this.cam.y) * prefs.cameraLerp;
      }

      const minX = Math.min(curRoom.x + curRoom.width / 2, curRoom.x + vpW / 2);
      const maxX = Math.max(curRoom.x + curRoom.width / 2, curRoom.x + curRoom.width - vpW / 2);
      const minY = Math.min(curRoom.y + curRoom.height / 2, curRoom.y + vpH / 2);
      const maxY = Math.max(curRoom.y + curRoom.height / 2, curRoom.y + curRoom.height - vpH / 2);
      this.cam.x = Math.max(minX, Math.min(maxX, this.cam.x));
      this.cam.y = Math.max(minY, Math.min(maxY, this.cam.y));
    }

    // Telemetry Sync
    this.telemetry.activeParticles = this.particles.length;
    this.telemetry.activeGuards = this.guards.length + (this.bossDrone.active ? 1 : 0);
    this.telemetry.activeDrawCalls = 18 + this.obstacles.length + this.particles.length + this.guards.length * 3;
    this.telemetry.playerX = Math.round(this.player.x);
    this.telemetry.playerY = Math.round(this.player.y);
    this.telemetry.camX = Math.round(this.cam.x);
    this.telemetry.camY = Math.round(this.cam.y);
    this.telemetry.activeRoomId = this.activeRoomId;
    this.telemetry.bossState = this.bossDrone.active ? this.bossDrone.state : 'INACTIVE';
    this.telemetry.bossShieldHp = this.bossDrone.active ? this.bossDrone.shieldHp : 0;

    this.render(now, lighting);
    this.rafId = requestAnimationFrame(this.loop);
  };

  private render(
    now: number,
    lighting: ReturnType<typeof computeDayNightLighting>
  ): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const envMods = getEnvironmentModifiers(this.environment.weather, this.environment.blackoutActive);
    const vpW = canvas.width;
    const vpH = canvas.height;
    const prefs = this.studioPrefs;
    const dbg = this.debugState;

    ctx.clearRect(0, 0, vpW, vpH);
    ctx.fillStyle = '#080b12';
    ctx.fillRect(0, 0, vpW, vpH);

    const shakeMag = prefs.cameraShakeEnabled ? this.shakeTrauma * this.shakeTrauma * 11 : 0;
    const shakeX = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    ctx.save();
    ctx.translate(vpW / 2, vpH / 2);
    if (this.viewfinderZoom !== 1.0) {
      ctx.scale(this.viewfinderZoom, this.viewfinderZoom);
    }
    ctx.translate(-this.cam.x + shakeX, -this.cam.y + shakeY);

    // Floor grid
    ctx.strokeStyle = '#131b2c';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= WORLD_W; gx += 32) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, WORLD_H);
      ctx.stroke();
    }
    for (let gy = 0; gy <= WORLD_H; gy += 32) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(WORLD_W, gy);
      ctx.stroke();
    }

    // Rooms (Unified Campus Noir / Retro VN visual palette)
    for (const room of this.worldSchema.rooms) {
      const active = room.id === this.activeRoomId;
      const roomSealed = this.romanceProgress.consequenceState?.lockedRooms?.includes(room.id) ?? false;
      const isWarmRoom = room.id.includes('dorm') || room.id.includes('cafe') || room.id.includes('nadia');
      ctx.fillStyle = active
        ? isWarmRoom
          ? 'rgba(26, 22, 34, 0.96)'
          : 'rgba(15, 22, 36, 0.96)'
        : 'rgba(10, 14, 23, 0.72)';
      ctx.fillRect(room.x, room.y, room.width, room.height);
      if (active) {
        ctx.strokeStyle = isWarmRoom ? 'rgba(251, 191, 36, 0.08)' : 'rgba(56, 189, 248, 0.08)';
        ctx.lineWidth = 6;
        ctx.strokeRect(room.x + 5, room.y + 5, room.width - 10, room.height - 10);
      }
      ctx.strokeStyle = roomSealed ? '#f43f5e' : active ? room.accent : '#243048';
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.strokeRect(room.x, room.y, room.width, room.height);
      ctx.fillStyle = roomSealed ? '#fda4af' : active ? '#f8fafc' : '#475569';
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(roomSealed ? `${room.name} [TERSEGEL]` : room.name, room.x + 14, room.y + 24);
    }

    // Stealth Heatmap
    if (dbg.stealthHeatmap) {
      const cellW = WORLD_W / HEATMAP_COLS;
      const cellH = WORLD_H / HEATMAP_ROWS;
      for (let r = 0; r < HEATMAP_ROWS; r++) {
        for (let c = 0; c < HEATMAP_COLS; c++) {
          const val = this.heatmapGrid[r * HEATMAP_COLS + c];
          if (val > 0.04) {
            ctx.fillStyle = getHeatColorRgba(val);
            ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
          }
        }
      }
    }

    // Performance Draw-Call Heatmap
    if (dbg.perfHeatmap) {
      const cellW = WORLD_W / PERF_HEAT_COLS;
      const cellH = WORLD_H / PERF_HEAT_ROWS;
      for (let r = 0; r < PERF_HEAT_ROWS; r++) {
        for (let c = 0; c < PERF_HEAT_COLS; c++) {
          const cx = c * cellW + cellW / 2;
          const cy = r * cellH + cellH / 2;
          let draws = 1;
          if (this.obstacles.some((o) => cx >= o.x && cx <= o.x + o.w && cy >= o.y && cy <= o.y + o.h)) draws += 4;
          if (this.guards.some((g) => Math.hypot(g.x - cx, g.y - cy) < 160)) draws += 6;
          if (Math.hypot(this.player.x - cx, this.player.y - cy) < 110) draws += 3;
          if (draws > 2) {
            ctx.fillStyle = getPerfDrawCallColor(draws);
            ctx.fillRect(c * cellW, r * cellH, cellW - 1, cellH - 1);
          }
        }
      }
    }

    // Dynamic Doors
    for (const door of this.doors) {
      const unlocked =
        !door.requiredFlag ||
        Boolean(this.flags[door.requiredFlag]) ||
        this.unlockedDoorIds.includes(door.id);
      ctx.fillStyle = unlocked ? 'rgba(52, 211, 153, 0.34)' : 'rgba(244, 63, 94, 0.32)';
      ctx.fillRect(door.x, door.y, door.w, door.h);
      ctx.strokeStyle = unlocked ? '#34d399' : '#f43f5e';
      ctx.lineWidth = 2;
      ctx.strokeRect(door.x, door.y, door.w, door.h);
      if (door.fromRoomId === this.activeRoomId) {
        ctx.fillStyle = unlocked ? '#a7f3d0' : '#fda4af';
        ctx.font = '600 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          unlocked ? door.label : `🔒 Kunci Terkunci [E]`,
          door.x + door.w / 2,
          door.y - 5
        );
      }
    }
    ctx.textAlign = 'left';

    // Obstacles
    for (const obs of this.obstacles) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeStyle = dbg.wireframeAndRaycast ? '#38bdf8' : '#334155';
      ctx.lineWidth = dbg.wireframeAndRaycast ? 1.8 : 1.5;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      ctx.fillStyle = '#64748b';
      ctx.font = '10px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(obs.label, obs.x + obs.w / 2, obs.y + obs.h / 2 + 3);
    }

    if (this.missionMode === 'romance_vn') {
      const slotKey = getScheduleSlotKey(
        this.studioPrefs.schedulingEnabled ? this.studioPrefs.timeMinutes : 12 * 60
      );

      // Gift Shop Stall in Taman Kampus
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(429, 274, 32, 32);
      ctx.strokeStyle = '#ffe4e6';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(429, 274, 32, 32);
      ctx.fillStyle = '#ffe4e6';
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('TOKO HADIAH', 445, 266);

      // Cafe Rest Table in Kafe Senja
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(1062, 104, 36, 32);
      ctx.strokeStyle = '#fef3c7';
      ctx.strokeRect(1062, 104, 36, 32);
      ctx.fillStyle = '#fef3c7';
      ctx.fillText('ISTIRAHAT KAFE', 1080, 96);

      // Observatory Telescope Finale Spot
      const anyMax = ROMANCE_CHARACTERS.some(
        (c) => (this.romanceProgress.affectionMap[c.id] ?? 0) >= 100
      );
      ctx.strokeStyle = anyMax ? '#fb7185' : '#34d399';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(155, 620, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = anyMax ? '#fda4af' : '#a7f3d0';
      ctx.font = '700 11px monospace';
      ctx.fillText(anyMax ? '★ ENDING CG' : 'TELESKOP', 155, 624);

      // Romance NPCs dynamically positioned by 24h Schedule
      for (const ch of ROMANCE_CHARACTERS) {
        const slot = ch.schedule[slotKey];
        const aff = this.romanceProgress.affectionMap[ch.id] ?? 0;

        if (dbg.pathfindingWaypoints) {
          const allSlots = [
            ch.schedule.morning,
            ch.schedule.afternoon,
            ch.schedule.evening,
            ch.schedule.night,
          ];
          ctx.strokeStyle = ch.color;
          ctx.globalAlpha = 0.45;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          allSlots.forEach((s, si) => {
            if (si === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          ctx.closePath();
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        }

        ctx.fillStyle = ch.color;
        ctx.beginPath();
        ctx.arc(slot.x, slot.y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff1f2';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(`${ch.name} (${aff}%)`, slot.x, slot.y - 20);

        if (dbg.wireframeAndRaycast && slot.roomId === this.activeRoomId) {
          ctx.strokeStyle = ch.color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(slot.x, slot.y);
          ctx.lineTo(this.player.x, this.player.y);
          ctx.stroke();
        }
      }

      // Campus Vantage Spots
      for (const vs of VANTAGE_SPOTS_CATALOG) {
        if (!vs.roomId.startsWith('campus_')) continue;
        const mapped = (this.romanceProgress.discoveredVantageIds ?? []).includes(vs.id);
        ctx.strokeStyle = mapped ? '#34d399' : '#fbbf24';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(vs.x, vs.y, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = mapped ? '#a7f3d0' : '#fde68a';
        ctx.font = '700 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(mapped ? '✓ INTAI' : '◎ TITIK INTAI', vs.x, vs.y - 17);
      }
      ctx.textAlign = 'left';
    } else if (this.missionMode === 'night_infiltration') {
      // Extraction point at Koridor Utama (95, 315)
      const escapeReady = this.capturedInfilRoomIds.length > 0;
      ctx.strokeStyle = escapeReady ? '#34d399' : '#64748b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(95, 315, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = escapeReady ? '#a7f3d0' : '#94a3b8';
      ctx.font = '700 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(escapeReady ? 'KABUR [E]' : 'PINTU KELUAR', 95, 319);

      // Hiding Lockers
      for (const lk of this.lockers) {
        ctx.fillStyle = this.isHiddenInLocker && lk.roomId === this.activeRoomId ? '#059669' : '#334155';
        ctx.fillRect(lk.x - 13, lk.y - 13, 26, 26);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(lk.x - 13, lk.y - 13, 26, 26);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 9px monospace';
        ctx.fillText('LOKER', lk.x, lk.y - 17);
      }

      // Multi-Floor Ventilation Shafts
      for (const vt of this.vents) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(vt.x - 12, vt.y - 10, 24, 20);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(vt.x - 12, vt.y - 10, 24, 20);
        ctx.fillStyle = '#7dd3fc';
        ctx.font = '700 9px monospace';
        ctx.fillText('VENT [E]', vt.x, vt.y - 14);
      }

      // Secret Vantage Spots
      for (const vs of VANTAGE_SPOTS_CATALOG) {
        if (!vs.roomId.startsWith('infil_')) continue;
        const mapped = (this.romanceProgress.discoveredVantageIds ?? []).includes(vs.id);
        ctx.strokeStyle = mapped ? '#34d399' : '#fbbf24';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(vs.x, vs.y, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = mapped ? '#a7f3d0' : '#fde68a';
        ctx.font = '700 9px monospace';
        ctx.fillText(mapped ? '✓ INTAI' : '◎ INTAI [E]', vs.x, vs.y - 17);
      }

      // 5 Character Secret Objects & Contract Target Highlight
      for (const target of NIGHT_INFILTRATION_TARGETS) {
        const isCaptured = this.capturedInfilRoomIds.includes(target.roomId);
        const isContract = this.activeNightTargetRoomId === target.roomId;
        ctx.strokeStyle = isCaptured ? '#34d399' : isContract ? '#fbbf24' : target.accentColor;
        ctx.lineWidth = isContract ? 2.5 : 1.8;
        ctx.beginPath();
        ctx.arc(target.targetX, target.targetY, isContract ? 22 : 17, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = isCaptured ? '#34d399' : target.accentColor;
        ctx.fillRect(target.targetX - 11, target.targetY - 9, 22, 18);
        ctx.fillStyle = isCaptured ? '#a7f3d0' : isContract ? '#fde68a' : '#f8fafc';
        ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(
          isCaptured
            ? `✓ ${target.charName}`
            : isContract
              ? `★ TARGET: ${target.secretLabel}`
              : target.secretLabel,
          target.targetX,
          target.targetY - 24
        );
      }
      ctx.textAlign = 'left';
    } else {
      // Extraction Zone
      const extractReady = this.flags.server_decrypted && this.flags.evidence_photographed;
      ctx.strokeStyle = extractReady ? '#34d399' : '#475569';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(155, 620, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = extractReady ? '#34d399' : '#64748b';
      ctx.font = '700 12px monospace';
      ctx.fillText('H · EKSTRAKSI', 155, 624);

      // Scrap Pickups
      for (const sc of this.scraps) {
        if (sc.collected) continue;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.font = '600 9px monospace';
        ctx.fillText(`SCRAP +${sc.amount}`, sc.x, sc.y - 10);
      }

      // Keycard & EMP Refill
      if (!this.flags.has_lvl2_keycard) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(1070, 86, 20, 18);
        ctx.fillStyle = '#fef08a';
        ctx.font = '600 10px sans-serif';
        ctx.fillText('KEYCARD', 1080, 80);
      }
      if (!this.flags.emp_refill_taken) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(712, 312, 16, 16);
        ctx.fillText('EMP +1', 720, 306);
      }

      // Evidence & Terminal
      ctx.fillStyle = this.flags.evidence_photographed ? '#34d399' : '#c084fc';
      ctx.fillRect(946, 286, 28, 22);
      ctx.fillText('BUKTI #1', 960, 280);
      ctx.fillRect(926, 706, 28, 22);
      ctx.fillText('BLUEPRINT', 940, 700);

      ctx.fillStyle = this.flags.server_decrypted ? '#34d399' : '#38bdf8';
      ctx.fillRect(1072, 604, 36, 32);
      ctx.fillText(this.flags.server_decrypted ? 'SERVER HACKED' : 'TERMINAL VIP', 1090, 596);

      // NPCs
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(110, 100, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('Rina', 110, 82);

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(665, 725, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('Bima', 665, 707);

      // Pathfinding Waypoints
      if (dbg.pathfindingWaypoints) {
        for (const g of this.guards) {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          g.waypoints.forEach((wp, wi) => {
            if (wi === 0) ctx.moveTo(wp.x, wp.y);
            else ctx.lineTo(wp.x, wp.y);
          });
          ctx.closePath();
          ctx.stroke();
          ctx.setLineDash([]);
          if (g.investigateTarget) {
            ctx.strokeStyle = '#fb7185';
            ctx.beginPath();
            ctx.moveTo(g.x, g.y);
            ctx.lineTo(g.investigateTarget.x, g.investigateTarget.y);
            ctx.stroke();
          }
        }
      }
    }

    // CCTVs
    for (const c of this.cctvs) {
      if (c.disabledTimer <= 0) {
        const curAngle = c.baseAngle + Math.sin((now / 1000) * c.sweepSpeed) * c.sweepRange;
        const effRange = c.range * lighting.visionRangeMultiplier * envMods.visionMultiplier;
        ctx.fillStyle = this.environment.blackoutActive
          ? 'rgba(251, 191, 36, 0.08)'
          : 'rgba(251, 191, 36, 0.16)';
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.arc(c.x, c.y, effRange, curAngle - c.fovRad / 2, curAngle + c.fovRad / 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = c.disabledTimer > 0 ? '#475569' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(c.disabledTimer > 0 ? 'CCTV OFF' : 'CCTV', c.x, c.y - 10);
    }

    // Boss Security Drone Sentinel-X
    if (this.bossDrone.active) {
      const b = this.bossDrone;
      if (b.state !== 'DISABLED') {
        const droneRange = b.laserRange * envMods.visionMultiplier;
        ctx.fillStyle = b.state === 'ALERT' ? 'rgba(244,63,94,0.34)' : 'rgba(251,113,133,0.22)';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.arc(b.x, b.y, droneRange, b.angle - 0.36, b.angle + 0.36);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.arc(b.x, b.y, droneRange, b.angle + Math.PI - 0.36, b.angle + Math.PI + 0.36);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = b.state === 'DISABLED' ? '#64748b' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = b.shieldHp > 0 ? '#38bdf8' : '#fda4af';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#ffe4e6';
      ctx.font = '700 10px monospace';
      ctx.fillText(`SENTINEL-X (${b.state} · SHD:${b.shieldHp})`, b.x, b.y - 23);
    }

    // Guards with Persona FOV + Persona Tag
    const baseGuardDist = 175 * lighting.visionRangeMultiplier * envMods.visionMultiplier;
    const rumorPatrolMod = this.romanceProgress.rumorPatrolOverride;
    for (let gi = 0; gi < this.guards.length; gi++) {
      const g = this.guards[gi];
      const pProfile = getNpcPersonaProfile(g.persona ?? assignDefaultGuardPersona(g.id, gi));
      const effGuardDist = baseGuardDist * pProfile.viewDistMult;
      const hasRumorMod = Boolean(rumorPatrolMod && rumorPatrolMod.roomId === g.roomId);
      const baseHalf = 0.66 * pProfile.fovMult;
      const drawHalfFov =
        hasRumorMod && rumorPatrolMod
          ? Math.max(0.32, baseHalf - (rumorPatrolMod.blindSpotBonusDeg * Math.PI) / 360)
          : baseHalf;
      if (g.state !== 'STUNNED') {
        ctx.fillStyle =
          g.state === 'CHASE'
            ? 'rgba(244, 63, 94, 0.30)'
            : g.state === 'INVESTIGATE'
              ? 'rgba(251, 191, 36, 0.24)'
              : pProfile.id === 'strict'
                ? 'rgba(244, 63, 94, 0.16)'
                : pProfile.id === 'curious'
                  ? 'rgba(245, 158, 11, 0.16)'
                  : 'rgba(56, 189, 248, 0.14)';
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.arc(g.x, g.y, effGuardDist, g.angle - drawHalfFov, g.angle + drawHalfFov);
        ctx.closePath();
        ctx.fill();
      }
      if (dbg.wireframeAndRaycast && g.roomId === this.activeRoomId) {
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.lineTo(this.player.x, this.player.y);
        ctx.stroke();
      }
      ctx.fillStyle =
        g.state === 'STUNNED'
          ? '#64748b'
          : g.state === 'CHASE'
            ? '#ef4444'
            : g.state === 'INVESTIGATE'
              ? '#f59e0b'
              : pProfile.accentColor;
      ctx.beginPath();
      ctx.arc(g.x, g.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${g.name} [${pProfile.shortTag}]`, g.x, g.y - 18);
      ctx.textAlign = 'left';
    }

    // Decoys & Smoke Clouds
    for (const d of this.decoys) {
      const r = 12 + (d.pulsePhase % 1) * 42;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const sm of this.smokes) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.38)';
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, sm.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Particles
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // EMP Wave
    if (this.empWave.active) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.empWave.x, this.empWave.y, this.empWave.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player + Noise Circle / Romance Aura
    if (this.missionMode === 'romance_vn') {
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, 26, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const noiseR = Math.max(
        20,
        Math.round((68 - this.progression.skills.silentStep * 11) * envMods.noiseMultiplier)
      );
      ctx.strokeStyle = this.isSneaking
        ? 'rgba(56, 189, 248, 0.35)'
        : this.environment.weather === 'rain'
          ? 'rgba(56, 189, 248, 0.45)'
          : 'rgba(251, 191, 36, 0.35)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, this.isSneaking ? 18 : noiseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (lighting.flashlightBoostAlpha > 0.05 || this.environment.blackoutActive) {
      const flashR = this.environment.blackoutActive ? 165 : 135;
      const flashA = this.environment.blackoutActive ? 0.58 : lighting.flashlightBoostAlpha * 0.45;
      const grad = ctx.createRadialGradient(this.player.x, this.player.y, 12, this.player.x, this.player.y, flashR);
      grad.addColorStop(0, `rgba(224, 242, 254, ${flashA})`);
      grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, flashR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Planted Remote Hidden Spy Cameras
    for (const sc of this.romanceProgress.hiddenCameras ?? []) {
      const halfFovRad = ((sc.fovDeg * Math.PI) / 180) * 0.5;
      if (sc.active && sc.batteryPct > 0) {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
        ctx.beginPath();
        ctx.moveTo(sc.x, sc.y);
        ctx.arc(sc.x, sc.y, 130, sc.angleRad - halfFovRad, sc.angleRad + halfFovRad);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = sc.active ? '#10b981' : '#64748b';
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a7f3d0';
      ctx.font = '700 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`SPY ${sc.batteryPct}%`, sc.x, sc.y - 9);
    }

    ctx.globalAlpha = this.isHiddenInLocker ? 0.35 : 1;
    ctx.fillStyle =
      this.missionMode === 'romance_vn'
        ? '#f43f5e'
        : this.isSneaking
          ? '#0ea5e9'
          : '#38bdf8';
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y, this.player.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.missionMode === 'romance_vn' ? '#ffe4e6' : '#e0f2fe';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (this.isHiddenInLocker) {
      ctx.fillStyle = '#6ee7b7';
      ctx.font = '700 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TERSEMBUNYI', this.player.x, this.player.y - 18);
    }

    // Deadzone Wireframe
    if (dbg.wireframeAndRaycast && prefs.cameraEnabled) {
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.85)';
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(
        this.cam.x - prefs.deadzoneW / 2,
        this.cam.y - prefs.deadzoneH / 2,
        prefs.deadzoneW,
        prefs.deadzoneH
      );
      ctx.setLineDash([]);
    }

    // Best Stealth Ghost Replay Silhouette
    if (this.ghostReplayEnabled && this.ghostFrames.length > 0) {
      const gf = this.ghostFrames[this.ghostFrameIdx % this.ghostFrames.length];
      ctx.save();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      const previewEnd = Math.min(this.ghostFrames.length, this.ghostFrameIdx + 12);
      for (let gi = this.ghostFrameIdx; gi < previewEnd; gi++) {
        const pt = this.ghostFrames[gi];
        if (gi === this.ghostFrameIdx) ctx.moveTo(pt.playerX, pt.playerY);
        else ctx.lineTo(pt.playerX, pt.playerY);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = gf.isSneaking ? '#34d399' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(gf.playerX, gf.playerY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ecfdf5';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '700 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#a7f3d0';
      ctx.fillText(`GHOST #${this.ghostFrameIdx + 1}`, gf.playerX, gf.playerY - 17);
      ctx.restore();
    }

    ctx.textAlign = 'left';
    ctx.restore();

    // Day/Night Overlay
    if (prefs.schedulingEnabled && lighting.overlayAlpha > 0.02) {
      ctx.fillStyle = lighting.overlayColor;
      ctx.globalAlpha = lighting.overlayAlpha * 0.62;
      ctx.fillRect(0, 0, vpW, vpH);
      ctx.globalAlpha = 1;
    }

    // Power Blackout Darkness & Spotlight Mask
    if (this.environment.blackoutActive) {
      const pScreenX = vpW / 2 + (this.player.x - this.cam.x);
      const pScreenY = vpH / 2 + (this.player.y - this.cam.y);
      const mask = ctx.createRadialGradient(pScreenX, pScreenY, 45, pScreenX, pScreenY, 210);
      mask.addColorStop(0, 'rgba(2, 6, 23, 0.08)');
      mask.addColorStop(0.55, 'rgba(2, 6, 23, 0.56)');
      mask.addColorStop(1, 'rgba(2, 6, 23, 0.84)');
      ctx.fillStyle = mask;
      ctx.fillRect(0, 0, vpW, vpH);
    }

    // Dynamic Weather Particle Overlays (Rain / Fog)
    if (this.environment.weather === 'rain') {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.34)';
      ctx.lineWidth = 1.1;
      const tShift = (now * 0.45) % 40;
      ctx.beginPath();
      for (let rx = -40; rx < vpW + 40; rx += 28) {
        for (let ry = -40; ry < vpH + 40; ry += 42) {
          const sx = rx + ((ry * 7) % 19) - tShift * 0.45;
          const sy = ry + tShift;
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 6, sy + 14);
        }
      }
      ctx.stroke();
    } else if (this.environment.weather === 'fog') {
      const drift = Math.sin(now / 1800) * 32;
      const fogGrad = ctx.createLinearGradient(0, 0, vpW, vpH);
      fogGrad.addColorStop(0, 'rgba(203, 213, 225, 0.20)');
      fogGrad.addColorStop(0.5, 'rgba(148, 163, 184, 0.28)');
      fogGrad.addColorStop(1, 'rgba(226, 232, 240, 0.18)');
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, 0, vpW, vpH);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.08)';
      ctx.beginPath();
      ctx.ellipse(vpW * 0.3 + drift, vpH * 0.35, 190, 75, 0, 0, Math.PI * 2);
      ctx.ellipse(vpW * 0.72 - drift, vpH * 0.68, 210, 82, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // GLSL Shader Overlay
    if (prefs.shaderEnabled) {
      if (prefs.shaderMode === 'night_vision') {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
        ctx.fillRect(0, 0, vpW, vpH);
        ctx.fillStyle = 'rgba(6, 78, 59, 0.22)';
        for (let y = 0; y < vpH; y += 4) ctx.fillRect(0, y, vpW, 1);
      } else if (prefs.shaderMode === 'thermal') {
        ctx.fillStyle = 'rgba(124, 45, 18, 0.18)';
        ctx.fillRect(0, 0, vpW, vpH);
        const vig = ctx.createRadialGradient(vpW / 2, vpH / 2, vpH * 0.25, vpW / 2, vpH / 2, vpW * 0.65);
        vig.addColorStop(0, 'rgba(251, 146, 60, 0.04)');
        vig.addColorStop(1, 'rgba(30, 27, 75, 0.52)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, vpW, vpH);
      } else if (prefs.shaderMode === 'crt_vignette') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        for (let y = 0; y < vpH; y += 3) ctx.fillRect(0, y, vpW, 1);
        const vig = ctx.createRadialGradient(vpW / 2, vpH / 2, vpH * 0.35, vpW / 2, vpH / 2, vpW * 0.62);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.58)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, vpW, vpH);
      }
    }

    // Cinematic Camera Viewfinder Tactical HUD Overlay
    if (this.viewfinderActive || this.viewfinderZoom > 1.04) {
      const alpha = Math.min(1, Math.max(0, (this.viewfinderZoom - 1.0) / 0.36));
      const inFocus = this.isLensInSweetSpot();
      ctx.save();
      ctx.globalAlpha = alpha;
      // Subtle vignette frame
      ctx.strokeStyle = inFocus ? 'rgba(52, 211, 153, 0.78)' : 'rgba(56, 189, 248, 0.78)';
      ctx.lineWidth = 2;
      const pad = 18;
      const bLen = 28;
      // Top-left, top-right, bottom-left, bottom-right brackets
      ctx.beginPath();
      ctx.moveTo(pad, pad + bLen); ctx.lineTo(pad, pad); ctx.lineTo(pad + bLen, pad);
      ctx.moveTo(vpW - pad - bLen, pad); ctx.lineTo(vpW - pad, pad); ctx.lineTo(vpW - pad, pad + bLen);
      ctx.moveTo(pad, vpH - pad - bLen); ctx.lineTo(pad, vpH - pad); ctx.lineTo(pad + bLen, vpH - pad);
      ctx.moveTo(vpW - pad - bLen, vpH - pad); ctx.lineTo(vpW - pad, vpH - pad); ctx.lineTo(vpW - pad, vpH - pad - bLen);
      ctx.stroke();

      // Rule of thirds lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(vpW / 3, pad); ctx.lineTo(vpW / 3, vpH - pad);
      ctx.moveTo((vpW * 2) / 3, pad); ctx.lineTo((vpW * 2) / 3, vpH - pad);
      ctx.moveTo(pad, vpH / 3); ctx.lineTo(vpW - pad, vpH / 3);
      ctx.moveTo(pad, (vpH * 2) / 3); ctx.lineTo(vpW - pad, (vpH * 2) / 3);
      ctx.stroke();

      // Center pulsing Perfect Timing reticle
      const pulse = Math.sin(this.lensOscPhase * 2) * 3;
      ctx.strokeStyle = inFocus ? '#34d399' : '#fbbf24';
      ctx.lineWidth = inFocus ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.arc(vpW / 2, vpH / 2, (inFocus ? 24 : 33) + pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '700 11px monospace';
      ctx.fillStyle = '#f43f5e';
      ctx.fillText(`REC ● SLOW-MO 0.35x · ${this.viewfinderTimeLeftSec.toFixed(1)}s`, pad + 10, pad + 20);
      ctx.fillStyle = inFocus ? '#34d399' : '#fde68a';
      ctx.textAlign = 'right';
      ctx.fillText(
        inFocus
          ? `PERFECT TIMING! TEKAN [SPACE]`
          : `FOKUS ${this.lensFocusValue}/${this.lensTargetFocus} · TUNGGU HIJAU`,
        vpW - pad - 10,
        pad + 20
      );
      ctx.textAlign = 'left';
      ctx.restore();
    }

    // Mechanical Shutter Blade Animation
    if (this.shutterAnimProgress > 0) {
      const bladeFactor = Math.sin(this.shutterAnimProgress * Math.PI);
      const bladeH = (vpH / 2) * bladeFactor;
      ctx.save();
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, vpW, bladeH);
      ctx.fillRect(0, vpH - bladeH, vpW, bladeH);
      ctx.restore();
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    speed: number,
    size: number,
    life: number
  ): void {
    if (!this.studioPrefs.vfxEnabled) return;
    const cap = TIER_PARTICLES[this.studioPrefs.deviceTier];
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= cap) this.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size: size * (0.7 + Math.random() * 0.6),
        color,
      });
    }
  }

  private triggerShake(amount: number): void {
    if (!this.studioPrefs.cameraShakeEnabled) return;
    this.shakeTrauma = Math.min(1.0, this.shakeTrauma + amount);
  }

  private triggerHaptic(pattern: number | number[]): void {
    if (!this.studioPrefs.hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore unsupported vibration API
      }
    }
  }

  private playShutterSfx(): void {
    if (this.studioPrefs.muted) return;
    const vol = this.studioPrefs.masterVolume * this.studioPrefs.sfxVolume * 0.22;
    if (vol <= 0.002) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      // Stage 1: Mechanical mirror click (noise burst)
      const bufferSize = Math.floor(ctx.sampleRate * 0.045);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now);
      const gain1 = ctx.createGain();
      gain1.gain.setValueAtTime(vol, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      noise.connect(filter);
      filter.connect(gain1);
      gain1.connect(ctx.destination);
      noise.start(now);

      // Stage 2: Second curtain clack 28ms later
      const osc = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1180, now + 0.028);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.085);
      gain2.gain.setValueAtTime(vol * 0.7, now + 0.028);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain2);
      gain2.connect(ctx.destination);
      osc.start(now + 0.028);
      osc.stop(now + 0.095);
    } catch {
      // ignore audio policy
    }
  }

  private playSfx(freq: number, type: OscillatorType, duration: number): void {
    if (this.studioPrefs.muted) return;
    const vol = this.studioPrefs.masterVolume * this.studioPrefs.sfxVolume * 0.11;
    if (vol <= 0.002) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // ignore audio policy
    }
  }

  private t(idText: string, enText: string): string {
    return this.studioPrefs.locale === 'en' ? enText : idText;
  }

  private emitSnapshot(): void {
    this.callbacks.onSnapshot(this.getSnapshot());
  }
}
