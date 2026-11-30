import { RomanceProgressDao, StealthSkillTree } from '../types/studioGameSchema';

export interface SkillNodeDef {
  key: keyof StealthSkillTree;
  title: string;
  description: string;
  maxLevel: number;
  costCoinsPerLevel: number;
  effectPerLevel: string;
}

export const SKILL_TREE_NODES: SkillNodeDef[] = [
  {
    key: 'quickHands',
    title: 'Quick Hands (Peretasan Cepat)',
    description: 'Mempercepat durasi peretasan CCTV dan terminal server sebesar 25% per level.',
    maxLevel: 3,
    costCoinsPerLevel: 45,
    effectPerLevel: '+25% Kecepatan Hack / CCTV Disable',
  },
  {
    key: 'shadowStep',
    title: 'Shadow Step (Langkah Bayangan)',
    description: 'Mereduksi tingkat kecurigaan (suspicion heat) dan radius deteksi penjaga.',
    maxLevel: 3,
    costCoinsPerLevel: 50,
    effectPerLevel: '-14% Radiasi Deteksi Penjaga per Level',
  },
  {
    key: 'silentShutter',
    title: 'Silent Shutter (Shutter Kamera Senyap)',
    description: 'Mengurangi suara dan panas kecurigaan saat mengambil foto rahasia.',
    maxLevel: 3,
    costCoinsPerLevel: 40,
    effectPerLevel: '-15% Suspicion Heat per Jepretan',
  },
  {
    key: 'lockpickMastery',
    title: 'Lockpick Mastery (Keahlian Kunci)',
    description: 'Meningkatkan tingkat keberhasilan pembobolan pintu dan akses rahasia.',
    maxLevel: 3,
    costCoinsPerLevel: 55,
    effectPerLevel: '+20% Keberhasilan Lockpick Mini-Game',
  },
];

export class SkillTreeManager {
  public static getSkillLevel(progress: RomanceProgressDao, key: keyof StealthSkillTree): number {
    return progress.stealthSkills?.[key] ?? 0;
  }

  public static upgradeSkill(
    progress: RomanceProgressDao,
    key: keyof StealthSkillTree
  ): { ok: boolean; message: string; nextProgress: RomanceProgressDao } {
    const node = SKILL_TREE_NODES.find((n) => n.key === key);
    if (!node) return { ok: false, message: 'Skill tidak ditemukan.', nextProgress: progress };

    const curLv = this.getSkillLevel(progress, key);
    if (curLv >= node.maxLevel) {
      return { ok: false, message: `${node.title} sudah mencapai level maksimal (Lv.${node.maxLevel}).`, nextProgress: progress };
    }

    const cost = node.costCoinsPerLevel * (curLv + 1);
    if (progress.allowanceCoins < cost) {
      return {
        ok: false,
        message: `Koin kurang: butuh ¢${cost} untuk upgrade ${node.title} ke Lv.${curLv + 1}.`,
        nextProgress: progress,
      };
    }

    const nextSkills: StealthSkillTree = {
      ...(progress.stealthSkills ?? { lockpickMastery: 0, shadowStep: 0, silentShutter: 0, quickHands: 0 }),
      [key]: curLv + 1,
    };

    return {
      ok: true,
      message: `${node.title} berhasil ditingkatkan ke Lv.${curLv + 1}!`,
      nextProgress: {
        ...progress,
        allowanceCoins: progress.allowanceCoins - cost,
        stealthSkills: nextSkills,
      },
    };
  }

  public static getSocialButterflyMultiplier(progress: RomanceProgressDao): number {
    const quickHandsLv = this.getSkillLevel(progress, 'quickHands');
    return 1.0 + quickHandsLv * 0.15; // 15% bonus affection/rewards per level
  }
}
