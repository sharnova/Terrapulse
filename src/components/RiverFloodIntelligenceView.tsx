import React, { useMemo, useState } from 'react';
import {
  Waves,
  Radar,
  BellRing,
  ShieldAlert,
  TrendingUp,
  TrendingDown,
  MapPin,
  Check,
  RotateCcw,
  ArrowUpRight,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  AppLanguage,
  LiveHydroWeatherResponse,
  NearbyVillageDetection,
  RiverGauge,
  RuralVillage,
  SmartRescuePriority,
} from '../types/disaster';
import {
  computeSmartRescuePriorities,
  getNearbyVillagesForSector,
  getRiverAlertTier,
  getRiverGaugeForVillage,
} from '../utils/floodIntelligence';
import { DisasterMap, MapFocusTarget } from './DisasterMap';
import { StatusBadge } from './StatusBadge';
import { TamilNaduRiverMonitorPanel } from './TamilNaduRiverMonitorPanel';
import {
  TamilNaduNearbyVillage,
  TamilNaduRiverId,
  TamilNaduRiverProfile,
} from '../data/tamilNaduRivers';

interface RiverFloodIntelligenceViewProps {
  villages: RuralVillage[];
  village: RuralVillage;
  language?: AppLanguage;
  liveHydroWeather?: LiveHydroWeatherResponse | null;
  isLoadingLiveFeed?: boolean;
  onRefreshLiveFeed?: () => void;
  selectedTnVillageId?: string | null;
  onSelectTnVillage?: (nv: TamilNaduNearbyVillage, riverId: TamilNaduRiverId) => void;
  onSelectVillage: (villageId: string) => void;
  onAdjustRiverLevel: (villageId: string, nextLevelMeters: number, forceAutoAlert?: boolean) => void;
  onToggleAutoAlert: (villageId: string) => void;
  onAcknowledgeAlert: (villageId: string, alertId: string) => void;
  onDispatchToZone: (zoneId: string) => void;
  onDispatchPriorityTarget: (villageId: string, target: SmartRescuePriority) => void;
  onOpenAiRescueTab: () => void;
  tnRiverProfiles: TamilNaduRiverProfile[];
  selectedTnDistrict: string;
  selectedTnRiverId: TamilNaduRiverId;
  onSelectTnDistrict: (district: string) => void;
  onSelectTnRiver: (riverId: TamilNaduRiverId) => void;
  onAdjustTnRiverLevel: (riverId: TamilNaduRiverId, nextLevelMeters: number) => void;
}

export const RiverFloodIntelligenceView: React.FC<RiverFloodIntelligenceViewProps> = ({
  villages,
  village,
  language = 'en',
  liveHydroWeather = null,
  isLoadingLiveFeed = false,
  onRefreshLiveFeed,
  selectedTnVillageId,
  onSelectTnVillage,
  onSelectVillage,
  onAdjustRiverLevel,
  onToggleAutoAlert,
  onAcknowledgeAlert,
  onDispatchToZone,
  onDispatchPriorityTarget,
  onOpenAiRescueTab,
  tnRiverProfiles,
  selectedTnDistrict,
  selectedTnRiverId,
  onSelectTnDistrict,
  onSelectTnRiver,
  onAdjustTnRiverLevel,
}) => {
  const [radiusKm, setRadiusKm] = useState<number>(10);
  const [localFocusTarget, setLocalFocusTarget] = useState<MapFocusTarget | null>(null);

  const activeTnRiver = useMemo(
    () => tnRiverProfiles.find((r) => r.id === selectedTnRiverId) || tnRiverProfiles[0],
    [tnRiverProfiles, selectedTnRiverId]
  );

  const gauge: RiverGauge = useMemo(() => getRiverGaugeForVillage(village), [village]);
  const allNearby: NearbyVillageDetection[] = useMemo(
    () => getNearbyVillagesForSector(village, villages, gauge),
    [village, villages, gauge]
  );

  const filteredNearby = useMemo(
    () => allNearby.filter((nv) => nv.distanceKm <= radiusKm),
    [allNearby, radiusKm]
  );

  const priorities = useMemo(
    () => computeSmartRescuePriorities(village, gauge, allNearby),
    [village, gauge, allNearby]
  );

  const alertTier = getRiverAlertTier(gauge);
  const autoArmed = village.autoFloodAlertEnabled ?? true;

  const minSlider = Number((gauge.warningLevelMeters - 1.2).toFixed(2));
  const maxSlider = Number((gauge.dangerLevelMeters + 1.8).toFixed(2));

  // Build SVG coordinates for 12-hour hydrograph
  const chartData = useMemo(() => {
    const levels = [
      ...gauge.historyHours.map((h) => h.levelMeters),
      gauge.warningLevelMeters,
      gauge.dangerLevelMeters,
    ];
    const minVal = Math.min(...levels) - 0.3;
    const maxVal = Math.max(...levels) + 0.3;
    const span = Math.max(0.5, maxVal - minVal);
    const width = 520;
    const height = 148;
    const padX = 16;
    const padY = 16;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const toY = (val: number) => padY + innerH - ((val - minVal) / span) * innerH;
    const pts = gauge.historyHours.map((h, i) => {
      const x = padX + (i / Math.max(1, gauge.historyHours.length - 1)) * innerW;
      const y = toY(h.levelMeters);
      return { x, y, ...h };
    });

    return {
      width,
      height,
      pts,
      polyline: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
      warningY: toY(gauge.warningLevelMeters),
      dangerY: toY(gauge.dangerLevelMeters),
    };
  }, [gauge]);

  const inundatedCount = allNearby.filter((n) => n.floodStatus === 'Inundated').length;
  const cutOffCount = allNearby.filter((n) => n.floodStatus === 'Cut Off').length;

  const focusMapOn = (coords: [number, number], label: string) => {
    setLocalFocusTarget({ coords, zoom: 15, label, key: Date.now() });
  };

  return (
    <div className="space-y-6">
      {/* Tamil Nadu District & 5-River Basin Monitor (Cauvery, Vaigai, Thamirabarani, Adyar, Thenpennai) */}
      <TamilNaduRiverMonitorPanel
        profiles={tnRiverProfiles}
        selectedDistrict={selectedTnDistrict}
        selectedRiverId={selectedTnRiverId}
        selectedTnVillageId={selectedTnVillageId}
        language={language}
        liveHydroWeather={liveHydroWeather}
        isLoadingLiveFeed={isLoadingLiveFeed}
        onRefreshLiveFeed={onRefreshLiveFeed}
        onSelectDistrict={(dist) => {
          onSelectTnDistrict(dist);
          const match = tnRiverProfiles.find(
            (r) =>
              r.primaryDistricts.includes(dist) ||
              r.nearbyVillages.some((nv) => nv.district === dist)
          );
          if (match) {
            setLocalFocusTarget({ coords: match.coords, zoom: 12, label: match.name, key: Date.now() });
          }
        }}
        onSelectRiver={(rid) => {
          onSelectTnRiver(rid);
          const target = tnRiverProfiles.find((r) => r.id === rid);
          if (target) {
            setLocalFocusTarget({ coords: target.coords, zoom: 12, label: target.name, key: Date.now() });
          }
        }}
        onSelectTnVillage={(nv, rid) => {
          if (onSelectTnVillage) onSelectTnVillage(nv, rid);
          setLocalFocusTarget({ coords: nv.coords, zoom: 14, label: nv.name, key: Date.now() });
        }}
        onAdjustTnRiverLevel={onAdjustTnRiverLevel}
        onLocateCoords={focusMapOn}
      />

      {/* Header & Top Smart River Monitoring Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Waves className="w-5 h-5 text-blue-600 dark:text-cyan-400 shrink-0" />
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Smart River Level Monitoring & Flood Intelligence — {village.name}
              </h2>
              <StatusBadge
                label={
                  alertTier === 'Danger'
                    ? 'Above Danger Mark'
                    : alertTier === 'Warning'
                      ? 'Warning Threshold'
                      : 'Normal Flow'
                }
                tone={
                  alertTier === 'Danger'
                    ? 'Critical'
                    : alertTier === 'Warning'
                      ? 'High'
                      : 'Clear'
                }
              />
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {gauge.stationName} · {gauge.riverName} · Automatic nearby village detection, threshold alerts, live flood extent mapping & smart rescue ranking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleAutoAlert(village.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer whitespace-nowrap ${
                autoArmed
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              Auto-Flood Alerts: {autoArmed ? 'Armed' : 'Paused'}
            </button>
            <button
              type="button"
              onClick={() => onAdjustRiverLevel(village.id, gauge.currentLevelMeters, true)}
              className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 dark:tp-accent-btn rounded-md hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              Run Threshold Check
            </button>
          </div>
        </div>

        {/* 4-Column River Telemetry Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-4 sm:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Current River Level</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
              {gauge.currentLevelMeters.toFixed(2)} m
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
              Warn {gauge.warningLevelMeters.toFixed(2)}m · Danger {gauge.dangerLevelMeters.toFixed(2)}m
            </div>
          </div>

          <div className="p-4 sm:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Discharge & Rise Rate</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
              {gauge.dischargeCusecs.toLocaleString()}
            </div>
            <div className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300 font-mono-tabular">
              {gauge.riseRateCmPerHour >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              cusecs · {gauge.riseRateCmPerHour >= 0 ? `+${gauge.riseRateCmPerHour}` : gauge.riseRateCmPerHour} cm/hr ({gauge.trend})
            </div>
          </div>

          <div className="p-4 sm:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Nearby Villages Detected</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
              {allNearby.length} Villages
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
              {inundatedCount} inundated · {cutOffCount} cut off
            </div>
          </div>

          <div className="p-4 sm:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Top Rescue Priority Score</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
              {priorities[0]?.priorityScore ?? 0}/100
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 truncate">
              {priorities[0]?.targetName || 'All sectors clear'}
            </div>
          </div>
        </div>
      </section>

      {/* River Hydrograph + Interactive Surge Simulator & Nearby Village Detection */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: River Hydrograph & Live Level Simulator */}
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-slate-600 dark:text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                12-Hour River Hydrograph & Surge Simulator
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
              {gauge.riverName}
            </span>
          </div>

          <div className="p-5 space-y-4">
            <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-md p-3">
              <svg
                viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                className="w-full h-36 overflow-visible"
                role="img"
                aria-label={`Hydrograph for ${gauge.riverName}`}
              >
                {/* Danger Line */}
                <line
                  x1={16}
                  y1={chartData.dangerY}
                  x2={chartData.width - 16}
                  y2={chartData.dangerY}
                  stroke="#ef4444"
                  strokeWidth={1.5}
                  strokeDasharray="5 4"
                />
                <text
                  x={chartData.width - 18}
                  y={chartData.dangerY - 4}
                  textAnchor="end"
                  className="fill-red-600 dark:fill-red-400 text-[10px] font-semibold"
                >
                  Danger {gauge.dangerLevelMeters.toFixed(2)}m
                </text>

                {/* Warning Line */}
                <line
                  x1={16}
                  y1={chartData.warningY}
                  x2={chartData.width - 16}
                  y2={chartData.warningY}
                  stroke="#f59e0b"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                />
                <text
                  x={chartData.width - 18}
                  y={chartData.warningY + 11}
                  textAnchor="end"
                  className="fill-amber-700 dark:fill-amber-400 text-[10px] font-semibold"
                >
                  Warning {gauge.warningLevelMeters.toFixed(2)}m
                </text>

                {/* River Level Polyline */}
                <polyline
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={chartData.polyline}
                />

                {/* Points & Hour Labels */}
                {chartData.pts.map((pt, i) => (
                  <g key={pt.hourLabel}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={i === chartData.pts.length - 1 ? 4.5 : 3}
                      fill={
                        i === chartData.pts.length - 1 && alertTier === 'Danger'
                          ? '#ef4444'
                          : '#06b6d4'
                      }
                      stroke="#0f172a"
                      strokeWidth={1.5}
                    />
                    <text
                      x={pt.x}
                      y={chartData.height - 1}
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 text-[10px]"
                    >
                      {pt.hourLabel}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* Interactive Water Level Controls */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="river-level-slider" className="font-medium text-slate-700 dark:text-slate-300">
                  Simulate River Water Level Change
                </label>
                <span className="font-semibold text-slate-900 dark:text-slate-100 font-mono-tabular">
                  {gauge.currentLevelMeters.toFixed(2)} m
                </span>
              </div>

              <input
                id="river-level-slider"
                type="range"
                min={minSlider}
                max={maxSlider}
                step={0.05}
                value={gauge.currentLevelMeters}
                onChange={(e) => onAdjustRiverLevel(village.id, Number(e.target.value))}
                className="w-full accent-cyan-500 cursor-pointer"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onAdjustRiverLevel(village.id, gauge.currentLevelMeters + 0.35)
                    }
                    className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700 cursor-pointer"
                  >
                    +0.35m Flash Surge
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onAdjustRiverLevel(village.id, gauge.currentLevelMeters - 0.35)
                    }
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    -0.35m Recede
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onAdjustRiverLevel(village.id, gauge.baselineLevelMeters)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Live Reading
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Nearby Village Detection */}
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Radar className="w-4 h-4 text-slate-600 dark:text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Nearby Village Detection
              </h3>
            </div>

            <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs">
              {[5, 10, 20].map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setRadiusKm(km)}
                  className={`px-2.5 py-0.5 rounded font-mono-tabular cursor-pointer ${
                    radiusKm === km
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {km} km
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredNearby.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No neighboring villages detected within {radiusKm} km. Increase detection radius above.
              </div>
            ) : (
              filteredNearby.map((nv) => (
                <div
                  key={nv.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{nv.name}</span>
                      <StatusBadge
                        label={nv.floodStatus}
                        tone={
                          nv.floodStatus === 'Inundated'
                            ? 'Critical'
                            : nv.floodStatus === 'Cut Off'
                              ? 'High'
                              : nv.floodStatus === 'Watch'
                                ? 'Water'
                                : 'Clear'
                        }
                      />
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
                      {nv.distanceKm} km from center · +{nv.elevationAboveBankMeters}m bank elev. ·{' '}
                      {nv.population.toLocaleString()} residents
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => focusMapOn(nv.coords, nv.name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Locate
                    </button>
                    {nv.linkedVillageId && (
                      <button
                        type="button"
                        onClick={() => onSelectVillage(nv.linkedVillageId!)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 dark:tp-accent-btn rounded hover:bg-slate-800 cursor-pointer"
                      >
                        Switch
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Live Flood-Affected Area Map */}
      <DisasterMap
        villages={villages}
        selectedVillage={village}
        onSelectVillage={onSelectVillage}
        focusTarget={localFocusTarget}
        onDispatchToZone={onDispatchToZone}
        riverGauge={gauge}
        nearbyVillages={allNearby}
        tnRiverProfile={activeTnRiver}
        tnRiverProfiles={tnRiverProfiles}
        onSelectTnRiver={onSelectTnRiver}
        onSelectTnVillage={(nv, rid) => {
          if (onSelectTnVillage) onSelectTnVillage(nv, rid);
        }}
        language={language}
        heightClass="h-[460px] sm:h-[520px]"
      />

      {/* Smart Rescue Prioritisation + Automatic Flood Alerts Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Smart Rescue Prioritisation */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-slate-700 dark:text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Smart Rescue Prioritisation Queue
              </h3>
            </div>
            <button
              type="button"
              onClick={onOpenAiRescueTab}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-cyan-400 hover:text-blue-700 dark:hover:text-cyan-300 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Open Gemini AI Rescue Planner
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {priorities.map((item) => (
              <div
                key={item.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center justify-center w-6 h-6 text-xs font-bold rounded bg-slate-900 dark:bg-slate-800 text-white border border-slate-700 font-mono-tabular">
                      #{item.rank}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {item.targetName}
                    </span>
                    <StatusBadge label={`Score ${item.priorityScore}/100`} tone={item.urgency} />
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
                    {item.strandedCount.toLocaleString()} stranded · {item.vulnerableCount} vulnerable ·{' '}
                    {item.riverExposureLabel}
                  </div>

                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                    Breakdown: Stranded +{item.scoreBreakdown.strandedWeight} · Surge +{item.scoreBreakdown.riverSurgeWeight} · Access +{item.scoreBreakdown.accessPenaltyWeight} · Vulnerable +{item.scoreBreakdown.vulnerabilityWeight} · Unit: {item.recommendedTeamName}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => focusMapOn(item.coords, item.targetName)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Map
                  </button>
                  <button
                    type="button"
                    onClick={() => onDispatchPriorityTarget(village.id, item)}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 dark:tp-accent-btn rounded hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    Dispatch Priority Unit
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Automatic Flood Alerts Feed */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-red-600 dark:text-red-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Automatic & Threshold Flood Alerts
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
              {village.alerts.filter((a) => !a.acknowledged).length} active
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[440px] overflow-y-auto">
            {village.alerts.map((alert) => (
              <div key={alert.id} className="p-4 flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={alert.severity} tone={alert.severity} />
                    {alert.autoGenerated && <StatusBadge label="AUTO-ALERT" tone="Water" />}
                    <span className="text-xs text-slate-400 dark:text-slate-500">{alert.timestamp}</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {language === 'ta' && alert.tamilTitle ? alert.tamilTitle : alert.title}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {language === 'ta' && alert.tamilMessage ? alert.tamilMessage : alert.message}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Scope: {alert.zoneName}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onAcknowledgeAlert(village.id, alert.id)}
                  disabled={alert.acknowledged}
                  className={`p-1.5 rounded border shrink-0 cursor-pointer ${
                    alert.acknowledged
                      ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
                      : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                  aria-label="Acknowledge flood alert"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
