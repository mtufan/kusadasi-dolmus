import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bus, CalendarClock, ChevronDown, ChevronUp, Clock, MapPin, Megaphone, Search, Sparkles, X } from 'lucide-react';
import { KUSADASI_ROUTES } from '../data/kusadasiRoutes';
import { TRANSLATIONS } from '../data/i18n';
import { Language, LiveVehicle, Sponsor } from '../types';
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
  const [focusedSponsor, setFocusedSponsor] = useState<Sponsor | null>(null);
  const [scheduleDir, setScheduleDir] = useState<'outbound' | 'inbound'>('outbound');
  const [showFullSchedule, setShowFullSchedule] = useState(false);
  const lastImpressedKeyRef = useRef<string>('');

  const selectedRoute = useMemo(
    () => KUSADASI_ROUTES.find((r) => r.id === selectedLineId) ?? null,
    [selectedLineId]
  );

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return KUSADASI_ROUTES.filter((route) => {
      const inName = route.name[language].toLowerCase().includes(q);
      const inLandmarks = route.landmarks.some((l) => l.toLowerCase().includes(q));
      const inStops = route.stops.some((s) => s.name.toLowerCase().includes(q));
      return inName || inLandmarks || inStops;
    });
  }, [searchQuery, language]);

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
    let nowAbs = now.getHours() * 60 + now.getMinutes();
    const firstAbs = allSlots[0]?.absMin ?? 390;
    if (nowAbs < firstAbs && now.getHours() < 4) {
      nowAbs += 1440;
    }
    const upcoming = allSlots.filter((s) => s.absMin >= nowAbs);
    const nextFive = upcoming.slice(0, 5);
    const nextAbs = nextFive[0]?.absMin ?? null;
    return { allSlots, nextFive, nextAbs, nowAbs };
  }, [selectedRoute, scheduleDir]);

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
          </div>

          {searchMatches.length > 0 && (
            <div className="search-results-dropdown">
              {searchMatches.map((route) => (
                <button
                  key={route.id}
                  type="button"
                  className="search-result-row"
                  onClick={() => {
                    onSelectLine(route.id);
                    setSearchQuery('');
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className="route-pill"
                      style={{ background: route.color, padding: '2px 8px', fontSize: 11 }}
                    >
                      {t.linePrefix} {route.code}
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{route.destination}</span>
                  </div>
                  <span style={{ fontSize: 11, color: '#0284c7', fontWeight: 700 }}>
                    {route.headwayMinutes} {t.min}
                  </span>
                </button>
              ))}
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
              <span style={{ fontSize: 12, fontWeight: 700, color: '#16a34a' }}>
                • {lineVehicles.length} {t.activeVehicles}
              </span>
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
              </div>
            )}
          </>
        ) : (
          <div className="sheet-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <MapPin size={16} color="#0f4c81" />
              <strong style={{ fontSize: 14 }}>
                Kuşadası • {vehicles.length} {t.activeVehicles}
              </strong>
            </div>
            <span style={{ fontSize: 12, color: '#475569', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Clock size={13} /> {t.allLines}
            </span>
          </div>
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
