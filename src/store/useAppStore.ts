import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_FEATURES, FeatureFlags } from '../config/features';
import { INITIAL_SPONSORS } from '../data/sponsors';
import { AppTab, Language, Sponsor } from '../types';

const SPONSORS_KEY = 'kusadasi_dolmus_sponsors_v1';
const ANNOUNCEMENT_KEY = 'kusadasi_dolmus_announcement_v1';
const FEATURES_KEY = 'kusadasi_dolmus_features_v1';

function loadInitialSponsors(): Sponsor[] {
  try {
    const raw = localStorage.getItem(SPONSORS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Sponsor[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return INITIAL_SPONSORS;
}

function loadInitialAnnouncement(): string {
  try {
    const raw = localStorage.getItem(ANNOUNCEMENT_KEY);
    if (raw !== null) return raw;
  } catch {
    // ignore
  }
  return 'Yaz sezonu seferleri başladı: Hat 5 (Kadınlar Denizi) 01:00’e kadar 5 dakikada bir!';
}

function getQueryDefaults(): { lineId: string | null; lang: Language } {
  try {
    const params = new URLSearchParams(window.location.search);
    const line = params.get('line');
    const langParam = params.get('lang');
    const lang: Language =
      langParam === 'en' || langParam === 'de' || langParam === 'tr' ? langParam : 'tr';
    return { lineId: line, lang };
  } catch {
    return { lineId: null, lang: 'tr' };
  }
}

function loadInitialFeatures(): FeatureFlags {
  try {
    const params = new URLSearchParams(window.location.search);
    const asistanParam = params.get('asistan');
    if (asistanParam === '0' || asistanParam === '1') {
      const next = { ...DEFAULT_FEATURES, instantVoiceAssistant: asistanParam === '1' };
      localStorage.setItem(FEATURES_KEY, JSON.stringify(next));
      return next;
    }
    const raw = localStorage.getItem(FEATURES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FeatureFlags>;
      return { ...DEFAULT_FEATURES, ...parsed };
    }
  } catch {
    // ignore
  }
  return DEFAULT_FEATURES;
}

export function useAppStore() {
  const defaults = getQueryDefaults();
  const [activeTab, setActiveTab] = useState<AppTab>('rider');
  const [language, setLanguage] = useState<Language>(defaults.lang);
  const [selectedLineId, setSelectedLineId] = useState<string | null>(defaults.lineId);
  const [sponsors, setSponsors] = useState<Sponsor[]>(loadInitialSponsors);
  const [announcement, setAnnouncement] = useState<string>(loadInitialAnnouncement);
  const [features, setFeatures] = useState<FeatureFlags>(loadInitialFeatures);

  useEffect(() => {
    try {
      localStorage.setItem(FEATURES_KEY, JSON.stringify(features));
    } catch {
      // ignore
    }
  }, [features]);

  const toggleFeature = useCallback((key: keyof FeatureFlags) => {
    setFeatures((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SPONSORS_KEY, JSON.stringify(sponsors));
    } catch {
      // ignore
    }
  }, [sponsors]);

  useEffect(() => {
    try {
      localStorage.setItem(ANNOUNCEMENT_KEY, announcement);
    } catch {
      // ignore
    }
  }, [announcement]);

  const addSponsor = useCallback((newSponsor: Omit<Sponsor, 'id' | 'impressions' | 'clicks'>) => {
    const item: Sponsor = {
      ...newSponsor,
      id: `sp-${Date.now()}`,
      impressions: 1,
      clicks: 0,
    };
    setSponsors((prev) => [item, ...prev]);
    return item;
  }, []);

  const toggleSponsor = useCallback((id: string) => {
    setSponsors((prev) => prev.map((s) => (s.id === id ? { ...s, active: !s.active } : s)));
  }, []);

  const deleteSponsor = useCallback((id: string) => {
    setSponsors((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const recordImpression = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const setIds = new Set(ids);
    setSponsors((prev) =>
      prev.map((s) => (setIds.has(s.id) ? { ...s, impressions: s.impressions + 1 } : s))
    );
  }, []);

  const recordClick = useCallback((id: string) => {
    setSponsors((prev) =>
      prev.map((s) => (s.id === id ? { ...s, clicks: s.clicks + 1 } : s))
    );
  }, []);

  return {
    activeTab,
    setActiveTab,
    language,
    setLanguage,
    selectedLineId,
    setSelectedLineId,
    sponsors,
    addSponsor,
    toggleSponsor,
    deleteSponsor,
    recordImpression,
    recordClick,
    announcement,
    setAnnouncement,
    features,
    toggleFeature,
  };
}
