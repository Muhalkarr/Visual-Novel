import {
  DailySupplyId,
  RomanceProgressDao,
  StudentStats,
} from '../types/studioGameSchema';
import { getEffectiveStudentStats } from './RecLifeCycleManager';

export type CombatPhase = 'PLAYER_TURN' | 'ENEMY_TURN' | 'VICTORY' | 'DEFEAT' | 'ESCAPED';
export type ActivityMode = 'jogging' | 'patroli';

export interface JoggingRouteDef {
  id: string;
  activityType: ActivityMode;
  name: string;
  slotHint: string;
  staminaCost: number;
  dexGain: number;
  intGain: number;
  encounterChancePct: number;
  baseCoinReward: number;
  description: string;
}

export interface CombatEnemyTemplate {
  id: string;
  name: string;
  roleTitle: string;
  maxHp: number;
  baseAtk: number;
  speedRating: number;
  weaknessStat: keyof StudentStats;
  rewardCoins: number;
  rewardReputation: number;
  rewardStat: keyof StudentStats;
  rewardStatGain: number;
  accentColor: string;
  moves: Array<{ label: string; multiplier: number }>;
}

export interface TurnOrderEvaluation {
  playerInitiative: number;
  enemyInitiative: number;
  firstActor: 'player' | 'enemy';
  bonusTacticalTurn: boolean;
  reason: string;
}

export interface TurnCombatSession {
  activityType: ActivityMode;
  routeName: string;
  phase: CombatPhase;
  turnNumber: number;
  turnOrder: TurnOrderEvaluation;
  playerHp: number;
  playerMaxHp: number;
  playerFocus: number;
  guardActive: boolean;
  enemy: CombatEnemyTemplate & {
    hp: number;
    stunnedTurns: number;
    atkDebuffTurns: number;
    nextMoveIdx: number;
  };
  logs: string[];
  lastPlayerDelta?: string;
  lastEnemyDelta?: string;
}

export const JOGGING_ROUTES: JoggingRouteDef[] = [
  {
    id: 'park_sakura_loop',
    activityType: 'jogging',
    name: 'Jogging Putaran Taman Sakura',
    slotHint: 'Pagi / Sore',
    staminaCost: 14,
    dexGain: 3,
    intGain: 1,
    encounterChancePct: 55,
    baseCoinReward: 22,
    description: 'Jalur santai mengelilingi taman kampus. Sering bertemu rival fotografer & anjing patroli.',
  },
  {
    id: 'dorm_night_sprint',
    activityType: 'jogging',
    name: 'Sprint Malam Asrama Barat',
    slotHint: 'Senja / Malam',
    staminaCost: 18,
    dexGain: 4,
    intGain: 1,
    encounterChancePct: 75,
    baseCoinReward: 34,
    description: 'Rute memutari asrama putri & kos barat. Berpeluang menghadapi preman lorong & satpam ketat.',
  },
  {
    id: 'observatory_hill_run',
    activityType: 'jogging',
    name: 'Tanjakan Bukit Observatorium',
    slotHint: 'Semua Waktu',
    staminaCost: 22,
    dexGain: 5,
    intGain: 2,
    encounterChancePct: 85,
    baseCoinReward: 46,
    description: 'Tanjakan curam melatih kelincahan & stamina maksimal untuk misi pembobolan kamar malam.',
  },
  {
    id: 'patrol_dorm_corridor',
    activityType: 'patroli',
    name: 'Patroli Koridor Asrama Malam',
    slotHint: 'Malam',
    staminaCost: 16,
    dexGain: 2,
    intGain: 4,
    encounterChancePct: 82,
    baseCoinReward: 38,
    description: 'Menyusuri titik buta koridor untuk memetakan saingan fotografer & melatih taktik Intelligence.',
  },
  {
    id: 'patrol_library_roof',
    activityType: 'patroli',
    name: 'Patroli Perpustakaan & Atap',
    slotHint: 'Senja / Malam',
    staminaCost: 20,
    dexGain: 3,
    intGain: 5,
    encounterChancePct: 90,
    baseCoinReward: 52,
    description: 'Pengintaian taktis rute sastra & loteng yang hampir pasti memicu duel melawan Rival CampusTube.',
  },
];

export const COMBAT_ENEMY_POOL: CombatEnemyTemplate[] = [
  {
    id: 'rival_paparazzi',
    name: 'Rival Fotografer Nekat',
    roleTitle: 'Pemburu Scoop CampusTube',
    maxHp: 68,
    baseAtk: 13,
    speedRating: 38,
    weaknessStat: 'intelligence',
    rewardCoins: 42,
    rewardReputation: 4,
    rewardStat: 'intelligence',
    rewardStatGain: 3,
    accentColor: '#f59e0b',
    moves: [
      { label: 'Dorongan Tripod', multiplier: 1.0 },
      { label: 'Sorot Flash Balik', multiplier: 1.25 },
      { label: 'Rebutan Memori SD', multiplier: 0.9 },
    ],
  },
  {
    id: 'dorm_delinquent',
    name: 'Preman Lorong Kos',
    roleTitle: 'Penjaga Liar Sayap Barat',
    maxHp: 82,
    baseAtk: 16,
    speedRating: 34,
    weaknessStat: 'dexterity',
    rewardCoins: 54,
    rewardReputation: 5,
    rewardStat: 'dexterity',
    rewardStatGain: 3,
    accentColor: '#fb7185',
    moves: [
      { label: 'Pukulan Peringatan', multiplier: 1.0 },
      { label: 'Tendangan Keras', multiplier: 1.3 },
      { label: 'Intimidasi Jarak Dekat', multiplier: 0.85 },
    ],
  },
  {
    id: 'guard_dog',
    name: 'Anjing Patroli Kampus',
    roleTitle: 'Penjaga Taman Malam',
    maxHp: 60,
    baseAtk: 14,
    speedRating: 45,
    weaknessStat: 'charm',
    rewardCoins: 36,
    rewardReputation: 3,
    rewardStat: 'charm',
    rewardStatGain: 3,
    accentColor: '#38bdf8',
    moves: [
      { label: 'Terkaman Cepat', multiplier: 1.1 },
      { label: 'Gonggongan Mengagetkan', multiplier: 0.85 },
      { label: 'Kejaran Lincah', multiplier: 1.25 },
    ],
  },
  {
    id: 'strict_night_guard',
    name: 'Satpam Patroli Ketat',
    roleTitle: 'Keamanan Jam Malam Asrama',
    maxHp: 94,
    baseAtk: 17,
    speedRating: 42,
    weaknessStat: 'charm',
    rewardCoins: 64,
    rewardReputation: 6,
    rewardStat: 'charm',
    rewardStatGain: 4,
    accentColor: '#a78bfa',
    moves: [
      { label: 'Sorotan Senter Tajam', multiplier: 0.95 },
      { label: 'Tangkapan Tongkat Jaga', multiplier: 1.25 },
      { label: 'Peringatan Jam Malam', multiplier: 1.1 },
    ],
  },
];

export function computeCombatInitiative(
  effStats: StudentStats,
  enemy: CombatEnemyTemplate
): TurnOrderEvaluation {
  const playerInitiative = Math.round(effStats.dexterity * 1.45 + effStats.intelligence * 0.95);
  const enemyInitiative = enemy.speedRating;
  const diff = playerInitiative - enemyInitiative;
  const firstActor = diff >= 0 ? 'player' : 'enemy';
  const bonusTacticalTurn = diff >= 14;

  return {
    playerInitiative,
    enemyInitiative,
    firstActor,
    bonusTacticalTurn,
    reason:
      firstActor === 'player'
        ? bonusTacticalTurn
          ? `DEX+INT unggul jauh (${playerInitiative} vs ${enemyInitiative}) -> Giliran Pertama + Focus Taktis!`
          : `DEX+INT lebih cepat (${playerInitiative} vs ${enemyInitiative}) -> Kamu Menyerang Duluan`
        : `Rival lebih sigap (${enemyInitiative} vs ${playerInitiative}) -> Lawan Membuka Serangan!`,
  };
}

export function createTurnCombatSession(
  progress: RomanceProgressDao,
  routeName: string,
  forcedEnemyId?: string,
  activityType: ActivityMode = 'jogging'
): TurnCombatSession {
  const eff = getEffectiveStudentStats(progress);
  const playerMaxHp = 80 + Math.round(eff.dexterity * 0.6 + eff.intelligence * 0.25);
  const template =
    COMBAT_ENEMY_POOL.find((e) => e.id === forcedEnemyId) ??
    COMBAT_ENEMY_POOL[Math.floor(Math.random() * COMBAT_ENEMY_POOL.length)];
  const turnOrder = computeCombatInitiative(eff, template);
  const startingFocus = turnOrder.bonusTacticalTurn ? 55 : 40;

  return {
    activityType,
    routeName,
    phase: turnOrder.firstActor === 'player' ? 'PLAYER_TURN' : 'ENEMY_TURN',
    turnNumber: 1,
    turnOrder,
    playerHp: playerMaxHp,
    playerMaxHp,
    playerFocus: startingFocus,
    guardActive: false,
    enemy: {
      ...template,
      hp: template.maxHp,
      stunnedTurns: 0,
      atkDebuffTurns: 0,
      nextMoveIdx: 0,
    },
    logs: [
      `${template.name} (${template.roleTitle}) menghadang saat ${routeName}!`,
      turnOrder.reason,
      `Kelemahan lawan: ${template.weaknessStat.toUpperCase()}.`,
    ],
  };
}

export function getEnemyNextIntent(session: TurnCombatSession): {
  label: string;
  estimatedDamage: number;
  isStunned: boolean;
} {
  if (session.enemy.stunnedTurns > 0) {
    return {
      label: 'Silau / Terkejut (Lewati Giliran)',
      estimatedDamage: 0,
      isStunned: true,
    };
  }
  const move = session.enemy.moves[session.enemy.nextMoveIdx % session.enemy.moves.length];
  const debuffMult = session.enemy.atkDebuffTurns > 0 ? 0.65 : 1.0;
  return {
    label: move.label,
    estimatedDamage: Math.max(4, Math.round(session.enemy.baseAtk * move.multiplier * debuffMult)),
    isStunned: false,
  };
}

export type PlayerCombatAction =
  | { type: 'quick_strike' }
  | { type: 'dslr_flash' }
  | { type: 'charm_negotiate' }
  | { type: 'guard_focus' }
  | { type: 'use_supply'; supplyId: DailySupplyId }
  | { type: 'retreat' };

export function resolvePlayerCombatAction(
  session: TurnCombatSession,
  progress: RomanceProgressDao,
  action: PlayerCombatAction
): {
  nextSession: TurnCombatSession;
  nextProgress: RomanceProgressDao;
  ok: boolean;
  errorMsg?: string;
} {
  if (session.phase !== 'PLAYER_TURN') {
    return { nextSession: session, nextProgress: progress, ok: false };
  }

  const eff = getEffectiveStudentStats(progress);
  let nextProgress = progress;
  let enemyHp = session.enemy.hp;
  let playerHp = session.playerHp;
  let playerFocus = session.playerFocus;
  let guardActive = false;
  let stunnedTurns = session.enemy.stunnedTurns;
  let atkDebuffTurns = session.enemy.atkDebuffTurns;
  let logMsg = '';
  let deltaTag = '';

  if (action.type === 'retreat') {
    return {
      nextSession: {
        ...session,
        phase: 'ESCAPED',
        logs: [`Kamu mengambil jalan pintas dan kabur aman dari ${session.enemy.name}.`, ...session.logs].slice(0, 6),
      },
      nextProgress,
      ok: true,
    };
  }

  if (action.type === 'quick_strike') {
    const weakMult = session.enemy.weaknessStat === 'dexterity' ? 1.45 : 1.0;
    const dmg = Math.round((14 + eff.dexterity * 0.34) * weakMult);
    enemyHp = Math.max(0, enemyHp - dmg);
    playerFocus = Math.min(100, playerFocus + 18);
    deltaTag = `-${dmg} HP`;
    logMsg = `Serangan Cepat mengenai ${session.enemy.name} (${dmg} DMG${weakMult > 1 ? ' · KELEMAHAN!' : ''}). Focus +18.`;
  } else if (action.type === 'dslr_flash') {
    if (progress.cameraGear.currentBattery < 8) {
      return {
        nextSession: session,
        nextProgress: progress,
        ok: false,
        errorMsg: 'Baterai kamera DSLR di bawah 8%! Gunakan aksi lain atau isi dengan Powerbank.',
      };
    }
    if (playerFocus < 20) {
      return {
        nextSession: session,
        nextProgress: progress,
        ok: false,
        errorMsg: 'Butuh minimal 20 Focus untuk memicu Kilatan Flash DSLR.',
      };
    }
    const weakMult = session.enemy.weaknessStat === 'intelligence' ? 1.5 : 1.0;
    const dmg = Math.round((16 + eff.intelligence * 0.38 + progress.cameraGear.lensLevel * 4) * weakMult);
    enemyHp = Math.max(0, enemyHp - dmg);
    playerFocus = Math.max(0, playerFocus - 20);
    stunnedTurns = Math.max(stunnedTurns, 1);
    nextProgress = {
      ...progress,
      cameraGear: {
        ...progress.cameraGear,
        currentBattery: Math.max(0, progress.cameraGear.currentBattery - 8),
      },
    };
    deltaTag = `-${dmg} HP · SILAU`;
    logMsg = `Kilatan Flash DSLR menyilaukan lawan (${dmg} DMG & Stun 1 giliran)! Baterai -8%.`;
  } else if (action.type === 'charm_negotiate') {
    const weakMult = session.enemy.weaknessStat === 'charm' ? 1.5 : 1.0;
    const dmg = Math.round((11 + eff.charm * 0.36) * weakMult);
    enemyHp = Math.max(0, enemyHp - dmg);
    atkDebuffTurns = 2;
    playerFocus = Math.min(100, playerFocus + 12);
    deltaTag = `-${dmg} Tekad · ATK Turun`;
    logMsg = `Negosiasi persuasif mematahkan fokus ${session.enemy.name} (${dmg} DMG, Serangan lawan turun 35% selama 2 giliran).`;
  } else if (action.type === 'guard_focus') {
    guardActive = true;
    playerFocus = Math.min(100, playerFocus + 28);
    const healHp = 8;
    playerHp = Math.min(session.playerMaxHp, playerHp + healHp);
    deltaTag = `BERTAHAN · +${healHp} HP`;
    logMsg = `Kamu memasang kuda-kuda bertahan (-65% DMG masuk), pulih +${healHp} HP & +28 Focus.`;
  } else if (action.type === 'use_supply') {
    const qty = progress.dailySuppliesInventory[action.supplyId] ?? 0;
    if (qty <= 0) {
      return {
        nextSession: session,
        nextProgress: progress,
        ok: false,
        errorMsg: 'Stok bekal tersebut sedang kosong di ransel.',
      };
    }
    const nextInv = {
      ...progress.dailySuppliesInventory,
      [action.supplyId]: qty - 1,
    };
    if (action.supplyId === 'battery_pack') {
      const nextBat = Math.min(100 + (progress.cameraGear.batteryLevel - 1) * 35, progress.cameraGear.currentBattery + 55);
      nextProgress = {
        ...progress,
        dailySuppliesInventory: nextInv,
        cameraGear: { ...progress.cameraGear, currentBattery: nextBat },
      };
      deltaTag = 'Baterai +55%';
      logMsg = 'Menggunakan Baterai Cadangan DSLR: baterai terisi +55% untuk Flash Kombat!';
    } else if (action.supplyId === 'stealth_charm') {
      atkDebuffTurns = 2;
      playerFocus = Math.min(100, playerFocus + 30);
      nextProgress = {
        ...progress,
        dailySuppliesInventory: nextInv,
      };
      deltaTag = 'Focus +30 · ATK Turun';
      logMsg = 'Jimat Peredam diaktifkan: lawan ragu-ragu (-35% ATK 2 giliran) & +30 Focus!';
    } else {
      const hpRestore = action.supplyId === 'gourmet_bento' ? 42 : 24;
      const stamRestore = action.supplyId === 'energy_drink' ? 35 : 22;
      playerHp = Math.min(session.playerMaxHp, playerHp + hpRestore);
      nextProgress = {
        ...progress,
        stamina: Math.min(100, progress.stamina + stamRestore),
        dailySuppliesInventory: nextInv,
      };
      deltaTag = `+${hpRestore} HP · +${stamRestore}⚡`;
      logMsg = `Konsumsi bekal di tengah arena: +${hpRestore} HP & +${stamRestore}⚡ Stamina.`;
    }
  }

  if (enemyHp <= 0) {
    const wonProgress: RomanceProgressDao = {
      ...nextProgress,
      allowanceCoins: nextProgress.allowanceCoins + session.enemy.rewardCoins,
      campusReputation: Math.min(100, nextProgress.campusReputation + session.enemy.rewardReputation),
      skillPoints: nextProgress.skillPoints + 1,
      studentStats: {
        ...nextProgress.studentStats,
        [session.enemy.rewardStat]: Math.min(
          100,
          nextProgress.studentStats[session.enemy.rewardStat] + session.enemy.rewardStatGain
        ),
      },
    };
    return {
      nextSession: {
        ...session,
        phase: 'VICTORY',
        playerHp,
        playerFocus,
        guardActive,
        enemy: {
          ...session.enemy,
          hp: 0,
          stunnedTurns,
          atkDebuffTurns,
        },
        lastPlayerDelta: deltaTag,
        logs: [
          `MENANG! ${session.enemy.name} mundur! +¢${session.enemy.rewardCoins}, +${session.enemy.rewardStatGain} ${session.enemy.rewardStat.toUpperCase()}, +${session.enemy.rewardReputation} Reputasi & +1 SP.`,
          logMsg,
          ...session.logs,
        ].slice(0, 6),
      },
      nextProgress: wonProgress,
      ok: true,
    };
  }

  return {
    nextSession: {
      ...session,
      phase: 'ENEMY_TURN',
      playerHp,
      playerFocus,
      guardActive,
      enemy: {
        ...session.enemy,
        hp: enemyHp,
        stunnedTurns,
        atkDebuffTurns,
      },
      lastPlayerDelta: deltaTag,
      logs: [logMsg, ...session.logs].slice(0, 6),
    },
    nextProgress,
    ok: true,
  };
}

export function resolveEnemyCombatTurn(
  session: TurnCombatSession
): TurnCombatSession {
  if (session.phase !== 'ENEMY_TURN') return session;

  const intent = getEnemyNextIntent(session);
  if (intent.isStunned) {
    return {
      ...session,
      phase: 'PLAYER_TURN',
      turnNumber: session.turnNumber + 1,
      guardActive: false,
      enemy: {
        ...session.enemy,
        stunnedTurns: Math.max(0, session.enemy.stunnedTurns - 1),
        atkDebuffTurns: Math.max(0, session.enemy.atkDebuffTurns - 1),
        nextMoveIdx: (session.enemy.nextMoveIdx + 1) % session.enemy.moves.length,
      },
      lastEnemyDelta: 'STUNNED',
      logs: [
        `${session.enemy.name} masih silau terkena flash kamera dan melewatkan gilirannya!`,
        ...session.logs,
      ].slice(0, 6),
    };
  }

  const dmgAfterGuard = session.guardActive
    ? Math.max(2, Math.round(intent.estimatedDamage * 0.35))
    : intent.estimatedDamage;
  const nextHp = Math.max(0, session.playerHp - dmgAfterGuard);
  const nextPhase: CombatPhase = nextHp <= 0 ? 'DEFEAT' : 'PLAYER_TURN';

  return {
    ...session,
    phase: nextPhase,
    turnNumber: session.turnNumber + 1,
    playerHp: nextHp,
    guardActive: false,
    enemy: {
      ...session.enemy,
      atkDebuffTurns: Math.max(0, session.enemy.atkDebuffTurns - 1),
      nextMoveIdx: (session.enemy.nextMoveIdx + 1) % session.enemy.moves.length,
    },
    lastEnemyDelta: `-${dmgAfterGuard} HP`,
    logs: [
      nextHp <= 0
        ? `${session.enemy.name} melancarkan ${intent.label} (${dmgAfterGuard} DMG). Kamu kelelahan dan harus kembali ke kos!`
        : `${session.enemy.name} memakai ${intent.label} (${dmgAfterGuard} DMG${session.guardActive ? ' · tertahan Guard!' : ''}).`,
      ...session.logs,
    ].slice(0, 6),
  };
}
