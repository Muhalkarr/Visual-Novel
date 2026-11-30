/**
 * ExpressionEngine: Evaluates automated character portrait expressions in real-time
 * based on live Relationship Affinity tiers, jealousy, anger, gift feedback, and dynamic context.
 */

import { RomanceCharacterId, RomanceProgressDao, WeatherCondition } from '../types/studioGameSchema';
import { EmotionAlias, normalizeEmotionKey } from './VisualNovelPortraitManager';
import { ChoiceFeedback } from './VisualNovelRelationshipEngine';

export interface ExpressionContext {
  characterId: RomanceCharacterId;
  progress: RomanceProgressDao;
  authoredExpression?: EmotionAlias;
  lastChoiceFeedback?: ChoiceFeedback | null;
  weather?: WeatherCondition;
  stressLevel?: number;
}

export function evaluateCharacterExpression(ctx: ExpressionContext): EmotionAlias {
  const { characterId, progress, authoredExpression, lastChoiceFeedback, weather, stressLevel = 0 } = ctx;

  // 1. Check if character is currently angry / penalty status
  if (progress.angryCharacters?.[characterId]) {
    return 'angry';
  }

  // 2. Check recent choice feedback within 5 seconds
  if (
    lastChoiceFeedback &&
    lastChoiceFeedback.charId === characterId &&
    Date.now() - lastChoiceFeedback.timestamp < 5000
  ) {
    return lastChoiceFeedback.emotion;
  }

  // 3. Check jealousy map or high conversational stress
  const jealousy = progress.jealousyMap?.[characterId] ?? 0;
  if (jealousy >= 45) {
    return 'sad';
  }
  if (stressLevel >= 75) {
    return 'waspada';
  }

  // 4. Check authored expression override if valid & non-neutral
  if (authoredExpression && normalizeEmotionKey(authoredExpression) !== 'neutral') {
    return authoredExpression;
  }

  // 5. Evaluate based on Relationship Affinity tier + weather mood tint
  const affinity = progress.affectionMap[characterId] ?? 0;
  if (affinity >= 75) {
    return weather === 'fog' ? ('senyum' as EmotionAlias) : 'happy';
  } else if (affinity >= 50) {
    return weather === 'rain' ? 'neutral' : ('senyum' as EmotionAlias);
  } else if (affinity < 25) {
    return 'sad';
  }

  if (weather === 'fog' && affinity < 45) {
    return 'waspada';
  }

  return authoredExpression ?? 'neutral';
}
