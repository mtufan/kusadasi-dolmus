export type Language = 'tr' | 'en' | 'de';

export type AppTab = 'rider' | 'driver' | 'admin';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface RouteStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  landmark?: string;
}

export interface DolmusRoute {
  id: string;
  code: string;
  bandLabel?: string;
  name: Record<Language, string>;
  color: string;
  origin: string;
  destination: string;
  fareFull: number;
  fareStudent: number;
  firstDeparture: string;
  lastDeparture: string;
  headwayMinutes: number;
  landmarks: string[];
  stops: RouteStop[];
  polyline: LatLng[];
}

export interface LiveVehicle {
  id: string;
  plate: string;
  lineId: string;
  rotationSlot: number;
  tomorrowLineId: string;
  lat: number;
  lng: number;
  heading: number;
  speedKmh: number;
  direction: 'outbound' | 'inbound';
  progress: number; // 0..1 along polyline
  nextStopName: string;
  etaMinutes: number;
  lastUpdated: number;
  gpsSource: 'vehicle-tracker-mock' | 'driver-phone-gps';
}

export interface DriverSpacing {
  ahead: {
    vehicle: LiveVehicle;
    distanceKm: number;
    gapMinutes: number;
  } | null;
  behind: {
    vehicle: LiveVehicle;
    distanceKm: number;
    gapMinutes: number;
  } | null;
}

export type SponsorCategory = 'beach' | 'restaurant' | 'cafe' | 'hotel' | 'tour' | 'shopping';

export interface Sponsor {
  id: string;
  name: string;
  category: SponsorCategory;
  lineIds: string[];
  lat: number;
  lng: number;
  offer: Record<Language, string>;
  address: string;
  monthlyFeeTl: number;
  active: boolean;
  impressions: number;
  clicks: number;
  etaHintMinutes?: number;
}

export interface GpsProviderInfo {
  name: string;
  mode: 'mock' | 'external';
  vehicleCount: number;
  connected: boolean;
}

export interface GpsProvider {
  connect(onUpdate: (vehicles: LiveVehicle[]) => void): void;
  disconnect(): void;
  setSpeedMultiplier(multiplier: number): void;
  setPaused(paused: boolean): void;
  getProviderInfo(): GpsProviderInfo;
}
