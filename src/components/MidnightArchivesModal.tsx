import React, { useState } from 'react';
import { Archive, FileText, Headphones, Lock, Volume2, X } from 'lucide-react';
import { RomanceProgressDao } from '../types/studioGameSchema';
import { RetroAudioController } from '../engine/RetroAudioController';

interface MidnightArchivesModalProps {
  open: boolean;
  progress: RomanceProgressDao;
  audioController?: RetroAudioController;
  onClose: () => void;
}

export interface ArchiveEntry {
  id: string;
  title: string;
  category: 'audio_log' | 'classified_doc';
  summary: string;
  transcript: string;
  unlockedDay: number;
  unlockHint: string;
  audioSeed: number;
}

export const ARCHIVE_DATABASE: ArchiveEntry[] = [
  {
    id: 'arch_1',
    title: 'Log Audio #04: Transmisi Observatorium',
    category: 'audio_log',
    summary: 'Rekaman sadapan frekuensi radio yang disadap dari menara observatorium malam hari.',
    transcript:
      '[00:12] Suara tak dikenal: "Pastikan kamera sudut timur menyala penuh... target utama kita sedang menyelidiki arsip sastra."\n[00:45] Suara kedua: "Mengerti. Jika ada yang mendekat, aktifkan alarm darurat."',
    unlockedDay: 1,
    unlockHint: 'Terbuka sejak awal investigasi.',
    audioSeed: 1,
  },
  {
    id: 'arch_2',
    title: 'Dokumen Rahasia: Proyek Lensa Kampus',
    category: 'classified_doc',
    summary: 'Blueprint tata letak kamera tersembunyi di seluruh gedung asrama dan kafe.',
    transcript:
      'DIREKTIF KEAMANAN KAMPUS:\n1. Titik A (Apartemen Barat): Diawasi langsung dari studio foto.\n2. Titik B (Perpus Sastra): Manuskrip lama disimpan di balik brankas kode rahasia.\n3. Titik C (Atap Observatorium): Pusat kendali pemancar utama.',
    unlockedDay: 2,
    unlockHint: 'Dekripsi Terminal Server atau potret target Infiltrasi Malam.',
    audioSeed: 2,
  },
  {
    id: 'arch_3',
    title: 'Log Audio #09: Pengakuan Rina',
    category: 'audio_log',
    summary: 'Potongan suara percakapan telepon malam antara pengawas dan ketua klub.',
    transcript:
      '[01:05] "Aku sudah meletakkan kliping foto di kamar asrama. Semoga penyusup baru tidak menyadarinya terlalu cepat..."',
    unlockedDay: 3,
    unlockHint: 'Capai Hari #3 atau selesaikan Terminal Cipher 100%.',
    audioSeed: 3,
  },
];

export const MidnightArchivesModal: React.FC<MidnightArchivesModalProps> = ({
  open,
  progress,
  audioController,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string>(ARCHIVE_DATABASE[0].id);

  if (!open) return null;

  const decryptedSet = new Set(progress.decryptedArchiveIds ?? ['arch_1']);
  const isEntryUnlocked = (entry: ArchiveEntry) =>
    decryptedSet.has(entry.id) || progress.dayCount >= entry.unlockedDay;

  const activeEntry = ARCHIVE_DATABASE.find((e) => e.id === selectedId) ?? ARCHIVE_DATABASE[0];
  const activeUnlocked = isEntryUnlocked(activeEntry);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-[#0b0a10] border-2 border-indigo-500/50 rounded-2xl w-full max-w-4xl max-h-[86vh] flex flex-col shadow-[0_0_40px_rgba(99,102,241,0.25)] font-mono text-slate-200 overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#121118] border-b border-indigo-500/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Archive className="w-6 h-6 text-indigo-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-bold text-white tracking-wider truncate">
                Midnight Archives · Arsip Dekripsi
              </h2>
              <p className="text-[11px] text-indigo-300 truncate">
                Rekaman audio &amp; berkas rahasia hasil infiltrasi malam.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white bg-slate-800 border border-slate-700 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 flex-1 overflow-hidden">
          {/* List Sidebar */}
          <div className="border-b md:border-b-0 md:border-r border-slate-800 bg-[#0f0e15] p-3 sm:p-4 overflow-y-auto space-y-2">
            <span className="text-[10px] uppercase font-bold text-indigo-400 tracking-widest block mb-2">
              Berkas Tersedia
            </span>
            {ARCHIVE_DATABASE.map((entry) => {
              const isSelected = entry.id === selectedId;
              const unlocked = isEntryUnlocked(entry);
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedId(entry.id)}
                  className={`w-full min-h-[44px] p-3 text-left border rounded-xl flex items-start gap-3 transition-colors ${
                    isSelected
                      ? 'bg-indigo-950/50 border-indigo-500 text-white'
                      : unlocked
                        ? 'bg-[#14121c] border-slate-800 text-slate-300 hover:border-slate-700'
                        : 'bg-slate-950/60 border-slate-900 text-slate-500 hover:border-slate-800'
                  }`}
                >
                  <div className="shrink-0 mt-0.5">
                    {!unlocked ? (
                      <Lock className="w-4 h-4 text-slate-600" />
                    ) : entry.category === 'audio_log' ? (
                      <Headphones className="w-4 h-4 text-sky-400" />
                    ) : (
                      <FileText className="w-4 h-4 text-amber-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold truncate">{entry.title}</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {unlocked ? 'Terdekripsi' : `Terkunci · Hari #${entry.unlockedDay}`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Viewer Panel */}
          <div className="md:col-span-2 p-4 sm:p-6 overflow-y-auto space-y-4 bg-[#121118]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">
                  {activeEntry.category === 'audio_log'
                    ? 'Rekaman Audio Terdekripsi'
                    : 'Dokumen Investigasi'}
                </span>
                <h3 className="text-base font-bold text-white mt-0.5">{activeEntry.title}</h3>
              </div>
              {activeUnlocked && activeEntry.category === 'audio_log' && (
                <button
                  type="button"
                  onClick={() => audioController?.playArchiveAudioLog(activeEntry.audioSeed)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Putar Audio Log</span>
                </button>
              )}
            </div>

            {activeUnlocked ? (
              <>
                <p className="text-xs text-slate-300 leading-relaxed">{activeEntry.summary}</p>
                <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                  <span className="text-[10px] text-slate-400 uppercase tracking-widest block font-bold">
                    Transkrip / Isi Berkas
                  </span>
                  <pre className="text-xs text-indigo-200 font-mono whitespace-pre-wrap leading-relaxed">
                    {activeEntry.transcript.replace(/\{playerName\}/g, progress.playerName)}
                  </pre>
                </div>
              </>
            ) : (
              <div className="p-6 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 text-center space-y-2">
                <Lock className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-sm font-bold text-slate-200">Berkas Masih Terenkripsi</p>
                <p className="text-xs text-slate-400">{activeEntry.unlockHint}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
