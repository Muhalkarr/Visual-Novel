import { ROMANCE_CHARACTERS, RomanceCharacterId, RomanceProgressDao } from '../types/studioGameSchema';

export interface DynamicSideQuest {
  id: string;
  title: string;
  description: string;
  targetCharacterId: RomanceCharacterId;
  targetRoomId: string;
  questType: 'photo_evidence' | 'secret_delivery' | 'gossip_investigation';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  coinReward: number;
  reputationReward: number;
  completed: boolean;
}

export class DynamicQuestGenerator {
  public static generateDailyQuests(progress: RomanceProgressDao): DynamicSideQuest[] {
    const day = progress.dayCount;
    const rep = progress.campusReputation;
    const quests: DynamicSideQuest[] = [];

    const charA = ROMANCE_CHARACTERS[day % ROMANCE_CHARACTERS.length];
    const charB = ROMANCE_CHARACTERS[(day + 2) % ROMANCE_CHARACTERS.length];

    quests.push({
      id: `dq_${day}_1`,
      title: `Foto Rahasia: ${charA.name}`,
      description: `Ambil foto candid ${charA.name} di ${charA.schedule.afternoon.activity} tanpa terdeteksi patroli.`,
      targetCharacterId: charA.id,
      targetRoomId: charA.schedule.afternoon.roomId,
      questType: 'photo_evidence',
      difficulty: rep > 50 ? 'Medium' : 'Easy',
      coinReward: 35 + rep * 0.5,
      reputationReward: 4,
      completed: progress.completedDateQuests?.includes(`dq_${day}_1`) ?? false,
    });

    quests.push({
      id: `dq_${day}_2`,
      title: `Kurir Paket Rahasia untuk ${charB.name}`,
      description: `Antarkan dokumen rahasia ke ${charB.schedule.morning.roomId} sebelum jam sibuk kampus.`,
      targetCharacterId: charB.id,
      targetRoomId: charB.schedule.morning.roomId,
      questType: 'secret_delivery',
      difficulty: 'Medium',
      coinReward: 50 + rep * 0.7,
      reputationReward: 6,
      completed: progress.completedDateQuests?.includes(`dq_${day}_2`) ?? false,
    });

    return quests;
  }
}
