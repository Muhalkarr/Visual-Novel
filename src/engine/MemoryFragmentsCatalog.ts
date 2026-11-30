import {
  CampusGazetteEntry,
  RomanceCharacterId,
  RomanceProgressDao,
} from '../types/studioGameSchema';

export interface MemoryFragmentDef {
  id: string;
  title: string;
  linkedCharId: RomanceCharacterId;
  roomId: string;
  locationLabel: string;
  clueText: string;
  audioPromptLabel: string;
  freqs: number[];
}

export const MEMORY_FRAGMENTS_CATALOG: MemoryFragmentDef[] = [
  {
    id: 'frag_dorm_lens',
    title: 'Fragmen #01 · Lensa Retak Musim Lalu',
    linkedCharId: 'yuna_pixel',
    roomId: 'campus_dorm',
    locationLabel: 'Kamar Apartemen / Yuna',
    clueText: 'Kilasan ingatan: Kamera DSLR tua ini dulu milik kakak tingkatmu yang menghilang saat menyelidiki Dewan Pengawas.',
    audioPromptLabel: 'Suara Klik Rana Tua & Hujan Senja',
    freqs: [330, 392, 493.88, 392, 329.63],
  },
  {
    id: 'frag_park_shutter',
    title: 'Fragmen #02 · Bangku Taman Tengah Malam',
    linkedCharId: 'rina_romance',
    roomId: 'campus_park',
    locationLabel: 'Taman Kampus / Ruang Rina',
    clueText: 'Suara rekaman lama Rina: "Jangan pernah percayai daftar inventaris resmi klub fotografi—ada kamera tambahan di sayap timur."',
    audioPromptLabel: 'Rekaman Kaset Klub Fotografi',
    freqs: [440, 523.25, 659.25, 587.33, 440],
  },
  {
    id: 'frag_cafe_receipt',
    title: 'Fragmen #03 · Struk Kopi Jam 02:00',
    linkedCharId: 'nadia_cafe',
    roomId: 'campus_cafe',
    locationLabel: 'Kafe Senja / Studio Nadia',
    clueText: 'Aroma espresso membangkitkan ingatan tentang malam kamu menandatangani surat penyamaran sebagai mahasiswa baru.',
    audioPromptLabel: 'Denting Gelas & Bisikan Kasir',
    freqs: [293.66, 349.23, 440, 392, 349.23],
  },
  {
    id: 'frag_library_cipher',
    title: 'Fragmen #04 · Catatan Kaki Manuskrip',
    linkedCharId: 'kaede_lit',
    roomId: 'campus_library',
    locationLabel: 'Perpustakaan Sastra / Kaede',
    clueText: 'Tinta merah di halaman terakhir Karamazov menyebut kode brankas yang sama dengan sandi kameramu.',
    audioPromptLabel: 'Gema Halaman Kertas & Kunci Besi',
    freqs: [261.63, 311.13, 392, 466.16, 392],
  },
  {
    id: 'frag_obs_signal',
    title: 'Fragmen #05 · Akord di Tengah Statik',
    linkedCharId: 'kaito_music',
    roomId: 'campus_observatory',
    locationLabel: 'Atap Observatorium / Kaito',
    clueText: 'Melodi gitar Kaito ternyata memakai pola nada yang sama dengan kode verifikasi pemancar Dewan Pengawas!',
    audioPromptLabel: 'Akord Gitar & Gelombang Radio',
    freqs: [392, 493.88, 587.33, 783.99, 659.25],
  },
  {
    id: 'frag_darkroom_truth',
    title: 'Fragmen #06 · Negatif Film Terakhir',
    linkedCharId: 'rina_romance',
    roomId: 'infil_rina_room',
    locationLabel: 'Infiltrasi Malam',
    clueText: 'Bayangan di foto negatif memperlihatkan siluetmu sendiri berdiri di Observatorium setahun sebelum semester ini dimulai.',
    audioPromptLabel: 'Denyut Jantung & Proyektor Film',
    freqs: [220, 261.63, 329.63, 440, 220],
  },
];

export function pushCampusGazetteEntry(
  progress: RomanceProgressDao,
  entry: Omit<CampusGazetteEntry, 'id' | 'dayCount' | 'timestamp'>
): RomanceProgressDao {
  const nowStr = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const fullEntry: CampusGazetteEntry = {
    id: `gaz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    dayCount: progress.dayCount,
    timestamp: nowStr,
    ...entry,
  };
  return {
    ...progress,
    campusGazetteLog: [fullEntry, ...(progress.campusGazetteLog ?? [])].slice(0, 15),
  };
}

export function tryUnlockMemoryFragmentForContext(
  progress: RomanceProgressDao,
  roomId: string,
  charId?: RomanceCharacterId
): { nextProgress: RomanceProgressDao; unlocked: MemoryFragmentDef | null } {
  const existing = progress.unlockedMemoryFragments ?? [];
  const candidate =
    MEMORY_FRAGMENTS_CATALOG.find(
      (f) =>
        !existing.includes(f.id) &&
        (f.roomId === roomId ||
          (charId && f.linkedCharId === charId) ||
          (roomId.startsWith('infil_') && f.roomId === roomId))
    ) ??
    MEMORY_FRAGMENTS_CATALOG.find((f) => !existing.includes(f.id)) ??
    null;

  if (!candidate) {
    return { nextProgress: progress, unlocked: null };
  }

  return {
    unlocked: candidate,
    nextProgress: {
      ...progress,
      unlockedMemoryFragments: [...existing, candidate.id],
    },
  };
}
