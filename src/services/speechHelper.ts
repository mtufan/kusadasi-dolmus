export interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isAndroidBrowser(): boolean {
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
}

export function normalizeTr(input: string): string {
  return input
    .toLocaleLowerCase('tr-TR')
    .replace(/\u0307/g, '')
    .replace(/[.,!?;:'"’]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deduplicates Android Chrome's cumulative SpeechRecognitionResultList chunks
 * and collapses consecutive repeated words/prefixes.
 */
export function extractCleanTranscript(results: ArrayLike<SpeechRecognitionResultLike>): string {
  const chunks: string[] = [];

  for (let i = 0; i < results.length; i += 1) {
    const raw = results[i]?.[0]?.transcript?.trim();
    if (!raw) continue;

    const normRaw = normalizeTr(raw);
    if (!normRaw) continue;

    const prev = chunks[chunks.length - 1];
    if (!prev) {
      chunks.push(raw);
      continue;
    }

    const normPrev = normalizeTr(prev);
    if (normRaw === normPrev || normPrev.endsWith(normRaw)) {
      continue;
    }
    if (normRaw.startsWith(normPrev)) {
      chunks[chunks.length - 1] = raw;
      continue;
    }

    // Check word-level suffix/prefix overlap (handles Android partial restarts)
    const prevWords = prev.split(/\s+/);
    const rawWords = raw.split(/\s+/);
    let overlap = 0;
    const maxCheck = Math.min(prevWords.length, rawWords.length);
    for (let k = maxCheck; k >= 1; k -= 1) {
      const pSlice = normalizeTr(prevWords.slice(-k).join(' '));
      const rSlice = normalizeTr(rawWords.slice(0, k).join(' '));
      if (pSlice === rSlice) {
        overlap = k;
        break;
      }
    }

    if (overlap > 0) {
      const merged = [...prevWords, ...rawWords.slice(overlap)].join(' ');
      chunks[chunks.length - 1] = merged;
    } else {
      chunks.push(raw);
    }
  }

  // Collapse immediate consecutive identical words
  const words = chunks.join(' ').split(/\s+/).filter(Boolean);
  const dedupedWords: string[] = [];
  for (const w of words) {
    const prevW = dedupedWords[dedupedWords.length - 1];
    if (prevW && normalizeTr(prevW) === normalizeTr(w)) continue;
    dedupedWords.push(w);
  }

  return dedupedWords.join(' ').trim();
}
