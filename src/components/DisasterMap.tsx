import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Layers,
  LocateFixed,
  Globe2,
  ShieldAlert,
  Navigation,
  HeartPulse,
  Users,
  Radio,
  Waves,
  Radar,
} from 'lucide-react';
import {
  AppLanguage,
  NearbyVillageDetection,
  RiverGauge,
  RuralVillage,
} from '../types/disaster';
import {
  TamilNaduNearbyVillage,
  TamilNaduRiverId,
  TamilNaduRiverProfile,
} from '../data/tamilNaduRivers';
import {
  getNearbyVillagesForSector,
  getRiverAlertTier,
  getRiverGaugeForVillage,
  haversineKm,
} from '../utils/floodIntelligence';

export interface MapFocusTarget {
  coords: [number, number];
  zoom?: number;
  label?: string;
  key: number;
}

interface DisasterMapProps {
  villages: RuralVillage[];
  selectedVillage: RuralVillage;
  onSelectVillage: (villageId: string) => void;
  focusTarget: MapFocusTarget | null;
  onDispatchToZone?: (zoneId: string) => void;
  riverGauge?: RiverGauge;
  nearbyVillages?: NearbyVillageDetection[];
  tnRiverProfile?: TamilNaduRiverProfile;
  tnRiverProfiles?: TamilNaduRiverProfile[];
  onSelectTnRiver?: (riverId: TamilNaduRiverId) => void;
  onSelectTnVillage?: (nv: TamilNaduNearbyVillage, riverId: TamilNaduRiverId) => void;
  language?: AppLanguage;
  heightClass?: string;
}

type BaseLayerMode = 'satellite' | 'terrain' | 'street';

export const DisasterMap: React.FC<DisasterMapProps> = ({
  villages,
  selectedVillage,
  onSelectVillage,
  focusTarget,
  onDispatchToZone,
  riverGauge,
  nearbyVillages,
  tnRiverProfile,
  tnRiverProfiles,
  onSelectTnRiver,
  onSelectTnVillage,
  language = 'en',
  heightClass = 'h-[420px] sm:h-[520px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);

  const [baseMode, setBaseMode] = useState<BaseLayerMode>('satellite');
  const [showZones, setShowZones] = useState(true);
  const [showFloodExtent, setShowFloodExtent] = useState(true);
  const [showNearbyVillages, setShowNearbyVillages] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);
  const [showFacilities, setShowFacilities] = useState(true);
  const [showTeams, setShowTeams] = useState(true);
  const [showSos, setShowSos] = useState(true);
  const [regionalOverview, setRegionalOverview] = useState(false);
  const [tnOverview, setTnOverview] = useState(false);

  const activeGauge = riverGauge || getRiverGaugeForVillage(selectedVillage);
  const activeNearby =
    nearbyVillages || getNearbyVillagesForSector(selectedVillage, villages, activeGauge);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: selectedVillage.coords,
      zoom: 13,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    const overlayGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    overlayGroupRef.current = overlayGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      overlayGroupRef.current = null;
      baseLayerRef.current = null;
    };
  }, []);

  // Switch tile layer based on baseMode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
    }

    let url =
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
    let attribution = 'Imagery &copy; Esri';

    if (baseMode === 'terrain') {
      url = 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';
      attribution = 'Map data &copy; OpenStreetMap, SRTM | OpenTopoMap';
    } else if (baseMode === 'street') {
      url = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
      attribution = '&copy; OpenStreetMap contributors';
    }

    const layer = L.tileLayer(url, {
      maxZoom: 18,
      attribution,
    }).addTo(map);

    baseLayerRef.current = layer;
  }, [baseMode]);

  // Fly to selected village when selection changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    setRegionalOverview(false);
    setTnOverview(false);
    map.flyTo(selectedVillage.coords, 13, { duration: 0.9 });
  }, [selectedVillage.id]);

  // Fly to explicit focus target when triggered from panels
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    setRegionalOverview(false);
    setTnOverview(false);
    map.flyTo(focusTarget.coords, focusTarget.zoom ?? 14, { duration: 0.7 });
  }, [focusTarget]);

  // Render GIS overlays for selected village and regional markers
  useEffect(() => {
    const map = mapRef.current;
    const group = overlayGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // 1. Other rural regions overview markers (clickable to switch village)
    villages.forEach((v) => {
      if (v.id === selectedVillage.id) return;
      const dotColor = v.severity === 'Critical' ? '#dc2626' : '#d97706';
      const icon = L.divIcon({
        className: 'resq-custom-icon',
        html: `<div style="display:flex;align-items:center;gap:6px;background:rgba(15,23,42,0.92);color:#fff;padding:4px 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.22);font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.3);cursor:pointer;">
          <span style="width:8px;height:8px;border-radius:2px;background:${dotColor};display:inline-block;"></span>
          ${v.name}
        </div>`,
        iconSize: [130, 26],
        iconAnchor: [65, 13],
      });

      const marker = L.marker(v.coords, { icon });
      marker.on('click', () => onSelectVillage(v.id));
      marker.addTo(group);
    });

    // 2. Highlight selected village perimeter & focal marker
    const perimeterColor = selectedVillage.severity === 'Critical' ? '#ef4444' : '#f59e0b';
    L.circle(selectedVillage.coords, {
      radius: selectedVillage.perimeterRadiusMeters,
      color: perimeterColor,
      weight: 2,
      dashArray: '8 6',
      fillColor: perimeterColor,
      fillOpacity: 0.08,
    })
      .bindPopup(
        `<div class="text-xs">
          <div class="font-semibold text-slate-900">${selectedVillage.name} Perimeter</div>
          <div class="text-slate-600 mt-1">${selectedVillage.region} · ${selectedVillage.disasterType}</div>
          <div class="text-slate-700 mt-1 font-medium">${selectedVillage.affectedPopulation.toLocaleString()} affected · ${selectedVillage.strandedPopulation.toLocaleString()} stranded</div>
        </div>`
      )
      .addTo(group);

    const villageCenterIcon = L.divIcon({
      className: 'resq-custom-icon',
      html: `<div style="position:relative;display:flex;flex-direction:column;align-items:center;">
        <div class="village-focus-ring" style="position:absolute;top:-6px;width:28px;height:28px;border-radius:9999px;border:2px solid #fbbf24;"></div>
        <div style="width:16px;height:16px;border-radius:9999px;background:#0f172a;border:3px solid #fbbf24;box-shadow:0 2px 8px rgba(0,0,0,0.5);"></div>
        <div style="margin-top:4px;background:#0f172a;color:#f8fafc;padding:2px 8px;border-radius:4px;border:1px solid #fbbf24;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 10px rgba(0,0,0,0.35);">
          Selected: ${selectedVillage.name}
        </div>
      </div>`,
      iconSize: [160, 44],
      iconAnchor: [80, 8],
    });
    L.marker(selectedVillage.coords, { icon: villageCenterIcon, zIndexOffset: 500 }).addTo(group);

    // 3. Affected / High-Risk Zones
    if (showZones) {
      selectedVillage.riskZones.forEach((zone) => {
        const isCritical = zone.riskLevel === 'Critical';
        const color = isCritical ? '#dc2626' : '#d97706';
        const polygon = L.polygon(zone.polygon, {
          color,
          weight: 2,
          fillColor: color,
          fillOpacity: isCritical ? 0.34 : 0.24,
        });

        const popupEl = document.createElement('div');
        popupEl.className = 'text-xs space-y-1.5';
        popupEl.innerHTML = `
          <div class="font-semibold text-slate-900">${zone.name}</div>
          <div class="text-slate-600">${zone.riskLevel} Risk · ${zone.hazardMetricLabel}</div>
          <div class="text-slate-700">${zone.strandedCount.toLocaleString()} stranded · ${zone.vulnerableCount} vulnerable</div>
          <div class="text-slate-500">Access: ${zone.accessStatus}</div>
        `;

        if (onDispatchToZone) {
          const btn = document.createElement('button');
          btn.textContent = 'Assign Nearest Rescue Unit';
          btn.className =
            'mt-1 w-full px-2.5 py-1.5 bg-slate-900 text-white rounded text-xs font-medium hover:bg-slate-800 cursor-pointer';
          btn.onclick = () => {
            onDispatchToZone(zone.id);
            map.closePopup();
          };
          popupEl.appendChild(btn);
        }

        polygon.bindPopup(popupEl).addTo(group);
      });
    }

    // 4. Safe Routes & Blocked Roads
    if (showRoutes) {
      selectedVillage.safeRoutes.forEach((route) => {
        const color =
          route.status === 'Clear'
            ? '#16a34a'
            : route.status === 'Boat Corridor'
              ? '#2563eb'
              : '#dc2626';
        const dashArray = route.status === 'Blocked' ? '6 6' : route.status === 'Boat Corridor' ? '10 5' : undefined;

        L.polyline(route.path, {
          color,
          weight: 4,
          opacity: 0.9,
          dashArray,
        })
          .bindPopup(
            `<div class="text-xs space-y-1">
              <div class="font-semibold text-slate-900">${route.name}</div>
              <div class="text-slate-700">Status: <strong>${route.status}</strong> · ${route.distanceKm} km${route.etaMinutes ? ` · ${route.etaMinutes} min ETA` : ''}</div>
              <div class="text-slate-600">${route.notes}</div>
            </div>`
          )
          .addTo(group);
      });
    }

    // 5. Hospitals, Shelters & Helipads
    if (showFacilities) {
      selectedVillage.facilities.forEach((fac) => {
        const bg =
          fac.type === 'Hospital' ? '#dc2626' : fac.type === 'Relief Shelter' ? '#16a34a' : '#2563eb';
        const symbol = fac.type === 'Hospital' ? 'H' : fac.type === 'Relief Shelter' ? 'S' : 'P';
        const icon = L.divIcon({
          className: 'resq-custom-icon',
          html: `<div style="display:flex;align-items:center;gap:4px;background:#ffffff;color:#0f172a;padding:3px 7px;border-radius:5px;border:2px solid ${bg};font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 3px 8px rgba(15,23,42,0.28);">
            <span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:3px;background:${bg};color:#fff;font-size:10px;font-weight:700;">${symbol}</span>
            ${fac.name.split(' ').slice(0, 2).join(' ')}
          </div>`,
          iconSize: [130, 24],
          iconAnchor: [65, 12],
        });

        L.marker(fac.coords, { icon })
          .bindPopup(
            `<div class="text-xs space-y-1">
              <div class="font-semibold text-slate-900">${fac.name}</div>
              <div class="text-slate-600">${fac.type} · ${fac.distanceKm} km away</div>
              <div class="text-slate-700">Occupancy: ${fac.capacityUsed}/${fac.capacityTotal} · ${fac.routeStatus}</div>
              <div class="text-slate-500">Contact: ${fac.phone}</div>
            </div>`
          )
          .addTo(group);
      });
    }

    // 6. Active Rescue Teams
    if (showTeams) {
      selectedVillage.rescueTeams.forEach((team) => {
        const ringColor =
          team.status === 'Active On-Site' ? '#0ea5e9' : team.status === 'En Route' ? '#f59e0b' : '#64748b';
        const icon = L.divIcon({
          className: 'resq-custom-icon',
          html: `<div style="display:flex;align-items:center;gap:5px;background:#0f172a;color:#f8fafc;padding:3px 8px;border-radius:5px;border:1.5px solid ${ringColor};font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.35);">
            <span style="width:7px;height:7px;border-radius:9999px;background:${ringColor};display:inline-block;"></span>
            ${team.name}
          </div>`,
          iconSize: [145, 24],
          iconAnchor: [72, 12],
        });

        L.marker(team.coords, { icon, zIndexOffset: 400 })
          .bindPopup(
            `<div class="text-xs space-y-1">
              <div class="font-semibold text-slate-900">${team.name}</div>
              <div class="text-slate-600">${team.unitType} · ${team.crewSize} personnel</div>
              <div class="text-slate-700">Status: <strong>${team.status}</strong></div>
              <div class="text-slate-600">Assigned: ${team.assignedZoneName}</div>
              <div class="text-slate-500">Gear: ${team.equipment}</div>
            </div>`
          )
          .addTo(group);
      });
    }

    // 7. Household SOS Distress Beacons
    if (showSos) {
      selectedVillage.sosRequests.forEach((sos) => {
        const badgeBg =
          sos.status === 'Pending'
            ? '#dc2626'
            : sos.status === 'Dispatched'
              ? '#d97706'
              : '#16a34a';
        const icon = L.divIcon({
          className: 'resq-custom-icon',
          html: `<div style="display:flex;align-items:center;gap:4px;background:${badgeBg};color:#ffffff;padding:2px 7px;border-radius:4px;border:1.5px solid #ffffff;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 3px 8px rgba(0,0,0,0.4);">
            SOS · ${sos.peopleCount}
          </div>`,
          iconSize: [74, 22],
          iconAnchor: [37, 11],
        });

        L.marker(sos.coords, { icon, zIndexOffset: 450 })
          .bindPopup(
            `<div class="text-xs space-y-1">
              <div class="font-semibold text-slate-900">SOS: ${sos.callerName}</div>
              <div class="text-slate-600">${sos.wardName} · ${sos.peopleCount} stranded</div>
              <div class="text-slate-700">${sos.medicalPriority}</div>
              <div class="text-slate-500">Status: <strong>${sos.status}</strong> · ${sos.phone}</div>
            </div>`
          )
          .addTo(group);
      });
    }

    // 8. Live Flood-Affected Extent & River Gauge Station
    if (showFloodExtent) {
      const tier = getRiverAlertTier(activeGauge);
      const excess = Math.max(0, activeGauge.currentLevelMeters - activeGauge.warningLevelMeters);
      const floodRadius = Math.round(selectedVillage.perimeterRadiusMeters * (0.52 + Math.min(0.45, excess * 0.25)));
      const floodColor = tier === 'Danger' ? '#2563eb' : tier === 'Warning' ? '#0284c7' : '#38bdf8';

      L.circle(activeGauge.coords, {
        radius: floodRadius,
        color: floodColor,
        weight: 1.5,
        fillColor: floodColor,
        fillOpacity: tier === 'Danger' ? 0.24 : 0.16,
      })
        .bindPopup(
          `<div class="text-xs space-y-1">
            <div class="font-semibold text-slate-900">Live Flood-Affected Extent</div>
            <div class="text-slate-700">${activeGauge.riverName}: <strong>${activeGauge.currentLevelMeters.toFixed(2)}m</strong> (${tier})</div>
            <div class="text-slate-600">Affected Footprint: ~${selectedVillage.floodedAreaKm2} km² · Peak ${selectedVillage.peakHazardDepthMeters}m</div>
          </div>`
        )
        .addTo(group);

      const gaugeColor = tier === 'Danger' ? '#dc2626' : tier === 'Warning' ? '#d97706' : '#0284c7';
      const gaugeIcon = L.divIcon({
        className: 'resq-custom-icon',
        html: `<div style="display:flex;align-items:center;gap:5px;background:#0f172a;color:#f8fafc;padding:3px 8px;border-radius:4px;border:1.5px solid ${gaugeColor};font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.4);">
          <span style="width:8px;height:8px;border-radius:2px;background:${gaugeColor};display:inline-block;"></span>
          ${activeGauge.riverName.split(' ')[0]} ${activeGauge.currentLevelMeters.toFixed(2)}m
        </div>`,
        iconSize: [140, 24],
        iconAnchor: [70, 12],
      });

      L.marker(activeGauge.coords, { icon: gaugeIcon, zIndexOffset: 480 })
        .bindPopup(
          `<div class="text-xs space-y-1">
            <div class="font-semibold text-slate-900">${activeGauge.stationName}</div>
            <div class="text-slate-700">Current Level: <strong>${activeGauge.currentLevelMeters.toFixed(2)}m</strong> (${tier})</div>
            <div class="text-slate-600">Warning: ${activeGauge.warningLevelMeters.toFixed(2)}m · Danger: ${activeGauge.dangerLevelMeters.toFixed(2)}m</div>
            <div class="text-slate-500">Discharge: ${activeGauge.dischargeCusecs.toLocaleString()} cusecs · Trend: ${activeGauge.trend}</div>
          </div>`
        )
        .addTo(group);
    }

    // 9. Nearby Detected Villages Layer
    if (showNearbyVillages) {
      activeNearby.forEach((nv) => {
        const badgeColor =
          nv.floodStatus === 'Inundated'
            ? '#dc2626'
            : nv.floodStatus === 'Cut Off'
              ? '#d97706'
              : nv.floodStatus === 'Watch'
                ? '#0284c7'
                : '#16a34a';

        L.circle(nv.coords, {
          radius: nv.floodStatus === 'Inundated' ? 680 : nv.floodStatus === 'Cut Off' ? 540 : 400,
          color: badgeColor,
          weight: 1.5,
          dashArray: '4 4',
          fillColor: badgeColor,
          fillOpacity: nv.floodStatus === 'Safe' ? 0.08 : 0.2,
        }).addTo(group);

        const icon = L.divIcon({
          className: 'resq-custom-icon',
          html: `<div style="display:flex;align-items:center;gap:5px;background:#ffffff;color:#0f172a;padding:2px 7px;border-radius:4px;border:1.5px solid ${badgeColor};font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.28);">
            <span style="width:7px;height:7px;border-radius:2px;background:${badgeColor};display:inline-block;"></span>
            ${nv.name.split(' ').slice(0, 2).join(' ')} · ${nv.floodStatus}
          </div>`,
          iconSize: [148, 22],
          iconAnchor: [74, 11],
        });

        const marker = L.marker(nv.coords, { icon, zIndexOffset: 360 });
        marker.bindPopup(
          `<div class="text-xs space-y-1">
            <div class="font-semibold text-slate-900">${nv.name}</div>
            <div class="text-slate-700">Status: <strong>${nv.floodStatus}</strong> · ${nv.distanceKm} km away</div>
            <div class="text-slate-600">Population: ${nv.population.toLocaleString()} · Bank Elev: +${nv.elevationAboveBankMeters}m</div>
          </div>`
        );
        marker.addTo(group);
      });
    }

    // 10. All 5 Tamil Nadu River Basin Courses + Gauges + Active Village Markers
    if (tnRiverProfiles && tnRiverProfiles.length > 0) {
      tnRiverProfiles.forEach((river) => {
        const isActiveRiver = river.id === tnRiverProfile?.id;
        const rTier = getRiverAlertTier(river.gauge);
        const courseColor = isActiveRiver
          ? '#38bdf8'
          : rTier === 'Danger'
            ? '#ef4444'
            : '#0284c7';

        const riverLine = L.polyline(river.riverCourse, {
          color: courseColor,
          weight: isActiveRiver ? 5 : 3,
          opacity: isActiveRiver ? 0.95 : 0.72,
        }).bindPopup(
          `<div class="text-xs space-y-1">
            <div class="font-semibold text-slate-900">${river.name} River (${river.primaryDistricts.join(', ')})</div>
            <div class="text-slate-700">Gauge (Demo): <strong>${river.gauge.currentLevelMeters.toFixed(2)}m</strong> (${rTier})</div>
            <div class="text-slate-600">${river.nearbyVillages.length} monitored villages nearby</div>
          </div>`
        );

        riverLine.on('click', () => {
          if (onSelectTnRiver) onSelectTnRiver(river.id);
        });
        riverLine.addTo(group);

        if (!isActiveRiver && showFloodExtent) {
          const rColor =
            rTier === 'Danger' ? '#dc2626' : rTier === 'Warning' ? '#d97706' : '#0284c7';
          const stationIcon = L.divIcon({
            className: 'resq-custom-icon',
            html: `<div style="display:flex;align-items:center;gap:4px;background:rgba(15,23,42,0.88);color:#f8fafc;padding:2px 7px;border-radius:4px;border:1px solid ${rColor};font-size:10px;font-weight:700;white-space:nowrap;cursor:pointer;">
              <span style="width:6px;height:6px;border-radius:2px;background:${rColor};display:inline-block;"></span>
              ${river.name} ${river.gauge.currentLevelMeters.toFixed(2)}m
            </div>`,
            iconSize: [122, 20],
            iconAnchor: [61, 10],
          });
          const stationMarker = L.marker(river.gauge.coords, { icon: stationIcon, zIndexOffset: 340 });
          stationMarker.on('click', () => {
            if (onSelectTnRiver) onSelectTnRiver(river.id);
          });
          stationMarker.addTo(group);
        }
      });
    }

    if (tnRiverProfile) {
      const tnGauge = tnRiverProfile.gauge;
      const tnTier = getRiverAlertTier(tnGauge);
      const isOverlappingSector = haversineKm(tnGauge.coords, activeGauge.coords) < 2.0;

      if (showFloodExtent && !isOverlappingSector) {
        const tnExcess = Math.max(0, tnGauge.currentLevelMeters - tnGauge.warningLevelMeters);
        const tnRadius = Math.round(1800 + Math.min(1800, tnExcess * 750));
        const tnFloodColor =
          tnTier === 'Danger' ? '#2563eb' : tnTier === 'Warning' ? '#0284c7' : '#38bdf8';

        L.circle(tnGauge.coords, {
          radius: tnRadius,
          color: tnFloodColor,
          weight: 1.5,
          fillColor: tnFloodColor,
          fillOpacity: tnTier === 'Danger' ? 0.24 : 0.16,
        }).addTo(group);

        const tnGaugeColor =
          tnTier === 'Danger' ? '#dc2626' : tnTier === 'Warning' ? '#d97706' : '#0284c7';
        const tnIcon = L.divIcon({
          className: 'resq-custom-icon',
          html: `<div style="display:flex;align-items:center;gap:5px;background:#0f172a;color:#f8fafc;padding:3px 8px;border-radius:4px;border:1.5px solid ${tnGaugeColor};font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.4);">
            <span style="width:8px;height:8px;border-radius:2px;background:${tnGaugeColor};display:inline-block;"></span>
            ${tnRiverProfile.name} ${tnGauge.currentLevelMeters.toFixed(2)}m
          </div>`,
          iconSize: [148, 24],
          iconAnchor: [74, 12],
        });

        L.marker(tnGauge.coords, { icon: tnIcon, zIndexOffset: 490 })
          .bindPopup(
            `<div class="text-xs space-y-1">
              <div class="font-semibold text-slate-900">${tnGauge.stationName}</div>
              <div class="text-slate-700">${tnRiverProfile.name} River: <strong>${tnGauge.currentLevelMeters.toFixed(2)}m</strong> (${tnTier})</div>
              <div class="text-slate-600">24h Rainfall: ${tnRiverProfile.rainfall.last24hMm}mm (${tnRiverProfile.rainfall.imdAlertLevel})</div>
            </div>`
          )
          .addTo(group);
      }

      if (showNearbyVillages) {
        tnRiverProfile.nearbyVillages.forEach((nv) => {
          const badgeColor =
            nv.floodStatus === 'Inundated'
              ? '#dc2626'
              : nv.floodStatus === 'Cut Off'
                ? '#d97706'
                : nv.floodStatus === 'Watch'
                  ? '#0284c7'
                  : '#16a34a';

          L.circle(nv.coords, {
            radius: nv.floodStatus === 'Inundated' ? 680 : nv.floodStatus === 'Cut Off' ? 540 : 400,
            color: badgeColor,
            weight: 1.5,
            dashArray: '4 4',
            fillColor: badgeColor,
            fillOpacity: nv.floodStatus === 'Safe' ? 0.08 : 0.2,
          }).addTo(group);

          const icon = L.divIcon({
            className: 'resq-custom-icon',
            html: `<div style="display:flex;align-items:center;gap:5px;background:#ffffff;color:#0f172a;padding:2px 7px;border-radius:4px;border:1.5px solid ${badgeColor};font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.28);cursor:pointer;">
              <span style="width:7px;height:7px;border-radius:2px;background:${badgeColor};display:inline-block;"></span>
              ${nv.name.split(' ').slice(0, 2).join(' ')} · ${nv.floodRiskLabel}
            </div>`,
            iconSize: [164, 22],
            iconAnchor: [82, 11],
          });

          const marker = L.marker(nv.coords, { icon, zIndexOffset: 375 }).bindPopup(
            `<div class="text-xs space-y-1">
              <div class="font-semibold text-slate-900">${nv.name} (${nv.district} Dist.)</div>
              <div class="text-slate-700">Flood Risk: <strong>${nv.floodRiskLabel}</strong> · ${nv.distanceKm} km from ${tnRiverProfile.name}</div>
              <div class="text-slate-600">Water Depth: ${nv.estimatedWaterDepthM.toFixed(1)}m · ${nv.affectedHouseholds} homes affected</div>
              <div class="text-slate-500">Shelter: ${nv.nearestShelter}</div>
            </div>`
          );

          marker.on('click', () => {
            if (onSelectTnVillage) {
              onSelectTnVillage(nv, tnRiverProfile.id);
            }
          });
          marker.addTo(group);
        });
      }
    }
  }, [
    villages,
    selectedVillage,
    activeGauge,
    activeNearby,
    tnRiverProfile,
    tnRiverProfiles,
    showZones,
    showFloodExtent,
    showNearbyVillages,
    showRoutes,
    showFacilities,
    showTeams,
    showSos,
    onSelectVillage,
    onDispatchToZone,
    onSelectTnRiver,
    onSelectTnVillage,
  ]);

  const handleToggleTamilNaduOverview = () => {
    const map = mapRef.current;
    if (!map) return;
    if (!tnOverview) {
      const points =
        tnRiverProfiles && tnRiverProfiles.length > 0
          ? tnRiverProfiles.flatMap((r) => [r.coords, ...r.riverCourse])
          : [[8.5, 77.3] as [number, number], [13.1, 80.3] as [number, number]];
      const bounds = L.latLngBounds(points);
      map.flyToBounds(bounds, { padding: [40, 40], duration: 0.9 });
      setTnOverview(true);
      setRegionalOverview(false);
    } else {
      map.flyTo(selectedVillage.coords, 13, { duration: 0.9 });
      setTnOverview(false);
    }
  };

  const handleToggleOverview = () => {
    const map = mapRef.current;
    if (!map) return;
    if (!regionalOverview) {
      const bounds = L.latLngBounds(villages.map((v) => v.coords));
      map.flyToBounds(bounds, { padding: [50, 50], duration: 0.9 });
      setRegionalOverview(true);
      setTnOverview(false);
    } else {
      map.flyTo(selectedVillage.coords, 13, { duration: 0.9 });
      setRegionalOverview(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden tp-card-3d">
      {/* Map Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            Live Tactical GIS — {selectedVillage.name}
          </span>
          <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            {selectedVillage.coords[0].toFixed(3)}°N, {selectedVillage.coords[1].toFixed(3)}°E
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Base Map Mode Switcher */}
          <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700">
            {(['satellite', 'terrain', 'street'] as BaseLayerMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setBaseMode(mode)}
                className={`px-2.5 py-1 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  baseMode === mode
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleToggleTamilNaduOverview}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tnOverview
                ? 'tp-accent-btn border-transparent font-semibold'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            <Waves className="w-3.5 h-3.5" />
            {tnOverview
              ? language === 'ta'
                ? 'கிராமத்திற்கு திரும்பு'
                : 'Focus Sector'
              : language === 'ta'
                ? 'தமிழ்நாடு ஆறுகள்'
                : 'Tamil Nadu Basin'}
          </button>

          <button
            type="button"
            onClick={handleToggleOverview}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {regionalOverview ? <LocateFixed className="w-3.5 h-3.5" /> : <Globe2 className="w-3.5 h-3.5" />}
            {regionalOverview
              ? language === 'ta'
                ? 'தேர்ந்தெடுத்த கிராமம்'
                : 'Focus Selected Village'
              : language === 'ta'
                ? 'அனைத்து பகுதிகள்'
                : 'All Rural Regions'}
          </button>
        </div>
      </div>

      {/* Overlay Layer Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowZones((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showZones
                ? 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800/80 text-red-700 dark:text-red-300'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Hazard Zones
          </button>

          <button
            type="button"
            onClick={() => setShowRoutes((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showRoutes
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            Safe & Blocked Routes
          </button>

          <button
            type="button"
            onClick={() => setShowFacilities((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showFacilities
                ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800/80 text-blue-700 dark:text-blue-300'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <HeartPulse className="w-3.5 h-3.5" />
            Hospitals & Shelters
          </button>

          <button
            type="button"
            onClick={() => setShowTeams((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showTeams
                ? 'bg-slate-900 dark:bg-slate-700 border-slate-900 dark:border-slate-600 text-white'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Rescue Teams
          </button>

          <button
            type="button"
            onClick={() => setShowFloodExtent((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showFloodExtent
                ? 'bg-sky-50 dark:bg-cyan-950/60 border-sky-300 dark:border-cyan-800/80 text-sky-800 dark:text-cyan-300'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <Waves className="w-3.5 h-3.5" />
            Live Flood Extent
          </button>

          <button
            type="button"
            onClick={() => setShowNearbyVillages((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showNearbyVillages
                ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/80 text-amber-800 dark:text-amber-300'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <Radar className="w-3.5 h-3.5" />
            Nearby Villages ({activeNearby.length})
          </button>

          <button
            type="button"
            onClick={() => setShowSos((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showSos
                ? 'bg-red-600 border-red-600 text-white'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            SOS Beacons
          </button>
        </div>

        {/* Clean Unboxed Legend */}
        <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
            Critical / Inundated
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 inline-block" />
            Flood Extent
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
            Clear Route
          </span>
        </div>
      </div>

      {/* Map Viewport */}
      <div className={`relative w-full ${heightClass}`}>
        <div ref={containerRef} className="w-full h-full z-0" />
      </div>
    </div>
  );
};
