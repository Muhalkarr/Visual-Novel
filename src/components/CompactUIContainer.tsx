import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Award,
  BatteryCharging,
  Calendar,
  Camera,
  Check,
  Cloud,
  Coffee,
  Crosshair,
  Eye,
  Gift,
  Heart,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  Map,
  Moon,
  Music,
  Package,
  Pause,
  Save,
  ShieldAlert,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Swords,
  Terminal,
  Trophy,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  DAILY_SUPPLY_ITEMS,
  DailySupplyId,
  ROMANCE_GIFTS,
  RomanceProgressDao,
} from '../types/studioGameSchema';
import { ALIAS_IDENTITIES } from './AliasIdentityModal';
import { TimeSlotKey } from '../engine/VisualNovelRelationshipEngine';
import {
  RETRO_SFX_MOOD_PRESETS,
  Retro8BitSfxId,
  RetroSfxMoodId,
  getRetroUiSfxMood,
  playRetroUiSfx,
  setRetroUiSfxMood,
  subscribeRetroUiSfxMood,
} from '../utils/retroUiSfx';

export interface VnAutoSaveStatus {
  status: 'idle' | 'saving' | 'saved';
  lastSavedLabel: string | null;
}

export interface CompactToolAction {
  id: string;
  label: string;
  badge?: string | number;
  accentClass?: string;
  icon: React.ReactNode;
  onClick: () => void;
}

export interface CompactUIContainerProps {
  mode: 'vn' | '2d';
  dayLabel: string;
  roomLabel: string;
  clockLabel: string;
  slotKey: TimeSlotKey;
  progress: RomanceProgressDao;
  suspicionPct: number;
  photoCount: number;
  unreadPhoneCount?: number;
  empCharges?: number;
  decoyCharges?: number;
  smokeCharges?: number;
  viewfinderActive?: boolean;
  isSneaking?: boolean;
  isMuted?: boolean;
  bgmPlaying?: boolean;
  offlineQueueCount?: number;
  studioModeEnabled?: boolean;
  show2dDebugDrawer?: boolean;
  autoSaveStatus?: VnAutoSaveStatus;
  onOpenCalendar: () => void;
  onSwitchMode: () => void;
  onLaunchEmergency?: () => void;
  onPrimaryContextAction: () => void;
  onSnapPhoto: () => void;
  onOpenPhone: () => void;
  onOpenGiftShop: () => void;
  onOpenAlias: () => void;
  onUseSupply?: (supplyId: DailySupplyId) => void;
  onTriggerEmp?: () => void;
  onTriggerDecoy?: () => void;
  onTriggerSmoke?: () => void;
  onToggleViewfinder?: () => void;
  onToggleSneak?: () => void;
  onOpenCaseMap: () => void;
  onOpenJournal: () => void;
  onOpenArchives: () => void;
  onOpenCampusHub?: () => void;
  onOpenNightHub?: () => void;
  onOpenJoggingCombat?: () => void;
  onOpenGallery: () => void;
  onOpenSafeHouse?: () => void;
  onOpenLeaderboard?: () => void;
  onOpenAchievements?: () => void;
  onOpenRelationshipDashboard?: () => void;
  onOpenCloudSave?: () => void;
  onToggleAudio?: () => void;
  onSaveLocal?: () => void;
  onPauseMission?: () => void;
  onOpenStudioSettings?: () => void;
  onToggle2dDebugDrawer?: () => void;
  children: React.ReactNode;
}

export const CompactUIContainer: React.FC<CompactUIContainerProps> = ({
  mode,
  dayLabel,
  roomLabel,
  clockLabel,
  slotKey,
  progress,
  suspicionPct,
  photoCount,
  unreadPhoneCount = 0,
  empCharges = 0,
  decoyCharges = 0,
  smokeCharges = 0,
  viewfinderActive = false,
  isSneaking = false,
  isMuted = false,
  bgmPlaying = false,
  offlineQueueCount = 0,
  studioModeEnabled = false,
  show2dDebugDrawer = false,
  autoSaveStatus,
  onOpenCalendar,
  onSwitchMode,
  onLaunchEmergency,
  onPrimaryContextAction,
  onSnapPhoto,
  onOpenPhone,
  onOpenGiftShop,
  onOpenAlias,
  onUseSupply,
  onTriggerEmp,
  onTriggerDecoy,
  onTriggerSmoke,
  onToggleViewfinder,
  onToggleSneak,
  onOpenCaseMap,
  onOpenJournal,
  onOpenArchives,
  onOpenCampusHub,
  onOpenNightHub,
  onOpenJoggingCombat,
  onOpenGallery,
  onOpenSafeHouse,
  onOpenLeaderboard,
  onOpenAchievements,
  onOpenRelationshipDashboard,
  onOpenCloudSave,
  onToggleAudio,
  onSaveLocal,
  onPauseMission,
  onOpenStudioSettings,
  onToggle2dDebugDrawer,
  children,
}) => {
  const [activeSheet, setActiveSheet] = useState<'none' | 'inventory' | 'tools' | 'sfx_mood'>('none');
  const [sfxMood, setSfxMood] = useState<RetroSfxMoodId>(() => getRetroUiSfxMood());

  useEffect(() => {
    return subscribeRetroUiSfxMood(setSfxMood);
  }, []);

  const activeMoodPreset = RETRO_SFX_MOOD_PRESETS[sfxMood] ?? RETRO_SFX_MOOD_PRESETS.standard;
  const previewCueIds: Retro8BitSfxId[] = [
    'vn_hover',
    'vn_click',
    'vn_confirm',
    'vn_choice_safe',
    'vn_choice_risky',
    'vn_unlock',
  ];

  const activeAlias = useMemo(
    () =>
      ALIAS_IDENTITIES.find((a) => a.id === (progress.activeAliasId ?? 'casual_student')) ??
      ALIAS_IDENTITIES[0],
    [progress.activeAliasId]
  );

  const totalInventoryCount = useMemo(() => {
    const giftCount = Object.values(progress.giftsInventory ?? {}).reduce((a, b) => a + b, 0);
    const supplyCount = Object.values(progress.dailySuppliesInventory ?? {}).reduce(
      (a, b) => a + b,
      0
    );
    return giftCount + supplyCount + (mode === '2d' ? empCharges + decoyCharges + smokeCharges : 0);
  }, [
    progress.giftsInventory,
    progress.dailySuppliesInventory,
    mode,
    empCharges,
    decoyCharges,
    smokeCharges,
  ]);

  const renderTimeIcon = () => {
    if (slotKey === 'morning') return <Sunrise className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
    if (slotKey === 'afternoon') return <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
    if (slotKey === 'evening') return <Sunset className="w-3.5 h-3.5 text-orange-400 shrink-0" />;
    return <Moon className="w-3.5 h-3.5 text-sky-300 shrink-0" />;
  };

  const hasPenalty = Boolean(progress.consequenceState?.activePenalty);

  const toolItems: CompactToolAction[] = [
    {
      id: 'casemap',
      label: 'Peta Kasus',
      icon: <Map className="w-4 h-4 text-sky-400 shrink-0" />,
      accentClass: 'border-sky-500/40 text-sky-200',
      onClick: onOpenCaseMap,
    },
    {
      id: 'journal',
      label: 'Jurnal Hubungan',
      icon: <Heart className="w-4 h-4 text-rose-400 shrink-0" />,
      accentClass: 'border-rose-500/40 text-rose-200',
      onClick: onOpenJournal,
    },
    {
      id: 'archives',
      label: 'Midnight Archives',
      icon: <Archive className="w-4 h-4 text-indigo-400 shrink-0" />,
      accentClass: 'border-indigo-500/40 text-indigo-200',
      onClick: onOpenArchives,
    },
    {
      id: 'alias',
      label: 'Alias & Kostum',
      icon: <UserCheck className="w-4 h-4 text-amber-400 shrink-0" />,
      accentClass: 'border-amber-500/40 text-amber-200',
      onClick: onOpenAlias,
    },
    ...(onOpenCampusHub
      ? [
          {
            id: 'campus',
            label: 'Kampus & Sewa',
            icon: <Home className="w-4 h-4 text-amber-300 shrink-0" />,
            onClick: onOpenCampusHub,
          },
        ]
      : []),
    ...(onOpenNightHub
      ? [
          {
            id: 'nightcam',
            label: 'REC Kamera',
            badge: progress.capturedMediaQueue.filter((m) => !m.uploaded).length || undefined,
            icon: <Camera className="w-4 h-4 text-sky-400 shrink-0" />,
            onClick: onOpenNightHub,
          },
        ]
      : []),
    ...(onOpenJoggingCombat
      ? [
          {
            id: 'jogging',
            label: 'Jogging & Duel',
            icon: <Swords className="w-4 h-4 text-emerald-400 shrink-0" />,
            onClick: onOpenJoggingCombat,
          },
        ]
      : []),
    ...(onOpenRelationshipDashboard
      ? [
          {
            id: 'affinity',
            label: 'Status Afeksi',
            icon: <Users className="w-4 h-4 text-rose-300 shrink-0" />,
            onClick: onOpenRelationshipDashboard,
          },
        ]
      : []),
    {
      id: 'gallery',
      label: 'Galeri CG',
      badge: photoCount > 0 ? photoCount : undefined,
      icon: <ImageIcon className="w-4 h-4 text-purple-400 shrink-0" />,
      onClick: onOpenGallery,
    },
    ...(onOpenSafeHouse
      ? [
          {
            id: 'safehouse',
            label: 'Safe House',
            icon: <Wrench className="w-4 h-4 text-amber-300 shrink-0" />,
            onClick: onOpenSafeHouse,
          },
        ]
      : []),
    ...(onOpenLeaderboard
      ? [
          {
            id: 'speedrun',
            label: 'Speedrun',
            icon: <Trophy className="w-4 h-4 text-amber-400 shrink-0" />,
            onClick: onOpenLeaderboard,
          },
        ]
      : []),
    ...(onOpenAchievements
      ? [
          {
            id: 'achievements',
            label: 'Trofi Misi',
            icon: <Award className="w-4 h-4 text-amber-300 shrink-0" />,
            onClick: onOpenAchievements,
          },
        ]
      : []),
    ...(onOpenCloudSave
      ? [
          {
            id: 'cloudsave',
            label: 'CloudSave',
            badge: offlineQueueCount > 0 ? offlineQueueCount : undefined,
            icon: <Cloud className="w-4 h-4 text-sky-400 shrink-0" />,
            onClick: onOpenCloudSave,
          },
        ]
      : []),
    ...(onToggleAudio
      ? [
          {
            id: 'audio',
            label:
              mode === 'vn'
                ? bgmPlaying
                  ? 'BGM: ON'
                  : 'BGM: OFF'
                : isMuted
                  ? 'Audio: OFF'
                  : 'Audio: ON',
            icon:
              mode === 'vn' ? (
                <Music className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : isMuted ? (
                <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <Volume2 className="w-4 h-4 text-sky-400 shrink-0" />
              ),
            onClick: onToggleAudio,
          },
        ]
      : []),
    ...(onSaveLocal
      ? [
          {
            id: 'savelocal',
            label: 'Simpan Lokal',
            icon: <Save className="w-4 h-4 text-cyan-300 shrink-0" />,
            onClick: onSaveLocal,
          },
        ]
      : []),
    ...(onPauseMission
      ? [
          {
            id: 'pause',
            label: 'Jeda Misi',
            icon: <Pause className="w-4 h-4 text-slate-300 shrink-0" />,
            onClick: onPauseMission,
          },
        ]
      : []),
    ...(studioModeEnabled && onOpenStudioSettings
      ? [
          {
            id: 'studiosettings',
            label: 'Modul Studio',
            icon: <Sliders className="w-4 h-4 text-sky-300 shrink-0" />,
            onClick: onOpenStudioSettings,
          },
        ]
      : []),
    ...(studioModeEnabled && onToggle2dDebugDrawer
      ? [
          {
            id: 'debug2d',
            label: show2dDebugDrawer ? 'Tutup Debug 2D' : 'Debug 2D',
            icon: <Eye className="w-4 h-4 text-sky-300 shrink-0" />,
            onClick: onToggle2dDebugDrawer,
          },
        ]
      : []),
  ];

  return (
    <div className="relative flex flex-col min-w-0 pb-20 sm:pb-24">
      {/* Slim Fixed/Sticky Icon-Based Top Navigation Bar */}
      <header className="sticky top-0 z-30 min-h-[48px] bg-[#0d111a]/94 backdrop-blur-md border-b border-[#243048] px-2.5 sm:px-4 py-1 flex items-center justify-between gap-2 rounded-t-xl">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpenCalendar}
            title="Kalender Kampus"
            className="min-h-[38px] px-2 py-1 rounded-lg bg-[#161c2c] hover:bg-[#1f283e] border border-[#2a3652] inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            {renderTimeIcon()}
            <span className="font-mono text-xs font-bold text-white whitespace-nowrap tabular-nums">
              {dayLabel}
            </span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono tabular-nums text-slate-200 min-w-0 truncate">
            <span className="inline-flex items-center gap-0.5 shrink-0" title="Stamina">
              <Zap className="w-3 h-3 text-amber-400 fill-amber-400" />
              <span>{progress.stamina}</span>
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-300 font-semibold shrink-0" title="Koin">
              ¢{progress.allowanceCoins}
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-sky-300 shrink-0">{clockLabel}</span>
            <span className="hidden sm:inline text-slate-600">·</span>
            <span
              className={`hidden sm:inline shrink-0 ${
                suspicionPct >= 65
                  ? 'text-rose-300 font-bold'
                  : suspicionPct >= 35
                    ? 'text-amber-300'
                    : 'text-emerald-300'
              }`}
              title="Tingkat Kecurigaan"
            >
              Curiga {suspicionPct}%
            </span>
            <span className="hidden md:inline text-slate-600">·</span>
            <span className="hidden md:inline text-slate-300 truncate">{roomLabel}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {mode === 'vn' && autoSaveStatus && (
            <span
              className={`hidden sm:inline-flex items-center gap-1 text-[10px] font-mono tabular-nums whitespace-nowrap px-2 py-1 rounded-md border ${
                autoSaveStatus.status === 'saving'
                  ? 'border-sky-500/45 bg-sky-950/40 text-sky-200'
                  : 'border-[#243048] bg-[#121722] text-emerald-300/90'
              }`}
              title="Auto-save afeksi karakter VN setiap 15 detik"
            >
              {autoSaveStatus.status === 'saving' ? (
                <Save className="w-3 h-3 text-sky-300 shrink-0" />
              ) : (
                <Check className="w-3 h-3 text-emerald-400 shrink-0" />
              )}
              <span>
                {autoSaveStatus.status === 'saving'
                  ? 'Menyimpan...'
                  : autoSaveStatus.lastSavedLabel
                    ? `Simpan ${autoSaveStatus.lastSavedLabel}`
                    : 'Auto-save 15d'}
              </span>
            </span>
          )}
          {hasPenalty && onLaunchEmergency && (
            <button
              type="button"
              onClick={onLaunchEmergency}
              className="min-h-[38px] px-2.5 py-1 rounded-lg bg-rose-950/90 hover:bg-rose-900 border border-rose-400 text-[11px] font-mono font-bold text-rose-100 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              title="Tangani Situasi Darurat"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              <span className="hidden sm:inline">Darurat</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSwitchMode}
            className={`min-h-[38px] px-2.5 sm:px-3 py-1 rounded-lg border text-xs font-mono font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              mode === 'vn'
                ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/60 text-amber-200'
                : 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-400/60 text-rose-200'
            }`}
            title={mode === 'vn' ? 'Masuk Mode 2D & Stealth' : 'Kembali ke Visual Novel'}
          >
            {mode === 'vn' ? (
              <>
                <Eye className="w-3.5 h-3.5 text-amber-300" />
                <span>Mode 2D</span>
              </>
            ) : (
              <>
                <Heart className="w-3.5 h-3.5 text-rose-400" />
                <span>Mode VN</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Stage Viewport */}
      <div className="flex-1 min-w-0">{children}</div>

      {/* Pop-Up Sheet Backdrop */}
      {activeSheet !== 'none' && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px]"
          onClick={() => setActiveSheet('none')}
          aria-hidden="true"
        />
      )}

      {/* Inventory & Gadgets Pop-Up Sheet */}
      {activeSheet === 'inventory' && (
        <section
          aria-label="Pop-Up Inventori dan Perlengkapan"
          className="fixed bottom-[66px] left-2 right-2 sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-xl z-50 rounded-2xl border border-[#2c3a57] bg-[#0e1320]/98 backdrop-blur-md shadow-2xl p-4 space-y-3 max-h-[70vh] overflow-y-auto"
        >
          <div className="flex items-center justify-between border-b border-[#1f2940] pb-2">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-amber-300" />
              <h3 className="text-sm font-bold text-white font-['Plus_Jakarta_Sans']">
                Inventori &amp; Perlengkapan
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveSheet('none')}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-[#161e30] border border-[#2a3854] text-slate-300 hover:text-white"
              aria-label="Tutup Inventori"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Alias & DSLR Battery Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
            <button
              type="button"
              onClick={() => {
                setActiveSheet('none');
                onOpenAlias();
              }}
              className="min-h-[48px] px-3 py-2 rounded-xl border border-amber-500/45 bg-amber-950/25 hover:bg-amber-950/40 text-left flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <span className="text-[10px] text-amber-300 uppercase block">Alias Aktif</span>
                <span className="font-bold text-white truncate block">
                  {activeAlias.icon} {activeAlias.name}
                </span>
              </div>
              <span className="text-[10px] text-amber-200 shrink-0">Ganti →</span>
            </button>

            <div className="min-h-[48px] px-3 py-2 rounded-xl border border-sky-500/35 bg-[#121a2b] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BatteryCharging className="w-4 h-4 text-sky-400 shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 uppercase block">Baterai DSLR</span>
                  <span className="font-bold text-sky-200 tabular-nums">
                    {progress.cameraGear.currentBattery}% · Lv.{progress.cameraGear.lensLevel}
                  </span>
                </div>
              </div>
              <span className="text-[10px] text-slate-400 tabular-nums">
                {photoCount} Foto
              </span>
            </div>
          </div>

          {/* 2D Stealth Gadgets Quick Triggers */}
          {mode === '2d' && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Gadget Taktis 2D
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-xs font-mono">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    onTriggerEmp?.();
                  }}
                  className="min-h-[44px] px-2.5 py-2 rounded-xl bg-[#131b2e] hover:bg-[#1a253d] border border-sky-500/40 text-sky-200 font-semibold"
                >
                  EMP ({empCharges})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    onTriggerDecoy?.();
                  }}
                  className="min-h-[44px] px-2.5 py-2 rounded-xl bg-[#131b2e] hover:bg-[#1a253d] border border-amber-500/40 text-amber-200 font-semibold"
                >
                  Decoy ({decoyCharges})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    onTriggerSmoke?.();
                  }}
                  className="min-h-[44px] px-2.5 py-2 rounded-xl bg-[#131b2e] hover:bg-[#1a253d] border border-slate-500/40 text-slate-200 font-semibold"
                >
                  Smoke ({smokeCharges})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    onToggleViewfinder?.();
                  }}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl border font-semibold ${
                    viewfinderActive
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      : 'bg-[#131b2e] hover:bg-[#1a253d] border-[#293652] text-slate-200'
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    <Crosshair className="w-3.5 h-3.5" />
                    Lens
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    onToggleSneak?.();
                  }}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl border font-semibold ${
                    isSneaking
                      ? 'bg-sky-500 text-slate-950 border-sky-300'
                      : 'bg-[#131b2e] hover:bg-[#1a253d] border-[#293652] text-slate-200'
                  }`}
                >
                  {isSneaking ? 'Sneak ON' : 'Sneak'}
                </button>
              </div>
            </div>
          )}

          {/* Owned Romance Gifts */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Tas Hadiah Karakter
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveSheet('none');
                  onOpenGiftShop();
                }}
                className="text-[11px] font-mono font-bold text-rose-300 hover:text-rose-200"
              >
                + Toko Hadiah
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {ROMANCE_GIFTS.map((gift) => {
                const count = progress.giftsInventory?.[gift.id] ?? 0;
                return (
                  <div
                    key={gift.id}
                    className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                      count > 0
                        ? 'bg-rose-950/25 border-rose-500/40 text-rose-100'
                        : 'bg-[#0b0f19] border-[#1c2438] text-slate-500'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Gift className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      <span className="truncate">{gift.name}</span>
                    </span>
                    <span className="font-mono font-bold tabular-nums shrink-0">x{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Owned Daily Supplies */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
              Suplai Harian
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
              {DAILY_SUPPLY_ITEMS.map((sup) => {
                const count = progress.dailySuppliesInventory?.[sup.id] ?? 0;
                return (
                  <div
                    key={sup.id}
                    className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                      count > 0
                        ? 'bg-[#131b2c] border-emerald-500/40 text-slate-100'
                        : 'bg-[#0b0f19] border-[#1c2438] text-slate-500'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{sup.name}</div>
                      <div className="text-[10px] opacity-80 truncate">{sup.effectSummary}</div>
                    </div>
                    {count > 0 && onUseSupply ? (
                      <button
                        type="button"
                        onClick={() => onUseSupply(sup.id)}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-mono font-bold whitespace-nowrap shrink-0"
                      >
                        Pakai ({count})
                      </button>
                    ) : (
                      <span className="font-mono font-bold tabular-nums shrink-0">x{count}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Tools & Sub-Menus Pop-Up Sheet */}
      {activeSheet === 'tools' && (
        <section
          aria-label="Pop-Up Menu Fitur dan Alat"
          className="fixed bottom-[66px] left-2 right-2 sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-xl z-50 rounded-2xl border border-[#2c3a57] bg-[#0e1320]/98 backdrop-blur-md shadow-2xl p-4 space-y-3 max-h-[70vh] overflow-y-auto"
        >
          <div className="flex items-center justify-between border-b border-[#1f2940] pb-2">
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-sky-400" />
              <h3 className="text-sm font-bold text-white font-['Plus_Jakarta_Sans']">
                Menu Navigasi &amp; Fitur
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveSheet('none')}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-[#161e30] border border-[#2a3854] text-slate-300 hover:text-white"
              aria-label="Tutup Menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {toolItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSheet('none');
                  item.onClick();
                }}
                className={`min-h-[46px] px-3 py-2 rounded-xl bg-[#131929] hover:bg-[#1b243b] border text-left text-xs font-medium flex items-center justify-between gap-2 transition-colors ${
                  item.accentClass ?? 'border-[#25314d] text-slate-200'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-mono font-bold tabular-nums shrink-0">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 8-Bit Sound Mood Editor Pop-Up Sheet */}
      {activeSheet === 'sfx_mood' && (
        <section
          aria-label="Editor Mood Suara 8-Bit Retro"
          className="fixed bottom-[66px] left-2 right-2 sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-xl z-50 rounded-2xl border border-[#2c3a57] bg-[#0e1320]/98 backdrop-blur-md shadow-2xl p-4 space-y-3.5 max-h-[72vh] overflow-y-auto"
        >
          <div className="flex items-center justify-between border-b border-[#1f2940] pb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Music className="w-4 h-4 text-sky-400 shrink-0" />
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white font-['Plus_Jakarta_Sans'] truncate">
                  Editor Mood Suara 8-Bit Retro
                </h3>
                <p className="text-[11px] text-slate-400 font-['DM_Sans'] truncate">
                  Ubah set efek suara UI Visual Novel secara langsung tanpa mengubah kode.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveSheet('none')}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-[#161e30] border border-[#2a3854] text-slate-300 hover:text-white shrink-0"
              aria-label="Tutup Editor Mood Suara"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(Object.keys(RETRO_SFX_MOOD_PRESETS) as RetroSfxMoodId[]).map((moodKey) => {
              const preset = RETRO_SFX_MOOD_PRESETS[moodKey];
              const isSelected = sfxMood === moodKey;
              return (
                <button
                  key={moodKey}
                  type="button"
                  data-sfx-handled="true"
                  onClick={() => {
                    setRetroUiSfxMood(moodKey);
                    setSfxMood(moodKey);
                    playRetroUiSfx('vn_confirm', moodKey);
                  }}
                  className={`min-h-[68px] p-3 rounded-xl border text-left transition-colors space-y-1 ${
                    isSelected
                      ? 'bg-[#172136] border-sky-400 text-white'
                      : 'bg-[#111623] hover:bg-[#171f31] border-[#232f48] text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold font-['Plus_Jakarta_Sans'] flex items-center gap-1.5">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: preset.accentColor }}
                      />
                      <span>{preset.label}</span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {isSelected ? 'Aktif' : 'Pilih'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug font-['DM_Sans']">
                    {preset.description}
                  </p>
                  <div className="text-[10px] font-mono text-sky-300/90">
                    {preset.chipSignature}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live 8-Bit Cue Audition Bar */}
          <div className="pt-2 border-t border-[#1f2940] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-slate-300">
                Uji Aset Suara ({activeMoodPreset.shortLabel})
              </span>
              {onToggleAudio && (
                <button
                  type="button"
                  onClick={onToggleAudio}
                  className="px-2.5 py-1 rounded-lg bg-[#151d2e] border border-[#2a3854] text-[11px] font-mono text-slate-200 hover:text-white inline-flex items-center gap-1.5"
                >
                  {isMuted ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>{isMuted ? 'Suara Mati (Klik Aktifkan)' : 'Suara Aktif'}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {previewCueIds.map((cueId) => {
                const asset = activeMoodPreset.assets[cueId];
                return (
                  <button
                    key={cueId}
                    type="button"
                    data-sfx-handled="true"
                    onClick={() => playRetroUiSfx(cueId, sfxMood)}
                    className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-[#131929] hover:bg-[#1c263d] border border-[#25314d] text-left transition-colors"
                  >
                    <div className="text-[11px] font-mono font-bold text-white truncate">
                      ▶ {asset.label}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">
                      {asset.chipPreset}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Bottom-Aligned Contextual Thumb Dock */}
      <nav
        aria-label="Kontrol Kontekstual Bawah"
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#0d111a]/95 backdrop-blur-md border-t border-[#243048] px-1.5 sm:px-2 py-1.5"
      >
        <div className="max-w-2xl mx-auto grid grid-cols-6 gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveSheet('none');
              onPrimaryContextAction();
            }}
            className={`min-h-[48px] px-1 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono font-bold transition-colors ${
              mode === 'vn'
                ? 'bg-emerald-950/65 hover:bg-emerald-900/70 border-emerald-500/45 text-emerald-200'
                : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-300 text-slate-950'
            }`}
          >
            {mode === 'vn' ? (
              <>
                <Coffee className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-full">Hari Baru</span>
              </>
            ) : (
              <>
                <Terminal className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-full">Interaksi</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSheet('none');
              onSnapPhoto();
            }}
            className="min-h-[48px] px-1 py-1 rounded-xl bg-[#161c2c] hover:bg-[#1f283e] border border-purple-500/45 text-purple-200 flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono font-bold transition-colors"
          >
            {mode === 'vn' ? (
              <Sparkles className="w-4 h-4 text-purple-300 shrink-0" />
            ) : (
              <Camera className="w-4 h-4 text-purple-300 shrink-0" />
            )}
            <span className="truncate max-w-full">Foto</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveSheet((cur) => (cur === 'inventory' ? 'none' : 'inventory'))
            }
            aria-expanded={activeSheet === 'inventory'}
            className={`relative min-h-[48px] px-1 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono font-bold transition-colors ${
              activeSheet === 'inventory'
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-[#161c2c] hover:bg-[#1f283e] border-amber-500/45 text-amber-200'
            }`}
          >
            <Package className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-full">Inventori</span>
            {totalInventoryCount > 0 && activeSheet !== 'inventory' && (
              <span className="absolute top-1 right-1 px-1 rounded bg-amber-400 text-slate-950 text-[9px] font-bold tabular-nums leading-tight">
                {totalInventoryCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSheet('none');
              onOpenPhone();
            }}
            className="relative min-h-[48px] px-1 py-1 rounded-xl bg-sky-600 hover:bg-sky-500 border border-sky-400/70 text-white flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono font-bold transition-colors"
          >
            <Smartphone className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-full">Ponsel</span>
            {unreadPhoneCount > 0 && (
              <span className="absolute top-1 right-1 px-1 rounded bg-amber-300 text-slate-950 text-[9px] font-bold tabular-nums leading-tight">
                {unreadPhoneCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveSheet((cur) => (cur === 'sfx_mood' ? 'none' : 'sfx_mood'))
            }
            aria-expanded={activeSheet === 'sfx_mood'}
            title={`Mood SFX 8-Bit: ${activeMoodPreset.label}`}
            className={`min-h-[48px] px-1 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono font-bold transition-colors ${
              activeSheet === 'sfx_mood'
                ? 'bg-rose-500 text-slate-950 border-rose-300'
                : 'bg-[#161c2c] hover:bg-[#1f283e] border-rose-500/45 text-rose-200'
            }`}
          >
            <Music className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-full">{activeMoodPreset.shortLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet((cur) => (cur === 'tools' ? 'none' : 'tools'))}
            aria-expanded={activeSheet === 'tools'}
            className={`min-h-[48px] px-1 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono font-bold transition-colors ${
              activeSheet === 'tools'
                ? 'bg-sky-500 text-slate-950 border-sky-300'
                : 'bg-[#161c2c] hover:bg-[#1f283e] border-[#2d3b59] text-slate-200'
            }`}
          >
            <LayoutGrid className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-full">Menu</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
