import React from 'react';
import { Award, ShieldCheck, Sparkles, UserCheck, X } from 'lucide-react';
import { RomanceProgressDao } from '../types/studioGameSchema';

export type AliasIdentityId = 'casual_student' | 'stealth_operative' | 'formal_rep';

export interface AliasIdentityDef {
  id: AliasIdentityId;
  name: string;
  subtitle: string;
  description: string;
  affinityBonusPct: number;
  suspicionReductionPct: number;
  icon: string;
}

export const ALIAS_IDENTITIES: AliasIdentityDef[] = [
  {
    id: 'casual_student',
    name: 'Mahasiswa Santai',
    subtitle: 'Atribut Harian Kampus',
    description: 'Pakaian kasual standar kampus. Sangat natural saat mengobrol di Kafe Senja dan taman.',
    affinityBonusPct: 10,
    suspicionReductionPct: 0,
    icon: '☕',
  },
  {
    id: 'stealth_operative',
    name: 'Agen Infiltrasi Hitam',
    subtitle: 'Jaket Hoodie Tengah Malam',
    description: 'Menurunkan deteksi patroli malam dan mempercepat aksi pembobolan, namun kurang disukai saat kencan siang.',
    affinityBonusPct: -5,
    suspicionReductionPct: 25,
    icon: '🕶️',
  },
  {
    id: 'formal_rep',
    name: 'Perwakilan Dewan Mahasiswa',
    subtitle: 'Jas Resmi & Kacamata',
    description: 'Meningkatkan rasa hormat NPC dari kalangan akademis dan menurunkan risiko investigasi Dewan Pengawas.',
    affinityBonusPct: 15,
    suspicionReductionPct: 15,
    icon: '👔',
  },
];

interface AliasIdentityModalProps {
  open: boolean;
  progress: RomanceProgressDao;
  onClose: () => void;
  onSelectAlias: (aliasId: AliasIdentityId) => void;
  activeAliasId: AliasIdentityId;
}

export const AliasIdentityModal: React.FC<AliasIdentityModalProps> = ({
  open,
  progress,
  onClose,
  onSelectAlias,
  activeAliasId,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#121118] border-2 border-amber-500/50 w-full max-w-xl max-h-[85vh] flex flex-col shadow-[0_0_30px_rgba(245,158,11,0.25)] font-mono text-slate-200">
        <div className="px-6 py-4 bg-[#181622] border-b border-amber-500/35 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <UserCheck className="w-6 h-6 text-amber-400" />
            <div>
              <h2 className="text-lg font-bold text-white tracking-wider">PILIHAN ALIAS &amp; KOSTUM PERSONA</h2>
              <p className="text-xs text-amber-300">Ganti identitas penyamaran untuk mempengaruhi reaksi sosial NPC.</p>
            </div>
          </div>
          <button onClick={onClose} type="button" className="p-1 text-slate-400 hover:text-white bg-slate-800 border border-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-3">
          {ALIAS_IDENTITIES.map((item) => {
            const isActive = activeAliasId === item.id;
            return (
              <div
                key={item.id}
                onClick={() => onSelectAlias(item.id)}
                className={`p-4 border rounded-xl cursor-pointer transition-all flex items-center justify-between gap-4 ${
                  isActive
                    ? 'bg-amber-950/40 border-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.3)]'
                    : 'bg-[#181622] border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="text-3xl p-2 bg-slate-900 border border-slate-800 rounded-lg">{item.icon}</div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-white">{item.name}</h3>
                      {isActive && (
                        <span className="text-[10px] font-bold text-amber-300 bg-amber-950 px-2 py-0.5 border border-amber-500/50">
                          AKTIF
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-amber-400/80">{item.subtitle}</p>
                    <p className="text-xs text-slate-300 mt-1">{item.description}</p>
                  </div>
                </div>

                <div className="shrink-0 text-right space-y-1">
                  <div className="text-[11px] text-emerald-400">Afeksi: +{item.affinityBonusPct}%</div>
                  <div className="text-[11px] text-sky-400">Peredam: -{item.suspicionReductionPct}%</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
