import {
  CASE_BOARD_LINKS,
  RomanceCharacterId,
  RomanceProgressDao,
  ROMANCE_CHARACTERS,
} from '../types/studioGameSchema';

export interface CampusGossipEntry {
  id: string;
  charId: RomanceCharacterId;
  charName: string;
  headline: string;
  message: string;
  isHelpfulClue: boolean;
  dayCount: number;
}

export interface SocialPressureGatingStatus {
  pressureScore: number;
  tierLabel: string;
  missionRestricted: boolean;
  restrictionReason: string | null;
  socialPerkLabel: string | null;
}

export function evaluateSocialPressureGating(
  progress: RomanceProgressDao
): SocialPressureGatingStatus {
  const pressureScore = Math.max(
    0,
    Math.min(
      100,
      Math.round((progress.socialPressureScore ?? 15) * 0.6 + (progress.exposureRate ?? 18) * 0.4)
    )
  );
  const rep = progress.campusReputation ?? 20;

  if (pressureScore >= 72 || (progress.exposureRate ?? 0) >= 82) {
    return {
      pressureScore,
      tierLabel: 'Pengawasan Ketat Dewan',
      missionRestricted: true,
      restrictionReason:
        'Tekanan sosial terlalu tinggi—infiltrasi tingkat lanjut diawasi ketat. Turunkan heat lewat Kencan/Alibi.',
      socialPerkLabel: null,
    };
  }

  if (rep >= 45 && pressureScore < 45) {
    return {
      pressureScore,
      tierLabel: 'Dipercaya Mahasiswa',
      missionRestricted: false,
      restrictionReason: null,
      socialPerkLabel: 'Reputasi bersih membuka bocoran gosip akurat & bonus informasi CaseMap.',
    };
  }

  return {
    pressureScore,
    tierLabel: pressureScore >= 45 ? 'Waspada Rumor' : 'Kondusif',
    missionRestricted: false,
    restrictionReason: null,
    socialPerkLabel: null,
  };
}

export function generateCampusGossip(progress: RomanceProgressDao): CampusGossipEntry | null {
  const suspicion = progress.exposureRate ?? 0;
  const pressure = progress.socialPressureScore ?? 15;
  const isSuspicious = suspicion >= 50 || pressure >= 60;
  const randomChar = ROMANCE_CHARACTERS[Math.floor(Math.random() * ROMANCE_CHARACTERS.length)];
  const aff = progress.affectionMap[randomChar.id] ?? 30;
  const link = CASE_BOARD_LINKS.find((l) => l.charId === randomChar.id);

  if (isSuspicious && Math.random() < 0.68) {
    return {
      id: `gossip_${Date.now()}`,
      charId: randomChar.id,
      charName: randomChar.name,
      headline: 'Rumor Miring Koridor Kampus',
      message: `${randomChar.name} berbisik bahwa penjaga mengubah jadwal patroli ke arah berkebalikan malam ini. (Hati-hati: gosip saat kecurigaan tinggi bisa menyesatkan!)`,
      isHelpfulClue: false,
      dayCount: progress.dayCount,
    };
  }

  if (aff >= 45 && link) {
    return {
      id: `gossip_${Date.now()}`,
      charId: randomChar.id,
      charName: randomChar.name,
      headline: `Petunjuk Kasus · ${link.codename}`,
      message: `${randomChar.name} membocorkan petunjuk nyata: "${link.connectionToMystery}" (Target: ${link.targetRoomLabel}).`,
      isHelpfulClue: true,
      dayCount: progress.dayCount,
    };
  }

  return {
    id: `gossip_${Date.now()}`,
    charId: randomChar.id,
    charName: randomChar.name,
    headline: 'Obrolan Hangat Kampus',
    message: `${randomChar.name} membahas kabar terbaru klub kampus dan menyebut kamera tambahan sering aktif sekitar pukul 23:00.`,
    isHelpfulClue: true,
    dayCount: progress.dayCount,
  };
}
