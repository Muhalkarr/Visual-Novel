import {
  CampusGazetteEntry,
  RomanceCharacterId,
  RomanceProgressDao,
} from '../types/studioGameSchema';

export interface EmergentCampusEventDef {
  id: string;
  title: string;
  description: string;
  targetRoomId: string;
  targetRoomLabel: string;
  charId: RomanceCharacterId;
  durationSec: number;
  actionLabel: string;
  rewardCoins: number;
  rewardAffinity: number;
  pressureDeltaOnWin: number;
  pressureDeltaOnFail: number;
  suspicionPenaltyOnFail: number;
  gazetteWinHeadline: string;
  gazetteFailHeadline: string;
}

export interface ActiveEmergentEvent extends EmergentCampusEventDef {
  spawnedAtMs: number;
  remainingSec: number;
}

const EMERGENT_EVENT_TEMPLATES: EmergentCampusEventDef[] = [
  {
    id: 'evt_secret_courier',
    title: 'Kurir Rahasia di Taman Kampus',
    description: 'Seseorang menitipkan koper hitam di bangku taman. Foto atau amati sebelum ia menghilang!',
    targetRoomId: 'campus_park',
    targetRoomLabel: 'Taman Kampus',
    charId: 'rina_romance',
    durationSec: 45,
    actionLabel: 'Amati & Rekam Bukti',
    rewardCoins: 28,
    rewardAffinity: 8,
    pressureDeltaOnWin: -6,
    pressureDeltaOnFail: 8,
    suspicionPenaltyOnFail: 6,
    gazetteWinHeadline: 'SOSOK MISTERIUS TEREKAM: Bukti Transaksi Taman Kampus Bocor',
    gazetteFailHeadline: 'KECOCOLAN! Kurir Rahasia Menghilang Tanpa Jejak di Taman',
  },
  {
    id: 'evt_cafe_whisper',
    title: 'Bisikan Meja Belakang Kafe Senja',
    description: 'Dua informan Dewan Pengawas sedang berdiskusi di sudut kafe. Dengarkan alibi mereka!',
    targetRoomId: 'campus_cafe',
    targetRoomLabel: 'Kafe Senja',
    charId: 'nadia_cafe',
    durationSec: 50,
    actionLabel: 'Sadap Meja Sudut',
    rewardCoins: 24,
    rewardAffinity: 9,
    pressureDeltaOnWin: -8,
    pressureDeltaOnFail: 7,
    suspicionPenaltyOnFail: 5,
    gazetteWinHeadline: 'BISIKAN KAFE SENJA: Nama Pengawas Malam Mulai Terkuak',
    gazetteFailHeadline: 'SUASANA TEGANG DI KAFE: Pengunjung Mengeluh Diawasi Orang Asing',
  },
  {
    id: 'evt_library_cipher',
    title: 'Rak Terlarang Perpustakaan Terbuka',
    description: 'Petugas arsip meninggalkan kunci ruang manuskrip sebentar. Ini kesempatan emas!',
    targetRoomId: 'campus_library',
    targetRoomLabel: 'Perpustakaan Sastra',
    charId: 'kaede_lit',
    durationSec: 45,
    actionLabel: 'Salin Arsip Terlarang',
    rewardCoins: 32,
    rewardAffinity: 10,
    pressureDeltaOnWin: -5,
    pressureDeltaOnFail: 10,
    suspicionPenaltyOnFail: 8,
    gazetteWinHeadline: 'ARSIP TERLARANG BOCOR: Dokumen Lama Dewan Pengawas Beredar',
    gazetteFailHeadline: 'ALARM PERPUSTAKAAN: Seseorang Hampir Tertangkap di Rak Terlarang',
  },
  {
    id: 'evt_observatory_signal',
    title: 'Sinyal Radio Darurat Observatorium',
    description: 'Frekuensi gelap berbunyi dari antena atap. Rekam sinyalnya bersama Kaito!',
    targetRoomId: 'campus_observatory',
    targetRoomLabel: 'Atap Observatorium',
    charId: 'kaito_music',
    durationSec: 55,
    actionLabel: 'Tangkap Frekuensi',
    rewardCoins: 35,
    rewardAffinity: 10,
    pressureDeltaOnWin: -7,
    pressureDeltaOnFail: 9,
    suspicionPenaltyOnFail: 7,
    gazetteWinHeadline: 'SINYAL HANTU ATAP KAMPUS: Frekuensi Ilegal Berhasil Dilacak',
    gazetteFailHeadline: 'GANGGUAN RADIO KAMPUS: Sinyal Misterius Hilang Sebelum Direkam',
  },
  {
    id: 'evt_dorm_drop',
    title: 'Paket Anonim di Lorong Apartemen',
    description: 'Amplop tersegel jatuh di depan kamar Yuna. Amankan sebelum disita keamanan asrama!',
    targetRoomId: 'campus_dorm',
    targetRoomLabel: 'Kamar Apartemen',
    charId: 'yuna_pixel',
    durationSec: 40,
    actionLabel: 'Amankan Amplop',
    rewardCoins: 22,
    rewardAffinity: 8,
    pressureDeltaOnWin: -6,
    pressureDeltaOnFail: 7,
    suspicionPenaltyOnFail: 5,
    gazetteWinHeadline: 'AMPLOP BERSEGEL: Petunjuk Baru Ditemukan di Lorong Apartemen',
    gazetteFailHeadline: 'PATROLI ASRAMA KETAT: Paket Mencurigakan Disita Penjaga',
  },
];

export function spawnEmergentCampusEvent(
  progress: RomanceProgressDao,
  slotKey: string,
  excludeEventId?: string
): ActiveEmergentEvent {
  const pool = EMERGENT_EVENT_TEMPLATES.filter((e) => e.id !== excludeEventId);
  const seed = Math.abs(
    (progress.dayCount * 17 +
      (progress.campusReputation ?? 20) +
      slotKey.length * 13 +
      Math.floor(Date.now() / 1000)) %
      pool.length
  );
  const picked = pool[seed] ?? EMERGENT_EVENT_TEMPLATES[0];
  return {
    ...picked,
    spawnedAtMs: Date.now(),
    remainingSec: picked.durationSec,
  };
}

export function resolveEmergentCampusEvent(
  progress: RomanceProgressDao,
  event: EmergentCampusEventDef,
  succeeded: boolean
): { nextProgress: RomanceProgressDao; gazetteEntry: CampusGazetteEntry } {
  const nowStr = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const currentAff = progress.affectionMap[event.charId] ?? 30;
  const currentPressure = progress.socialPressureScore ?? 15;
  const currentExposure = progress.exposureRate ?? 18;

  const nextPressure = Math.max(
    0,
    Math.min(
      100,
      currentPressure + (succeeded ? event.pressureDeltaOnWin : event.pressureDeltaOnFail)
    )
  );
  const nextExposure = Math.max(
    0,
    Math.min(100, currentExposure + (succeeded ? -4 : event.suspicionPenaltyOnFail))
  );
  const nextCoins = Math.max(0, progress.allowanceCoins + (succeeded ? event.rewardCoins : 0));
  const nextAff = Math.max(
    0,
    Math.min(100, currentAff + (succeeded ? event.rewardAffinity : -3))
  );

  const gazetteEntry: CampusGazetteEntry = {
    id: `gaz_evt_${Date.now()}`,
    dayCount: progress.dayCount,
    timestamp: nowStr,
    category: succeeded ? 'event' : 'blunder',
    headline: succeeded ? event.gazetteWinHeadline : event.gazetteFailHeadline,
    summary: succeeded
      ? `${event.title} di ${event.targetRoomLabel} tuntas (+¢${event.rewardCoins}, Afeksi +${event.rewardAffinity}%).`
      : `${event.title} gagal diselesaikan tepat waktu sehingga memicu kecurigaan kampus.`,
    impactLabel: succeeded
      ? `¢+${event.rewardCoins} · Tekanan ${event.pressureDeltaOnWin}`
      : `Kecurigaan +${event.suspicionPenaltyOnFail}%`,
  };

  return {
    gazetteEntry,
    nextProgress: {
      ...progress,
      allowanceCoins: nextCoins,
      socialPressureScore: nextPressure,
      exposureRate: nextExposure,
      campusReputation: Math.max(
        0,
        Math.min(100, progress.campusReputation + (succeeded ? 4 : -3))
      ),
      affectionMap: {
        ...progress.affectionMap,
        [event.charId]: nextAff,
      },
      campusGazetteLog: [gazetteEntry, ...(progress.campusGazetteLog ?? [])].slice(0, 15),
    },
  };
}
