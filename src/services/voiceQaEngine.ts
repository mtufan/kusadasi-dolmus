import { KUSADASI_ROUTES } from '../data/kusadasiRoutes';
import { DolmusRoute, LiveVehicle } from '../types';
import {
  buildDepartureTimes,
  formatMinutes,
  getStopOffsetMinutes,
  haversineKm,
  matchRoutesByNaturalQuery,
  parseTimeFromQuery,
} from './routeTiming';
import { normalizeTr } from './speechHelper';

export interface VoiceQaAnswer {
  headline: string;
  detail: string;
  matchedLineId: string | null;
  etaMinutes: number | null;
  exactClockTime: string | null;
  stopName: string | null;
}

function getRouteDisplayLabel(route: DolmusRoute): string {
  return route.bandLabel ? `${route.bandLabel} (${route.code} Numara)` : `${route.code} Numara`;
}

function withTurkishClockSuffix(hhmm: string): string {
  const minStr = hhmm.split(':')[1] ?? '00';
  const minNum = Number(minStr);
  const lastDigit = minNum % 10;
  // Turkish vowel harmony & consonant softening for clock minutes (00->saat/dakika)
  if (minStr === '00') {
    const h = Number(hhmm.split(':')[0] ?? '0') % 10;
    if (h === 1 || h === 2 || h === 7 || h === 8) return `${hhmm}'de`;
    if (h === 3 || h === 4 || h === 5) return `${hhmm}'te`;
    if (h === 6) return `${hhmm}'da`;
    return `${hhmm}'da`;
  }
  if ([1, 2, 7, 8].includes(lastDigit)) return `${hhmm}'de`;
  if ([3, 4, 5].includes(lastDigit)) return `${hhmm}'te`;
  if (lastDigit === 6 || lastDigit === 9 || lastDigit === 0) {
    if (minNum === 20 || minNum === 50) return `${hhmm}'de`;
    if (minNum === 40) return `${hhmm}'ta`;
    if (minNum === 10 || minNum === 30) return `${hhmm}'da`;
    return `${hhmm}'da`;
  }
  return `${hhmm}'da`;
}

function computeLiveEtaToPoint(
  vehicles: LiveVehicle[],
  lineId: string,
  targetLat: number,
  targetLng: number
): number | null {
  const active = vehicles.filter((v) => v.lineId === lineId);
  if (active.length === 0) return null;
  let best = Infinity;
  for (const v of active) {
    const distKm = haversineKm(v.lat, v.lng, targetLat, targetLng);
    const eta = Math.max(1, Math.round(((distKm * 1.35) / 22) * 60));
    if (eta < best) best = eta;
  }
  return Number.isFinite(best) ? best : null;
}

/**
 * 100% deterministic, zero-LLM-token voice/text Q&A engine for Kuşadası Dolmuş.
 * Produces natural spoken answers like: "Kırmızı Hat (2 Numara) Kuşadası İlköğretim önünden 16:13'te, yani 4 dakika sonra geçecek."
 */
export function answerDolmusQuestion(
  rawQuestion: string,
  vehicles: LiveVehicle[],
  selectedLineId: string | null,
  nowDate = new Date()
): VoiceQaAnswer {
  const q = normalizeTr(rawQuestion);
  if (!q) {
    return {
      headline: 'Hangi hat veya durak hakkında soru sormak istersiniz?',
      detail: 'Örn: "Kırmızı 2 Kuşadası İlköğretim önünden kaçta geçecek?"',
      matchedLineId: null,
      etaMinutes: null,
      exactClockTime: null,
      stopName: null,
    };
  }

  let matches = matchRoutesByNaturalQuery(rawQuestion, 'tr');
  if (matches.length === 0 && selectedLineId) {
    const fallback = KUSADASI_ROUTES.find((r) => r.id === selectedLineId);
    if (fallback) matches = [fallback];
  }

  if (matches.length === 0) {
    return {
      headline: 'Bu soruda geçen hat veya durağı bulamadım.',
      detail: 'Örneğin "Kırmızı 2 İlköğretim", "Kadınlar Denizi" veya "Salı Pazarı" diyebilirsiniz.',
      matchedLineId: null,
      etaMinutes: null,
      exactClockTime: null,
      stopName: null,
    };
  }

  const route = matches[0];
  const label = getRouteDisplayLabel(route);
  const stopHint = getStopOffsetMinutes(route, rawQuestion);
  const targetClock = parseTimeFromQuery(rawQuestion);

  const words = q.split(/\s+/);
  const asksFirst = words.some((w) => w === 'ilk' || w === 'ilki');
  const asksLast = words.some((w) => w === 'son' || w === 'sonuncu');
  const asksFare = words.some((w) => ['ucret', 'fiyat', 'bilet', 'tl'].includes(w)) || /kac\s*(lira|para)/.test(q);

  if (asksFare) {
    return {
      headline: `${label}: Tam ${route.fareFull}₺, Öğrenci ${route.fareStudent}₺.`,
      detail: `${route.origin} – ${route.destination} • Her ${route.headwayMinutes} dk'da bir.`,
      matchedLineId: route.id,
      etaMinutes: null,
      exactClockTime: null,
      stopName: stopHint?.stopName ?? null,
    };
  }

  if (asksFirst && !targetClock) {
    const firstAtStop = stopHint
      ? formatMinutes(
          Number(route.firstDeparture.split(':')[0]) * 60 +
            Number(route.firstDeparture.split(':')[1]) +
            stopHint.offsetMin
        )
      : route.firstDeparture;
    return {
      headline: stopHint
        ? `${label} sabah ilk seferde ${stopHint.stopName} önünden ${withTurkishClockSuffix(firstAtStop)} geçer.`
        : `${label} sabah ilk araç ${withTurkishClockSuffix(route.firstDeparture)} kalkar.`,
      detail: `Son sefer ${route.lastDeparture} • Her ${route.headwayMinutes} dakikada bir (${route.origin} → ${route.destination}).`,
      matchedLineId: route.id,
      etaMinutes: null,
      exactClockTime: firstAtStop,
      stopName: stopHint?.stopName ?? null,
    };
  }

  if (asksLast && !targetClock) {
    return {
      headline: `${label} son araç ${withTurkishClockSuffix(route.lastDeparture)} kalkar.`,
      detail: `Sabah ilk sefer ${route.firstDeparture} • Her ${route.headwayMinutes} dakikada bir.`,
      matchedLineId: route.id,
      etaMinutes: null,
      exactClockTime: route.lastDeparture,
      stopName: stopHint?.stopName ?? null,
    };
  }

  const nowAbs = nowDate.getHours() * 60 + nowDate.getMinutes();

  // Specific requested clock time (e.g., "sabah 8.00'de" or "16:00'da")
  if (targetClock) {
    const slots = buildDepartureTimes(
      route.firstDeparture,
      route.lastDeparture,
      route.headwayMinutes,
      stopHint?.offsetMin ?? 0
    );
    const matchingSlots = slots.filter((s) => s.absMin >= targetClock.absMin).slice(0, 2);
    if (matchingSlots.length > 0) {
      const firstHit = matchingSlots[0];
      const nextHit = matchingSlots[1];
      const diff = firstHit.absMin - nowAbs;
      const whereTxt = stopHint ? `${stopHint.stopName} önünden ` : '';
      return {
        headline: `${label} ${whereTxt}${withTurkishClockSuffix(firstHit.label)} geçecek${nextHit ? ` (sonraki ${nextHit.label})` : ''}.`,
        detail: `${route.origin} → ${route.destination} • ${route.headwayMinutes} dk aralık`,
        matchedLineId: route.id,
        etaMinutes: diff > 0 && diff <= 60 ? diff : null,
        exactClockTime: firstHit.label,
        stopName: stopHint?.stopName ?? null,
      };
    }
  }

  // Live "right now" ETA answer ("16:13'te, yani 4 dakika sonra geçecek")
  const liveEta = stopHint
    ? computeLiveEtaToPoint(vehicles, route.id, stopHint.lat, stopHint.lng)
    : vehicles.some((v) => v.lineId === route.id)
      ? Math.min(...vehicles.filter((v) => v.lineId === route.id).map((v) => v.etaMinutes))
      : null;

  if (liveEta !== null) {
    const passClock = formatMinutes(nowAbs + liveEta);
    const whereTxt = stopHint ? `${stopHint.stopName} önünden ` : '';
    const altLines =
      matches.length > 1
        ? `Diğer uygun hat: ${matches.slice(1, 3).map(getRouteDisplayLabel).join(', ')}.`
        : `${route.origin} → ${route.destination} • Her ${route.headwayMinutes} dk.`;
    return {
      headline: `${label} ${whereTxt}${withTurkishClockSuffix(passClock)}, yani ${liveEta} dakika sonra geçecek.`,
      detail: altLines,
      matchedLineId: route.id,
      etaMinutes: liveEta,
      exactClockTime: passClock,
      stopName: stopHint?.stopName ?? null,
    };
  }

  // Schedule fallback if outside live window
  const slots = buildDepartureTimes(
    route.firstDeparture,
    route.lastDeparture,
    route.headwayMinutes,
    stopHint?.offsetMin ?? 0
  );
  const nextSlot = slots.find((s) => s.absMin >= nowAbs) ?? slots[0];
  const waitMin = nextSlot ? Math.max(1, nextSlot.absMin - nowAbs) : null;
  const whereTxt = stopHint ? `${stopHint.stopName} önünden ` : '';
  return {
    headline:
      waitMin !== null && waitMin <= 90
        ? `${label} ${whereTxt}${withTurkishClockSuffix(nextSlot.label)}, yani ${waitMin} dakika sonra geçecek.`
        : `${label} bir sonraki seferi ${withTurkishClockSuffix(nextSlot?.label ?? route.firstDeparture)}.`,
    detail: `İlk ${route.firstDeparture} • Son ${route.lastDeparture} • Her ${route.headwayMinutes} dk`,
    matchedLineId: route.id,
    etaMinutes: waitMin,
    exactClockTime: nextSlot?.label ?? route.firstDeparture,
    stopName: stopHint?.stopName ?? null,
  };
}
