import { KUSADASI_ROUTES } from '../data/kusadasiRoutes';
import { DolmusRoute, Language } from '../types';
import { normalizeTr } from './speechHelper';

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function formatMinutes(totalMin: number): string {
  const norm = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function buildDepartureTimes(
  first: string,
  last: string,
  headway: number,
  offsetMinutes = 0
): Array<{ label: string; absMin: number }> {
  const start = toMinutes(first) + offsetMinutes;
  let end = toMinutes(last) + offsetMinutes;
  if (end < start) end += 1440;
  const list: Array<{ label: string; absMin: number }> = [];
  for (let m = start; m <= end; m += headway) {
    list.push({ label: formatMinutes(m), absMin: m });
  }
  return list;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function computeStopsWithTiming(
  route: DolmusRoute,
  direction: 'outbound' | 'inbound'
): Array<{ id: string; name: string; lat: number; lng: number; minutesFromStart: number }> {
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
      lat: stop.lat,
      lng: stop.lng,
      minutesFromStart: cumMinutes,
    };
  });
}

export function parseTimeFromQuery(rawQuery: string): { absMin: number; label: string } | null {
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
  const hourOnly = q.match(
    /(?:saat\s*|\b)([01]?\d|2[0-3])(?:'?(?:de|da|te|ta))\b|\bsaat\s*([01]?\d|2[0-3])\b/
  );
  if (hourOnly) {
    const h = Number(hourOnly[1] ?? hourOnly[2]);
    return { absMin: h * 60, label: formatMinutes(h * 60) };
  }
  return null;
}

const STOP_IGNORE_WORDS = new Set([
  'saat', 'sabah', 'aksam', 'araba', 'dolmus', 'hastane', 'hastaneden', 'hastaneye',
  'kacta', 'gececek', 'geciyor', 'onunden', 'kusadasi', 'kalkista', 'dakika', 'dakikada',
  'olur', 'numara', 'nereden', 'gidecek', 'gidiyor', 'sordugumda', 'sure', 'azaldiginda',
  'bana', 'hadi', 'kaciyor', 'ne', 'zaman', 'kirmizi', 'hat', 'buradan', 'suradan',
]);

export function getStopOffsetMinutes(
  route: DolmusRoute,
  query: string
): { stopName: string; lat: number; lng: number; offsetMin: number } | null {
  const q = normalizeTr(query);
  const tokens = q.split(/\s+/).filter((w) => w.length >= 4);
  const meaningful = tokens.filter((t) => !STOP_IGNORE_WORDS.has(t)).map((t) => t.slice(0, 5));
  if (meaningful.length === 0) return null;

  const timed = computeStopsWithTiming(route, 'outbound');
  let bestMatch: { stopName: string; lat: number; lng: number; offsetMin: number; score: number } | null = null;
  for (let i = 0; i < route.stops.length; i += 1) {
    const stop = route.stops[i];
    const stopHay = normalizeTr(`${stop.name} ${stop.landmark ?? ''}`);
    const score = meaningful.reduce((acc, stem) => (stopHay.includes(stem) ? acc + 1 : acc), 0);
    if (score > 0 && (!bestMatch || score > bestMatch.score)) {
      const matchTimed = timed.find((t) => t.id === stop.id);
      bestMatch = {
        stopName: stop.name,
        lat: stop.lat,
        lng: stop.lng,
        offsetMin: matchTimed?.minutesFromStart ?? i * 4,
        score,
      };
    }
  }
  if (!bestMatch) return null;
  return {
    stopName: bestMatch.stopName,
    lat: bestMatch.lat,
    lng: bestMatch.lng,
    offsetMin: bestMatch.offsetMin,
  };
}

export function matchRoutesByNaturalQuery(rawQuery: string, language: Language): DolmusRoute[] {
  const q = normalizeTr(rawQuery);
  if (!q) return [];

  const qWithoutTimes = q
    .replace(/\b([01]?\d|2[0-3])[.:]([0-5]\d)\b/g, ' ')
    .replace(/\b\d+'?(?:de|da|te|ta)\b/g, ' ');
  const lineNumMatch = qWithoutTimes.match(/(?:hat\s*|numara\s*|kirmizi\s*)?([1-8])(?:\s*numara)?/);
  const explicitLineId = lineNumMatch ? lineNumMatch[1] : null;

  const tokens = qWithoutTimes.split(/\s+/).filter((w) => w.length >= 3);
  const queryIgnore = new Set([
    'saat', 'kac', 'kacta', 'sabah', 'aksam', 'araba', 'dolmus', 'ilk', 'son',
    'gitmek', 'istiyorum', 'nerede', 'var', 'mi', 'numara', 'soyler', 'misin',
    'onunden', 'gececek', 'geciyor', 'kusadasi', 'icin', 'kalkista', 'dakika',
    'dakikada', 'olur', 'nereden', 'gidecek', 'gidiyor', 'zaman', 'buradan', 'suradan',
    'kadar', 'sonra', 'ucret', 'kacpara',
  ]);
  const stems = tokens
    .filter((t) => !queryIgnore.has(t))
    .map((w) => (w.length > 6 ? w.slice(0, 6) : w.length > 4 ? w.slice(0, 4) : w));

  const scored = KUSADASI_ROUTES.map((route) => {
    let score = explicitLineId === route.id ? 4 : 0;
    const haystack = normalizeTr(
      [
        route.name[language],
        route.bandLabel ?? '',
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
