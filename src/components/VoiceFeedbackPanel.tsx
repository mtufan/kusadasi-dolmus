import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  fetchFamilyFeedback,
  getAuthorizedFamilyToken,
  getSavedRole,
  saveRole,
  SenderRole,
  submitFamilyFeedback,
  VoiceFeedbackItem,
} from '../services/feedbackApi';
import { AppTab } from '../types';

interface VoiceFeedbackPanelProps {
  activeTab: AppTab;
  selectedLineId: string | null;
}

import {
  cleanGrowingRepeats,
  extractCleanTranscript,
  getSpeechRecognitionCtor,
  isAndroidBrowser,
  SpeechRecognitionLike,
} from '../services/speechHelper';

const ROLE_LABELS: Record<SenderRole, string> = {
  anne: 'Anne',
  baba: 'Baba',
  mustafa: 'Mustafa',
  tonton: 'Tonton',
  kamile: 'Kamile',
  kaya: 'Kaya',
  timucin: 'Timuçin',
};

const TAB_LABELS: Record<AppTab, string> = {
  rider: 'Yolcu Haritası',
  driver: 'Şoför Ekranı',
  admin: 'Kooperatif & Reklam',
};

function getSpeechErrorHint(): string {
  return 'Mikrofon başlatılamadı; metin kutusunu kullanabilirsiniz.';
}

function getNextQueueCheck(now = new Date()): { remainingLabel: string; nextTimeLabel: string } {
  const hour = now.getHours();
  const min = now.getMinutes();
  const nextHourBlock = Math.floor(hour / 6) * 6 + 6;
  const minutesLeft = (nextHourBlock - hour) * 60 - min;
  const nextDate = new Date(now.getTime() + minutesLeft * 60_000);
  const hh = String(nextDate.getHours()).padStart(2, '0');
  const mm = String(nextDate.getMinutes()).padStart(2, '0');
  const h = Math.floor(minutesLeft / 60);
  const m = minutesLeft % 60;
  const remainingLabel = h > 0 ? (m > 0 ? `${h} sa ${m} dk` : `${h} saat`) : `${m} dk`;
  return { remainingLabel, nextTimeLabel: `${hh}:${mm}` };
}

export const VoiceFeedbackPanel: React.FC<VoiceFeedbackPanelProps> = ({
  activeTab,
  selectedLineId,
}) => {
  const token = useMemo(() => getAuthorizedFamilyToken(), []);
  const [isOpen, setIsOpen] = useState(false);
  const [role, setRole] = useState<SenderRole>(() => getSavedRole());
  const [message, setMessage] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [items, setItems] = useState<VoiceFeedbackItem[]>([]);
  const [dismissedBannerId, setDismissedBannerId] = useState<number | null>(null);
  const [queueCountdown, setQueueCountdown] = useState(() => getNextQueueCheck());

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speechSupported = useMemo(() => getSpeechRecognitionCtor() !== null, []);

  const loadItems = useCallback(async () => {
    if (!token) return;
    try {
      const rows = await fetchFamilyFeedback();
      setItems(rows);
    } catch {
      // keep silent during background polling
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    loadItems();
    const timer = window.setInterval(loadItems, 5000);
    const countdownTimer = window.setInterval(() => {
      setQueueCountdown(getNextQueueCheck());
    }, 15000);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(countdownTimer);
    };
  }, [token, loadItems]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const latestItem = items[0] ?? null;
  const showBanner = useMemo(() => {
    if (!latestItem) return false;
    if (latestItem.id === dismissedBannerId) return false;
    if (latestItem.status === 'pending' || latestItem.status === 'updating') return true;
    if (latestItem.status === 'done') {
      const ageMs = Date.now() - new Date(latestItem.updated_at).getTime();
      return ageMs < 15 * 60 * 1000;
    }
    return false;
  }, [latestItem, dismissedBannerId]);

  if (!token) return null;

  const hasActiveJob = items.some((i) => i.status === 'pending' || i.status === 'updating');

  const handleSelectRole = (nextRole: SenderRole) => {
    setRole(nextRole);
    saveRole(nextRole);
  };

  const toggleVoice = () => {
    setSpeechError(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechError('Bu tarayıcıda canlı ses tanıma yok; klavyedeki mikrofon tuşunu veya yazıyı kullanabilirsiniz.');
      return;
    }

    const rec = new Ctor();
    rec.lang = 'tr-TR';
    rec.continuous = !isAndroidBrowser();
    rec.interimResults = true;

    const baseText = message.trim() ? `${message.trim()} ` : '';

    rec.onresult = (event) => {
      const clean = extractCleanTranscript(event.results);
      setMessage(`${baseText}${clean}`.trim());
    };

    rec.onerror = (ev) => {
      setIsListening(false);
      if (ev.error === 'not-allowed') {
        setSpeechError('Mikrofon izni verilmedi. Tarayıcı ayarından izin verebilir veya yazarak gönderebilirsiniz.');
      } else {
        setSpeechError('Ses tanıma durdu, tekrar basabilir veya metni düzenleyebilirsiniz.');
      }
    };

    rec.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setIsListening(true);
    } catch {
      setSpeechError(getSpeechErrorHint());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = cleanGrowingRepeats(message);
    if (cleaned.length < 2) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await submitFamilyFeedback({
        senderRole: role,
        message: cleaned,
        activeTab,
        selectedLineId,
      });
      setMessage('');
      setDismissedBannerId(null);
      setItems((prev) => [created, ...prev]);
    } catch {
      setSubmitError('Gönderilemedi, internet bağlantısını kontrol edip tekrar deneyin.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {showBanner && latestItem && (
        <div className={`feedback-status-banner status-${latestItem.status}`}>
          <div className="feedback-status-content">
            {latestItem.status === 'pending' && (
              <>
                <Clock size={16} />
                <span>
                  <strong>{ROLE_LABELS[latestItem.sender_role]}:</strong> Öneriniz kuyruğa alındı —
                  bir sonraki kontrol ~{queueCountdown.remainingLabel} sonra ({queueCountdown.nextTimeLabel}).
                </span>
              </>
            )}
            {latestItem.status === 'updating' && (
              <>
                <Loader2 size={16} className="spin-icon" />
                <span>
                  <strong>Cevap hazırlanıyor:</strong>{' '}
                  {latestItem.agent_reply || 'Lütfen birkaç saniye bekleyin...'}
                </span>
              </>
            )}
            {latestItem.status === 'done' && (
              <>
                <CheckCircle2 size={16} />
                <span>
                  <strong>Cevap:</strong> {latestItem.agent_reply || 'Mesajınız yanıtlandı.'}
                </span>
              </>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {latestItem.status === 'done' && (
              <button
                type="button"
                className="status-reload-btn"
                onClick={() => {
                  const nextUrl = new URL(window.location.href);
                  nextUrl.searchParams.set('v', String(Date.now()));
                  window.location.replace(nextUrl.toString());
                }}
              >
                <RefreshCw size={12} /> Sayfayı Yenile
              </button>
            )}
            <button
              type="button"
              className="status-close-btn"
              onClick={() => setDismissedBannerId(latestItem.id)}
              aria-label="Kapat"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        className={`floating-voice-btn ${hasActiveJob ? 'has-job' : ''}`}
        onClick={() => setIsOpen(true)}
      >
        <Mic size={18} />
        <span>Sesli Sor / Öner</span>
        {hasActiveJob && <span className="floating-pulse-dot" />}
      </button>

      {isOpen && (
        <div className="modal-backdrop" onClick={() => setIsOpen(false)}>
          <div className="voice-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="voice-modal-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={16} color="#0f4c81" />
                  <h3 style={{ margin: 0, fontSize: 16 }}>Sesli Asistan & Geri Bildirim</h3>
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                  Dolmuş saatleri hakkında soru sorun veya önerinizi paylaşın; hemen cevaplayalım.
                </div>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setIsOpen(false)}
                aria-label="Kapat"
              >
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                background: '#eff6ff',
                border: '1px solid #bfdbfe',
                color: '#1e40af',
                borderRadius: 10,
                padding: '7px 10px',
                fontSize: 11,
                fontWeight: 700,
                marginBottom: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Clock size={14} />
              <span>
                Öneriler 6 saatte bir işlenir • Sonraki kontrol: ~{queueCountdown.remainingLabel}
                sonra ({queueCountdown.nextTimeLabel})
              </span>
            </div>

            <div className="role-pills-row">
              {(['anne', 'baba', 'mustafa', 'tonton', 'kamile', 'kaya'] as SenderRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`role-pill ${role === r ? 'active' : ''}`}
                  onClick={() => handleSelectRole(r)}
                >
                  {ROLE_LABELS[r]}
                </button>
              ))}
              <span className="context-tag">
                {TAB_LABELS[activeTab]}
                {selectedLineId ? ` • Hat ${selectedLineId}` : ''}
              </span>
            </div>

            <form onSubmit={handleSubmit}>
              <button
                type="button"
                className={`big-mic-btn ${isListening ? 'listening' : ''}`}
                onClick={toggleVoice}
              >
                {isListening ? (
                  <>
                    <MicOff size={22} />
                    <span>Dinliyorum... Durdurmak için dokun</span>
                  </>
                ) : (
                  <>
                    <Mic size={22} />
                    <span>
                      {speechSupported ? 'Bas & Türkçe Konuş' : 'Klavyeden Yaz / Mikrofon Kullan'}
                    </span>
                  </>
                )}
              </button>

              {speechError && (
                <div style={{ fontSize: 12, color: '#b45309', marginBottom: 8 }}>{speechError}</div>
              )}

              <div style={{ position: 'relative' }}>
                <textarea
                  className="voice-textarea"
                  rows={3}
                  placeholder="Örn: 'Pazara gidecek ilk araç kaçta?' veya 'Şu özelliğin eklenmesini isteriz'..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
                {message.trim() && (
                  <button
                    type="button"
                    onClick={() => setMessage('')}
                    style={{
                      position: 'absolute',
                      right: 8,
                      top: 8,
                      border: '1px solid #cbd5e1',
                      background: '#f8fafc',
                      color: '#475569',
                      fontSize: 11,
                      fontWeight: 700,
                      borderRadius: 6,
                      padding: '2px 7px',
                      cursor: 'pointer',
                    }}
                  >
                    Temizle
                  </button>
                )}
              </div>

              {submitError && (
                <div style={{ fontSize: 12, color: '#dc2626', marginBottom: 8 }}>{submitError}</div>
              )}

              <button
                type="submit"
                className="btn-primary"
                disabled={submitting || message.trim().length < 2}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  padding: '12px 16px',
                  fontSize: 14,
                  opacity: submitting || message.trim().length < 2 ? 0.65 : 1,
                }}
              >
                {submitting ? <Loader2 size={16} className="spin-icon" /> : <Send size={16} />}
                <span>{submitting ? 'Gönderiliyor...' : 'Gönder ve Cevap Al'}</span>
              </button>
            </form>

            {items.length > 0 && (
              <div className="feedback-history">
                <div style={{ fontSize: 12, fontWeight: 800, color: '#475569', marginBottom: 8 }}>
                  Son İstekler ve Durumları
                </div>
                <div className="feedback-history-list">
                  {items.slice(0, 5).map((item) => (
                    <div key={item.id} className="feedback-history-item">
                      <div className="feedback-item-top">
                        <span className="feedback-role-tag">{ROLE_LABELS[item.sender_role]}</span>
                        <span className={`feedback-status-pill pill-${item.status}`}>
                          {item.status === 'pending' && 'İletildi'}
                          {item.status === 'updating' && 'Cevaplanıyor...'}
                          {item.status === 'done' && 'Cevaplandı'}
                          {item.status === 'error' && 'Hata'}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>{item.message}</div>
                      {item.agent_reply && (
                        <div style={{ fontSize: 12, color: '#0f4c81', marginTop: 4 }}>
                          ↳ {item.agent_reply}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
