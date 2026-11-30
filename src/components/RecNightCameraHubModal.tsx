import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  Camera,
  CheckCircle2,
  Cpu,
  Crosshair,
  EyeOff,
  Flame,
  HardDrive,
  KeyRound,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Scissors,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  Trophy,
  UploadCloud,
  Video,
  X,
} from 'lucide-react';
import { RetroAudioController } from '../engine/RetroAudioController';
import { TimeSlotKey } from '../engine/VisualNovelRelationshipEngine';
import {
  NIGHT_CAMERA_CONTRACTS,
  NightCameraContract,
  applyCameraUpgrade,
  applyControlHiddenCamera,
  applyCraftPhotoAlibi,
  applyDailyCampusTubeScoreUpdate,
  applyEditMediaClip,
  applyScrubPhotoExif,
  applyStealthSkillUpgrade,
  applyUploadMediaEntry,
  applyUseDailySupply,
  calculateMediaUploadPayout,
  getActiveRumorDef,
  getCameraEffectiveSpecs,
  getCameraUpgradeCost,
  getCampusTubeLeaderboard,
  getEffectiveStudentStats,
  getVipTierDef,
  harvestHiddenCamerasTick,
  recordCapturedNightMedia,
  resolveMediaBlackmailNegotiation,
} from '../engine/RecLifeCycleManager';
import {
  ClipEditFilter,
  ClipEditHookStyle,
  NIGHT_RUMORS_CATALOG,
  RomanceProgressDao,
  STEALTH_SKILL_TREE_NODES,
  VANTAGE_SPOTS_CATALOG,
} from '../types/studioGameSchema';

type CameraHubTab = 'missions' | 'upload' | 'recon_spycams' | 'upgrades' | 'rivals_rumors';

interface RecNightCameraHubModalProps {
  isOpen: boolean;
  progress: RomanceProgressDao;
  slotKey: TimeSlotKey;
  activeRoomId: string;
  audioController?: RetroAudioController;
  onUpdateProgress: (next: RomanceProgressDao) => void;
  onLaunchNightMission: (roomId: string, contractTitle: string) => void;
  onToast: (title: string, detail: string, tone: 'info' | 'success' | 'warning') => void;
  onClose: () => void;
}

export const RecNightCameraHubModal: React.FC<RecNightCameraHubModalProps> = ({
  isOpen,
  progress,
  slotKey,
  activeRoomId,
  audioController,
  onUpdateProgress,
  onLaunchNightMission,
  onToast,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<CameraHubTab>('missions');
  const [lastSuspicionPct, setLastSuspicionPct] = useState<number>(0);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState<number>(0);
  const [blackmailOpenId, setBlackmailOpenId] = useState<string | null>(null);
  const [editOpenId, setEditOpenId] = useState<string | null>(null);
  const [editHookStyle, setEditHookStyle] = useState<ClipEditHookStyle>('viral_scoop');
  const [editFilter, setEditFilter] = useState<ClipEditFilter>('night_lut');
  const [editTrimPct, setEditTrimPct] = useState<number>(88);
  const uploadTimerRef = useRef<number | null>(null);
  const latestProgressRef = useRef<RomanceProgressDao>(progress);

  useEffect(() => {
    latestProgressRef.current = progress;
  }, [progress]);

  const specs = useMemo(
    () =>
      getCameraEffectiveSpecs(
        progress.cameraGear,
        progress.stealthSkills,
        progress.rentState.vipTier
      ),
    [progress.cameraGear, progress.stealthSkills, progress.rentState.vipTier]
  );
  const effStats = useMemo(() => getEffectiveStudentStats(progress), [progress]);
  const activeRumor = useMemo(() => getActiveRumorDef(progress), [progress]);
  const leaderboard = useMemo(() => getCampusTubeLeaderboard(progress), [progress]);
  const vipDef = useMemo(() => getVipTierDef(progress.rentState.vipTier), [progress.rentState.vipTier]);

  const pendingMedia = progress.capturedMediaQueue.filter((m) => !m.uploaded);
  const uploadedMedia = progress.capturedMediaQueue.filter((m) => m.uploaded);

  useEffect(() => {
    return () => {
      if (uploadTimerRef.current !== null) {
        window.clearInterval(uploadTimerRef.current);
        uploadTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      if (uploadTimerRef.current !== null) {
        window.clearInterval(uploadTimerRef.current);
        uploadTimerRef.current = null;
      }
      setUploadingId(null);
      setUploadPct(0);
      setBlackmailOpenId(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleQuickCaptureContract = (contract: NightCameraContract) => {
    if (progress.stamina < 12) {
      audioController?.playMenuSelect('back');
      onToast('Stamina Rendah', 'Butuh 12⚡ Stamina untuk menyusup & merekam misi malam.', 'warning');
      return;
    }

    const effectiveRiskPct = Math.max(
      4,
      Math.round(
        contract.suspicionRisk *
          (1 - effStats.suspicionReductionPct / 100) *
          specs.shutterSuspicionFactor
      )
    );
    const jitter = Math.floor(Math.random() * 14);
    const finalSusp = Math.min(95, effectiveRiskPct + jitter);
    const stealthClean = finalSusp < 35;

    const captured = recordCapturedNightMedia(progress, {
      title: contract.title,
      mediaType: contract.mediaType,
      roomId: contract.roomId || activeRoomId,
      targetName: contract.targetName,
      baseRewardCoins: contract.baseRewardCoins,
      estimatedViews: contract.estimatedViews,
      stealthBonus: stealthClean,
      slotKey,
    });

    if (!captured.ok) {
      audioController?.playMenuSelect('back');
      onToast('Kamera Tidak Siap', captured.message, 'warning');
      return;
    }

    setLastSuspicionPct(finalSusp);
    audioController?.playEventFanfare();
    const nextProgress: RomanceProgressDao = {
      ...captured.nextProgress,
      stamina: Math.max(0, captured.nextProgress.stamina - 12),
    };
    onUpdateProgress(nextProgress);
    onToast(
      stealthClean ? 'Rekaman Stealth Bersih!' : 'Rekaman Tersimpan (Waspada)',
      `${captured.entry?.title} masuk memori DSLR! Meter Kecurigaan: ${finalSusp}%. Buka tab Portal Unggah untuk mencairkan koin.`,
      stealthClean ? 'success' : 'info'
    );
  };

  const handleStartUpload = (mediaId: string) => {
    if (uploadingId) return;
    audioController?.playMenuSelect('confirm');
    setUploadingId(mediaId);
    setUploadPct(12);

    let pct = 12;
    uploadTimerRef.current = window.setInterval(() => {
      pct = Math.min(100, pct + 22);
      setUploadPct(pct);
      if (pct >= 100) {
        if (uploadTimerRef.current !== null) {
          window.clearInterval(uploadTimerRef.current);
          uploadTimerRef.current = null;
        }
        setUploadingId(null);
        setUploadPct(0);
        const res = applyUploadMediaEntry(latestProgressRef.current, mediaId);
        if (res.ok) {
          audioController?.playEventFanfare();
          onUpdateProgress(res.nextProgress);
          onToast('Unggah CampusTube Sukses!', res.message, 'success');
        } else {
          onToast('Unggah Gagal', res.message, 'warning');
        }
      }
    }, 150);
  };

  const handleScrubExif = (mediaId: string) => {
    const res = applyScrubPhotoExif(progress, mediaId);
    audioController?.playMenuSelect(res.ok ? 'confirm' : 'back');
    if (res.ok) onUpdateProgress(res.nextProgress);
    onToast(res.ok ? 'EXIF Dibersihkan' : 'Cuci EXIF Gagal', res.message, res.ok ? 'success' : 'warning');
  };

  const handleCraftAlibi = (mediaId: string) => {
    const res = applyCraftPhotoAlibi(progress, mediaId);
    audioController?.playMenuSelect(res.ok ? 'confirm' : 'back');
    if (res.ok) onUpdateProgress(res.nextProgress);
    onToast(res.ok ? 'Alibi Dipasang' : 'Alibi Gagal', res.message, res.ok ? 'success' : 'warning');
  };

  const handleBlackmailChoice = (
    mediaId: string,
    mode: 'extort_coins' | 'rent_discount' | 'seal_ally'
  ) => {
    const res = resolveMediaBlackmailNegotiation(progress, mediaId, mode);
    audioController?.playMenuSelect(res.ok ? 'confirm' : 'back');
    if (res.ok) {
      setBlackmailOpenId(null);
      onUpdateProgress(res.nextProgress);
      audioController?.playEventFanfare();
    }
    onToast(
      res.ok ? 'Negosiasi Cabang Selesai' : 'Negosiasi Gagal',
      res.message,
      res.ok ? 'success' : 'warning'
    );
  };

  const handleDailyScoreUpdate = () => {
    const res = applyDailyCampusTubeScoreUpdate(progress);
    audioController?.playMenuSelect('confirm');
    onUpdateProgress(res.nextProgress);
    onToast('Skor Harian CampusTube', res.summary, 'info');
  };

  const handleUploadAllPending = () => {
    if (pendingMedia.length === 0 || uploadingId) return;
    let working = progress;
    let totalCoins = 0;
    let totalViews = 0;
    let count = 0;

    for (const item of pendingMedia) {
      const res = applyUploadMediaEntry(working, item.id);
      if (res.ok) {
        working = res.nextProgress;
        totalCoins += res.coins;
        totalViews += res.views;
        count++;
      }
    }
    if (count > 0) {
      audioController?.playEventFanfare();
      onUpdateProgress(working);
      onToast(
        `${count} Media Berhasil Diunggah!`,
        `Total ${totalViews.toLocaleString('id-ID')} views · +¢${totalCoins} & +${count} Skill Point.`,
        'success'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#111520] border-2 border-[#2a354d] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#0a0d14] border-b border-[#243048]">
          <div className="flex items-center gap-2.5">
            <Camera className="w-5 h-5 text-sky-400" />
            <div>
              <h3 className="text-sm font-bold text-white font-pixel tracking-wide">
                REC KAMERA MALAM, PORTAL UNGGAH & SKILL STEALTH
              </h3>
              <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                Baterai DSLR {progress.cameraGear.currentBattery}/{specs.maxBattery}% · Memori {pendingMedia.length}/{specs.maxMemorySlots} klip · Saldo ¢{progress.allowanceCoins} · {progress.skillPoints} SP
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 border border-[#2a354d] bg-[#161c2c] text-slate-300 hover:text-white hover:border-sky-400"
            aria-label="Tutup REC Hub"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 px-5 py-2.5 bg-[#0e121b] border-b border-[#243048]">
          {(
            [
              { id: 'missions', label: 'Misi Kamera Malam & Kecurigaan', icon: EyeOff },
              { id: 'upload', label: `Portal Unggah & Edit (${pendingMedia.length})`, icon: UploadCloud },
              {
                id: 'recon_spycams',
                label: `Spy Cam (${(progress.hiddenCameras ?? []).length}) & Intai (${(progress.discoveredVantageIds ?? []).length}/${VANTAGE_SPOTS_CATALOG.length})`,
                icon: Crosshair,
              },
              { id: 'upgrades', label: 'Upgrade Kamera & Pohon Skill', icon: Cpu },
              { id: 'rivals_rumors', label: 'Rival CampusTube & Rumor Malam', icon: Trophy },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  audioController?.playMenuSelect('tab');
                  setActiveTab(tab.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-bold'
                    : 'bg-[#151b28] border-[#263147] text-slate-400 hover:text-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === 'missions' && (
            <div className="space-y-4">
              {/* Suspicion Defense & Meter Banner */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3.5 bg-[#0b0f18] border border-[#243048]">
                <div className="space-y-1">
                  <div className="text-[10px] font-mono text-slate-400">PERTAHANAN KECURIGAAN</div>
                  <div className="text-sm font-bold text-emerald-300 font-mono tabular-nums">
                    -{effStats.suspicionReductionPct}% Laju Deteksi Patroli
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Shadow Step Lv.{progress.stealthSkills.shadowStep} + Aksesori Malam
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="text-[10px] font-mono text-slate-400">RANA &amp; JARAK LENSA DSLR</div>
                  <div className="text-sm font-bold text-sky-300 font-mono tabular-nums">
                    {specs.lensRangePx}px · -{specs.shotBatteryCost}% Baterai/Shot
                  </div>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    Night-Vision Lv.{specs.nightVisionLevel} · Shutter Senyap Lv.{specs.silentShutterLevel} · x{specs.payoutMultiplier.toFixed(2)}
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span>METER KECURIGAAN TERAKHIR</span>
                    <span className={lastSuspicionPct >= 35 ? 'text-amber-300' : 'text-emerald-300'}>
                      {lastSuspicionPct}%
                    </span>
                  </div>
                  <div className="h-2.5 bg-[#161d2b] border border-[#243048] overflow-hidden mt-1">
                    <div
                      className={`h-full transition-all ${
                        lastSuspicionPct >= 60
                          ? 'bg-rose-500'
                          : lastSuspicionPct >= 35
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                      }`}
                      style={{ width: `${lastSuspicionPct}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Di bawah 35% memberi bonus Stealth +25% saat diunggah!
                  </div>
                </div>
              </div>

              {/* Contract List — 5 Character Room Break-Ins */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {NIGHT_CAMERA_CONTRACTS.map((c) => {
                  const estRisk = Math.max(
                    4,
                    Math.round(
                      c.suspicionRisk *
                        (1 - effStats.suspicionReductionPct / 100) *
                        specs.shutterSuspicionFactor
                    )
                  );
                  return (
                    <div
                      key={c.id}
                      className="p-4 bg-[#0b0f18] border border-[#243048] flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 border border-sky-500/40 bg-sky-500/10 text-sky-300">
                            {c.mediaType === 'video' ? (
                              <Video className="w-3 h-3" />
                            ) : (
                              <Camera className="w-3 h-3" />
                            )}
                            {c.mediaType === 'video' ? 'VIDEO REC' : 'FOTO DSLR'}
                          </span>
                          <span className="text-[11px] font-mono text-amber-300 tabular-nums">
                            Kunci {'★'.repeat(c.lockDifficulty)} · ¢{c.baseRewardCoins}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-white">{c.title}</h4>
                        <div className="text-[10px] font-mono text-purple-300">
                          Lokasi: {c.locationZone}
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug">{c.description}</p>
                        <div className="pt-1 text-[10px] font-mono text-slate-400 space-y-0.5 tabular-nums">
                          <div>Target: {c.targetName}</div>
                          <div className="text-emerald-300">
                            Risiko Curiga: ~{estRisk}% · {c.estimatedViews.toLocaleString('id-ID')} views
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-[#1e283b]">
                        <button
                          type="button"
                          onClick={() => {
                            audioController?.playMenuSelect('confirm');
                            onLaunchNightMission(c.roomId, c.title);
                          }}
                          className="w-full py-2 px-3 bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5" />
                          Bobol &amp; Rekam di Stealth 2D
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickCaptureContract(c)}
                          className="w-full py-1.5 px-3 bg-[#141b2a] hover:bg-[#1c2539] border border-amber-400/50 text-amber-200 text-[11px] font-mono inline-flex items-center justify-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Rekam Saku Cepat (-12⚡)
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'upload' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-[#0b0f18] border border-[#243048]">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-white">
                    Portal Unggah, Pencucian Jejak &amp; Negosiasi · Exposure {progress.exposureRate ?? 18}%
                  </div>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    Risiko Jejak Bukti Kampus: <strong className={(progress.alibiHeatRisk ?? 0) >= 50 ? 'text-rose-300' : 'text-amber-300'}>{progress.alibiHeatRisk ?? 0}%</strong> · Cuci EXIF (INT) &amp; Alibi (CHM) menambah payout +10% &amp; menekan kecurigaan.
                  </div>
                </div>
                {pendingMedia.length > 0 && (
                  <button
                    type="button"
                    disabled={Boolean(uploadingId)}
                    onClick={handleUploadAllPending}
                    className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                  >
                    Unggah Semua ({pendingMedia.length})
                  </button>
                )}
              </div>

              {progress.capturedMediaQueue.length === 0 ? (
                <div className="p-8 text-center bg-[#0b0f18] border border-[#243048] text-xs text-slate-400 space-y-2">
                  <Camera className="w-8 h-8 text-slate-500 mx-auto" />
                  <p>Belum ada foto atau video di memori DSLR.</p>
                  <p className="text-[11px]">
                    Gunakan tombol [Space] Foto saat bermain atau jalankan kontrak di tab Misi Kamera Malam!
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {progress.capturedMediaQueue.map((item) => {
                    const est = calculateMediaUploadPayout(item, progress);
                    const isUploading = uploadingId === item.id;
                    const showBlackmail = blackmailOpenId === item.id && !item.uploaded;
                    const showEditStudio = editOpenId === item.id && !item.uploaded;
                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 border space-y-3 ${
                          item.uploaded
                            ? 'bg-[#0b0f18] border-[#1f293d] opacity-85'
                            : 'bg-[#121826] border-sky-500/40'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3">
                            {item.thumbnailDataUrl ? (
                              <img
                                src={item.thumbnailDataUrl}
                                alt={item.title}
                                className="w-20 h-14 object-cover border border-[#2e3b55] shrink-0"
                              />
                            ) : (
                              <div className="w-20 h-14 bg-[#090d14] border border-[#243048] flex items-center justify-center shrink-0">
                                {item.mediaType === 'video' ? (
                                  <Video className="w-5 h-5 text-sky-400" />
                                ) : (
                                  <Camera className="w-5 h-5 text-amber-300" />
                                )}
                              </div>
                            )}
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-white">{item.title}</span>
                                {item.stealthBonus && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 bg-emerald-500/15 border border-emerald-400/40 text-emerald-300">
                                    STEALTH +25%
                                  </span>
                                )}
                                {est.rumorMatched && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 bg-purple-500/20 border border-purple-400/50 text-purple-200">
                                    RUMOR x{activeRumor.viewMultiplier}
                                  </span>
                                )}
                                {item.edited && item.viralEditMultiplier && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 bg-fuchsia-500/20 border border-fuchsia-400/60 text-fuchsia-200">
                                    VIRAL EDIT x{item.viralEditMultiplier.toFixed(2)}
                                  </span>
                                )}
                                {item.exifScrubbed && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 bg-sky-500/15 border border-sky-400/40 text-sky-200">
                                    EXIF BERSIH
                                  </span>
                                )}
                                {item.alibiCrafted && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 bg-amber-500/15 border border-amber-400/40 text-amber-200">
                                    ALIBI AKTIF
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                                Hari #{item.capturedDay} · Kualitas {item.qualityScore}% · Heat Jejak {item.suspicionHeat}%
                                {typeof item.distancePx === 'number' ? ` · Jarak ${item.distancePx}px` : ''}
                                {typeof item.angleDeltaDeg === 'number' ? ` · Sudut ${item.angleDeltaDeg}°` : ''}
                              </div>
                              <div className="text-[11px] font-mono text-slate-300 tabular-nums">
                                {item.blackmailResolved
                                  ? 'Diselesaikan via Negosiasi / Blackmail Cabang Cerita'
                                  : item.uploaded
                                    ? `Tayang · Pendapatan: +¢${item.earnedCoins ?? est.coins}`
                                    : `Estimasi: ~${est.views.toLocaleString('id-ID')} views · +¢${est.coins} & +1 SP`}
                              </div>
                              {isUploading && (
                                <div className="w-52 h-1.5 bg-[#080b12] overflow-hidden">
                                  <div
                                    className="h-full bg-sky-400 transition-all"
                                    style={{ width: `${uploadPct}%` }}
                                  />
                                </div>
                              )}
                            </div>
                          </div>

                          {item.uploaded ? (
                            <span className="inline-flex items-center gap-1 text-xs font-mono text-emerald-300 shrink-0">
                              <CheckCircle2 className="w-4 h-4" />
                              {item.blackmailResolved ? 'Negosiasi Selesai' : 'Sudah Tayang'}
                            </span>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={Boolean(uploadingId)}
                                onClick={() => setEditOpenId((cur) => (cur === item.id ? null : item.id))}
                                className={`px-2.5 py-1.5 border text-[11px] font-mono whitespace-nowrap inline-flex items-center gap-1 ${
                                  showEditStudio
                                    ? 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-200'
                                    : 'bg-[#161c2c] border-[#2f3d59] hover:border-fuchsia-400 text-fuchsia-200'
                                }`}
                              >
                                <Scissors className="w-3 h-3" />
                                {item.edited ? 'Edit Ulang' : 'Edit Klip (-6⚡)'}
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(uploadingId) || item.exifScrubbed}
                                onClick={() => handleScrubExif(item.id)}
                                className="px-2.5 py-1.5 bg-[#161c2c] hover:border-sky-400 border border-[#2f3d59] text-[11px] font-mono text-sky-200 disabled:opacity-45 whitespace-nowrap"
                              >
                                {item.exifScrubbed ? 'EXIF Bersih' : 'Cuci EXIF (-6⚡)'}
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(uploadingId) || item.alibiCrafted}
                                onClick={() => handleCraftAlibi(item.id)}
                                className="px-2.5 py-1.5 bg-[#161c2c] hover:border-amber-400 border border-[#2f3d59] text-[11px] font-mono text-amber-200 disabled:opacity-45 whitespace-nowrap"
                              >
                                {item.alibiCrafted ? 'Alibi Siap' : 'Buat Alibi (-8⚡)'}
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(uploadingId)}
                                onClick={() =>
                                  setBlackmailOpenId((cur) => (cur === item.id ? null : item.id))
                                }
                                className={`px-2.5 py-1.5 border text-[11px] font-mono whitespace-nowrap ${
                                  showBlackmail
                                    ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                                    : 'bg-[#161c2c] border-[#2f3d59] hover:border-rose-400 text-rose-200'
                                }`}
                              >
                                Blackmail / Negosiasi
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(uploadingId)}
                                onClick={() => handleStartUpload(item.id)}
                                className="px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5"
                              >
                                <UploadCloud className="w-3.5 h-3.5" />
                                {isUploading ? `Mengunggah ${uploadPct}%` : 'Unggah'}
                              </button>
                            </div>
                          )}
                        </div>

                        {showEditStudio && (
                          <div className="p-3 bg-[#0b0f18] border border-fuchsia-500/45 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-fuchsia-200">
                              <span className="font-bold inline-flex items-center gap-1.5">
                                <Scissors className="w-3.5 h-3.5" />
                                Studio Edit Klip CampusTube (Viral Multiplier +20% s/d +65%)
                              </span>
                              <span className="text-slate-400">Ketajaman Trim: {editTrimPct}%</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                              <div className="space-y-1">
                                <div className="font-mono text-[10px] text-slate-400">Gaya Hook Pembuka</div>
                                <select
                                  value={editHookStyle}
                                  onChange={(e) => setEditHookStyle(e.target.value as ClipEditHookStyle)}
                                  className="w-full bg-[#121826] border border-[#2f3d59] px-2 py-1.5 text-xs font-mono text-slate-100"
                                >
                                  <option value="viral_scoop">Viral Scoop (+0.24x)</option>
                                  <option value="cinematic">Cinematic Suspense (+0.18x)</option>
                                  <option value="documentary">Dokumenter Kampus (+0.14x)</option>
                                </select>
                              </div>
                              <div className="space-y-1">
                                <div className="font-mono text-[10px] text-slate-400">Filter Warna &amp; LUT</div>
                                <select
                                  value={editFilter}
                                  onChange={(e) => setEditFilter(e.target.value as ClipEditFilter)}
                                  className="w-full bg-[#121826] border border-[#2f3d59] px-2 py-1.5 text-xs font-mono text-slate-100"
                                >
                                  <option value="night_lut">Night-Vision LUT (+0.14x)</option>
                                  <option value="warm_retro">Warm Retro Grain (+0.10x)</option>
                                  <option value="raw_sharp">Raw Sharp Contrast (+0.08x)</option>
                                </select>
                              </div>
                              <div className="space-y-1">
                                <div className="font-mono text-[10px] text-slate-400">Presisi Trim Momen ({editTrimPct}%)</div>
                                <input
                                  type="range"
                                  min={40}
                                  max={100}
                                  value={editTrimPct}
                                  onChange={(e) => setEditTrimPct(Number(e.target.value))}
                                  className="w-full accent-fuchsia-400 mt-1"
                                />
                              </div>
                            </div>
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  const res = applyEditMediaClip(progress, item.id, {
                                    hookStyle: editHookStyle,
                                    filter: editFilter,
                                    trimAccuracyPct: editTrimPct,
                                  });
                                  audioController?.playMenuSelect(res.ok ? 'confirm' : 'back');
                                  if (res.ok) {
                                    audioController?.playEventFanfare();
                                    setEditOpenId(null);
                                    onUpdateProgress(res.nextProgress);
                                  }
                                  onToast(
                                    res.ok ? 'Klip Diedit & Diperkuat!' : 'Edit Gagal',
                                    res.message,
                                    res.ok ? 'success' : 'warning'
                                  );
                                }}
                                className="px-3.5 py-1.5 bg-fuchsia-500 hover:bg-fuchsia-400 text-slate-950 text-xs font-bold"
                              >
                                Terapkan Edit Viral (-6⚡ · +1 INT)
                              </button>
                            </div>
                          </div>
                        )}

                        {showBlackmail && (
                          <div className="p-3 bg-[#0b0f18] border border-rose-500/40 space-y-2">
                            <div className="text-[11px] font-mono text-rose-200">
                              Pilih Cabang Negosiasi Bukti ({item.targetName}) — Pemerasan menurunkan Afeksi target &amp; saksi:
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <button
                                type="button"
                                onClick={() => handleBlackmailChoice(item.id, 'extort_coins')}
                                className="p-2 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/60 text-left text-[11px]"
                              >
                                <div className="font-bold text-rose-200">Peras Koin Rahasia</div>
                                <div className="text-[10px] font-mono text-slate-300">
                                  +Koin besar · Target -15% &amp; Saksi -5% Afeksi (Marah)
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleBlackmailChoice(item.id, 'rent_discount')}
                                className="p-2 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/60 text-left text-[11px]"
                              >
                                <div className="font-bold text-amber-200">Tekan Potongan Sewa VIP</div>
                                <div className="text-[10px] font-mono text-slate-300">
                                  Sewa turun (INT) · +¢25 · Target -7% Afeksi
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleBlackmailChoice(item.id, 'seal_ally')}
                                className="p-2 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/60 text-left text-[11px]"
                              >
                                <div className="font-bold text-emerald-200">Serahkan Damai &amp; Aliansi</div>
                                <div className="text-[10px] font-mono text-slate-300">
                                  +8% Afeksi (Hapus Marah) · +6 Rep · +2 CHM · +1 SP
                                </div>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {uploadedMedia.length > 0 && pendingMedia.length === 0 && (
                    <div className="text-center text-[11px] font-mono text-slate-400 pt-1">
                      Semua rekaman memori DSLR sudah diproses.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'recon_spycams' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Remote Hidden Spy Cams */}
              <div className="p-4 bg-[#0b0f18] border border-[#243048] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e283b] pb-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Video className="w-4 h-4 text-emerald-400" />
                    Kamera Tersembunyi Jarak Jauh ({(progress.hiddenCameras ?? []).length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const res = harvestHiddenCamerasTick(progress, slotKey);
                      audioController?.playMenuSelect(res.harvestedCount > 0 ? 'confirm' : 'back');
                      onUpdateProgress(res.nextProgress);
                      onToast(
                        res.harvestedCount > 0 ? 'Panen Klip Spy Cam!' : 'Spy Cam Idle',
                        res.message,
                        res.harvestedCount > 0 ? 'success' : 'warning'
                      );
                    }}
                    className="px-2.5 py-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold"
                  >
                    Panen Klip Spy Cam
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Tanam Spy Cam saat menyusup di mode Stealth 2D dengan menekan <strong className="text-sky-300">[C]</strong>. Atur sudut pantau atau isi ulang daya dari jarak jauh di sini.
                </p>

                {(progress.hiddenCameras ?? []).length === 0 ? (
                  <div className="p-5 bg-[#121826] border border-[#1f293d] text-center text-xs text-slate-400">
                    Belum ada Spy Cam tertanam. Masuk ke misi Stealth 2D lalu tekan [C] di ruangan target!
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {(progress.hiddenCameras ?? []).map((cam) => {
                      const deg = Math.round((((cam.angleRad * 180) / Math.PI) % 360 + 360) % 360);
                      return (
                        <div
                          key={cam.id}
                          className="p-3 bg-[#121826] border border-[#243048] space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-emerald-300">{cam.roomId}</span>
                            <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                              Baterai {cam.batteryPct}% · Sudut {deg}° (FOV {cam.fovDeg}°)
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                            Posisi ({cam.x}, {cam.y}) · Total Klip Terekam: {cam.capturedCount}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const res = applyControlHiddenCamera(progress, cam.id, 'rotate_left');
                                onUpdateProgress(res.nextProgress);
                                onToast('Sudut Spy Cam', res.message, 'info');
                              }}
                              className="px-2 py-1 bg-[#0b0f18] border border-[#2f3d59] hover:border-sky-400 text-[10px] font-mono text-sky-200 inline-flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" /> -30°
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const res = applyControlHiddenCamera(progress, cam.id, 'rotate_right');
                                onUpdateProgress(res.nextProgress);
                                onToast('Sudut Spy Cam', res.message, 'info');
                              }}
                              className="px-2 py-1 bg-[#0b0f18] border border-[#2f3d59] hover:border-sky-400 text-[10px] font-mono text-sky-200 inline-flex items-center gap-1"
                            >
                              <RotateCw className="w-3 h-3" /> +30°
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const res = applyControlHiddenCamera(progress, cam.id, 'recharge');
                                if (res.ok) onUpdateProgress(res.nextProgress);
                                onToast(res.ok ? 'Daya Terisi' : 'Koin Kurang', res.message, res.ok ? 'success' : 'warning');
                              }}
                              className="px-2 py-1 bg-[#0b0f18] border border-[#2f3d59] hover:border-emerald-400 text-[10px] font-mono text-emerald-200 inline-flex items-center gap-1"
                            >
                              <BatteryCharging className="w-3 h-3" /> Isi (¢18)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const res = applyControlHiddenCamera(progress, cam.id, 'retrieve');
                                onUpdateProgress(res.nextProgress);
                                onToast('Spy Cam Diambil', res.message, 'info');
                              }}
                              className="px-2 py-1 bg-[#0b0f18] border border-rose-500/40 text-[10px] font-mono text-rose-200 inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" /> Ambil (+¢15)
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Secret Vantage Spots Mapping Checklist */}
              <div className="p-4 bg-[#0b0f18] border border-[#243048] space-y-3">
                <div className="flex items-center justify-between border-b border-[#1e283b] pb-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Crosshair className="w-4 h-4 text-amber-400" />
                    Pemetaan Titik Pengintaian Rahasia
                  </span>
                  <span className="text-xs font-mono text-emerald-300 tabular-nums">
                    {(progress.discoveredVantageIds ?? []).length}/{VANTAGE_SPOTS_CATALOG.length} Dipetakan
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Dekati penanda lingkaran emas <strong className="text-amber-300">◎ INTAI [E]</strong> di tiap kamar malam atau area kampus untuk membuka Clue Buku Harian &amp; bonus INT!
                </p>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {VANTAGE_SPOTS_CATALOG.map((vs) => {
                    const mapped = (progress.discoveredVantageIds ?? []).includes(vs.id);
                    return (
                      <div
                        key={vs.id}
                        className={`p-2.5 border text-xs ${
                          mapped
                            ? 'bg-emerald-950/25 border-emerald-500/50 text-emerald-100'
                            : 'bg-[#121826] border-[#243048] text-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold">{vs.title}</span>
                          <span className="font-mono text-[10px] text-amber-300">
                            {mapped ? '✓ TERPETAKAN' : `+¢${vs.coinBonus}`}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-sky-300">{vs.roomId}</div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{vs.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'upgrades' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Camera Hardware Upgrades */}
              <div className="p-4 bg-[#0b0f18] border border-[#243048] space-y-3">
                <div className="flex items-center justify-between border-b border-[#1e283b] pb-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <HardDrive className="w-4 h-4 text-sky-400" />
                    Upgrade Perangkat Keras Kamera DSLR
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const res = applyUseDailySupply(progress, 'battery_pack');
                      audioController?.playMenuSelect(res.ok ? 'confirm' : 'back');
                      if (res.ok) onUpdateProgress(res.nextProgress);
                      onToast(
                        res.ok ? 'Baterai Diisi Ulang' : 'Stok Baterai Habis',
                        res.message,
                        res.ok ? 'success' : 'warning'
                      );
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-500/15 border border-emerald-400/50 text-[10px] font-mono text-emerald-200"
                  >
                    <BatteryCharging className="w-3 h-3" />
                    Isi Baterai (x{progress.dailySuppliesInventory.battery_pack ?? 0})
                  </button>
                </div>

                <div className="space-y-2.5">
                  {(
                    [
                      {
                        part: 'lens',
                        name: 'Lensa Optik Zoom',
                        level: progress.cameraGear.lensLevel,
                        maxLevel: 4,
                        statText: `Jarak bidik ${specs.lensRangePx}px · Payout x${specs.payoutMultiplier.toFixed(2)}`,
                      },
                      {
                        part: 'nightVision',
                        name: 'Lensa Night-Vision Inframerah',
                        level: progress.cameraGear.nightVisionLevel ?? 0,
                        maxLevel: 3,
                        statText: `+${specs.nightVisionBonusPx}px jangkauan malam & kompensasi pemadaman listrik`,
                      },
                      {
                        part: 'silentShutter',
                        name: 'Peredam Shutter Senyap',
                        level: progress.cameraGear.silentShutterLevel ?? 0,
                        maxLevel: 3,
                        statText: `Sudut aman ${specs.maxSafeStealthAngleDeg}° · Faktor curiga x${specs.shutterSuspicionFactor.toFixed(2)}`,
                      },
                      {
                        part: 'battery',
                        name: 'Baterai Lithium Kapasitas Tinggi',
                        level: progress.cameraGear.batteryLevel,
                        maxLevel: 4,
                        statText: `Kapasitas maks ${specs.maxBattery}% (Saat ini ${progress.cameraGear.currentBattery}%)`,
                      },
                      {
                        part: 'memory',
                        name: 'Kartu Memori SDXC Cepat',
                        level: progress.cameraGear.memoryLevel,
                        maxLevel: 4,
                        statText: `Slot simpan sebelum unggah: ${specs.maxMemorySlots} klip`,
                      },
                    ] as const
                  ).map((hw) => {
                    const maxed = hw.level >= hw.maxLevel;
                    const cost = getCameraUpgradeCost(hw.part, hw.level);
                    return (
                      <div
                        key={hw.part}
                        className="p-3 bg-[#121826] border border-[#212b40] flex items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-100">{hw.name}</span>
                            <span className="text-[10px] font-mono text-amber-300">
                              Lv.{hw.level}/{hw.maxLevel}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">{hw.statText}</div>
                        </div>
                        <button
                          type="button"
                          disabled={maxed}
                          onClick={() => {
                            const res = applyCameraUpgrade(progress, hw.part);
                            audioController?.playMenuSelect(res.ok ? 'confirm' : 'back');
                            if (res.ok) onUpdateProgress(res.nextProgress);
                            onToast(
                              res.ok ? 'Hardware Upgrade' : 'Upgrade Tertunda',
                              res.message,
                              res.ok ? 'success' : 'warning'
                            );
                          }}
                          className={`px-3 py-1.5 text-[11px] font-bold whitespace-nowrap shrink-0 ${
                            maxed
                              ? 'bg-[#171f30] text-emerald-300 border border-emerald-500/40'
                              : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                          }`}
                        >
                          {maxed ? 'MAKSIMAL' : `Upgrade ¢${cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Stealth & Lockpick Skill Tree */}
              <div className="p-4 bg-[#0b0f18] border border-[#243048] space-y-3">
                <div className="flex items-center justify-between border-b border-[#1e283b] pb-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-amber-400" />
                    Pohon Skill Membobol Kunci & Stealth
                  </span>
                  <span className="text-xs font-mono text-amber-300 tabular-nums">
                    {progress.skillPoints} Skill Point
                  </span>
                </div>

                <div className="space-y-2.5">
                  {STEALTH_SKILL_TREE_NODES.map((node) => {
                    const lv = progress.stealthSkills[node.key] ?? 0;
                    const maxed = lv >= node.maxLevel;
                    const coinCost = node.costCoinsPerLevel * (lv + 1);
                    return (
                      <div
                        key={node.key}
                        className="p-3 bg-[#121826] border border-[#212b40] flex items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[10px] font-mono px-1.5 py-0.5 border ${
                                node.category === 'lockpick'
                                  ? 'border-amber-400/50 text-amber-300'
                                  : 'border-emerald-400/50 text-emerald-300'
                              }`}
                            >
                              {node.category === 'lockpick' ? 'LOCKPICK' : 'STEALTH'}
                            </span>
                            <span className="text-xs font-bold text-slate-100">{node.title}</span>
                            <span className="text-[10px] font-mono text-sky-300">
                              Lv.{lv}/{node.maxLevel}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">{node.effectPerLevel}</p>
                        </div>

                        <button
                          type="button"
                          disabled={maxed}
                          onClick={() => {
                            const res = applyStealthSkillUpgrade(progress, node.key);
                            audioController?.playMenuSelect(res.ok ? 'confirm' : 'back');
                            if (res.ok) onUpdateProgress(res.nextProgress);
                            onToast(
                              res.ok ? 'Skill Terbuka!' : 'Syarat Belum Terpenuhi',
                              res.message,
                              res.ok ? 'success' : 'warning'
                            );
                          }}
                          className={`px-3 py-1.5 text-[11px] font-bold whitespace-nowrap shrink-0 ${
                            maxed
                              ? 'bg-[#171f30] text-emerald-300 border border-emerald-500/40'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          }`}
                        >
                          {maxed ? 'MAKSIMAL' : `${node.costSpPerLevel} SP · ¢${coinCost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'rivals_rumors' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* CampusTube Rival Photographers Leaderboard */}
              <div className="p-4 bg-[#0b0f18] border border-[#243048] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e283b] pb-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    CampusTube Leaderboard (Exposure &amp; Reputasi)
                  </span>
                  <button
                    type="button"
                    onClick={handleDailyScoreUpdate}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/60 text-sky-200 text-[10px] font-mono whitespace-nowrap"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Update Skor Harian
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Peringkat menggabungkan <span className="text-sky-300">Exposure Rate</span>, <span className="text-purple-300">Reputasi Kampus</span> &amp; Views harian ({vipDef.name}: +{vipDef.campusTubeBonusPct}% Payout).
                </p>
                <div className="space-y-2">
                  {leaderboard.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className={`p-3 border flex items-center justify-between gap-3 ${
                        entry.isPlayer
                          ? 'bg-emerald-950/30 border-emerald-400/70'
                          : 'bg-[#121826] border-[#212b40]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-6 h-6 flex items-center justify-center text-xs font-mono font-bold border border-[#2f3d59] bg-[#0a0d14] shrink-0"
                          style={{ color: entry.accentColor }}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white truncate">
                              {entry.name}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {entry.handle}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 truncate tabular-nums">
                            Exposure {entry.exposureRate}% · Rep {entry.reputationScore} · {entry.totalViews.toLocaleString('id-ID')} views
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className="text-xs font-bold text-amber-300">
                          {entry.compositeScore.toLocaleString('id-ID')} pts
                        </div>
                        <div className="text-[10px] text-emerald-300">
                          +{entry.dailyDeltaViews.toLocaleString('id-ID')}/hari
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Campus Reputation & Active Night Rumors */}
              <div className="p-4 bg-[#0b0f18] border border-[#243048] space-y-3">
                <div className="flex items-center justify-between border-b border-[#1e283b] pb-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-purple-400" />
                    Reputasi Kampus &amp; Rumor Malam
                  </span>
                  <span className="text-xs font-mono text-purple-300 tabular-nums">
                    Reputasi: {progress.campusReputation}/100
                  </span>
                </div>

                <div className="h-2 bg-[#161d2b] overflow-hidden">
                  <div
                    className="h-full bg-purple-400 transition-all"
                    style={{ width: `${progress.campusReputation}%` }}
                  />
                </div>

                {progress.rumorPatrolOverride && (
                  <div className="p-2.5 bg-emerald-950/35 border border-emerald-400/60 text-[11px] font-mono text-emerald-200 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      {progress.rumorPatrolOverride.label}
                    </span>
                    <span className="tabular-nums">
                      x{progress.rumorPatrolOverride.speedMult.toFixed(2)} speed
                    </span>
                  </div>
                )}

                <div className="p-3 bg-purple-950/30 border border-purple-400/50 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-purple-200 font-bold">
                      HOT RUMOR HARI INI: {activeRumor.title}
                    </span>
                    <span className="text-amber-300 font-bold">
                      x{activeRumor.viewMultiplier} Views &amp; Koin
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">{activeRumor.description}</p>
                  <div className="text-[10px] font-mono text-sky-300">
                    Lokasi Target: {activeRumor.targetRoomLabel} ({activeRumor.targetRoomId})
                  </div>
                </div>

                <div className="space-y-1.5">
                  {NIGHT_RUMORS_CATALOG.map((rumor) => {
                    const isActive = rumor.id === activeRumor.id;
                    const unlocked = progress.campusReputation >= rumor.reputationMin;
                    return (
                      <div
                        key={rumor.id}
                        className={`p-2.5 border flex items-center justify-between gap-2 text-xs ${
                          isActive
                            ? 'bg-purple-500/15 border-purple-400 text-white'
                            : unlocked
                              ? 'bg-[#121826] border-[#212b40] text-slate-200'
                              : 'bg-[#0d111a] border-[#1a2234] text-slate-500'
                        }`}
                      >
                        <div>
                          <div className="font-semibold text-[11px]">{rumor.title}</div>
                          <div className="text-[10px] font-mono text-slate-400">
                            {rumor.targetRoomLabel} · Rep ≥{rumor.reputationMin}
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-amber-300 shrink-0">
                          x{rumor.viewMultiplier}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 bg-[#0a0d14] border-t border-[#243048] flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-sky-400" />
            Lensa, Skill Lockpick & Shadow Step aktif langsung saat menjalankan misi Stealth 2D.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 bg-[#161c2c] border border-[#2f3d59] text-slate-200 hover:border-sky-400"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
