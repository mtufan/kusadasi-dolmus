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
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[.,!?;:'"’]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Collapses progressive Android Chrome speech repetitions such as:
 * "sabah Sabah ilk Sabah ilk araba Sabah ilk araba saat kaçta" -> "Sabah ilk araba saat kaçta"
 */
export function cleanGrowingRepeats(rawText: string): string {
  const tokens = rawText.trim().split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) return rawText.trim();

  // First collapse immediate repeated words
  const singleDedup: string[] = [];
  for (const tok of tokens) {
    const prev = singleDedup[singleDedup.length - 1];
    if (prev && normalizeTr(prev) === normalizeTr(tok)) continue;
    singleDedup.push(tok);
  }

  // Then repeatedly drop any span [i .. i+len-1] whose normalized form equals
  // or is a strict prefix-match of the immediately following span [i+len .. ]
  let arr = [...singleDedup];
  let changed = true;
  while (changed) {
    changed = false;
    outer: for (let len = Math.floor(arr.length / 2); len >= 1; len -= 1) {
      for (let i = 0; i <= arr.length - 2 * len; i += 1) {
        const leftNorm = normalizeTr(arr.slice(i, i + len).join(' '));
        const rightNorm = normalizeTr(arr.slice(i + len, i + 2 * len).join(' '));
        if (leftNorm && leftNorm === rightNorm) {
          arr.splice(i, len);
          changed = true;
          break outer;
        }
      }
    }
  }

  return arr.join(' ').trim();
}

/**
 * Deduplicates Android Chrome's cumulative SpeechRecognitionResultList chunks.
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
      chunks[chunks.length - 1] = [...prevWords, ...rawWords.slice(overlap)].join(' ');
    } else {
      chunks.push(raw);
    }
  }

  return cleanGrowingRepeats(chunks.join(' '));
}
