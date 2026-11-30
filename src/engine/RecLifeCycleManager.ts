import {
  AngryCharacterState,
  CHARACTER_ACCESSORIES,
  CameraGearState,
  CapturedMediaEntry,
  ClipEditFilter,
  ClipEditHookStyle,
  DAILY_SUPPLY_ITEMS,
  DIARY_CLUES_CATALOG,
  DailySupplyId,
  EmergencyPenaltyType,
  HiddenCameraDevice,
  InteractionHistoryEntry,
  MYSTERY_CHAPTERS,
  NIGHT_INFILTRATION_TARGETS,
  NIGHT_RUMORS_CATALOG,
  NightRumorDef,
  OnboardingTier,
  RIVAL_PHOTOGRAPHERS,
  ROMANCE_CHARACTERS,
  RomanceCharacterId,
  RomanceProgressDao,
  STEALTH_SKILL_TREE_NODES,
  StealthSkillTree,
  StudentStats,
  VANTAGE_SPOTS_CATALOG,
  VIP_CONTRACT_TIERS,
  VipContractTierDef,
  VipContractTierId,
  WORKSHOP_UPGRADES_CATALOG,
  WeatherCondition,
  WorkshopUpgradeKey,
  WorkshopUpgradeState,
  computeAffinityTier,
} from '../types/studioGameSchema';

export interface StatLevelUpEvent {
  stat: keyof StudentStats;
  label: string;
  prevLevel: number;
  newLevel: number;
  value: number;
}

export interface DynamicEnvironmentState {
  weather: WeatherCondition;
  blackoutActive: boolean;
  autoWeatherEnabled: boolean;
  blackoutSecondsLeft: number;
  weatherLabel: string;
  noiseMultiplier: number;
  visionMultiplier: number;
  detectionRateMultiplier: number;
  photoScoreMultiplier: number;
  stealthScoreMultiplier: number;
  bonusLabel: string;
}

export interface CampusTubeRankEntry {
  id: string;
  name: string;
  handle: string;
  specialty: string;
  totalViews: number;
  exposureRate: number;
  reputationScore: number;
  compositeScore: number;
  dailyDeltaViews: number;
  isPlayer: boolean;
  accentColor: string;
}

export function getVipTierDef(tierId?: VipContractTierId): VipContractTierDef {
  return VIP_CONTRACT_TIERS.find((t) => t.id === tierId) ?? VIP_CONTRACT_TIERS[0];
}

export function getStatLevel(value: number): number {
  return Math.max(1, Math.floor(value / 10) + 1);
}

export function detectStatLevelUps(
  prevStats: StudentStats,
  nextStats: StudentStats
): StatLevelUpEvent[] {
  const meta: Array<{ key: keyof StudentStats; label: string }> = [
    { key: 'intelligence', label: 'Intelligence' },
    { key: 'dexterity', label: 'Dexterity' },
    { key: 'charm', label: 'Charm' },
  ];
  const ups: StatLevelUpEvent[] = [];
  for (const m of meta) {
    const prevLv = getStatLevel(prevStats[m.key]);
    const nextLv = getStatLevel(nextStats[m.key]);
    if (nextLv > prevLv) {
      ups.push({
        stat: m.key,
        label: m.label,
        prevLevel: prevLv,
        newLevel: nextLv,
        value: nextStats[m.key],
      });
    }
  }
  return ups;
}

export function getEnvironmentModifiers(
  weather: WeatherCondition,
  blackoutActive: boolean
): Pick<
  DynamicEnvironmentState,
  | 'weatherLabel'
  | 'noiseMultiplier'
  | 'visionMultiplier'
  | 'detectionRateMultiplier'
  | 'photoScoreMultiplier'
  | 'stealthScoreMultiplier'
  | 'bonusLabel'
> {
  const baseWeather =
    weather === 'rain'
      ? {
          label: 'Hujan Deras',
          noise: 0.65,
          vision: 0.88,
          detect: 0.9,
          photoMult: 1.25,
          stealthMult: 1.2,
          bonusText: 'Bonus Hujan: +25% Skor Foto · +20% Poin Stealth',
        }
      : weather === 'fog'
        ? {
            label: 'Kabut Tebal',
            noise: 0.92,
            vision: 0.68,
            detect: 0.78,
            photoMult: 1.3,
            stealthMult: 1.25,
            bonusText: 'Bonus Kabut: +30% Skor Foto · +25% Poin Stealth',
          }
        : {
            label: 'Cerah',
            noise: 1.0,
            vision: 1.0,
            detect: 1.0,
            photoMult: 1.0,
            stealthMult: 1.0,
            bonusText: 'Cuaca Cerah · Skor Standar',
          };

  const blackoutVision = blackoutActive ? 0.72 : 1.0;
  const blackoutDetect = blackoutActive ? 0.86 : 1.0;
  const blackoutBonus = blackoutActive ? 0.15 : 0;
  return {
    weatherLabel: blackoutActive ? `${baseWeather.label} · Padam Listrik` : baseWeather.label,
    noiseMultiplier: Number(baseWeather.noise.toFixed(2)),
    visionMultiplier: Number((baseWeather.vision * blackoutVision).toFixed(2)),
    detectionRateMultiplier: Number((baseWeather.detect * blackoutDetect).toFixed(2)),
    photoScoreMultiplier: Number((baseWeather.photoMult + blackoutBonus).toFixed(2)),
    stealthScoreMultiplier: Number((baseWeather.stealthMult + blackoutBonus).toFixed(2)),
    bonusLabel: blackoutActive ? `${baseWeather.bonusText} + 15% Blackout` : baseWeather.bonusText,
  };
}

export function computeSlotWeather(
  dayCount: number,
  slotKey: 'morning' | 'afternoon' | 'evening' | 'night'
): WeatherCondition {
  const slotWeight = slotKey === 'morning' ? 0 : slotKey === 'afternoon' ? 1 : slotKey === 'evening' ? 2 : 3;
  const pattern: WeatherCondition[] = ['clear', 'rain', 'clear', 'fog', 'rain', 'fog', 'clear'];
  return pattern[(Math.max(1, dayCount) * 3 + slotWeight) % pattern.length];
}

export function getActiveRumorDef(progress: RomanceProgressDao): NightRumorDef {
  return (
    NIGHT_RUMORS_CATALOG.find((r) => r.id === progress.activeRumorId) ?? NIGHT_RUMORS_CATALOG[0]
  );
}

export function getCampusTubeLeaderboard(progress: RomanceProgressDao): CampusTubeRankEntry[] {
  const playerExposure = Math.max(0, Math.min(100, progress.exposureRate ?? 18));
  const playerComposite = Math.round(
    progress.totalCampusTubeViews + playerExposure * 45 + progress.campusReputation * 55
  );
  const entries: CampusTubeRankEntry[] = [
    {
      id: 'player_self',
      name: `${progress.playerName} (Kamu)`,
      handle: '@kamu_rec',
      specialty: `Exposure ${playerExposure}% · Rep ${progress.campusReputation} · ${getVipTierDef(progress.rentState.vipTier).name}`,
      totalViews: progress.totalCampusTubeViews,
      exposureRate: playerExposure,
      reputationScore: progress.campusReputation,
      compositeScore: playerComposite,
      dailyDeltaViews: progress.capturedMediaQueue
        .filter((m) => m.uploaded && m.capturedDay === progress.dayCount)
        .reduce((sum, m) => sum + m.estimatedViews, 0),
      isPlayer: true,
      accentColor: '#10b981',
    },
    ...RIVAL_PHOTOGRAPHERS.map((r, i) => {
      const views = progress.rivalDailyScores?.[r.id] ?? r.baseViews;
      const rivalExp = Math.min(98, 28 + i * 16 + Math.round((progress.dayCount - 1) * 3.5));
      const rivalRep = Math.min(99, 34 + i * 18 + Math.round((progress.dayCount - 1) * 2));
      return {
        id: r.id,
        name: r.name,
        handle: r.handle,
        specialty: `${r.specialty} · Exposure ${rivalExp}%`,
        totalViews: views,
        exposureRate: rivalExp,
        reputationScore: rivalRep,
        compositeScore: Math.round(views + rivalExp * 45 + rivalRep * 55),
        dailyDeltaViews: r.dailyGrowth,
        isPlayer: false,
        accentColor: r.accentColor,
      };
    }),
  ];
  return entries.sort((a, b) => b.compositeScore - a.compositeScore);
}

export function applyDailyCampusTubeScoreUpdate(
  progress: RomanceProgressDao
): { nextProgress: RomanceProgressDao; summary: string } {
  const nextRivalScores: Record<string, number> = { ...(progress.rivalDailyScores ?? {}) };
  for (const r of RIVAL_PHOTOGRAPHERS) {
    const prev = nextRivalScores[r.id] ?? r.baseViews;
    const variance = Math.round(r.dailyGrowth * (0.85 + Math.random() * 0.35));
    nextRivalScores[r.id] = prev + variance;
  }

  const uploadedToday = progress.capturedMediaQueue.filter(
    (m) => m.uploaded && m.capturedDay === progress.dayCount
  ).length;
  const nextExposure = Math.max(
    10,
    Math.min(100, (progress.exposureRate ?? 18) + (uploadedToday > 0 ? uploadedToday * 7 : -4))
  );
  const nextHeat = Math.max(0, (progress.alibiHeatRisk ?? 0) - 10);

  return {
    nextProgress: {
      ...progress,
      rivalDailyScores: nextRivalScores,
      exposureRate: nextExposure,
      alibiHeatRisk: nextHeat,
    },
    summary: `Peringkat harian CampusTube diperbarui! Exposure Rate kamu kini ${nextExposure}%.`,
  };
}

export interface CameraEffectiveSpecs {
  maxBattery: number;
  maxMemorySlots: number;
  lensRangePx: number;
  nightVisionLevel: number;
  nightVisionBonusPx: number;
  silentShutterLevel: number;
  maxSafeStealthAngleDeg: number;
  payoutMultiplier: number;
  shotBatteryCost: number;
  shutterSuspicionFactor: number;
}

export interface NightCameraContract {
  id: string;
  title: string;
  roomId: string;
  charName: string;
  locationZone: string;
  lockDifficulty: 1 | 2 | 3;
  targetName: string;
  mediaType: 'photo' | 'video';
  description: string;
  minBatteryRequired: number;
  baseRewardCoins: number;
  estimatedViews: number;
  suspicionRisk: number;
}

export const NIGHT_CAMERA_CONTRACTS: NightCameraContract[] = NIGHT_INFILTRATION_TARGETS.map((t) => ({
  id: `contract_${t.roomId}`,
  title: `Bobol & Rekam ${t.roomName}`,
  roomId: t.roomId,
  charName: t.charName,
  locationZone: t.locationZone,
  lockDifficulty: t.lockDifficulty,
  targetName: `${t.charName} · ${t.secretLabel}`,
  mediaType: t.mediaType,
  description: `Bobol kunci pintu (${'★'.repeat(t.lockDifficulty)}) di ${t.locationZone}, lalu potret/rekam ${t.charName} & ${t.secretLabel} tanpa ketahuan.`,
  minBatteryRequired: 12 + t.lockDifficulty * 4,
  baseRewardCoins: t.baseRewardCoins,
  estimatedViews: t.estimatedViews,
  suspicionRisk: t.suspicionRisk,
}));

export function getCameraEffectiveSpecs(
  gear: CameraGearState,
  skills: StealthSkillTree,
  vipTier?: VipContractTierId,
  workshopUpgrades?: WorkshopUpgradeState
): CameraEffectiveSpecs {
  const vip = getVipTierDef(vipTier);
  const nightVisionLevel = gear.nightVisionLevel ?? 0;
  const silentShutterLevel = gear.silentShutterLevel ?? 0;
  const workshopBatteryLv = workshopUpgrades?.batteryCapacityLv ?? 0;
  const maxBattery = 100 + (gear.batteryLevel - 1) * 35 + workshopBatteryLv * 25;
  const maxMemorySlots = 3 + (gear.memoryLevel - 1) * 2 + vip.extraMemorySlots;
  const nightVisionBonusPx = nightVisionLevel * 30;
  const lensRangePx = 155 + (gear.lensLevel - 1) * 45 + nightVisionBonusPx;
  const payoutMultiplier = 1 + (gear.lensLevel - 1) * 0.3 + nightVisionLevel * 0.1 + vip.campusTubeBonusPct / 100;
  const shotBatteryCost = Math.max(
    2,
    Math.round(12 * (1 - skills.silentShutter * 0.15 - silentShutterLevel * 0.1 - workshopBatteryLv * 0.08))
  );
  const shutterSuspicionFactor = Math.max(
    0.25,
    1 - skills.silentShutter * 0.16 - silentShutterLevel * 0.15
  );
  const maxSafeStealthAngleDeg = Math.min(145, 95 + silentShutterLevel * 12 + nightVisionLevel * 6);

  return {
    maxBattery,
    maxMemorySlots,
    lensRangePx,
    nightVisionLevel,
    nightVisionBonusPx,
    silentShutterLevel,
    maxSafeStealthAngleDeg,
    payoutMultiplier,
    shotBatteryCost,
    shutterSuspicionFactor,
  };
}

export function getEffectiveStudentStats(progress: RomanceProgressDao): StudentStats & {
  suspicionReductionPct: number;
} {
  const base = progress.studentStats;
  const acc = CHARACTER_ACCESSORIES.find((a) => a.id === progress.equippedAccessoryId);
  const bonus = acc?.statBonus ?? {};
  const shadowBonusPct = (progress.stealthSkills?.shadowStep ?? 0) * 14;

  return {
    intelligence: Math.min(100, base.intelligence + (bonus.intelligence ?? 0)),
    dexterity: Math.min(100, base.dexterity + (bonus.dexterity ?? 0)),
    charm: Math.min(100, base.charm + (bonus.charm ?? 0)),
    suspicionReductionPct: Math.min(65, shadowBonusPct + (bonus.suspicionReductionPct ?? 0)),
  };
}

export function getCameraUpgradeCost(
  part: 'lens' | 'battery' | 'memory' | 'nightVision' | 'silentShutter',
  currentLevel: number
): number {
  if (part === 'nightVision') return 85 * (currentLevel + 1);
  if (part === 'silentShutter') return 75 * (currentLevel + 1);
  const base = part === 'lens' ? 75 : part === 'battery' ? 60 : 65;
  return base * currentLevel;
}

export function evaluateDayAdvanceRentState(progress: RomanceProgressDao): RomanceProgressDao {
  const harvested = harvestHiddenCamerasTick(progress, 'night').nextProgress;
  const dailyScored = applyDailyCampusTubeScoreUpdate(harvested).nextProgress;
  const nextDay = dailyScored.dayCount + 1;
  const cleanPenalty = dailyScored.roomCleanliness < 40 ? 12 : 0;
  const cleanNext = Math.max(15, dailyScored.roomCleanliness - 12);
  const nextStamina = Math.max(60, 100 - cleanPenalty);
  const prevRent = dailyScored.rentState;
  const vipDef = getVipTierDef(prevRent.vipTier);

  let overdue = prevRent.overdue;
  let graceDaysLeft = prevRent.graceDaysLeft;
  let dueDayCount = prevRent.dueDayCount;

  if (nextDay > dueDayCount) {
    if (!overdue && vipDef.autoGraceBonus > 0 && graceDaysLeft === 0) {
      dueDayCount += vipDef.autoGraceBonus;
      graceDaysLeft = vipDef.autoGraceBonus;
    } else if (!overdue) {
      overdue = true;
      graceDaysLeft = Math.max(0, prevRent.graceDaysLeft);
    } else if (graceDaysLeft > 0) {
      graceDaysLeft -= 1;
    }
  }

  const weatherPool: WeatherCondition[] = ['clear', 'clear', 'rain', 'fog'];
  const nextWeather = weatherPool[(nextDay + dailyScored.campusReputation) % weatherPool.length];
  const eligibleRumors = NIGHT_RUMORS_CATALOG.filter(
    (r) => dailyScored.campusReputation >= r.reputationMin
  );
  const nextRumor =
    eligibleRumors[nextDay % Math.max(1, eligibleRumors.length)] ?? NIGHT_RUMORS_CATALOG[0];

  const nextOnboardingTier: OnboardingTier =
    nextDay >= 3 ? 3 : nextDay >= 2 ? 2 : Math.max(1, dailyScored.onboardingState?.unlockedTier ?? 1) as OnboardingTier;

  let nextState: RomanceProgressDao = {
    ...dailyScored,
    dayCount: nextDay,
    stamina: nextStamina,
    allowanceCoins: dailyScored.allowanceCoins + 15 + vipDef.dailyCoinBonus,
    roomCleanliness: cleanNext,
    weatherPreference: nextWeather,
    activeRumorId: nextRumor.id,
    rumorPatrolOverride: null,
    partTimeShiftsToday: 0,
    onboardingState: {
      ...(dailyScored.onboardingState ?? { unlockedTier: 1, completedSteps: [], studioUnlockAll: false }),
      unlockedTier: nextOnboardingTier,
    },
    rentState: {
      ...prevRent,
      dueDayCount,
      overdue,
      graceDaysLeft,
    },
  };

  if (overdue && graceDaysLeft === 0 && !nextState.consequenceState?.activePenalty) {
    nextState = applyEmergencyConsequence(nextState, 'rent_overdue').nextProgress;
  }

  return evaluateMysteryArcProgress(nextState).nextProgress;
}

export function applyPayRent(progress: RomanceProgressDao): {
  ok: boolean;
  message: string;
  nextProgress: RomanceProgressDao;
} {
  const rentCost = progress.rentState.rentAmount;
  if (progress.allowanceCoins < rentCost) {
    return {
      ok: false,
      message: `Koin kurang: butuh ¢${rentCost}, saldo saat ini ¢${progress.allowanceCoins}.`,
      nextProgress: progress,
    };
  }

  const nextWeek = progress.rentState.weekNumber + 1;
  const vipDef = getVipTierDef(progress.rentState.vipTier);
  const nextAmount = Math.min(620, vipDef.weeklyRentBase + (nextWeek - 1) * 40);
  return {
    ok: true,
    message: `Sewa Pekan #${progress.rentState.weekNumber} (${vipDef.name}, ¢${rentCost}) lunas! +5 Reputasi Kampus.`,
    nextProgress: {
      ...progress,
      allowanceCoins: progress.allowanceCoins - rentCost,
      campusReputation: Math.min(100, progress.campusReputation + 5),
      rentState: {
        ...progress.rentState,
        weekNumber: nextWeek,
        rentAmount: nextAmount,
        dueDayCount: Math.max(progress.dayCount + 6, progress.rentState.dueDayCount + 7),
        totalPaidCount: progress.rentState.totalPaidCount + 1,
        graceDaysLeft: 0,
        overdue: false,
      },
      branchFlags: {
        ...progress.branchFlags,
        rent_week_paid: String(nextWeek - 1),
      },
    },
  };
}

export function applyUpgradeVipContract(
  progress: RomanceProgressDao,
  targetTierId: VipContractTierId
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const target = getVipTierDef(targetTierId);
  const current = getVipTierDef(progress.rentState.vipTier);
  if (target.id === current.id) {
    return { ok: false, message: `Anda sudah menggunakan kontrak ${target.name}.`, nextProgress: progress };
  }
  if (progress.campusReputation < target.minReputation) {
    return {
      ok: false,
      message: `Butuh Reputasi Kampus ${target.minReputation} untuk kontrak ${target.name} (Saat ini ${progress.campusReputation}).`,
      nextProgress: progress,
    };
  }
  if (progress.allowanceCoins < target.activationCost) {
    return {
      ok: false,
      message: `Biaya aktivasi ${target.name} ¢${target.activationCost}, saldo saat ini ¢${progress.allowanceCoins}.`,
      nextProgress: progress,
    };
  }

  return {
    ok: true,
    message: `Kontrak ditingkatkan ke ${target.name}! Bonus harian kini +¢${target.dailyCoinBonus}/hari.`,
    nextProgress: {
      ...progress,
      allowanceCoins: progress.allowanceCoins - target.activationCost,
      rentState: {
        ...progress.rentState,
        vipTier: target.id,
        rentAmount: Math.max(
          progress.rentState.rentAmount,
          target.weeklyRentBase + (progress.rentState.weekNumber - 1) * 40
        ),
      },
    },
  };
}

export function applyExtendRentGrace(progress: RomanceProgressDao): {
  ok: boolean;
  message: string;
  nextProgress: RomanceProgressDao;
} {
  const penaltyStamina = Math.min(progress.stamina, 20);
  const nextDue = Math.max(progress.dayCount + 2, progress.rentState.dueDayCount + 2);
  return {
    ok: true,
    message: `Tenggat sewa diperpanjang ke Hari #${nextDue} (biaya penalti -${penaltyStamina} Stamina, +¢15 denda tagihan).`,
    nextProgress: {
      ...progress,
      stamina: Math.max(10, progress.stamina - penaltyStamina),
      rentState: {
        ...progress.rentState,
        dueDayCount: nextDue,
        rentAmount: progress.rentState.rentAmount + 15,
        graceDaysLeft: 2,
        overdue: false,
      },
    },
  };
}

export function applyCameraUpgrade(
  progress: RomanceProgressDao,
  part: 'lens' | 'battery' | 'memory' | 'nightVision' | 'silentShutter'
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const currentLevel =
    part === 'lens'
      ? progress.cameraGear.lensLevel
      : part === 'battery'
        ? progress.cameraGear.batteryLevel
        : part === 'memory'
          ? progress.cameraGear.memoryLevel
          : part === 'nightVision'
            ? (progress.cameraGear.nightVisionLevel ?? 0)
            : (progress.cameraGear.silentShutterLevel ?? 0);

  const maxLevel = part === 'nightVision' || part === 'silentShutter' ? 3 : 4;
  if (currentLevel >= maxLevel) {
    return { ok: false, message: `Upgrade sudah mencapai level maksimal (Lv.${maxLevel}).`, nextProgress: progress };
  }

  const cost = getCameraUpgradeCost(part, currentLevel);
  if (progress.allowanceCoins < cost) {
    return {
      ok: false,
      message: `Koin kurang: butuh ¢${cost} untuk upgrade ke Lv.${currentLevel + 1}.`,
      nextProgress: progress,
    };
  }

  const nextGear: CameraGearState = {
    ...progress.cameraGear,
    lensLevel: part === 'lens' ? currentLevel + 1 : progress.cameraGear.lensLevel,
    batteryLevel: part === 'battery' ? currentLevel + 1 : progress.cameraGear.batteryLevel,
    memoryLevel: part === 'memory' ? currentLevel + 1 : progress.cameraGear.memoryLevel,
    nightVisionLevel:
      part === 'nightVision' ? currentLevel + 1 : (progress.cameraGear.nightVisionLevel ?? 0),
    silentShutterLevel:
      part === 'silentShutter' ? currentLevel + 1 : (progress.cameraGear.silentShutterLevel ?? 0),
  };
  if (part === 'battery') {
    nextGear.currentBattery = 100 + (nextGear.batteryLevel - 1) * 35;
  }

  const label =
    part === 'lens'
      ? 'Lensa Optik'
      : part === 'battery'
        ? 'Baterai Lithium'
        : part === 'memory'
          ? 'Kartu Memori'
          : part === 'nightVision'
            ? 'Lensa Night-Vision'
            : 'Peredam Shutter Senyap';
  return {
    ok: true,
    message: `${label} ditingkatkan ke Lv.${currentLevel + 1}!`,
    nextProgress: {
      ...progress,
      allowanceCoins: progress.allowanceCoins - cost,
      cameraGear: nextGear,
    },
  };
}

export function applyStealthSkillUpgrade(
  progress: RomanceProgressDao,
  skillKey: keyof StealthSkillTree
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const node = STEALTH_SKILL_TREE_NODES.find((n) => n.key === skillKey);
  if (!node) return { ok: false, message: 'Skill tidak ditemukan.', nextProgress: progress };

  const curLv = progress.stealthSkills[skillKey] ?? 0;
  if (curLv >= node.maxLevel) {
    return { ok: false, message: `${node.title} sudah Lv.${node.maxLevel} (Maksimal).`, nextProgress: progress };
  }

  const coinCost = node.costCoinsPerLevel * (curLv + 1);
  if (progress.skillPoints < node.costSpPerLevel || progress.allowanceCoins < coinCost) {
    return {
      ok: false,
      message: `Butuh ${node.costSpPerLevel} Skill Point & ¢${coinCost} untuk ${node.title} Lv.${curLv + 1}.`,
      nextProgress: progress,
    };
  }

  return {
    ok: true,
    message: `${node.title} naik ke Lv.${curLv + 1}!`,
    nextProgress: {
      ...progress,
      skillPoints: progress.skillPoints - node.costSpPerLevel,
      allowanceCoins: progress.allowanceCoins - coinCost,
      stealthSkills: {
        ...progress.stealthSkills,
        [skillKey]: curLv + 1,
      },
    },
  };
}

export function calculateMediaUploadPayout(
  entry: CapturedMediaEntry,
  progress: RomanceProgressDao
): { coins: number; views: number; rumorMatched: boolean; viralEditMultiplier: number } {
  const specs = getCameraEffectiveSpecs(
    progress.cameraGear,
    progress.stealthSkills,
    progress.rentState.vipTier
  );
  const stats = getEffectiveStudentStats(progress);
  const charmBonus = 1 + stats.charm * 0.015;
  const stealthMult = entry.stealthBonus ? 1.25 : 1.0;
  const activeRumor = getActiveRumorDef(progress);
  const rumorMatched = activeRumor.targetRoomId === entry.roomId;
  const rumorMult = rumorMatched ? activeRumor.viewMultiplier : 1.0;
  const viralEditMultiplier = entry.viralEditMultiplier ?? 1.0;

  const coins = Math.round(
    entry.baseRewardCoins *
      specs.payoutMultiplier *
      charmBonus *
      stealthMult *
      rumorMult *
      viralEditMultiplier
  );
  const views = Math.round(
    entry.estimatedViews *
      specs.payoutMultiplier *
      charmBonus *
      stealthMult *
      rumorMult *
      viralEditMultiplier
  );
  return { coins, views, rumorMatched, viralEditMultiplier };
}

export function recordCapturedNightMedia(
  progress: RomanceProgressDao,
  payload: {
    title: string;
    mediaType: 'photo' | 'video';
    roomId: string;
    targetName: string;
    baseRewardCoins: number;
    estimatedViews: number;
    stealthBonus: boolean;
    slotKey: 'morning' | 'afternoon' | 'evening' | 'night';
    suspicionHeat?: number;
    distancePx?: number;
    angleDeltaDeg?: number;
    thumbnailDataUrl?: string;
  }
): { ok: boolean; message: string; nextProgress: RomanceProgressDao; entry?: CapturedMediaEntry } {
  const specs = getCameraEffectiveSpecs(
    progress.cameraGear,
    progress.stealthSkills,
    progress.rentState.vipTier
  );
  const unuploadedCount = progress.capturedMediaQueue.filter((m) => !m.uploaded).length;

  if (progress.cameraGear.currentBattery < specs.shotBatteryCost) {
    return {
      ok: false,
      message: `Baterai kamera habis (${progress.cameraGear.currentBattery}%). Gunakan Baterai Cadangan di Toko/Tas.`,
      nextProgress: progress,
    };
  }

  if (unuploadedCount >= specs.maxMemorySlots) {
    return {
      ok: false,
      message: `Memori DSLR penuh (${unuploadedCount}/${specs.maxMemorySlots} klip). Unggah rekaman di Portal Unggah dulu!`,
      nextProgress: progress,
    };
  }

  const rawHeat = payload.suspicionHeat ?? (payload.stealthBonus ? 22 : 46);
  const heat = Math.max(8, Math.min(95, Math.round(rawHeat * specs.shutterSuspicionFactor)));

  const entry: CapturedMediaEntry = {
    id: `media_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    title: payload.title,
    mediaType: payload.mediaType,
    roomId: payload.roomId,
    targetName: payload.targetName,
    qualityScore: Math.min(100, 65 + progress.cameraGear.lensLevel * 8 + (payload.stealthBonus ? 10 : 0)),
    stealthBonus: payload.stealthBonus,
    baseRewardCoins: payload.baseRewardCoins,
    estimatedViews: payload.estimatedViews,
    capturedDay: progress.dayCount,
    slotKey: payload.slotKey,
    uploaded: false,
    suspicionHeat: heat,
    exifScrubbed: false,
    alibiCrafted: false,
    distancePx: payload.distancePx,
    angleDeltaDeg: payload.angleDeltaDeg,
    thumbnailDataUrl: payload.thumbnailDataUrl,
  };

  const nextRaw: RomanceProgressDao = {
    ...progress,
    alibiHeatRisk: Math.min(100, (progress.alibiHeatRisk ?? 0) + Math.round(heat * 0.35)),
    cameraGear: {
      ...progress.cameraGear,
      currentBattery: Math.max(0, progress.cameraGear.currentBattery - specs.shotBatteryCost),
    },
    capturedMediaQueue: [entry, ...progress.capturedMediaQueue].slice(0, 40),
  };

  return {
    ok: true,
    message: `Tersimpan ke Memori DSLR: ${entry.title} (-${specs.shotBatteryCost}% Baterai · Heat ${heat}%).`,
    nextProgress: evaluateMysteryArcProgress(nextRaw).nextProgress,
    entry,
  };
}

export function applyUploadMediaEntry(
  progress: RomanceProgressDao,
  mediaId: string
): { ok: boolean; message: string; coins: number; views: number; nextProgress: RomanceProgressDao } {
  const target = progress.capturedMediaQueue.find((m) => m.id === mediaId);
  if (!target || target.uploaded) {
    return {
      ok: false,
      message: 'Media tidak ditemukan atau sudah pernah diunggah.',
      coins: 0,
      views: 0,
      nextProgress: progress,
    };
  }

  const payout = calculateMediaUploadPayout(target, progress);
  const launderedBonus = (target.exifScrubbed ? 1.1 : 1.0) * (target.alibiCrafted ? 1.1 : 1.0);
  const finalCoins = Math.round(payout.coins * launderedBonus);
  const finalViews = Math.round(payout.views * launderedBonus);
  const nextQueue = progress.capturedMediaQueue.map((m) =>
    m.id === mediaId ? { ...m, uploaded: true, earnedCoins: finalCoins } : m
  );
  const repGain = payout.rumorMatched ? 5 : 3;
  const uploadHeatAdd = target.exifScrubbed && target.alibiCrafted ? 4 : Math.round(target.suspicionHeat * 0.45);
  const nextExposure = Math.min(100, (progress.exposureRate ?? 18) + (payout.rumorMatched ? 12 : 8));

  const nextRaw: RomanceProgressDao = {
    ...progress,
    allowanceCoins: progress.allowanceCoins + finalCoins,
    skillPoints: progress.skillPoints + 1,
    campusReputation: Math.min(100, progress.campusReputation + repGain),
    totalCampusTubeViews: progress.totalCampusTubeViews + finalViews,
    exposureRate: nextExposure,
    alibiHeatRisk: Math.min(100, (progress.alibiHeatRisk ?? 0) + uploadHeatAdd),
    studentStats: {
      ...progress.studentStats,
      charm: Math.min(100, progress.studentStats.charm + 2),
    },
    capturedMediaQueue: nextQueue,
  };

  return {
    ok: true,
    message: `"${target.title}" tayang (${finalViews.toLocaleString('id-ID')} views${
      payout.rumorMatched ? ' · Rumor Viral!' : ''
    })! +¢${finalCoins}, +${repGain} Reputasi & Exposure ${nextExposure}%.`,
    coins: finalCoins,
    views: finalViews,
    nextProgress: evaluateMysteryArcProgress(nextRaw).nextProgress,
  };
}

export function applyScrubPhotoExif(
  progress: RomanceProgressDao,
  mediaId: string
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const item = progress.capturedMediaQueue.find((m) => m.id === mediaId);
  if (!item) return { ok: false, message: 'Media tidak ditemukan.', nextProgress: progress };
  if (item.exifScrubbed) {
    return { ok: false, message: 'Metadata EXIF bukti foto ini sudah dibersihkan.', nextProgress: progress };
  }
  if (progress.stamina < 6) {
    return { ok: false, message: 'Butuh 6⚡ Stamina untuk menyaring metadata EXIF.', nextProgress: progress };
  }

  const eff = getEffectiveStudentStats(progress);
  const drop = Math.min(item.suspicionHeat, 18 + Math.round(eff.intelligence * 0.45));
  const nextQueue = progress.capturedMediaQueue.map((m) =>
    m.id === mediaId
      ? { ...m, exifScrubbed: true, suspicionHeat: Math.max(4, m.suspicionHeat - drop) }
      : m
  );

  return {
    ok: true,
    message: `Metadata EXIF dihapus bersih! Jejak kecurigaan turun -${drop}% & nilai unggah +10%.`,
    nextProgress: {
      ...progress,
      stamina: Math.max(0, progress.stamina - 6),
      alibiHeatRisk: Math.max(0, (progress.alibiHeatRisk ?? 0) - Math.round(drop * 0.5)),
      studentStats: {
        ...progress.studentStats,
        intelligence: Math.min(100, progress.studentStats.intelligence + 1),
      },
      capturedMediaQueue: nextQueue,
    },
  };
}

export function applyCraftPhotoAlibi(
  progress: RomanceProgressDao,
  mediaId: string
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const item = progress.capturedMediaQueue.find((m) => m.id === mediaId);
  if (!item) return { ok: false, message: 'Media tidak ditemukan.', nextProgress: progress };
  if (item.alibiCrafted) {
    return { ok: false, message: 'Alibi pencucian jejak sudah disiapkan untuk bukti ini.', nextProgress: progress };
  }
  if (progress.stamina < 8) {
    return { ok: false, message: 'Butuh 8⚡ Stamina untuk menyusun alibi sosial.', nextProgress: progress };
  }

  const eff = getEffectiveStudentStats(progress);
  const drop = Math.min(item.suspicionHeat, 16 + Math.round(eff.charm * 0.45));
  const nextQueue = progress.capturedMediaQueue.map((m) =>
    m.id === mediaId
      ? { ...m, alibiCrafted: true, suspicionHeat: Math.max(3, m.suspicionHeat - drop) }
      : m
  );

  return {
    ok: true,
    message: `Alibi kampus terpasang! Risiko jejak berkurang -${drop}% & +1 Charm.`,
    nextProgress: {
      ...progress,
      stamina: Math.max(0, progress.stamina - 8),
      alibiHeatRisk: Math.max(0, (progress.alibiHeatRisk ?? 0) - Math.round(drop * 0.65)),
      studentStats: {
        ...progress.studentStats,
        charm: Math.min(100, progress.studentStats.charm + 1),
      },
      capturedMediaQueue: nextQueue,
    },
  };
}

export function applyTieredAffectionPenalty(
  progress: RomanceProgressDao,
  targetCharId: RomanceCharacterId,
  options: {
    source: 'caught_stealth' | 'caught_camera_cone' | 'blackmail_extort' | 'blackmail_rent';
    witnessCharIds?: RomanceCharacterId[];
    reason: string;
    roomId?: string;
    slotKey?: 'morning' | 'afternoon' | 'evening' | 'night';
  }
): {
  nextProgress: RomanceProgressDao;
  targetDelta: number;
  witnessDelta: number;
  witnessNames: string[];
  summary: string;
} {
  const targetDelta =
    options.source === 'blackmail_extort'
      ? -15
      : options.source === 'caught_stealth'
        ? -14
        : options.source === 'caught_camera_cone'
          ? -8
          : -7;
  const witnessDelta =
    options.source === 'blackmail_extort' || options.source === 'caught_stealth' ? -5 : -3;

  const targetChar = ROMANCE_CHARACTERS.find((c) => c.id === targetCharId);
  const defaultWitnesses = ROMANCE_CHARACTERS.filter((c) => c.id !== targetCharId)
    .slice(0, 1)
    .map((c) => c.id);
  const witnessIds = Array.from(
    new Set((options.witnessCharIds && options.witnessCharIds.length > 0 ? options.witnessCharIds : defaultWitnesses).filter((id) => id !== targetCharId))
  );

  const nextAff = { ...progress.affectionMap };
  nextAff[targetCharId] = Math.max(0, (nextAff[targetCharId] ?? 0) + targetDelta);

  const nextAngry: Partial<Record<RomanceCharacterId, AngryCharacterState>> = {
    ...(progress.angryCharacters ?? {}),
    [targetCharId]: {
      severity:
        options.source === 'blackmail_extort' || options.source === 'caught_stealth' ? 3 : 2,
      reason: options.reason,
      angrySinceDay: progress.dayCount,
    },
  };

  const nowTs = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const historyAdditions: InteractionHistoryEntry[] = [
    {
      id: `pen_${Date.now()}_${targetCharId}`,
      dayCount: progress.dayCount,
      dayLabel: `Hari #${progress.dayCount}`,
      slotKey: options.slotKey ?? 'night',
      characterId: targetCharId,
      characterName: targetChar?.name ?? targetCharId,
      actionLabel: options.reason,
      affectionDelta: targetDelta,
      resultingAffection: nextAff[targetCharId],
      timestamp: nowTs,
      entryType: 'dialogue_choice',
      roomId: options.roomId,
    },
  ];

  const witnessNames: string[] = [];
  for (const wId of witnessIds) {
    const wDef = ROMANCE_CHARACTERS.find((c) => c.id === wId);
    nextAff[wId] = Math.max(0, (nextAff[wId] ?? 0) + witnessDelta);
    if (options.source === 'caught_stealth' || options.source === 'blackmail_extort') {
      nextAngry[wId] = {
        severity: 1,
        reason: `Menyaksikan insiden bersama ${targetChar?.name ?? targetCharId}`,
        angrySinceDay: progress.dayCount,
      };
    }
    witnessNames.push(wDef?.name ?? wId);
    historyAdditions.push({
      id: `pen_w_${Date.now()}_${wId}`,
      dayCount: progress.dayCount,
      dayLabel: `Hari #${progress.dayCount}`,
      slotKey: options.slotKey ?? 'night',
      characterId: wId,
      characterName: wDef?.name ?? wId,
      actionLabel: `Saksi Insiden (${targetChar?.name ?? targetCharId})`,
      affectionDelta: witnessDelta,
      resultingAffection: nextAff[wId],
      timestamp: nowTs,
      entryType: 'dialogue_choice',
      roomId: options.roomId,
    });
  }

  const nextProgress: RomanceProgressDao = {
    ...progress,
    affectionMap: nextAff,
    angryCharacters: nextAngry,
    interactionHistory: [...historyAdditions, ...progress.interactionHistory].slice(0, 60),
  };

  const summary = `${targetChar?.name ?? targetCharId} marah (${targetDelta}% Afeksi)${
    witnessNames.length > 0 ? ` · Saksi ${witnessNames.join(', ')} (${witnessDelta}%)` : ''
  }`;

  return { nextProgress, targetDelta, witnessDelta, witnessNames, summary };
}

export function resolveMediaBlackmailNegotiation(
  progress: RomanceProgressDao,
  mediaId: string,
  mode: 'extort_coins' | 'rent_discount' | 'seal_ally'
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const item = progress.capturedMediaQueue.find((m) => m.id === mediaId);
  if (!item || item.uploaded || item.blackmailResolved) {
    return {
      ok: false,
      message: 'Bukti foto harus belum diunggah dan belum dinegosiasikan.',
      nextProgress: progress,
    };
  }

  const eff = getEffectiveStudentStats(progress);
  const nextQueue = progress.capturedMediaQueue.map((m) =>
    m.id === mediaId ? { ...m, uploaded: true, blackmailResolved: true } : m
  );

  const matchedTarget =
    NIGHT_INFILTRATION_TARGETS.find((t) => t.roomId === item.roomId) ??
    NIGHT_INFILTRATION_TARGETS.find((t) => item.targetName.includes(t.charName)) ??
    NIGHT_INFILTRATION_TARGETS[0];
  const targetCharId = matchedTarget.charId;
  const witnessIds = ROMANCE_CHARACTERS.filter((c) => c.id !== targetCharId)
    .slice(0, 1)
    .map((c) => c.id);

  if (mode === 'extort_coins') {
    const coins = Math.round(item.baseRewardCoins * 2.1 + eff.charm * 1.4);
    const penalized = applyTieredAffectionPenalty(progress, targetCharId, {
      source: 'blackmail_extort',
      witnessCharIds: witnessIds,
      reason: `Pemerasan bukti foto: ${item.title}`,
      roomId: item.roomId,
      slotKey: item.slotKey,
    });
    return {
      ok: true,
      message: `Pemerasan berhasil (+¢${coins}, Rep -2, Heat +8%). ${penalized.summary}!`,
      nextProgress: {
        ...penalized.nextProgress,
        allowanceCoins: penalized.nextProgress.allowanceCoins + coins,
        campusReputation: Math.max(0, penalized.nextProgress.campusReputation - 2),
        alibiHeatRisk: Math.min(100, (penalized.nextProgress.alibiHeatRisk ?? 0) + 8),
        capturedMediaQueue: nextQueue,
        branchFlags: {
          ...penalized.nextProgress.branchFlags,
          [`blackmail_extort_${item.roomId}`]: 'paid',
        },
      },
    };
  }

  if (mode === 'rent_discount') {
    const discount = Math.min(85, 35 + Math.round(eff.intelligence * 0.8));
    const nextRent = Math.max(110, progress.rentState.rentAmount - discount);
    const penalized = applyTieredAffectionPenalty(progress, targetCharId, {
      source: 'blackmail_rent',
      witnessCharIds: witnessIds,
      reason: `Tekanan potongan sewa memakai bukti: ${item.title}`,
      roomId: item.roomId,
      slotKey: item.slotKey,
    });
    return {
      ok: true,
      message: `Tekanan diplomasi memberi potongan sewa -¢${discount} & +¢25. ${penalized.summary}!`,
      nextProgress: {
        ...penalized.nextProgress,
        allowanceCoins: penalized.nextProgress.allowanceCoins + 25,
        rentState: { ...penalized.nextProgress.rentState, rentAmount: nextRent },
        capturedMediaQueue: nextQueue,
        branchFlags: {
          ...penalized.nextProgress.branchFlags,
          [`blackmail_rent_${item.roomId}`]: 'discounted',
        },
      },
    };
  }

  const nextAngry = { ...(progress.angryCharacters ?? {}) };
  delete nextAngry[targetCharId];
  const boostedAff = Math.min(100, (progress.affectionMap[targetCharId] ?? 0) + 8);
  return {
    ok: true,
    message: `Bukti diserahkan damai! ${matchedTarget.charName} +8% Afeksi, +6 Reputasi, +2 Charm, +1 SP & Heat -15%.`,
    nextProgress: {
      ...progress,
      affectionMap: { ...progress.affectionMap, [targetCharId]: boostedAff },
      angryCharacters: nextAngry,
      campusReputation: Math.min(100, progress.campusReputation + 6),
      skillPoints: progress.skillPoints + 1,
      alibiHeatRisk: Math.max(0, (progress.alibiHeatRisk ?? 0) - 15),
      studentStats: {
        ...progress.studentStats,
        charm: Math.min(100, progress.studentStats.charm + 2),
      },
      capturedMediaQueue: nextQueue,
      branchFlags: {
        ...progress.branchFlags,
        [`negotiation_ally_${item.roomId}`]: 'trusted',
      },
    },
  };
}

export function evaluateJealousyAndGossip(
  progress: RomanceProgressDao,
  focusedCharId: RomanceCharacterId
): { nextProgress: RomanceProgressDao; gossipAlert: string | null } {
  const highChars = ROMANCE_CHARACTERS.filter(
    (c) => (progress.affectionMap[c.id] ?? 0) >= 55
  );
  if (highChars.length < 2) {
    return { nextProgress: progress, gossipAlert: null };
  }

  const nextJealousy = { ...(progress.jealousyMap ?? {}) };
  const nextAff = { ...progress.affectionMap };
  const driftedNames: string[] = [];

  for (const ch of highChars) {
    if (ch.id === focusedCharId) {
      nextJealousy[ch.id] = Math.max(0, (nextJealousy[ch.id] ?? 0) - 8);
      continue;
    }
    const added = Math.min(100, (nextJealousy[ch.id] ?? 0) + 14);
    nextJealousy[ch.id] = added;
    if (added >= 65) {
      nextAff[ch.id] = Math.max(0, (nextAff[ch.id] ?? 0) - 4);
      driftedNames.push(ch.name);
    }
  }

  const focusDef = ROMANCE_CHARACTERS.find((c) => c.id === focusedCharId);
  const gossipAlert =
    driftedNames.length > 0
      ? `Gosip Cinta Kampus! ${driftedNames.join(', ')} cemburu melihat kedekatanmu dengan ${focusDef?.name ?? focusedCharId} (-4% Afeksi).`
      : null;

  return {
    nextProgress: {
      ...progress,
      jealousyMap: nextJealousy,
      affectionMap: nextAff,
    },
    gossipAlert,
  };
}

export function applyApologyGift(
  progress: RomanceProgressDao,
  charId: RomanceCharacterId
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const charDef = ROMANCE_CHARACTERS.find((c) => c.id === charId);
  const angryState = progress.angryCharacters?.[charId];
  const jealousy = progress.jealousyMap?.[charId] ?? 0;
  if (!angryState && jealousy < 25) {
    return {
      ok: false,
      message: `${charDef?.name ?? charId} tidak sedang marah atau cemburu berat.`,
      nextProgress: progress,
    };
  }

  const cost = angryState ? 25 + angryState.severity * 10 : 30;
  if (progress.allowanceCoins < cost) {
    return {
      ok: false,
      message: `Butuh ¢${cost} untuk menyiapkan Hadiah Maaf bagi ${charDef?.name ?? charId}.`,
      nextProgress: progress,
    };
  }

  const nextAngry = { ...(progress.angryCharacters ?? {}) };
  if (angryState && angryState.severity > 1) {
    nextAngry[charId] = {
      ...angryState,
      severity: (angryState.severity - 1) as 1 | 2,
    };
  } else {
    delete nextAngry[charId];
  }

  const nextAff = Math.min(100, (progress.affectionMap[charId] ?? 0) + 10);
  const nextJeal = Math.max(0, jealousy - 32);

  return {
    ok: true,
    message: `Hadiah Maaf diterima ${charDef?.name ?? charId}! (+10% Afeksi · Kecemburuan -32%${
      !nextAngry[charId] ? ' · Status Marah Pulih!' : ' · Amarah Mereda'
    })`,
    nextProgress: {
      ...progress,
      allowanceCoins: progress.allowanceCoins - cost,
      affectionMap: { ...progress.affectionMap, [charId]: nextAff },
      angryCharacters: nextAngry,
      jealousyMap: { ...(progress.jealousyMap ?? {}), [charId]: nextJeal },
    },
  };
}

export function applyPeaceDate(
  progress: RomanceProgressDao,
  charId: RomanceCharacterId
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const charDef = ROMANCE_CHARACTERS.find((c) => c.id === charId);
  if (progress.stamina < 18 || progress.allowanceCoins < 45) {
    return {
      ok: false,
      message: `Butuh 18⚡ Stamina & ¢45 untuk Kencan Damai bersama ${charDef?.name ?? charId}.`,
      nextProgress: progress,
    };
  }

  const nextAngry = { ...(progress.angryCharacters ?? {}) };
  delete nextAngry[charId];
  const nextAff = Math.min(100, (progress.affectionMap[charId] ?? 0) + 16);
  const nextJeal = Math.max(0, (progress.jealousyMap?.[charId] ?? 0) - 48);

  const entry: InteractionHistoryEntry = {
    id: `peace_${Date.now()}_${charId}`,
    dayCount: progress.dayCount,
    dayLabel: `Hari #${progress.dayCount}`,
    slotKey: 'evening',
    characterId: charId,
    characterName: charDef?.name ?? charId,
    actionLabel: 'Kencan Damai & Rekonsiliasi',
    affectionDelta: 16,
    resultingAffection: nextAff,
    timestamp: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
    entryType: 'event',
  };

  return {
    ok: true,
    message: `Kencan Damai bersama ${charDef?.name ?? charId} berhasil! Status marah hilang, +16% Afeksi & +2 Charm.`,
    nextProgress: {
      ...progress,
      stamina: Math.max(0, progress.stamina - 18),
      allowanceCoins: progress.allowanceCoins - 45,
      affectionMap: { ...progress.affectionMap, [charId]: nextAff },
      angryCharacters: nextAngry,
      jealousyMap: { ...(progress.jealousyMap ?? {}), [charId]: nextJeal },
      studentStats: {
        ...progress.studentStats,
        charm: Math.min(100, progress.studentStats.charm + 2),
      },
      interactionHistory: [entry, ...progress.interactionHistory].slice(0, 60),
    },
  };
}

export function decrementAffection(
  progress: RomanceProgressDao,
  charId: RomanceCharacterId,
  amount: number,
  reason: string
): { nextProgress: RomanceProgressDao; rumorTriggered: boolean; message: string } {
  const currentAff = progress.affectionMap[charId] ?? 30;
  const nextAff = Math.max(0, currentAff - amount);
  const nextAngry = { ...(progress.angryCharacters ?? {}) };
  const isAngry = nextAff < 35 || amount >= 12;

  if (isAngry) {
    nextAngry[charId] = {
      severity: nextAff < 20 ? 3 : 2,
      reason,
      angrySinceDay: progress.dayCount,
    };
  }

  const rumorTriggered = nextAff < 30;
  const rumorOverride = rumorTriggered
    ? {
        rumorId: `rumor_social_fallout_${charId}`,
        roomId: 'campus_dorm',
        speedMult: 1.25,
        blindSpotBonusDeg: -12,
        label: `Rumor Negatif Sosial (${ROMANCE_CHARACTERS.find((c) => c.id === charId)?.name ?? charId})`,
      }
    : progress.rumorPatrolOverride;

  const charDef = ROMANCE_CHARACTERS.find((c) => c.id === charId);
  const message = `Afeksi ${charDef?.name ?? charId} turun -${amount}% (${nextAff}%)${isAngry ? ' · Karakter marah dan menyebarkan rumor kampus!' : ''}`;

  return {
    rumorTriggered,
    message,
    nextProgress: {
      ...progress,
      affectionMap: { ...progress.affectionMap, [charId]: nextAff },
      angryCharacters: nextAngry,
      rumorPatrolOverride: rumorOverride,
    },
  };
}

export function resolveBlackmailNegotiation(
  progress: RomanceProgressDao,
  charId: RomanceCharacterId,
  optionId: 'extort_coins' | 'extract_clue' | 'peace_treaty'
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const charDef = ROMANCE_CHARACTERS.find((c) => c.id === charId);
  const currentAff = progress.affectionMap[charId] ?? 30;

  if (optionId === 'extort_coins') {
    const coinGain = 65;
    const nextAff = Math.max(0, currentAff - 15);
    const nextAngry = { ...(progress.angryCharacters ?? {}) };
    nextAngry[charId] = {
      severity: 3,
      reason: 'Pemerasan foto bukti rahasia CampusTube',
      angrySinceDay: progress.dayCount,
    };
    return {
      ok: true,
      message: `Berhasil memeras ${charDef?.name ?? charId}! Mendapatkan +¢${coinGain}, tetapi afeksi turun -15% & karakter marah.`,
      nextProgress: {
        ...progress,
        allowanceCoins: progress.allowanceCoins + coinGain,
        affectionMap: { ...progress.affectionMap, [charId]: nextAff },
        angryCharacters: nextAngry,
      },
    };
  }

  if (optionId === 'extract_clue') {
    const clueId = `clue_extort_${charId}`;
    const unlockedClues = progress.unlockedDiaryClues ?? [];
    const nextClues = unlockedClues.includes(clueId) ? unlockedClues : [...unlockedClues, clueId];
    const nextAff = Math.max(0, currentAff - 8);
    return {
      ok: true,
      message: `Berhasil menginterogasi ${charDef?.name ?? charId} untuk membongkar clue buku harian rahasia!`,
      nextProgress: {
        ...progress,
        unlockedDiaryClues: nextClues,
        affectionMap: { ...progress.affectionMap, [charId]: nextAff },
      },
    };
  }

  const nextAff = Math.min(100, currentAff + 6);
  return {
    ok: true,
    message: `Memilih negosiasi damai dengan ${charDef?.name ?? charId}. Hubungan membaik (+6% Afeksi).`,
    nextProgress: {
      ...progress,
      affectionMap: { ...progress.affectionMap, [charId]: nextAff },
    },
  };
}

export function applyDiscoverVantageSpot(
  progress: RomanceProgressDao,
  spotId: string
): { ok: boolean; alreadyMapped: boolean; message: string; nextProgress: RomanceProgressDao } {
  const spot = VANTAGE_SPOTS_CATALOG.find((s) => s.id === spotId);
  if (!spot) {
    return {
      ok: false,
      alreadyMapped: false,
      message: 'Titik pengintaian tidak dikenal.',
      nextProgress: progress,
    };
  }
  const alreadyMapped = (progress.discoveredVantageIds ?? []).includes(spotId);
  if (alreadyMapped) {
    return {
      ok: true,
      alreadyMapped: true,
      message: `Titik pengintaian "${spot.title}" sudah dipetakan sebelumnya.`,
      nextProgress: progress,
    };
  }

  const nextClues = Array.from(new Set([...(progress.unlockedDiaryClues ?? []), spot.clueId]));
  const clueDef = DIARY_CLUES_CATALOG.find((c) => c.id === spot.clueId);

  return {
    ok: true,
    alreadyMapped: false,
    message: `Titik Pengintaian Dipetakan: ${spot.title} (+¢${spot.coinBonus}, +2 INT${
      clueDef ? ` · Clue "${clueDef.title}" terbuka!` : ''
    })`,
    nextProgress: {
      ...progress,
      allowanceCoins: progress.allowanceCoins + spot.coinBonus,
      discoveredVantageIds: [...(progress.discoveredVantageIds ?? []), spotId],
      unlockedDiaryClues: nextClues,
      studentStats: {
        ...progress.studentStats,
        intelligence: Math.min(100, progress.studentStats.intelligence + 2),
      },
    },
  };
}

export function applyDeployHiddenCamera(
  progress: RomanceProgressDao,
  roomId: string,
  x: number,
  y: number,
  angleRad: number
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const activeCams = progress.hiddenCameras ?? [];
  const maxCams = 2 + Math.floor((progress.cameraGear.memoryLevel - 1) / 2);
  if (activeCams.length >= maxCams) {
    return {
      ok: false,
      message: `Batas kamera tersembunyi aktif (${activeCams.length}/${maxCams}). Ambil salah satu kamera dulu atau upgrade Memori SDXC.`,
      nextProgress: progress,
    };
  }
  if (progress.allowanceCoins < 32 && progress.cameraGear.currentBattery < 25) {
    return {
      ok: false,
      message: 'Butuh ¢32 atau 25% baterai DSLR untuk menyalakan unit Spy Cam jarak jauh.',
      nextProgress: progress,
    };
  }

  const useBatteryOnly = progress.cameraGear.currentBattery >= 25 && progress.allowanceCoins < 32;
  const newCam: HiddenCameraDevice = {
    id: `spycam_${Date.now()}_${Math.floor(Math.random() * 100)}`,
    roomId,
    x: Math.round(x),
    y: Math.round(y),
    angleRad,
    fovDeg: 68 + (progress.cameraGear.lensLevel - 1) * 8,
    batteryPct: 100,
    active: true,
    capturedCount: 0,
    lastCapturedDay: progress.dayCount,
  };

  return {
    ok: true,
    message: `Kamera tersembunyi ditanam di ${roomId} (${useBatteryOnly ? '-25% Baterai' : '-¢32'}). Pantau & panen klip jarak jauh dari REC Hub!`,
    nextProgress: {
      ...progress,
      allowanceCoins: useBatteryOnly ? progress.allowanceCoins : progress.allowanceCoins - 32,
      cameraGear: useBatteryOnly
        ? { ...progress.cameraGear, currentBattery: progress.cameraGear.currentBattery - 25 }
        : progress.cameraGear,
      hiddenCameras: [newCam, ...activeCams],
    },
  };
}

export function applyControlHiddenCamera(
  progress: RomanceProgressDao,
  camId: string,
  action: 'rotate_left' | 'rotate_right' | 'recharge' | 'retrieve'
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const cam = (progress.hiddenCameras ?? []).find((c) => c.id === camId);
  if (!cam) return { ok: false, message: 'Kamera tidak ditemukan.', nextProgress: progress };

  if (action === 'retrieve') {
    return {
      ok: true,
      message: `Kamera tersembunyi di ${cam.roomId} diambil kembali (+¢15 komponen).`,
      nextProgress: {
        ...progress,
        allowanceCoins: progress.allowanceCoins + 15,
        hiddenCameras: progress.hiddenCameras.filter((c) => c.id !== camId),
      },
    };
  }

  if (action === 'recharge') {
    if (progress.allowanceCoins < 18) {
      return { ok: false, message: 'Butuh ¢18 untuk paket daya jarak jauh Spy Cam.', nextProgress: progress };
    }
    return {
      ok: true,
      message: `Baterai Spy Cam di ${cam.roomId} diisi ulang ke 100%.`,
      nextProgress: {
        ...progress,
        allowanceCoins: progress.allowanceCoins - 18,
        hiddenCameras: progress.hiddenCameras.map((c) =>
          c.id === camId ? { ...c, batteryPct: 100, active: true } : c
        ),
      },
    };
  }

  const delta = action === 'rotate_left' ? -Math.PI / 6 : Math.PI / 6;
  const nextAngle = cam.angleRad + delta;
  const deg = Math.round((((nextAngle * 180) / Math.PI) % 360 + 360) % 360);
  return {
    ok: true,
    message: `Sudut pantau Spy Cam diarahkan ke ${deg}°.`,
    nextProgress: {
      ...progress,
      hiddenCameras: progress.hiddenCameras.map((c) =>
        c.id === camId ? { ...c, angleRad: nextAngle } : c
      ),
    },
  };
}

export function harvestHiddenCamerasTick(
  progress: RomanceProgressDao,
  slotKey: 'morning' | 'afternoon' | 'evening' | 'night'
): { nextProgress: RomanceProgressDao; harvestedCount: number; message: string } {
  const cams = progress.hiddenCameras ?? [];
  if (cams.length === 0) {
    return { nextProgress: progress, harvestedCount: 0, message: 'Belum ada kamera tersembunyi yang aktif.' };
  }

  let working = progress;
  let harvestedCount = 0;
  const nextCams: HiddenCameraDevice[] = [];

  for (const cam of cams) {
    if (!cam.active || cam.batteryPct <= 0) {
      nextCams.push({ ...cam, active: false, batteryPct: 0 });
      continue;
    }
    const target = NIGHT_INFILTRATION_TARGETS.find((t) => t.roomId === cam.roomId);
    const nextBat = Math.max(0, cam.batteryPct - 24);
    const unuploaded = working.capturedMediaQueue.filter((m) => !m.uploaded).length;
    const specs = getCameraEffectiveSpecs(
      working.cameraGear,
      working.stealthSkills,
      working.rentState.vipTier
    );

    if (target && unuploaded < specs.maxMemorySlots) {
      const dist = Math.round(Math.hypot(target.targetX - cam.x, target.targetY - cam.y));
      const clip: CapturedMediaEntry = {
        id: `spyclip_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        title: `[Spy Cam] ${target.secretLabel} · ${target.charName}`,
        mediaType: 'video',
        roomId: cam.roomId,
        targetName: target.charName,
        qualityScore: Math.min(96, 68 + working.cameraGear.lensLevel * 6),
        stealthBonus: true,
        baseRewardCoins: Math.round(target.baseRewardCoins * 0.85),
        estimatedViews: Math.round(target.estimatedViews * 0.9),
        capturedDay: working.dayCount,
        slotKey,
        uploaded: false,
        suspicionHeat: Math.max(12, Math.round(target.suspicionRisk * 0.7)),
        exifScrubbed: false,
        alibiCrafted: false,
        distancePx: dist,
        angleDeltaDeg: 145,
      };
      working = {
        ...working,
        capturedMediaQueue: [clip, ...working.capturedMediaQueue].slice(0, 40),
      };
      harvestedCount++;
      nextCams.push({
        ...cam,
        batteryPct: nextBat,
        active: nextBat > 0,
        capturedCount: cam.capturedCount + 1,
        lastCapturedDay: working.dayCount,
      });
    } else {
      nextCams.push({ ...cam, batteryPct: nextBat, active: nextBat > 0 });
    }
  }

  return {
    nextProgress: {
      ...working,
      hiddenCameras: nextCams,
    },
    harvestedCount,
    message:
      harvestedCount > 0
        ? `${harvestedCount} klip Spy Cam jarak jauh masuk ke antrean Portal Unggah!`
        : 'Baterai Spy Cam habis atau memori DSLR penuh.',
  };
}

export function applyPartTimeShift(
  progress: RomanceProgressDao,
  jobId: 'cafe_barista' | 'campus_courier'
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const staminaCost = jobId === 'cafe_barista' ? 18 : 20;
  if (progress.stamina < staminaCost) {
    return {
      ok: false,
      message: `Stamina tidak cukup: butuh ${staminaCost}⚡ untuk shift ${
        jobId === 'cafe_barista' ? 'Barista Kafe' : 'Kurir Kampus'
      }.`,
      nextProgress: progress,
    };
  }

  const eff = getEffectiveStudentStats(progress);
  const quickMult = 1 + (progress.stealthSkills?.quickHands ?? 0) * 0.15;
  const basePay =
    jobId === 'cafe_barista'
      ? Math.round((46 + eff.charm * 0.65) * quickMult)
      : Math.round((52 + eff.dexterity * 0.7) * quickMult);

  const lockedClues = DIARY_CLUES_CATALOG.filter(
    (c) => !(progress.unlockedDiaryClues ?? []).includes(c.id)
  );
  const unlockedNewClue = lockedClues.length > 0 ? lockedClues[0] : null;
  const nextClues = unlockedNewClue
    ? [...(progress.unlockedDiaryClues ?? []), unlockedNewClue.id]
    : (progress.unlockedDiaryClues ?? []);

  return {
    ok: true,
    message: `Shift ${jobId === 'cafe_barista' ? 'Barista Kafe Senja' : 'Kurir Paket Kampus'} selesai! +¢${basePay} untuk sewa kos & +2 ${
      jobId === 'cafe_barista' ? 'Charm' : 'Dexterity'
    }${unlockedNewClue ? ` · Clue "${unlockedNewClue.title}" terdengar dari pelanggan!` : ''}`,
    nextProgress: {
      ...progress,
      stamina: Math.max(0, progress.stamina - staminaCost),
      allowanceCoins: progress.allowanceCoins + basePay,
      partTimeShiftsToday: (progress.partTimeShiftsToday ?? 0) + 1,
      partTimeTotalShifts: (progress.partTimeTotalShifts ?? 0) + 1,
      unlockedDiaryClues: nextClues,
      studentStats: {
        ...progress.studentStats,
        charm:
          jobId === 'cafe_barista'
            ? Math.min(100, progress.studentStats.charm + 2)
            : progress.studentStats.charm,
        dexterity:
          jobId === 'campus_courier'
            ? Math.min(100, progress.studentStats.dexterity + 2)
            : progress.studentStats.dexterity,
      },
    },
  };
}

export function applyEditMediaClip(
  progress: RomanceProgressDao,
  mediaId: string,
  options: {
    hookStyle: ClipEditHookStyle;
    filter: ClipEditFilter;
    trimAccuracyPct: number;
  }
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const item = progress.capturedMediaQueue.find((m) => m.id === mediaId);
  if (!item || item.uploaded) {
    return {
      ok: false,
      message: 'Klip tidak ditemukan atau sudah ditayangkan.',
      nextProgress: progress,
    };
  }
  if (progress.stamina < 6) {
    return {
      ok: false,
      message: 'Butuh 6⚡ Stamina untuk menyunting klip di Studio Edit CampusTube.',
      nextProgress: progress,
    };
  }

  const eff = getEffectiveStudentStats(progress);
  const hookBonus =
    options.hookStyle === 'viral_scoop' ? 0.24 : options.hookStyle === 'cinematic' ? 0.18 : 0.14;
  const filterBonus =
    options.filter === 'night_lut' ? 0.14 : options.filter === 'warm_retro' ? 0.1 : 0.08;
  const trimBonus = Math.min(0.25, Math.max(0.05, (options.trimAccuracyPct / 100) * 0.25));
  const intBoost = eff.intelligence * 0.002;
  const mult = Number((1 + hookBonus + filterBonus + trimBonus + intBoost).toFixed(2));
  const nextQuality = Math.min(100, Math.round(item.qualityScore + 8 + (options.trimAccuracyPct / 100) * 14));

  return {
    ok: true,
    message: `Edit Klip Selesai! Kualitas naik ke ${nextQuality}% · Viral Edit Multiplier x${mult.toFixed(2)} aktif.`,
    nextProgress: {
      ...progress,
      stamina: Math.max(0, progress.stamina - 6),
      studentStats: {
        ...progress.studentStats,
        intelligence: Math.min(100, progress.studentStats.intelligence + 1),
      },
      capturedMediaQueue: progress.capturedMediaQueue.map((m) =>
        m.id === mediaId
          ? {
              ...m,
              edited: true,
              editHookStyle: options.hookStyle,
              editFilter: options.filter,
              viralEditMultiplier: mult,
              qualityScore: nextQuality,
            }
          : m
      ),
    },
  };
}

export function applyBuyDailySupply(
  progress: RomanceProgressDao,
  supplyId: DailySupplyId
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const def = DAILY_SUPPLY_ITEMS.find((i) => i.id === supplyId);
  if (!def) return { ok: false, message: 'Item tidak ditemukan.', nextProgress: progress };
  if (progress.allowanceCoins < def.costCoins) {
    return {
      ok: false,
      message: `Koin kurang: butuh ¢${def.costCoins} untuk ${def.name}.`,
      nextProgress: progress,
    };
  }

  return {
    ok: true,
    message: `Membeli 1x ${def.name} (-¢${def.costCoins}).`,
    nextProgress: {
      ...progress,
      allowanceCoins: progress.allowanceCoins - def.costCoins,
      dailySuppliesInventory: {
        ...progress.dailySuppliesInventory,
        [supplyId]: (progress.dailySuppliesInventory[supplyId] ?? 0) + 1,
      },
    },
  };
}

export function applyUseDailySupply(
  progress: RomanceProgressDao,
  supplyId: DailySupplyId
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const qty = progress.dailySuppliesInventory[supplyId] ?? 0;
  if (qty <= 0) {
    return { ok: false, message: 'Stok item habis. Beli dulu di Toko Harian.', nextProgress: progress };
  }

  const specs = getCameraEffectiveSpecs(
    progress.cameraGear,
    progress.stealthSkills,
    progress.rentState.vipTier
  );
  const nextInv = { ...progress.dailySuppliesInventory, [supplyId]: qty - 1 };

  if (supplyId === 'battery_pack') {
    const nextBat = Math.min(specs.maxBattery, progress.cameraGear.currentBattery + 55);
    return {
      ok: true,
      message: `Baterai DSLR terisi menjadi ${nextBat}/${specs.maxBattery}%.`,
      nextProgress: {
        ...progress,
        dailySuppliesInventory: nextInv,
        cameraGear: { ...progress.cameraGear, currentBattery: nextBat },
      },
    };
  }

  if (supplyId === 'energy_drink') {
    const nextStamina = Math.min(100, progress.stamina + 35);
    return {
      ok: true,
      message: `Stamina pulih menjadi ${nextStamina}/100⚡.`,
      nextProgress: {
        ...progress,
        stamina: nextStamina,
        dailySuppliesInventory: nextInv,
      },
    };
  }

  if (supplyId === 'gourmet_bento') {
    const nextStamina = Math.min(100, progress.stamina + 60);
    return {
      ok: true,
      message: `Bento dinikmati! Stamina ${nextStamina}/100⚡ & +2 Charm.`,
      nextProgress: {
        ...progress,
        stamina: nextStamina,
        studentStats: {
          ...progress.studentStats,
          charm: Math.min(100, progress.studentStats.charm + 2),
        },
        dailySuppliesInventory: nextInv,
      },
    };
  }

  const nextBat = Math.min(specs.maxBattery, progress.cameraGear.currentBattery + 20);
  return {
    ok: true,
    message: `Jimat Stealth dipakai! +20 Baterai & +1 Skill Point.`,
    nextProgress: {
      ...progress,
      skillPoints: progress.skillPoints + 1,
      cameraGear: { ...progress.cameraGear, currentBattery: nextBat },
      dailySuppliesInventory: nextInv,
    },
  };
}

export function applyBuyOrEquipAccessory(
  progress: RomanceProgressDao,
  accessoryId: string
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const def = CHARACTER_ACCESSORIES.find((a) => a.id === accessoryId);
  if (!def) return { ok: false, message: 'Aksesori tidak ditemukan.', nextProgress: progress };

  const owned = progress.ownedAccessories.includes(accessoryId);
  if (owned) {
    const isEquipped = progress.equippedAccessoryId === accessoryId;
    return {
      ok: true,
      message: isEquipped ? `${def.name} dilepas.` : `${def.name} kini dipakai!`,
      nextProgress: {
        ...progress,
        equippedAccessoryId: isEquipped ? null : accessoryId,
      },
    };
  }

  if (progress.allowanceCoins < def.costCoins) {
    return {
      ok: false,
      message: `Koin kurang: butuh ¢${def.costCoins} untuk membeli ${def.name}.`,
      nextProgress: progress,
    };
  }

  return {
    ok: true,
    message: `Membeli & memakai ${def.name}!`,
    nextProgress: {
      ...progress,
      allowanceCoins: progress.allowanceCoins - def.costCoins,
      ownedAccessories: [...progress.ownedAccessories, accessoryId],
      equippedAccessoryId: accessoryId,
    },
  };
}

export type DaytimeAlibiMethod = 'library_study' | 'cafe_social' | 'campus_press';

export function applyDaytimeAlibiAction(
  progress: RomanceProgressDao,
  method: DaytimeAlibiMethod
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const currentHeat = progress.alibiHeatRisk ?? 0;
  if (currentHeat <= 0) {
    return {
      ok: false,
      message: 'Tingkat Heat sudah 0%. Kamu tidak sedang dicurigai di kampus.',
      nextProgress: progress,
    };
  }

  const eff = getEffectiveStudentStats(progress);
  const config =
    method === 'library_study'
      ? {
          staminaCost: 12,
          coinCost: 0,
          baseDrop: 18,
          statScale: Math.round(eff.intelligence * 0.35),
          label: 'Absensi Belajar di Perpustakaan',
          statDelta: { intelligence: 1 },
        }
      : method === 'cafe_social'
        ? {
            staminaCost: 10,
            coinCost: 15,
            baseDrop: 22,
            statScale: Math.round(eff.charm * 0.4),
            label: 'Hangout Terbuka di Kafe Senja',
            statDelta: { charm: 1 },
          }
        : {
            staminaCost: 16,
            coinCost: 28,
            baseDrop: 30,
            statScale: Math.round((eff.charm + eff.intelligence) * 0.25),
            label: 'Liputan Resmi Pers Mahasiswa',
            statDelta: { charm: 1, intelligence: 1 },
          };

  if (progress.stamina < config.staminaCost) {
    return {
      ok: false,
      message: `Butuh ${config.staminaCost}⚡ Stamina untuk menjalankan ${config.label}.`,
      nextProgress: progress,
    };
  }
  if (progress.allowanceCoins < config.coinCost) {
    return {
      ok: false,
      message: `Butuh ¢${config.coinCost} untuk ${config.label}.`,
      nextProgress: progress,
    };
  }

  const drop = Math.min(currentHeat, config.baseDrop + config.statScale);
  const nextHeat = Math.max(0, currentHeat - drop);

  return {
    ok: true,
    message: `Alibi Siang (${config.label}) sukses! Heat turun -${drop}% menjadi ${nextHeat}%.`,
    nextProgress: {
      ...progress,
      stamina: Math.max(0, progress.stamina - config.staminaCost),
      allowanceCoins: progress.allowanceCoins - config.coinCost,
      alibiHeatRisk: nextHeat,
      campusReputation: Math.min(100, progress.campusReputation + 1),
      studentStats: {
        ...progress.studentStats,
        intelligence: Math.min(
          100,
          progress.studentStats.intelligence + (config.statDelta.intelligence ?? 0)
        ),
        charm: Math.min(100, progress.studentStats.charm + (config.statDelta.charm ?? 0)),
      },
    },
  };
}

export type PlayerFeatureKey =
  | 'daytime_alibi'
  | 'campus_shop_jobs'
  | 'viewfinder_training'
  | 'night_infiltration'
  | 'campustube_upload'
  | 'skill_tree'
  | 'spy_cam'
  | 'ghost_replay';

export function getEffectiveOnboardingTier(progress: RomanceProgressDao): OnboardingTier {
  if (progress.onboardingState?.studioUnlockAll) return 3;
  const byDay: OnboardingTier = progress.dayCount >= 3 ? 3 : progress.dayCount >= 2 ? 2 : 1;
  const stored = progress.onboardingState?.unlockedTier ?? 1;
  return Math.max(byDay, stored) as OnboardingTier;
}

export function isPlayerFeatureUnlocked(
  progress: RomanceProgressDao,
  feature: PlayerFeatureKey
): { unlocked: boolean; requiredDay: OnboardingTier; reason: string } {
  const tier = getEffectiveOnboardingTier(progress);
  const rules: Record<PlayerFeatureKey, { requiredDay: OnboardingTier; label: string }> = {
    daytime_alibi: { requiredDay: 2, label: 'Alibi Siang Hari' },
    campus_shop_jobs: { requiredDay: 2, label: 'Toko Kampus, Part-Time & Jogging' },
    viewfinder_training: { requiredDay: 2, label: 'Latihan Lensa Viewfinder' },
    night_infiltration: { requiredDay: 3, label: 'Infiltrasi Kamera Malam (5 Ruang)' },
    campustube_upload: { requiredDay: 3, label: 'Portal Unggah CampusTube' },
    skill_tree: { requiredDay: 3, label: 'Skill Tree & Upgrade Stealth' },
    spy_cam: { requiredDay: 3, label: 'Kamera Pengintai Tersembunyi' },
    ghost_replay: { requiredDay: 3, label: 'Replay Hantu Rute Stealth' },
  };
  const rule = rules[feature];

  if (progress.consequenceState?.lockedFeatures?.includes(feature)) {
    return {
      unlocked: false,
      requiredDay: rule.requiredDay,
      reason: `Terkunci sementara karena penalti: ${progress.consequenceState.recoveryObjective || 'Selesaikan pemulihan darurat di Ponsel.'}`,
    };
  }

  if (tier >= rule.requiredDay) {
    return { unlocked: true, requiredDay: rule.requiredDay, reason: '' };
  }
  return {
    unlocked: false,
    requiredDay: rule.requiredDay,
    reason: `${rule.label} terbuka pada Hari #${rule.requiredDay} (sekarang Hari #${progress.dayCount}).`,
  };
}

export function evaluateMysteryArcProgress(progress: RomanceProgressDao): {
  nextProgress: RomanceProgressDao;
  advancedToChapter?: 1 | 2 | 3 | 4;
} {
  const clueSet = new Set<string>([
    ...(progress.mysteryArc?.cluesFound ?? []),
    ...(progress.unlockedDiaryClues ?? []),
  ]);
  for (const m of progress.capturedMediaQueue ?? []) {
    if (m.roomId === 'infil_yuna_room') clueSet.add('clue_yuna_delivery');
    if (m.roomId === 'infil_rina_room') clueSet.add('clue_rina_darkroom');
    if (m.roomId === 'infil_nadia_studio') clueSet.add('clue_nadia_safe');
    if (m.roomId === 'infil_kaede_study') clueSet.add('clue_kaede_manuscript');
    if (m.roomId === 'infil_kaito_loft') clueSet.add('clue_kaito_demo');
  }
  const cluesFound = Array.from(clueSet).slice(0, 15);
  const prevChapter = progress.mysteryArc?.currentChapter ?? 1;
  let nextChapter: 1 | 2 | 3 | 4 = prevChapter;

  for (const ch of MYSTERY_CHAPTERS) {
    if (cluesFound.length >= ch.requiredClues && progress.dayCount >= ch.requiredDay) {
      if (ch.chapter > nextChapter) {
        nextChapter = ch.chapter;
      }
    }
  }

  const hasTrustedAlly = (Object.values(progress.affectionMap ?? {}) as number[]).some((v) => v >= 55);
  const climaxUnlocked =
    Boolean(progress.mysteryArc?.climaxUnlocked) ||
    (nextChapter >= 4 && cluesFound.length >= 4 && hasTrustedAlly);

  const nextProgress: RomanceProgressDao = {
    ...progress,
    mysteryArc: {
      currentChapter: nextChapter,
      cluesFound,
      climaxUnlocked,
      resolvedEnding: progress.mysteryArc?.resolvedEnding ?? null,
    },
  };

  return {
    nextProgress,
    advancedToChapter: nextChapter > prevChapter ? nextChapter : undefined,
  };
}

export function applyEmergencyConsequence(
  progress: RomanceProgressDao,
  type: EmergencyPenaltyType,
  contextRoomId?: string
): { nextProgress: RomanceProgressDao; summary: string } {
  const lockedRoom =
    contextRoomId && contextRoomId.startsWith('infil_')
      ? contextRoomId
      : type === 'rent_overdue'
        ? 'infil_kaito_loft'
        : type === 'heat_raid'
          ? 'infil_rina_room'
          : 'infil_yuna_room';

  const coinsPenalty =
    type === 'patrol_caught'
      ? Math.min(progress.allowanceCoins, Math.max(15, Math.round(progress.allowanceCoins * 0.25)))
      : type === 'heat_raid'
        ? Math.min(progress.allowanceCoins, Math.max(20, Math.round(progress.allowanceCoins * 0.3)))
        : 0;

  const gadgetsPenalty =
    type === 'heat_raid' || type === 'patrol_caught'
      ? Math.min(progress.dailySuppliesInventory.stealth_charm + progress.dailySuppliesInventory.battery_pack, 1)
      : 0;

  const nextSupplies = { ...progress.dailySuppliesInventory };
  if (gadgetsPenalty > 0) {
    if (nextSupplies.stealth_charm > 0) nextSupplies.stealth_charm -= 1;
    else if (nextSupplies.battery_pack > 0) nextSupplies.battery_pack -= 1;
  }

  const objective =
    type === 'rent_overdue'
      ? 'Lunasi tunggakan sewa kamar atau minta perpanjangan darurat di Ponsel.'
      : type === 'heat_raid'
        ? 'Turunkan Heat kampus di bawah 45% melalui Alibi Siang atau bersihkan EXIF.'
        : 'Selesaikan pemulihan insiden patroli (bayar denda / pulihkan reputasi) di Ponsel.';

  const lockedFeatures =
    type === 'rent_overdue'
      ? ['campus_shop_jobs']
      : type === 'heat_raid'
        ? ['campustube_upload']
        : ['night_infiltration'];

  const nextAff = { ...progress.affectionMap };
  const nextRel = { ...(progress.relationshipAffinity ?? {}) };
  if (type === 'patrol_caught' || type === 'heat_raid') {
    const affectedChar: RomanceCharacterId =
      lockedRoom === 'infil_rina_room'
        ? 'rina_romance'
        : lockedRoom === 'infil_nadia_studio'
          ? 'nadia_cafe'
          : lockedRoom === 'infil_kaede_study'
            ? 'kaede_lit'
            : lockedRoom === 'infil_kaito_loft'
              ? 'kaito_music'
              : 'yuna_pixel';
    nextAff[affectedChar] = Math.max(0, (nextAff[affectedChar] ?? 30) - 6);
    if (nextRel[affectedChar]) {
      nextRel[affectedChar] = {
        ...nextRel[affectedChar],
        intimacyTier: computeAffinityTier(nextAff[affectedChar]),
        memoryNotes: [
          `Insiden darurat (${type === 'heat_raid' ? 'Razia Heat' : 'Tertangkap Patroli'}) pada Hari #${progress.dayCount}.`,
          ...nextRel[affectedChar].memoryNotes,
        ].slice(0, 8),
      };
    }
  }

  const summary =
    type === 'rent_overdue'
      ? 'Sewa menunggak melewati tenggat! Akses toko & ruang atas disegel sementara.'
      : type === 'heat_raid'
        ? `Razia Heat 100%! ¢${coinsPenalty} disita & CampusTube dibekukan sementara.`
        : `Tertangkap patroli! ¢${coinsPenalty} denda & akses ${lockedRoom} dikunci sementara.`;

  return {
    summary,
    nextProgress: {
      ...progress,
      allowanceCoins: Math.max(0, progress.allowanceCoins - coinsPenalty),
      alibiHeatRisk: type === 'heat_raid' ? 68 : Math.min(100, (progress.alibiHeatRisk ?? 0) + 12),
      affectionMap: nextAff,
      relationshipAffinity: nextRel as RomanceProgressDao['relationshipAffinity'],
      dailySuppliesInventory: nextSupplies,
      consequenceState: {
        activePenalty: type,
        lockedRooms: Array.from(new Set([...(progress.consequenceState?.lockedRooms ?? []), lockedRoom])).slice(0, 10),
        lockedFeatures,
        confiscatedCoins: (progress.consequenceState?.confiscatedCoins ?? 0) + coinsPenalty,
        confiscatedGadgets: (progress.consequenceState?.confiscatedGadgets ?? 0) + gadgetsPenalty,
        recoveryObjective: objective,
        triggeredDay: progress.dayCount,
      },
    },
  };
}

export function resolveConsequencePenalty(
  progress: RomanceProgressDao,
  method: 'pay_debt' | 'alibi_scrub' | 'bail_recovery'
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const penalty = progress.consequenceState?.activePenalty;
  if (!penalty) {
    return { ok: false, message: 'Tidak ada status penalti darurat yang aktif.', nextProgress: progress };
  }

  if (method === 'pay_debt') {
    if (penalty === 'rent_overdue') {
      const paid = applyPayRent(progress);
      if (!paid.ok) return paid;
      return {
        ok: true,
        message: 'Tunggakan sewa lunas! Semua akses ruangan & toko dibuka kembali.',
        nextProgress: {
          ...paid.nextProgress,
          consequenceState: {
            activePenalty: null,
            lockedRooms: [],
            lockedFeatures: [],
            confiscatedCoins: 0,
            confiscatedGadgets: 0,
            recoveryObjective: '',
            triggeredDay: 0,
          },
        },
      };
    }
    const bailCost = 35;
    if (progress.allowanceCoins < bailCost) {
      return {
        ok: false,
        message: `Butuh ¢${bailCost} untuk menyelesaikan denda & membuka segel akses.`,
        nextProgress: progress,
      };
    }
    return {
      ok: true,
      message: `Denda ¢${bailCost} dibayar! Akses ruangan & fitur kembali normal.`,
      nextProgress: {
        ...progress,
        allowanceCoins: progress.allowanceCoins - bailCost,
        alibiHeatRisk: Math.max(0, (progress.alibiHeatRisk ?? 0) - 25),
        consequenceState: {
          activePenalty: null,
          lockedRooms: [],
          lockedFeatures: [],
          confiscatedCoins: 0,
          confiscatedGadgets: 0,
          recoveryObjective: '',
          triggeredDay: 0,
        },
      },
    };
  }

  if (method === 'alibi_scrub') {
    if (progress.stamina < 18) {
      return { ok: false, message: 'Butuh 18⚡ Stamina untuk menyusun pembelaan & alibi pemulihan.', nextProgress: progress };
    }
    return {
      ok: true,
      message: 'Alibi darurat diterima dewan asrama! Heat turun -32% & segel ruangan dicabut.',
      nextProgress: {
        ...progress,
        stamina: Math.max(0, progress.stamina - 18),
        alibiHeatRisk: Math.max(0, (progress.alibiHeatRisk ?? 0) - 32),
        consequenceState: {
          activePenalty: null,
          lockedRooms: [],
          lockedFeatures: [],
          confiscatedCoins: 0,
          confiscatedGadgets: 0,
          recoveryObjective: '',
          triggeredDay: 0,
        },
      },
    };
  }

  // bail_recovery (grace extension or apology letter)
  return {
    ok: true,
    message: 'Surat pernyataan & pemulihan disetujui! Penalti darurat dicabut dengan penurunan Stamina -15⚡.',
    nextProgress: {
      ...progress,
      stamina: Math.max(10, progress.stamina - 15),
      alibiHeatRisk: Math.max(0, (progress.alibiHeatRisk ?? 0) - 18),
      rentState:
        penalty === 'rent_overdue'
          ? {
              ...progress.rentState,
              overdue: false,
              graceDaysLeft: 2,
              dueDayCount: Math.max(progress.dayCount + 2, progress.rentState.dueDayCount + 2),
            }
          : progress.rentState,
      consequenceState: {
        activePenalty: null,
        lockedRooms: [],
        lockedFeatures: [],
        confiscatedCoins: 0,
        confiscatedGadgets: 0,
        recoveryObjective: '',
        triggeredDay: 0,
      },
    },
  };
}

export interface WorkshopEffectiveBonuses {
  viewfinderMaxDurationSec: number;
  viewfinderTolerance: number;
  extraMaxBattery: number;
  batteryDrainReductionPct: number;
  extraTacticalCharges: number;
}

export function getWorkshopEffectiveBonuses(
  progress: RomanceProgressDao
): WorkshopEffectiveBonuses {
  const w = progress.workshopUpgrades ?? {
    viewfinderDurationLv: 0,
    batteryCapacityLv: 0,
    tacticalPackLv: 0,
  };
  return {
    viewfinderMaxDurationSec: Number((6.5 + w.viewfinderDurationLv * 2.5).toFixed(1)),
    viewfinderTolerance: 10 + w.viewfinderDurationLv * 3,
    extraMaxBattery: w.batteryCapacityLv * 25,
    batteryDrainReductionPct: w.batteryCapacityLv * 8,
    extraTacticalCharges: w.tacticalPackLv,
  };
}

export function getWorkshopUpgradeCost(key: WorkshopUpgradeKey, currentLevel: number): number {
  const def = WORKSHOP_UPGRADES_CATALOG.find((u) => u.key === key);
  if (!def) return 999;
  return def.baseCostSp + currentLevel * def.stepCostSp;
}

export function applyWorkshopUpgrade(
  progress: RomanceProgressDao,
  key: WorkshopUpgradeKey
): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
  const def = WORKSHOP_UPGRADES_CATALOG.find((u) => u.key === key);
  if (!def) {
    return { ok: false, message: 'Modul workshop tidak dikenal.', nextProgress: progress };
  }
  const current = progress.workshopUpgrades ?? {
    viewfinderDurationLv: 0,
    batteryCapacityLv: 0,
    tacticalPackLv: 0,
  };
  const currentLv = current[key] ?? 0;
  if (currentLv >= def.maxLevel) {
    return { ok: false, message: `${def.title} sudah mencapai level maksimal!`, nextProgress: progress };
  }
  const cost = getWorkshopUpgradeCost(key, currentLv);
  const sp = progress.stealthPoints ?? 0;
  if (sp < cost) {
    return {
      ok: false,
      message: `Poin Stealth kurang: butuh ${cost} SP (saldo saat ini ${sp} SP).`,
      nextProgress: progress,
    };
  }
  const nextLv = currentLv + 1;
  const nextWorkshop: WorkshopUpgradeState = {
    ...current,
    [key]: nextLv,
  };
  const extraBat = key === 'batteryCapacityLv' ? 25 : 0;
  const nextMaxBat =
    100 + (progress.cameraGear.batteryLevel - 1) * 35 + nextWorkshop.batteryCapacityLv * 25;

  return {
    ok: true,
    message: `${def.title} naik ke Lv.${nextLv}/${def.maxLevel}!`,
    nextProgress: {
      ...progress,
      stealthPoints: sp - cost,
      workshopUpgrades: nextWorkshop,
      cameraGear:
        extraBat > 0
          ? {
              ...progress.cameraGear,
              currentBattery: Math.min(nextMaxBat, progress.cameraGear.currentBattery + extraBat),
            }
          : progress.cameraGear,
    },
  };
}

export interface ActiveStoryObjectiveSummary {
  tag: string;
  title: string;
  detail: string;
  progressText: string;
  tone: 'info' | 'warning' | 'success';
  roomHint?: string;
}

export function getActiveStoryObjective(
  progress: RomanceProgressDao
): ActiveStoryObjectiveSummary {
  if (!progress.prologueCompleted) {
    return {
      tag: 'PROLOG KASUS',
      title: 'Buka Paket Anonim & Peta Kampus',
      detail: 'Selesaikan adegan prolog pembuka untuk memahami jaringan kamera gelap kampus.',
      progressText: 'Prolog',
      tone: 'info',
      roomHint: 'Asrama Mahasiswa',
    };
  }

  if (progress.consequenceState?.activePenalty) {
    return {
      tag: 'DARURAT',
      title:
        progress.consequenceState.activePenalty === 'rent_overdue'
          ? 'Lunasi Tunggakan Sewa'
          : progress.consequenceState.activePenalty === 'heat_raid'
            ? 'Pulihkan Razia Heat 100%'
            : 'Cabut Segel Insiden Patroli',
      detail: progress.consequenceState.recoveryObjective || 'Buka Ponsel tab Sewa untuk pemulihan.',
      progressText: `Heat ${progress.alibiHeatRisk ?? 0}%`,
      tone: 'warning',
    };
  }

  const mystery = progress.mysteryArc ?? {
    currentChapter: 1,
    cluesFound: ['clue_yuna_delivery'],
    climaxUnlocked: false,
    resolvedEnding: null,
  };

  if (mystery.resolvedEnding) {
    return {
      tag: 'EPILOG',
      title: 'Konspirasi Pengawas Terbongkar',
      detail: 'Kejar 100% Afeksi karakter favorit untuk Ending CG di Atap Observatorium.',
      progressText: `${progress.unlockedEndings.length}/5 CG`,
      tone: 'success',
      roomHint: 'Atap Observatorium',
    };
  }

  if (mystery.climaxUnlocked) {
    return {
      tag: 'BAB 4 · KLIMAKS',
      title: 'Bongkar Pemancar Observatorium',
      detail: 'Buka Ponsel → Peta Kasus (Kasus) untuk memulai konfrontasi puncak Bab 4.',
      progressText: `${mystery.cluesFound.length}/5 Clue`,
      tone: 'success',
      roomHint: 'Atap Observatorium',
    };
  }

  const nextMissingClue = DIARY_CLUES_CATALOG.find((c) => !mystery.cluesFound.includes(c.id));
  const chapterMeta =
    MYSTERY_CHAPTERS.find((c) => c.chapter === mystery.currentChapter) ?? MYSTERY_CHAPTERS[0];
  const tier = getEffectiveOnboardingTier(progress);

  if (tier < 3 && progress.dayCount < 3) {
    return {
      tag: `HARI #${progress.dayCount} · BAB ${mystery.currentChapter}`,
      title:
        progress.dayCount === 1
          ? 'Bangun Kepercayaan & Kumpulkan Modal Sewa'
          : 'Kelola Alibi Siang & Latih Lensa Viewfinder',
      detail:
        progress.dayCount === 1
          ? 'Bicara dengan penghuni kampus, cari koin di Kafe Senja, lalu istirahat untuk masuk Hari #2.'
          : 'Gunakan Kafe/Alibi siang, kumpulkan clue, dan bersiap untuk Misi Infiltrasi Malam di Hari #3.',
      progressText: `Sewa ¢${progress.allowanceCoins}/${progress.rentState.rentAmount}`,
      tone: 'info',
      roomHint: nextMissingClue?.locationHint.split('·')[0].trim() ?? 'Taman Kampus',
    };
  }

  return {
    tag: `BAB ${mystery.currentChapter} · MISTERI`,
    title: nextMissingClue
      ? `Ungkap: ${nextMissingClue.title}`
      : chapterMeta.title,
    detail: nextMissingClue
      ? `Susup ${nextMissingClue.locationHint.split('·')[0].trim()} pada malam hari dan potret bukti rahasia.`
      : 'Raih Afinitas Sahabat (55%+) dengan salah satu karakter untuk membuka Bab Klimaks.',
    progressText: `${mystery.cluesFound.length}/5 Clue`,
    tone: 'info',
    roomHint: nextMissingClue?.locationHint.split('·')[0].trim() ?? 'Asrama',
  };
}



