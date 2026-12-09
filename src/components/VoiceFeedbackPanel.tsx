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

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const ROLE_LABELS: Record<SenderRole, string> = {
  anne: 'Anne',
  baba: 'Baba',
  mustafa: 'Mustafa',
  timucin: 'Timuçin',
};

const TAB_LABELS: Record<AppTab, string> = {
  rider: 'Yolcu Haritası',
  driver: 'Şoför Ekranı',
  admin: 'Kooperatif & Reklam',
};

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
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
    return () => window.clearInterval(timer);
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
    rec.continuous = true;
    rec.interimResults = true;

    const baseText = message.trim() ? `${message.trim()} ` : '';

    rec.onresult = (event) => {
      const chunks: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const raw = event.results[i][0].transcript.trim();
        if (!raw) continue;
        const prev = chunks[chunks.length - 1];
        if (prev && raw.toLowerCase().startsWith(prev.toLowerCase())) {
          chunks[chunks.length - 1] = raw;
        } else if (!prev || prev.toLowerCase() !== raw.toLowerCase()) {
          chunks.push(raw);
        }
      }
      const deduped = chunks
        .join(' ')
        .replace(/\b(\S+)(\s+\1\b)+/gi, '$1')
        .trim();
      setMessage(`${baseText}${deduped}`.trim());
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
      setSpeechError('Mikrofon başlatılamadı; metin kutusunu kullanabilirsiniz.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = message.trim();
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
                  <strong>{ROLE_LABELS[latestItem.sender_role]}:</strong> Öneriniz alındı, sıraya
                  eklendi — birazdan güncelleniyor...
                </span>
              </>
            )}
            {latestItem.status === 'updating' && (
              <>
                <Loader2 size={16} className="spin-icon" />
                <span>
                  <strong>Güncelleniyor:</strong>{' '}
                  {latestItem.agent_reply || 'Sistem şu an isteğinizi uyguluyor, lütfen bekleyin...'}
                </span>
              </>
            )}
            {latestItem.status === 'done' && (
              <>
                <CheckCircle2 size={16} />
                <span>
                  <strong>Güncellendi!</strong> {latestItem.agent_reply || 'Değişiklik yayına alındı.'}
                </span>
              </>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {latestItem.status === 'done' && (
              <button
                type="button"
                className="status-reload-btn"
                onClick={() => window.location.reload()}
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
        <span>Sesli Öneri</span>
        {hasActiveJob && <span className="floating-pulse-dot" />}
      </button>

      {isOpen && (
        <div className="modal-backdrop" onClick={() => setIsOpen(false)}>
          <div className="voice-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="voice-modal-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={16} color="#0f4c81" />
                  <h3 style={{ margin: 0, fontSize: 16 }}>Sesli İstek & Otomatik Güncelleme</h3>
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                  Konuşun veya yazın; sistem isteğinizi alıp uygulamayı otomatik güncellesin.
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

            <div className="role-pills-row">
              {(['anne', 'baba', 'mustafa'] as SenderRole[]).map((r) => (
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

              <textarea
                className="voice-textarea"
                rows={3}
                placeholder="Örn: 'Hat 5 yazısı biraz daha büyük olsun' veya 'Kadınlar Denizi haritası süper olmuş, şuraya şunu ekleyelim'..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />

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
                <span>{submitting ? 'Gönderiliyor...' : 'Gönder ve Uygulamayı Güncelle'}</span>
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
                          {item.status === 'pending' && 'Sırada'}
                          {item.status === 'updating' && 'Güncelleniyor...'}
                          {item.status === 'done' && 'Tamamlandı'}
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
