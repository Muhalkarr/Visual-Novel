import { WeatherCondition } from '../types/studioGameSchema';

export interface StressState {
  currentStress: number; // 0..100
  maxStress: number;
  isHighStress: boolean;
}

export function createDefaultStressState(initial = 15): StressState {
  return {
    currentStress: initial,
    maxStress: 100,
    isHighStress: initial >= 75,
  };
}

export function getStressGainPerSecond(
  hasRiskyChoice: boolean,
  weather: WeatherCondition = 'clear',
  exposureRate = 0
): number {
  if (!hasRiskyChoice) return 0;
  const weatherBonus = weather === 'fog' ? 2.2 : weather === 'rain' ? 1.4 : 0;
  const heatBonus = exposureRate >= 60 ? 2.0 : exposureRate >= 40 ? 1.0 : 0;
  return 7.5 + weatherBonus + heatBonus;
}

export function evaluateStressDelta(
  state: StressState,
  isHighRiskChoice: boolean,
  lingeringSeconds: number,
  perSecondRate = 8
): { nextState: StressState; stressAlert: string | null } {
  let add = lingeringSeconds * perSecondRate;
  if (isHighRiskChoice) {
    add += 12;
  }
  const nextVal = Math.min(state.maxStress, state.currentStress + add);
  const isHigh = nextVal >= 75;

  return {
    nextState: {
      currentStress: nextVal,
      maxStress: state.maxStress,
      isHighStress: isHigh,
    },
    stressAlert: isHigh
      ? 'TEKANAN MENTAL KRITIS! Tentukan pilihan sebelum impuls berisiko mengambil alih.'
      : null,
  };
}
