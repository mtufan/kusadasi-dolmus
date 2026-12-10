export interface FeatureFlags {
  /**
   * Removable Premium Module: Zero-token client-side Voice Q&A Assistant.
   * Set to `false` or pass `?asistan=0` (or toggle in Admin Panel) to strip from base tier.
   */
  instantVoiceAssistant: boolean;
}

export const DEFAULT_FEATURES: FeatureFlags = {
  instantVoiceAssistant: true,
};
