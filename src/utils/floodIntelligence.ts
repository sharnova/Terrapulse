import {
  EmergencyAlert,
  NearbyFloodStatus,
  NearbyVillageDetection,
  RiverGauge,
  RiverTrend,
  RuralVillage,
  SeverityLevel,
  SmartRescuePriority,
} from '../types/disaster';

export function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Number((2 * R * Math.asin(Math.sqrt(h))).toFixed(1));
}

function makeHistory(base: number, current: number, rising: boolean): Array<{ hourLabel: string; levelMeters: number }> {
  const labels = ['-10h', '-8h', '-6h', '-4h', '-2h', '-1h', 'Now'];
  const start = rising ? Math.max(base - 1.1, current - 1.65) : current + 0.35;
  return labels.map((hourLabel, idx) => {
    const progress = idx / (labels.length - 1);
    const wave = idx === labels.length - 1 ? 0 : Math.sin(idx * 0.9) * 0.06;
    const val = start + (current - start) * progress + wave;
    return {
      hourLabel,
      levelMeters: Number(val.toFixed(2)),
    };
  });
}

const RIVER_GAUGE_PRESETS: Record<string, Omit<RiverGauge, 'historyHours'>> = {
  madhopur: {
    id: 'gauge-madhopur',
    riverName: 'Kosi River',
    stationName: 'Birpur-Madhopur Embankment Gauge #04',
    coords: [26.322, 86.786],
    currentLevelMeters: 74.75,
    baselineLevelMeters: 74.75,
    warningLevelMeters: 73.8,
    dangerLevelMeters: 74.4,
    dischargeCusecs: 248000,
    riseRateCmPerHour: 18,
    trend: 'Rapid Surge',
  },
  devprayag: {
    id: 'gauge-devprayag',
    riverName: 'Alaknanda & Bhagirathi Confluence',
    stationName: 'Devprayag Sangam Hydrological Post',
    coords: [30.145, 78.596],
    currentLevelMeters: 463.4,
    baselineLevelMeters: 463.4,
    warningLevelMeters: 462.6,
    dangerLevelMeters: 463.8,
    dischargeCusecs: 92400,
    riseRateCmPerHour: 11,
    trend: 'Rising',
  },
  gosaba: {
    id: 'gauge-gosaba',
    riverName: 'Bidyadhari Tidal Creek',
    stationName: 'Gosaba Jetty Surge Gauge',
    coords: [22.155, 88.796],
    currentLevelMeters: 6.25,
    baselineLevelMeters: 6.25,
    warningLevelMeters: 5.4,
    dangerLevelMeters: 5.9,
    dischargeCusecs: 164000,
    riseRateCmPerHour: 22,
    trend: 'Rapid Surge',
  },
  meppadi: {
    id: 'gauge-meppadi',
    riverName: 'Chaliyar Headwater Stream',
    stationName: 'Meppadi Bridge Gauge',
    coords: [11.556, 76.134],
    currentLevelMeters: 18.6,
    baselineLevelMeters: 18.6,
    warningLevelMeters: 17.8,
    dangerLevelMeters: 18.5,
    dischargeCusecs: 48200,
    riseRateCmPerHour: 14,
    trend: 'Rising',
  },
  cuddalore: {
    id: 'gauge-cuddalore',
    riverName: 'Thenpennai River',
    stationName: 'Ellis Choultry & Cuddalore Estuary Gauge',
    coords: [11.751, 79.776],
    currentLevelMeters: 5.45,
    baselineLevelMeters: 5.45,
    warningLevelMeters: 4.8,
    dangerLevelMeters: 5.2,
    dischargeCusecs: 112000,
    riseRateCmPerHour: 13,
    trend: 'Rising',
  },
  majuli: {
    id: 'gauge-majuli',
    riverName: 'Brahmaputra River',
    stationName: 'Kamalabari Ghat Telemetry Gauge',
    coords: [26.947, 94.164],
    currentLevelMeters: 85.95,
    baselineLevelMeters: 85.95,
    warningLevelMeters: 84.8,
    dangerLevelMeters: 85.6,
    dischargeCusecs: 615000,
    riseRateCmPerHour: 16,
    trend: 'Rapid Surge',
  },
  'kaveri-river': {
    id: 'gauge-kaveri',
    riverName: 'Cauvery River',
    stationName: 'Upper Anicut (Mukkombu) & Srirangam Gauge',
    coords: [10.862, 78.689],
    currentLevelMeters: 31.85,
    baselineLevelMeters: 31.85,
    warningLevelMeters: 30.9,
    dangerLevelMeters: 31.5,
    dischargeCusecs: 128000,
    riseRateCmPerHour: 20,
    trend: 'Rapid Surge',
  },
  'vaigai-madurai': {
    id: 'gauge-vaigai',
    riverName: 'Vaigai River',
    stationName: 'Kochadai-Arapalayam Causeway Gauge',
    coords: [9.934, 78.098],
    currentLevelMeters: 24.4,
    baselineLevelMeters: 24.4,
    warningLevelMeters: 23.6,
    dangerLevelMeters: 24.2,
    dischargeCusecs: 42500,
    riseRateCmPerHour: 15,
    trend: 'Rising',
  },
  'thamirabarani-tvl': {
    id: 'gauge-thamirabarani',
    riverName: 'Thamirabarani River',
    stationName: 'Kurukkuthurai & Papanasam Discharge Post',
    coords: [8.715, 77.728],
    currentLevelMeters: 16.95,
    baselineLevelMeters: 16.95,
    warningLevelMeters: 15.8,
    dangerLevelMeters: 16.5,
    dischargeCusecs: 68400,
    riseRateCmPerHour: 22,
    trend: 'Rapid Surge',
  },
  'adyar-chengalpattu': {
    id: 'gauge-adyar',
    riverName: 'Adyar River',
    stationName: 'Chembarambakkam Outflow & Manapakkam Gauge',
    coords: [13.015, 80.171],
    currentLevelMeters: 8.65,
    baselineLevelMeters: 8.65,
    warningLevelMeters: 7.8,
    dangerLevelMeters: 8.4,
    dischargeCusecs: 34200,
    riseRateCmPerHour: 17,
    trend: 'Rapid Surge',
  },
  'ganga-river': {
    id: 'gauge-ganga',
    riverName: 'Ganga River',
    stationName: 'Bhupatwala-Bhimgoda Gauge Station',
    coords: [29.939, 78.169],
    currentLevelMeters: 294.25,
    baselineLevelMeters: 294.25,
    warningLevelMeters: 293.4,
    dangerLevelMeters: 294.0,
    dischargeCusecs: 196000,
    riseRateCmPerHour: 15,
    trend: 'Rapid Surge',
  },
};

const NEARBY_VILLAGE_SEEDS: Record<
  string,
  Array<{ id: string; name: string; offset: [number, number]; elevationAboveBankMeters: number; population: number }>
> = {
  madhopur: [
    { id: 'nv-mad-1', name: 'Nirmali East Chaur', offset: [0.022, 0.028], elevationAboveBankMeters: 0.25, population: 1180 },
    { id: 'nv-mad-2', name: 'Supaul Bund Hamlet', offset: [-0.028, 0.035], elevationAboveBankMeters: 0.55, population: 890 },
    { id: 'nv-mad-3', name: 'Kisanpur Ferry Ward', offset: [0.036, -0.029], elevationAboveBankMeters: 0.95, population: 1340 },
    { id: 'nv-mad-4', name: 'Raghavpur High Mound', offset: [-0.044, -0.038], elevationAboveBankMeters: 1.85, population: 720 },
  ],
  devprayag: [
    { id: 'nv-dev-1', name: 'Kirtinagar Lower Terrace', offset: [0.018, 0.024], elevationAboveBankMeters: 0.55, population: 640 },
    { id: 'nv-dev-2', name: 'Bagwan Riverside Basti', offset: [-0.022, -0.019], elevationAboveBankMeters: 0.35, population: 480 },
    { id: 'nv-dev-3', name: 'Pauri Ridge Hamlet', offset: [0.039, -0.025], elevationAboveBankMeters: 2.1, population: 910 },
  ],
  gosaba: [
    { id: 'nv-gos-1', name: 'Rangabelia Creek Ward', offset: [0.024, 0.029], elevationAboveBankMeters: 0.15, population: 1450 },
    { id: 'nv-gos-2', name: 'Pakhipara Jetty Colony', offset: [-0.031, -0.021], elevationAboveBankMeters: 0.45, population: 1120 },
    { id: 'nv-gos-3', name: 'Satjelia Outer Embankment', offset: [0.019, -0.042], elevationAboveBankMeters: 0.85, population: 960 },
    { id: 'nv-gos-4', name: 'Bali Island High Mound', offset: [-0.048, 0.036], elevationAboveBankMeters: 1.65, population: 780 },
  ],
  meppadi: [
    { id: 'nv-mep-1', name: 'Chooralmala Lower Slope', offset: [-0.024, -0.022], elevationAboveBankMeters: 0.25, population: 870 },
    { id: 'nv-mep-2', name: 'Mundakkai River Bend', offset: [0.021, 0.026], elevationAboveBankMeters: 0.5, population: 690 },
    { id: 'nv-mep-3', name: 'Kalpetta Bypass Ridge', offset: [0.041, -0.018], elevationAboveBankMeters: 1.9, population: 1150 },
  ],
  cuddalore: [
    { id: 'nv-cud-1', name: 'Sothikuppam Fishing Village', offset: [-0.023, 0.016], elevationAboveBankMeters: 0.2, population: 1620 },
    { id: 'nv-cud-2', name: 'Singarathope Canal Lane', offset: [0.019, -0.024], elevationAboveBankMeters: 0.45, population: 1290 },
    { id: 'nv-cud-3', name: 'Semmandalam High Ward', offset: [0.037, -0.032], elevationAboveBankMeters: 1.75, population: 1410 },
  ],
  majuli: [
    { id: 'nv-maj-1', name: 'Salmora Pottery Char', offset: [-0.025, 0.031], elevationAboveBankMeters: 0.2, population: 1320 },
    { id: 'nv-maj-2', name: 'Dakhinpat Satra Ward', offset: [0.029, -0.024], elevationAboveBankMeters: 0.55, population: 980 },
    { id: 'nv-maj-3', name: 'Auniati Raised Colony', offset: [-0.036, -0.038], elevationAboveBankMeters: 1.4, population: 1090 },
  ],
  'kaveri-river': [
    { id: 'nv-kav-1', name: 'Mekkudi Riverside Village', offset: [0.019, -0.026], elevationAboveBankMeters: 0.2, population: 1240 },
    { id: 'nv-kav-2', name: 'Melur Kaveri Bank Hamlet', offset: [-0.021, 0.028], elevationAboveBankMeters: 0.45, population: 960 },
    { id: 'nv-kav-3', name: 'Uttamarseeli Delta Ward', offset: [0.034, 0.024], elevationAboveBankMeters: 0.9, population: 1080 },
    { id: 'nv-kav-4', name: 'Samayapuram Elevated Tract', offset: [0.052, -0.014], elevationAboveBankMeters: 1.95, population: 1520 },
  ],
  'vaigai-madurai': [
    { id: 'nv-vai-1', name: 'Thiruvedagam Riverbank Village', offset: [0.022, -0.087], elevationAboveBankMeters: 0.25, population: 1310 },
    { id: 'nv-vai-2', name: 'Kochadai Causeway Ward', offset: [-0.005, -0.017], elevationAboveBankMeters: 0.4, population: 1680 },
    { id: 'nv-vai-3', name: 'Melakkal Lowland Hamlet', offset: [0.031, -0.063], elevationAboveBankMeters: 0.7, population: 890 },
    { id: 'nv-vai-4', name: 'Silaiman High Ground Ward', offset: [-0.04, 0.067], elevationAboveBankMeters: 1.95, population: 1490 },
  ],
  'thamirabarani-tvl': [
    { id: 'nv-tvl-1', name: 'Kurukkuthurai Riverside Ward', offset: [-0.006, -0.009], elevationAboveBankMeters: 0.15, population: 1480 },
    { id: 'nv-tvl-2', name: 'Melapalayam Lower Bank', offset: [-0.014, -0.018], elevationAboveBankMeters: 0.38, population: 1740 },
    { id: 'nv-tvl-3', name: 'Srivaikuntam Barrage Hamlet', offset: [-0.087, 0.177], elevationAboveBankMeters: 0.68, population: 1520 },
    { id: 'nv-tvl-4', name: 'Cheranmahadevi Upper Ridge', offset: [-0.032, -0.166], elevationAboveBankMeters: 2.05, population: 1360 },
  ],
  'adyar-chengalpattu': [
    { id: 'nv-ady-1', name: 'Mudichur Floodplain Village', offset: [-0.016, -0.006], elevationAboveBankMeters: 0.18, population: 2180 },
    { id: 'nv-ady-2', name: 'Varadharajapuram Colony', offset: [0.0, -0.01], elevationAboveBankMeters: 0.32, population: 1840 },
    { id: 'nv-ady-3', name: 'Manapakkam River Bend Ward', offset: [0.09, 0.1], elevationAboveBankMeters: 0.62, population: 1960 },
    { id: 'nv-ady-4', name: 'Guindy High Elevation Ward', offset: [0.08, 0.143], elevationAboveBankMeters: 2.2, population: 1620 },
  ],
  'ganga-river': [
    { id: 'nv-gan-1', name: 'Kankhal Riverbank Ward', offset: [-0.022, -0.016], elevationAboveBankMeters: 0.25, population: 1390 },
    { id: 'nv-gan-2', name: 'Chilla Canal Village', offset: [0.021, 0.029], elevationAboveBankMeters: 0.55, population: 840 },
    { id: 'nv-gan-3', name: 'Jwalapur High Ground', offset: [-0.038, -0.035], elevationAboveBankMeters: 1.8, population: 1640 },
  ],
};

export function evaluateNearbyFloodStatus(
  elevationAboveBankMeters: number,
  gauge: RiverGauge
): NearbyFloodStatus {
  const surgeAboveWarning = gauge.currentLevelMeters - gauge.warningLevelMeters;
  const dangerExcess = gauge.currentLevelMeters - gauge.dangerLevelMeters;

  if (dangerExcess >= 0 && elevationAboveBankMeters <= 0.45 + dangerExcess * 0.6) {
    return 'Inundated';
  }
  if (surgeAboveWarning >= 0.2 && elevationAboveBankMeters <= 0.75 + Math.max(0, dangerExcess) * 0.7) {
    return 'Cut Off';
  }
  if (surgeAboveWarning >= -0.25 && elevationAboveBankMeters <= 1.25 + Math.max(0, surgeAboveWarning) * 0.4) {
    return 'Watch';
  }
  return 'Safe';
}

export function getRiverGaugeForVillage(village: RuralVillage): RiverGauge {
  if (village.riverGauge) return village.riverGauge;
  const preset = RIVER_GAUGE_PRESETS[village.id];
  if (preset) {
    return {
      ...preset,
      historyHours: makeHistory(
        preset.warningLevelMeters - 0.5,
        preset.currentLevelMeters,
        preset.trend === 'Rapid Surge' || preset.trend === 'Rising'
      ),
    };
  }

  const warning = Number((village.peakHazardDepthMeters + 10).toFixed(2));
  const danger = Number((warning + 0.6).toFixed(2));
  const current = Number((warning + 0.35).toFixed(2));
  return {
    id: `gauge-${village.id}`,
    riverName: village.nearRiverLabel || `${village.name} Basin Stream`,
    stationName: `${village.name} Telemetry Post`,
    coords: village.coords,
    currentLevelMeters: current,
    baselineLevelMeters: current,
    warningLevelMeters: warning,
    dangerLevelMeters: danger,
    dischargeCusecs: 85000,
    riseRateCmPerHour: 12,
    trend: 'Rising',
    historyHours: makeHistory(warning - 0.4, current, true),
  };
}

export function getNearbyVillagesForSector(
  village: RuralVillage,
  allVillages: RuralVillage[],
  gauge: RiverGauge
): NearbyVillageDetection[] {
  if (village.nearbyVillages && village.nearbyVillages.length > 0) {
    return village.nearbyVillages.map((nv) => ({
      ...nv,
      floodStatus: evaluateNearbyFloodStatus(nv.elevationAboveBankMeters, gauge),
    }));
  }

  const seeds = NEARBY_VILLAGE_SEEDS[village.id] || [
    { id: `nv-${village.id}-1`, name: `${village.name} Lower Bank`, offset: [0.02, 0.02], elevationAboveBankMeters: 0.3, population: 950 },
    { id: `nv-${village.id}-2`, name: `${village.name} East Hamlet`, offset: [-0.025, 0.022], elevationAboveBankMeters: 0.7, population: 780 },
    { id: `nv-${village.id}-3`, name: `${village.name} Ridge Colony`, offset: [0.036, -0.024], elevationAboveBankMeters: 1.7, population: 1040 },
  ];

  const detected: NearbyVillageDetection[] = seeds.map((s) => {
    const coords: [number, number] = [
      Number((village.coords[0] + s.offset[0]).toFixed(4)),
      Number((village.coords[1] + s.offset[1]).toFixed(4)),
    ];
    return {
      id: s.id,
      name: s.name,
      distanceKm: haversineKm(village.coords, coords),
      elevationAboveBankMeters: s.elevationAboveBankMeters,
      population: s.population,
      floodStatus: evaluateNearbyFloodStatus(s.elevationAboveBankMeters, gauge),
      coords,
    };
  });

  // Also detect any other configured sector within 35 km (for example Kaveri / nearby deltas)
  allVillages.forEach((other) => {
    if (other.id === village.id) return;
    const dist = haversineKm(village.coords, other.coords);
    if (dist <= 35) {
      detected.push({
        id: `nv-link-${other.id}`,
        name: other.name,
        distanceKm: dist,
        elevationAboveBankMeters: other.severity === 'Critical' ? 0.35 : 0.85,
        population: other.affectedPopulation,
        floodStatus: other.severity === 'Critical' ? 'Inundated' : 'Watch',
        coords: other.coords,
        linkedVillageId: other.id,
      });
    }
  });

  return detected.sort((a, b) => a.distanceKm - b.distanceKm);
}

export function getRiverAlertTier(gauge: RiverGauge): 'Danger' | 'Warning' | 'Normal' {
  if (gauge.currentLevelMeters >= gauge.dangerLevelMeters) return 'Danger';
  if (gauge.currentLevelMeters >= gauge.warningLevelMeters) return 'Warning';
  return 'Normal';
}

export function computeUpdatedGauge(gauge: RiverGauge, nextLevelMeters: number): RiverGauge {
  const clamped = Number(
    Math.max(gauge.warningLevelMeters - 1.5, Math.min(gauge.dangerLevelMeters + 2.2, nextLevelMeters)).toFixed(2)
  );
  const delta = clamped - gauge.currentLevelMeters;
  let trend: RiverTrend = gauge.trend;
  let riseRate = gauge.riseRateCmPerHour;

  if (delta >= 0.25) {
    trend = 'Rapid Surge';
    riseRate = Math.min(45, Math.max(18, Math.round(gauge.riseRateCmPerHour + delta * 20)));
  } else if (delta > 0.03) {
    trend = 'Rising';
    riseRate = Math.max(8, Math.round(delta * 25));
  } else if (delta < -0.05) {
    trend = 'Receding';
    riseRate = Math.max(-25, Math.round(delta * 25));
  } else {
    trend = clamped >= gauge.dangerLevelMeters ? 'Rising' : 'Steady';
  }

  const ratio = clamped / Math.max(1, gauge.baselineLevelMeters);
  const dischargeCusecs = Math.max(12000, Math.round(gauge.dischargeCusecs * (0.75 + ratio * 0.25 + (delta > 0 ? delta * 0.18 : 0))));
  const updatedHistory = [
    ...gauge.historyHours.slice(0, -1),
    { hourLabel: 'Now', levelMeters: clamped },
  ];

  return {
    ...gauge,
    currentLevelMeters: clamped,
    dischargeCusecs,
    riseRateCmPerHour: riseRate,
    trend,
    historyHours: updatedHistory,
  };
}

export function buildAutomaticFloodAlert(
  village: RuralVillage,
  gauge: RiverGauge,
  nearbyVillages: NearbyVillageDetection[]
): EmergencyAlert | null {
  const tier = getRiverAlertTier(gauge);
  if (tier === 'Normal') return null;

  const affectedNearby = nearbyVillages.filter(
    (nv) => nv.floodStatus === 'Inundated' || nv.floodStatus === 'Cut Off'
  );
  const nearbyNames = affectedNearby.slice(0, 3).map((nv) => nv.name).join(', ');
  const severity: SeverityLevel = tier === 'Danger' ? 'Critical' : 'High';

  return {
    id: `auto-al-${Date.now()}`,
    title:
      tier === 'Danger'
        ? `AUTO-ALERT: ${gauge.riverName} crossed Danger Mark (${gauge.currentLevelMeters.toFixed(2)}m)`
        : `AUTO-ALERT: ${gauge.riverName} exceeded Warning Mark (${gauge.currentLevelMeters.toFixed(2)}m)`,
    zoneName: affectedNearby.length > 0 ? `${village.name} & ${affectedNearby.length} nearby villages` : village.name,
    severity,
    timestamp: 'Auto-triggered now',
    message:
      tier === 'Danger'
        ? `Gauge ${gauge.stationName} is +${(gauge.currentLevelMeters - gauge.dangerLevelMeters).toFixed(2)}m above danger (${gauge.riseRateCmPerHour > 0 ? `+${gauge.riseRateCmPerHour}` : gauge.riseRateCmPerHour} cm/hr). ${affectedNearby.length} nearby village(s) flagged (${nearbyNames || 'low-lying wards'}). Immediate boat evacuation advised.`
        : `River discharge at ${gauge.dischargeCusecs.toLocaleString()} cusecs. Monitoring ${affectedNearby.length} nearby village(s) for bank overtopping.`,
    acknowledged: false,
    autoGenerated: true,
  };
}

export function computeSmartRescuePriorities(
  village: RuralVillage,
  gauge: RiverGauge,
  nearbyVillages: NearbyVillageDetection[]
): SmartRescuePriority[] {
  const dangerExcess = Math.max(0, gauge.currentLevelMeters - gauge.warningLevelMeters);
  const defaultTeam =
    village.rescueTeams.find((t) => t.status === 'Standby') ||
    village.rescueTeams[0] || {
      id: 'team-default',
      name: 'District Rapid Response Boat Squad',
    };
  const bestRoute =
    village.safeRoutes.find((r) => r.status === 'Clear' || r.status === 'Boat Corridor')?.name ||
    'Elevated Evacuation Corridor';

  const zoneTargets: SmartRescuePriority[] = village.riskZones.map((zone) => {
    const strandedWeight = Math.min(35, Math.round((zone.strandedCount / 750) * 35));
    const riverSurgeWeight = Math.min(
      25,
      Math.round((zone.riskLevel === 'Critical' ? 16 : 10) + dangerExcess * 8)
    );
    const vulnerabilityWeight = Math.min(20, Math.round((zone.vulnerableCount / 220) * 20));
    const accessPenaltyWeight =
      zone.accessStatus === 'Blocked'
        ? 20
        : zone.accessStatus === 'Boat Only' || zone.accessStatus === 'Air Evacuation'
          ? 16
          : 7;

    const totalScore = Math.min(
      99,
      Math.max(32, strandedWeight + riverSurgeWeight + vulnerabilityWeight + accessPenaltyWeight)
    );

    const assignedTeam =
      village.rescueTeams.find((t) => t.assignedZoneId === zone.id) || defaultTeam;

    return {
      id: `srp-${zone.id}`,
      rank: 1,
      targetName: zone.name,
      targetType: 'Risk Zone',
      zoneId: zone.id,
      coords: zone.center,
      priorityScore: totalScore,
      urgency: totalScore >= 78 ? 'Critical' : totalScore >= 58 ? 'High' : 'Moderate',
      strandedCount: zone.strandedCount,
      vulnerableCount: zone.vulnerableCount,
      riverExposureLabel: `${zone.hazardMetricLabel} · ${gauge.riverName}`,
      accessStatus: zone.accessStatus,
      recommendedTeamId: assignedTeam.id,
      recommendedTeamName: assignedTeam.name,
      evacuationRoute: bestRoute,
      scoreBreakdown: {
        strandedWeight,
        riverSurgeWeight,
        vulnerabilityWeight,
        accessPenaltyWeight,
      },
    };
  });

  const nearbyTargets: SmartRescuePriority[] = nearbyVillages
    .filter((nv) => nv.floodStatus !== 'Safe')
    .map((nv) => {
      const estStranded = Math.round(
        nv.population * (nv.floodStatus === 'Inundated' ? 0.32 : nv.floodStatus === 'Cut Off' ? 0.22 : 0.09)
      );
      const estVulnerable = Math.round(estStranded * 0.28);
      const strandedWeight = Math.min(35, Math.round((estStranded / 700) * 35));
      const riverSurgeWeight = Math.min(
        25,
        Math.round(
          (nv.floodStatus === 'Inundated' ? 19 : nv.floodStatus === 'Cut Off' ? 14 : 8) +
            dangerExcess * 5
        )
      );
      const vulnerabilityWeight = Math.min(20, Math.round((estVulnerable / 200) * 20));
      const accessPenaltyWeight =
        nv.floodStatus === 'Cut Off' ? 19 : nv.floodStatus === 'Inundated' ? 17 : 8;

      const totalScore = Math.min(
        98,
        Math.max(28, strandedWeight + riverSurgeWeight + vulnerabilityWeight + accessPenaltyWeight)
      );

      return {
        id: `srp-${nv.id}`,
        rank: 1,
        targetName: `${nv.name} (${nv.distanceKm} km)`,
        targetType: 'Nearby Village',
        coords: nv.coords,
        priorityScore: totalScore,
        urgency: totalScore >= 75 ? 'Critical' : totalScore >= 55 ? 'High' : 'Moderate',
        strandedCount: estStranded,
        vulnerableCount: estVulnerable,
        riverExposureLabel: `${nv.floodStatus} · +${nv.elevationAboveBankMeters}m bank elev.`,
        accessStatus: nv.floodStatus === 'Cut Off' ? 'Boat Only' : nv.floodStatus,
        recommendedTeamId: defaultTeam.id,
        recommendedTeamName: defaultTeam.name,
        evacuationRoute: bestRoute,
        scoreBreakdown: {
          strandedWeight,
          riverSurgeWeight,
          vulnerabilityWeight,
          accessPenaltyWeight,
        },
      };
    });

  return [...zoneTargets, ...nearbyTargets]
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));
}
