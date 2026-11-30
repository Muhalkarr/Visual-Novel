/**
 * PrologueDirector: Immersive introductory story director allowing the player
 * to choose their protagonist background motivation (Mysterious Photographer with a hidden past, etc.)
 * and setting up initial romance & investigation stats.
 */

import React, { useState } from 'react';
import { Camera, ShieldAlert, Sparkles, UserCheck } from 'lucide-react';
import { RomanceProgressDao } from '../types/studioGameSchema';

export type PrologueBackgroundType =
  | 'mysterious_photographer'
  | 'independent_journalist'
  | 'scholarship_student';

export interface PrologueDirectorProps {
  open: boolean;
  playerName: string;
  onComplete: (background: PrologueBackgroundType, finalName: string) => void;
}

export const PrologueDirector: React.FC<PrologueDirectorProps> = ({
  open,
  playerName,
  onComplete,
}) => {
  const [step, setStep] = useState<number>(1);
  const [nameInput, setNameInput] = useState<string>(playerName || 'Nita');
  const [selectedBg, setSelectedBg] = useState<PrologueBackgroundType>('mysterious_photographer');

  if (!open) return null;

  const backgrounds: Array<{
    id: PrologueBackgroundType;
    title: string;
    subtitle: string;
    bonus: string;
    desc: string;
  }> = [
    {
      id: 'mysterious_photographer',
      title: 'Fotografer Misterius dengan Masa Lalu Tersembunyi',
      subtitle: 'Keahlian Lensa & Intai Tingkat Lanjut',
      bonus: '+15% Durasi Viewfinder · +25 Stealth Points Awal',
      desc: 'Kamu tiba di kampus dengan kamera DSLR antik dan rahasia kelam dari investigasi sebelumnya. Tak ada yang tahu niat aslimu.',
    },
    {
      id: 'independent_journalist',
      title: 'Jurnalis Investigasi Independen',
      subtitle: 'Kecepatan Retas & Analisis Clue',
      bonus: '+¢50 Koin Saku Awal · +10% Reputasi Kampus',
      desc: 'Membongkar konspirasi Dewan Pengawas adalah misi pribadi. Setiap petunjuk foto adalah senjata utama.',
    },
    {
      id: 'scholarship_student',
      title: 'Mahasiswa Beasiswa Teladan',
      subtitle: 'Afinitas Sosial & Redam Heat Cepat',
      bonus: '+15% Kecepatan Afeksi NPC · Diskon Sewa Asrama',
      desc: 'Menjaga nilai dan hubungan baik sambil menyusup diam-diam di malam hari demi bertahan hidup.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
      <div className="w-full max-w-xl rounded-2xl border-2 border-sky-500/50 bg-[#0b0f19] p-6 text-slate-100 shadow-2xl space-y-5">
        {step === 1 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
              <Camera className="w-6 h-6 text-sky-400" />
              <div>
                <h3 className="text-lg font-bold text-white">Prolog Kampus · Asal-Usul Penyamaran</h3>
                <p className="text-xs text-sky-300">Campus Heartbeat · REC Interactive Storytelling</p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-slate-300">
              Paket misterius tiba di depan pintu kamarmu pada senja pertama semester baru. Di dalamnya terdapat kamera DSLR tua, peta kampus dengan tanda merah rahasia, dan sebuah pesan anonim: <span className="text-amber-300 font-semibold">&quot;Dewan Pengawas mengawasi setiap gerak-gerik kalian. Abadikan kebenaran sebelum mereka membungkammu.&quot;</span>
            </p>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5 space-y-3">
              <label className="block text-xs font-mono uppercase tracking-wider text-slate-300">
                Siapa nama panggilanmu di kampus?
              </label>
              <input
                type="text"
                maxLength={20}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                placeholder="Masukkan nama..."
              />
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full rounded-xl bg-sky-600 py-3 text-sm font-bold text-white hover:bg-sky-500 transition-colors shadow-lg"
            >
              Lanjutkan ke Latar Belakang Tokoh →
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
              <Sparkles className="w-6 h-6 text-amber-400" />
              <div>
                <h3 className="text-lg font-bold text-white">Tentukan Latar Belakang Motivasi</h3>
                <p className="text-xs text-amber-300">Pilihan ini menentukan bonus awal penyelidikanmu</p>
              </div>
            </div>

            <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
              {backgrounds.map((bg) => {
                const active = selectedBg === bg.id;
                return (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setSelectedBg(bg.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                      active
                        ? 'border-sky-400 bg-sky-950/40 ring-1 ring-sky-400'
                        : 'border-slate-800 bg-slate-900/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white text-sm">{bg.title}</span>
                      <span className="font-mono text-[11px] text-amber-300">{bg.subtitle}</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-300 leading-snug">{bg.desc}</p>
                    <div className="mt-2 text-[11px] font-mono text-emerald-300 bg-emerald-950/40 px-2.5 py-1 rounded border border-emerald-500/30">
                      {bg.bonus}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-300 hover:bg-slate-700"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={() => onComplete(selectedBg, nameInput.trim() || 'Nita')}
                className="flex-1 rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors shadow-lg"
              >
                ★ Mulai Investigasi Kampus
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
