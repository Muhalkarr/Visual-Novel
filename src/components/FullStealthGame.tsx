import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpCircle,
  Award,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Cloud,
  CloudFog,
  CloudRain,
  Coffee,
  Coins,
  Cpu,
  Crosshair,
  DoorOpen,
  Download,
  Eye,
  Footprints,
  Ghost,
  Gift,
  Heart,
  Home,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Map,
  MapPin,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Route,
  Save,
  ShieldAlert,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  Swords,
  Terminal,
  Trophy,
  Upload,
  UserCheck,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
  ZapOff,
} from 'lucide-react';
import { DialogueModal, DialogueNode } from './DialogueModal';
import { computeDayNightLighting, formatMinutesToHHMM } from './DayNightTimeSlider';
import {
  RomanceEndingCgModal,
  RomanceGiftShopModal,
  SafeHouseModal,
  SpeedrunLeaderboardModal,
  StudioSettingsModal,
} from './GameMetaModals';
import {
  DateQuizCafeMiniGame,
  DoorLockpickMiniGame,
  TerminalHackMiniGame,
} from './InteractiveMiniGames';
import {
  DoorPortal,
  EngineSnapshot,
  GameEngine,
  MissionMode,
  SandboxDebugState,
} from '../engine/GameEngine';
import { MiniGameMode, MiniGameResult } from '../engine/MiniGameModule';
import { DialogueBranchManager } from '../engine/DialogueBranchManager';
import { RetroAudioController } from '../engine/RetroAudioController';
import { VisualNovelPortraitManager } from '../engine/VisualNovelPortraitManager';
import {
  RelationshipSnapshot,
} from '../engine/VisualNovelRelationshipEngine';
import { CGMemoryGallery } from './CGMemoryGallery';
import { MemoryGallery } from './MemoryGallery';
import { MiniGameOverlay } from './MiniGameOverlay';
import { WeekendCalendarModal } from './PixelExpansionModals';
import { PixelVnStage } from './PixelVnStage';
import { RelationshipDashboard } from './RelationshipDashboard';
import { RelationshipJournalModal } from './RelationshipJournalModal';
import { MidnightArchivesModal } from './MidnightArchivesModal';
import { AliasIdentityModal, AliasIdentityId } from './AliasIdentityModal';
import { GlitchedHeartOverlay } from './GlitchedHeartOverlay';
import { RelationshipHistoryLog } from './RelationshipHistoryLog';
import { RecCampusLifeHubModal } from './RecCampusLifeHubModal';
import { RecNightCameraHubModal } from './RecNightCameraHubModal';
import { JoggingTurnCombatModal } from './JoggingTurnCombatModal';
import { WebChiptuneEngine } from './WebChiptuneEngine';
import { CloudSaveModal } from './CloudSaveModal';
import { InGamePhoneModal, PhoneTabId } from './InGamePhoneModal';
import { PrologueDirector, PrologueBackgroundType } from './PrologueDirector';
import { CaseMapOverlay } from './CaseMapOverlay';
import { ObjectiveBanner } from './ObjectiveBanner';
import { StealthQteOverlay } from './StealthQteOverlay';
import { CompactUIContainer, VnAutoSaveStatus } from './CompactUIContainer';
import { EventNotifier } from './EventNotifier';
import {
  ActiveEmergentEvent,
  resolveEmergentCampusEvent,
  spawnEmergentCampusEvent,
} from '../engine/EmergentEventsEngine';
import { WEATHER_SYSTEM_CONFIGS } from '../engine/WeatherSystem';
import {
  StealthRadialGadgetAction,
  StealthRadialWheel,
} from './StealthRadialWheel';
import {
  CloudSaveManager,
  loadOfflineSaveQueue,
  stampLocalUpdatedAtMs,
} from '../engine/CloudSaveManager';
import { NPC_PERSONA_LIST, NpcPersonaType } from '../engine/NpcPersonaManager';
import {
  StatLevelUpEvent,
  applyExtendRentGrace,
  applyPayRent,
  applyUseDailySupply,
  detectStatLevelUps,
  getActiveStoryObjective,
  isPlayerFeatureUnlocked,
} from '../engine/RecLifeCycleManager';
import { CapturedReplaySession, ReplayChoiceEntry } from '../types/replaySession';
import {
  AgentProgressionDao,
  CHAPTER_2_WORLD_SCHEMA,
  DailySupplyId,
  LiveGameSaveSlot,
  NIGHT_INFILTRATION_TARGETS,
  NIGHT_INFILTRATION_WORLD_SCHEMA,
  ROMANCE_CAMPUS_SCHEMA,
  ROMANCE_CHARACTERS,
  ROMANCE_GIFTS,
  RomanceCharacterDef,
  RomanceCharacterId,
  RomanceProgressDao,
  SaveDaoSchema,
  SpeedrunRecord,
  StudioModulePrefs,
  WeatherCondition,
  WorldQuestSchema,
  getDailyChallengeForToday,
  loadAgentProgressionDao,
  loadLiveSaveSlot,
  loadStudioModulePrefs,
  resetStudioModulePrefs,
  saveAgentProgressionDao,
  saveLiveSaveSlot,
  saveRomanceProgressDao,
  saveStudioModulePrefs,
} from '../types/studioGameSchema';

interface ToastNotification {
  id: string;
  title: string;
  detail: string;
  tone: 'info' | 'success' | 'warning';
}

interface CapturedPhotoItem {
  id: string;
  dataUrl: string;
  roomName: string;
  caption: string;
  timestamp: string;
  validEvidence: boolean;
}

interface AchievementDef {
  id: string;
  titleId: string;
  titleEn: string;
  descId: string;
  descEn: string;
}

export interface FullStealthGameProps {
  worldSchema: WorldQuestSchema;
  saveSchema: SaveDaoSchema;
  studioModeEnabled?: boolean;
  studioUnlockAll?: boolean;
  onOpenStudioWorld?: () => void;
  onOpenStudioSave?: () => void;
  onOpenCodeGenerator?: (componentId: string) => void;
  onSaveReplaySession?: (session: CapturedReplaySession) => void;
  onLogReplayChoice?: (entry: ReplayChoiceEntry) => void;
  onSyncWorldAffinity?: (
    affectionMap: Record<string, number>,
    opts?: { forceSave?: boolean }
  ) => void;
  onOpenReplayDebugger?: () => void;
}

const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_first_photo',
    titleId: 'Paparazzi Rahasia',
    titleEn: 'Covert Paparazzi',
    descId: 'Rekam foto bukti dokumen rahasia dengan kamera DSLR.',
    descEn: 'Capture a valid classified evidence photograph.',
  },
  {
    id: 'ach_emp_master',
    titleId: 'Sabotase EMP',
    titleEn: 'EMP Saboteur',
    descId: 'Lumpuhkan satpam, CCTV, atau Boss Drone memakai EMP.',
    descEn: 'Disable security units or Boss Drone with EMP.',
  },
  {
    id: 'ach_vip_hacker',
    titleId: 'Peretas VIP',
    titleEn: 'VIP Decryptor',
    descId: 'Selesaikan mini-game dekripsi Terminal Server hingga 100%.',
    descEn: 'Complete Terminal Cipher decryption to 100%.',
  },
  {
    id: 'ach_ally_bond',
    titleId: 'Sahabat Agen',
    titleEn: 'Trusted Operative',
    descId: 'Raih tingkat afeksi 65+ bersama Rina atau Bima.',
    descEn: 'Reach 65+ affection with Rina or Bima.',
  },
  {
    id: 'ach_ghost_clear',
    titleId: 'Ghost Infiltrator',
    titleEn: 'Ghost Infiltrator',
    descId: 'Selesaikan ekstraksi tanpa memicu status CHASE.',
    descEn: 'Complete extraction without triggering CHASE state.',
  },
];

export const FullStealthGame: React.FC<FullStealthGameProps> = ({
  worldSchema,
  saveSchema,
  studioModeEnabled = false,
  studioUnlockAll = false,
  onOpenStudioWorld,
  onOpenStudioSave,
  onOpenCodeGenerator,
  onSaveReplaySession,
  onLogReplayChoice,
  onSyncWorldAffinity,
  onOpenReplayDebugger,
}) => {
  const dailyChallenge = useMemo(() => getDailyChallengeForToday(), []);

  // Persistent DAO State
  const [studioPrefs, setStudioPrefs] = useState<StudioModulePrefs>(() =>
    loadStudioModulePrefs()
  );
  const [progression, setProgression] = useState<AgentProgressionDao>(() =>
    loadAgentProgressionDao()
  );
  const [debugState, setDebugState] = useState<SandboxDebugState>({
    wireframeAndRaycast: false,
    stealthHeatmap: false,
    perfHeatmap: false,
    pathfindingWaypoints: false,
    questHudOverlay: true,
    liveInspectorPanel: false,
  });

  // UI & Modal State
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [toastMsg, setToastMsg] = useState<string>(
    'Siap menyusup. Pilih Chapter 1, Chapter 2 (Boss Drone), atau Tantangan Harian.'
  );
  const [flashActive, setFlashActive] = useState<boolean>(false);
  const [dialogueNode, setDialogueNode] = useState<DialogueNode | null>(null);
  const [npcAffection, setNpcAffection] = useState<Record<string, number>>({
    rina_leader: 55,
    bima_archivist: 45,
    guard_roni: 25,
  });
  const [photoGallery, setPhotoGallery] = useState<CapturedPhotoItem[]>([]);
  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>([]);
  const [savedSlotExists, setSavedSlotExists] = useState<boolean>(
    () => loadLiveSaveSlot() !== null
  );

  // Modals
  const [showStudioModal, setShowStudioModal] = useState(false);
  const [showSafeHouse, setShowSafeHouse] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showGalleryModal, setShowGalleryModal] = useState(false);
  const [showAchievementsModal, setShowAchievementsModal] = useState(false);
  const [hackMiniGameOpen, setHackMiniGameOpen] = useState(false);
  const [lockpickDoor, setLockpickDoor] = useState<DoorPortal | null>(null);
  const [showGiftShop, setShowGiftShop] = useState(false);
  const [dateMiniGameCharId, setDateMiniGameCharId] = useState<RomanceCharacterId | null>(null);
  const [activeMiniGame, setActiveMiniGame] = useState<{
    mode: MiniGameMode;
    charId: RomanceCharacterId;
  } | null>(null);
  const [pixelVnMode, setPixelVnMode] = useState<boolean>(true);
  const [show2dDebugDrawer, setShow2dDebugDrawer] = useState<boolean>(false);
  const [showRelationshipDashboard, setShowRelationshipDashboard] = useState<boolean>(false);
  const [showHistoryLog, setShowHistoryLog] = useState<boolean>(false);
  const [showWeekendCalendar, setShowWeekendCalendar] = useState<boolean>(false);
  const [showCgMemoryGallery, setShowCgMemoryGallery] = useState<boolean>(false);
  const [showChiptuneMixer, setShowChiptuneMixer] = useState<boolean>(false);
  const [showCampusLifeHub, setShowCampusLifeHub] = useState<boolean>(false);
  const [showNightCameraHub, setShowNightCameraHub] = useState<boolean>(false);
  const [showJoggingCombat, setShowJoggingCombat] = useState<boolean>(false);
  const [joggingInitialEnemyId, setJoggingInitialEnemyId] = useState<string | null>(null);
  const [showRentDueModal, setShowRentDueModal] = useState<boolean>(false);
  const [showCloudSaveModal, setShowCloudSaveModal] = useState<boolean>(false);
  const [riskFxType, setRiskFxType] = useState<'glitched_heart' | 'tense_shutter' | null>(null);
  const [showPhoneModal, setShowPhoneModal] = useState<boolean>(false);
  const [showCaseMapModal, setShowCaseMapModal] = useState<boolean>(false);
  const [showPrologueDirector, setShowPrologueDirector] = useState<boolean>(false);
  const [phoneInitialTab, setPhoneInitialTab] = useState<PhoneTabId>('mystery');
  const [showRadialWheel, setShowRadialWheel] = useState<boolean>(false);
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(
    () => loadOfflineSaveQueue().length
  );
  const [endingChar, setEndingChar] = useState<RomanceCharacterDef | null>(null);
  const [levelUpBanner, setLevelUpBanner] = useState<StatLevelUpEvent | null>(null);
  const [showJournalModal, setShowJournalModal] = useState<boolean>(false);
  const [showArchivesModal, setShowArchivesModal] = useState<boolean>(false);
  const [showAliasModal, setShowAliasModal] = useState<boolean>(false);
  const [activeAliasId, setActiveAliasId] = useState<AliasIdentityId>('casual_student');
  const [bgmPlaying, setBgmPlaying] = useState<boolean>(false);
  const [activeEmergentEvent, setActiveEmergentEvent] = useState<ActiveEmergentEvent | null>(null);
  const [stealthQteState, setStealthQteState] = useState<{
    active: boolean;
    contextLabel: string;
    onWin: () => void;
    onLose: () => void;
  } | null>(null);
  const [vnAutoSaveState, setVnAutoSaveState] = useState<VnAutoSaveStatus>({
    status: 'idle',
    lastSavedLabel: null,
  });
  const autoSaveBadgeTimerRef = useRef<number | null>(null);

  // Analog Joystick UI
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileImportRef = useRef<HTMLInputElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const relEngineRef = useRef<DialogueBranchManager | null>(null);
  const portraitManagerRef = useRef<VisualNovelPortraitManager | null>(null);
  const audioControllerRef = useRef<RetroAudioController | null>(null);
  const snapshotRef = useRef<EngineSnapshot | null>(null);
  const isSyncingFromEngineRef = useRef<boolean>(false);
  const lastEngineRomanceSigRef = useRef<string>('');
  const prevStatsRef = useRef(relEngineRef.current?.getProgress().studentStats ?? {
    intelligence: 14,
    dexterity: 14,
    charm: 15,
  });

  const pushToast = useCallback(
    (title: string, detail: string, tone: ToastNotification['tone'] = 'info') => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToastMsg(`${title}: ${detail}`);
      setToasts((prev) => [{ id, title, detail, tone }, ...prev].slice(0, 3));
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    []
  );

  const openPhoneAtTab = useCallback((tab: PhoneTabId) => {
    setPhoneInitialTab(tab);
    setShowPhoneModal(true);
  }, []);

  const handleClearRiskFx = useCallback(() => {
    setRiskFxType(null);
  }, []);

  const lastLoggedChoiceSigRef = useRef<string>('');
  const lastAffinitySigRef = useRef<string>('');
  const onLogReplayChoiceRef = useRef(onLogReplayChoice);
  const onSyncWorldAffinityRef = useRef(onSyncWorldAffinity);

  useEffect(() => {
    onLogReplayChoiceRef.current = onLogReplayChoice;
  }, [onLogReplayChoice]);

  useEffect(() => {
    onSyncWorldAffinityRef.current = onSyncWorldAffinity;
  }, [onSyncWorldAffinity]);

  const unlockedAchRef = useRef<string[]>([]);

  const unlockAchievement = useCallback(
    (achId: string) => {
      if (unlockedAchRef.current.includes(achId)) return;
      unlockedAchRef.current = [...unlockedAchRef.current, achId];
      setUnlockedAchievements(unlockedAchRef.current);
      const def = ACHIEVEMENTS.find((a) => a.id === achId);
      if (def) {
        pushToast('Pencapaian Terbuka!', def.titleId, 'success');
      }
    },
    [pushToast]
  );

  // Initialize Unified Pure-TS GameEngine, VisualNovelRelationshipEngine & PortraitManager Once
  if (!engineRef.current) {
    engineRef.current = new GameEngine({
      worldSchema,
      saveSchema,
      studioPrefs,
      progression,
      debugState,
      callbacks: {
        onSnapshot: () => {},
        onToast: () => {},
        onFlash: () => {},
        onPhotoCaptured: () => {},
        onTriggerDialogue: () => {},
        onTriggerHackMiniGame: () => {},
        onTriggerLockpickMiniGame: () => {},
        onQuestCompleted: () => {},
        onAchievement: () => {},
        onScrapEarned: () => {},
        onMissionVictory: () => {},
        onEmergencyConsequence: () => {},
      },
    });
  }
  if (!relEngineRef.current) {
    relEngineRef.current = new DialogueBranchManager();
  }
  if (!portraitManagerRef.current) {
    portraitManagerRef.current = new VisualNovelPortraitManager(true);
  }
  if (!audioControllerRef.current) {
    audioControllerRef.current = new RetroAudioController();
    audioControllerRef.current.setStudioAudioConfig({
      muted: studioPrefs.muted,
      masterVolume: studioPrefs.masterVolume,
      sfxVolume: studioPrefs.sfxVolume,
    });
  }

  const [snapshot, setSnapshot] = useState<EngineSnapshot>(() =>
    engineRef.current!.getSnapshot()
  );
  const [relSnapshot, setRelSnapshot] = useState<RelationshipSnapshot>(() =>
    relEngineRef.current!.getSnapshot()
  );
  snapshotRef.current = snapshot;

  // Bind Engine Callbacks & Lifecycle
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    // Assign live callbacks directly on engine instance
    (engine as unknown as { callbacks: GameEngine['callbacks'] }).callbacks = {
      onSnapshot: (snap) => {
        setSnapshot(snap);
        const rp = snap.romanceProgress;
        const sig = JSON.stringify({
          aff: rp.affectionMap,
          ang: rp.angryCharacters,
          jeal: rp.jealousyMap,
          vnt: rp.discoveredVantageIds,
          cams: rp.hiddenCameras,
          clues: rp.unlockedDiaryClues,
          qLen: rp.capturedMediaQueue.length,
          coins: rp.allowanceCoins,
          stam: rp.stamina,
          bat: rp.cameraGear.currentBattery,
          day: rp.dayCount,
          sp: rp.stealthPoints,
          ws: rp.workshopUpgrades,
          pro: rp.prologueCompleted,
        });
        if (!isSyncingFromEngineRef.current && sig !== lastEngineRomanceSigRef.current) {
          lastEngineRomanceSigRef.current = sig;
          isSyncingFromEngineRef.current = true;
          try {
            relEngineRef.current?.syncExternalProgress(rp);
          } finally {
            isSyncingFromEngineRef.current = false;
          }
        }
      },
      onToast: (title, detail, tone) => pushToast(title, detail, tone),
      onFlash: () => {
        setFlashActive(true);
        setTimeout(() => setFlashActive(false), 120);
      },
      onPhotoCaptured: (dataUrl, roomName, validEvidence) => {
        stampLocalUpdatedAtMs();
        setPhotoGallery((prev) =>
          [
            {
              id: `cg_${Date.now()}`,
              dataUrl,
              roomName,
              caption: validEvidence
                ? 'Dokumen Cetak Biru Rahasia'
                : 'Aktivitas Patroli Keamanan',
              timestamp: new Date().toLocaleTimeString('id-ID', { hour12: false }),
              validEvidence,
            },
            ...prev,
          ].slice(0, 12)
        );
      },
      onTriggerDialogue: (npcId) => {
        const snap = engine.getSnapshot();
        if (npcId === 'rina_leader') {
          setDialogueNode({
            npcId: 'rina_leader',
            speaker: `Rina (Ketua Klub) · [${snap.npcStates.rina_leader ?? 'Idle'}]`,
            expression: snap.flags.server_decrypted
              ? 'senyum'
              : snap.suspicion > 0.4
                ? 'waspada'
                : 'netral',
            affectionScore: npcAffection.rina_leader ?? 55,
            text: snap.flags.server_decrypted
              ? 'Server berhasil diretas! Segera menuju titik evakuasi sekarang.'
              : 'Gunakan [Q] EMP, [G] Noise Decoy, atau [F] Smoke Capsule untuk menembus pengawasan kamera & patroli.',
            choices: [
              {
                text: 'Minta saran taktis tentang Drone & CCTV',
                affectionDelta: 8,
                action: () => {
                  setNpcAffection((prev) => {
                    const nextVal = Math.min(100, (prev.rina_leader ?? 55) + 8);
                    if (nextVal >= 65) unlockAchievement('ach_ally_bond');
                    engine.setAffectionMap({ ...prev, rina_leader: nextVal });
                    return { ...prev, rina_leader: nextVal };
                  });
                  pushToast('Interaksi Rina Selesai', 'Tip: EMP [Q] meruntuhkan perisai Boss Drone Sentinel-X.', 'info');
                  setDialogueNode(null);
                },
              },
              {
                text: 'Kirim laporan koordinat lapangan',
                affectionDelta: 12,
                action: () => {
                  setNpcAffection((prev) => {
                    const nextVal = Math.min(100, (prev.rina_leader ?? 55) + 12);
                    if (nextVal >= 65) unlockAchievement('ach_ally_bond');
                    engine.setAffectionMap({ ...prev, rina_leader: nextVal });
                    return { ...prev, rina_leader: nextVal };
                  });
                  pushToast('Afeksi Rina Naik', 'Komunikasi tim diperkuat.', 'success');
                  setDialogueNode(null);
                },
              },
            ],
          });
        } else {
          setDialogueNode({
            npcId: 'bima_archivist',
            speaker: `Bima (Arsiparis) · [${snap.npcStates.bima_archivist ?? 'Idle'}]`,
            expression: snap.flags.evidence_photographed ? 'senyum' : 'waspada',
            affectionScore: npcAffection.bima_archivist ?? 45,
            text: 'Saya memegang kunci bypass untuk Mini-Game Cipher Server VIP dan cadangan baterai EMP.',
            choices: [
              {
                text: 'Ambil Kode Bypass (Dekripsi Cipher 2x Lebih Cepat)',
                affectionDelta: 10,
                action: () => {
                  engine.setHackSpeedMultiplier(2.0);
                  setNpcAffection((prev) => {
                    const nextVal = Math.min(100, (prev.bima_archivist ?? 45) + 10);
                    if (nextVal >= 65) unlockAchievement('ach_ally_bond');
                    engine.setAffectionMap({ ...prev, bima_archivist: nextVal });
                    return { ...prev, bima_archivist: nextVal };
                  });
                  pushToast('Interaksi Bima Selesai', 'Kode bypass aktif pada Mini-Game Terminal!', 'success');
                  setDialogueNode(null);
                },
              },
              {
                text: 'Minta Baterai EMP (+1 Muatan EMP)',
                affectionDelta: 12,
                action: () => {
                  engine.addEmpCharge(1);
                  setNpcAffection((prev) => {
                    const nextVal = Math.min(100, (prev.bima_archivist ?? 45) + 12);
                    if (nextVal >= 65) unlockAchievement('ach_ally_bond');
                    engine.setAffectionMap({ ...prev, bima_archivist: nextVal });
                    return { ...prev, bima_archivist: nextVal };
                  });
                  pushToast('EMP Supply', 'Bima memberikan +1 Muatan EMP.', 'success');
                  setDialogueNode(null);
                },
              },
            ],
          });
        }
      },
      onTriggerRomanceDialogue: (charDef, slot) => {
        const slotKey = engine.getSnapshot().scheduleSlotKey;
        relEngineRef.current?.startCharacterRoute(charDef.id, slotKey, slot.roomId);
        setPixelVnMode(true);
      },
      onOpenGiftShop: () => setShowGiftShop(true),
      onTriggerDateMiniGame: (charId) => setActiveMiniGame({ mode: 'chat_quiz', charId }),
      onRomanceEnding: (charDef) => setEndingChar(charDef),
      onTimeSlotOrRoomSync: (slotKey, roomId) => {
        relEngineRef.current?.evaluateAffectionEvents(slotKey, roomId);
      },
      onTriggerHackMiniGame: () => setHackMiniGameOpen(true),
      onTriggerLockpickMiniGame: (door) => setLockpickDoor(door),
      onQuestCompleted: (questId) => {
        const modeNow = engine.getSnapshot().missionMode;
        const activeSchema =
          modeNow === 'romance_vn'
            ? ROMANCE_CAMPUS_SCHEMA
            : modeNow === 'night_infiltration'
              ? NIGHT_INFILTRATION_WORLD_SCHEMA
              : modeNow === 'chapter_2'
                ? CHAPTER_2_WORLD_SCHEMA
                : worldSchema;
        const q = activeSchema.quests.find((item) => item.id === questId);
        if (q) {
          pushToast(
            q.title,
            `NPC ${q.npcTrigger.npcId} → ${q.npcTrigger.targetState}: ${q.npcTrigger.dialogueHint}`,
            'success'
          );
        }
      },
      onAchievement: (achId) => unlockAchievement(achId),
      onScrapEarned: (amount) => {
        setProgression((prev) => {
          const next = { ...prev, intelScrap: prev.intelScrap + amount };
          saveAgentProgressionDao(next);
          return next;
        });
      },
      onMissionVictory: ({ missionMode, elapsedSec, missionScore, ghostClear, scrapEarned }) => {
        const rank: SpeedrunRecord['rank'] =
          elapsedSec <= 65 && ghostClear ? 'S' : elapsedSec <= 120 ? 'A' : 'B';
        const record: SpeedrunRecord = {
          id: `run_${Date.now()}`,
          chapterId:
            missionMode === 'romance_vn' || missionMode === 'night_infiltration'
              ? 'chapter_1'
              : missionMode,
          chapterLabel:
            missionMode === 'night_infiltration'
              ? 'Infiltrasi Kamar Malam'
              : missionMode === 'chapter_2'
                ? 'Chapter 2 (Boss Drone)'
                : missionMode === 'daily_challenge'
                  ? `Harian (${dailyChallenge.titleId})`
                  : 'Chapter 1',
          timeSec: elapsedSec,
          score: missionScore,
          ghostClear,
          rank,
          recordedAt: new Date().toLocaleTimeString('id-ID', { hour12: false }),
        };

        setProgression((prev) => {
          const next: AgentProgressionDao = {
            ...prev,
            intelScrap: prev.intelScrap + scrapEarned,
            unlockedChapters:
              missionMode === 'chapter_1' ? Math.max(2, prev.unlockedChapters) : prev.unlockedChapters,
            speedrunRecords: [record, ...prev.speedrunRecords].slice(0, 20),
            dailyCompletedDates:
              missionMode === 'daily_challenge' &&
              !prev.dailyCompletedDates.includes(dailyChallenge.dateKey)
                ? [...prev.dailyCompletedDates, dailyChallenge.dateKey]
                : prev.dailyCompletedDates,
          };
          saveAgentProgressionDao(next);
          engine.updateProgression(next);
          return next;
        });

        pushToast(
          `Misi Selesai · Rank ${rank}!`,
          `+${scrapEarned} Intel Scrap & Rekor Speedrun disimpan ke SaveDAO.`,
          'success'
        );
      },
      onReplaySaved: onSaveReplaySession,
      onEmergencyConsequence: (penalty, detail) => {
        const nextProg = engine.getSnapshot().romanceProgress;
        relEngineRef.current?.syncExternalProgress(nextProg);
        setShowRadialWheel(false);
        setPixelVnMode(true);
        relEngineRef.current?.startConsequenceScene(penalty, detail);
      },
      onWeatherChanged: (weather) => {
        const cfg = WEATHER_SYSTEM_CONFIGS[weather] ?? WEATHER_SYSTEM_CONFIGS.clear;
        audioControllerRef.current?.syncWeatherAmbient(weather, true, cfg.ambientIntensity);
      },
      onTriggerStealthQte: (contextLabel, onWin, onLose) => {
        setStealthQteState({ active: true, contextLabel, onWin, onLose });
      },
      onRiskFxTriggered: (fx) => setRiskFxType(fx),
    };
  }, [
    dailyChallenge,
    npcAffection,
    onSaveReplaySession,
    pushToast,
    unlockAchievement,
    worldSchema,
  ]);

  // Bind VisualNovelRelationshipEngine Callbacks & Initialize Pixel VN Session
  useEffect(() => {
    const relEngine = relEngineRef.current;
    const engine = engineRef.current;
    if (!relEngine || !engine) return;

    relEngine.setCallbacks({
      onSnapshot: (relSnap) => {
        setRelSnapshot(relSnap);
        if (!isSyncingFromEngineRef.current) {
          isSyncingFromEngineRef.current = true;
          try {
            engine.updateRomanceProgress(relSnap.progress);
          } finally {
            isSyncingFromEngineRef.current = false;
          }
        }
      },
      onAffectionEventTriggered: (evt) => {
        audioControllerRef.current?.triggerEventThemeCrossfade();
        audioControllerRef.current?.playEventFanfare();
        pushToast(evt.title, `Event Afeksi 24 Jam terbuka (+¢${evt.coinReward})!`, 'success');
        if (evt.roomId) engine.navigateToRoom(evt.roomId);
      },
      onLaunchMiniGame: (mode, charId) => {
        engine.setPhase('MINI_GAME');
        setActiveMiniGame({ mode, charId });
      },
      onOpenGiftShop: () => setShowGiftShop(true),
      onRestNextDay: () => {
        engine.restAtCafeOrNextDay();
        const nextProg = engine.getSnapshot().romanceProgress;
        relEngine.syncExternalProgress(nextProg);
        if (nextProg.consequenceState?.activePenalty === 'rent_overdue') {
          setPixelVnMode(true);
          relEngine.startConsequenceScene('rent_overdue');
        } else if (nextProg.rentState?.overdue) {
          setShowRentDueModal(true);
        }
      },
      onTriggerEnding: (charDef) => engine.triggerEndingForChar(charDef.id),
      onToast: (title, detail, tone) => pushToast(title, detail, tone),
      onRiskFxTriggered: (fx) => setRiskFxType(fx),
      onChoiceLogged: (evt) => {
        const curSnap = snapshotRef.current;
        const curProg = relEngineRef.current?.getProgress();
        const roomName =
          ROMANCE_CAMPUS_SCHEMA.rooms.find((r) => r.id === evt.roomId)?.name ??
          worldSchema.rooms.find((r) => r.id === evt.roomId)?.name ??
          evt.roomId;
        const gameTimeMinutes = studioPrefs.timeMinutes;
        const dayCount = curProg?.dayCount ?? 1;
        const now = Date.now();
        const sig = `${evt.nodeId}:${evt.choiceId}:${Math.floor(now / 150)}`;
        if (sig === lastLoggedChoiceSigRef.current) return;
        lastLoggedChoiceSigRef.current = sig;

        onLogReplayChoiceRef.current?.({
          id: `choice_${now}_${Math.random().toString(36).slice(2, 6)}`,
          timestampMs: Math.round((curSnap?.elapsedSec ?? 0) * 1000),
          recordedAt: new Date().toLocaleTimeString('id-ID', { hour12: false }),
          dayCount,
          gameTimeMinutes,
          roomId: evt.roomId,
          roomName,
          charId: evt.charId,
          speakerName: evt.speakerName,
          nodeId: evt.nodeId,
          choiceId: evt.choiceId,
          choiceLabel: evt.choiceLabel,
          riskLevel: evt.riskLevel,
          affectionDelta: evt.affectionDelta,
          suspicionDelta: evt.suspicionDelta,
        });
      },
    });

    // Boot directly into Pixel VN mode
    engine.startMission({
      mode: 'romance_vn',
      studioSchema: worldSchema,
      withCutscene: false,
    });
    const initProg = relEngine.getProgress();
    if (!initProg.nameConfirmed) {
      relEngine.openNamingIntro();
    } else if (!initProg.prologueCompleted && !studioPrefs.skipIntroCutscene) {
      setShowPrologueDirector(true);
    }

    const unsubAudio = audioControllerRef.current?.subscribe((aSnap) => {
      setBgmPlaying(aSnap.bgmPlaying);
    });

    return () => {
      unsubAudio?.();
      engine.destroy();
      audioControllerRef.current?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const affMap = relSnapshot.progress.affectionMap;
    if (!affMap) return;
    const sig = JSON.stringify(affMap);
    if (sig === lastAffinitySigRef.current) return;
    lastAffinitySigRef.current = sig;
    onSyncWorldAffinityRef.current?.(affMap);
  }, [relSnapshot.progress.affectionMap]);

  // Periodic 15-second auto-save of VN characterAffinity & romance progress during VN gameplay
  useEffect(() => {
    if (!pixelVnMode) return;
    const interval = window.setInterval(() => {
      const curProg = relEngineRef.current?.getProgress();
      if (!curProg) return;
      saveRomanceProgressDao(curProg);
      onSyncWorldAffinityRef.current?.(curProg.affectionMap, { forceSave: true });
      const savedAt = new Date().toLocaleTimeString('id-ID', { hour12: false });
      setVnAutoSaveState((prev) => ({
        status: 'saving',
        lastSavedLabel: prev.lastSavedLabel,
      }));
      if (autoSaveBadgeTimerRef.current !== null) {
        window.clearTimeout(autoSaveBadgeTimerRef.current);
      }
      autoSaveBadgeTimerRef.current = window.setTimeout(() => {
        setVnAutoSaveState({
          status: 'saved',
          lastSavedLabel: savedAt,
        });
        if (autoSaveBadgeTimerRef.current !== null) {
          window.clearTimeout(autoSaveBadgeTimerRef.current);
        }
        autoSaveBadgeTimerRef.current = window.setTimeout(() => {
          setVnAutoSaveState((prev) => (prev.status === 'saved' ? { ...prev, status: 'idle' } : prev));
          autoSaveBadgeTimerRef.current = null;
        }, 2500);
      }, 450);
    }, 15000);

    return () => {
      window.clearInterval(interval);
      if (autoSaveBadgeTimerRef.current !== null) {
        window.clearTimeout(autoSaveBadgeTimerRef.current);
        autoSaveBadgeTimerRef.current = null;
      }
    };
  }, [pixelVnMode]);

  // Re-attach canvas cleanly whenever 2D canvas mounts/toggles
  useEffect(() => {
    engineRef.current?.attachCanvas(canvasRef.current);
  }, [pixelVnMode, show2dDebugDrawer]);

  // Live Studio Schema & Progression sync
  useEffect(() => {
    engineRef.current?.updateWorldSchema(worldSchema);
  }, [worldSchema]);

  useEffect(() => {
    engineRef.current?.updateSaveSchema(saveSchema);
  }, [saveSchema]);

  useEffect(() => {
    engineRef.current?.updateProgression(progression);
  }, [progression]);

  useEffect(() => {
    relEngineRef.current?.toggleStudioUnlockAll(Boolean(studioUnlockAll));
  }, [studioUnlockAll]);

  useEffect(() => {
    const onExternalPrefsUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<StudioModulePrefs>).detail;
      if (!detail) return;
      setStudioPrefs(detail);
      engineRef.current?.updateModuleSettings(detail);
      audioControllerRef.current?.setStudioAudioConfig({
        muted: detail.muted,
        masterVolume: detail.masterVolume,
        sfxVolume: detail.sfxVolume,
      });
    };
    window.addEventListener('studio_prefs_updated', onExternalPrefsUpdate);
    return () => window.removeEventListener('studio_prefs_updated', onExternalPrefsUpdate);
  }, []);

  // Subscribe to offline CloudSave queue updates
  useEffect(() => {
    return CloudSaveManager.subscribeQueueChange(() => {
      setOfflineQueueCount(loadOfflineSaveQueue().length);
    });
  }, []);

  // Live Telemetry Ticker (4Hz for Debug Inspector without hurting 60fps Canvas loop)
  useEffect(() => {
    if (!debugState.liveInspectorPanel) return;
    const id = setInterval(() => {
      if (engineRef.current) setSnapshot(engineRef.current.getSnapshot());
    }, 250);
    return () => clearInterval(id);
  }, [debugState.liveInspectorPanel]);

  // Keyboard Listeners forwarded to GameEngine
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
      ) {
        return;
      }
      const engine = engineRef.current;
      if (!engine) return;
      const k = e.key.toLowerCase();
      engine.setKey(k, true);

      const modalOpen =
        Boolean(dialogueNode) ||
        hackMiniGameOpen ||
        Boolean(lockpickDoor) ||
        showStudioModal ||
        showSafeHouse ||
        showGiftShop ||
        showGalleryModal ||
        showCgMemoryGallery ||
        showChiptuneMixer ||
        showCampusLifeHub ||
        showNightCameraHub ||
        showJoggingCombat ||
        showRentDueModal ||
        showCloudSaveModal ||
        showPhoneModal ||
        showRelationshipDashboard ||
        showHistoryLog ||
        showWeekendCalendar ||
        showCaseMapModal ||
        showPrologueDirector ||
        showJournalModal ||
        showArchivesModal ||
        showAliasModal ||
        Boolean(stealthQteState?.active) ||
        Boolean(dateMiniGameCharId) ||
        Boolean(activeMiniGame) ||
        Boolean(endingChar);
      if (modalOpen) return;

      if (e.key === 'Tab') {
        if (!pixelVnMode && engine.getPhase() === 'PLAYING') {
          e.preventDefault();
          setShowRadialWheel((prev) => !prev);
        }
        return;
      }

      if (e.key === ' ' || e.code === 'Space') {
        if (engine.getPhase() === 'PLAYING') {
          e.preventDefault();
          engine.triggerPhoto();
        }
      } else if (k === 'q') {
        engine.triggerEmp();
      } else if (k === 'g') {
        engine.triggerDecoy();
      } else if (k === 'f') {
        engine.triggerSmoke();
      } else if (k === 'e') {
        engine.triggerContextAction();
      } else if (k === 'v') {
        const vfUnlock = isPlayerFeatureUnlocked(
          engine.getSnapshot().romanceProgress,
          'viewfinder_training'
        );
        if (!vfUnlock.unlocked) {
          pushToast('Viewfinder Terkunci', vfUnlock.reason, 'warning');
        } else {
          engine.toggleViewfinder();
        }
      } else if (k === 'r') {
        const ghostUnlock = isPlayerFeatureUnlocked(
          engine.getSnapshot().romanceProgress,
          'ghost_replay'
        );
        if (!ghostUnlock.unlocked) {
          pushToast('Ghost Replay Terkunci', ghostUnlock.reason, 'warning');
        } else {
          engine.toggleGhostReplay();
        }
      } else if ((e.key === '[' || e.key === '-') && engine.getSnapshot().viewfinderActive) {
        engine.nudgeLensFocus(-5);
      } else if ((e.key === ']' || e.key === '=') && engine.getSnapshot().viewfinderActive) {
        engine.nudgeLensFocus(5);
      } else if (k === 'c') {
        if (engine.getSnapshot().missionMode === 'night_infiltration') {
          const spyUnlock = isPlayerFeatureUnlocked(
            engine.getSnapshot().romanceProgress,
            'spy_cam'
          );
          if (!spyUnlock.unlocked) {
            pushToast('Spy Cam Terkunci', spyUnlock.reason, 'warning');
          } else {
            engine.deployHiddenCameraHere();
          }
        } else {
          engine.toggleSneak();
        }
      } else if (e.key === 'Shift') {
        engine.toggleSneak();
      } else if (k === 'p' || e.key === 'Escape') {
        if (showRadialWheel) {
          setShowRadialWheel(false);
        } else if (engine.getPhase() === 'PLAYING') {
          engine.setPhase('PAUSED');
        } else if (engine.getPhase() === 'PAUSED') {
          engine.setPhase('PLAYING');
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.setKey(e.key.toLowerCase(), false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    activeMiniGame,
    dateMiniGameCharId,
    dialogueNode,
    endingChar,
    hackMiniGameOpen,
    lockpickDoor,
    pixelVnMode,
    pushToast,
    showCampusLifeHub,
    showCgMemoryGallery,
    showChiptuneMixer,
    showCloudSaveModal,
    showGalleryModal,
    showGiftShop,
    showHistoryLog,
    showJoggingCombat,
    showNightCameraHub,
    showPhoneModal,
    showRadialWheel,
    showRelationshipDashboard,
    showRentDueModal,
    showSafeHouse,
    showStudioModal,
    showWeekendCalendar,
  ]);

  // Real-time Auto-Save Preferences to SaveDAO
  const handleChangeStudioPrefs = (next: StudioModulePrefs) => {
    const saved = saveStudioModulePrefs(next);
    setStudioPrefs(saved);
    engineRef.current?.updateModuleSettings(saved);
    audioControllerRef.current?.setStudioAudioConfig({
      muted: saved.muted,
      masterVolume: saved.masterVolume,
      sfxVolume: saved.sfxVolume,
    });
  };

  const handleResetStudioPrefs = () => {
    const reset = resetStudioModulePrefs();
    setStudioPrefs(reset);
    engineRef.current?.updateModuleSettings(reset);
    audioControllerRef.current?.setStudioAudioConfig({
      muted: reset.muted,
      masterVolume: reset.masterVolume,
      sfxVolume: reset.sfxVolume,
    });
    pushToast('SaveDAO Reset', 'Preferensi Modul Studio dikembalikan ke default.', 'info');
  };

  const toggleDebugFlag = (key: keyof SandboxDebugState) => {
    setDebugState((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      engineRef.current?.setDebugOverlays(next);
      return next;
    });
  };

  const handleStartMission = (mode: MissionMode, targetRoomId?: string) => {
    engineRef.current?.startMission({
      mode,
      studioSchema: worldSchema,
      daily: mode === 'daily_challenge' ? dailyChallenge : null,
      withCutscene: mode !== 'night_infiltration',
      targetRoomId,
    });
  };

  const handleSaveCurrentGame = () => {
    const s = engineRef.current?.getSnapshot() ?? snapshot;
    const slot: LiveGameSaveSlot = {
      savedAt: new Date().toLocaleTimeString('id-ID', { hour12: false }),
      activeRoomId: s.activeRoomId,
      playerX: s.telemetry.playerX,
      playerY: s.telemetry.playerY,
      elapsedSec: s.elapsedSec,
      stats: {
        stealthIntegrity: Math.max(0, Math.round((1 - s.suspicion) * 100)),
        empCharges: s.empCharges,
        validPhotos: s.photoCount,
        missionScore: s.missionScore,
      },
      flags: s.flags,
      completedQuests: s.completedQuests,
      inventory: s.inventory,
      npcStates: s.npcStates,
    };
    saveLiveSaveSlot(slot);
    stampLocalUpdatedAtMs();
    setSavedSlotExists(true);
    pushToast('SaveGameDao', `Progres disimpan (${slot.savedAt})`, 'success');
  };

  const handleLoadSavedGame = () => {
    const slot = loadLiveSaveSlot();
    if (!slot) return;
    engineRef.current?.loadFromSaveSlot(slot);
    pushToast('SaveGameDao Loaded', `${slot.savedAt} · ${slot.activeRoomId}`, 'info');
  };

  const handleCraftGadget = (
    type: 'empExtra' | 'decoyCharges' | 'smokeCharges',
    cost: number
  ) => {
    setProgression((prev) => {
      if (prev.intelScrap < cost) return prev;
      const next: AgentProgressionDao = {
        ...prev,
        intelScrap: prev.intelScrap - cost,
        craftedGadgets: {
          ...prev.craftedGadgets,
          [type]: prev.craftedGadgets[type] + 1,
        },
      };
      saveAgentProgressionDao(next);
      engineRef.current?.updateProgression(next);
      return next;
    });
    pushToast('Safe House Craft', 'Gadget berhasil dirakit dan tersimpan ke SaveDAO.', 'success');
  };

  const handleUpgradeSkill = (
    skill: 'silentStep' | 'fastHacker' | 'wideScanner',
    cost: number
  ) => {
    setProgression((prev) => {
      if (prev.intelScrap < cost || prev.skills[skill] >= 3) return prev;
      const next: AgentProgressionDao = {
        ...prev,
        intelScrap: prev.intelScrap - cost,
        skills: {
          ...prev.skills,
          [skill]: prev.skills[skill] + 1,
        },
      };
      saveAgentProgressionDao(next);
      engineRef.current?.updateProgression(next);
      return next;
    });
    pushToast('Skill Upgraded', 'Peningkatan skill agen tersimpan permanen di SaveDAO.', 'success');
  };

  const handleExportSaveJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      snapshot,
      studioPrefs,
      progression,
      npcAffection,
      unlockedAchievements,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rec_shadow_save_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Cloud JSON Export', 'Save JSON & Studio Prefs berhasil diunduh.', 'success');
  };

  const handleImportSaveJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed?.studioPrefs) {
          handleChangeStudioPrefs({ ...studioPrefs, ...parsed.studioPrefs });
        }
        if (parsed?.progression) {
          const nextProg = { ...progression, ...parsed.progression };
          setProgression(nextProg);
          saveAgentProgressionDao(nextProg);
        }
        if (parsed?.snapshot?.telemetry) {
          engineRef.current?.loadFromSaveSlot({
            activeRoomId: parsed.snapshot.activeRoomId,
            playerX: parsed.snapshot.telemetry.playerX,
            playerY: parsed.snapshot.telemetry.playerY,
            elapsedSec: parsed.snapshot.elapsedSec ?? 0,
            stats: {
              empCharges: parsed.snapshot.empCharges ?? 2,
              validPhotos: parsed.snapshot.photoCount ?? 0,
              missionScore: parsed.snapshot.missionScore ?? 0,
            },
            flags: parsed.snapshot.flags ?? {},
            completedQuests: parsed.snapshot.completedQuests ?? [],
            inventory: parsed.snapshot.inventory ?? [],
            npcStates: parsed.snapshot.npcStates ?? {},
          });
        }
        pushToast('Cloud JSON Import', 'Data save & preferensi berhasil dimuat.', 'success');
      } catch {
        pushToast('Import Error', 'Format berkas JSON tidak valid.', 'warning');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Virtual Analog Joystick Pointer Handlers
  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const rawX = e.clientX - cx;
    const rawY = e.clientY - cy;
    const dist = Math.hypot(rawX, rawY) || 1;
    const clamped = Math.min(maxR, dist);
    const nx = (rawX / dist) * clamped;
    const ny = (rawY / dist) * clamped;
    setJoyKnob({ x: nx, y: ny, active: true });
    engineRef.current?.setJoystick(nx / maxR, ny / maxR);
  };

  const resetJoystick = () => {
    setJoyKnob({ x: 0, y: 0, active: false });
    engineRef.current?.setJoystick(0, 0);
  };

  const activeSchema =
    snapshot.missionMode === 'romance_vn'
      ? ROMANCE_CAMPUS_SCHEMA
      : snapshot.missionMode === 'night_infiltration'
        ? NIGHT_INFILTRATION_WORLD_SCHEMA
        : snapshot.missionMode === 'chapter_2'
          ? CHAPTER_2_WORLD_SCHEMA
          : worldSchema;
  const activeRoomName =
    activeSchema.rooms.find((r) => r.id === snapshot.activeRoomId)?.name ?? snapshot.activeRoomId;
  const lightingInfo = computeDayNightLighting(studioPrefs.timeMinutes);
  const isEn = studioPrefs.locale === 'en';
  const isRomance = snapshot.missionMode === 'romance_vn';
  const isNightInfil = snapshot.missionMode === 'night_infiltration';
  const scheduleSlotLabel =
    snapshot.scheduleSlotKey === 'morning'
      ? 'Pagi'
      : snapshot.scheduleSlotKey === 'afternoon'
        ? 'Siang'
        : snapshot.scheduleSlotKey === 'evening'
          ? 'Sore'
          : 'Malam';

  const handleMiniGameComplete = (result: MiniGameResult) => {
    setActiveMiniGame(null);
    const slotKey = snapshot.scheduleSlotKey;
    const updatedProg = relEngineRef.current?.applyMiniGameResult(
      result,
      slotKey,
      snapshot.activeRoomId
    );
    engineRef.current?.applyMiniGameResult(result);
    if (updatedProg) {
      engineRef.current?.updateRomanceProgress(updatedProg);
    }
  };

  const handleSyncRecProgress = useCallback(
    (nextProgress: RomanceProgressDao) => {
      stampLocalUpdatedAtMs();
      const levelUps = detectStatLevelUps(prevStatsRef.current, nextProgress.studentStats);
      prevStatsRef.current = { ...nextProgress.studentStats };
      if (levelUps.length > 0) {
        const top = levelUps[0];
        setLevelUpBanner(top);
        audioControllerRef.current?.playEventFanfare();
        pushToast(
          `Stat Level Up! ${top.label}`,
          `Naik ke Lv.${top.newLevel} (${top.value}/100)!`,
          'success'
        );
        window.setTimeout(() => {
          setLevelUpBanner((cur) => (cur?.stat === top.stat && cur.newLevel === top.newLevel ? null : cur));
        }, 4500);
      }

      if (relEngineRef.current) {
        relEngineRef.current.syncExternalProgress(nextProgress);
      } else {
        engineRef.current?.updateRomanceProgress(nextProgress);
      }
    },
    [pushToast]
  );

  const handleLaunchNightCameraMission = useCallback(
    (roomId: string, contractTitle: string) => {
      setShowNightCameraHub(false);
      setPixelVnMode(false);
      engineRef.current?.startMission({
        mode: 'night_infiltration',
        studioSchema: worldSchema,
        targetRoomId: roomId,
        withCutscene: false,
      });
      pushToast(
        `Infiltrasi Kamar: ${contractTitle}`,
        'Bobol pintu kamar target [E], potret/rekam rahasia diam-diam [Space], lalu kabur ke Koridor Utama!',
        'info'
      );
    },
    [pushToast, worldSchema]
  );

  // Sync activeAliasId to both engines whenever RomanceProgress changes
  useEffect(() => {
    const progAlias = relSnapshot.progress.activeAliasId ?? 'casual_student';
    setActiveAliasId(progAlias);
    engineRef.current?.setActiveAliasId(progAlias);
  }, [relSnapshot.progress.activeAliasId]);

  // Emergent Campus Events: periodic procedural spawn & 1s countdown resolution
  useEffect(() => {
    if (showPrologueDirector || !relSnapshot.progress.nameConfirmed) return;
    if (activeEmergentEvent) return;

    const spawnDelay = window.setTimeout(() => {
      const curProg = relEngineRef.current?.getProgress();
      if (!curProg) return;
      const spawned = spawnEmergentCampusEvent(curProg, snapshotRef.current?.scheduleSlotKey ?? 'afternoon');
      setActiveEmergentEvent(spawned);
      pushToast('Event Kampus Muncul!', `${spawned.title} · Waktu ${spawned.remainingSec} detik`, 'info');
    }, 18000);

    return () => window.clearTimeout(spawnDelay);
  }, [activeEmergentEvent, pushToast, relSnapshot.progress.nameConfirmed, showPrologueDirector]);

  const isEmergentActive = Boolean(activeEmergentEvent);
  useEffect(() => {
    if (!isEmergentActive) return;
    const interval = window.setInterval(() => {
      setActiveEmergentEvent((prev) =>
        prev ? { ...prev, remainingSec: Math.max(0, prev.remainingSec - 1) } : null
      );
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isEmergentActive]);

  useEffect(() => {
    if (!activeEmergentEvent || activeEmergentEvent.remainingSec > 0) return;
    const curProg = relEngineRef.current?.getProgress();
    if (curProg) {
      const { nextProgress: failedProg } = resolveEmergentCampusEvent(
        curProg,
        activeEmergentEvent,
        false
      );
      handleSyncRecProgress(failedProg);
      setRiskFxType('tense_shutter');
      pushToast(
        'Event Kampus Terlewat',
        `Batas waktu ${activeEmergentEvent.title} habis · Tekanan sosial meningkat.`,
        'warning'
      );
    }
    setActiveEmergentEvent(null);
  }, [activeEmergentEvent, handleSyncRecProgress, pushToast]);

  const handleCompleteEmergentEvent = useCallback(
    (evt: ActiveEmergentEvent) => {
      const curProg = relEngineRef.current?.getProgress() ?? relSnapshot.progress;
      const { nextProgress } = resolveEmergentCampusEvent(curProg, evt, true);
      handleSyncRecProgress(nextProgress);
      setActiveEmergentEvent(null);
      audioControllerRef.current?.playEventFanfare();
      pushToast(
        'Event Kampus Tuntas!',
        `${evt.title}: +¢${evt.rewardCoins} · +${evt.rewardAffinity}% Afeksi · -Tekanan Sosial`,
        'success'
      );
    },
    [handleSyncRecProgress, pushToast, relSnapshot.progress]
  );

  const handleUseSupply = useCallback(
    (supplyId: DailySupplyId) => {
      const curProg = relEngineRef.current?.getProgress() ?? relSnapshot.progress;
      const res = applyUseDailySupply(curProg, supplyId);
      if (!res.ok) {
        pushToast('Suplai Tidak Tersedia', res.message, 'warning');
        return;
      }
      handleSyncRecProgress(res.nextProgress);
      audioControllerRef.current?.playMenuSelect('confirm');
      pushToast('Suplai Digunakan', res.message, 'success');
    },
    [handleSyncRecProgress, pushToast, relSnapshot.progress]
  );

  const unreadPhoneBadgeCount =
    (relSnapshot.progress.consequenceState?.activePenalty ? 1 : 0) +
    (relSnapshot.progress.rentState?.overdue ? 1 : 0) +
    (relSnapshot.progress.mysteryArc?.climaxUnlocked &&
    !relSnapshot.progress.mysteryArc?.resolvedEnding
      ? 1
      : 0);

  const vnAutoSaveLabel = pixelVnMode
    ? vnAutoSaveState.status === 'saving'
      ? 'Auto-save...'
      : vnAutoSaveState.lastSavedLabel
        ? `Auto-save ${vnAutoSaveState.lastSavedLabel}`
        : 'Auto-save 15d'
    : null;

  return (
    <div className="space-y-3">
      <CompactUIContainer
        mode={pixelVnMode ? 'vn' : '2d'}
        dayLabel={relSnapshot.dayLabel}
        roomLabel={activeRoomName}
        clockLabel={
          studioPrefs.schedulingEnabled
            ? formatMinutesToHHMM(studioPrefs.timeMinutes)
            : 'Off'
        }
        slotKey={snapshot.scheduleSlotKey}
        progress={relSnapshot.progress}
        suspicionPct={
          pixelVnMode
            ? Math.round(relSnapshot.progress.exposureRate ?? 0)
            : Math.round(snapshot.suspicion * 100)
        }
        photoCount={photoGallery.length}
        unreadPhoneCount={unreadPhoneBadgeCount}
        empCharges={snapshot.empCharges}
        decoyCharges={snapshot.decoyCharges}
        smokeCharges={snapshot.smokeCharges}
        viewfinderActive={snapshot.viewfinderActive}
        isSneaking={snapshot.isSneaking}
        isMuted={studioPrefs.muted}
        bgmPlaying={bgmPlaying}
        offlineQueueCount={offlineQueueCount}
        studioModeEnabled={studioModeEnabled}
        show2dDebugDrawer={show2dDebugDrawer}
        autoSaveStatus={vnAutoSaveState}
        onOpenCalendar={() => setShowWeekendCalendar(true)}
        onSwitchMode={() => {
          if (pixelVnMode) {
            setPixelVnMode(false);
            engineRef.current?.setPhase('TITLE_MENU');
          } else {
            setPixelVnMode(true);
            handleStartMission('romance_vn');
          }
        }}
        onLaunchEmergency={() => {
          const p = relSnapshot.progress.consequenceState?.activePenalty;
          if (p) {
            setPixelVnMode(true);
            relEngineRef.current?.startConsequenceScene(p);
          }
        }}
        onPrimaryContextAction={() => {
          if (pixelVnMode) {
            engineRef.current?.restAtCafeOrNextDay();
            if (engineRef.current) {
              const nextProg = engineRef.current.getSnapshot().romanceProgress;
              relEngineRef.current?.syncExternalProgress(nextProg);
              if (nextProg.consequenceState?.activePenalty === 'rent_overdue') {
                setPixelVnMode(true);
                relEngineRef.current?.startConsequenceScene('rent_overdue');
              } else if (nextProg.rentState?.overdue) {
                setShowRentDueModal(true);
              }
            }
          } else {
            engineRef.current?.triggerContextAction();
          }
        }}
        onSnapPhoto={() => engineRef.current?.triggerPhoto()}
        onOpenPhone={() =>
          openPhoneAtTab(relSnapshot.progress.consequenceState?.activePenalty ? 'rent' : 'mystery')
        }
        onOpenGiftShop={() => setShowGiftShop(true)}
        onOpenAlias={() => setShowAliasModal(true)}
        onUseSupply={handleUseSupply}
        onTriggerEmp={() => engineRef.current?.triggerEmp()}
        onTriggerDecoy={() => engineRef.current?.triggerDecoy()}
        onTriggerSmoke={() => engineRef.current?.triggerSmoke()}
        onToggleViewfinder={() => {
          const vfUnlock = isPlayerFeatureUnlocked(
            snapshot.romanceProgress,
            'viewfinder_training'
          );
          if (!vfUnlock.unlocked) {
            pushToast('Viewfinder Terkunci', vfUnlock.reason, 'warning');
            return;
          }
          engineRef.current?.toggleViewfinder();
        }}
        onToggleSneak={() => engineRef.current?.toggleSneak()}
        onOpenCaseMap={() => setShowCaseMapModal(true)}
        onOpenJournal={() => setShowJournalModal(true)}
        onOpenArchives={() => setShowArchivesModal(true)}
        onOpenCampusHub={() => setShowCampusLifeHub(true)}
        onOpenNightHub={() => {
          const check = isPlayerFeatureUnlocked(relSnapshot.progress, 'night_infiltration');
          if (!check.unlocked) {
            pushToast('Portal Kamera Malam Terkunci', check.reason, 'warning');
            return;
          }
          setShowNightCameraHub(true);
        }}
        onOpenJoggingCombat={() => {
          const check = isPlayerFeatureUnlocked(relSnapshot.progress, 'campus_shop_jobs');
          if (!check.unlocked) {
            pushToast('Jogging & Kombat Terkunci', check.reason, 'warning');
            return;
          }
          setJoggingInitialEnemyId(null);
          setShowJoggingCombat(true);
        }}
        onOpenGallery={() => setShowGalleryModal(true)}
        onOpenSafeHouse={() => setShowSafeHouse(true)}
        onOpenLeaderboard={() => setShowLeaderboard(true)}
        onOpenAchievements={() => setShowAchievementsModal(true)}
        onOpenRelationshipDashboard={() => setShowRelationshipDashboard(true)}
        onOpenCloudSave={() => setShowCloudSaveModal(true)}
        onToggleAudio={() => {
          if (pixelVnMode && audioControllerRef.current) {
            const playing = audioControllerRef.current.toggleBgm();
            if (playing && studioPrefs.muted) {
              handleChangeStudioPrefs({ ...studioPrefs, muted: false });
            }
          } else {
            handleChangeStudioPrefs({ ...studioPrefs, muted: !studioPrefs.muted });
          }
        }}
        onSaveLocal={snapshot.phase === 'PLAYING' ? handleSaveCurrentGame : undefined}
        onPauseMission={
          snapshot.phase === 'PLAYING' ? () => engineRef.current?.setPhase('PAUSED') : undefined
        }
        onOpenStudioSettings={() => setShowStudioModal(true)}
        onToggle2dDebugDrawer={() => setShow2dDebugDrawer((v) => !v)}
      >
      <div className="space-y-3">
      {/* HUD Stat Level-Up Notification Banner */}
      {levelUpBanner && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-emerald-950/85 border border-emerald-400/70 text-emerald-100 shadow-lg">
          <div className="flex items-center gap-2.5 text-xs font-mono">
            <ArrowUpCircle className="w-4 h-4 text-emerald-300 shrink-0" />
            <span className="font-bold">
              LEVEL UP! {levelUpBanner.label.toUpperCase()} Lv.{levelUpBanner.prevLevel} → Lv.{levelUpBanner.newLevel}
            </span>
            <span className="text-emerald-300 tabular-nums">({levelUpBanner.value}/100)</span>
          </div>
          <button
            type="button"
            onClick={() => setLevelUpBanner(null)}
            className="text-emerald-300 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Primary Full-Screen Pixel Visual Novel Stage */}
      {pixelVnMode && relEngineRef.current && portraitManagerRef.current && (
        <PixelVnStage
          relEngine={relEngineRef.current}
          relSnapshot={relSnapshot}
          portraitManager={portraitManagerRef.current}
          audioController={audioControllerRef.current ?? undefined}
          activeRoomId={snapshot.activeRoomId}
          slotKey={snapshot.scheduleSlotKey}
          studioPrefs={studioPrefs}
          environment={snapshot.environment}
          photoCount={photoGallery.length}
          show2dDebugDrawer={studioModeEnabled && show2dDebugDrawer}
          studioModeEnabled={studioModeEnabled}
          autoSaveLabel={vnAutoSaveLabel}
          activeEmergentEvent={activeEmergentEvent}
          onCompleteEmergentEvent={handleCompleteEmergentEvent}
          onOpenAliasModal={() => setShowAliasModal(true)}
          onOpenJournalModal={() => setShowJournalModal(true)}
          onOpenArchivesModal={() => setShowArchivesModal(true)}
          unreadPhoneCount={unreadPhoneBadgeCount}
          onOpenPhone={() =>
            openPhoneAtTab(relSnapshot.progress.consequenceState?.activePenalty ? 'rent' : 'mystery')
          }
          onOpenCaseBoard={() => openPhoneAtTab('mystery')}
          onOpenCaseMap={() => setShowCaseMapModal(true)}
          onLaunchConsequenceScene={() => {
            const p = relSnapshot.progress.consequenceState?.activePenalty;
            if (p) relEngineRef.current?.startConsequenceScene(p);
          }}
          onSelectRoom={(roomId) => engineRef.current?.navigateToRoom(roomId)}
          onLaunchMiniGame={(mode, charId) => {
            engineRef.current?.setPhase('MINI_GAME');
            setActiveMiniGame({ mode, charId });
          }}
          onOpenRelationshipDashboard={() => setShowRelationshipDashboard(true)}
          onOpenHistoryLog={() => setShowHistoryLog(true)}
          onOpenWeekendCalendar={() => setShowWeekendCalendar(true)}
          onOpenGiftShop={() => setShowGiftShop(true)}
          onOpenGallery={() => setShowGalleryModal(true)}
          onOpenCgMemoryGallery={() => setShowCgMemoryGallery(true)}
          onOpenChiptuneMixer={() => setShowChiptuneMixer(true)}
          onOpenCampusLifeHub={() => setShowCampusLifeHub(true)}
          onOpenNightCameraHub={() => {
            const check = isPlayerFeatureUnlocked(relSnapshot.progress, 'night_infiltration');
            if (!check.unlocked) {
              pushToast('Portal Kamera Malam Terkunci', check.reason, 'warning');
              return;
            }
            setShowNightCameraHub(true);
          }}
          onOpenJoggingCombat={() => {
            const check = isPlayerFeatureUnlocked(relSnapshot.progress, 'campus_shop_jobs');
            if (!check.unlocked) {
              pushToast('Jogging & Kombat Terkunci', check.reason, 'warning');
              return;
            }
            setJoggingInitialEnemyId(null);
            setShowJoggingCombat(true);
          }}
          onOpenCloudSave={() => setShowCloudSaveModal(true)}
          offlineQueueCount={offlineQueueCount}
          onOpenStudioSettings={() => setShowStudioModal(true)}
          onToggle2dDebugDrawer={() => setShow2dDebugDrawer((v) => !v)}
          onSwitchToStealth={() => {
            setPixelVnMode(false);
            engineRef.current?.setPhase('TITLE_MENU');
          }}
          onRestNextDay={() => {
            engineRef.current?.restAtCafeOrNextDay();
            if (engineRef.current) {
              const nextProg = engineRef.current.getSnapshot().romanceProgress;
              relEngineRef.current?.syncExternalProgress(nextProg);
              if (nextProg.consequenceState?.activePenalty === 'rent_overdue') {
                setPixelVnMode(true);
                relEngineRef.current?.startConsequenceScene('rent_overdue');
              } else if (nextProg.rentState?.overdue) {
                setShowRentDueModal(true);
              }
            }
          }}
          onSnapMemoryPhoto={() => engineRef.current?.triggerPhoto()}
          onUpdateProgress={handleSyncRecProgress}
          onToast={pushToast}
        />
      )}

      {/* 2D Stealth / Studio Debug Viewport */}
      {(!pixelVnMode || (studioModeEnabled && show2dDebugDrawer)) && (
        <>


      {/* Unified GameEngine Sandbox Debug Layers & Live Inspector Toggle Bar (Studio Mode only) */}
      {studioModeEnabled && (
      <div className="bg-[#0c1018] border border-[#1e2638] rounded-xl px-3.5 py-2.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
              GameEngine Debug Overlays:
            </span>
            {(
              [
                { key: 'questHudOverlay', label: 'Quest HUD', icon: CheckCircle2 },
                { key: 'wireframeAndRaycast', label: 'Wireframe & Raycast', icon: Eye },
                { key: 'stealthHeatmap', label: 'Stealth Heatmap', icon: Activity },
                { key: 'perfHeatmap', label: 'Perf Heatmap', icon: Cpu },
                { key: 'pathfindingWaypoints', label: 'A* Pathfinding', icon: Route },
                { key: 'liveInspectorPanel', label: 'Telemetry Panel', icon: Terminal },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = debugState[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleDebugFlag(item.key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                      : 'bg-[#121722] border-[#1e2638] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => engineRef.current?.toggleReplayRecording()}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                snapshot.isRecordingReplay
                  ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                  : 'bg-[#121722] border-[#243048] text-slate-300 hover:text-white'
              }`}
            >
              <Radio className="w-3 h-3" />
              {snapshot.isRecordingReplay
                ? `Stop Rekam (${snapshot.recordedFrameCount}f)`
                : 'Rekam Replay 5Hz'}
            </button>
            {onOpenReplayDebugger && (
              <button
                type="button"
                onClick={onOpenReplayDebugger}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#121722] border border-[#243048] hover:border-sky-500/40 text-[11px] text-sky-300 whitespace-nowrap shrink-0"
              >
                Replay Debugger →
              </button>
            )}
            {onOpenCodeGenerator && (
              <button
                type="button"
                onClick={() => onOpenCodeGenerator('game_main')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#121722] border border-[#243048] hover:border-emerald-500/40 text-[11px] text-emerald-300 whitespace-nowrap shrink-0"
              >
                Kode Flame →
              </button>
            )}
          </div>
        </div>

        {/* Sandbox Weather & Blackout Controls */}
        <div className="pt-2 border-t border-[#1a2234] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
              Cuaca &amp; Blackout Sandbox:
            </span>
            {(
              [
                { id: 'clear', label: 'Cerah', icon: Sun },
                { id: 'rain', label: 'Hujan (-35% Suara)', icon: CloudRain },
                { id: 'fog', label: 'Kabut (-32% Pandang)', icon: CloudFog },
              ] as Array<{ id: WeatherCondition; label: string; icon: React.ComponentType<{ className?: string }> }>
            ).map((w) => {
              const Icon = w.icon;
              const active = snapshot.environment.weather === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => engineRef.current?.setWeatherOverride(w.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                      : 'bg-[#121722] border-[#1e2638] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {w.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => engineRef.current?.toggleBlackout()}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap transition-colors ${
                snapshot.environment.blackoutActive
                  ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                  : 'bg-[#121722] border-[#1e2638] text-slate-400 hover:text-slate-200'
              }`}
            >
              <ZapOff className="w-3 h-3" />
              {snapshot.environment.blackoutActive
                ? `Blackout (${Math.ceil(snapshot.environment.blackoutSecondsLeft)}s)`
                : 'Picu Padam Listrik'}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.setAutoWeather(!snapshot.environment.autoWeatherEnabled)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-mono whitespace-nowrap ${
                snapshot.environment.autoWeatherEnabled
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#121722] border-[#1e2638] text-slate-500'
              }`}
            >
              Auto Cuaca: {snapshot.environment.autoWeatherEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            Visibilitas {Math.round(snapshot.environment.visionMultiplier * 100)}% · Suara {Math.round(snapshot.environment.noiseMultiplier * 100)}%
          </span>
        </div>

        {/* Real-Time Engine Debug Inspector Panel */}
        {debugState.liveInspectorPanel && (
          <div className="pt-2 border-t border-[#1a2234] grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px] font-mono tabular-nums">
            <div className="bg-[#080b12] rounded px-2.5 py-1.5 border border-[#1a2234]">
              <span className="text-slate-400">Player:</span>{' '}
              <span className="text-sky-300">
                {snapshot.telemetry.playerX},{snapshot.telemetry.playerY}
              </span>
            </div>
            <div className="bg-[#080b12] rounded px-2.5 py-1.5 border border-[#1a2234]">
              <span className="text-slate-400">Camera:</span>{' '}
              <span className="text-violet-300">
                {snapshot.telemetry.camX},{snapshot.telemetry.camY}
              </span>
            </div>
            <div className="bg-[#080b12] rounded px-2.5 py-1.5 border border-[#1a2234]">
              <span className="text-slate-400">Frame:</span>{' '}
              <span className="text-emerald-300">{snapshot.telemetry.frameTimeMs}ms</span>
            </div>
            <div className="bg-[#080b12] rounded px-2.5 py-1.5 border border-[#1a2234]">
              <span className="text-slate-400">DrawCalls:</span>{' '}
              <span className="text-amber-300">{snapshot.telemetry.activeDrawCalls}</span>
            </div>
            <div className="bg-[#080b12] rounded px-2.5 py-1.5 border border-[#1a2234]">
              <span className="text-slate-400">Particles:</span>{' '}
              <span className="text-cyan-300">{snapshot.telemetry.activeParticles}</span>
            </div>
            <div className="bg-[#080b12] rounded px-2.5 py-1.5 border border-[#1a2234]">
              <span className="text-slate-400">BossDrone:</span>{' '}
              <span className="text-rose-300">{snapshot.telemetry.bossState}</span>
            </div>
          </div>
        )}
      </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Game Viewport */}
        <div className="lg:col-span-8 space-y-3">
          <div className="relative rounded-2xl overflow-hidden border border-[#243048] bg-[#080b12]">
            <canvas
              ref={canvasRef}
              width={680}
              height={420}
              onClick={(e) => {
                const canvas = canvasRef.current;
                if (!canvas || !engineRef.current) return;
                const rect = canvas.getBoundingClientRect();
                const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
                const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
                engineRef.current.handleCanvasClick(cx, cy);
              }}
              className="w-full h-auto block cursor-pointer"
            />

            {flashActive && (
              <div className="absolute inset-0 bg-white/85 pointer-events-none z-20" />
            )}

            {/* Real-Time Toast Notifications */}
            {toasts.length > 0 && (
              <div className="absolute top-14 right-3 z-20 flex flex-col gap-1.5 w-64 pointer-events-none">
                {toasts.map((toast) => (
                  <div
                    key={toast.id}
                    className={`px-3 py-2 rounded-lg border backdrop-blur-md text-xs shadow-lg ${
                      toast.tone === 'success'
                        ? 'bg-emerald-950/85 border-emerald-500/45 text-emerald-100'
                        : toast.tone === 'warning'
                          ? 'bg-amber-950/85 border-amber-500/45 text-amber-100'
                          : 'bg-[#0f172a]/90 border-sky-500/40 text-slate-100'
                    }`}
                  >
                    <div className="font-bold text-[11px]">{toast.title}</div>
                    <div className="text-[11px] opacity-90 leading-snug">{toast.detail}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Auto-Save Bottom-Right Toast with 2.5s Fade-Out */}
            {vnAutoSaveState.status !== 'idle' && (
              <div className="absolute bottom-16 right-3 sm:right-5 z-40 px-3.5 py-2 rounded-xl bg-emerald-950/95 border border-emerald-500/60 text-emerald-100 shadow-2xl backdrop-blur-md flex items-center gap-2.5 text-xs font-mono animate-in fade-in slide-in-from-bottom-2 duration-200 pointer-events-none">
                <Save className="w-4 h-4 text-emerald-300 animate-pulse shrink-0" />
                <div>
                  <div className="font-bold text-[11px]">Auto-save Affinitas</div>
                  <div className="text-[10px] text-emerald-300">
                    {vnAutoSaveState.status === 'saving' ? 'Menyimpan...' : `Tersimpan (${vnAutoSaveState.lastSavedLabel ?? ''})`}
                  </div>
                </div>
              </div>
            )}

            {/* Cutscene Intro Overlay */}
            {snapshot.phase === 'CUTSCENE' && (
              <div className="absolute inset-0 pointer-events-none flex flex-col justify-between z-20">
                <div className="bg-black/85 px-4 py-2.5 flex items-center justify-between pointer-events-auto border-b border-slate-800">
                  <span className="text-xs font-mono text-sky-300">
                    CUTSCENE INTRO · {snapshot.missionMode.toUpperCase()}
                  </span>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.setPhase('PLAYING')}
                    className="px-3 py-1 rounded bg-sky-500 text-slate-950 text-xs font-bold"
                  >
                    {isEn ? 'Skip Cutscene' : 'Lewati Cutscene'}
                  </button>
                </div>
                <div className="bg-black/85 px-5 py-4 border-t border-slate-800 text-center">
                  <p className="text-sm text-slate-100 font-['Plus_Jakarta_Sans']">
                    {snapshot.cutsceneCaption}
                  </p>
                </div>
              </div>
            )}

            {/* Playing HUD Overlays */}
            {(snapshot.phase === 'PLAYING' || snapshot.phase === 'MINI_GAME') && (
              <>
                <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                  {isRomance ? (
                    <>
                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0c1018]/90 border border-rose-500/40 text-xs font-mono tabular-nums">
                        <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400/30" />
                        <span className="text-rose-200">
                          Hari #{snapshot.romanceProgress.dayCount}
                        </span>
                        <span className="text-slate-600">|</span>
                        <span className="text-emerald-300">
                          Stamina {snapshot.romanceProgress.stamina}%
                        </span>
                        <span className="text-slate-600">|</span>
                        <span className="text-amber-300">
                          {snapshot.romanceProgress.allowanceCoins} Koin
                        </span>
                      </div>

                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0c1018]/90 border border-[#243048] text-xs font-mono tabular-nums text-slate-200">
                        {ROMANCE_CHARACTERS.map((ch) => (
                          <span key={ch.id} className="inline-flex items-center gap-1">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: ch.color }}
                            />
                            {ch.name}:{snapshot.romanceProgress.affectionMap[ch.id] ?? 0}%
                          </span>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0c1018]/90 border border-[#243048] text-xs font-mono tabular-nums">
                        <ShieldAlert
                          className={`w-3.5 h-3.5 ${
                            snapshot.suspicion > 0.7
                              ? 'text-rose-400'
                              : snapshot.suspicion > 0.25
                                ? 'text-amber-400'
                                : 'text-emerald-400'
                          }`}
                        />
                        <span className="text-slate-200">
                          {isEn ? 'Suspicion' : 'Deteksi'} {Math.round(snapshot.suspicion * 100)}%
                        </span>
                        <span className="text-slate-600">|</span>
                        <span className="text-sky-300">
                          {studioPrefs.shaderEnabled ? studioPrefs.shaderMode.toUpperCase() : 'NO-SHADER'}
                        </span>
                        <span className="text-slate-600">|</span>
                        <span
                          className={
                            snapshot.environment.blackoutActive
                              ? 'text-rose-300'
                              : snapshot.environment.weather !== 'clear'
                                ? 'text-sky-300'
                                : 'text-slate-300'
                          }
                        >
                          {snapshot.environment.weatherLabel}
                          {snapshot.environment.photoScoreMultiplier > 1
                            ? ` (${snapshot.environment.bonusLabel})`
                            : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0c1018]/90 border border-[#243048] text-xs font-mono tabular-nums text-slate-200">
                        {isNightInfil ? (
                          <>
                            <Camera className="w-3.5 h-3.5 text-sky-400" />
                            <span>
                              Terekam: {snapshot.capturedInfilRoomIds.length}/{NIGHT_INFILTRATION_TARGETS.length} Kamar
                            </span>
                            <span className="text-slate-600">|</span>
                            <span className="text-emerald-300">
                              Baterai {snapshot.romanceProgress.cameraGear.currentBattery}%
                            </span>
                            <span className="text-slate-600">|</span>
                            <KeyRound className="w-3.5 h-3.5 text-amber-300" />
                            <span>{snapshot.unlockedDoorIds.length} Kunci</span>
                          </>
                        ) : (
                          <>
                            <Zap className="w-3.5 h-3.5 text-sky-400" />
                            <span>EMP:{snapshot.empCharges}</span>
                            <span className="text-slate-600">|</span>
                            <span>Decoy:{snapshot.decoyCharges}</span>
                            <span className="text-slate-600">|</span>
                            <span>Smoke:{snapshot.smokeCharges}</span>
                            <span className="text-slate-600">|</span>
                            <Camera className="w-3.5 h-3.5 text-purple-400" />
                            <span>{snapshot.photoCount}</span>
                            <span className="text-slate-600">|</span>
                            <KeyRound
                              className={`w-3.5 h-3.5 ${
                                snapshot.flags.has_lvl2_keycard ? 'text-amber-300' : 'text-slate-500'
                              }`}
                            />
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Live REC Camera Viewfinder & Dynamic Rumor Patrol Strip */}
                {(snapshot.recCameraAim ||
                  (snapshot.romanceProgress.rumorPatrolOverride &&
                    snapshot.romanceProgress.rumorPatrolOverride.roomId === snapshot.activeRoomId)) && (
                  <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none z-10">
                    {snapshot.recCameraAim && (
                      <div
                        className={`px-3 py-1.5 rounded-lg border text-[11px] font-mono tabular-nums backdrop-blur-sm flex flex-wrap items-center gap-2.5 ${
                          snapshot.recCameraAim.readyToSnap
                            ? 'bg-emerald-950/90 border-emerald-400/80 text-emerald-100'
                            : !snapshot.recCameraAim.inBlindSpot
                              ? 'bg-rose-950/90 border-rose-400/80 text-rose-100'
                              : 'bg-[#0c1018]/90 border-amber-400/70 text-amber-100'
                        }`}
                      >
                        <Camera className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-bold">{snapshot.recCameraAim.targetLabel}</span>
                        <span className="text-slate-400">·</span>
                        <span>
                          Jarak {snapshot.recCameraAim.distancePx}/{snapshot.recCameraAim.maxRangePx}px
                        </span>
                        <span className="text-slate-400">·</span>
                        <span>Sudut NPC {snapshot.recCameraAim.angleDeltaDeg}°</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-bold">{snapshot.recCameraAim.statusLabel}</span>
                      </div>
                    )}
                    {snapshot.romanceProgress.rumorPatrolOverride &&
                      snapshot.romanceProgress.rumorPatrolOverride.roomId === snapshot.activeRoomId && (
                        <div className="px-2.5 py-1.5 rounded-lg bg-purple-950/90 border border-purple-400/75 text-[11px] font-mono text-purple-100 tabular-nums">
                          Rumor Aktif: {snapshot.romanceProgress.rumorPatrolOverride.label} (x
                          {snapshot.romanceProgress.rumorPatrolOverride.speedMult.toFixed(2)} speed)
                        </div>
                      )}
                  </div>
                )}

                {/* Active Story Objective Corner HUD Banner in 2D Mode */}
                <div className="absolute top-14 right-3 pointer-events-auto z-10">
                  <ObjectiveBanner
                    progress={snapshot.romanceProgress}
                    onOpenCaseMap={() => setShowCaseMapModal(true)}
                  />
                </div>

                {/* Interactive Quest HUD Overlay */}
                {debugState.questHudOverlay && (
                  <div className="absolute top-14 left-3 w-56 bg-[#0c1018]/88 backdrop-blur-sm border border-[#243048] rounded-xl p-2.5 space-y-1.5 pointer-events-none">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300 flex items-center justify-between">
                      <span>{isEn ? 'Quest Objectives' : 'Objektif Misi'}</span>
                      <span className="font-mono tabular-nums text-emerald-300">
                        {snapshot.completedQuests.length}/{activeSchema.quests.length}
                      </span>
                    </div>
                    {activeSchema.quests.map((q) => {
                      const done = snapshot.completedQuests.includes(q.id);
                      const unlocked = q.prerequisiteIds.every((req) =>
                        snapshot.completedQuests.includes(req)
                      );
                      return (
                        <div key={q.id} className="flex items-center gap-1.5 text-[11px]">
                          {done ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                          ) : unlocked ? (
                            <span className="inline-block w-2 h-2 rounded-full bg-sky-400 shrink-0" />
                          ) : (
                            <Lock className="w-3 h-3 text-slate-600 shrink-0" />
                          )}
                          <span
                            className={`truncate ${
                              done
                                ? 'line-through text-emerald-300/80'
                                : unlocked
                                  ? 'text-slate-100 font-medium'
                                  : 'text-slate-500'
                            }`}
                          >
                            {q.title}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {snapshot.isHiddenInLocker && (
                  <div className="absolute top-14 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-lg bg-emerald-950/95 border border-emerald-400 text-emerald-200 text-xs font-mono font-bold shadow-lg whitespace-nowrap z-20">
                    TERSEMBUNYI DI DALAM LOKER (Aman dari Kerucut Penglihatan) · Tekan [E] untuk Keluar
                  </div>
                )}

                {snapshot.contextHint && (
                  <div className="absolute bottom-14 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-bold shadow-lg whitespace-nowrap">
                    {snapshot.contextHint}
                  </div>
                )}

                <div className="px-3 py-2 bg-[#0a0d14] border-t border-[#1e2638] text-xs text-slate-300 flex items-center justify-between gap-2">
                  <span className="truncate">{toastMsg}</span>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0">
                    {snapshot.isSneaking ? 'SNEAK' : 'JALAN'} · {studioPrefs.cameraMode}
                  </span>
                </div>
              </>
            )}

            {/* Title Menu Overlay (Featured Romantic VN Mode + Optional Stealth Modes) */}
            {snapshot.phase === 'TITLE_MENU' && (
              <div className="absolute inset-0 bg-[#080b12]/94 backdrop-blur-sm flex items-start sm:items-center justify-center p-2.5 sm:p-4 z-30 overflow-y-auto">
                <div className="max-w-lg w-full bg-[#121722] border border-[#243048] rounded-2xl p-3.5 sm:p-5 space-y-3 my-auto">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-white font-['Plus_Jakarta_Sans']">
                        Campus Heartbeat &amp; Shadow Protocol
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Pilih mode utama Visual Novel, Infiltrasi Malam, atau Misi Stealth.
                      </p>
                    </div>
                    <div className="text-right font-mono text-xs text-rose-300 tabular-nums shrink-0">
                      CG: {snapshot.romanceProgress.unlockedEndings.length}/{ROMANCE_CHARACTERS.length}
                    </div>
                  </div>

                  {/* Featured Romantic Dating Visual Novel Card */}
                  <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/45 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-300">
                          <Heart className="w-3.5 h-3.5 fill-rose-400/40" />
                          <span>Mode Utama: Visual Novel Kampus</span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                          5 rute karakter, jadwal 24 jam, mini-game &amp; Ending CG.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPixelVnMode(true);
                          handleStartMission('romance_vn');
                        }}
                        className="min-h-[42px] px-3.5 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Main Pixel VN
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[11px] font-mono tabular-nums pt-1.5 border-t border-rose-500/20">
                      {ROMANCE_CHARACTERS.map((ch) => (
                        <div key={ch.id} className="text-slate-200 truncate">
                          <span style={{ color: ch.color }}>{ch.name}:</span>{' '}
                          {snapshot.romanceProgress.affectionMap[ch.id] ?? 0}%
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Night Camera Break-In & Jogging Combat Modes */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const check = isPlayerFeatureUnlocked(
                          snapshot.romanceProgress,
                          'night_infiltration'
                        );
                        if (!check.unlocked) {
                          pushToast('Infiltrasi Malam Terkunci', check.reason, 'warning');
                          return;
                        }
                        handleLaunchNightCameraMission(
                          NIGHT_INFILTRATION_TARGETS[0].roomId,
                          'Operasi Kamera Malam (5 Kamar)'
                        );
                      }}
                      className={`p-3 rounded-xl border text-left space-y-1 transition-colors ${
                        isPlayerFeatureUnlocked(snapshot.romanceProgress, 'night_infiltration').unlocked
                          ? 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-400/60'
                          : 'bg-slate-900/70 border-slate-700/70 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-sky-200">
                        <span className="inline-flex items-center gap-1.5">
                          <Camera className="w-3.5 h-3.5 text-sky-400" />
                          Infiltrasi Kamar Malam (5 Lokasi)
                        </span>
                        {isPlayerFeatureUnlocked(snapshot.romanceProgress, 'night_infiltration').unlocked ? (
                          <Play className="w-3.5 h-3.5" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-amber-400" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-300">
                        {isPlayerFeatureUnlocked(snapshot.romanceProgress, 'night_infiltration').unlocked
                          ? 'Bobol kamar Yuna, Rina, Nadia, Kaede & Kaito, rekam rahasia diam-diam & kabur!'
                          : isPlayerFeatureUnlocked(snapshot.romanceProgress, 'night_infiltration').reason}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const check = isPlayerFeatureUnlocked(
                          snapshot.romanceProgress,
                          'campus_shop_jobs'
                        );
                        if (!check.unlocked) {
                          pushToast('Jogging & Kombat Terkunci', check.reason, 'warning');
                          return;
                        }
                        setJoggingInitialEnemyId(null);
                        setShowJoggingCombat(true);
                      }}
                      className={`p-3 rounded-xl border text-left space-y-1 transition-colors ${
                        isPlayerFeatureUnlocked(snapshot.romanceProgress, 'campus_shop_jobs').unlocked
                          ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/60'
                          : 'bg-slate-900/70 border-slate-700/70 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-emerald-200">
                        <span className="inline-flex items-center gap-1.5">
                          <Swords className="w-3.5 h-3.5 text-emerald-400" />
                          Jogging &amp; Kombat Turn-Based
                        </span>
                        {isPlayerFeatureUnlocked(snapshot.romanceProgress, 'campus_shop_jobs').unlocked ? (
                          <Play className="w-3.5 h-3.5" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-amber-400" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-300">
                        {isPlayerFeatureUnlocked(snapshot.romanceProgress, 'campus_shop_jobs').unlocked
                          ? 'Latihan lari kampus & duel giliran melawan rival fotografer atau patroli malam!'
                          : isPlayerFeatureUnlocked(snapshot.romanceProgress, 'campus_shop_jobs').reason}
                      </p>
                    </button>
                  </div>

                  {/* Optional Stealth Campaign & Daily Mode Grid */}
                  <div className="space-y-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Misi Klasik: Fasilitas Keamanan (Scrap: {progression.intelScrap})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleStartMission('chapter_1')}
                        className="p-2.5 rounded-xl bg-sky-500/12 hover:bg-sky-500/20 border border-sky-500/35 text-left space-y-0.5 transition-colors"
                      >
                        <div className="flex items-center justify-between text-xs font-bold text-sky-300">
                          <span>Chapter 1: Fasilitas Timur</span>
                          <Play className="w-3.5 h-3.5" />
                        </div>
                        <p className="text-[11px] text-slate-400">
                          4 ruangan, Satpam patroli, CCTV &amp; Terminal Cipher.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStartMission('chapter_2')}
                        className="p-2.5 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/35 text-left space-y-0.5 transition-colors"
                      >
                        <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                          <span>Chapter 2: Boss Sentinel-X</span>
                          <Play className="w-3.5 h-3.5" />
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Boss Security Drone dual-laser &amp; Brankas Pusat.
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Daily Challenge Card */}
                  <div className="p-2.5 rounded-xl bg-[#0c1018] border border-[#243048] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>
                          Tantangan Harian: {dailyChallenge.titleId}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{dailyChallenge.descId}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleStartMission('daily_challenge')}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0"
                    >
                      Main (+{dailyChallenge.scoreBonus})
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {savedSlotExists && (
                      <button
                        type="button"
                        onClick={handleLoadSavedGame}
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold whitespace-nowrap"
                      >
                        Lanjutkan Save Stealth
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowSafeHouse(true)}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#0c1018] border border-[#243048] hover:border-amber-400/50 text-amber-200 text-xs font-semibold whitespace-nowrap"
                    >
                      Safe House
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLeaderboard(true)}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#0c1018] border border-[#243048] hover:border-sky-400/50 text-slate-200 text-xs font-semibold whitespace-nowrap"
                    >
                      Speedrun
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Pause Overlay */}
            {snapshot.phase === 'PAUSED' && (
              <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-6 z-30">
                <div className="w-76 bg-[#121722] border border-[#243048] rounded-2xl p-5 space-y-2.5 text-center">
                  <h4 className="text-base font-bold text-white">
                    {isEn ? 'Mission Paused' : 'Misi Dijeda'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.setPhase('PLAYING')}
                    className="w-full py-2 rounded-lg bg-sky-500 text-slate-950 text-xs font-bold"
                  >
                    {isEn ? 'Resume' : 'Lanjutkan Bermain'}
                  </button>
                  {studioModeEnabled && (
                    <button
                      type="button"
                      onClick={() => setShowStudioModal(true)}
                      className="w-full py-2 rounded-lg bg-[#0c1018] border border-sky-500/40 text-sky-300 text-xs font-semibold"
                    >
                      Pengaturan Modul Studio (SaveDAO)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveCurrentGame}
                    className="w-full py-2 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold"
                  >
                    {studioModeEnabled ? 'Simpan ke SaveGameDao' : 'Simpan Progres Lokal'}
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.setPhase('TITLE_MENU')}
                    className="w-full py-2 rounded-lg bg-[#0c1018] border border-[#243048] text-slate-300 text-xs"
                  >
                    Kembali ke Menu Utama
                  </button>
                </div>
              </div>
            )}

            {/* Victory / Game Over Overlays */}
            {(snapshot.phase === 'VICTORY' || snapshot.phase === 'GAME_OVER') && !endingChar && (
              <div className="absolute inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-6 z-30">
                <div className="max-w-sm w-full bg-[#121722] border border-[#243048] rounded-2xl p-6 space-y-4 text-center">
                  <div
                    className={`inline-flex p-3 rounded-xl border ${
                      snapshot.phase === 'VICTORY'
                        ? isRomance
                          ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                          : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                        : 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                    }`}
                  >
                    {snapshot.phase === 'VICTORY' ? (
                      isRomance ? (
                        <Heart className="w-6 h-6" />
                      ) : (
                        <Trophy className="w-6 h-6" />
                      )
                    ) : (
                      <ShieldAlert className="w-6 h-6" />
                    )}
                  </div>
                  <div>
                    <h4 className="text-lg font-bold text-white">
                      {snapshot.phase === 'VICTORY'
                        ? isRomance
                          ? 'Ending CG Romantis Terbuka!'
                          : isNightInfil
                            ? 'Infiltrasi Kamar Malam Sukses!'
                            : 'Ekstraksi Berhasil!'
                        : 'Tertangkap Patroli!'}
                    </h4>
                    <p className="text-xs text-slate-300 mt-1">
                      {snapshot.phase === 'VICTORY'
                        ? isRomance
                          ? `Momen spesial di Atap Observatorium tersimpan ke RomanceProgressDao (${snapshot.romanceProgress.unlockedEndings.length}/${ROMANCE_CHARACTERS.length} Ending).`
                          : isNightInfil
                            ? `Berhasil merekam ${snapshot.capturedInfilRoomIds.length} kamar rahasia! +35 Koin, +4 Reputasi & +1 Skill Point tersimpan.`
                            : `Rekor speedrun & +${snapshot.scrapEarned + 30} Intel Scrap disimpan ke SaveDAO.`
                        : 'Patroli keamanan mengunci pergerakan Anda.'}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums bg-[#0c1018] border border-[#1e2638] rounded-xl p-3">
                    <div>
                      <div className="text-[10px] text-slate-400">Waktu</div>
                      <div className="text-slate-100">{snapshot.elapsedSec}s</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Quest</div>
                      <div className="text-emerald-300">
                        {snapshot.completedQuests.length}/{activeSchema.quests.length}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Skor</div>
                      <div className="text-sky-300">{snapshot.missionScore}</div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    {snapshot.phase === 'VICTORY' && isNightInfil && (
                      <button
                        type="button"
                        onClick={() => setShowNightCameraHub(true)}
                        className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                      >
                        Unggah Hasil ke Portal CampusTube →
                      </button>
                    )}
                    {snapshot.phase === 'VICTORY' && snapshot.missionMode === 'chapter_1' && (
                      <button
                        type="button"
                        onClick={() => handleStartMission('chapter_2')}
                        className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                      >
                        Lanjut Chapter 2: Boss Drone Sentinel-X →
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        handleStartMission(
                          snapshot.missionMode,
                          snapshot.targetNightRoomId ?? undefined
                        )
                      }
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Main Lagi
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.setPhase('TITLE_MENU')}
                      className="w-full py-2 rounded-xl bg-[#0c1018] border border-[#243048] text-slate-300 text-xs"
                    >
                      Menu Utama &amp; Safe House
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Touch Controls: Analog Joystick / D-Pad + Tactical Stealth Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#121722] border border-[#1e2638] rounded-xl p-2.5 sm:p-3">
            <div className="flex items-center gap-3">
              {studioPrefs.joystickEnabled ? (
                <div
                  onPointerDown={handleJoystickMove}
                  onPointerMove={(e) => {
                    if (joyKnob.active) handleJoystickMove(e);
                  }}
                  onPointerUp={resetJoystick}
                  onPointerCancel={resetJoystick}
                  onPointerLeave={resetJoystick}
                  className="relative w-20 h-20 rounded-full bg-[#0a0d14] border-2 border-[#2a3854] flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing"
                  aria-label="Virtual Analog Joystick"
                >
                  <div
                    className="w-9 h-9 rounded-full bg-sky-500/80 border border-sky-200 shadow-md transition-transform duration-75 pointer-events-none"
                    style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
                  />
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { label: '←', dx: -1, dy: 0 },
                      { label: '↑', dx: 0, dy: -1 },
                      { label: '↓', dx: 0, dy: 1 },
                      { label: '→', dx: 1, dy: 0 },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      onPointerDown={() => engineRef.current?.setDpad(btn.dx, btn.dy)}
                      onPointerUp={() => engineRef.current?.setDpad(0, 0)}
                      onPointerLeave={() => engineRef.current?.setDpad(0, 0)}
                      className="w-11 h-11 rounded-lg bg-[#0c1018] border border-[#243048] active:bg-sky-500 active:text-slate-950 text-sm font-bold text-slate-200 select-none"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {!isRomance && (
              <div className="flex flex-wrap items-center gap-1.5 flex-1 justify-end">
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleSneak()}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap ${
                    snapshot.isSneaking
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-[#0c1018] border-[#243048] text-slate-200'
                  }`}
                >
                  <Footprints className="w-3.5 h-3.5" />
                  <span>Sneak</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowRadialWheel((v) => !v)}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                    showRadialWheel
                      ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                      : 'bg-[#0c1018] border-sky-500/40 hover:border-sky-400 text-sky-300'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Gadget ({snapshot.empCharges + snapshot.decoyCharges + snapshot.smokeCharges})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const vfUnlock = isPlayerFeatureUnlocked(
                      snapshot.romanceProgress,
                      'viewfinder_training'
                    );
                    if (!vfUnlock.unlocked) {
                      pushToast('Viewfinder Terkunci', vfUnlock.reason, 'warning');
                      return;
                    }
                    engineRef.current?.toggleViewfinder();
                  }}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                    !isPlayerFeatureUnlocked(snapshot.romanceProgress, 'viewfinder_training').unlocked
                      ? 'bg-slate-900/60 border-slate-700 text-slate-500'
                      : snapshot.viewfinderActive
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                        : 'bg-[#0c1018] border-[#243048] hover:border-sky-400/50 text-sky-200'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Viewfinder</span>
                </button>
              </div>
            )}
          </div>

          {/* Viewfinder Lens Focus Calibration Strip */}
          {snapshot.viewfinderActive && (
            <div className="bg-[#0d1522] border border-emerald-500/45 rounded-xl p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
                  <Crosshair className="w-3.5 h-3.5" />
                  KALIBRASI VIEWFINDER (0.35x · Zoom {snapshot.viewfinderZoom.toFixed(2)}x ·{' '}
                  {snapshot.viewfinderTimeLeftSec.toFixed(1)}s/{snapshot.viewfinderMaxSec.toFixed(1)}s)
                </span>
                <span
                  className={`px-2 py-0.5 rounded border text-[11px] font-bold ${
                    snapshot.lensInSweetSpot
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-amber-500/15 border-amber-400/60 text-amber-200'
                  }`}
                >
                  {snapshot.lensInSweetSpot
                    ? 'FOKUS TERKUNCI (+25% BONUS)'
                    : `TARGET ZONA HIJAU: ${Math.max(0, snapshot.lensTargetFocus - snapshot.lensTolerance)}–${Math.min(100, snapshot.lensTargetFocus + snapshot.lensTolerance)} (Saat ini ${snapshot.lensFocusValue})`}
                </span>
              </div>
              <div className="relative flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => engineRef.current?.nudgeLensFocus(-5)}
                  className="px-2 py-1 rounded bg-[#151f32] border border-[#283856] text-xs font-mono text-slate-200 hover:border-sky-400 shrink-0"
                >
                  [ -5 ]
                </button>
                <div className="relative flex-1">
                  <div
                    className="absolute top-1/2 -translate-y-1/2 h-3 bg-emerald-500/25 border-x border-emerald-400 pointer-events-none rounded-sm"
                    style={{
                      left: `${Math.max(0, snapshot.lensTargetFocus - snapshot.lensTolerance)}%`,
                      width: `${Math.min(100, snapshot.lensTargetFocus + snapshot.lensTolerance) - Math.max(0, snapshot.lensTargetFocus - snapshot.lensTolerance)}%`,
                    }}
                  />
                  <input
                    type="range"
                    aria-label="Kalibrasi Fokus Lensa Kamera"
                    min={0}
                    max={100}
                    value={snapshot.lensFocusValue}
                    onChange={(e) => engineRef.current?.setLensFocusValue(Number(e.target.value))}
                    className="relative w-full accent-emerald-400 cursor-pointer"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => engineRef.current?.nudgeLensFocus(5)}
                  className="px-2 py-1 rounded bg-[#151f32] border border-[#283856] text-xs font-mono text-slate-200 hover:border-sky-400 shrink-0"
                >
                  [ +5 ]
                </button>
              </div>
            </div>
          )}

          {/* NPC Persona Live Switcher Strip (Strict / Curious / Lazy — Studio Mode only) */}
          {studioModeEnabled && !isRomance && snapshot.guardsMeta.length > 0 && (
            <div className="bg-[#121722] border border-[#1e2638] rounded-xl p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-200">
                  NPC Persona Riverpod Controller (Pathfinding &amp; Sensitivitas)
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  Strict · Curious · Lazy
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(snapshot.guardsMeta.filter((g) => g.roomId === snapshot.activeRoomId).length > 0
                  ? snapshot.guardsMeta.filter((g) => g.roomId === snapshot.activeRoomId)
                  : snapshot.guardsMeta.slice(0, 4)
                ).map((guard) => (
                  <div
                    key={guard.id}
                    className="p-2 rounded-lg bg-[#0b0f18] border border-[#1f293d] flex flex-wrap items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-100 truncate">{guard.name}</div>
                      <div className="text-[10px] font-mono text-slate-400">
                        {guard.roomId} · {guard.state}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {NPC_PERSONA_LIST.map((p) => {
                        const active = guard.persona === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              engineRef.current?.setGuardPersonaOverride(guard.id, p.id as NpcPersonaType)
                            }
                            title={p.description}
                            className={`px-2 py-1 rounded border text-[10px] font-mono font-bold transition-colors whitespace-nowrap shrink-0 ${
                              active
                                ? 'text-slate-950'
                                : 'bg-[#151c2b] border-[#26334d] text-slate-300 hover:text-white'
                            }`}
                            style={
                              active
                                ? { backgroundColor: p.accentColor, borderColor: p.accentColor }
                                : undefined
                            }
                          >
                            {p.shortTag}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Panel: Quest Flow + Romance 24h Schedule / NPC Affection + Inventory DAO */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-[#121722] border border-[#1e2638] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#1e2638] pb-2">
              <span className="text-xs font-bold text-slate-100">
                {isRomance
                  ? 'Alur Kencan Kampus'
                  : isNightInfil
                    ? 'Infiltrasi Kamar Malam (5 Lokasi)'
                    : `Alur Quest (${snapshot.missionMode === 'chapter_2' ? 'Chapter 2' : 'Skema Studio'})`}
              </span>
              {studioModeEnabled && onOpenStudioWorld && !isRomance && !isNightInfil && (
                <button
                  type="button"
                  onClick={onOpenStudioWorld}
                  className="text-[11px] text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0"
                >
                  Edit Graf →
                </button>
              )}
            </div>
            <div className="space-y-2">
              {activeSchema.quests.map((q) => {
                const done = snapshot.completedQuests.includes(q.id);
                const unlocked = q.prerequisiteIds.every((req) =>
                  snapshot.completedQuests.includes(req)
                );
                return (
                  <div
                    key={q.id}
                    className={`p-2.5 rounded-lg border text-xs ${
                      done
                        ? 'bg-emerald-950/25 border-emerald-500/40 text-emerald-200'
                        : unlocked
                          ? 'bg-[#0c1018] border-sky-500/40 text-slate-200'
                          : 'bg-[#0a0d14] border-[#1a2234] text-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            done ? 'text-emerald-400' : unlocked ? 'text-sky-400' : 'text-slate-600'
                          }`}
                        />
                        {q.title}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 mt-1">
                      {isRomance ? q.npcTrigger.dialogueHint : `NPC: ${q.npcTrigger.npcId} → ${snapshot.npcStates[q.npcTrigger.npcId] ?? 'Idle'}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {isRomance ? (
            <div className="bg-[#121722] border border-rose-500/30 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#1e2638] pb-2">
                <span className="text-xs font-bold text-rose-200 inline-flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-rose-400" />
                  Jadwal 24 Jam &amp; Afeksi ({scheduleSlotLabel})
                </span>
                <span className="text-[11px] font-mono text-emerald-300">
                  Stamina: {snapshot.romanceProgress.stamina}%
                </span>
              </div>
              {ROMANCE_CHARACTERS.map((ch) => {
                const slot = ch.schedule[snapshot.scheduleSlotKey];
                const roomName =
                  ROMANCE_CAMPUS_SCHEMA.rooms.find((r) => r.id === slot.roomId)?.name ?? slot.roomId;
                const aff = snapshot.romanceProgress.affectionMap[ch.id] ?? 0;
                const unlocked = snapshot.romanceProgress.unlockedEndings.includes(ch.id);
                return (
                  <div key={ch.id} className="space-y-1.5 bg-[#0c1018] border border-[#1a2234] rounded-lg p-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold" style={{ color: ch.color }}>
                        {ch.name} {unlocked ? '★CG' : ''}
                      </span>
                      <span className="font-mono tabular-nums text-slate-200">{aff}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#080b12] overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{ width: `${aff}%`, backgroundColor: ch.color }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-300 inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>
                        {roomName} · {slot.activity}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-[#121722] border border-[#1e2638] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between border-b border-[#1e2638] pb-2">
                <span className="text-xs font-bold text-slate-100 inline-flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-rose-400" />
                  NPC Affection &amp; Skills
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  Stealth Lv.{progression.skills.silentStep} · Hack Lv.{progression.skills.fastHacker}
                </span>
              </div>
              {(
                [
                  { id: 'rina_leader', label: 'Rina (Leader)', accent: 'bg-emerald-400' },
                  { id: 'bima_archivist', label: 'Bima (Archivist)', accent: 'bg-sky-400' },
                  { id: 'guard_roni', label: 'Satpam Roni', accent: 'bg-amber-400' },
                ] as const
              ).map((npc) => {
                const score = npcAffection[npc.id] ?? 50;
                return (
                  <div key={npc.id} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-200">{npc.label}</span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {score}% · {snapshot.npcStates[npc.id] ?? 'Idle'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#0a0d14] overflow-hidden">
                      <div className={`h-full ${npc.accent}`} style={{ width: `${score}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="bg-[#121722] border border-[#1e2638] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#1e2638] pb-2">
              <span className="text-xs font-bold text-slate-100">
                {isRomance ? 'Tas Hadiah & Koin Kencan' : 'Inventori & SaveDAO'}
              </span>
              {isRomance ? (
                <span className="inline-flex items-center gap-1 text-xs font-mono text-amber-300">
                  <Coins className="w-3.5 h-3.5" />
                  {snapshot.romanceProgress.allowanceCoins} Koin
                </span>
              ) : (
                studioModeEnabled &&
                onOpenStudioSave && (
                  <button
                    type="button"
                    onClick={onOpenStudioSave}
                    className="text-[11px] text-cyan-400 hover:text-cyan-300 whitespace-nowrap shrink-0"
                  >
                    Edit Skema DAO →
                  </button>
                )
              )}
            </div>

            <div className="space-y-1.5">
              {(isRomance
                ? ROMANCE_GIFTS.map((g) => ({
                    id: g.id,
                    name: g.name,
                    qty: snapshot.romanceProgress.giftsInventory[g.id] ?? 0,
                  }))
                : snapshot.inventory
              ).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#0c1018] border border-[#1a2234] text-xs"
                >
                  <span className="text-slate-200">{item.name}</span>
                  <span className="font-mono tabular-nums text-cyan-300">x{item.qty}</span>
                </div>
              ))}
            </div>

            {studioModeEnabled && (
              <>
                <div className="pt-2 border-t border-[#1e2638] space-y-1">
                  {Object.entries(snapshot.flags).map(([key, val]) => (
                    <div key={key} className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-slate-400 truncate">{key}</span>
                      <span className={val ? 'text-emerald-400' : 'text-slate-600'}>
                        {val ? 'true' : 'false'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-[#1e2638] flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExportSaveJson}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0c1018] border border-[#243048] hover:border-cyan-500/40 text-[11px] text-cyan-300 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Ekspor JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => fileImportRef.current?.click()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0c1018] border border-[#243048] hover:border-emerald-500/40 text-[11px] text-emerald-300 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Impor JSON
                  </button>
                  <input
                    ref={fileImportRef}
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={handleImportSaveJson}
                  />
                </div>
              </>
            )}
          </div>

          <div className="bg-[#0c1018] border border-[#1e2638] rounded-xl p-3 text-xs text-slate-400 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-slate-200 font-medium">
              <DoorOpen className="w-3.5 h-3.5 text-emerald-400" />
              Kontrol Keyboard Lengkap
            </div>
            <p className="text-[11px] leading-relaxed">
              WASD/Panah · [Tab] Gadget Wheel · [C] Sneak/Spy Cam · [V] Viewfinder · [ [ / ] ] Fokus Lensa · [R] Ghost Replay · [Q] EMP · [G] Decoy · [F] Smoke · [Space] Foto · [E] Interaksi · [P] Pause
            </p>
          </div>
        </div>
      </div>
        </>
      )}

      {/* Modals & Drawers */}
      <StudioSettingsModal
        isOpen={showStudioModal}
        prefs={studioPrefs}
        onChangePrefs={handleChangeStudioPrefs}
        onResetPrefs={handleResetStudioPrefs}
        onClose={() => setShowStudioModal(false)}
      />

      <SafeHouseModal
        isOpen={showSafeHouse}
        progression={progression}
        locale={studioPrefs.locale}
        onCraftGadget={handleCraftGadget}
        onUpgradeSkill={handleUpgradeSkill}
        onClose={() => setShowSafeHouse(false)}
      />

      <SpeedrunLeaderboardModal
        isOpen={showLeaderboard}
        progression={progression}
        locale={studioPrefs.locale}
        onClose={() => setShowLeaderboard(false)}
      />

      <TerminalHackMiniGame
        isOpen={hackMiniGameOpen}
        currentPct={snapshot.hackProgress}
        fastHackerLevel={progression.skills.fastHacker}
        locale={studioPrefs.locale}
        onComplete={(success) => {
          setHackMiniGameOpen(false);
          engineRef.current?.finishHackMiniGame(success);
        }}
        onCancel={() => {
          setHackMiniGameOpen(false);
          engineRef.current?.setPhase('PLAYING');
        }}
      />

      <DoorLockpickMiniGame
        isOpen={Boolean(lockpickDoor)}
        doorLabel={lockpickDoor?.label ?? 'Pintu Sekuriti'}
        lockpickSkillLevel={
          (relSnapshot.progress.stealthSkills?.lockpickMastery ?? 0) +
          Math.floor((relSnapshot.progress.studentStats?.dexterity ?? 16) / 25)
        }
        locale={studioPrefs.locale}
        onUnlock={() => {
          if (lockpickDoor) engineRef.current?.unlockDoorByLockpick(lockpickDoor.id);
          setLockpickDoor(null);
        }}
        onCancel={() => {
          setLockpickDoor(null);
          engineRef.current?.setPhase('PLAYING');
        }}
      />

      <DateQuizCafeMiniGame
        isOpen={Boolean(dateMiniGameCharId)}
        charId={dateMiniGameCharId}
        locale={studioPrefs.locale}
        onComplete={(charId, success, affectionGain) => {
          setDateMiniGameCharId(null);
          engineRef.current?.completeDateMiniGame(charId, success, affectionGain);
        }}
        onCancel={() => {
          setDateMiniGameCharId(null);
          engineRef.current?.setPhase('PLAYING');
        }}
      />

      <MiniGameOverlay
        isOpen={Boolean(activeMiniGame)}
        mode={activeMiniGame?.mode ?? 'chat_quiz'}
        characterId={activeMiniGame?.charId ?? 'yuna_pixel'}
        onComplete={handleMiniGameComplete}
        onCancel={() => {
          setActiveMiniGame(null);
          engineRef.current?.setPhase('PLAYING');
        }}
      />

      <RomanceGiftShopModal
        isOpen={showGiftShop}
        progress={snapshot.romanceProgress}
        locale={studioPrefs.locale}
        onBuyGift={(giftId) => {
          engineRef.current?.buyGiftItem(giftId);
          if (engineRef.current) {
            relEngineRef.current?.syncExternalProgress(engineRef.current.getSnapshot().romanceProgress);
          }
        }}
        onClose={() => setShowGiftShop(false)}
      />

      <RomanceEndingCgModal
        isOpen={Boolean(endingChar)}
        character={endingChar}
        unlockedCount={snapshot.romanceProgress.unlockedEndings.length}
        locale={studioPrefs.locale}
        onContinueCampus={() => {
          setEndingChar(null);
          engineRef.current?.setPhase('PLAYING');
        }}
        onReturnMenu={() => {
          setEndingChar(null);
          engineRef.current?.setPhase('TITLE_MENU');
        }}
      />

      {/* Relationship Dashboard Drawer */}
      {relEngineRef.current && (
        <RelationshipDashboard
          isOpen={showRelationshipDashboard}
          relEngine={relEngineRef.current}
          relSnapshot={relSnapshot}
          slotKey={snapshot.scheduleSlotKey}
          sfxManager={audioControllerRef.current?.sfx}
          onSelectCharacterTalk={(charId, roomId) => {
            setPixelVnMode(true);
            engineRef.current?.navigateToRoom(roomId);
            relEngineRef.current?.startCharacterRoute(charId, snapshot.scheduleSlotKey, roomId);
          }}
          onClose={() => setShowRelationshipDashboard(false)}
        />
      )}

      {/* Weekend Calendar & Special Date Missions Modal */}
      {relEngineRef.current && (
        <WeekendCalendarModal
          isOpen={showWeekendCalendar}
          branchManager={relEngineRef.current}
          dayCount={relSnapshot.progress.dayCount}
          activeRoomId={snapshot.activeRoomId}
          onNavigateRoom={(roomId) => {
            setPixelVnMode(true);
            engineRef.current?.navigateToRoom(roomId);
          }}
          onClose={() => setShowWeekendCalendar(false)}
        />
      )}

      {/* RelationshipHistoryLog Journal Modal */}
      <RelationshipHistoryLog
        isOpen={showHistoryLog}
        progress={relSnapshot.progress}
        sfxManager={audioControllerRef.current?.sfx}
        onClose={() => setShowHistoryLog(false)}
      />

      {/* MemoryGallery Modal (localStorage Event CGs + RelationshipHistoryLog) */}
      <MemoryGallery
        isOpen={showGalleryModal}
        progress={relSnapshot.progress}
        photos={photoGallery}
        audioController={audioControllerRef.current ?? undefined}
        sfxManager={audioControllerRef.current?.sfx}
        onViewEndingCg={(ch) => {
          setShowGalleryModal(false);
          setEndingChar(ch);
        }}
        onReplayAffectionEvent={(evtId, roomId) => {
          setShowGalleryModal(false);
          setPixelVnMode(true);
          engineRef.current?.navigateToRoom(roomId);
          relEngineRef.current?.replayAffectionEvent(evtId);
        }}
        onClose={() => setShowGalleryModal(false)}
      />

      {/* CGMemoryGallery Modal (Responsive CG Grid linked to StorySaveManager Narrative Achievements) */}
      <CGMemoryGallery
        isOpen={showCgMemoryGallery}
        progress={relSnapshot.progress}
        sfxManager={audioControllerRef.current?.sfx}
        onViewEndingCg={(ch) => {
          setShowCgMemoryGallery(false);
          setEndingChar(ch);
        }}
        onClose={() => setShowCgMemoryGallery(false)}
      />

      {/* WebChiptuneEngine Audio Channel Mixer Modal */}
      {audioControllerRef.current && (
        <WebChiptuneEngine
          audioController={audioControllerRef.current}
          isOpen={showChiptuneMixer}
          onClose={() => setShowChiptuneMixer(false)}
        />
      )}

      {/* REC Campus Life, Rent & Daily Shop Hub */}
      <RecCampusLifeHubModal
        isOpen={showCampusLifeHub}
        progress={relSnapshot.progress}
        slotKey={snapshot.scheduleSlotKey}
        audioController={audioControllerRef.current ?? undefined}
        onUpdateProgress={handleSyncRecProgress}
        onOpenJoggingCombat={(enemyId) => {
          setJoggingInitialEnemyId(enemyId ?? null);
          setShowJoggingCombat(true);
        }}
        onToast={pushToast}
        onClose={() => setShowCampusLifeHub(false)}
      />

      {/* Jogging & Turn-Based Combat Arena Modal */}
      <JoggingTurnCombatModal
        isOpen={showJoggingCombat}
        progress={relSnapshot.progress}
        slotKey={snapshot.scheduleSlotKey}
        audioController={audioControllerRef.current ?? undefined}
        initialEnemyId={joggingInitialEnemyId}
        onUpdateProgress={handleSyncRecProgress}
        onToast={pushToast}
        onClose={() => {
          setShowJoggingCombat(false);
          setJoggingInitialEnemyId(null);
        }}
      />

      {/* REC Night Camera Missions, Upload Portal & Skill Tree Hub */}
      <RecNightCameraHubModal
        isOpen={showNightCameraHub}
        progress={relSnapshot.progress}
        slotKey={snapshot.scheduleSlotKey}
        activeRoomId={snapshot.activeRoomId}
        audioController={audioControllerRef.current ?? undefined}
        onUpdateProgress={handleSyncRecProgress}
        onLaunchNightMission={handleLaunchNightCameraMission}
        onToast={pushToast}
        onClose={() => setShowNightCameraHub(false)}
      />

      {/* Apartment Rent Due / Overdue Reminder Modal */}
      {showRentDueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#121722] border-2 border-rose-500/70 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#243048] pb-3">
              <div className="flex items-center gap-2 text-rose-300 font-bold text-sm">
                <AlertTriangle className="w-5 h-5" />
                <span>Tenggat Uang Sewa Apartemen!</span>
              </div>
              <button
                type="button"
                onClick={() => setShowRentDueModal(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Tagihan sewa Pekan #{relSnapshot.progress.rentState.weekNumber} sebesar{' '}
              <span className="text-amber-300 font-bold">
                ¢{relSnapshot.progress.rentState.rentAmount}
              </span>{' '}
              sudah jatuh tempo pada Hari #{relSnapshot.progress.rentState.dueDayCount}. Saldo saat ini:{' '}
              <span className="text-emerald-300 font-bold">¢{relSnapshot.progress.allowanceCoins}</span>.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  const res = applyPayRent(relSnapshot.progress);
                  if (res.ok) {
                    audioControllerRef.current?.playEventFanfare();
                    handleSyncRecProgress(res.nextProgress);
                    setShowRentDueModal(false);
                  }
                  pushToast(res.ok ? 'Sewa Lunas' : 'Koin Belum Cukup', res.message, res.ok ? 'success' : 'warning');
                }}
                className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
              >
                Bayar Sewa Sekarang (¢{relSnapshot.progress.rentState.rentAmount})
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = applyExtendRentGrace(relSnapshot.progress);
                  handleSyncRecProgress(res.nextProgress);
                  setShowRentDueModal(false);
                  pushToast('Tenggat Diperpanjang', res.message, 'info');
                }}
                className="w-full py-2 bg-[#0c1018] border border-amber-500/50 text-amber-200 text-xs font-mono"
              >
                Minta Perpanjangan +2 Hari (-20⚡ Stamina)
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowRentDueModal(false);
                  setShowCampusLifeHub(true);
                }}
                className="w-full py-2 bg-[#0c1018] border border-[#243048] text-slate-300 text-xs"
              >
                Cari Koin dulu di Kafe / Upload Video
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Achievements Modal */}
      {showAchievementsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#121722] border border-[#243048] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#1e2638] pb-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                <h4 className="text-sm font-bold text-white">
                  Pencapaian Misi ({unlockedAchievements.length}/{ACHIEVEMENTS.length})
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowAchievementsModal(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = unlockedAchievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                      unlocked
                        ? 'bg-amber-950/20 border-amber-500/40 text-amber-100'
                        : 'bg-[#0c1018] border-[#1e2638] text-slate-400'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold">
                        {isEn ? ach.titleEn : ach.titleId}
                      </div>
                      <div className="text-[11px] opacity-85">
                        {isEn ? ach.descEn : ach.descId}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono shrink-0 ${
                        unlocked ? 'text-amber-300' : 'text-slate-600'
                      }`}
                    >
                      {unlocked ? 'TERBUKA' : 'TERKUNCI'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <DialogueModal
        isOpen={Boolean(dialogueNode)}
        onClose={() => setDialogueNode(null)}
        dialogue={dialogueNode ?? undefined}
      />

      <StealthRadialWheel
        open={showRadialWheel}
        onClose={() => setShowRadialWheel(false)}
        empCount={snapshot.empCharges}
        decoyCount={snapshot.decoyCharges}
        smokeCount={snapshot.smokeCharges}
        viewfinderActive={snapshot.viewfinderActive}
        spyCamUnlocked={isPlayerFeatureUnlocked(snapshot.romanceProgress, 'spy_cam').unlocked}
        ghostReplayUnlocked={isPlayerFeatureUnlocked(snapshot.romanceProgress, 'ghost_replay').unlocked}
        ghostReplayActive={snapshot.ghostReplayEnabled}
        onSelect={(action: StealthRadialGadgetAction) => {
          setShowRadialWheel(false);
          const eng = engineRef.current;
          if (!eng) return;
          if (action === 'emp') eng.triggerEmp();
          else if (action === 'decoy') eng.triggerDecoy();
          else if (action === 'smoke') eng.triggerSmoke();
          else if (action === 'viewfinder') {
            const vfCheck = isPlayerFeatureUnlocked(snapshot.romanceProgress, 'viewfinder_training');
            if (!vfCheck.unlocked) pushToast('Viewfinder Terkunci', vfCheck.reason, 'warning');
            else eng.toggleViewfinder();
          } else if (action === 'spy_cam') {
            const spyCheck = isPlayerFeatureUnlocked(snapshot.romanceProgress, 'spy_cam');
            if (!spyCheck.unlocked) pushToast('Spy Cam Terkunci', spyCheck.reason, 'warning');
            else eng.deployHiddenCameraHere();
          } else if (action === 'ghost_replay') {
            const ghostCheck = isPlayerFeatureUnlocked(snapshot.romanceProgress, 'ghost_replay');
            if (!ghostCheck.unlocked) pushToast('Ghost Replay Terkunci', ghostCheck.reason, 'warning');
            else eng.toggleGhostReplay();
          }
        }}
      />

      <InGamePhoneModal
        open={showPhoneModal}
        initialTab={phoneInitialTab}
        onClose={() => setShowPhoneModal(false)}
        progress={relSnapshot.progress}
        audioController={audioControllerRef.current ?? undefined}
        onUpdateProgress={(nextProg, toastTitle, toastDetail) => {
          handleSyncRecProgress(nextProg);
          if (toastTitle && toastDetail) {
            pushToast(toastTitle, toastDetail, 'info');
          }
        }}
        onStartDialogue={(charId) => {
          setShowPhoneModal(false);
          const charDef = ROMANCE_CHARACTERS.find((c) => c.id === charId);
          const roomId = charDef?.schedule[snapshot.scheduleSlotKey]?.roomId ?? snapshot.activeRoomId;
          setPixelVnMode(true);
          engineRef.current?.navigateToRoom(roomId);
          relEngineRef.current?.startCharacterRoute(charId, snapshot.scheduleSlotKey, roomId);
        }}
        onLaunchMysteryChapter={(chapter) => {
          setShowPhoneModal(false);
          setPixelVnMode(true);
          relEngineRef.current?.startMysteryChapterScene(chapter);
        }}
        onLaunchConsequenceScene={() => {
          const p = relSnapshot.progress.consequenceState?.activePenalty;
          if (!p) return;
          setShowPhoneModal(false);
          setPixelVnMode(true);
          relEngineRef.current?.startConsequenceScene(p);
        }}
        onOpenCampusHub={() => {
          setShowPhoneModal(false);
          setShowCampusLifeHub(true);
        }}
        onOpenNightHub={() => {
          setShowPhoneModal(false);
          setShowNightCameraHub(true);
        }}
        onOpenJoggingCombat={() => {
          setShowPhoneModal(false);
          setJoggingInitialEnemyId(null);
          setShowJoggingCombat(true);
        }}
        onOpenGallery={() => {
          setShowPhoneModal(false);
          setShowGalleryModal(true);
        }}
        onOpenGiftShop={() => {
          setShowPhoneModal(false);
          setShowGiftShop(true);
        }}
        onOpenChatQuiz={() => {
          setShowPhoneModal(false);
          setActiveMiniGame({ mode: 'chat_quiz', charId: 'yuna_pixel' });
        }}
        onOpenCafeMemory={() => {
          setShowPhoneModal(false);
          setActiveMiniGame({ mode: 'cafe_memory', charId: 'nadia_cafe' });
        }}
        onOpenJournal={() => {
          setShowPhoneModal(false);
          setShowJournalModal(true);
        }}
        onOpenArchives={() => {
          setShowPhoneModal(false);
          setShowArchivesModal(true);
        }}
        onOpenAliasModal={() => {
          setShowPhoneModal(false);
          setShowAliasModal(true);
        }}
        onOpenCloudSave={() => {
          setShowPhoneModal(false);
          setShowCloudSaveModal(true);
        }}
        onEnterNightInfiltration={() => {
          const check = isPlayerFeatureUnlocked(relSnapshot.progress, 'night_infiltration');
          if (!check.unlocked) {
            pushToast('Infiltrasi Malam Terkunci', check.reason, 'warning');
            return;
          }
          setShowPhoneModal(false);
          handleLaunchNightCameraMission(
            NIGHT_INFILTRATION_TARGETS[0].roomId,
            'Operasi Kamera Malam (5 Kamar)'
          );
        }}
      />

      <CloudSaveModal
        open={showCloudSaveModal}
        onClose={() => setShowCloudSaveModal(false)}
        romanceProgress={relSnapshot.progress}
        playerPosition={
          engineRef.current?.getPlayerPosition() ?? {
            activeRoomId: snapshot.activeRoomId,
            playerX: snapshot.telemetry.playerX,
            playerY: snapshot.telemetry.playerY,
          }
        }
        onApplyCloudRestore={(nextProgress, nextPosition) => {
          handleSyncRecProgress(nextProgress);
          engineRef.current?.restoreCloudPosition(
            nextPosition.activeRoomId,
            nextPosition.playerX,
            nextPosition.playerY
          );
        }}
        onToast={pushToast}
      />

      <CaseMapOverlay
        open={showCaseMapModal}
        onClose={() => setShowCaseMapModal(false)}
        progress={relSnapshot.progress}
        onStartDialogue={(charId) => {
          setShowCaseMapModal(false);
          const charDef = ROMANCE_CHARACTERS.find((c) => c.id === charId);
          const roomId = charDef?.schedule[snapshot.scheduleSlotKey]?.roomId ?? snapshot.activeRoomId;
          setPixelVnMode(true);
          engineRef.current?.navigateToRoom(roomId);
          relEngineRef.current?.startCharacterRoute(charId, snapshot.scheduleSlotKey, roomId);
        }}
        onOpenNightInfiltration={() => {
          setShowCaseMapModal(false);
          const check = isPlayerFeatureUnlocked(relSnapshot.progress, 'night_infiltration');
          if (!check.unlocked) {
            pushToast('Infiltrasi Malam Terkunci', check.reason, 'warning');
            return;
          }
          handleLaunchNightCameraMission(
            NIGHT_INFILTRATION_TARGETS[0].roomId,
            'Operasi Kamera Malam (5 Kamar)'
          );
        }}
      />

      <PrologueDirector
        open={showPrologueDirector}
        playerName={relSnapshot.progress.playerName || 'Nita'}
        onComplete={(bg, name) => {
          setShowPrologueDirector(false);
          relEngineRef.current?.setPlayerName(name, true);
          const curProg = relEngineRef.current?.getProgress();
          if (curProg) {
            relEngineRef.current?.syncExternalProgress({
              ...curProg,
              prologueCompleted: true,
              prologueBackground: bg,
              stealthPoints: (curProg.stealthPoints ?? 25) + (bg === 'mysterious_photographer' ? 25 : 10),
              allowanceCoins: curProg.allowanceCoins + (bg === 'independent_journalist' ? 50 : 20),
            });
          }
          pushToast(
            'Latar Belakang Ditetapkan',
            bg === 'mysterious_photographer'
              ? 'Bonus Lensa Viewfinder aktif (+25 SP)'
              : bg === 'independent_journalist'
                ? 'Bonus Jurnalis aktif (+¢50 Koin)'
                : 'Bonus Beasiswa aktif (+ Afeksi sosial)',
            'success'
          );
        }}
      />
      <GlitchedHeartOverlay fxType={riskFxType} onDone={handleClearRiskFx} />
      <StealthQteOverlay
        active={Boolean(stealthQteState?.active)}
        contextLabel={stealthQteState?.contextLabel}
        onSuccess={() => {
          const cb = stealthQteState?.onWin;
          setStealthQteState(null);
          cb?.();
        }}
        onFailure={() => {
          const cb = stealthQteState?.onLose;
          setStealthQteState(null);
          cb?.();
        }}
      />
      <RelationshipJournalModal
        open={showJournalModal}
        progress={relSnapshot.progress}
        onClose={() => setShowJournalModal(false)}
      />
      <MidnightArchivesModal
        open={showArchivesModal}
        progress={relSnapshot.progress}
        audioController={audioControllerRef.current ?? undefined}
        onClose={() => setShowArchivesModal(false)}
      />
      <AliasIdentityModal
        open={showAliasModal}
        progress={relSnapshot.progress}
        onClose={() => setShowAliasModal(false)}
        activeAliasId={activeAliasId}
        onSelectAlias={(a) => {
          setActiveAliasId(a);
          relEngineRef.current?.setActiveAliasId(a);
          engineRef.current?.setActiveAliasId(a);
          setShowAliasModal(false);
          pushToast('Alias Diperbarui', `Persona penyamaran aktif: ${a}`, 'success');
        }}
      />
      </div>
      </CompactUIContainer>

      <EventNotifier
        event={activeEmergentEvent}
        activeRoomId={snapshot.activeRoomId}
        onJumpToRoom={(roomId) => {
          engineRef.current?.navigateToRoom(roomId);
          pushToast('Menuju Lokasi Event', `Berpindah ke ${roomId}`, 'info');
        }}
        onCompleteEvent={handleCompleteEmergentEvent}
      />
    </div>
  );
};
