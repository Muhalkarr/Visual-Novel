/**
 * WeatherSystem: Manages dynamic weather states (clear, rain, storm, fog),
 * visual overlay configuration, audio ambient binding, and gameplay stealth/photo multipliers.
 */

import { WeatherCondition } from '../types/studioGameSchema';

export interface WeatherSystemConfig {
  weather: WeatherCondition;
  label: string;
  moodIcon: 'sun' | 'cloud-rain' | 'cloud-fog';
  moodLabel: string;
  psychologicalState: string;
  ambientIntensity: number;
  photoScoreMultiplier: number;
  stealthScoreMultiplier: number;
  visionRangeMultiplier: number;
  footstepNoiseMultiplier: number;
  particleColor: string;
  ambientTrackId: string;
  bonusLabel: string;
}

export const WEATHER_SYSTEM_CONFIGS: Record<WeatherCondition, WeatherSystemConfig> = {
  clear: {
    weather: 'clear',
    label: 'Cerah Berawan',
    moodIcon: 'sun',
    moodLabel: 'Fokus Jernih',
    psychologicalState: 'Pikiran tenang & objektif; obrolan sosial terasa lebih hangat.',
    ambientIntensity: 0.35,
    photoScoreMultiplier: 1.0,
    stealthScoreMultiplier: 1.0,
    visionRangeMultiplier: 1.0,
    footstepNoiseMultiplier: 1.0,
    particleColor: '#fef08a',
    ambientTrackId: 'campus_morning',
    bonusLabel: 'Standar Kampus',
  },
  rain: {
    weather: 'rain',
    label: 'Hujan Deras & Petir',
    moodIcon: 'cloud-rain',
    moodLabel: 'Nostalgia Waspada',
    psychologicalState: 'Rintik hujan memicu kewaspadaan tinggi & introspeksi mendalam.',
    ambientIntensity: 1.0,
    photoScoreMultiplier: 1.25,
    stealthScoreMultiplier: 1.20,
    visionRangeMultiplier: 0.85,
    footstepNoiseMultiplier: 0.65,
    particleColor: '#38bdf8',
    ambientTrackId: 'evening_nostalgia',
    bonusLabel: 'Suara Langkah Teredam 35% · Foto +25%',
  },
  fog: {
    weather: 'fog',
    label: 'Kabut Pekat Kampus',
    moodIcon: 'cloud-fog',
    moodLabel: 'Resah & Misterius',
    psychologicalState: 'Kabut tebal menutupi jarak pandang dan meningkatkan ketegangan batin.',
    ambientIntensity: 0.78,
    photoScoreMultiplier: 1.30,
    stealthScoreMultiplier: 1.25,
    visionRangeMultiplier: 0.68,
    footstepNoiseMultiplier: 0.75,
    particleColor: '#e2e8f0',
    ambientTrackId: 'observatory_night',
    bonusLabel: 'Penglihatan Satpam -32% · Foto +30%',
  },
};

export class WeatherSystem {
  private currentWeather: WeatherCondition = 'clear';

  constructor(initialWeather: WeatherCondition = 'clear') {
    this.currentWeather = initialWeather;
  }

  public setWeather(weather: WeatherCondition): WeatherSystemConfig {
    this.currentWeather = weather;
    return WEATHER_SYSTEM_CONFIGS[weather] ?? WEATHER_SYSTEM_CONFIGS.clear;
  }

  public getCurrentConfig(): WeatherSystemConfig {
    return WEATHER_SYSTEM_CONFIGS[this.currentWeather] ?? WEATHER_SYSTEM_CONFIGS.clear;
  }

  public computeNextAutoWeather(dayCount: number, slotKey: string): WeatherCondition {
    const hash = (dayCount * 7 + (slotKey === 'morning' ? 1 : slotKey === 'afternoon' ? 3 : slotKey === 'evening' ? 5 : 9)) % 10;
    if (hash < 3) return 'rain';
    if (hash < 5) return 'fog';
    return 'clear';
  }
}
