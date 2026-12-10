import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Bus, Map, QrCode } from 'lucide-react';
import { AdminView } from './components/AdminView';
import { DriverView } from './components/DriverView';
import { RiderView } from './components/RiderView';
import { VoiceFeedbackPanel } from './components/VoiceFeedbackPanel';
import { TRANSLATIONS } from './data/i18n';
import { MockKusadasiGpsProvider } from './services/gpsAdapter';
import { useAppStore } from './store/useAppStore';
import { Language, LiveVehicle } from './types';

export const App: React.FC = () => {
  const {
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
  } = useAppStore();

  const t = TRANSLATIONS[language];
  const providerRef = useRef<MockKusadasiGpsProvider | null>(null);
  const [vehicles, setVehicles] = useState<LiveVehicle[]>([]);
  const [simSpeed, setSimSpeed] = useState(1);
  const [simPaused, setSimPaused] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  useEffect(() => {
    const provider = new MockKusadasiGpsProvider();
    providerRef.current = provider;
    provider.connect((nextVehicles) => setVehicles(nextVehicles));
    return () => provider.disconnect();
  }, []);

  const handleChangeSimSpeed = (speed: number) => {
    setSimSpeed(speed);
    providerRef.current?.setSpeedMultiplier(speed);
  };

  const handleToggleSimPaused = () => {
    setSimPaused((prev) => {
      const next = !prev;
      providerRef.current?.setPaused(next);
      return next;
    });
  };

  const providerInfo = useMemo(
    () =>
      providerRef.current?.getProviderInfo() ?? {
        name: 'Kuşadası Mock GPS Adaptörü',
        mode: 'mock' as const,
        vehicleCount: vehicles.length,
        connected: true,
      },
    [vehicles.length]
  );

  const qrUrl = `${window.location.origin}/?line=${selectedLineId ?? '5'}&lang=${language}`;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-group">
          <div className="brand-badge">26</div>
          <div>
            <div className="brand-title">{t.appTitle}</div>
            <div className="brand-subtitle">{t.coopSubtitle}</div>
          </div>
        </div>

        <div className="header-actions">
          <div className="lang-switch" role="group" aria-label="Language">
            {(['tr', 'en', 'de'] as Language[]).map((lang) => (
              <button
                key={lang}
                type="button"
                className={`lang-btn ${language === lang ? 'active' : ''}`}
                onClick={() => setLanguage(lang)}
              >
                {lang.toUpperCase()}
              </button>
            ))}
          </div>

          <button type="button" className="qr-trigger-btn" onClick={() => setShowQrModal(true)}>
            <QrCode size={14} />
            <span>{t.qrButton}</span>
          </button>
        </div>
      </header>

      <main className="app-main">
        {activeTab === 'rider' && (
          <RiderView
            vehicles={vehicles}
            selectedLineId={selectedLineId}
            onSelectLine={setSelectedLineId}
            sponsors={sponsors}
            language={language}
            announcement={announcement}
            enableVoiceAssistant={features.instantVoiceAssistant}
            onRecordImpression={recordImpression}
            onRecordClick={recordClick}
          />
        )}

        {activeTab === 'driver' && <DriverView vehicles={vehicles} language={language} />}

        {activeTab === 'admin' && (
          <AdminView
            vehicles={vehicles}
            sponsors={sponsors}
            language={language}
            announcement={announcement}
            providerInfo={providerInfo}
            simSpeed={simSpeed}
            simPaused={simPaused}
            features={features}
            onToggleFeature={toggleFeature}
            onChangeSimSpeed={handleChangeSimSpeed}
            onToggleSimPaused={handleToggleSimPaused}
            onUpdateAnnouncement={setAnnouncement}
            onAddSponsor={addSponsor}
            onToggleSponsor={toggleSponsor}
            onDeleteSponsor={deleteSponsor}
          />
        )}
      </main>

      <nav className="bottom-nav">
        <button
          type="button"
          className={`nav-item ${activeTab === 'rider' ? 'active' : ''}`}
          onClick={() => setActiveTab('rider')}
        >
          <Map size={18} />
          <span>{t.tabRider}</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'driver' ? 'active' : ''}`}
          onClick={() => setActiveTab('driver')}
        >
          <Bus size={18} />
          <span>{t.tabDriver}</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeTab === 'admin' ? 'active' : ''}`}
          onClick={() => setActiveTab('admin')}
        >
          <BarChart3 size={18} />
          <span>{t.tabAdmin}</span>
        </button>
      </nav>

      <VoiceFeedbackPanel activeTab={activeTab} selectedLineId={selectedLineId} />

      {showQrModal && (
        <div className="modal-backdrop" onClick={() => setShowQrModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px', fontSize: 17 }}>{t.qrTitle}</h3>
            <p style={{ margin: '0 0 14px', fontSize: 13, color: '#475569' }}>{t.qrDesc}</p>
            <div
              style={{
                background: '#f8fafc',
                border: '2px dashed #0f4c81',
                borderRadius: 14,
                padding: 18,
                marginBottom: 14,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <QrCode size={108} color="#0f4c81" />
              <div style={{ fontSize: 11, fontWeight: 700, color: '#0f4c81', wordBreak: 'break-all' }}>
                {qrUrl}
              </div>
            </div>
            <button type="button" className="btn-primary" onClick={() => setShowQrModal(false)}>
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
