/**
 * Barrel that imports all adapters so they self-register, then re-exports
 * the registry surface. Import this once before calling generateImageWithFallback.
 */

import './openai-image';
import './fal-seedream';
import './fal-seedance';

export * from './types';
export * from './registry';
export {
  getOpenAIApiKey,
  getFalApiKey,
  hasApiKey,
  CredentialMissingError,
} from './credentials';
