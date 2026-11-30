import {
  AliasIdentityId,
  CASE_BOARD_LINKS,
  EmergencyPenaltyType,
  InteractionHistoryEntry,
  MYSTERY_CHAPTERS,
  ROMANCE_CAMPUS_SCHEMA,
  ROMANCE_CHARACTERS,
  ROMANCE_GIFTS,
  RomanceCharacterDef,
  RomanceCharacterId,
  RomanceGiftId,
  RomanceProgressDao,
  computeAffinityTier,
  createDefaultRelationshipAffinity,
  loadRomanceProgressDao,
  normalizeRomanceProgressDao,
  saveRomanceProgressDao,
} from '../types/studioGameSchema';
import { MiniGameMode, MiniGameResult } from './MiniGameModule';
import { EmotionAlias, EmotionKey, normalizeEmotionKey } from './VisualNovelPortraitManager';
import {
  applyApologyGift,
  applyPeaceDate,
  evaluateJealousyAndGossip,
  evaluateMysteryArcProgress,
  resolveConsequencePenalty,
} from './RecLifeCycleManager';
import {
  applyDialogueRiskEscalation,
  checkDialogueRiskThresholds,
  decrementSafeChoiceLock,
  isChoiceLockedByRisk,
  isRiskyDialogueOption,
} from './DialogueRiskManager';
import { pushCampusGazetteEntry } from './MemoryFragmentsCatalog';

export type TimeSlotKey = 'morning' | 'afternoon' | 'evening' | 'night';

export type VnSpritePosition = 'center' | 'right' | 'left';

export interface VnStageSprite {
  characterId: RomanceCharacterId;
  expression: EmotionAlias;
  position: VnSpritePosition;
}

export interface VnBranchChoice {
  id: string;
  label: string;
  highlighted?: boolean;
  nextNodeId?: string;
  affectionDelta?: number;
  targetCharId?: RomanceCharacterId;
  giftId?: RomanceGiftId;
  setFlag?: { key: string; value: boolean | string };
  weekendEventId?: string;
  launchMiniGame?: { mode: MiniGameMode; charId: RomanceCharacterId };
  unlockSecretRouteId?: string;
  isRiskyOption?: boolean;
  actionType?:
    | 'confirm_name_yes'
    | 'confirm_name_no'
    | 'open_gift_shop'
    | 'rest_next_day'
    | 'trigger_ending'
    | 'apology_gift'
    | 'peace_date'
    | 'resolve_consequence_pay'
    | 'resolve_consequence_alibi'
    | 'resolve_consequence_bail'
    | 'complete_mystery_climax'
    | 'complete_prologue'
    | 'close_scene';
}

export interface VnDialogueNode {
  id: string;
  speakerId?: RomanceCharacterId;
  speakerName?: string;
  roomId: string;
  sprites: VnStageSprite[];
  text: string;
  textColor?: 'white' | 'cyan' | 'amber';
  choices?: VnBranchChoice[];
  nextNodeId?: string;
}

export interface AffectionEventDef {
  id: string;
  characterId: RomanceCharacterId;
  threshold: 25 | 50 | 75 | 100;
  slotKey: TimeSlotKey;
  roomId: string;
  title: string;
  partnerId?: RomanceCharacterId;
  lines: Omit<VnDialogueNode, 'id' | 'roomId'>[];
  coinReward: number;
}

export interface ChoiceFeedback {
  charId: RomanceCharacterId;
  charName: string;
  delta: number;
  emotion: EmotionKey;
  timestamp: number;
}

export interface RelationshipSnapshot {
  progress: RomanceProgressDao;
  dayLabel: string;
  activeNode: VnDialogueNode | null;
  lastTriggeredEvent: AffectionEventDef | null;
  lastChoiceFeedback: ChoiceFeedback | null;
}

const DAY_LABELS = ['MON.', 'TUE.', 'WED.', 'THU.', 'FRI.', 'SAT.', 'SUN.'];

export const AFFECTION_EVENTS: AffectionEventDef[] = [
  {
    id: 'evt_yuna_25_morning',
    characterId: 'yuna_pixel',
    threshold: 25,
    slotKey: 'morning',
    roomId: 'campus_dorm',
    title: 'Event Afeksi Yuna (25%): Paket Pagi di Jendela',
    coinReward: 15,
    lines: [
      {
        speakerId: 'yuna_pixel',
        speakerName: 'Yuna',
        sprites: [{ characterId: 'yuna_pixel', expression: 'senyum', position: 'right' }],
        text: 'Kurir tadi menitipkan paket untukmu. Aku taruh di meja dekat jendela ya, {playerName}!',
        nextNodeId: 'evt_yuna_25_morning_1',
      },
      {
        speakerId: 'yuna_pixel',
        speakerName: 'Yuna',
        sprites: [{ characterId: 'yuna_pixel', expression: 'netral', position: 'right' }],
        text: 'Kalau sudah beres, nanti mampir ke Kafe Senja atau Taman Kampus bareng yuk!',
      },
    ],
  },
  {
    id: 'evt_kaede_50_afternoon',
    characterId: 'kaede_lit',
    threshold: 50,
    slotKey: 'afternoon',
    roomId: 'campus_dorm',
    title: 'Event Afeksi Kaede (50%): Diskusi Karamazov Bersama Yuna',
    partnerId: 'yuna_pixel',
    coinReward: 25,
    lines: [
      {
        speakerId: 'kaede_lit',
        speakerName: 'Kaede',
        sprites: [
          { characterId: 'kaede_lit', expression: 'netral', position: 'left' },
          { characterId: 'yuna_pixel', expression: 'senyum', position: 'right' },
        ],
        text: 'Apakah kamu pernah membaca novel The Brothers Karamazov?',
        textColor: 'cyan',
        choices: [
          {
            id: 'recall',
            label: 'COBA INGAT',
            highlighted: true,
            affectionDelta: 10,
            targetCharId: 'kaede_lit',
            nextNodeId: 'evt_kaede_50_recall',
          },
          {
            id: 'lie',
            label: 'BERPURA-PURA',
            affectionDelta: 2,
            targetCharId: 'kaede_lit',
            nextNodeId: 'evt_kaede_50_lie',
          },
        ],
      },
    ],
  },
  {
    id: 'evt_rina_50_morning',
    characterId: 'rina_romance',
    threshold: 50,
    slotKey: 'morning',
    roomId: 'campus_park',
    title: 'Event Afeksi Rina (50%): Bidikan Sakura Pagi',
    coinReward: 20,
    lines: [
      {
        speakerId: 'rina_romance',
        speakerName: 'Rina',
        sprites: [{ characterId: 'rina_romance', expression: 'senyum', position: 'right' }],
        text: 'Cahaya pagi ini pas sekali, {playerName}! Boleh kupotret senyummu di bawah pohon sakura?',
      },
    ],
  },
  {
    id: 'evt_nadia_50_evening',
    characterId: 'nadia_cafe',
    threshold: 50,
    slotKey: 'evening',
    roomId: 'campus_cafe',
    title: 'Event Afeksi Nadia (50%): Racikan Matcha Senja',
    coinReward: 25,
    lines: [
      {
        speakerId: 'nadia_cafe',
        speakerName: 'Nadia',
        sprites: [{ characterId: 'nadia_cafe', expression: 'senyum', position: 'right' }],
        text: 'Shift kafe hari ini ramai, tapi secangkir Matcha Latte spesial ini selalu kusisihkan untukmu, {playerName}.',
      },
    ],
  },
  {
    id: 'evt_kaito_75_night',
    characterId: 'kaito_music',
    threshold: 75,
    slotKey: 'night',
    roomId: 'campus_observatory',
    title: 'Event Afeksi Kaito (75%): Akord Bintang Malam',
    coinReward: 30,
    lines: [
      {
        speakerId: 'kaito_music',
        speakerName: 'Kaito',
        sprites: [{ characterId: 'kaito_music', expression: 'senyum', position: 'right' }],
        text: 'Nada baru ini kutulis khusus saat menatap langit atap bersamamu, {playerName}.',
      },
    ],
  },
];

export interface LoggedVnChoiceEvent {
  nodeId: string;
  choiceId: string;
  choiceLabel: string;
  charId: string;
  speakerName: string;
  roomId: string;
  riskLevel: 'safe' | 'risky' | 'timeout';
  affectionDelta: number;
  suspicionDelta: number;
}

export interface RelationshipCallbacks {
  onSnapshot?: (snap: RelationshipSnapshot) => void;
  onAffectionEventTriggered?: (event: AffectionEventDef) => void;
  onLaunchMiniGame?: (mode: MiniGameMode, charId: RomanceCharacterId) => void;
  onOpenGiftShop?: () => void;
  onRestNextDay?: () => void;
  onTriggerEnding?: (char: RomanceCharacterDef) => void;
  onToast?: (title: string, detail: string, tone: 'info' | 'success' | 'warning') => void;
  onRiskFxTriggered?: (fx: 'glitched_heart' | 'tense_shutter') => void;
  onChoiceLogged?: (entry: LoggedVnChoiceEvent) => void;
}

/**
 * Pure TypeScript VisualNovelRelationshipEngine managing NPC affection points,
 * stamina, coins, branching dialogue routes, and 24h campus Affection Events.
 */
export class VisualNovelRelationshipEngine {
  protected progress: RomanceProgressDao;
  protected dialogueGraph: Record<string, VnDialogueNode> = {};
  protected activeNodeId: string | null = null;
  protected lastTriggeredEvent: AffectionEventDef | null = null;
  protected lastChoiceFeedback: ChoiceFeedback | null = null;
  protected callbacks: RelationshipCallbacks;
  private snapshotListeners: Set<(snap: RelationshipSnapshot) => void> = new Set();

  constructor(callbacks: RelationshipCallbacks = {}) {
    this.progress = loadRomanceProgressDao();
    this.callbacks = callbacks;
    if (!this.progress.nameConfirmed) {
      this.openNamingIntro();
    }
  }

  public setCallbacks(callbacks: RelationshipCallbacks): void {
    this.callbacks = callbacks;
  }

  public subscribe(listener: (snap: RelationshipSnapshot) => void): () => void {
    this.snapshotListeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.snapshotListeners.delete(listener);
    };
  }

  public getProgress(): RomanceProgressDao {
    return {
      ...this.progress,
      affectionMap: { ...this.progress.affectionMap },
      giftsInventory: { ...this.progress.giftsInventory },
      unlockedEndings: [...this.progress.unlockedEndings],
      unlockedAffectionEvents: [...this.progress.unlockedAffectionEvents],
      completedDateQuests: [...this.progress.completedDateQuests],
      branchFlags: { ...this.progress.branchFlags },
      interactionHistory: [...this.progress.interactionHistory],
      completedWeekendEvents: [...this.progress.completedWeekendEvents],
      rentState: { ...this.progress.rentState },
      studentStats: { ...this.progress.studentStats },
      cameraGear: { ...this.progress.cameraGear },
      stealthSkills: { ...this.progress.stealthSkills },
      capturedMediaQueue: this.progress.capturedMediaQueue.map((m) => ({ ...m })),
      dailySuppliesInventory: { ...this.progress.dailySuppliesInventory },
      ownedAccessories: [...this.progress.ownedAccessories],
      angryCharacters: { ...(this.progress.angryCharacters ?? {}) },
      jealousyMap: { ...(this.progress.jealousyMap ?? {}) },
      discoveredVantageIds: [...(this.progress.discoveredVantageIds ?? [])],
      hiddenCameras: (this.progress.hiddenCameras ?? []).map((c) => ({ ...c })),
      unlockedDiaryClues: [...(this.progress.unlockedDiaryClues ?? [])],
      onboardingState: {
        ...(this.progress.onboardingState ?? { unlockedTier: 1, completedSteps: [], studioUnlockAll: false }),
        completedSteps: [...(this.progress.onboardingState?.completedSteps ?? [])],
      },
      relationshipAffinity: this.progress.relationshipAffinity
        ? {
            yuna_pixel: { ...this.progress.relationshipAffinity.yuna_pixel },
            kaede_lit: { ...this.progress.relationshipAffinity.kaede_lit },
            rina_romance: { ...this.progress.relationshipAffinity.rina_romance },
            nadia_cafe: { ...this.progress.relationshipAffinity.nadia_cafe },
            kaito_music: { ...this.progress.relationshipAffinity.kaito_music },
          }
        : createDefaultRelationshipAffinity(this.progress.affectionMap),
      consequenceState: {
        ...(this.progress.consequenceState ?? {
          activePenalty: null,
          lockedRooms: [],
          lockedFeatures: [],
          confiscatedCoins: 0,
          confiscatedGadgets: 0,
          recoveryObjective: '',
          triggeredDay: 0,
        }),
        lockedRooms: [...(this.progress.consequenceState?.lockedRooms ?? [])],
        lockedFeatures: [...(this.progress.consequenceState?.lockedFeatures ?? [])],
      },
      mysteryArc: {
        ...(this.progress.mysteryArc ?? {
          currentChapter: 1,
          cluesFound: ['clue_yuna_delivery'],
          climaxUnlocked: false,
          resolvedEnding: null,
        }),
        cluesFound: [...(this.progress.mysteryArc?.cluesFound ?? [])],
      },
      workshopUpgrades: {
        ...(this.progress.workshopUpgrades ?? {
          viewfinderDurationLv: 0,
          batteryCapacityLv: 0,
          tacticalPackLv: 0,
        }),
      },
    };
  }

  public syncExternalProgress(next: RomanceProgressDao): void {
    this.progress = normalizeRomanceProgressDao(next);
    saveRomanceProgressDao(this.progress);
    this.emit();
  }

  public getDayLabel(): string {
    return DAY_LABELS[(Math.max(1, this.progress.dayCount) - 1) % DAY_LABELS.length];
  }

  public getSnapshot(): RelationshipSnapshot {
    const rawNode = this.activeNodeId ? this.dialogueGraph[this.activeNodeId] ?? null : null;
    const activeNode = rawNode
      ? {
          ...rawNode,
          text: rawNode.text.replace(/\{playerName\}/g, this.progress.playerName || 'Nita'),
        }
      : null;
    return {
      progress: this.getProgress(),
      dayLabel: this.getDayLabel(),
      activeNode,
      lastTriggeredEvent: this.lastTriggeredEvent,
      lastChoiceFeedback: this.lastChoiceFeedback,
    };
  }

  public setPlayerName(name: string, confirm = true): void {
    const clean = name.trim() || 'Nita';
    this.progress = {
      ...this.progress,
      playerName: clean,
      nameConfirmed: confirm,
    };
    saveRomanceProgressDao(this.progress);
    this.emit();
  }

  public toggleAutoSkip(): boolean {
    const nextVal = !this.progress.autoSkip;
    this.progress = { ...this.progress, autoSkip: nextVal };
    saveRomanceProgressDao(this.progress);
    this.emit();
    return nextVal;
  }

  public toggleStudioUnlockAll(enabled: boolean): void {
    this.progress = {
      ...this.progress,
      onboardingState: {
        ...(this.progress.onboardingState ?? { unlockedTier: 1, completedSteps: [], studioUnlockAll: false }),
        studioUnlockAll: enabled,
      },
    };
    saveRomanceProgressDao(this.progress);
    this.emit();
  }

  private buildPrologueNodes(afterPrologueNextNodeId?: string): Record<string, VnDialogueNode> {
    return {
      prologue_1_parcel: {
        id: 'prologue_1_parcel',
        speakerId: 'yuna_pixel',
        speakerName: 'Yuna',
        roomId: 'campus_dorm',
        sprites: [{ characterId: 'yuna_pixel', expression: 'surprised', position: 'right' }],
        text: 'Pagi pertama di Asrama Kampus! Paket misterius tanpa nama pengirim ini berisi kamera DSLR bekas, peta merah kampus, dan daftar 5 nama mahasiswa.',
        textColor: 'cyan',
        nextNodeId: 'prologue_2_surveillance',
      },
      prologue_2_surveillance: {
        id: 'prologue_2_surveillance',
        speakerId: 'rina_romance',
        speakerName: 'Rina',
        roomId: 'campus_park',
        sprites: [
          { characterId: 'rina_romance', expression: 'angry', position: 'left' },
          { characterId: 'yuna_pixel', expression: 'sad', position: 'right' },
        ],
        text: 'Dewan Pengawas Kampus menyebar kamera pengintai gelap dan menjebak mahasiswa dengan tagihan sewa tinggi. Hanya foto bukti malam dari sudut buta yang bisa membongkar mereka!',
        textColor: 'amber',
        nextNodeId: 'prologue_3_rent_alibi',
      },
      prologue_3_rent_alibi: {
        id: 'prologue_3_rent_alibi',
        speakerId: 'nadia_cafe',
        speakerName: 'Nadia',
        roomId: 'campus_cafe',
        sprites: [{ characterId: 'nadia_cafe', expression: 'neutral', position: 'right' }],
        text: 'Aturan bertahan hidup di sini jelas: jalin kedekatan & kerja paruh waktu di siang hari untuk membayar sewa dan meredam Heat agar penyamaranmu tetap bersih.',
        nextNodeId: 'prologue_4_five_targets',
      },
      prologue_4_five_targets: {
        id: 'prologue_4_five_targets',
        speakerId: 'kaede_lit',
        speakerName: 'Kaede',
        roomId: 'campus_library',
        sprites: [
          { characterId: 'kaede_lit', expression: 'neutral', position: 'left' },
          { characterId: 'kaito_music', expression: 'surprised', position: 'right' },
        ],
        text: 'Kelima tokoh—Yuna, Rina, Nadia, aku, dan Kaito di Observatorium—memegang potongan teka-teki jaringan itu. Kumpulkan petunjuk dan tingkatkan gadget di Workshop Ponsel.',
        textColor: 'cyan',
        nextNodeId: 'prologue_5_ready',
      },
      prologue_5_ready: {
        id: 'prologue_5_ready',
        speakerId: 'yuna_pixel',
        speakerName: 'Yuna',
        roomId: 'campus_dorm',
        sprites: [{ characterId: 'yuna_pixel', expression: 'happy', position: 'right' }],
        text: 'Semua petunjuk terhubung di Peta Kasus Ponsel. Siap memulai misi penyamaranmu, {playerName}?',
        choices: [
          {
            id: 'prologue_start_now',
            label: '★ MULAI PENYELIDIKAN HARI #1',
            highlighted: true,
            actionType: 'complete_prologue',
            nextNodeId: afterPrologueNextNodeId,
          },
        ],
      },
    };
  }

  public startMandatoryPrologue(): void {
    this.dialogueGraph = this.buildPrologueNodes();
    this.activeNodeId = 'prologue_1_parcel';
    this.emit();
  }

  public openNamingIntro(): void {
    const pName = this.progress.playerName || 'Nita';
    this.dialogueGraph = {
      intro_name_check: {
        id: 'intro_name_check',
        roomId: 'campus_dorm',
        sprites: [],
        text: `Karakter lain akan memanggilmu ${pName}. Apakah nama ini sudah sesuai?`,
        choices: [
          {
            id: 'yes',
            label: 'YA',
            highlighted: true,
            actionType: 'confirm_name_yes',
            nextNodeId: 'prologue_1_parcel',
          },
          {
            id: 'no',
            label: 'TIDAK',
            actionType: 'confirm_name_no',
          },
        ],
      },
      ...this.buildPrologueNodes('intro_yuna_delivery'),
      intro_yuna_delivery: {
        id: 'intro_yuna_delivery',
        speakerId: 'yuna_pixel',
        speakerName: 'Yuna',
        roomId: 'campus_dorm',
        sprites: [{ characterId: 'yuna_pixel', expression: 'netral', position: 'right' }],
        text: 'Kurir tadi menitipkan sebuah paket untukmu di depan pintu kamar.',
        nextNodeId: 'intro_kaede_visit',
      },
      intro_kaede_visit: {
        id: 'intro_kaede_visit',
        speakerId: 'kaede_lit',
        speakerName: 'Kaede',
        roomId: 'campus_dorm',
        sprites: [
          { characterId: 'kaede_lit', expression: 'netral', position: 'left' },
          { characterId: 'yuna_pixel', expression: 'senyum', position: 'right' },
        ],
        text: 'Apakah kamu sudah membaca novel The Brothers Karamazov?',
        textColor: 'cyan',
        choices: [
          {
            id: 'try_recall',
            label: 'COBA INGAT',
            highlighted: true,
            affectionDelta: 8,
            targetCharId: 'kaede_lit',
            nextNodeId: 'intro_recall_ok',
          },
          {
            id: 'lie',
            label: 'BERPURA-PURA',
            affectionDelta: 2,
            targetCharId: 'kaede_lit',
            nextNodeId: 'intro_lie_reply',
          },
        ],
      },
      intro_recall_ok: {
        id: 'intro_recall_ok',
        speakerId: 'kaede_lit',
        speakerName: 'Kaede',
        roomId: 'campus_dorm',
        sprites: [
          { characterId: 'kaede_lit', expression: 'happy', position: 'left' },
          { characterId: 'yuna_pixel', expression: 'surprised', position: 'right' },
        ],
        text: 'Oh! Kamu ingat percakapan Alyosha di biara? Kita bisa ngobrol lebih lama di Perpustakaan Sastra nanti, {playerName}.',
        choices: [
          {
            id: 'quiz_kaede',
            label: 'KUIS OBROLAN (KAEDE)',
            highlighted: true,
            launchMiniGame: { mode: 'chat_quiz', charId: 'kaede_lit' },
          },
          {
            id: 'cafe_mem',
            label: 'MEMORI KAFE',
            launchMiniGame: { mode: 'cafe_memory', charId: 'yuna_pixel' },
          },
          {
            id: 'explore',
            label: 'JELAJAHI KAMPUS',
            actionType: 'close_scene',
          },
        ],
      },
      intro_lie_reply: {
        id: 'intro_lie_reply',
        speakerId: 'yuna_pixel',
        speakerName: 'Yuna',
        roomId: 'campus_dorm',
        sprites: [
          { characterId: 'kaede_lit', expression: 'sad', position: 'left' },
          { characterId: 'yuna_pixel', expression: 'surprised', position: 'right' },
        ],
        text: 'Eh?! Ketahuan deh! Ayo traktir kami di Kafe Senja atau coba Mini-Game biar suasana cair lagi, {playerName}!',
        choices: [
          {
            id: 'cafe_mem',
            label: 'MEMORI KAFE',
            highlighted: true,
            launchMiniGame: { mode: 'cafe_memory', charId: 'yuna_pixel' },
          },
          {
            id: 'explore',
            label: 'JELAJAHI KAMPUS',
            actionType: 'close_scene',
          },
        ],
      },
    };
    this.activeNodeId = 'intro_name_check';
    this.emit();
  }

  protected buildStandardRouteGraph(
    charId: RomanceCharacterId,
    slotKey: TimeSlotKey,
    roomId?: string
  ): {
    rootId: string;
    choices: VnBranchChoice[];
    nodes: Record<string, VnDialogueNode>;
  } | null {
    const char = ROMANCE_CHARACTERS.find((c) => c.id === charId);
    if (!char) return null;

    const slot = char.schedule[slotKey];
    const effectiveRoom = roomId || slot.roomId;
    const aff = this.progress.affectionMap[charId] ?? 0;
    const angryInfo = this.progress.angryCharacters?.[charId];
    const jealousyPct = this.progress.jealousyMap?.[charId] ?? 0;
    const activeAlias: AliasIdentityId = this.progress.activeAliasId ?? 'casual_student';
    const caseLink = CASE_BOARD_LINKS.find((l) => l.charId === charId);
    const hasCharClue =
      Boolean(caseLink) &&
      ((this.progress.unlockedDiaryClues ?? []).includes(caseLink!.clueId) ||
        (this.progress.mysteryArc?.cluesFound ?? []).includes(caseLink!.clueId));

    // Special dual-character scene if Kaede & Yuna share afternoon or dorm/library banter
    const dualWithYuna =
      (charId === 'kaede_lit' && slotKey === 'afternoon') ||
      (charId === 'yuna_pixel' && slotKey === 'night');

    const primaryExpression: EmotionAlias = angryInfo
      ? 'angry'
      : jealousyPct >= 45
        ? 'sad'
        : aff >= 75
          ? 'happy'
          : 'neutral';

    const sprites: VnStageSprite[] = dualWithYuna
      ? [
          {
            characterId: 'kaede_lit',
            expression: this.progress.angryCharacters?.kaede_lit ? 'angry' : 'neutral',
            position: 'left',
          },
          {
            characterId: 'yuna_pixel',
            expression: this.progress.angryCharacters?.yuna_pixel ? 'angry' : 'happy',
            position: 'right',
          },
        ]
      : [{ characterId: char.id, expression: primaryExpression, position: 'right' }];

    const giftChoices: VnBranchChoice[] = ROMANCE_GIFTS.filter(
      (g) => (this.progress.giftsInventory[g.id] ?? 0) > 0
    ).map((g) => {
      const isFav = char.favoriteGift === g.id;
      return {
        id: `gift_${g.id}`,
        label: `BERI ${g.name.toUpperCase()} (x${this.progress.giftsInventory[g.id]})${isFav ? ' ★' : ''}`,
        giftId: g.id,
        targetCharId: char.id,
        nextNodeId: `route_${char.id}_after_gift`,
      };
    });

    const apologyCost = angryInfo ? 25 + angryInfo.severity * 10 : 30;
    const reconciliationChoices: VnBranchChoice[] =
      angryInfo || jealousyPct >= 25
        ? [
            {
              id: 'apology_gift_choice',
              label: `HADIAH MAAF (-¢${apologyCost})`,
              highlighted: true,
              targetCharId: char.id,
              actionType: 'apology_gift',
              nextNodeId: `route_${char.id}_reconcile`,
            },
            {
              id: 'peace_date_choice',
              label: 'KENCAN DAMAI (-18⚡ · -¢45)',
              highlighted: true,
              targetCharId: char.id,
              actionType: 'peace_date',
              nextNodeId: `route_${char.id}_reconcile`,
            },
          ]
        : [];

    const aliasReaction =
      activeAlias === 'stealth_operative'
        ? slotKey === 'night'
          ? 'Hoodie hitammu pas sekali untuk menyelinap malam ini—tapi hati-hati kalau terlihat pengawas.'
          : 'Kenapa kamu pakai jaket serba gelap di jam terang begini? Orang-orang mulai melirik curiga!'
        : activeAlias === 'formal_rep'
          ? charId === 'kaede_lit' || charId === 'rina_romance'
            ? 'Setelan resmimu kelihatan berwibawa—cocok saat berhadapan dengan Dewan Kampus.'
            : 'Wah, rapi sekali hari ini! Lagi ada rapat dewan atau penyamaran?'
          : charId === 'nadia_cafe' || charId === 'yuna_pixel'
            ? 'Gaya santaimu bikin suasana di sini langsung terasa akrab.'
            : '';

    const characterLoreOpener: Record<RomanceCharacterId, string> = {
      yuna_pixel:
        slotKey === 'morning'
          ? 'Kurir tadi meninggalkan paket tanpa pengirim di depan kamar. Ada peta sayap timur yang dicoret tinta merah—kamu lihat sendiri kemarin malam?'
          : `Aku dengar suara langkah di koridor asrama lewat tengah malam. ${slot.activity}, tapi perasaanku bilang kita sedang diawasi.`,
      kaede_lit:
        `Dalam The Brothers Karamazov, rahasia selalu menemukan celahnya sendiri. ${slot.activity} — dan aku baru saja menemukan catatan lama Dewan Pengawas di antara rak sastra.`,
      rina_romance:
        `Lihat hasil jepretan gelap ini: ada lensa asing terpasang di sudut ruang klub yang tidak pernah masuk inventaris resmi! (${slot.activity})`,
      nadia_cafe:
        `Tamu berjas abu-abu itu datang lagi tadi malam dan membayar tunai untuk ruang belakang. Kopi pesananku masih hangat, {playerName}, mau dengar detailnya?`,
      kaito_music:
        `Mikrofon atap menangkap sinyal radio terenkripsi tepat jam 11 malam. Nada statiknya selalu berulang sebelum lampu observatorium dipadamkan.`,
    };

    const openerText = angryInfo
      ? `Jangan mendekat dulu, {playerName}... Aku masih marah soal "${angryInfo.reason}". Kalau serius ingin berbaikan, buktikan sekarang!`
      : jealousyPct >= 55
        ? `Belakangan ini banyak gosip kedekatanmu di kampus, {playerName}... Jujur saja, aku jadi cemburu (${jealousyPct}%).`
        : `${characterLoreOpener[charId]}${aliasReaction ? ` [${aliasReaction}]` : ''}`;

    const riskyLabelByChar: Record<RomanceCharacterId, string> = {
      yuna_pixel: 'CURIGA & TUDUH YUNA MENYEMBUNYIKAN PAKET (-6%)',
      kaede_lit: 'DESAK & PAKSA BUKA BRANKAS MANUSKRIP (-6%)',
      rina_romance: 'TUDUH RINA MEMASANG KAMERA ILEGAL (-7%)',
      nadia_cafe: 'GERTAK & INTEROGASI TAMU KAFE (-6%)',
      kaito_music: 'ABAIKAN & RAMPAS REKAMAN SINYAL (-6%)',
    };

    const warmLabelByChar: Record<RomanceCharacterId, string> = {
      yuna_pixel: 'BAHAS PETA RAHASIA BERSAMA (+9%)',
      kaede_lit: 'DISKUSI KARAMAZOV & ARSIP (+9%)',
      rina_romance: 'ANALISIS LENSA & SUDUT KAMERA (+9%)',
      nadia_cafe: 'BANTU SHIFT & TUKAR INFO KAFE (+9%)',
      kaito_music: 'JAMMING AKORD & LACAK FREKUENSI (+9%)',
    };

    const clueChoice: VnBranchChoice[] =
      hasCharClue && caseLink
        ? [
            {
              id: `clue_link_${char.id}`,
              label: `★ TAJUK PETUNJUK: ${caseLink.codename.toUpperCase()} (+12%)`,
              highlighted: true,
              affectionDelta: 12,
              targetCharId: char.id,
              unlockSecretRouteId: `secret_${caseLink.clueId}`,
              nextNodeId: `route_${char.id}_clue_secret`,
            },
          ]
        : [];

    const choices: VnBranchChoice[] = [
      ...reconciliationChoices,
      ...clueChoice,
      {
        id: 'sweet_talk',
        label: angryInfo ? 'COBA BUJUK HANGAT (+9%)' : warmLabelByChar[charId],
        highlighted: !angryInfo && clueChoice.length === 0,
        affectionDelta: 9,
        targetCharId: char.id,
        nextNodeId: `route_${char.id}_talk`,
      },
      {
        id: 'tease_surprise',
        label: 'GODAIN / KEJUTAN SPONTAN (+5%)',
        affectionDelta: 5,
        targetCharId: char.id,
        nextNodeId: `route_${char.id}_surprised`,
      },
      {
        id: 'high_risk_confront',
        label: riskyLabelByChar[charId],
        affectionDelta: -6,
        targetCharId: char.id,
        isRiskyOption: true,
        nextNodeId: `route_${char.id}_risky`,
      },
      {
        id: 'chat_quiz',
        label: 'KUIS OBROLAN',
        launchMiniGame: { mode: 'chat_quiz', charId: char.id },
      },
      {
        id: 'cafe_memory',
        label: 'MEMORI KAFE',
        launchMiniGame: { mode: 'cafe_memory', charId: char.id },
      },
      ...giftChoices.slice(0, 2),
      ...(aff >= 100
        ? [
            {
              id: 'unlock_ending',
              label: '★ BUKA ENDING CG',
              highlighted: true,
              targetCharId: char.id,
              actionType: 'trigger_ending' as const,
            },
          ]
        : []),
    ];

    const rootId = `route_${char.id}_root`;
    const nodes: Record<string, VnDialogueNode> = {
      [rootId]: {
        id: rootId,
        speakerId: char.id,
        speakerName: char.name,
        roomId: effectiveRoom,
        sprites,
        text: openerText,
        textColor: angryInfo ? 'amber' : charId === 'kaede_lit' ? 'cyan' : 'white',
        choices,
      },
      [`route_${char.id}_talk`]: {
        id: `route_${char.id}_talk`,
        speakerId: char.id,
        speakerName: char.name,
        roomId: effectiveRoom,
        sprites: sprites.map((s) => ({ ...s, expression: angryInfo ? 'neutral' : 'happy' })),
        text: `Obrolan mendalam bersamamu membuatku merasa tidak sendirian menghadapi tekanan kampus, {playerName}. (${
          caseLink?.motive ?? 'Ikatan kepercayaan meningkat.'
        })`,
        nextNodeId: `route_${char.id}_followup`,
      },
      [`route_${char.id}_followup`]: {
        id: `route_${char.id}_followup`,
        speakerId: char.id,
        speakerName: char.name,
        roomId: effectiveRoom,
        sprites: sprites.map((s) => ({ ...s, expression: 'senyum' })),
        text: `Catatan untukmu, {playerName}: bila ingin menyelidiki ${
          caseLink?.targetRoomLabel ?? 'ruang malam'
        }, pakai penyamaran yang tepat dan perhatikan pantulan cahaya kamera.`,
      },
      [`route_${char.id}_clue_secret`]: {
        id: `route_${char.id}_clue_secret`,
        speakerId: char.id,
        speakerName: char.name,
        roomId: effectiveRoom,
        sprites: sprites.map((s) => ({ ...s, expression: 'surprised' })),
        text: `Jadi kamu sudah menemukan bukti ${caseLink?.codename ?? 'rahasia'}?! ${
          caseLink?.connectionToMystery ?? ''
        } Rahasia ini kupercayakan sepenuhnya padamu, {playerName}!`,
        textColor: 'cyan',
      },
      [`route_${char.id}_surprised`]: {
        id: `route_${char.id}_surprised`,
        speakerId: char.id,
        speakerName: char.name,
        roomId: effectiveRoom,
        sprites: sprites.map((s) => ({ ...s, expression: 'surprised' })),
        text: `Eh?! Kamu serius baru saja bilang begitu, {playerName}? Di tengah situasi tegang ini kamu masih sempat bercanda!`,
      },
      [`route_${char.id}_risky`]: {
        id: `route_${char.id}_risky`,
        speakerId: char.id,
        speakerName: char.name,
        roomId: effectiveRoom,
        sprites: sprites.map((s) => ({ ...s, expression: 'angry' })),
        text: `Beraninya kamu menuduhku seperti itu, {playerName}?! Kalau terus memaksakan cara keras, gosip miring tentangmu akan langsung menyebar ke Campus Gazette!`,
        textColor: 'amber',
      },
      [`route_${char.id}_after_gift`]: {
        id: `route_${char.id}_after_gift`,
        speakerId: char.id,
        speakerName: char.name,
        roomId: effectiveRoom,
        sprites: sprites.map((s) => ({ ...s, expression: 'happy' })),
        text: `Terima kasih atas hadiahnya, {playerName}! Aku akan menyimpannya baik-baik.`,
      },
      [`route_${char.id}_reconcile`]: {
        id: `route_${char.id}_reconcile`,
        speakerId: char.id,
        speakerName: char.name,
        roomId: effectiveRoom,
        sprites: sprites.map((s) => ({ ...s, expression: 'happy' })),
        text: `Baiklah, {playerName}... aku menghargai usahamu untuk berbaikan. Jangan ulangi kesalahan itu lagi ya.`,
      },
    };

    return { rootId, choices, nodes };
  }

  public startCharacterRoute(
    charId: RomanceCharacterId,
    slotKey: TimeSlotKey,
    roomId?: string
  ): void {
    const built = this.buildStandardRouteGraph(charId, slotKey, roomId);
    if (!built) return;
    this.dialogueGraph = built.nodes;
    this.activeNodeId = built.rootId;
    this.emit();
  }

  public advanceOrClose(): void {
    if (!this.activeNodeId) return;
    const node = this.dialogueGraph[this.activeNodeId];
    if (!node) {
      this.activeNodeId = null;
      this.emit();
      return;
    }
    if (node.choices && node.choices.length > 0) {
      return;
    }
    if (node.nextNodeId && this.dialogueGraph[node.nextNodeId]) {
      this.activeNodeId = node.nextNodeId;
    } else {
      this.activeNodeId = null;
    }
    this.emit();
  }

  public closeDialogue(): void {
    this.activeNodeId = null;
    this.emit();
  }

  public selectChoice(
    choiceId: string,
    slotKey: TimeSlotKey,
    activeRoomId: string,
    opts?: { forcedTimeout?: boolean }
  ): void {
    if (!this.activeNodeId) return;
    const node = this.dialogueGraph[this.activeNodeId];
    const choice = node?.choices?.find((c) => c.id === choiceId);
    if (!choice) return;

    if (!opts?.forcedTimeout && isChoiceLockedByRisk(choice, node.choices ?? [], this.progress)) {
      this.callbacks.onToast?.(
        'Opsi Aman Terkunci',
        `Ketegangan tinggi mengunci opsi menenangkan (${this.progress.safeChoiceLockRemaining} giliran tersisa).`,
        'warning'
      );
      return;
    }

    const emitChoiceLog = (
      riskLevel: 'safe' | 'risky' | 'timeout',
      affectionDelta: number,
      suspicionDelta: number
    ) => {
      const charId = choice.targetCharId ?? node.speakerId ?? 'system';
      const chName =
        ROMANCE_CHARACTERS.find((c) => c.id === charId)?.name ??
        node.speakerName ??
        'Narasi';
      this.callbacks.onChoiceLogged?.({
        nodeId: node.id,
        choiceId: choice.id,
        choiceLabel: choice.label,
        charId,
        speakerName: chName,
        roomId: node.roomId ?? activeRoomId,
        riskLevel,
        affectionDelta,
        suspicionDelta,
      });
    };

    if (choice.actionType === 'confirm_name_yes') {
      this.setPlayerName(this.progress.playerName || 'Nita', true);
      emitChoiceLog('safe', 0, 0);
    } else if (choice.actionType === 'confirm_name_no') {
      return;
    } else if (choice.actionType === 'open_gift_shop') {
      emitChoiceLog('safe', 0, 0);
      this.activeNodeId = null;
      this.callbacks.onOpenGiftShop?.();
      this.emit();
      return;
    } else if (choice.actionType === 'rest_next_day') {
      emitChoiceLog('safe', 0, 0);
      this.activeNodeId = null;
      this.callbacks.onRestNextDay?.();
      this.emit();
      return;
    } else if (choice.actionType === 'trigger_ending' && choice.targetCharId) {
      emitChoiceLog('safe', 0, 0);
      const ch = ROMANCE_CHARACTERS.find((c) => c.id === choice.targetCharId);
      this.activeNodeId = null;
      if (ch) this.callbacks.onTriggerEnding?.(ch);
      this.emit();
      return;
    } else if (choice.actionType === 'apology_gift' && choice.targetCharId) {
      const res = applyApologyGift(this.progress, choice.targetCharId);
      if (!res.ok) {
        this.callbacks.onToast?.('Hadiah Maaf Gagal', res.message, 'warning');
        this.emit();
        return;
      }
      this.progress = res.nextProgress;
      saveRomanceProgressDao(this.progress);
      const chDef = ROMANCE_CHARACTERS.find((c) => c.id === choice.targetCharId);
      this.lastChoiceFeedback = {
        charId: choice.targetCharId,
        charName: chDef?.name ?? choice.targetCharId,
        delta: 10,
        emotion: 'happy',
        timestamp: Date.now(),
      };
      emitChoiceLog('safe', 10, 0);
      this.callbacks.onToast?.('Rekonsiliasi Berhasil', res.message, 'success');
      if (choice.nextNodeId && this.dialogueGraph[choice.nextNodeId]) {
        this.activeNodeId = choice.nextNodeId;
      } else {
        this.activeNodeId = null;
      }
      this.emit();
      return;
    } else if (choice.actionType === 'peace_date' && choice.targetCharId) {
      const res = applyPeaceDate(this.progress, choice.targetCharId);
      if (!res.ok) {
        this.callbacks.onToast?.('Kencan Damai Gagal', res.message, 'warning');
        this.emit();
        return;
      }
      this.progress = res.nextProgress;
      saveRomanceProgressDao(this.progress);
      const chDef = ROMANCE_CHARACTERS.find((c) => c.id === choice.targetCharId);
      this.lastChoiceFeedback = {
        charId: choice.targetCharId,
        charName: chDef?.name ?? choice.targetCharId,
        delta: 16,
        emotion: 'happy',
        timestamp: Date.now(),
      };
      emitChoiceLog('safe', 16, 0);
      this.callbacks.onToast?.('Kencan Damai Berhasil', res.message, 'success');
      if (choice.nextNodeId && this.dialogueGraph[choice.nextNodeId]) {
        this.activeNodeId = choice.nextNodeId;
      } else {
        this.activeNodeId = null;
      }
      this.emit();
      return;
    } else if (
      choice.actionType === 'resolve_consequence_pay' ||
      choice.actionType === 'resolve_consequence_alibi' ||
      choice.actionType === 'resolve_consequence_bail'
    ) {
      const method =
        choice.actionType === 'resolve_consequence_pay'
          ? 'pay_debt'
          : choice.actionType === 'resolve_consequence_alibi'
            ? 'alibi_scrub'
            : 'bail_recovery';
      const res = resolveConsequencePenalty(this.progress, method);
      this.progress = res.nextProgress;
      saveRomanceProgressDao(this.progress);
      if (res.ok) {
        emitChoiceLog('safe', 0, -10);
      }
      this.callbacks.onToast?.(
        res.ok ? 'Pemulihan Darurat Berhasil' : 'Pemulihan Belum Cukup',
        res.message,
        res.ok ? 'success' : 'warning'
      );
      if (res.ok && choice.nextNodeId && this.dialogueGraph[choice.nextNodeId]) {
        this.activeNodeId = choice.nextNodeId;
      } else if (res.ok) {
        this.activeNodeId = null;
      }
      this.emit();
      return;
    } else if (choice.actionType === 'complete_mystery_climax') {
      const evaluated = evaluateMysteryArcProgress({
        ...this.progress,
        allowanceCoins: this.progress.allowanceCoins + 150,
        campusReputation: Math.min(100, this.progress.campusReputation + 15),
        mysteryArc: {
          ...(this.progress.mysteryArc ?? {
            currentChapter: 4,
            cluesFound: [],
            climaxUnlocked: true,
            resolvedEnding: null,
          }),
          currentChapter: 4,
          climaxUnlocked: true,
          resolvedEnding: `Konspirasi Pengawas Kampus terbongkar oleh ${this.progress.playerName}!`,
        },
      }).nextProgress;
      this.progress = evaluated;
      saveRomanceProgressDao(this.progress);
      emitChoiceLog('safe', 15, 0);
      this.callbacks.onToast?.(
        'Klimaks Misteri Kampus Selesai!',
        'Semua kamera ilegal di Menara Observatorium disegel (+¢150 & +15 Reputasi).',
        'success'
      );
      this.activeNodeId = choice.nextNodeId && this.dialogueGraph[choice.nextNodeId] ? choice.nextNodeId : null;
      this.emit();
      return;
    } else if (choice.actionType === 'complete_prologue') {
      this.progress = {
        ...this.progress,
        prologueCompleted: true,
      };
      saveRomanceProgressDao(this.progress);
      emitChoiceLog('safe', 0, 0);
      this.activeNodeId =
        choice.nextNodeId && this.dialogueGraph[choice.nextNodeId] ? choice.nextNodeId : null;
      this.callbacks.onToast?.(
        'Prolog Selesai · Penyelidikan Dimulai',
        'Cek Banner Tujuan di pojok layar atau buka Peta Kasus di Ponsel.',
        'success'
      );
      this.emit();
      return;
    } else if (choice.actionType === 'close_scene') {
      emitChoiceLog('safe', 0, 0);
      this.activeNodeId = null;
      this.emit();
      return;
    }

    if (choice.unlockSecretRouteId && choice.targetCharId) {
      this.updateRelationshipAffinity(choice.targetCharId, this.progress.affectionMap[choice.targetCharId] ?? 0, {
        note: `Membuka rute rahasia ${choice.unlockSecretRouteId}`,
        secretRouteId: choice.unlockSecretRouteId,
      });
    }

    if (choice.giftId && choice.targetCharId) {
      this.giveGift(choice.targetCharId, choice.giftId, slotKey, activeRoomId);
      emitChoiceLog('safe', this.lastChoiceFeedback?.delta ?? 15, 0);
    } else if ((typeof choice.affectionDelta === 'number' || choice.isRiskyOption || opts?.forcedTimeout) && choice.targetCharId) {
      const esc = applyDialogueRiskEscalation(
        choice.targetCharId,
        choice.label,
        choice.affectionDelta ?? 0,
        this.progress,
        { isRiskyOption: choice.isRiskyOption, forcedTimeout: opts?.forcedTimeout }
      );
      this.progress = esc.nextProgress;

      if (esc.riskAlert) {
        this.callbacks.onToast?.('Risiko Dialog & Persona', esc.riskAlert, 'warning');
      } else if (esc.safeLockNotice) {
        this.callbacks.onToast?.('Ketegangan Meningkat', esc.safeLockNotice, 'warning');
      }

      if (esc.fxType) {
        this.callbacks.onRiskFxTriggered?.(esc.fxType);
      }

      this.adjustAffection(
        choice.targetCharId,
        esc.effectiveDelta,
        slotKey,
        activeRoomId,
        choice.label,
        undefined,
        true
      );

      emitChoiceLog(
        opts?.forcedTimeout ? 'timeout' : esc.isRisky || isRiskyDialogueOption(choice) ? 'risky' : 'safe',
        esc.effectiveDelta,
        esc.suspicionDelta
      );

      if (esc.isRisky || esc.fxType || esc.effectiveDelta < 0) {
        this.callbacks.onRiskFxTriggered?.(esc.fxType ?? 'tense_shutter');
        const chName =
          ROMANCE_CHARACTERS.find((c) => c.id === choice.targetCharId)?.name ??
          choice.targetCharId;
        this.progress = pushCampusGazetteEntry(this.progress, {
          category: 'blunder',
          headline: `KETEGANGAN SOSIAL: Adu Argumen dengan ${chName}`,
          summary: `Mahasiswa mendengar perdebatan berisiko tinggi: "${choice.label}".`,
          impactLabel: `Suspicion +${esc.suspicionDelta}% · Cemburu +${esc.jealousyDelta}%`,
        });
        saveRomanceProgressDao(this.progress);
      } else if (choice.unlockSecretRouteId) {
        const chName =
          ROMANCE_CHARACTERS.find((c) => c.id === choice.targetCharId)?.name ??
          choice.targetCharId;
        this.progress = pushCampusGazetteEntry(this.progress, {
          category: 'romance',
          headline: `SEKUTU KASUS BARU: ${chName} Berbagi Rahasia Investigasi`,
          summary: `Pendekatan petunjuk rahasia mempererat kepercayaan ${chName} terhadap penyelidikanmu.`,
          impactLabel: 'Afeksi +12% · CaseMap Terhubung',
        });
        saveRomanceProgressDao(this.progress);
      }

      const threshCheck = checkDialogueRiskThresholds(this.progress);
      if (threshCheck.alertMessage) {
        this.progress = threshCheck.nextProgress;
        saveRomanceProgressDao(this.progress);
        this.callbacks.onToast?.('DARURAT KAMPUS', threshCheck.alertMessage, 'warning');
      }
    } else {
      if (!isRiskyDialogueOption(choice) && (this.progress.safeChoiceLockRemaining ?? 0) > 0) {
        this.progress = decrementSafeChoiceLock(this.progress);
        saveRomanceProgressDao(this.progress);
      }
      emitChoiceLog(
        opts?.forcedTimeout ? 'timeout' : isRiskyDialogueOption(choice) ? 'risky' : 'safe',
        choice.affectionDelta ?? 0,
        0
      );
    }

    if (choice.launchMiniGame) {
      this.activeNodeId = null;
      this.emit();
      this.callbacks.onLaunchMiniGame?.(choice.launchMiniGame.mode, choice.launchMiniGame.charId);
      return;
    }

    if (choice.nextNodeId && this.dialogueGraph[choice.nextNodeId]) {
      this.activeNodeId = choice.nextNodeId;
    } else {
      this.activeNodeId = null;
    }
    this.emit();
  }

  public setActiveAliasId(aliasId: AliasIdentityId): void {
    this.progress = {
      ...this.progress,
      activeAliasId: aliasId,
    };
    saveRomanceProgressDao(this.progress);
    this.emit();
  }

  public triggerStressTimeoutChoice(slotKey: TimeSlotKey, activeRoomId: string): void {
    if (!this.activeNodeId) return;
    const node = this.dialogueGraph[this.activeNodeId];
    if (!node?.choices || node.choices.length === 0) return;

    const riskyChoice =
      node.choices.find((c) => isRiskyDialogueOption(c)) ??
      node.choices[node.choices.length - 1];

    this.callbacks.onToast?.(
      'Waktu Stress Habis!',
      `Tekanan mental memaksa pilihan berisiko: "${riskyChoice.label}"`,
      'warning'
    );
    this.callbacks.onRiskFxTriggered?.('tense_shutter');
    this.selectChoice(riskyChoice.id, slotKey, activeRoomId, { forcedTimeout: true });
  }

  protected recordInteraction(
    characterId: RomanceCharacterId,
    slotKey: TimeSlotKey,
    actionLabel: string,
    affectionDelta: number,
    resultingAffection: number,
    journalMeta?: {
      entryType?: InteractionHistoryEntry['entryType'];
      dialoguePrompt?: string;
      choiceLabel?: string;
      roomId?: string;
      branchFlag?: string;
    }
  ): void {
    const charDef = ROMANCE_CHARACTERS.find((c) => c.id === characterId);
    const entry: InteractionHistoryEntry = {
      id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      dayCount: this.progress.dayCount,
      dayLabel: this.getDayLabel(),
      slotKey,
      characterId,
      characterName: charDef?.name ?? characterId,
      actionLabel,
      affectionDelta,
      resultingAffection,
      timestamp: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
      ...journalMeta,
    };
    this.progress = {
      ...this.progress,
      interactionHistory: [entry, ...this.progress.interactionHistory].slice(0, 60),
    };
  }

  protected updateRelationshipAffinity(
    charId: RomanceCharacterId,
    nextAffection: number,
    opts?: { note?: string; isGift?: boolean; secretRouteId?: string }
  ): void {
    const baseMap =
      this.progress.relationshipAffinity ?? createDefaultRelationshipAffinity(this.progress.affectionMap);
    const existing = baseMap[charId] ?? {
      intimacyTier: computeAffinityTier(nextAffection),
      memoryNotes: [],
      unlockedSecretRoutes: [],
      totalInteractions: 0,
      giftCount: 0,
    };
    const nextNotes = opts?.note
      ? [opts.note, ...existing.memoryNotes.filter((n) => n !== opts.note)].slice(0, 8)
      : existing.memoryNotes;
    const nextSecrets = opts?.secretRouteId
      ? Array.from(new Set([...existing.unlockedSecretRoutes, opts.secretRouteId])).slice(0, 6)
      : existing.unlockedSecretRoutes;

    this.progress = {
      ...this.progress,
      relationshipAffinity: {
        ...baseMap,
        [charId]: {
          intimacyTier: computeAffinityTier(nextAffection),
          memoryNotes: nextNotes,
          unlockedSecretRoutes: nextSecrets,
          totalInteractions: existing.totalInteractions + (opts?.secretRouteId ? 0 : 1),
          giftCount: existing.giftCount + (opts?.isGift ? 1 : 0),
        },
      },
    };
  }

  public adjustAffection(
    charId: RomanceCharacterId,
    delta: number,
    slotKey: TimeSlotKey,
    activeRoomId: string,
    actionLabel = 'Dialog Percabangan',
    journalMeta?: {
      entryType?: InteractionHistoryEntry['entryType'];
      dialoguePrompt?: string;
      choiceLabel?: string;
      roomId?: string;
      branchFlag?: string;
    },
    skipRiskStatBump = false
  ): number {
    const prev = this.progress.affectionMap[charId] ?? 0;
    const alias = this.progress.activeAliasId ?? 'casual_student';
    let aliasBonus = 0;
    if (delta > 0) {
      if (alias === 'casual_student' && (activeRoomId === 'campus_cafe' || activeRoomId === 'campus_park' || activeRoomId === 'campus_dorm')) {
        aliasBonus = 2;
      } else if (alias === 'formal_rep' && (charId === 'kaede_lit' || charId === 'rina_romance' || activeRoomId === 'campus_library')) {
        aliasBonus = 3;
      } else if (alias === 'stealth_operative' && slotKey !== 'night') {
        aliasBonus = -2;
      }
    }
    const effectiveDelta = delta + aliasBonus;
    const nextVal = Math.max(0, Math.min(100, prev + effectiveDelta));
    const charDef = ROMANCE_CHARACTERS.find((c) => c.id === charId);
    const inferredEmotion: EmotionKey =
      delta >= 8
        ? 'happy'
        : delta > 0
          ? 'surprised'
          : delta <= -4
            ? 'angry'
            : delta < 0
              ? 'sad'
              : 'neutral';
    this.lastChoiceFeedback = {
      charId,
      charName: charDef?.name ?? charId,
      delta,
      emotion: normalizeEmotionKey(inferredEmotion),
      timestamp: Date.now(),
    };
    this.progress = {
      ...this.progress,
      affectionMap: { ...this.progress.affectionMap, [charId]: nextVal },
    };
    this.updateRelationshipAffinity(charId, nextVal, {
      note: delta !== 0 ? `${actionLabel} (${delta >= 0 ? `+${delta}` : delta}% pada Hari #${this.progress.dayCount})` : undefined,
    });
    if (delta > 0) {
      const jealRes = evaluateJealousyAndGossip(this.progress, charId);
      this.progress = jealRes.nextProgress;
      if (jealRes.gossipAlert) {
        this.callbacks.onToast?.('Gosip & Kecemburuan Kampus', jealRes.gossipAlert, 'warning');
      }
    } else if (delta < 0) {
      const curAngry = this.progress.angryCharacters ?? {};
      const nextAngry = {
        ...curAngry,
        [charId]: {
          charId,
          reason: 'Jawaban dialog menyinggung atau kurang peka',
          triggeredDay: this.progress.dayCount,
          apologyGiftNeeded: 'sakura_bouquet',
        },
      };
      const nextExposure = skipRiskStatBump
        ? this.progress.exposureRate ?? 0
        : Math.min(100, (this.progress.exposureRate ?? 0) + 8);
      const nextJealousy = { ...(this.progress.jealousyMap ?? {}) };
      if (!skipRiskStatBump) {
        nextJealousy[charId] = Math.min(100, (nextJealousy[charId] ?? 0) + 25);
      }
      this.progress = {
        ...this.progress,
        angryCharacters: nextAngry,
        exposureRate: nextExposure,
        jealousyMap: nextJealousy,
      };
      this.callbacks.onToast?.(
        'Kecurigaan & Tersinggung',
        `${charDef?.name ?? charId} tersinggung oleh pilihan katamu! Kecurigaan kampus meningkat (${delta}%).`,
        'warning'
      );
    }
    this.recordInteraction(charId, slotKey, actionLabel, delta, nextVal, {
      entryType: 'dialogue_choice',
      roomId: activeRoomId,
      ...journalMeta,
    });
    saveRomanceProgressDao(this.progress);
    this.evaluateAffectionEvents(slotKey, activeRoomId);
    this.emit();
    return nextVal;
  }

  public giveGift(
    charId: RomanceCharacterId,
    giftId: RomanceGiftId,
    slotKey: TimeSlotKey,
    activeRoomId: string
  ): { isFav: boolean; nextAff: number } {
    const charDef = ROMANCE_CHARACTERS.find((c) => c.id === charId);
    const giftDef = ROMANCE_GIFTS.find((g) => g.id === giftId);
    if (!charDef || !giftDef) return { isFav: false, nextAff: 0 };
    if ((this.progress.giftsInventory[giftId] ?? 0) <= 0) {
      this.callbacks.onToast?.('Stok Kosong', `Beli ${giftDef.name} di Toko Hadiah.`, 'warning');
      return { isFav: false, nextAff: this.progress.affectionMap[charId] ?? 0 };
    }

    const isFav = charDef.favoriteGift === giftId;
    const gain = isFav ? 25 : 12;
    const nextAff = Math.min(100, (this.progress.affectionMap[charId] ?? 0) + gain);
    const nextQuests = this.progress.completedDateQuests.includes('rq_gift')
      ? this.progress.completedDateQuests
      : [...this.progress.completedDateQuests, 'rq_gift'];

    this.progress = {
      ...this.progress,
      stamina: Math.max(0, this.progress.stamina - 5),
      affectionMap: { ...this.progress.affectionMap, [charId]: nextAff },
      giftsInventory: {
        ...this.progress.giftsInventory,
        [giftId]: this.progress.giftsInventory[giftId] - 1,
      },
      completedDateQuests: nextQuests,
    };
    this.lastChoiceFeedback = {
      charId,
      charName: charDef.name,
      delta: gain,
      emotion: 'happy',
      timestamp: Date.now(),
    };
    this.updateRelationshipAffinity(charId, nextAff, {
      isGift: true,
      note: `Memberikan ${giftDef.name}${isFav ? ' (Favorit!)' : ''} pada Hari #${this.progress.dayCount}.`,
    });
    const jealRes = evaluateJealousyAndGossip(this.progress, charId);
    this.progress = jealRes.nextProgress;
    this.recordInteraction(
      charId,
      slotKey,
      `Hadiah: ${giftDef.name}${isFav ? ' (Favorit)' : ''}`,
      gain,
      nextAff,
      {
        entryType: 'gift',
        choiceLabel: `Berikan ${giftDef.name}`,
        roomId: activeRoomId,
      }
    );
    saveRomanceProgressDao(this.progress);
    this.callbacks.onToast?.(
      isFav ? `Hadiah Favorit ${charDef.name}!` : `Hadiah untuk ${charDef.name}`,
      `${giftDef.name} diterima (${isFav ? '+25%' : '+12%'} Afeksi · Total ${nextAff}%).`,
      'success'
    );
    if (jealRes.gossipAlert) {
      this.callbacks.onToast?.('Gosip & Kecemburuan Kampus', jealRes.gossipAlert, 'warning');
    }
    this.evaluateAffectionEvents(slotKey, activeRoomId);
    this.emit();
    return { isFav, nextAff };
  }

  public applyMiniGameResult(
    result: MiniGameResult,
    slotKey: TimeSlotKey,
    activeRoomId: string
  ): RomanceProgressDao {
    const prevAff = this.progress.affectionMap[result.characterId] ?? 0;
    const nextAff = Math.min(100, prevAff + result.affectionGain);
    const nextQuests =
      result.passed && !this.progress.completedDateQuests.includes('rq_date')
        ? [...this.progress.completedDateQuests, 'rq_date']
        : this.progress.completedDateQuests;

    this.progress = {
      ...this.progress,
      stamina: Math.max(0, this.progress.stamina - result.staminaSpent),
      allowanceCoins: this.progress.allowanceCoins + result.coinsEarned,
      affectionMap: { ...this.progress.affectionMap, [result.characterId]: nextAff },
      completedDateQuests: nextQuests,
    };
    this.updateRelationshipAffinity(result.characterId, nextAff, {
      note: `${result.mode === 'cafe_memory' ? 'Cafe Memory' : 'Chat Quiz'} (${result.passed ? 'Menang' : 'Selesai'}) pada Hari #${this.progress.dayCount}.`,
    });
    const jealRes = result.affectionGain > 0
      ? evaluateJealousyAndGossip(this.progress, result.characterId)
      : { nextProgress: this.progress, gossipAlert: null };
    this.progress = jealRes.nextProgress;
    this.recordInteraction(
      result.characterId,
      slotKey,
      result.mode === 'cafe_memory' ? 'Mini-Game: Cafe Memory' : 'Mini-Game: Chat Quiz',
      result.affectionGain,
      nextAff,
      {
        entryType: 'minigame',
        choiceLabel: result.summaryText,
        roomId: activeRoomId,
      }
    );
    saveRomanceProgressDao(this.progress);
    this.callbacks.onToast?.(
      result.mode === 'cafe_memory' ? 'Cafe Memory Selesai' : 'Chat Quiz Selesai',
      result.summaryText,
      result.passed ? 'success' : 'info'
    );
    if (jealRes.gossipAlert) {
      this.callbacks.onToast?.('Gosip & Kecemburuan Kampus', jealRes.gossipAlert, 'warning');
    }
    this.evaluateAffectionEvents(slotKey, activeRoomId);
    this.emit();
    return this.getProgress();
  }

  /**
   * Checks whether any character meets an Affection Event threshold during the 24h campus cycle.
   */
  public evaluateAffectionEvents(slotKey: TimeSlotKey, activeRoomId?: string): AffectionEventDef | null {
    for (const evt of AFFECTION_EVENTS) {
      if (this.progress.unlockedAffectionEvents.includes(evt.id)) continue;
      const aff = this.progress.affectionMap[evt.characterId] ?? 0;
      const timeMatches = evt.slotKey === slotKey || evt.roomId === activeRoomId;
      if (aff >= evt.threshold && timeMatches) {
        this.progress = {
          ...this.progress,
          allowanceCoins: this.progress.allowanceCoins + evt.coinReward,
          unlockedAffectionEvents: [...this.progress.unlockedAffectionEvents, evt.id],
          completedDateQuests: this.progress.completedDateQuests.includes('rq_photo')
            ? this.progress.completedDateQuests
            : [...this.progress.completedDateQuests, 'rq_photo'],
        };
        this.lastTriggeredEvent = evt;
        saveRomanceProgressDao(this.progress);

        // Build playable VN dialogue scene for the triggered Affection Event
        if (evt.lines[0] && !this.activeNodeId) {
          this.buildEventScene(evt);
        }

        this.callbacks.onAffectionEventTriggered?.(evt);
        this.callbacks.onToast?.(evt.title, `Event Afeksi terbuka! (+¢${evt.coinReward})`, 'success');
        this.emit();
        return evt;
      }
    }
    return null;
  }

  public replayAffectionEvent(eventId: string): boolean {
    const evt = AFFECTION_EVENTS.find((e) => e.id === eventId);
    if (!evt) return false;
    this.buildEventScene(evt);
    this.emit();
    return true;
  }

  protected buildEventScene(evt: AffectionEventDef): void {
    const firstLine = evt.lines[0];
    if (!firstLine) return;
    const graph: Record<string, VnDialogueNode> = {};
    evt.lines.forEach((ln, idx) => {
      const id = idx === 0 ? `${evt.id}_0` : `${evt.id}_${idx}`;
      graph[id] = {
        ...ln,
        id,
        roomId: evt.roomId,
        nextNodeId: idx + 1 < evt.lines.length ? `${evt.id}_${idx + 1}` : undefined,
      };
    });
    if (evt.id === 'evt_kaede_50_afternoon') {
      graph.evt_kaede_50_recall = {
        id: 'evt_kaede_50_recall',
        speakerId: 'kaede_lit',
        speakerName: 'Kaede',
        roomId: evt.roomId,
        sprites: [
          { characterId: 'kaede_lit', expression: 'happy', position: 'left' },
          { characterId: 'yuna_pixel', expression: 'surprised', position: 'right' },
        ],
        text: 'Luar biasa, {playerName}! Banyak yang cuma pura-pura tahu, tapi kamu benar-benar mengingatnya.',
      };
      graph.evt_kaede_50_lie = {
        id: 'evt_kaede_50_lie',
        speakerId: 'yuna_pixel',
        speakerName: 'Yuna',
        roomId: evt.roomId,
        sprites: [
          { characterId: 'kaede_lit', expression: 'sad', position: 'left' },
          { characterId: 'yuna_pixel', expression: 'surprised', position: 'right' },
        ],
        text: 'Haha, Kaede langsung tahu kalau kamu menebak! Yuk tebus dengan bermain Cafe Memory nanti.',
      };
    }
    this.dialogueGraph = graph;
    this.activeNodeId = `${evt.id}_0`;
  }

  public exportBranchingSaveJson(): string {
    return JSON.stringify(
      {
        format: 'flame_pixel_vn_branch_save_v2',
        exportedAt: new Date().toISOString(),
        progress: this.getProgress(),
      },
      null,
      2
    );
  }

  public importBranchingSaveJson(rawText: string): { ok: boolean; error?: string } {
    try {
      const parsed = JSON.parse(rawText) as { progress?: Partial<RomanceProgressDao> } & Partial<RomanceProgressDao>;
      const candidate = parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : parsed;
      if (!candidate || typeof candidate !== 'object' || !candidate.affectionMap) {
        return { ok: false, error: 'Struktur JSON Save tidak memiliki data afeksi yang valid.' };
      }
      const normalized = normalizeRomanceProgressDao(candidate);
      this.progress = normalized;
      saveRomanceProgressDao(normalized);
      this.callbacks.onToast?.(
        'Save Cerita Dimuat',
        `Progres ${normalized.playerName} (Hari #${normalized.dayCount}) berhasil diimpor.`,
        'success'
      );
      this.emit();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Berkas JSON tidak dapat dibaca atau format rusak.' };
    }
  }

  public startConsequenceScene(type: EmergencyPenaltyType, reasonDetail?: string): void {
    const speakerId: RomanceCharacterId =
      type === 'rent_overdue' ? 'yuna_pixel' : type === 'heat_raid' ? 'rina_romance' : 'kaede_lit';
    const speakerName =
      type === 'rent_overdue' ? 'Yuna' : type === 'heat_raid' ? 'Rina' : 'Kaede';
    const roomId = type === 'rent_overdue' ? 'campus_dorm' : type === 'heat_raid' ? 'campus_park' : 'campus_library';
    const headline =
      type === 'rent_overdue'
        ? `Pemilik asrama menyegel akses sayap atas & toko karena sewa melewati tenggat! ${reasonDetail ?? ''}`
        : type === 'heat_raid'
          ? `HEAT MENCAPAI 100%! Dewan keamanan kampus memeriksa kamera dan membekukan portal CampusTube sementara! ${reasonDetail ?? ''}`
          : `Kamu tertangkap patroli saat menyusup malam! Koin denda disita dan akses ruangan dikunci sementara. ${reasonDetail ?? ''}`;

    this.dialogueGraph = {
      conseq_root: {
        id: 'conseq_root',
        speakerId,
        speakerName,
        roomId,
        sprites: [{ characterId: speakerId, expression: 'surprised', position: 'right' }],
        text: `{playerName}, situasi darurat! ${headline}`,
        textColor: 'amber',
        choices: [
          {
            id: 'conseq_pay',
            label: type === 'rent_overdue' ? `LUNASI SEWA (¢${this.progress.rentState.rentAmount})` : 'BAYAR DENDA PEMULIHAN (¢35)',
            highlighted: true,
            actionType: 'resolve_consequence_pay',
            nextNodeId: 'conseq_recovered',
          },
          {
            id: 'conseq_alibi',
            label: 'SUSUN ALIBI PEMULIHAN (-18⚡ Stamina)',
            actionType: 'resolve_consequence_alibi',
            nextNodeId: 'conseq_recovered',
          },
          {
            id: 'conseq_bail',
            label: 'SURAT PERNYATAAN (-15⚡ Stamina)',
            actionType: 'resolve_consequence_bail',
            nextNodeId: 'conseq_recovered',
          },
          {
            id: 'conseq_later',
            label: 'SELESAIKAN NANTI LEWAT PONSEL',
            actionType: 'close_scene',
          },
        ],
      },
      conseq_recovered: {
        id: 'conseq_recovered',
        speakerId,
        speakerName,
        roomId,
        sprites: [{ characterId: speakerId, expression: 'happy', position: 'right' }],
        text: 'Syukurlah, {playerName}! Segel akses sudah dicabut. Pastikan jaga Heat dan tenggat sewa ke depannya ya.',
      },
    };
    this.activeNodeId = 'conseq_root';
    this.emit();
  }

  public startMysteryChapterScene(chapter: 1 | 2 | 3 | 4): void {
    const chDef = MYSTERY_CHAPTERS.find((c) => c.chapter === chapter) ?? MYSTERY_CHAPTERS[0];
    if (chapter === 4) {
      const ally =
        ROMANCE_CHARACTERS.find((c) => (this.progress.affectionMap[c.id] ?? 0) >= 55) ??
        ROMANCE_CHARACTERS[0];
      this.dialogueGraph = {
        climax_1: {
          id: 'climax_1',
          speakerId: ally.id,
          speakerName: ally.name,
          roomId: 'campus_observatory',
          sprites: [
            { characterId: ally.id, expression: 'surprised', position: 'left' },
            { characterId: 'kaito_music', expression: 'neutral', position: 'right' },
          ],
          text: `{playerName}, semua ${this.progress.mysteryArc?.cluesFound.length ?? 0} bukti foto dan catatan harian mengarah ke pemancar rahasia di Menara Observatorium!`,
          textColor: 'cyan',
          nextNodeId: 'climax_2',
        },
        climax_2: {
          id: 'climax_2',
          speakerId: ally.id,
          speakerName: ally.name,
          roomId: 'campus_observatory',
          sprites: [{ characterId: ally.id, expression: 'happy', position: 'center' }],
          text: 'Dengan kepercayaan penuh di antara kita, saatnya membongkar jaringan pengawas gelap kampus dan mempublikasikan kebenaran di CampusTube!',
          choices: [
            {
              id: 'climax_finish',
              label: '★ PUBLIKASIKAN BUKTI & TUTUP MISTERI KAMPUS (+¢150)',
              highlighted: true,
              actionType: 'complete_mystery_climax',
              nextNodeId: 'climax_done',
            },
            {
              id: 'climax_wait',
              label: 'TUNDA DULU',
              actionType: 'close_scene',
            },
          ],
        },
        climax_done: {
          id: 'climax_done',
          speakerId: ally.id,
          speakerName: ally.name,
          roomId: 'campus_observatory',
          sprites: [{ characterId: ally.id, expression: 'happy', position: 'center' }],
          text: 'Kita berhasil, {playerName}! Dewan kampus membekukan pengawas gelap itu, dan namamu kini menjadi legenda fotografer kebenaran kampus.',
        },
      };
      this.activeNodeId = 'climax_1';
      this.emit();
      return;
    }

    const speakerMap: Record<number, RomanceCharacterId> = {
      1: 'yuna_pixel',
      2: 'rina_romance',
      3: 'kaede_lit',
    };
    const sid = speakerMap[chapter] ?? 'yuna_pixel';
    const sChar = ROMANCE_CHARACTERS.find((c) => c.id === sid) ?? ROMANCE_CHARACTERS[0];
    this.dialogueGraph = {
      [`myst_${chapter}`]: {
        id: `myst_${chapter}`,
        speakerId: sChar.id,
        speakerName: sChar.name,
        roomId: chapter === 1 ? 'campus_dorm' : chapter === 2 ? 'campus_park' : 'campus_library',
        sprites: [{ characterId: sChar.id, expression: 'surprised', position: 'right' }],
        text: `${chDef.title} — ${chDef.summary} (Petunjuk terkumpul: ${this.progress.mysteryArc?.cluesFound.length ?? 1}/${chDef.requiredClues}).`,
        textColor: 'cyan',
        choices: [
          {
            id: 'myst_ack',
            label: 'CATAT DI JURNAL MISTERI',
            highlighted: true,
            actionType: 'close_scene',
          },
        ],
      },
    };
    this.activeNodeId = `myst_${chapter}`;
    this.emit();
  }

  protected emit(): void {
    const snap = this.getSnapshot();
    this.callbacks.onSnapshot?.(snap);
    this.snapshotListeners.forEach((fn) => fn(snap));
  }
}
