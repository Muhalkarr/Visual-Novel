import React, { useEffect, useRef, useState } from 'react';
import {
  Code2,
  Download,
  Gamepad2,
  Settings,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  loadStudioModulePrefs,
  saveStudioModulePrefs,
} from '../types/studioGameSchema';

interface HeaderProps {
  activeTab: string;
  onTabChange: (tabId: string) => void;
  onExportAll: () => void;
  studioModeEnabled: boolean;
  onToggleStudioMode: (next: boolean) => void;
  studioUnlockAll: boolean;
  onToggleStudioUnlockAll: (next: boolean) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  onExportAll,
  studioModeEnabled,
  onToggleStudioMode,
  studioUnlockAll,
  onToggleStudioUnlockAll,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [muted, setMuted] = useState(() => loadStudioModulePrefs().muted);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onExternal = (ev: Event) => {
      const detail = (ev as CustomEvent<{ muted?: boolean }>).detail;
      if (typeof detail?.muted === 'boolean') {
        setMuted(detail.muted);
      }
    };
    const onClickOutside = (ev: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(ev.target as Node)) {
        setSettingsOpen(false);
      }
    };
    window.addEventListener('studio_prefs_updated', onExternal);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('studio_prefs_updated', onExternal);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const handleToggleAudio = () => {
    const cur = loadStudioModulePrefs();
    const nextPrefs = saveStudioModulePrefs({ ...cur, muted: !cur.muted });
    setMuted(nextPrefs.muted);
    window.dispatchEvent(new CustomEvent('studio_prefs_updated', { detail: nextPrefs }));
  };

  const navItems = [
    { id: 'sandbox', label: 'Simulator' },
    { id: 'generator', label: 'Generator' },
    { id: 'production', label: 'Studio' },
    { id: 'benchmark', label: 'Benchmark' },
    { id: 'libraries', label: 'Pustaka' },
  ];

  return (
    <header
      className={`${
        studioModeEnabled ? 'sticky top-0 z-40 py-3' : 'md:sticky md:top-0 z-30 py-2 sm:py-2.5'
      } bg-[#0a0d14]/92 backdrop-blur-md border-b border-[#1e2638] px-3 sm:px-4 lg:px-8 transition-colors`}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('sandbox')}
          className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0 group text-left"
        >
          <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-500 to-sky-600 flex items-center justify-center text-white shadow-md shadow-sky-500/20 group-hover:scale-105 transition-transform">
            <Gamepad2 className="w-4 h-4" />
          </span>
          <span className="text-base font-bold tracking-tight text-white font-['Plus_Jakarta_Sans'] whitespace-nowrap">
            {studioModeEnabled ? 'REC Campus & Flame Studio' : 'Campus Heartbeat · REC'}
          </span>
        </button>

        {/* Zone 2: Developer Navigation Links (Studio Mode only) */}
        {studioModeEnabled && (
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 font-['Plus_Jakarta_Sans'] ${
                    isActive
                      ? 'text-sky-400 border-sky-400 font-semibold'
                      : 'text-slate-400 border-transparent hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}

        {/* Zone 3: Primary Actions + Corner Settings */}
        <div className="flex items-center gap-2.5 shrink-0">
          {studioModeEnabled && (
            <button
              type="button"
              onClick={onExportAll}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-sky-400 hover:bg-sky-300 rounded-lg shadow-sm shadow-sky-400/25 transition-all active:scale-95 whitespace-nowrap shrink-0 font-['Plus_Jakarta_Sans']"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor Kode</span>
            </button>
          )}

          <div ref={popoverRef} className="relative">
            <button
              type="button"
              onClick={() => setSettingsOpen((prev) => !prev)}
              aria-label="Pengaturan"
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                studioModeEnabled
                  ? 'bg-sky-500/15 border-sky-400/50 text-sky-200 hover:bg-sky-500/25'
                  : 'bg-[#121722] border-[#243048] text-slate-200 hover:border-slate-500'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Pengaturan</span>
            </button>

            {settingsOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-xl border border-[#243048] bg-[#0e1420] p-3.5 shadow-2xl space-y-3 z-50">
                <div className="flex items-center justify-between border-b border-[#1e2638] pb-2">
                  <span className="text-xs font-bold text-white">Pengaturan Permainan</span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {studioModeEnabled ? 'STUDIO ON' : 'PLAYER MODE'}
                  </span>
                </div>

                {/* Audio Toggle */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {muted ? (
                      <VolumeX className="w-4 h-4 text-slate-400" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-emerald-400" />
                    )}
                    <div>
                      <div className="text-xs font-semibold text-slate-100">Audio &amp; Efek Suara</div>
                      <div className="text-[10px] text-slate-400">BGM Chiptune &amp; Voice Bleep</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleAudio}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-mono font-bold transition-colors ${
                      muted
                        ? 'bg-slate-800 border-slate-700 text-slate-400'
                        : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    }`}
                  >
                    {muted ? 'BISU' : 'AKTIF'}
                  </button>
                </div>

                {/* Studio Mode Toggle */}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1e2638]">
                  <div className="flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-sky-400" />
                    <div>
                      <div className="text-xs font-semibold text-slate-100">Mode Studio</div>
                      <div className="text-[10px] text-slate-400">
                        Menu developer, debug 2D &amp; generator kode
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleStudioMode(!studioModeEnabled)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-mono font-bold transition-colors ${
                      studioModeEnabled
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-[#151c2b] border-[#26334d] text-slate-300'
                    }`}
                  >
                    {studioModeEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* Testing Bypass Toggle (visible when Studio Mode is ON) */}
                {studioModeEnabled && (
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1e2638]">
                    <div className="flex items-center gap-2">
                      <Unlock className="w-4 h-4 text-amber-400" />
                      <div>
                        <div className="text-xs font-semibold text-amber-200">
                          Buka Semua Tahap (H1–H3)
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Uji fitur malam &amp; gadget tanpa menunggu hari
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleStudioUnlockAll(!studioUnlockAll)}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-mono font-bold transition-colors ${
                        studioUnlockAll
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-[#151c2b] border-[#26334d] text-slate-300'
                      }`}
                    >
                      {studioUnlockAll ? 'ON' : 'OFF'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
