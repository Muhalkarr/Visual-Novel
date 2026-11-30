import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  CloudFog,
  CloudRain,
  Copy,
  Crown,
  Download,
  Sun,
  ZapOff,
} from 'lucide-react';
import {
  getEnvironmentModifiers,
  getVipTierDef,
} from '../engine/RecLifeCycleManager';
import {
  VIP_CONTRACT_TIERS,
  VipContractTierId,
  WeatherCondition,
} from '../types/studioGameSchema';

type DartTab = 'rent_vip' | 'weather_flame';

export const VipRentWeatherFlameGenerator: React.FC = () => {
  const [vipTier, setVipTier] = useState<VipContractTierId>('gold');
  const [dayCount, setDayCount] = useState<number>(4);
  const [dueDayCount, setDueDayCount] = useState<number>(7);
  const [weather, setWeather] = useState<WeatherCondition>('rain');
  const [blackoutActive, setBlackoutActive] = useState<boolean>(false);
  const [autoWeather, setAutoWeather] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<DartTab>('rent_vip');
  const [copied, setCopied] = useState(false);

  const tierDef = getVipTierDef(vipTier);
  const envMods = getEnvironmentModifiers(weather, blackoutActive);
  const daysRemaining = Math.max(0, dueDayCount - dayCount);
  const isOverdue = dayCount > dueDayCount;

  const dartFiles = useMemo(() => {
    const rentCode = `// lib/state/rent_vip_contract_notifier.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

enum VipContractTier { starter, silver, gold, platinum }

class VipContractSpec {
  final VipContractTier tier;
  final String name;
  final int dailyCoinBonus;
  final int weeklyRentBase;
  final int campusTubeBonusPct;
  final int minReputation;
  final int extraMemorySlots;
  final int autoGraceDays;

  const VipContractSpec({
    required this.tier,
    required this.name,
    required this.dailyCoinBonus,
    required this.weeklyRentBase,
    required this.campusTubeBonusPct,
    required this.minReputation,
    this.extraMemorySlots = 0,
    this.autoGraceDays = 0,
  });

  static const Map<VipContractTier, VipContractSpec> catalog = {
    VipContractTier.starter: VipContractSpec(
      tier: VipContractTier.starter,
      name: 'Kontrak Perintis',
      dailyCoinBonus: 10,
      weeklyRentBase: 220,
      campusTubeBonusPct: 0,
      minReputation: 0,
    ),
    VipContractTier.silver: VipContractSpec(
      tier: VipContractTier.silver,
      name: 'VIP Perak',
      dailyCoinBonus: 30,
      weeklyRentBase: 270,
      campusTubeBonusPct: 8,
      minReputation: 25,
    ),
    VipContractTier.gold: VipContractSpec(
      tier: VipContractTier.gold,
      name: 'VIP Emas',
      dailyCoinBonus: 65,
      weeklyRentBase: 340,
      campusTubeBonusPct: 16,
      minReputation: 50,
      extraMemorySlots: 1,
    ),
    VipContractTier.platinum: VipContractSpec(
      tier: VipContractTier.platinum,
      name: 'VIP Platinum',
      dailyCoinBonus: 115,
      weeklyRentBase: 430,
      campusTubeBonusPct: 28,
      minReputation: 75,
      extraMemorySlots: 2,
      autoGraceDays: 1,
    ),
  };
}

class RentContractState {
  final int dayCount;
  final int dueDayCount;
  final int coins;
  final int campusReputation;
  final VipContractTier vipTier;
  final bool overdue;

  const RentContractState({
    this.dayCount = ${dayCount},
    this.dueDayCount = ${dueDayCount},
    this.coins = 280,
    this.campusReputation = 55,
    this.vipTier = VipContractTier.${vipTier},
    this.overdue = ${isOverdue ? 'true' : 'false'},
  });

  VipContractSpec get spec => VipContractSpec.catalog[vipTier]!;
  int get daysRemaining => (dueDayCount - dayCount).clamp(0, 30);

  RentContractState copyWith({
    int? dayCount,
    int? dueDayCount,
    int? coins,
    int? campusReputation,
    VipContractTier? vipTier,
    bool? overdue,
  }) =>
      RentContractState(
        dayCount: dayCount ?? this.dayCount,
        dueDayCount: dueDayCount ?? this.dueDayCount,
        coins: coins ?? this.coins,
        campusReputation: campusReputation ?? this.campusReputation,
        vipTier: vipTier ?? this.vipTier,
        overdue: overdue ?? this.overdue,
      );
}

class RentVipContractNotifier extends StateNotifier<RentContractState> {
  RentVipContractNotifier() : super(const RentContractState());

  void advanceDay() {
    final nextDay = state.dayCount + 1;
    final bonus = state.spec.dailyCoinBonus;
    var nextDue = state.dueDayCount;
    var overdue = state.overdue;
    if (nextDay > nextDue) {
      if (state.spec.autoGraceDays > 0 && !overdue) {
        nextDue += state.spec.autoGraceDays;
      } else {
        overdue = true;
      }
    }
    state = state.copyWith(
      dayCount: nextDay,
      dueDayCount: nextDue,
      coins: state.coins + 15 + bonus,
      overdue: overdue,
    );
  }

  bool upgradeTier(VipContractTier target) {
    final targetSpec = VipContractSpec.catalog[target]!;
    if (state.campusReputation < targetSpec.minReputation) return false;
    state = state.copyWith(vipTier: target);
    return true;
  }
}

final rentVipProvider = StateNotifierProvider<RentVipContractNotifier, RentContractState>(
  (ref) => RentVipContractNotifier(),
);

class RentVipHudBadge extends ConsumerWidget {
  const RentVipHudBadge({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final rent = ref.watch(rentVipProvider);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
      decoration: BoxDecoration(
        color: rent.overdue ? const Color(0xFF4C0519) : const Color(0xFF0F172A),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: rent.overdue ? const Color(0xFFF43F5E) : const Color(0xFFF59E0B)),
      ),
      child: Text(
        '\${rent.spec.name} · Sewa \${rent.daysRemaining}h lagi (+¢\${rent.spec.dailyCoinBonus}/hari)',
        style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold),
      ),
    );
  }
}`;

    const weatherCode = `// lib/game/systems/weather_blackout_flame_system.dart
import 'dart:math';
import 'dart:ui';
import 'package:flame/components.dart';

enum WeatherCondition { clear, rain, fog }

class WeatherBlackoutFlameSystem extends Component {
  WeatherCondition weather = WeatherCondition.${weather};
  bool blackoutActive = ${blackoutActive ? 'true' : 'false'};
  bool autoShiftEnabled = ${autoWeather ? 'true' : 'false'};

  double _shiftAcc = 0;
  double blackoutSecondsLeft = ${blackoutActive ? '20.0' : '0.0'};
  final Random _rng = Random();

  /// Hujan meredam suara langkah (${weather === 'rain' ? '0.65x' : '1.0x'}); Kabut & Blackout memangkas jarak pandang
  double get noiseMultiplier => weather == WeatherCondition.rain ? 0.65 : (weather == WeatherCondition.fog ? 0.92 : 1.0);

  double get visionMultiplier {
    final base = weather == WeatherCondition.fog ? 0.68 : (weather == WeatherCondition.rain ? 0.88 : 1.0);
    return blackoutActive ? base * 0.72 : base;
  }

  double get detectionRateMultiplier {
    final base = weather == WeatherCondition.fog ? 0.78 : (weather == WeatherCondition.rain ? 0.90 : 1.0);
    return blackoutActive ? base * 0.86 : base;
  }

  void setManualWeather(WeatherCondition next) {
    weather = next;
  }

  void triggerBlackout({double durationSec = 20.0}) {
    blackoutActive = true;
    blackoutSecondsLeft = durationSec;
  }

  @override
  void update(double dt) {
    super.update(dt);
    if (blackoutActive && blackoutSecondsLeft > 0) {
      blackoutSecondsLeft = (blackoutSecondsLeft - dt).clamp(0.0, 99.0);
      if (blackoutSecondsLeft <= 0) blackoutActive = false;
    }

    if (autoShiftEnabled) {
      _shiftAcc += dt;
      if (_shiftAcc >= 24.0) {
        _shiftAcc = 0;
        final roll = _rng.nextDouble();
        if (roll < 0.28 && !blackoutActive) {
          triggerBlackout();
        } else {
          weather = roll < 0.45
              ? WeatherCondition.rain
              : (roll < 0.72 ? WeatherCondition.fog : WeatherCondition.clear);
        }
      }
    }
  }

  void renderAtmosphericOverlay(Canvas canvas, Size viewport, Offset playerScreenPos) {
    if (blackoutActive) {
      final maskPaint = Paint()
        ..shader = Gradient.radial(
          playerScreenPos,
          210,
          [const Color(0x14020617), const Color(0xD6020617)],
          [0.2, 1.0],
        );
      canvas.drawRect(Offset.zero & viewport, maskPaint);
    }
    if (weather == WeatherCondition.fog) {
      canvas.drawRect(
        Offset.zero & viewport,
        Paint()..color = const Color(0x3894A3B8),
      );
    }
  }
}`;

    return {
      rent_vip: { filename: 'rent_vip_contract_notifier.dart', content: rentCode },
      weather_flame: { filename: 'weather_blackout_flame_system.dart', content: weatherCode },
    };
  }, [vipTier, dayCount, dueDayCount, isOverdue, weather, blackoutActive, autoWeather]);

  const currentFile = dartFiles[activeTab];

  const handleCopy = () => {
    navigator.clipboard.writeText(currentFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([currentFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentFile.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div id="vip-rent-weather-generator" className="mt-8 pt-6 border-t border-[#1e2638] space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2 font-['Plus_Jakarta_Sans']">
            <Crown className="w-5 h-5 text-amber-400" />
            <span>Sewa Kos Kontrak VIP 4-Tier &amp; Sistem Cuaca / Pemadaman Flame</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Konfigurasikan tenggat sewa kos, 4 tier kontrak VIP, serta efek cuaca hujan/kabut dan pemadaman listrik acak pada radius deteksi stealth.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: VIP Rent + Weather Simulator (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* 4-Tier VIP Contract Card */}
          <div className="rounded-xl bg-[#121722] border border-[#1e2638] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4" />
                <span>Simulasi Tenggat Sewa &amp; Kontrak VIP</span>
              </span>
              <span
                className={`text-xs font-mono font-bold tabular-nums ${
                  isOverdue ? 'text-rose-400' : 'text-emerald-300'
                }`}
              >
                {isOverdue ? 'JATUH TEMPO' : `${daysRemaining} hari tersisa`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {VIP_CONTRACT_TIERS.map((t) => {
                const active = vipTier === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setVipTier(t.id)}
                    className={`p-2 rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-[#0d121c] border-[#1e2638] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center justify-between">
                      <span>{t.name}</span>
                      <span className="font-mono text-amber-300">+¢{t.dailyCoinBonus}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 font-mono">
                      Rep ≥{t.minReputation} · Tube +{t.campusTubeBonusPct}%
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                Hari #{dayCount} / Tenggat #{dueDayCount}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setDayCount((d) => d + 1)}
                  className="px-2.5 py-1 rounded-md bg-[#1a2233] hover:bg-[#25324b] text-slate-200 border border-[#2a3854] text-xs font-medium whitespace-nowrap"
                >
                  +1 Hari
                </button>
                <button
                  onClick={() => {
                    setDueDayCount(dayCount + 7);
                  }}
                  className="px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                >
                  Bayar (¢{tierDef.weeklyRentBase})
                </button>
              </div>
            </div>
          </div>

          {/* Dynamic Weather & Blackout Card */}
          <div className="rounded-xl bg-[#121722] border border-[#1e2638] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-300">
                Cuaca Dinamis &amp; Pemadaman Listrik
              </span>
              <button
                onClick={() => setAutoWeather((v) => !v)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono border whitespace-nowrap ${
                  autoWeather
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-[#1a2233] border-[#2a3854] text-slate-400'
                }`}
              >
                Auto Acak: {autoWeather ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <button
                onClick={() => setWeather('clear')}
                className={`flex flex-col items-center gap-1 py-2 px-1.5 rounded-lg border text-[11px] font-medium ${
                  weather === 'clear'
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-[#0d121c] border-[#1e2638] text-slate-400'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Cerah</span>
              </button>
              <button
                onClick={() => setWeather('rain')}
                className={`flex flex-col items-center gap-1 py-2 px-1.5 rounded-lg border text-[11px] font-medium ${
                  weather === 'rain'
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-[#0d121c] border-[#1e2638] text-slate-400'
                }`}
              >
                <CloudRain className="w-3.5 h-3.5" />
                <span>Hujan</span>
              </button>
              <button
                onClick={() => setWeather('fog')}
                className={`flex flex-col items-center gap-1 py-2 px-1.5 rounded-lg border text-[11px] font-medium ${
                  weather === 'fog'
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-[#0d121c] border-[#1e2638] text-slate-400'
                }`}
              >
                <CloudFog className="w-3.5 h-3.5" />
                <span>Kabut</span>
              </button>
              <button
                onClick={() => setBlackoutActive((b) => !b)}
                className={`flex flex-col items-center gap-1 py-2 px-1.5 rounded-lg border text-[11px] font-medium ${
                  blackoutActive
                    ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                    : 'bg-[#0d121c] border-[#1e2638] text-slate-400'
                }`}
              >
                <ZapOff className="w-3.5 h-3.5" />
                <span>Blackout</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1e2638] text-xs font-mono tabular-nums">
              <div className="p-2 rounded-lg bg-[#0d121c] border border-[#1a2335]">
                <span className="text-[10px] text-slate-400 block">Suara Langkah</span>
                <span className="text-sky-300 font-bold">{Math.round(envMods.noiseMultiplier * 100)}%</span>
              </div>
              <div className="p-2 rounded-lg bg-[#0d121c] border border-[#1a2335]">
                <span className="text-[10px] text-slate-400 block">Pandang Guard</span>
                <span className="text-amber-300 font-bold">{Math.round(envMods.visionMultiplier * 100)}%</span>
              </div>
              <div className="p-2 rounded-lg bg-[#0d121c] border border-[#1a2335]">
                <span className="text-[10px] text-slate-400 block">Laju Deteksi</span>
                <span className="text-emerald-300 font-bold">{Math.round(envMods.detectionRateMultiplier * 100)}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Dart Code Tabs (7 cols) */}
        <div className="lg:col-span-7 rounded-xl overflow-hidden border border-[#1e2638] bg-[#0c1018]">
          <div className="px-3 py-2 bg-[#141b27] border-b border-[#1e2638] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setActiveTab('rent_vip')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors whitespace-nowrap ${
                  activeTab === 'rent_vip'
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#1e283a]'
                }`}
              >
                rent_vip_contract_notifier.dart
              </button>
              <button
                onClick={() => setActiveTab('weather_flame')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors whitespace-nowrap ${
                  activeTab === 'weather_flame'
                    ? 'bg-sky-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#1e283a]'
                }`}
              >
                weather_blackout_flame_system.dart
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleCopy}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1a2233] hover:bg-[#25324b] text-slate-200 border border-[#2a3854] text-[11px] font-mono whitespace-nowrap"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-sky-400" />}
                <span>{copied ? 'Tersalin' : 'Copy'}</span>
              </button>
              <button
                onClick={handleDownload}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold whitespace-nowrap"
              >
                <Download className="w-3 h-3" />
                <span>Unduh .dart</span>
              </button>
            </div>
          </div>
          <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto max-h-[460px] leading-relaxed">
            <code>{currentFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
