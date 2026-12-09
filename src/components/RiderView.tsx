import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellRing, Bus, CalendarClock, ChevronDown, ChevronUp, Clock, MapPin, Megaphone, Mic, MicOff, Search, Sparkles, Volume2, X } from 'lucide-react';
import { KUSADASI_ROUTES } from '../data/kusadasiRoutes';
import { TRANSLATIONS } from '../data/i18n';
import {
  extractCleanTranscript,
  getSpeechRecognitionCtor,
  isAndroidBrowser,
  normalizeTr,
  SpeechRecognitionLike,
} from '../services/speechHelper';
import { DolmusRoute, Language, LiveVehicle, Sponsor } from '../types';
import { KusadasiMap } from './KusadasiMap';

interface RiderViewProps {
  vehicles: LiveVehicle[];
  selectedLineId: string | null;
  onSelectLine: (lineId: string | null) => void;
  sponsors: Sponsor[];
  language: Language;
  announcement: string;
  onRecordImpression: (ids: string[]) => void;
  onRecordClick: (id: string) => void;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatMinutes(totalMin: number): string {
  const norm = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function buildDepartureTimes(first: string, last: string, headway: number, offsetMinutes = 0): Array<{ label: string; absMin: number }> {
  const start = toMinutes(first) + offsetMinutes;
  let end = toMinutes(last) + offsetMinutes;
  if (end < start) end += 1440; // past midnight e.g. 01:00
  const list: Array<{ label: string; absMin: number }> = [];
  for (let m = start; m <= end; m += headway) {
    list.push({ label: formatMinutes(m), absMin: m });
  }
  return list;
}

function parseTimeFromQuery(rawQuery: string): { absMin: number; label: string } | null {
  const q = rawQuery.toLocaleLowerCase('tr-TR').replace(/\u0307/g, '');
  const fullMatch = q.match(/\b([01]?\d|2[0-3])[.:]([0-5]\d)\b/);
  if (fullMatch) {
    const h = Number(fullMatch[1]);
    const m = Number(fullMatch[2]);
    return { absMin: h * 60 + m, label: formatMinutes(h * 60 + m) };
  }
  const halfMatch = q.match(/\b([01]?\d|2[0-3])\s*buçuk/);
  if (halfMatch) {
    const h = Number(halfMatch[1]);
    return { absMin: h * 60 + 30, label: formatMinutes(h * 60 + 30) };
  }
  const hourOnly = q.match(/(?:saat\s*|\b)([01]?\d|2[0-3])(?:'?(?:de|da|te|ta))\b|\bsaat\s*([01]?\d|2[0-3])\b/);
  if (hourOnly) {
    const h = Number(hourOnly[1] ?? hourOnly[2]);
    return { absMin: h * 60, label: formatMinutes(h * 60) };
  }
  return null;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function computeStopsWithTiming(
  route: DolmusRoute,
  direction: 'outbound' | 'inbound'
): Array<{ id: string; name: string; minutesFromStart: number }> {
  const ordered = direction === 'outbound' ? route.stops : [...route.stops].reverse();
  let cumMinutes = 0;
  return ordered.map((stop, idx) => {
    if (idx > 0) {
      const prev = ordered[idx - 1];
      const distKm = haversineKm(prev.lat, prev.lng, stop.lat, stop.lng);
      const stepMin = Math.max(2, Math.round(((distKm * 1.4) / 21) * 60));
      cumMinutes += stepMin;
    }
    return {
      id: stop.id,
      name: stop.name,
      minutesFromStart: cumMinutes,
    };
  });
}

function getStopOffsetMinutes(route: DolmusRoute, query: string): { stopName: string; offsetMin: number } | null {
  const q = normalizeTr(query);
  const tokens = q.split(/\s+/).filter((w) => w.length >= 4);
  const ignore = new Set([
    'saat', 'sabah', 'aksam', 'araba', 'dolmus', 'hastane', 'hastaneden', 'hastaneye',
    'kacta', 'gececek', 'onunden', 'kusadasi', 'kalkista', 'dakika', 'dakikada', 'olur', 'numara',
  ]);
  const meaningful = tokens.filter((t) => !ignore.has(t)).map((t) => t.slice(0, 5));
  if (meaningful.length === 0) return null;

  const timed = computeStopsWithTiming(route, 'outbound');
  for (let i = 0; i < route.stops.length; i += 1) {
    const stop = route.stops[i];
    const stopHay = normalizeTr(`${stop.name} ${stop.landmark ?? ''}`);
    if (meaningful.some((stem) => stopHay.includes(stem))) {
      return { stopName: stop.name, offsetMin: timed[i]?.minutesFromStart ?? i * 4 };
    }
  }
  return null;
}

function matchRoutesByNaturalQuery(rawQuery: string, language: Language): DolmusRoute[] {
  const q = normalizeTr(rawQuery);
  if (!q) return [];

  // Strip time tokens like 8.00 / 08:00 before line-number check so "8.00'de" doesn't match Hat 8!
  const qWithoutTimes = q.replace(/\b([01]?\d|2[0-3])[.:]([0-5]\d)\b/g, ' ').replace(/\b\d+'?(?:de|da|te|ta)\b/g, ' ');
  const lineNumMatch = qWithoutTimes.match(/(?:hat\s*|numara\s*)?([1-8])(?:\s*numara)?/);
  const explicitLineId = lineNumMatch ? lineNumMatch[1] : null;

  const tokens = qWithoutTimes.split(/\s+/).filter((w) => w.length >= 3);
  const ignoreWords = new Set([
    'saat', 'kac', 'kacta', 'sabah', 'aksam', 'araba', 'dolmus', 'ilk', 'son',
    'gitmek', 'istiyorum', 'nerede', 'var', 'mi', 'numara', 'soyler', 'misin',
    'onunden', 'gececek', 'kusadasi', 'icin', 'kalkista', 'dakika', 'dakikada', 'olur',
    'nereden', 'gidecek', 'gidiyor', 'sordugumda', 'sure', 'azaldiginda', 'bana', 'hadi', 'kaciyor',
  ]);
  const stems = tokens
    .filter((t) => !ignoreWords.has(t))
    .map((w) => (w.length > 6 ? w.slice(0, 6) : w.length > 4 ? w.slice(0, 4) : w));

  const scored = KUSADASI_ROUTES.map((route) => {
    let score = explicitLineId === route.id ? 3 : 0;
    const haystack = normalizeTr(
      [
        route.name[language],
        route.origin,
        route.destination,
        ...route.landmarks,
        ...route.stops.map((s) => s.name),
      ].join(' ')
    );
    if (qWithoutTimes.trim() && haystack.includes(qWithoutTimes.trim())) score += 5;
    stems.forEach((stem) => {
      if (stem.length >= 3 && haystack.includes(stem)) score += 1;
    });
    return { route, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((s) => s.route);
}

function playDolmusAlarm(lineCode: string, etaMinutes: number): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      [587, 784, 988].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.18, ctx.currentTime + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.14);
        osc.stop(ctx.currentTime + i * 0.14 + 0.2);
      });
    }
  } catch {
    // ignore audio block
  }
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(
        `Hadi çık, dolmuş kaçıyor! ${lineCode} numara ${etaMinutes} dakika içinde geliyor!`
      );
      utter.lang = 'tr-TR';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // ignore speech synth errors
  }
}

export const RiderView: React.FC<RiderViewProps> = ({
  vehicles,
  selectedLineId,
  onSelectLine,
  sponsors,
  language,
  announcement,
  onRecordImpression,
  onRecordClick,
}) => {
  const t = TRANSLATIONS[language];
  const [searchQuery, setSearchQuery] = useState('');
  const [isVoiceSearching, setIsVoiceSearching] = useState(false);
  const [focusedSponsor, setFocusedSponsor] = useState<Sponsor | null>(null);
  const [scheduleDir, setScheduleDir] = useState<'outbound' | 'inbound'>('outbound');
  const [customTime, setCustomTime] = useState<string>('');
  const [showFullSchedule, setShowFullSchedule] = useState(false);
  const [alarmLineId, setAlarmLineId] = useState<string | null>(null);
  const [alarmBanner, setAlarmBanner] = useState<string | null>(null);
  const lastAlertedKeyRef = useRef<string>('');
  const voiceSearchRef = useRef<SpeechRecognitionLike | null>(null);
  const lastImpressedKeyRef = useRef<string>('');

  const selectedRoute = useMemo(
    () => KUSADASI_ROUTES.find((r) => r.id === selectedLineId) ?? null,
    [selectedLineId]
  );

  const parsedQueryTime = useMemo(() => parseTimeFromQuery(searchQuery), [searchQuery]);

  const searchMatches = useMemo(() => {
    return matchRoutesByNaturalQuery(searchQuery, language);
  }, [searchQuery, language]);

  const toggleVoiceSearch = () => {
    if (isVoiceSearching) {
      voiceSearchRef.current?.stop();
      setIsVoiceSearching(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = 'tr-TR';
    rec.continuous = !isAndroidBrowser();
    rec.interimResults = true;
    rec.onresult = (event) => {
      const clean = extractCleanTranscript(event.results);
      if (clean) setSearchQuery(clean);
    };
    rec.onerror = () => setIsVoiceSearching(false);
    rec.onend = () => setIsVoiceSearching(false);
    voiceSearchRef.current = rec;
    try {
      rec.start();
      setIsVoiceSearching(true);
    } catch {
      setIsVoiceSearching(false);
    }
  };

  const visibleSponsors = useMemo(() => {
    return sponsors.filter(
      (s) => s.active && (!selectedLineId || s.lineIds.includes(selectedLineId))
    );
  }, [sponsors, selectedLineId]);

  useEffect(() => {
    const key = `${selectedLineId ?? 'all'}:${visibleSponsors.map((s) => s.id).join(',')}`;
    if (key !== lastImpressedKeyRef.current && visibleSponsors.length > 0) {
      lastImpressedKeyRef.current = key;
      onRecordImpression(visibleSponsors.map((s) => s.id));
    }
  }, [selectedLineId, visibleSponsors, onRecordImpression]);

  const lineVehicles = useMemo(() => {
    return selectedLineId ? vehicles.filter((v) => v.lineId === selectedLineId) : vehicles;
  }, [vehicles, selectedLineId]);

  const nearestEta = useMemo(() => {
    if (lineVehicles.length === 0) return null;
    return Math.min(...lineVehicles.map((v) => v.etaMinutes));
  }, [lineVehicles]);

  useEffect(() => {
    if (!alarmLineId) return;
    const targetVehicles = vehicles.filter((v) => v.lineId === alarmLineId);
    if (targetVehicles.length === 0) return;
    const minEta = Math.min(...targetVehicles.map((v) => v.etaMinutes));
    const route = KUSADASI_ROUTES.find((r) => r.id === alarmLineId);
    if (minEta <= 2 && route) {
      const alertKey = `${alarmLineId}:${Math.floor(Date.now() / 60000)}`;
      if (lastAlertedKeyRef.current !== alertKey) {
        lastAlertedKeyRef.current = alertKey;
        setAlarmBanner(
          `🚌 HADİ ÇIK, DOLMUŞ KAÇIYOR! Hat ${route.code} (${route.destination.split('/')[0].trim()}) ~${minEta} dk içinde geliyor!`
        );
        playDolmusAlarm(route.code, minEta);
      }
    }
  }, [alarmLineId, vehicles]);

  const scheduleInfo = useMemo(() => {
    if (!selectedRoute) return null;
    const offset = scheduleDir === 'inbound' ? Math.min(5, Math.floor(selectedRoute.headwayMinutes / 2)) : 0;
    const allSlots = buildDepartureTimes(
      selectedRoute.firstDeparture,
      selectedRoute.lastDeparture,
      selectedRoute.headwayMinutes,
      offset
    );
    const now = new Date();
    let nowAbs = customTime ? toMinutes(customTime) : now.getHours() * 60 + now.getMinutes();
    const firstAbs = allSlots[0]?.absMin ?? 390;
    if (!customTime && nowAbs < firstAbs && now.getHours() < 4) {
      nowAbs += 1440;
    }
    const upcoming = allSlots.filter((s) => s.absMin >= nowAbs);
    const nextFive = upcoming.slice(0, 5);
    const nextAbs = nextFive[0]?.absMin ?? null;
    return { allSlots, nextFive, nextAbs, nowAbs };
  }, [selectedRoute, scheduleDir, customTime]);

  const handleSponsorClick = (sponsor: Sponsor) => {
    onRecordClick(sponsor.id);
    setFocusedSponsor(sponsor);
  };

  return (
    <div className="rider-container">
      {announcement.trim() && (
        <div className="announcement-bar">
          <Megaphone size={15} />
          <span>{announcement}</span>
        </div>
      )}

      {alarmBanner && (
        <div
          style={{
            background: '#dc2626',
            color: '#ffffff',
            fontSize: 13,
            fontWeight: 800,
            padding: '9px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            zIndex: 700,
          }}
        >
          <span>{alarmBanner}</span>
          <button
            type="button"
            onClick={() => setAlarmBanner(null)}
            style={{
              border: 'none',
              background: 'rgba(255,255,255,0.2)',
              color: '#ffffff',
              borderRadius: 6,
              padding: '2px 7px',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Tamam
          </button>
        </div>
      )}

      <div className="map-wrapper">
        <div className="rider-overlay-top">
          <div className="search-box">
            <Search size={16} color="#0f4c81" />
            <input
              type="text"
              className="search-input"
              placeholder={t.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 2 }}
                aria-label="Clear search"
              >
                <X size={15} color="#64748b" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleVoiceSearch}
              title="Sesli Ara / Sor"
              aria-label="Sesli Ara"
              style={{
                border: 'none',
                background: isVoiceSearching ? '#fee2e2' : '#e0f2fe',
                color: isVoiceSearching ? '#dc2626' : '#0f4c81',
                borderRadius: 999,
                width: 28,
                height: 28,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {isVoiceSearching ? <MicOff size={14} /> : <Mic size={14} />}
            </button>
          </div>

          {searchMatches.length > 0 && (
            <div className="search-results-dropdown">
              {searchMatches.map((route) => {
                const stopHint = getStopOffsetMinutes(route, searchQuery);
                const passTimes = parsedQueryTime
                  ? buildDepartureTimes(
                      route.firstDeparture,
                      route.lastDeparture,
                      route.headwayMinutes,
                      stopHint?.offsetMin ?? 0
                    )
                      .filter((s) => s.absMin >= parsedQueryTime.absMin - 10)
                      .slice(0, 3)
                      .map((s) => s.label)
                  : [];

                return (
                  <button
                    key={route.id}
                    type="button"
                    className="search-result-row"
                    onClick={() => {
                      onSelectLine(route.id);
                      if (parsedQueryTime) {
                        setCustomTime(parsedQueryTime.label);
                      }
                      setSearchQuery('');
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          className="route-pill"
                          style={{ background: route.color, padding: '2px 8px', fontSize: 11 }}
                        >
                          {t.linePrefix} {route.code}
                        </span>
                        <span style={{ fontSize: 13, fontWeight: 700 }}>{route.destination}</span>
                      </div>
                      <span style={{ fontSize: 11, color: '#475569' }}>
                        İlk: <strong>{route.firstDeparture}</strong> • Son: <strong>{route.lastDeparture}</strong> • {route.headwayMinutes} {t.everyMin}
                      </span>
                      {parsedQueryTime && passTimes.length > 0 && (
                        <span style={{ fontSize: 11, color: '#0f4c81', fontWeight: 700 }}>
                          ⏰ {parsedQueryTime.label} civarı {stopHint ? `${stopHint.stopName} geçişi` : 'kalkış'}:{' '}
                          {passTimes.join(', ')}
                        </span>
                      )}
                      {stopHint && stopHint.offsetMin > 0 && (
                        <span style={{ fontSize: 11, color: '#0d9488', fontWeight: 700 }}>
                          ⏱️ {route.origin} kalkıştan ~{stopHint.offsetMin} dk sonra {stopHint.stopName} durağında olur
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: 11, color: '#0284c7', fontWeight: 700 }}>
                      {route.headwayMinutes} {t.min}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="line-chips-scroll">
            <button
              type="button"
              className={`line-chip ${selectedLineId === null ? 'active' : ''}`}
              style={selectedLineId === null ? { background: '#0f4c81' } : undefined}
              onClick={() => onSelectLine(null)}
            >
              <span>{t.allLines}</span>
              <span className="chip-count">{vehicles.length}</span>
            </button>

            {KUSADASI_ROUTES.map((route) => {
              const activeCount = vehicles.filter((v) => v.lineId === route.id).length;
              const isSelected = selectedLineId === route.id;
              return (
                <button
                  key={route.id}
                  type="button"
                  className={`line-chip ${isSelected ? 'active' : ''}`}
                  style={isSelected ? { background: route.color } : undefined}
                  onClick={() => onSelectLine(isSelected ? null : route.id)}
                >
                  <span
                    className="chip-dot"
                    style={{ background: isSelected ? '#ffffff' : route.color }}
                  />
                  <span>
                    {t.linePrefix} {route.code}
                  </span>
                  <span className="chip-count">{activeCount}</span>
                </button>
              );
            })}
          </div>
        </div>

        <KusadasiMap
          vehicles={vehicles}
          selectedLineId={selectedLineId}
          sponsors={sponsors}
          language={language}
          focusedSponsor={focusedSponsor}
          onSelectLine={(id) => onSelectLine(id)}
          onSelectSponsor={handleSponsorClick}
        />
      </div>

      <div className="rider-bottom-sheet">
        {selectedRoute ? (
          <>
            <div className="sheet-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="route-pill" style={{ background: selectedRoute.color }}>
                  <Bus size={14} /> {t.linePrefix} {selectedRoute.code}
                </span>
                <strong style={{ fontSize: 14 }}>{selectedRoute.name[language]}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#16a34a' }}>
                  • {lineVehicles.length} {t.activeVehicles}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (alarmLineId === selectedRoute.id) {
                      setAlarmLineId(null);
                      setAlarmBanner(null);
                    } else {
                      setAlarmLineId(selectedRoute.id);
                      const eta = nearestEta ?? 2;
                      setAlarmBanner(
                        `🔔 Alarm kuruldu! Hat ${selectedRoute.code} ≤2 dk yaklaşınca "Hadi çık, dolmuş kaçıyor!" diye uyaracak.`
                      );
                      playDolmusAlarm(selectedRoute.code, eta);
                    }
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    border: 'none',
                    background: alarmLineId === selectedRoute.id ? '#dc2626' : '#fef3c7',
                    color: alarmLineId === selectedRoute.id ? '#ffffff' : '#92400e',
                    fontSize: 11,
                    fontWeight: 800,
                    padding: '4px 9px',
                    borderRadius: 999,
                    cursor: 'pointer',
                  }}
                >
                  {alarmLineId === selectedRoute.id ? <BellRing size={12} /> : <Bell size={12} />}
                  <span>
                    {alarmLineId === selectedRoute.id ? 'Alarm Açık' : 'Yaklaşınca Uyar'}
                  </span>
                </button>
                <button
                  type="button"
                  title="Sesli Uyarıyı Test Et"
                  onClick={() => {
                    const eta = nearestEta ?? 1;
                    setAlarmBanner(
                      `🚌 HADİ ÇIK, DOLMUŞ KAÇIYOR! Hat ${selectedRoute.code} ~${eta} dk içinde geliyor!`
                    );
                    playDolmusAlarm(selectedRoute.code, eta);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#0f4c81',
                    fontSize: 10,
                    fontWeight: 800,
                    padding: '4px 7px',
                    borderRadius: 999,
                    cursor: 'pointer',
                  }}
                >
                  <Volume2 size={11} /> Test
                </button>
              </div>
            </div>

            <div className="route-meta-grid">
              <div className="meta-box">
                <div className="meta-label">{t.nextArrival}</div>
                <div className="meta-value" style={{ color: '#0284c7' }}>
                  {nearestEta !== null ? `~${nearestEta} ${t.min}` : '—'}
                </div>
              </div>
              <div className="meta-box">
                <div className="meta-label">
                  {t.fareFull} / {t.fareStudent}
                </div>
                <div className="meta-value">
                  {selectedRoute.fareFull}₺ / {selectedRoute.fareStudent}₺
                </div>
              </div>
              <div className="meta-box">
                <div className="meta-label">{t.firstLast}</div>
                <div className="meta-value" style={{ fontSize: 12 }}>
                  {selectedRoute.firstDeparture} – {selectedRoute.lastDeparture}
                </div>
              </div>
            </div>

            {scheduleInfo && (
              <div className="schedule-box">
                <div className="schedule-header-row">
                  <div className="schedule-title">
                    <CalendarClock size={14} color={selectedRoute.color} />
                    <span>
                      {t.nextDepartures} ({selectedRoute.headwayMinutes} {t.everyMin})
                    </span>
                  </div>
                  <div className="schedule-dir-tabs">
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        border: '1px solid #cbd5e1',
                        borderRadius: 999,
                        padding: '2px 8px',
                        fontSize: 10,
                        fontWeight: 700,
                        background: customTime ? '#e0f2fe' : '#ffffff',
                        color: '#0f4c81',
                      }}
                    >
                      <span>⏰ Saat Seç:</span>
                      <input
                        type="time"
                        aria-label="Saat Seç"
                        value={customTime}
                        onChange={(e) => setCustomTime(e.target.value)}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          fontSize: 10,
                          fontWeight: 800,
                          color: '#0f4c81',
                          outline: 'none',
                          padding: 0,
                        }}
                      />
                    </label>
                    {customTime && (
                      <button
                        type="button"
                        className="dir-tab"
                        onClick={() => setCustomTime('')}
                      >
                        Şimdi
                      </button>
                    )}
                    <button
                      type="button"
                      className={`dir-tab ${scheduleDir === 'outbound' ? 'active' : ''}`}
                      onClick={() => setScheduleDir('outbound')}
                    >
                      {selectedRoute.origin} →
                    </button>
                    <button
                      type="button"
                      className={`dir-tab ${scheduleDir === 'inbound' ? 'active' : ''}`}
                      onClick={() => setScheduleDir('inbound')}
                    >
                      {selectedRoute.destination.split('/')[0].trim()} →
                    </button>
                  </div>
                </div>

                {scheduleInfo.nextFive.length > 0 ? (
                  <div className="next-departures-row">
                    {scheduleInfo.nextFive.map((slot, idx) => {
                      const diffMin = slot.absMin - scheduleInfo.nowAbs;
                      return (
                        <div key={slot.label} className={`dep-pill ${idx === 0 ? 'is-next' : ''}`}>
                          <span className="dep-time">{slot.label}</span>
                          <span className="dep-tag">
                            {idx === 0 ? (diffMin <= 0 ? t.nextBadge : `${diffMin} ${t.min}`) : `+${diffMin}${t.min}`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>
                    {t.noMoreToday} <strong>{selectedRoute.firstDeparture}</strong>
                  </div>
                )}

                <button
                  type="button"
                  className="schedule-toggle-btn"
                  onClick={() => setShowFullSchedule((v) => !v)}
                >
                  {showFullSchedule ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  <span>
                    {showFullSchedule
                      ? t.hideSchedule
                      : `${t.allSchedule} (${scheduleInfo.allSlots.length})`}
                  </span>
                </button>

                {showFullSchedule && (
                  <div className="full-schedule-grid">
                    {scheduleInfo.allSlots.map((slot) => {
                      const isPast = slot.absMin < scheduleInfo.nowAbs;
                      const isNext = slot.absMin === scheduleInfo.nextAbs;
                      return (
                        <span
                          key={slot.label}
                          className={`grid-time-cell ${isPast ? 'past' : ''} ${isNext ? 'next' : ''}`}
                        >
                          {slot.label}
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="stops-timeline-wrap">
                  <div className="stops-timeline-title">
                    Duraklar & Kalkıştan Tahmini Varış Süresi
                  </div>
                  <div className="stops-timeline-scroll">
                    {computeStopsWithTiming(selectedRoute, scheduleDir).map((st) => {
                      const nextBase = scheduleInfo.nextFive[0]?.absMin;
                      const estClock =
                        nextBase !== undefined ? formatMinutes(nextBase + st.minutesFromStart) : null;
                      return (
                        <div key={st.id} className="stop-eta-chip">
                          <div className="stop-eta-name">{st.name}</div>
                          <div className="stop-eta-min">
                            {st.minutesFromStart === 0 ? 'Kalkış (0 dk)' : `+${st.minutesFromStart} dk`}
                            {estClock ? ` • ${estClock}` : ''}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="sheet-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <MapPin size={16} color="#0f4c81" />
                <strong style={{ fontSize: 14 }}>
                  Kuşadası • {vehicles.length} {t.activeVehicles}
                </strong>
              </div>
              <span style={{ fontSize: 12, color: '#475569', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Clock size={13} /> {t.firstLast}
              </span>
            </div>

            <div className="all-lines-hours-strip">
              {KUSADASI_ROUTES.map((route) => (
                <button
                  key={route.id}
                  type="button"
                  className="line-hour-chip"
                  onClick={() => onSelectLine(route.id)}
                >
                  <span className="line-hour-badge" style={{ background: route.color }}>
                    {route.code}
                  </span>
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontSize: 11, fontWeight: 800 }}>{route.destination.split('/')[0].trim()}</div>
                    <div style={{ fontSize: 10, color: '#475569' }}>
                      İlk {route.firstDeparture} • Son {route.lastDeparture}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {visibleSponsors.length > 0 && (
          <div>
            <div className="sponsors-strip-title">
              <Sparkles size={14} color="#d97706" />
              <span>{selectedRoute ? t.featuredOnRoute : t.allSponsors}</span>
            </div>
            <div className="sponsors-scroll">
              {visibleSponsors.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  className="sponsor-card"
                  onClick={() => handleSponsorClick(sp)}
                >
                  <div className="sponsor-card-top">
                    <span className="sponsor-name">{sp.name}</span>
                    <span className="sponsor-badge">{t.sponsoredBadge}</span>
                  </div>
                  <div className="sponsor-offer">{sp.offer[language]}</div>
                  <div className="sponsor-eta">
                    {sp.lineIds.map((id) => `${t.linePrefix} ${id}`).join(', ')}{' '}
                    {sp.etaHintMinutes ? `• ${t.getThereWith} ${sp.etaHintMinutes} ${t.min}` : ''}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
