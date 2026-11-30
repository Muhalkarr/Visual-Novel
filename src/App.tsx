import React, { useState } from 'react';
import { Header } from './components/Header';
import { SandboxCanvas } from './components/SandboxCanvas';
import { CodeGenerator } from './components/CodeGenerator';
import { BenchmarkComparison } from './components/BenchmarkComparison';
import { AIStudioPlaybook, PlaybookSubTab } from './components/AIStudioPlaybook';
import { LibraryEcosystem } from './components/LibraryEcosystem';
import { GettingStartedProgress } from './components/GettingStartedProgress';
import { FlutterToFlameRoadmap } from './components/FlutterToFlameRoadmap';
import {
  ProductionStudioWorkspace,
  ProductionCategory,
} from './components/ProductionStudioWorkspace';
import {
  CapturedReplaySession,
  ReplayChoiceEntry,
  appendChoiceToReplaySessionList,
  loadStoredReplaySessions,
  saveStoredReplaySessions,
} from './types/replaySession';
import {
  DEFAULT_WORLD_CHARACTER_AFFINITY,
  SaveDaoSchema,
  WorldQuestSchema,
  loadSaveDaoSchema,
  loadWorldSchema,
  saveSaveDaoSchema,
  saveWorldSchema,
} from './types/studioGameSchema';
import { codeFiles } from './data/codeTemplates';
import { BUNDLED_VISUAL_ASSETS } from './data/visualAssets';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Download,
  FileCode,
  Gamepad2,
  Layers,
  Package,
  Zap,
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('sandbox');
  const [targetedCodeFileId, setTargetedCodeFileId] = useState<string>('game_main');
  const [playbookSubTab, setPlaybookSubTab] = useState<PlaybookSubTab>('persiapan');
  const [productionCategory, setProductionCategory] = useState<ProductionCategory>('cutscene_replay');
  const [replaySessions, setReplaySessions] = useState<CapturedReplaySession[]>(() =>
    loadStoredReplaySessions()
  );
  const [activeReplaySessionId, setActiveReplaySessionId] = useState<string>(
    () => loadStoredReplaySessions()[0]?.id || 'sample_corridor_stealth'
  );
  const [worldSchema, setWorldSchema] = useState<WorldQuestSchema>(() => loadWorldSchema());
  const [saveSchema, setSaveSchema] = useState<SaveDaoSchema>(() => loadSaveDaoSchema());
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [showDevGuide, setShowDevGuide] = useState<boolean>(false);
  const [heroImgBroken, setHeroImgBroken] = useState<boolean>(false);
  const [studioModeEnabled, setStudioModeEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('flame_studio_mode_enabled_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [studioUnlockAll, setStudioUnlockAll] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('flame_studio_unlock_all_v1') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleStudioMode = (next: boolean) => {
    setStudioModeEnabled(next);
    try {
      window.localStorage.setItem('flame_studio_mode_enabled_v1', next ? 'true' : 'false');
    } catch {
      // ignore storage quota errors
    }
    if (!next) {
      setActiveTab('sandbox');
    }
  };

  const handleToggleStudioUnlockAll = (next: boolean) => {
    setStudioUnlockAll(next);
    try {
      window.localStorage.setItem('flame_studio_unlock_all_v1', next ? 'true' : 'false');
    } catch {
      // ignore storage quota errors
    }
  };

  const handleUpdateWorldSchema = (next: WorldQuestSchema) => {
    setWorldSchema(next);
    saveWorldSchema(next);
  };

  const handleUpdateSaveSchema = (next: SaveDaoSchema) => {
    setSaveSchema(next);
    saveSaveDaoSchema(next);
  };

  const handleAddReplaySession = (session: CapturedReplaySession) => {
    setReplaySessions((prev) => {
      const next = [session, ...prev.slice(0, 7)];
      saveStoredReplaySessions(next);
      return next;
    });
    setActiveReplaySessionId(session.id);
  };

  const handleLogReplayChoice = (entry: ReplayChoiceEntry) => {
    setReplaySessions((prev) => {
      const { sessions: next } = appendChoiceToReplaySessionList(prev, activeReplaySessionId, entry);
      saveStoredReplaySessions(next);
      return next;
    });
  };

  const handleSyncWorldAffinity = (
    affectionMap: Record<string, number>,
    opts?: { forceSave?: boolean }
  ) => {
    setWorldSchema((prev) => {
      const merged: Record<string, number> = {
        ...DEFAULT_WORLD_CHARACTER_AFFINITY,
        ...(prev.characterAffinity ?? {}),
      };
      let changed = false;
      Object.entries(affectionMap).forEach(([charId, score]) => {
        const clamped = Math.max(0, Math.min(100, Math.round(score)));
        if (merged[charId] !== clamped) {
          merged[charId] = clamped;
          changed = true;
        }
      });
      const nowStr = new Date().toLocaleTimeString('id-ID', { hour12: false });
      const nowMs = Date.now();
      const nextHistory = { ...(prev.characterAffinityHistory ?? {}) };

      Object.entries(merged).forEach(([charId, score]) => {
        const histList = nextHistory[charId] ? [...nextHistory[charId]] : [];
        const lastScore = histList[histList.length - 1]?.score;
        if (changed && lastScore !== score) {
          histList.push({
            timestamp: nowStr,
            recordedAtMs: nowMs,
            score,
            source: 'vn',
          });
          nextHistory[charId] = histList.slice(-24);
        }
      });

      if (!changed) {
        if (opts?.forceSave) {
          saveWorldSchema({
            ...prev,
            characterAffinity: merged,
            characterAffinityHistory: nextHistory,
          });
        }
        return prev;
      }
      const next: WorldQuestSchema = {
        ...prev,
        characterAffinity: merged,
        characterAffinityHistory: nextHistory,
      };
      saveWorldSchema(next);
      return next;
    });
  };

  const handleOpenCodeGenerator = (fileId: string) => {
    setTargetedCodeFileId(fileId);
    setActiveTab('generator');
  };

  const handleRoadmapNavigate = (
    tabId: string,
    subTab?: string,
    codeFileId?: string
  ) => {
    if (codeFileId) {
      setTargetedCodeFileId(codeFileId);
    }
    if (subTab) {
      setPlaybookSubTab(subTab as PlaybookSubTab);
    }
    setActiveTab(tabId);
  };

  const handleDownloadAllBundle = () => {
    let combinedContent = `// =====================================================================\n`;
    combinedContent += `// FLAME 2D ANDROID GAME ARCHITECTURE SUITE - STARTER PROJECT BUNDLE\n`;
    combinedContent += `// Tailored for 2D Top-Down Stealth Simulation RPG (REC-Style)\n`;
    combinedContent += `// =====================================================================\n\n`;

    codeFiles.forEach((file) => {
      combinedContent += `\n/* ===================================================================\n`;
      combinedContent += `   FILE: ${file.filename} (${file.title})\n`;
      combinedContent += `   CATEGORY: ${file.category}\n`;
      combinedContent += `   =================================================================== */\n\n`;
      combinedContent += file.content;
      combinedContent += `\n\n`;
    });

    const blob = new Blob([combinedContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `flame_2d_rec_stealth_bundle.dart`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShowExportModal(false);
  };

  return (
    <div className="min-h-screen bg-[#0a0d14] text-slate-100 flex flex-col font-['DM_Sans'] antialiased selection:bg-sky-500/30 selection:text-sky-200">
      <Header
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
        onExportAll={() => setShowExportModal(true)}
        studioModeEnabled={studioModeEnabled}
        onToggleStudioMode={handleToggleStudioMode}
        studioUnlockAll={studioUnlockAll}
        onToggleStudioUnlockAll={handleToggleStudioUnlockAll}
      />

      {/* Compact Sub-Navigation Toolbar (Studio Mode only) */}
      {studioModeEnabled && (
      <div className="border-b border-[#1e2638] bg-[#0c1018] px-4 lg:px-8">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveTab('sandbox')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors font-['Plus_Jakarta_Sans'] ${
                activeTab === 'sandbox'
                  ? 'bg-sky-500 text-slate-950 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-[#151c2b]'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Simulator Game</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('generator')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors font-['Plus_Jakarta_Sans'] ${
                activeTab === 'generator'
                  ? 'bg-sky-500 text-slate-950 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-[#151c2b]'
              }`}
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>Generator Kode Flame</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('production')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors font-['Plus_Jakarta_Sans'] ${
                activeTab === 'production'
                  ? 'bg-sky-500 text-slate-950 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-[#151c2b]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Studio Produksi</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('benchmark')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors font-['Plus_Jakarta_Sans'] ${
                activeTab === 'benchmark'
                  ? 'bg-sky-500 text-slate-950 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-[#151c2b]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Benchmark Performa</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ai-playbook')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors font-['Plus_Jakarta_Sans'] ${
                activeTab === 'ai-playbook'
                  ? 'bg-sky-500 text-slate-950 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-[#151c2b]'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Panduan AI Studio</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('libraries')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors font-['Plus_Jakarta_Sans'] ${
                activeTab === 'libraries'
                  ? 'bg-sky-500 text-slate-950 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-[#151c2b]'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Pustaka Library</span>
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400 whitespace-nowrap shrink-0">
            <span>Visual Novel</span>
            <span aria-hidden="true">·</span>
            <span>Infiltrasi Kamera Malam</span>
            <span aria-hidden="true">·</span>
            <span>Jogging &amp; Kombat</span>
          </div>
        </div>
      </div>
      )}

      {/* Main View Area (Front & Center) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-1.5 sm:px-4 lg:px-8 py-2 sm:py-5">
        {(!studioModeEnabled || activeTab === 'sandbox') && (
          <SandboxCanvas
            onOpenCodeGenerator={handleOpenCodeGenerator}
            onSaveReplaySession={handleAddReplaySession}
            onLogReplayChoice={handleLogReplayChoice}
            onOpenReplayDebugger={() => {
              setProductionCategory('cutscene_replay');
              setActiveTab('production');
            }}
            worldSchema={worldSchema}
            saveSchema={saveSchema}
            onSyncWorldAffinity={handleSyncWorldAffinity}
            onOpenStudioSchemas={() => {
              setProductionCategory('world_save_hud');
              setActiveTab('production');
            }}
            studioModeEnabled={studioModeEnabled}
            studioUnlockAll={studioUnlockAll}
          />
        )}

        {studioModeEnabled && activeTab === 'generator' && (
          <CodeGenerator initialFileId={targetedCodeFileId} />
        )}

        {studioModeEnabled && activeTab === 'production' && (
          <ProductionStudioWorkspace
            initialCategory={productionCategory}
            replaySessions={replaySessions}
            activeReplaySessionId={activeReplaySessionId}
            onSelectReplaySession={setActiveReplaySessionId}
            onImportReplaySession={handleAddReplaySession}
            worldSchema={worldSchema}
            onChangeWorldSchema={handleUpdateWorldSchema}
            saveSchema={saveSchema}
            onChangeSaveSchema={handleUpdateSaveSchema}
          />
        )}

        {studioModeEnabled && activeTab === 'benchmark' && (
          <BenchmarkComparison />
        )}

        {studioModeEnabled && activeTab === 'ai-playbook' && (
          <AIStudioPlaybook initialSubTab={playbookSubTab} />
        )}

        {studioModeEnabled && activeTab === 'libraries' && (
          <LibraryEcosystem />
        )}
      </main>

      {/* Collapsible Developer Architecture Overview & Roadmap (Studio Mode only) */}
      {studioModeEnabled && (
      <section className="border-t border-[#1e2638] bg-[#0c1018]/70 px-4 lg:px-8 py-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-200 font-['Plus_Jakarta_Sans']">
                Ringkasan Arsitektur &amp; Roadmap Flutter-Flame
              </span>
              <span aria-hidden="true">·</span>
              <span>Impeller Vulkan</span>
              <span aria-hidden="true">·</span>
              <span>Object Pooling Anti-Drop</span>
              <span aria-hidden="true">·</span>
              <span>Panduan Langkah Awal</span>
            </div>
            <button
              type="button"
              onClick={() => setShowDevGuide((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121722] border border-[#243048] hover:border-sky-500/40 text-xs font-medium text-sky-300 whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{showDevGuide ? 'Sembunyikan Panduan' : 'Buka Panduan & Roadmap'}</span>
              {showDevGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {showDevGuide && (
            <div className="mt-5 space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-[#121722] border border-[#1e2638] rounded-2xl p-5">
                <div className="lg:col-span-7 flex flex-col justify-center space-y-2.5">
                  <div className="text-xs text-sky-400 font-medium">
                    Arsitektur Game 2D Android · Flutter Impeller &amp; Flame FCS
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight font-['Plus_Jakarta_Sans']">
                    Simulasi Stealth Malam, Kehidupan Kampus &amp; Kode Modular
                  </h2>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Seluruh mekanik eksplorasi top-down, penyusupan kamar target malam, siklus waktu 24 jam, dialog visual novel, serta jogging &amp; kombat turn-based dapat dijalankan langsung di Simulator dan diekspor menjadi proyek Flutter Flame 2D.
                  </p>
                </div>
                <div className="lg:col-span-5 rounded-xl overflow-hidden border border-[#232f48] bg-[#0a0d14] relative min-h-[180px]">
                  {!heroImgBroken ? (
                    <img
                      src={BUNDLED_VISUAL_ASSETS.recPixelGameplay}
                      alt="Pratinjau Gameplay Stealth 2D"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgBroken(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-slate-900 via-[#101828] to-sky-950/60 text-center">
                      <Gamepad2 className="w-8 h-8 text-sky-400 mb-2" />
                      <span className="text-xs font-semibold text-slate-200">Pratinjau Stealth &amp; Visual Novel</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent pointer-events-none" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs text-slate-200 font-mono tabular-nums">
                    <span>Layer UI Flutter + Canvas Flame</span>
                    <span className="text-emerald-300">60 FPS Vulkan</span>
                  </div>
                </div>
              </div>

              <GettingStartedProgress onNavigateTab={(tab) => setActiveTab(tab)} />
              <FlutterToFlameRoadmap onNavigateTab={handleRoadmapNavigate} />
            </div>
          )}
        </div>
      </section>
      )}

      {/* Export Bundle Modal */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#121722] border border-[#232f48] rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#1e2638]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center">
                  <Download className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-white font-['Plus_Jakarta_Sans']">
                  Ekspor Paket Kode Flame 2D
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="text-slate-400 hover:text-white text-xs font-mono"
              >
                Tutup
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed font-['DM_Sans']">
              Anda akan mengunduh seluruh berkas arsitektur game simulasi stealth 2D ke dalam satu paket kode terintegrasi:
            </p>

            <div className="p-3 bg-[#0a0d14] rounded-xl border border-[#1e2638] space-y-1.5 text-xs font-mono text-slate-300">
              <div className="flex items-center justify-between">
                <span>&bull; rec_stealth_game.dart</span>
                <span className="text-slate-500">Game Utama Flame</span>
              </div>
              <div className="flex items-center justify-between">
                <span>&bull; npc_vision_cone.dart</span>
                <span className="text-slate-500">Logika Pandangan FOV</span>
              </div>
              <div className="flex items-center justify-between">
                <span>&bull; stealth_player.dart</span>
                <span className="text-slate-500">Pemain &amp; Pemicu Kamera</span>
              </div>
              <div className="flex items-center justify-between">
                <span>&bull; time_calendar_manager.dart</span>
                <span className="text-slate-500">Siklus Siang/Malam</span>
              </div>
              <div className="flex items-center justify-between">
                <span>&bull; dialogue_overlay_widget.dart</span>
                <span className="text-slate-500">Overlay Dialog VN</span>
              </div>
              <div className="flex items-center justify-between">
                <span>&bull; object_pool_optimizer.dart</span>
                <span className="text-slate-500">Penghemat Memori GC</span>
              </div>
              <div className="flex items-center justify-between">
                <span>&bull; pubspec.yaml</span>
                <span className="text-slate-500">Daftar Paket Flutter</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="px-4 py-2 text-xs font-medium rounded-lg text-slate-400 hover:text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDownloadAllBundle}
                className="flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Paket Lengkap (.dart)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer
        className={`border-t border-[#1e2638] bg-[#080b11] py-4 px-3 sm:px-4 lg:px-8 text-xs text-slate-500 ${
          studioModeEnabled ? '' : 'pb-24 sm:pb-6'
        }`}
      >
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 font-['DM_Sans']">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-400 font-['Plus_Jakarta_Sans']">
              {studioModeEnabled ? 'REC Campus & Flame Studio' : 'Campus Heartbeat · REC'}
            </span>
            <span aria-hidden="true">&middot;</span>
            <span>Simulasi 2D Stealth, Kehidupan Kampus &amp; Visual Novel</span>
          </div>
          {studioModeEnabled && (
            <div className="flex items-center gap-4 text-slate-400 font-mono text-[11px] tabular-nums">
              <span>Flutter &ge; 3.19</span>
              <span>Flame &ge; 1.18.0</span>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
