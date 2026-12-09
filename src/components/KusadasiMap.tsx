import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { KUSADASI_CENTER, KUSADASI_ROUTES } from '../data/kusadasiRoutes';
import { Language, LiveVehicle, Sponsor } from '../types';

interface KusadasiMapProps {
  vehicles: LiveVehicle[];
  selectedLineId: string | null;
  sponsors: Sponsor[];
  language: Language;
  focusedSponsor: Sponsor | null;
  onSelectLine: (lineId: string) => void;
  onSelectSponsor: (sponsor: Sponsor) => void;
}

export const KusadasiMap: React.FC<KusadasiMapProps> = ({
  vehicles,
  selectedLineId,
  sponsors,
  language,
  focusedSponsor,
  onSelectLine,
  onSelectSponsor,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const routesLayerRef = useRef<L.LayerGroup | null>(null);
  const vehiclesLayerRef = useRef<L.LayerGroup | null>(null);
  const sponsorsLayerRef = useRef<L.LayerGroup | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [KUSADASI_CENTER.lat, KUSADASI_CENTER.lng],
      zoom: 13,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    routesLayerRef.current = L.layerGroup().addTo(map);
    sponsorsLayerRef.current = L.layerGroup().addTo(map);
    vehiclesLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Draw routes and stops
  useEffect(() => {
    const map = mapRef.current;
    const layer = routesLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const visibleRoutes = selectedLineId
      ? KUSADASI_ROUTES.filter((r) => r.id === selectedLineId)
      : KUSADASI_ROUTES;

    const boundsPoints: L.LatLngExpression[] = [];

    visibleRoutes.forEach((route) => {
      const latlngs = route.polyline.map((p) => [p.lat, p.lng] as [number, number]);
      latlngs.forEach((pt) => boundsPoints.push(pt));

      const poly = L.polyline(latlngs, {
        color: route.color,
        weight: selectedLineId ? 6 : 3.5,
        opacity: selectedLineId ? 0.9 : 0.65,
      });

      poly.on('click', () => onSelectLine(route.id));
      poly.addTo(layer);

      if (selectedLineId) {
        route.stops.forEach((stop) => {
          L.circleMarker([stop.lat, stop.lng], {
            radius: 6,
            color: route.color,
            fillColor: '#ffffff',
            fillOpacity: 1,
            weight: 2.5,
          })
            .bindPopup(
              `<strong>${stop.name}</strong><br/><span style="color:#475569">${route.name[language]}</span>`
            )
            .addTo(layer);
        });
      }
    });

    if (selectedLineId && boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [50, 50], maxZoom: 15 });
    }
  }, [selectedLineId, language, onSelectLine]);

  // Draw active sponsor pins
  useEffect(() => {
    const layer = sponsorsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const activeSponsors = sponsors.filter(
      (s) => s.active && (!selectedLineId || s.lineIds.includes(selectedLineId))
    );

    activeSponsors.forEach((sponsor) => {
      const icon = L.divIcon({
        className: '',
        html: `<div class="sponsor-pin" title="${sponsor.name}">★</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([sponsor.lat, sponsor.lng], { icon });
      const lineBadges = sponsor.lineIds.map((id) => `Hat ${id}`).join(', ');
      marker.bindPopup(
        `<div style="min-width:170px">
          <div style="font-size:10px;font-weight:800;color:#d97706;text-transform:uppercase">Sponsorlu • ${lineBadges}</div>
          <div style="font-weight:800;font-size:13px;margin:2px 0">${sponsor.name}</div>
          <div style="font-size:11px;color:#475569">${sponsor.offer[language]}</div>
        </div>`
      );
      marker.on('click', () => onSelectSponsor(sponsor));
      marker.addTo(layer);
    });
  }, [sponsors, selectedLineId, language, onSelectSponsor]);

  // Pan to focused sponsor
  useEffect(() => {
    if (focusedSponsor && mapRef.current) {
      mapRef.current.setView([focusedSponsor.lat, focusedSponsor.lng], 15, { animate: true });
    }
  }, [focusedSponsor]);

  // Update live moving vehicles
  useEffect(() => {
    const layer = vehiclesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const visibleVehicles = selectedLineId
      ? vehicles.filter((v) => v.lineId === selectedLineId)
      : vehicles;

    visibleVehicles.forEach((v) => {
      const route = KUSADASI_ROUTES.find((r) => r.id === v.lineId);
      const color = route?.color ?? '#0f4c81';

      const icon = L.divIcon({
        className: '',
        html: `<div class="dolmus-marker" style="background:${color}">${v.lineId}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });

      L.marker([v.lat, v.lng], { icon })
        .bindPopup(
          `<div style="min-width:155px">
            <div style="font-weight:800;font-size:13px">Hat ${v.lineId} • ${v.plate}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px">Sonraki durak: <strong>${v.nextStopName}</strong></div>
            <div style="font-size:11px;color:#0284c7;font-weight:700;margin-top:2px">~${v.etaMinutes} dk • ${v.speedKmh} km/s</div>
          </div>`
        )
        .addTo(layer);
    });
  }, [vehicles, selectedLineId]);

  return <div ref={mapContainerRef} className="map-wrapper" />;
};
