import React, { useEffect, useRef, useState } from 'react';
import { Bell, Mic, MicOff, Send, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import {
  cleanGrowingRepeats,
  extractCleanTranscript,
  getSpeechRecognitionCtor,
  isAndroidBrowser,
  SpeechRecognitionLike,
} from '../services/speechHelper';
import { answerDolmusQuestion, VoiceQaAnswer } from '../services/voiceQaEngine';
import { LiveVehicle } from '../types';

interface InstantVoiceAssistantProps {
  vehicles: LiveVehicle[];
  selectedLineId: string | null;
  onSelectLine: (lineId: string) => void;
  onEnableAlarm: (lineId: string) => void;
}

const SAMPLE_QUESTIONS = [
  'Kırmızı 2 İlköğretim önünden kaçta geçecek?',
  'Pazara ne zaman araba var?',
  'Kadınlar Denizi son araç kaçta?',
];

export const InstantVoiceAssistant: React.FC<InstantVoiceAssistantProps> = ({
  vehicles,
  selectedLineId,
  onSelectLine,
  onEnableAlarm,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speakAloud, setSpeakAloud] = useState(true);
  const [answer, setAnswer] = useState<VoiceQaAnswer | null>(null);
  const [micHint, setMicHint] = useState<string | null>(null);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const latestTranscriptRef = useRef<string>('');
  const vehiclesRef = useRef(vehicles);
  vehiclesRef.current = vehicles;

  useEffect(() => {
    return () => {
      recRef.current?.stop();
    };
  }, []);

  const speakText = (text: string) => {
    if (!speakAloud) return;
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'tr-TR';
        utter.rate = 1.02;
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // ignore TTS block
    }
  };

  const runQuestion = (rawText: string, shouldSpeak = true) => {
    const cleaned = cleanGrowingRepeats(rawText);
    if (cleaned.length < 2) return;
    setQuery(cleaned);
    const res = answerDolmusQuestion(cleaned, vehiclesRef.current, selectedLineId);
    setAnswer(res);
    if (res.matchedLineId) {
      onSelectLine(res.matchedLineId);
    }
    if (shouldSpeak) {
      speakText(res.headline);
    }
  };

  const toggleListening = () => {
    setMicHint(null);
    if (isListening) {
      recRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicHint('Tarayıcı ses tanımayı desteklemiyor; sorunuzu yazarak anında sorabilirsiniz.');
      return;
    }

    latestTranscriptRef.current = '';
    const rec = new Ctor();
    rec.lang = 'tr-TR';
    rec.continuous = !isAndroidBrowser();
    rec.interimResults = true;

    rec.onresult = (event) => {
      const clean = extractCleanTranscript(event.results);
      if (clean) {
        latestTranscriptRef.current = clean;
        setQuery(clean);
      }
    };

    rec.onerror = (ev) => {
      setIsListening(false);
      if (ev.error === 'not-allowed') {
        setMicHint('Mikrofon izni kapalı; yazarak da anında sorabilirsiniz.');
      }
    };

    rec.onend = () => {
      setIsListening(false);
      if (latestTranscriptRef.current.trim().length >= 2) {
        runQuestion(latestTranscriptRef.current, true);
      }
    };

    recRef.current = rec;
    try {
      rec.start();
      setIsListening(true);
    } catch {
      setMicHint('Mikrofon başlatılamadı; sorunuzu yazabilirsiniz.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isListening) {
      recRef.current?.stop();
      setIsListening(false);
    }
    runQuestion(query, true);
  };

  return (
    <>
      <button
        type="button"
        className="instant-qa-fab"
        onClick={() => setIsOpen(true)}
      >
        <Sparkles size={16} />
        <span>Dolmuşa Sor</span>
      </button>

      {isOpen && (
        <div className="modal-backdrop" onClick={() => setIsOpen(false)}>
          <div className="voice-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="voice-modal-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={16} color="#0284c7" />
                  <h3 style={{ margin: 0, fontSize: 16 }}>Anında Sesli Dolmuş Asistanı</h3>
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                  Sorunuzu söyleyin — duraktan kaçta ve kaç dakika sonra geçeceğini anında söyleyelim.
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setSpeakAloud((v) => !v)}
                  title={speakAloud ? 'Sesli okuma açık' : 'Sesli okuma kapalı'}
                >
                  {speakAloud ? <Volume2 size={15} color="#0f4c81" /> : <VolumeX size={15} />}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setIsOpen(false)}
                  aria-label="Kapat"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <button
              type="button"
              className={`big-mic-btn ${isListening ? 'listening' : ''}`}
              onClick={toggleListening}
            >
              {isListening ? (
                <>
                  <MicOff size={22} />
                  <span>Dinliyorum... Bitince otomatik cevaplarım</span>
                </>
              ) : (
                <>
                  <Mic size={22} />
                  <span>Dokun & Sor (Örn: Kırmızı 2 kaçta geçer?)</span>
                </>
              )}
            </button>

            {micHint && (
              <div style={{ fontSize: 12, color: '#b45309', marginBottom: 8 }}>{micHint}</div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
              <input
                type="text"
                className="input-field"
                placeholder="Sorunuzu yazın veya mikrofona basın..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button
                type="submit"
                className="btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}
              >
                <Send size={14} /> Sor
              </button>
            </form>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              {SAMPLE_QUESTIONS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  className="dir-tab"
                  onClick={() => runQuestion(sample, true)}
                >
                  {sample}
                </button>
              ))}
            </div>

            {answer && (
              <div className="instant-answer-card">
                <div className="instant-answer-headline">{answer.headline}</div>
                <div className="instant-answer-detail">{answer.detail}</div>
                {answer.matchedLineId && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ fontSize: 12, padding: '6px 11px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                      onClick={() => {
                        onEnableAlarm(answer.matchedLineId!);
                        setIsOpen(false);
                      }}
                    >
                      <Bell size={13} /> Yaklaşınca Uyar (≤2 dk)
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ fontSize: 12, padding: '6px 11px' }}
                      onClick={() => setIsOpen(false)}
                    >
                      Haritada Gör
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
