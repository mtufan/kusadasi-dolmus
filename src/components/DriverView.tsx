import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Calendar, CheckCircle2, Navigation, Radio } from 'lucide-react';
import { KUSADASI_ROUTES } from '../data/kusadasiRoutes';
import { TRANSLATIONS } from '../data/i18n';
import { computeDriverSpacing } from '../services/gpsAdapter';
import { Language, LiveVehicle } from '../types';

interface DriverViewProps {
  vehicles: LiveVehicle[];
  language: Language;
}

export const DriverView: React.FC<DriverViewProps> = ({ vehicles, language }) => {
  const t = TRANSLATIONS[language];
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(vehicles[0]?.id ?? 'v-01');
  const [phoneBackupOn, setPhoneBackupOn] = useState<boolean>(false);

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0],
    [vehicles, selectedVehicleId]
  );

  const spacing = useMemo(() => {
    if (!selectedVehicle) return { ahead: null, behind: null };
    return computeDriverSpacing(selectedVehicle.id, vehicles);
  }, [selectedVehicle, vehicles]);

  const currentRoute = KUSADASI_ROUTES.find((r) => r.id === selectedVehicle?.lineId);
  const tomorrowRoute = KUSADASI_ROUTES.find((r) => r.id === selectedVehicle?.tomorrowLineId);

  const getGapClass = (gapMinutes: number | undefined) => {
    if (gapMinutes === undefined) return '';
    if (gapMinutes <= 2) return 'warn';
    if (gapMinutes >= 10) return 'far';
    return 'good';
  };

  const getGapLabel = (gapMinutes: number) => {
    if (gapMinutes <= 2) return t.tooClose;
    if (gapMinutes >= 10) return t.tooFar;
    return t.idealSpacing;
  };

  if (!selectedVehicle) return null;

  return (
    <div className="panel-scroll">
      <div className="panel-card">
        <div className="panel-heading">
          <span>{t.driverTitle}</span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: '#16a34a',
              background: '#dcfce7',
              padding: '3px 9px',
              borderRadius: 999,
            }}
          >
            ● CANLI
          </span>
        </div>

        <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6 }}>
          {t.selectVehicle}
        </label>
        <select
          className="select-field"
          value={selectedVehicle.id}
          onChange={(e) => setSelectedVehicleId(e.target.value)}
        >
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.plate} — Hat {v.lineId} ({v.rotationSlot}. Sıra)
            </option>
          ))}
        </select>
      </div>

      <div className="panel-card" style={{ borderLeft: `5px solid ${currentRoute?.color ?? '#0f4c81'}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              {t.todayRotation}
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4, color: '#0f172a' }}>
              {currentRoute?.name[language] ?? `Hat ${selectedVehicle.lineId}`}
            </div>
            <div style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>
              <strong>{t.queueOrder}:</strong> #{selectedVehicle.rotationSlot} • Sonraki durak:{' '}
              <strong>{selectedVehicle.nextStopName}</strong>
            </div>
          </div>

          <div
            style={{
              background: '#f1f5f9',
              borderRadius: 10,
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Calendar size={16} color="#0f4c81" />
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#64748b' }}>{t.tomorrowPreview}</div>
              <div style={{ fontSize: 12, fontWeight: 800 }}>
                Hat {tomorrowRoute?.code ?? selectedVehicle.tomorrowLineId}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="radar-grid" style={{ marginBottom: 14 }}>
        <div className={`radar-box ${getGapClass(spacing.ahead?.gapMinutes)}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800, color: '#475569' }}>
            <ArrowUp size={15} /> {t.aheadVehicle}
          </div>
          {spacing.ahead ? (
            <>
              <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>
                {spacing.ahead.gapMinutes} {t.min}{' '}
                <span style={{ fontSize: 14, fontWeight: 600, color: '#475569' }}>
                  ({spacing.ahead.distanceKm} km)
                </span>
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, marginTop: 4 }}>
                {spacing.ahead.vehicle.plate} • {getGapLabel(spacing.ahead.gapMinutes)}
              </div>
            </>
          ) : (
            <div style={{ fontSize: 13, color: '#64748b', marginTop: 8 }}>{t.noVehicleNear}</div>
          )}
        </div>

        <div className={`radar-box ${getGapClass(spacing.behind?.gapMinutes)}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800, color: '#475569' }}>
            <ArrowDown size={15} /> {t.behindVehicle}
          </div>
          {spacing.behind ? (
            <>
              <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>
                {spacing.behind.gapMinutes} {t.min}{' '}
                <span style={{ fontSize: 14, fontWeight: 600, color: '#475569' }}>
                  ({spacing.behind.distanceKm} km)
                </span>
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, marginTop: 4 }}>
                {spacing.behind.vehicle.plate} • {getGapLabel(spacing.behind.gapMinutes)}
              </div>
            </>
          ) : (
            <div style={{ fontSize: 13, color: '#64748b', marginTop: 8 }}>{t.noVehicleNear}</div>
          )}
        </div>
      </div>

      <div className="panel-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={18} color="#16a34a" />
            <div>
              <div style={{ fontSize: 13, fontWeight: 800 }}>{t.gpsConnected}</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>
                {selectedVehicle.lat.toFixed(4)}, {selectedVehicle.lng.toFixed(4)} • {selectedVehicle.speedKmh} km/s
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => setPhoneBackupOn((v) => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: phoneBackupOn ? '#dbeafe' : '#f8fafc',
              color: phoneBackupOn ? '#0f4c81' : '#334155',
            }}
          >
            {phoneBackupOn ? <Radio size={14} /> : <Navigation size={14} />}
            {t.phoneGpsFallback}: {phoneBackupOn ? 'AÇIK' : 'KAPALI'}
          </button>
        </div>
      </div>
    </div>
  );
};
