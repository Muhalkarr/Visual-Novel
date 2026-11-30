import {
  NIGHT_RUMORS_CATALOG,
  NightRumorDef,
  RomanceProgressDao,
} from '../types/studioGameSchema';
import { getEffectiveStudentStats } from './RecLifeCycleManager';
import { TimeSlotKey } from './VisualNovelRelationshipEngine';

export interface NightRumorProbabilityBreakdown {
  isNightTime: boolean;
  basePct: number;
  charmBonusPct: number;
  intelligenceBonusPct: number;
  totalProbabilityPct: number;
}

export interface NightRumorTriggerResult {
  triggered: boolean;
  probability: NightRumorProbabilityBreakdown;
  rumor: NightRumorDef | null;
  openerLine: string;
}

export function calculateNightRumorProbability(
  progress: RomanceProgressDao,
  slotKey: TimeSlotKey
): NightRumorProbabilityBreakdown {
  const eff = getEffectiveStudentStats(progress);
  const isNightTime = slotKey === 'night' || slotKey === 'evening';
  const basePct = slotKey === 'night' ? 30 : slotKey === 'evening' ? 18 : 6;
  const charmBonusPct = Number((eff.charm * 0.72).toFixed(1));
  const intelligenceBonusPct = Number((eff.intelligence * 0.84).toFixed(1));
  const totalProbabilityPct = Math.max(
    8,
    Math.min(94, Math.round(basePct + charmBonusPct + intelligenceBonusPct))
  );

  return {
    isNightTime,
    basePct,
    charmBonusPct,
    intelligenceBonusPct,
    totalProbabilityPct,
  };
}

export function rollNightRumorEvent(
  progress: RomanceProgressDao,
  slotKey: TimeSlotKey,
  roomId: string,
  options?: { forceTrigger?: boolean; preferredRumorId?: string }
): NightRumorTriggerResult {
  const probability = calculateNightRumorProbability(progress, slotKey);
  const roll = Math.random() * 100;
  const triggered = Boolean(options?.forceTrigger) || (probability.isNightTime && roll <= probability.totalProbabilityPct);

  if (!triggered) {
    return {
      triggered: false,
      probability,
      rumor: null,
      openerLine: '',
    };
  }

  const eligible = NIGHT_RUMORS_CATALOG.filter(
    (r) => progress.campusReputation >= r.reputationMin
  );
  const pool = eligible.length > 0 ? eligible : NIGHT_RUMORS_CATALOG;
  const selected =
    (options?.preferredRumorId && pool.find((r) => r.id === options.preferredRumorId)) ||
    pool[Math.floor(Math.random() * pool.length)];

  const roomHint =
    roomId === 'campus_cafe'
      ? 'Di sudut Kafe Senja, dua mahasiswa berbisik pelan sambil melirik kamera.'
      : roomId === 'campus_observatory'
        ? 'Angin malam atap observatorium membawa obrolan rahasia dari lantai bawah.'
        : roomId === 'campus_library'
          ? 'Di balik rak buku malam, ada catatan tertinggal yang menarik perhatianmu.'
          : 'Di koridor kampus malam ini, kabar rahasia baru saja beredar di sekitar asrama.';

  return {
    triggered: true,
    probability,
    rumor: selected,
    openerLine: `${roomHint} ${selected.description}`,
  };
}

export function computeStaminaStakeSuccessPct(
  progress: RomanceProgressDao,
  statFocus: 'charm' | 'intelligence',
  baseChancePct: number
): number {
  const eff = getEffectiveStudentStats(progress);
  const primary = eff[statFocus];
  const secondary = statFocus === 'charm' ? eff.intelligence : eff.charm;
  return Math.max(25, Math.min(96, Math.round(baseChancePct + primary * 0.68 + secondary * 0.25)));
}

export function resolveNightRumorStaminaStake(
  progress: RomanceProgressDao,
  rumorId: string,
  stakeOptionId: string
): {
  ok: boolean;
  succeeded: boolean;
  message: string;
  chancePct: number;
  nextProgress: RomanceProgressDao;
} {
  const rumor = NIGHT_RUMORS_CATALOG.find((r) => r.id === rumorId) ?? NIGHT_RUMORS_CATALOG[0];
  const stake =
    rumor.staminaStakeOptions.find((s) => s.id === stakeOptionId) ??
    rumor.staminaStakeOptions[0];

  if (progress.stamina < stake.staminaCost) {
    return {
      ok: false,
      succeeded: false,
      message: `Stamina tidak cukup: butuh ${stake.staminaCost}⚡ untuk taruhan dialog rumor ini.`,
      chancePct: 0,
      nextProgress: progress,
    };
  }

  const chancePct = computeStaminaStakeSuccessPct(
    progress,
    stake.statFocus,
    stake.baseChancePct
  );
  const succeeded = Math.random() * 100 <= chancePct;

  const afterStamina = Math.max(0, progress.stamina - stake.staminaCost);

  if (succeeded) {
    const nextStatVal = Math.min(100, progress.studentStats[stake.statFocus] + 2);
    const nextProgress: RomanceProgressDao = {
      ...progress,
      stamina: afterStamina,
      allowanceCoins: progress.allowanceCoins + stake.bonusCoins,
      campusReputation: Math.min(100, progress.campusReputation + stake.bonusReputation),
      activeRumorId: rumor.id,
      studentStats: {
        ...progress.studentStats,
        [stake.statFocus]: nextStatVal,
      },
      rumorPatrolOverride: {
        rumorId: rumor.id,
        roomId: rumor.targetRoomId,
        speedMult: rumor.patrolModifier.speedMult,
        blindSpotBonusDeg: rumor.patrolModifier.blindSpotBonusDeg,
        label: rumor.patrolModifier.label,
      },
      branchFlags: {
        ...progress.branchFlags,
        [`rumor_intel_${rumor.id}`]: 'verified',
      },
    };
    return {
      ok: true,
      succeeded: true,
      chancePct,
      message: `${stake.successText} (+¢${stake.bonusCoins}, +${stake.bonusReputation} Reputasi, +2 ${stake.statFocus.toUpperCase()})`,
      nextProgress,
    };
  }

  const nextStatVal = Math.min(100, progress.studentStats[stake.statFocus] + 1);
  const nextProgress: RomanceProgressDao = {
    ...progress,
    stamina: afterStamina,
    activeRumorId: rumor.id,
    studentStats: {
      ...progress.studentStats,
      [stake.statFocus]: nextStatVal,
    },
  };
  return {
    ok: true,
    succeeded: false,
    chancePct,
    message: stake.failText,
    nextProgress,
  };
}
