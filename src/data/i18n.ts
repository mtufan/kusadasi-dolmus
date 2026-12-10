import { Language } from '../types';

export const TRANSLATIONS: Record<
  Language,
  {
    appTitle: string;
    coopSubtitle: string;
    tabRider: string;
    tabDriver: string;
    tabAdmin: string;
    searchPlaceholder: string;
    allLines: string;
    linePrefix: string;
    activeVehicles: string;
    fareFull: string;
    fareStudent: string;
    firstLast: string;
    everyMin: string;
    nextArrival: string;
    min: string;
    featuredOnRoute: string;
    allSponsors: string;
    sponsoredBadge: string;
    getThereWith: string;
    qrTitle: string;
    qrDesc: string;
    qrButton: string;
    close: string;
    driverTitle: string;
    selectVehicle: string;
    todayRotation: string;
    tomorrowPreview: string;
    queueOrder: string;
    aheadVehicle: string;
    behindVehicle: string;
    idealSpacing: string;
    tooClose: string;
    tooFar: string;
    noVehicleNear: string;
    gpsConnected: string;
    phoneGpsFallback: string;
    adminTitle: string;
    totalRevenue: string;
    impressions: string;
    clicks: string;
    addSponsor: string;
    announcementLabel: string;
    saveAnnouncement: string;
    clearAnnouncement: string;
    liveFleet: string;
    simSpeed: string;
    nextDepartures: string;
    allSchedule: string;
    hideSchedule: string;
    outboundDir: string;
    inboundDir: string;
    nextBadge: string;
    noMoreToday: string;
  }
> = {
  tr: {
    appTitle: 'Dulmuş yok mu Dulmuş ! lülülü',
    coopSubtitle: 'S.S. 26 Nolu Şehiriçi Kooperatifi • Canlı Takip',
    tabRider: 'Yolcu Haritası',
    tabDriver: 'Şoför Ekranı',
    tabAdmin: 'Kooperatif & Reklam',
    searchPlaceholder: 'Nereye gitmek istiyorsun? (Kadınlar Denizi, AVM, Hastane...)',
    allLines: 'Tümü',
    linePrefix: 'Hat',
    activeVehicles: 'aktif araç',
    fareFull: 'Tam',
    fareStudent: 'Öğrenci',
    firstLast: 'İlk / Son Sefer',
    everyMin: 'dk aralık',
    nextArrival: 'En yakın araç',
    min: 'dk',
    featuredOnRoute: 'Bu Hat Üzerinde Öne Çıkanlar',
    allSponsors: 'Kuşadası Fırsatları',
    sponsoredBadge: 'Sponsorlu',
    getThereWith: 'ile yaklaşık',
    qrTitle: 'Dolmuş & Otel QR Kodu',
    qrDesc: 'Yolcular uygulama indirmeden bu QR kodu okutup canlı hatları görebilir.',
    qrButton: 'QR Kart',
    close: 'Kapat',
    driverTitle: 'Şoför Rotasyon & Aralık Radarı',
    selectVehicle: 'Aracını Seç (140 Araçlık Filo)',
    todayRotation: 'Bugünkü Rotasyonun',
    tomorrowPreview: 'Yarınki Sıra',
    queueOrder: 'Sıra No',
    aheadVehicle: 'Öndeki Araç',
    behindVehicle: 'Arkadaki Araç',
    idealSpacing: 'İdeal Aralık',
    tooClose: 'Çok Yaklaştın • Yavaşla',
    tooFar: 'Aralık Açıldı • Hızlan',
    noVehicleNear: 'Bu yönde aktif araç yok',
    gpsConnected: 'Araç GPS Cihazı Bağlı (Standart Adaptör)',
    phoneGpsFallback: 'Telefon GPS Yedek Yayın',
    adminTitle: 'Kooperatif & Reklam Yönetim Paneli',
    totalRevenue: 'Aylık Sponsor Geliri',
    impressions: 'Gösterim',
    clicks: 'Tıklama',
    addSponsor: '+ Yeni Sponsor Ekle',
    announcementLabel: 'Canlı Yolcu Duyurusu',
    saveAnnouncement: 'Yayınla',
    clearAnnouncement: 'Temizle',
    liveFleet: 'Canlı Filo & GPS Adaptörü',
    simSpeed: 'Simülasyon Hızı',
    nextDepartures: 'Sıradaki Kalkış Saatleri',
    allSchedule: 'Tüm Gün Saatleri',
    hideSchedule: 'Saatleri Gizle',
    outboundDir: 'Gidiş',
    inboundDir: 'Dönüş',
    nextBadge: 'Sıradaki',
    noMoreToday: 'Bugünlük seferler tamamlandı • İlk sefer:',
  },
  en: {
    appTitle: 'Dulmuş yok mu Dulmuş ! lülülü',
    coopSubtitle: 'City Minibus Cooperative #26 • Live Tracker',
    tabRider: 'Rider Map',
    tabDriver: 'Driver View',
    tabAdmin: 'Co-op & Ads',
    searchPlaceholder: 'Where do you want to go? (Ladies Beach, Hospital, AVM...)',
    allLines: 'All Lines',
    linePrefix: 'Line',
    activeVehicles: 'live buses',
    fareFull: 'Standard',
    fareStudent: 'Student',
    firstLast: 'First / Last',
    everyMin: 'min freq',
    nextArrival: 'Nearest bus',
    min: 'min',
    featuredOnRoute: 'Featured Along This Route',
    allSponsors: 'Kuşadası Deals',
    sponsoredBadge: 'Sponsored',
    getThereWith: 'takes ~',
    qrTitle: 'Dolmuş & Hotel QR Card',
    qrDesc: 'Passengers & tourists scan this QR code for instant live tracking—no app install.',
    qrButton: 'QR Card',
    close: 'Close',
    driverTitle: 'Driver Rotation & Spacing Radar',
    selectVehicle: 'Select Vehicle (140-Bus Fleet)',
    todayRotation: "Today's Assigned Line",
    tomorrowPreview: 'Tomorrow',
    queueOrder: 'Slot',
    aheadVehicle: 'Bus Ahead',
    behindVehicle: 'Bus Behind',
    idealSpacing: 'Ideal Spacing',
    tooClose: 'Too Close • Ease Off',
    tooFar: 'Gap Widening • Catch Up',
    noVehicleNear: 'No active bus in this direction',
    gpsConnected: 'Vehicle GPS Connected (Standard Adapter)',
    phoneGpsFallback: 'Phone GPS Backup',
    adminTitle: 'Cooperative & Ad Revenue Panel',
    totalRevenue: 'Monthly Ad Revenue',
    impressions: 'Views',
    clicks: 'Clicks',
    addSponsor: '+ Add New Sponsor',
    announcementLabel: 'Live Rider Announcement',
    saveAnnouncement: 'Publish',
    clearAnnouncement: 'Clear',
    liveFleet: 'Live Fleet & GPS Adapter',
    simSpeed: 'Sim Speed',
    nextDepartures: 'Upcoming Departures',
    allSchedule: 'Full Timetable',
    hideSchedule: 'Hide Timetable',
    outboundDir: 'Outbound',
    inboundDir: 'Return',
    nextBadge: 'Next',
    noMoreToday: 'Service ended for today • First bus:',
  },
  de: {
    appTitle: 'Dulmuş yok mu Dulmuş ! lülülü',
    coopSubtitle: 'Stadt-Minibus-Genossenschaft Nr. 26 • Live',
    tabRider: 'Fahrgastkarte',
    tabDriver: 'Fahrer',
    tabAdmin: 'Vorstand & Werbung',
    searchPlaceholder: 'Wohin möchten Sie? (Ladies Beach, Krankenhaus, AVM...)',
    allLines: 'Alle Linien',
    linePrefix: 'Linie',
    activeVehicles: 'aktiv',
    fareFull: 'Normal',
    fareStudent: 'Student',
    firstLast: 'Erste / Letzte',
    everyMin: 'Min. Takt',
    nextArrival: 'Nächster Bus',
    min: 'Min.',
    featuredOnRoute: 'Tipps entlang dieser Linie',
    allSponsors: 'Kuşadası Angebote',
    sponsoredBadge: 'Gesponsert',
    getThereWith: 'ca.',
    qrTitle: 'Dolmuş & Hotel QR-Karte',
    qrDesc: 'Scannen für Live-Tracking ohne App-Installation.',
    qrButton: 'QR-Karte',
    close: 'Schließen',
    driverTitle: 'Fahrer-Rotation & Abstand',
    selectVehicle: 'Fahrzeug wählen',
    todayRotation: 'Heutige Linie',
    tomorrowPreview: 'Morgen',
    queueOrder: 'Reihe',
    aheadVehicle: 'Bus voraus',
    behindVehicle: 'Bus dahinter',
    idealSpacing: 'Idealer Abstand',
    tooClose: 'Zu nah • Langsamer',
    tooFar: 'Abstand groß • Aufholen',
    noVehicleNear: 'Kein aktiver Bus',
    gpsConnected: 'Fahrzeug-GPS verbunden',
    phoneGpsFallback: 'Handy-GPS Backup',
    adminTitle: 'Genossenschaft & Werbe-Panel',
    totalRevenue: 'Monatliche Werbeeinnahmen',
    impressions: 'Aufrufe',
    clicks: 'Klicks',
    addSponsor: '+ Neuer Sponsor',
    announcementLabel: 'Live-Fahrgastmeldung',
    saveAnnouncement: 'Veröffentlichen',
    clearAnnouncement: 'Löschen',
    liveFleet: 'Live-Flotte & GPS-Adapter',
    simSpeed: 'Tempo',
    nextDepartures: 'Nächste Abfahrten',
    allSchedule: 'Gesamtfahrplan',
    hideSchedule: 'Ausblenden',
    outboundDir: 'Hinfahrt',
    inboundDir: 'Rückfahrt',
    nextBadge: 'Nächster',
    noMoreToday: 'Heute beendet • Erste Abfahrt:',
  },
};
