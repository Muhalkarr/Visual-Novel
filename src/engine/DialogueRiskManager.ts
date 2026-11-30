import {
  ROMANCE_CHARACTERS,
  RomanceCharacterId,
  RomanceProgressDao,
  WeatherCondition,
} from '../types/studioGameSchema';
import {
  StressState,
  createDefaultStressState,
  evaluateStressDelta,
  getStressGainPerSecond,
} from './StressEngine';

export type { StressState };

export type CharacterPersonaType = 'sentimental' | 'analytical' | 'casual' | 'intellectual' | 'artistic';

export interface CharacterPersonaPreference {
  charId: RomanceCharacterId;
  persona: CharacterPersonaType;
  preferredKeywords: string[];
  riskyKeywords: string[];
  penaltyPoints: number;
}

export const CHARACTER_PERSONA_PREFERENCES: Record<RomanceCharacterId, CharacterPersonaPreference> = {
  yuna_pixel: {
    charId: 'yuna_pixel',
    persona: 'sentimental',
    preferredKeywords: ['pasti', 'bersama', 'jaga', 'hati', 'percaya', 'bantu'],
    riskyKeywords: ['acuh', 'biar', 'urus', 'sibuk', 'nanti', 'abaikan'],
    penaltyPoints: 12,
  },
  rina_romance: {
    charId: 'rina_romance',
    persona: 'analytical',
    preferredKeywords: ['bukti', 'lensa', 'fakta', 'analis', 'tegas', 'kamera'],
    riskyKeywords: ['mungkin', 'santai', 'entah', 'rahasia', 'cinta', 'abaikan'],
    penaltyPoints: 14,
  },
  nadia_cafe: {
    charId: 'nadia_cafe',
    persona: 'casual',
    preferredKeywords: ['kopi', 'senja', 'santai', 'bantu', 'hangat', 'teman'],
    riskyKeywords: ['tegas', 'serius', 'dingin', 'diam', 'formal', 'curiga'],
    penaltyPoints: 10,
  },
  kaede_lit: {
    charId: 'kaede_lit',
    persona: 'intellectual',
    preferredKeywords: ['arsip', 'buku', 'filsafat', 'catatan', 'kebenaran', 'sejarah'],
    riskyKeywords: ['main', 'gosip', 'abaikan', 'bodoh', 'santai', 'lelucon'],
    penaltyPoints: 15,
  },
  kaito_music: {
    charId: 'kaito_music',
    persona: 'artistic',
    preferredKeywords: ['nada', 'musik', 'malam', 'bebas', 'akustik', 'lagu'],
    riskyKeywords: ['aturan', 'larang', 'diam', 'statis', 'paksa', 'tunduk'],
    penaltyPoints: 12,
  },
};

export interface DialogueRiskEvaluation {
  isRisky: boolean;
  personaMismatch: boolean;
  effectiveDelta: number;
  riskAlert: string | null;
  fxType: 'glitched_heart' | 'tense_shutter' | null;
}

export interface DialogueChoiceRiskLike {
  id: string;
  label: string;
  affectionDelta?: number;
  isRiskyOption?: boolean;
  actionType?: string;
}

export interface DialogueRiskEscalationResult {
  nextProgress: RomanceProgressDao;
  isRisky: boolean;
  personaMismatch: boolean;
  effectiveDelta: number;
  suspicionDelta: number;
  jealousyDelta: number;
  safeLocked: boolean;
  safeLockTurns: number;
  riskAlert: string | null;
  safeLockNotice: string | null;
  fxType: 'glitched_heart' | 'tense_shutter' | null;
}

const RISKY_LABEL_REGEX = /CURIGA|TUDUH|PAKSA|DESAK|GERTAK|ABAIKAN|INTEROGASI|ANCAM|BONGKAR/i;

export function createDialogueStressTimer(hasRiskyChoices: boolean): StressState {
  return createDefaultStressState(hasRiskyChoices ? 18 : 10);
}

export function getDialogueStressRate(
  hasRiskyChoices: boolean,
  weather: WeatherCondition = 'clear',
  exposureRate = 0
): number {
  return getStressGainPerSecond(hasRiskyChoices, weather, exposureRate);
}

export function stepDialogueStress(
  state: StressState,
  hasRiskyChoices: boolean,
  deltaSeconds: number,
  weather: WeatherCondition = 'clear',
  exposureRate = 0,
  isHighRiskChoice = false
): { nextState: StressState; timedOut: boolean; stressAlert: string | null } {
  const rate = getDialogueStressRate(hasRiskyChoices, weather, exposureRate);
  const res = evaluateStressDelta(state, isHighRiskChoice, deltaSeconds, rate);
  return {
    nextState: res.nextState,
    timedOut: res.nextState.currentStress >= res.nextState.maxStress,
    stressAlert: res.stressAlert,
  };
}

export function isRiskyDialogueOption(choice: Pick<DialogueChoiceRiskLike, 'label' | 'affectionDelta' | 'isRiskyOption'>): boolean {
  return (
    Boolean(choice.isRiskyOption) ||
    (choice.affectionDelta ?? 0) < 0 ||
    RISKY_LABEL_REGEX.test(choice.label)
  );
}

export function isSafeOrSoothingChoice(choice: DialogueChoiceRiskLike): boolean {
  if (choice.actionType && choice.actionType !== 'unlock_secret_route') {
    return false;
  }
  if (isRiskyDialogueOption(choice)) return false;
  return (choice.affectionDelta ?? 0) > 0;
}

export function isChoiceLockedByRisk(
  choice: DialogueChoiceRiskLike,
  allChoices: DialogueChoiceRiskLike[],
  progress: RomanceProgressDao
): boolean {
  const remaining = progress.safeChoiceLockRemaining ?? 0;
  if (remaining <= 0) return false;
  if (!isSafeOrSoothingChoice(choice)) return false;
  // Never soft-lock if all choices in this node happen to be soothing
  return allChoices.some((c) => c.id !== choice.id && !isSafeOrSoothingChoice(c));
}

export function decrementSafeChoiceLock(progress: RomanceProgressDao): RomanceProgressDao {
  const current = progress.safeChoiceLockRemaining ?? 0;
  if (current <= 0) return progress;
  return {
    ...progress,
    safeChoiceLockRemaining: Math.max(0, current - 1),
  };
}

export function evaluateDialogueRiskAndPersona(
  charId: RomanceCharacterId,
  choiceLabel: string,
  baseDelta: number,
  _progress: RomanceProgressDao
): DialogueRiskEvaluation {
  const pref = CHARACTER_PERSONA_PREFERENCES[charId];
  const labelLower = choiceLabel.toLowerCase();
  const charName = ROMANCE_CHARACTERS.find((c) => c.id === charId)?.name ?? charId;

  let isRisky = baseDelta < 0 || RISKY_LABEL_REGEX.test(choiceLabel);
  let personaMismatch = false;
  let effectiveDelta = baseDelta;
  let fxType: 'glitched_heart' | 'tense_shutter' | null = null;
  let riskAlert: string | null = null;

  if (pref) {
    const hasRiskyKeyword = pref.riskyKeywords.some((kw) => labelLower.includes(kw));
    if (hasRiskyKeyword) {
      personaMismatch = true;
      isRisky = true;
      effectiveDelta = -Math.abs(pref.penaltyPoints);
      fxType =
        pref.persona === 'analytical' || pref.persona === 'intellectual'
          ? 'tense_shutter'
          : 'glitched_heart';
      riskAlert = `Pelanggaran Persona (${pref.persona.toUpperCase()})! Pilihanmu bertentangan dengan prinsip ${charName} (${effectiveDelta}% Afeksi).`;
    }
  }

  if (isRisky && !fxType) {
    fxType = baseDelta <= -4 || RISKY_LABEL_REGEX.test(choiceLabel) ? 'tense_shutter' : 'glitched_heart';
    riskAlert = riskAlert || 'Pilihan Berisiko! Meningkatkan Suspicion & Jealousy karakter.';
  }

  return {
    isRisky,
    personaMismatch,
    effectiveDelta,
    riskAlert,
    fxType,
  };
}

export function applyDialogueRiskEscalation(
  charId: RomanceCharacterId,
  choiceLabel: string,
  baseDelta: number,
  progress: RomanceProgressDao,
  opts?: { isRiskyOption?: boolean; forcedTimeout?: boolean }
): DialogueRiskEscalationResult {
  const evalRes = evaluateDialogueRiskAndPersona(charId, choiceLabel, baseDelta, progress);
  const forcedTimeout = Boolean(opts?.forcedTimeout);
  const isRisky = evalRes.isRisky || Boolean(opts?.isRiskyOption) || forcedTimeout;
  const charName = ROMANCE_CHARACTERS.find((c) => c.id === charId)?.name ?? charId;

  let effectiveDelta = evalRes.effectiveDelta;
  if (forcedTimeout && effectiveDelta >= 0) {
    effectiveDelta = -6;
  }

  let suspicionDelta = 0;
  let jealousyDelta = 0;
  let nextExposure = progress.exposureRate ?? 18;
  const prevJealousyMap = { ...(progress.jealousyMap ?? {}) };
  let nextCharJealousy = prevJealousyMap[charId] ?? 0;
  let nextLockTurns = progress.safeChoiceLockRemaining ?? 0;
  let fxType = evalRes.fxType;
  let riskAlert = evalRes.riskAlert;
  let safeLockNotice: string | null = null;

  if (isRisky) {
    suspicionDelta = forcedTimeout ? 14 : evalRes.personaMismatch ? 10 : 8;
    jealousyDelta = forcedTimeout ? 18 : evalRes.personaMismatch ? 15 : 12;
    nextExposure = Math.min(100, nextExposure + suspicionDelta);
    nextCharJealousy = Math.min(100, nextCharJealousy + jealousyDelta);
    prevJealousyMap[charId] = nextCharJealousy;

    const thresholdExceeded =
      forcedTimeout ||
      nextExposure >= 65 ||
      nextCharJealousy >= 70 ||
      fxType === 'tense_shutter';

    if (thresholdExceeded) {
      fxType = 'tense_shutter';
      nextLockTurns = Math.max(nextLockTurns, 2);
      safeLockNotice = `Tense Shutter aktif! Suspicion ${nextExposure}% · Cemburu ${charName} ${nextCharJealousy}% — Opsi aman dikunci ${nextLockTurns} giliran.`;
      if (!riskAlert) {
        riskAlert = safeLockNotice;
      }
    }
  } else if (nextLockTurns > 0) {
    nextLockTurns = Math.max(0, nextLockTurns - 1);
  }

  const nextProgress: RomanceProgressDao = {
    ...progress,
    exposureRate: nextExposure,
    jealousyMap: prevJealousyMap,
    safeChoiceLockRemaining: nextLockTurns,
    socialPressureScore: isRisky
      ? Math.min(100, (progress.socialPressureScore ?? 15) + (forcedTimeout ? 11 : 7))
      : progress.socialPressureScore ?? 15,
  };

  return {
    nextProgress,
    isRisky,
    personaMismatch: evalRes.personaMismatch,
    effectiveDelta,
    suspicionDelta,
    jealousyDelta,
    safeLocked: nextLockTurns > 0,
    safeLockTurns: nextLockTurns,
    riskAlert,
    safeLockNotice,
    fxType,
  };
}

export function checkDialogueRiskThresholds(progress: RomanceProgressDao): {
  nextProgress: RomanceProgressDao;
  triggeredPenalty: 'interrogation' | 'lockdown' | null;
  alertMessage: string | null;
} {
  const maxJealousy = Math.max(...Object.values(progress.jealousyMap ?? { 0: 0 }));
  const exposure = progress.exposureRate ?? 0;

  if (exposure >= 75 && !progress.consequenceState?.activePenalty) {
    return {
      nextProgress: {
        ...progress,
        safeChoiceLockRemaining: Math.max(progress.safeChoiceLockRemaining ?? 0, 2),
        consequenceState: {
          ...progress.consequenceState,
          activePenalty: 'heat_raid',
          recoveryObjective: 'Sembunyikan perangkat kamera ilegal sebelum Dewan Pengawas memeriksa kamar!',
          triggeredDay: progress.dayCount,
        },
      },
      triggeredPenalty: 'lockdown',
      alertMessage: 'DARURAT KAMPUS! Tingkat Suspicion & Kecurigaan Dewan Pengawas mencapai 75%! Kamar di-lockdown & opsi aman dikunci sementara!',
    };
  }

  if (maxJealousy >= 80 && !progress.consequenceState?.activePenalty) {
    return {
      nextProgress: {
        ...progress,
        safeChoiceLockRemaining: Math.max(progress.safeChoiceLockRemaining ?? 0, 2),
        consequenceState: {
          ...progress.consequenceState,
          activePenalty: 'patrol_caught',
          recoveryObjective: 'Bujuk karakter yang cemburu dengan hadiah permohonan maaf (Sakura Bouquet).',
          triggeredDay: progress.dayCount,
        },
      },
      triggeredPenalty: 'interrogation',
      alertMessage: 'KECEMBURUAN KRITIS! Karakter utama mencurigai hubungan rahasiamu dan melapor ke pihak asrama!',
    };
  }

  return { nextProgress: progress, triggeredPenalty: null, alertMessage: null };
}

