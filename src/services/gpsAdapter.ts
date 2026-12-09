import { KUSADASI_ROUTES } from '../data/kusadasiRoutes';
import { DriverSpacing, GpsProvider, GpsProviderInfo, LatLng, LiveVehicle } from '../types';

function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function interpolatePolyline(polyline: LatLng[], t: number): { pos: LatLng; heading: number } {
  const clamped = Math.max(0, Math.min(1, t));
  if (polyline.length < 2) {
    return { pos: polyline[0], heading: 0 };
  }
  const segCount = polyline.length - 1;
  const scaled = clamped * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const p1 = polyline[idx];
  const p2 = polyline[idx + 1];
  const lat = Number(p1.lat) + (Number(p2.lat) - Number(p1.lat)) * localT;
  const lng = Number(p1.lng) + (Number(p2.lng) - Number(p1.lng)) * localT;
  const heading = (Math.atan2(Number(p2.lng) - Number(p1.lng), Number(p2.lat) - Number(p1.lat)) * 180) / Math.PI;
  return { pos: { lat, lng }, heading };
}

function findNearestStop(pos: LatLng, lineId: string, direction: 'outbound' | 'inbound'): { name: string; etaMinutes: number } {
  const route = KUSADASI_ROUTES.find((r) => r.id === lineId);
  if (!route || route.stops.length === 0) {
    return { name: 'Merkez', etaMinutes: 3 };
  }
  let bestStop = route.stops[0];
  let bestDist = Infinity;
  for (const stop of route.stops) {
    const d = haversineKm(pos, { lat: stop.lat, lng: stop.lng });
    if (d < bestDist) {
      bestDist = d;
      bestStop = stop;
    }
  }
  const idx = route.stops.findIndex((s) => s.id === bestStop.id);
  const nextIdx =
    direction === 'outbound'
      ? Math.min(route.stops.length - 1, idx + 1)
      : Math.max(0, idx - 1);
  const targetStop = route.stops[nextIdx];
  const distKm = haversineKm(pos, { lat: targetStop.lat, lng: targetStop.lng });
  const etaMinutes = Math.max(1, Math.round((distKm / 26) * 60));
  return { name: targetStop.name, etaMinutes };
}

const FLEET_SEED: Array<{ id: string; plate: string; lineId: string; slot: number; progress: number; dir: 'outbound' | 'inbound' }> = [
  // Hat 5 (Kadınlar Denizi - busiest tourist line)
  { id: 'v-01', plate: '09 M 0042', lineId: '5', slot: 1, progress: 0.12, dir: 'outbound' },
  { id: 'v-02', plate: '09 M 0087', lineId: '5', slot: 2, progress: 0.44, dir: 'outbound' },
  { id: 'v-03', plate: '09 M 0118', lineId: '5', slot: 3, progress: 0.78, dir: 'outbound' },
  { id: 'v-04', plate: '09 M 0019', lineId: '5', slot: 4, progress: 0.62, dir: 'inbound' },
  { id: 'v-05', plate: '09 M 0134', lineId: '5', slot: 5, progress: 0.25, dir: 'inbound' },
  // Hat 1 (Sanayi - Kuştur)
  { id: 'v-06', plate: '09 M 0008', lineId: '1', slot: 1, progress: 0.18, dir: 'outbound' },
  { id: 'v-07', plate: '09 M 0053', lineId: '1', slot: 2, progress: 0.56, dir: 'outbound' },
  { id: 'v-08', plate: '09 M 0091', lineId: '1', slot: 3, progress: 0.82, dir: 'inbound' },
  { id: 'v-09', plate: '09 M 0122', lineId: '1', slot: 4, progress: 0.34, dir: 'inbound' },
  // Hat 6 (Long Beach)
  { id: 'v-10', plate: '09 M 0031', lineId: '6', slot: 1, progress: 0.21, dir: 'outbound' },
  { id: 'v-11', plate: '09 M 0064', lineId: '6', slot: 2, progress: 0.67, dir: 'outbound' },
  { id: 'v-12', plate: '09 M 0105', lineId: '6', slot: 3, progress: 0.48, dir: 'inbound' },
  { id: 'v-13', plate: '09 M 0139', lineId: '6', slot: 4, progress: 0.89, dir: 'inbound' },
  // Hat 7 (AVM)
  { id: 'v-14', plate: '09 M 0014', lineId: '7', slot: 1, progress: 0.29, dir: 'outbound' },
  { id: 'v-15', plate: '09 M 0072', lineId: '7', slot: 2, progress: 0.74, dir: 'inbound' },
  { id: 'v-16', plate: '09 M 0111', lineId: '7', slot: 3, progress: 0.45, dir: 'outbound' },
  // Hat 2
  { id: 'v-17', plate: '09 M 0025', lineId: '2', slot: 1, progress: 0.35, dir: 'outbound' },
  { id: 'v-18', plate: '09 M 0099', lineId: '2', slot: 2, progress: 0.71, dir: 'inbound' },
  // Hat 3
  { id: 'v-19', plate: '09 M 0046', lineId: '3', slot: 1, progress: 0.24, dir: 'outbound' },
  { id: 'v-20', plate: '09 M 0081', lineId: '3', slot: 2, progress: 0.66, dir: 'inbound' },
  // Hat 4
  { id: 'v-21', plate: '09 M 0059', lineId: '4', slot: 1, progress: 0.39, dir: 'outbound' },
  { id: 'v-22', plate: '09 M 0127', lineId: '4', slot: 2, progress: 0.81, dir: 'inbound' },
  // Hat 8
  { id: 'v-23', plate: '09 M 0037', lineId: '8', slot: 1, progress: 0.31, dir: 'outbound' },
  { id: 'v-24', plate: '09 M 0102', lineId: '8', slot: 2, progress: 0.76, dir: 'inbound' },
];

export class MockKusadasiGpsProvider implements GpsProvider {
  private timer: number | null = null;
  private speedMultiplier = 1;
  private paused = false;
  private vehicles: LiveVehicle[] = [];
  private onUpdateCb: ((vehicles: LiveVehicle[]) => void) | null = null;

  constructor() {
    this.vehicles = FLEET_SEED.map((seed) => {
      const route = KUSADASI_ROUTES.find((r) => r.id === seed.lineId) ?? KUSADASI_ROUTES[0];
      const { pos, heading } = interpolatePolyline(route.polyline, seed.progress);
      const stopInfo = findNearestStop(pos, seed.lineId, seed.dir);
      const nextLineNum = (Number(seed.lineId) % 8) + 1;
      return {
        id: seed.id,
        plate: seed.plate,
        lineId: seed.lineId,
        rotationSlot: seed.slot,
        tomorrowLineId: String(nextLineNum),
        lat: pos.lat,
        lng: pos.lng,
        heading: seed.dir === 'outbound' ? heading : (heading + 180) % 360,
        speedKmh: 28 + (seed.slot % 4) * 3,
        direction: seed.dir,
        progress: seed.progress,
        nextStopName: stopInfo.name,
        etaMinutes: stopInfo.etaMinutes,
        lastUpdated: Date.now(),
        gpsSource: 'vehicle-tracker-mock',
      };
    });
  }

  connect(onUpdate: (vehicles: LiveVehicle[]) => void): void {
    this.onUpdateCb = onUpdate;
    onUpdate([...this.vehicles]);

    if (this.timer !== null) {
      window.clearInterval(this.timer);
    }

    this.timer = window.setInterval(() => {
      if (this.paused) return;
      const stepBase = 0.0085 * this.speedMultiplier;

      this.vehicles = this.vehicles.map((v) => {
        const route = KUSADASI_ROUTES.find((r) => r.id === v.lineId) ?? KUSADASI_ROUTES[0];
        let nextProgress = v.progress + (v.direction === 'outbound' ? stepBase : -stepBase);
        let nextDir = v.direction;

        if (nextProgress >= 1) {
          nextProgress = 1;
          nextDir = 'inbound';
        } else if (nextProgress <= 0) {
          nextProgress = 0;
          nextDir = 'outbound';
        }

        const { pos, heading } = interpolatePolyline(route.polyline, nextProgress);
        const stopInfo = findNearestStop(pos, v.lineId, nextDir);

        return {
          ...v,
          lat: pos.lat,
          lng: pos.lng,
          heading: nextDir === 'outbound' ? heading : (heading + 180) % 360,
          direction: nextDir,
          progress: nextProgress,
          nextStopName: stopInfo.name,
          etaMinutes: stopInfo.etaMinutes,
          lastUpdated: Date.now(),
        };
      });

      this.onUpdateCb?.([...this.vehicles]);
    }, 1000);
  }

  disconnect(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  setSpeedMultiplier(multiplier: number): void {
    this.speedMultiplier = multiplier;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  getProviderInfo(): GpsProviderInfo {
    return {
      name: 'Kuşadası Mock GPS Adaptörü (Standart)',
      mode: 'mock',
      vehicleCount: this.vehicles.length,
      connected: this.timer !== null,
    };
  }
}

/**
 * Future integration stub for Arvento / Mobiliz / Kooperatif REST GPS API.
 * Swap MockKusadasiGpsProvider with this class once API credentials are available.
 */
export class ExternalGpsAdapterStub implements GpsProvider {
  private endpoint: string;

  constructor(endpoint: string) {
    this.endpoint = endpoint;
  }

  connect(_onUpdate: (vehicles: LiveVehicle[]) => void): void {
    console.info(`[ExternalGpsAdapterStub] Ready for endpoint: ${this.endpoint}`);
  }

  disconnect(): void {}
  setSpeedMultiplier(_multiplier: number): void {}
  setPaused(_paused: boolean): void {}

  getProviderInfo(): GpsProviderInfo {
    return {
      name: `Harici GPS API (${this.endpoint})`,
      mode: 'external',
      vehicleCount: 0,
      connected: false,
    };
  }
}

export function computeDriverSpacing(vehicleId: string, allVehicles: LiveVehicle[]): DriverSpacing {
  const me = allVehicles.find((v) => v.id === vehicleId);
  if (!me) return { ahead: null, behind: null };

  const sameLine = allVehicles.filter((v) => v.lineId === me.lineId && v.id !== me.id && v.direction === me.direction);
  let ahead: DriverSpacing['ahead'] = null;
  let behind: DriverSpacing['behind'] = null;

  for (const other of sameLine) {
    const isAhead = me.direction === 'outbound' ? other.progress > me.progress : other.progress < me.progress;
    const distKm = Number(haversineKm({ lat: me.lat, lng: me.lng }, { lat: other.lat, lng: other.lng }).toFixed(2));
    const gapMinutes = Math.max(1, Math.round((distKm / 26) * 60));

    if (isAhead) {
      if (!ahead || distKm < ahead.distanceKm) {
        ahead = { vehicle: other, distanceKm: distKm, gapMinutes };
      }
    } else {
      if (!behind || distKm < behind.distanceKm) {
        behind = { vehicle: other, distanceKm: distKm, gapMinutes };
      }
    }
  }

  return { ahead, behind };
}
