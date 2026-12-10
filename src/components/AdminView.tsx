import React, { useMemo, useState } from 'react';
import { Megaphone, Pause, Play, Plus, Radio, Sparkles, Trash2 } from 'lucide-react';
import { FeatureFlags } from '../config/features';
import { KUSADASI_ROUTES } from '../data/kusadasiRoutes';
import { TRANSLATIONS } from '../data/i18n';
import { GpsProviderInfo, Language, LiveVehicle, Sponsor, SponsorCategory } from '../types';

interface AdminViewProps {
  vehicles: LiveVehicle[];
  sponsors: Sponsor[];
  language: Language;
  announcement: string;
  providerInfo: GpsProviderInfo;
  simSpeed: number;
  simPaused: boolean;
  features: FeatureFlags;
  onToggleFeature: (key: keyof FeatureFlags) => void;
  onChangeSimSpeed: (speed: number) => void;
  onToggleSimPaused: () => void;
  onUpdateAnnouncement: (text: string) => void;
  onAddSponsor: (sponsor: Omit<Sponsor, 'id' | 'impressions' | 'clicks'>) => void;
  onToggleSponsor: (id: string) => void;
  onDeleteSponsor: (id: string) => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  vehicles,
  sponsors,
  language,
  announcement,
  providerInfo,
  simSpeed,
  simPaused,
  features,
  onToggleFeature,
  onChangeSimSpeed,
  onToggleSimPaused,
  onUpdateAnnouncement,
  onAddSponsor,
  onToggleSponsor,
  onDeleteSponsor,
}) => {
  const t = TRANSLATIONS[language];
  const [draftAnnouncement, setDraftAnnouncement] = useState(announcement);
  const [showAddForm, setShowAddForm] = useState(false);

  // New sponsor form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SponsorCategory>('cafe');
  const [lineId, setLineId] = useState('5');
  const [offerTr, setOfferTr] = useState('');
  const [address, setAddress] = useState('Kadınlar Denizi, Kuşadası');
  const [monthlyFee, setMonthlyFee] = useState('3500');

  const stats = useMemo(() => {
    const activeSponsors = sponsors.filter((s) => s.active);
    const totalSponsorRevenue = activeSponsors.reduce((acc, s) => acc + s.monthlyFeeTl, 0);
    const totalImpressions = sponsors.reduce((acc, s) => acc + s.impressions, 0);
    const totalClicks = sponsors.reduce((acc, s) => acc + s.clicks, 0);
    return {
      activeCount: activeSponsors.length,
      totalSponsorRevenue,
      totalImpressions,
      totalClicks,
    };
  }, [sponsors]);

  const handleCreateSponsor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !offerTr.trim()) return;
    const route = KUSADASI_ROUTES.find((r) => r.id === lineId) ?? KUSADASI_ROUTES[0];
    const anchorStop = route.stops[Math.min(2, route.stops.length - 1)];

    onAddSponsor({
      name: name.trim(),
      category,
      lineIds: [lineId],
      lat: anchorStop.lat + 0.0007,
      lng: anchorStop.lng - 0.0005,
      offer: {
        tr: offerTr.trim(),
        en: offerTr.trim(),
        de: offerTr.trim(),
      },
      address: address.trim() || 'Kuşadası Merkez',
      monthlyFeeTl: Number(monthlyFee) || 3000,
      active: true,
      etaHintMinutes: 6,
    });

    setName('');
    setOfferTr('');
    setShowAddForm(false);
  };

  return (
    <div className="panel-scroll">
      <div className="panel-heading" style={{ marginBottom: 12 }}>
        <span>{t.adminTitle}</span>
        <span style={{ fontSize: 12, color: '#0284c7', fontWeight: 700 }}>
          S.S. 26 Nolu Kooperatif
        </span>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="meta-label">Aktif Filo (Canlı)</div>
          <div className="kpi-value">{vehicles.length} / 140</div>
        </div>
        <div className="kpi-card">
          <div className="meta-label">{t.totalRevenue}</div>
          <div className="kpi-value" style={{ color: '#16a34a' }}>
            {stats.totalSponsorRevenue.toLocaleString('tr-TR')} ₺
          </div>
        </div>
        <div className="kpi-card">
          <div className="meta-label">
            {t.impressions} / {t.clicks}
          </div>
          <div className="kpi-value">
            {stats.totalImpressions.toLocaleString('tr-TR')} / {stats.totalClicks}
          </div>
        </div>
        <div className="kpi-card">
          <div className="meta-label">Araç Aidatı (500₺ × 140)</div>
          <div className="kpi-value" style={{ color: '#0369a1' }}>
            70.000 ₺
          </div>
        </div>
      </div>

      {/* Removable Premium Modules (Sales Pitch Demo Toggle) */}
      <div className="panel-card" style={{ borderLeft: '4px solid #0284c7' }}>
        <div className="panel-heading">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={16} color="#0284c7" /> Premium Modüller (Satış Demoları)
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>Anında Sesli Dolmuş Asistanı ("Dolmuşa Sor")</div>
            <div style={{ fontSize: 11, color: '#64748b' }}>
              Sıfır sunucu/token maliyetiyle telefonda anında çalışır. Toplantıda temel paketten ayrı pahalı modül olarak gösterilebilir (?asistan=0).
            </div>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onToggleFeature('instantVoiceAssistant')}
            style={{
              background: features.instantVoiceAssistant ? '#dcfce7' : '#f1f5f9',
              color: features.instantVoiceAssistant ? '#166534' : '#475569',
              fontWeight: 800,
              padding: '7px 14px',
            }}
          >
            {features.instantVoiceAssistant ? 'Açık (Premium)' : 'Kapalı (Temel Paket)'}
          </button>
        </div>
      </div>

      {/* Live Announcement */}
      <div className="panel-card">
        <div className="panel-heading">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Megaphone size={16} color="#d97706" /> {t.announcementLabel}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            type="text"
            className="input-field"
            style={{ flex: 1, minWidth: 220 }}
            value={draftAnnouncement}
            onChange={(e) => setDraftAnnouncement(e.target.value)}
            placeholder="Yolculara canlı duyuru yazın..."
          />
          <button
            type="button"
            className="btn-primary"
            onClick={() => onUpdateAnnouncement(draftAnnouncement)}
          >
            {t.saveAnnouncement}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setDraftAnnouncement('');
              onUpdateAnnouncement('');
            }}
          >
            {t.clearAnnouncement}
          </button>
        </div>
      </div>

      {/* Sponsors Management */}
      <div className="panel-card">
        <div className="panel-heading">
          <span>Sponsorlar & Yerel Reklamlar ({stats.activeCount} aktif)</span>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setShowAddForm((v) => !v)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <Plus size={14} /> {t.addSponsor}
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleCreateSponsor}
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: 12,
              marginBottom: 14,
            }}
          >
            <div className="form-grid">
              <input
                type="text"
                className="input-field"
                placeholder="İşletme Adı (ör. Kuşadası Demo Kafe)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <select
                className="select-field"
                value={lineId}
                onChange={(e) => setLineId(e.target.value)}
              >
                {KUSADASI_ROUTES.map((r) => (
                  <option key={r.id} value={r.id}>
                    Hat {r.code} ({r.destination})
                  </option>
                ))}
              </select>
              <select
                className="select-field"
                value={category}
                onChange={(e) => setCategory(e.target.value as SponsorCategory)}
              >
                <option value="cafe">Kafe</option>
                <option value="beach">Plaj / Beach</option>
                <option value="restaurant">Restoran</option>
                <option value="tour">Tekne / Tur</option>
                <option value="hotel">Otel</option>
                <option value="shopping">AVM / Mağaza</option>
              </select>
              <input
                type="number"
                className="input-field"
                placeholder="Aylık Ücret (TL)"
                value={monthlyFee}
                onChange={(e) => setMonthlyFee(e.target.value)}
              />
            </div>
            <div className="form-grid">
              <input
                type="text"
                className="input-field"
                placeholder="Kampanya Metni (ör. Dolmuş yolcusuna %20 indirim)"
                value={offerTr}
                onChange={(e) => setOfferTr(e.target.value)}
                required
              />
              <input
                type="text"
                className="input-field"
                placeholder="Adres"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary">
              Haritaya & Yolcu Ekranına Ekle
            </button>
          </form>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>İşletme</th>
                <th>Hatlar</th>
                <th>Aylık Ücret</th>
                <th>Gösterim / Tık</th>
                <th>Durum</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {sponsors.map((sp) => (
                <tr key={sp.id}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{sp.name}</div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>{sp.offer.tr}</div>
                  </td>
                  <td>{sp.lineIds.map((id) => `Hat ${id}`).join(', ')}</td>
                  <td style={{ fontWeight: 700 }}>{sp.monthlyFeeTl.toLocaleString('tr-TR')} ₺</td>
                  <td>
                    {sp.impressions} / <strong>{sp.clicks}</strong>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => onToggleSponsor(sp.id)}
                      style={{
                        background: sp.active ? '#dcfce7' : '#f1f5f9',
                        color: sp.active ? '#166534' : '#475569',
                      }}
                    >
                      {sp.active ? 'Aktif' : 'Duraklatıldı'}
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => onDeleteSponsor(sp.id)}
                      aria-label={`Delete ${sp.name}`}
                    >
                      <Trash2 size={13} color="#dc2626" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Fleet & GPS Adapter */}
      <div className="panel-card">
        <div className="panel-heading">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Radio size={16} color="#16a34a" /> {t.liveFleet}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 11, color: '#64748b' }}>{t.simSpeed}:</span>
            {[1, 3].map((spd) => (
              <button
                key={spd}
                type="button"
                className="btn-secondary"
                style={{
                  background: simSpeed === spd ? '#0f4c81' : '#f8fafc',
                  color: simSpeed === spd ? '#ffffff' : '#0f172a',
                }}
                onClick={() => onChangeSimSpeed(spd)}
              >
                {spd}x
              </button>
            ))}
            <button type="button" className="btn-secondary" onClick={onToggleSimPaused}>
              {simPaused ? <Play size={13} /> : <Pause size={13} />}
            </button>
          </div>
        </div>
        <div style={{ fontSize: 12, color: '#475569', marginBottom: 10 }}>
          Adaptör: <strong>{providerInfo.name}</strong> ({providerInfo.vehicleCount} simüle araç)
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Plaka</th>
                <th>Bugünkü Hat</th>
                <th>Sıra</th>
                <th>Sonraki Durak</th>
                <th>Hız</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.slice(0, 10).map((v) => (
                <tr key={v.id}>
                  <td style={{ fontWeight: 700 }}>{v.plate}</td>
                  <td>Hat {v.lineId}</td>
                  <td>#{v.rotationSlot}</td>
                  <td>{v.nextStopName}</td>
                  <td>{v.speedKmh} km/s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
