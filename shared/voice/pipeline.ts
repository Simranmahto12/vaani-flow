import type { InventoryItem, Site, UserRole, VoiceInputSource, VoiceProcessResult } from '../types';
import { translateToEnglish } from './translator';
import { detectIntent } from './intentDetector';
import { generateStructuredDraft } from './structuredGenerator';

export interface VoicePipelineContext {
  role: UserRole;
  inventory: InventoryItem[];
  sites: Site[];
  now?: Date;
}

/**
 * Unified 4-stage Multilingual Voice Engine pipeline:
 * 1. Speech Input (provided as live-mic, manual-text, or clearly tagged demo-sample)
 * 2. Multilingual Normalization & Translation (Hindi, Hinglish, Marathi, Tamil, Telugu, Bengali, Gujarati, English)
 * 3. Role-aware Intent Detection
 * 4. Structured Editable Data Generation
 */
export function processVoiceCommand(
  rawText: string,
  source: VoiceInputSource,
  context: VoicePipelineContext,
): VoiceProcessResult {
  const translation = translateToEnglish(rawText);
  const intentRes = detectIntent(rawText, translation.normalizedText, context.role);
  const { draft, warnings } = generateStructuredDraft(
    intentRes.intent,
    rawText,
    translation.translatedEnglish,
    context,
  );

  return {
    rawText: rawText.trim(),
    source,
    detectedLanguage: translation.detectedLanguage,
    translatedEnglish: translation.translatedEnglish,
    intent: intentRes.intent,
    confidence: intentRes.confidence,
    intentReason: intentRes.reason,
    draft,
    warnings,
    timestamp: (context.now ?? new Date()).toISOString(),
  };
}
