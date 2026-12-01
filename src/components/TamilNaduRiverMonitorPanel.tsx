import React, { useMemo } from 'react';
import {
  Waves,
  CloudRain,
  MapPin,
  Radar,
  TrendingUp,
  TrendingDown,
  RotateCcw,
  Home,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import {
  TAMIL_NADU_DISTRICTS,
  TamilNaduNearbyVillage,
  TamilNaduRiverId,
  TamilNaduRiverProfile,
} from '../data/tamilNaduRivers';
import { AppLanguage, LiveHydroWeatherResponse } from '../types/disaster';
import { getRiverAlertTier } from '../utils/floodIntelligence';
import { translateRiskLabel, UI_TEXT } from '../utils/i18n';
import { StatusBadge } from './StatusBadge';

interface TamilNaduRiverMonitorPanelProps {
  profiles: TamilNaduRiverProfile[];
  selectedDistrict: string;
  selectedRiverId: TamilNaduRiverId;
  selectedTnVillageId?: string | null;
  language?: AppLanguage;
  liveHydroWeather?: LiveHydroWeatherResponse | null;
  isLoadingLiveFeed?: boolean;
  onRefreshLiveFeed?: () => void;
  onSelectDistrict: (district: string) => void;
  onSelectRiver: (riverId: TamilNaduRiverId) => void;
  onSelectTnVillage?: (nv: TamilNaduNearbyVillage, riverId: TamilNaduRiverId) => void;
  onAdjustTnRiverLevel: (riverId: TamilNaduRiverId, nextLevelMeters: number) => void;
  onLocateCoords: (coords: [number, number], label: string) => void;
}

export const TamilNaduRiverMonitorPanel: React.FC<TamilNaduRiverMonitorPanelProps> = ({
  profiles,
  selectedDistrict,
  selectedRiverId,
  selectedTnVillageId,
  language = 'en',
  liveHydroWeather = null,
  isLoadingLiveFeed = false,
  onRefreshLiveFeed,
  onSelectDistrict,
  onSelectRiver,
  onSelectTnVillage,
  onAdjustTnRiverLevel,
  onLocateCoords,
}) => {
  const t = UI_TEXT[language];
  const isTa = language === 'ta';

  const activeRiver = useMemo(
    () => profiles.find((r) => r.id === selectedRiverId) || profiles[0],
    [profiles, selectedRiverId]
  );

  const displayedVillages: TamilNaduNearbyVillage[] = useMemo(() => {
    if (selectedDistrict === 'All Tamil Nadu Districts') {
      return activeRiver.nearbyVillages;
    }
    const matchingInRiver = activeRiver.nearbyVillages.filter(
      (nv) => nv.district === selectedDistrict
    );
    if (matchingInRiver.length > 0 && matchingInRiver.length < activeRiver.nearbyVillages.length) {
      const others = activeRiver.nearbyVillages.filter(
        (nv) => nv.district !== selectedDistrict
      );
      return [...matchingInRiver, ...others];
    }
    return activeRiver.nearbyVillages;
  }, [activeRiver, selectedDistrict]);

  const gauge = activeRiver.gauge;
  const rainfall = activeRiver.rainfall;
  const tier = getRiverAlertTier(gauge);

  // Live Open-Meteo metrics (clearly separated from demo baseline)
  const liveWeatherData = liveHydroWeather?.weather.status === 'live' ? liveHydroWeather.weather.data : null;
  const liveDailyRain = liveWeatherData?.daily?.precipitation_sum || [];
  const live72hForecastMm =
    liveDailyRain.length > 0
      ? Number((liveDailyRain.slice(0, 3).reduce((acc, v) => acc + (v || 0), 0)).toFixed(1))
      : null;
  const liveRainNow = liveWeatherData?.current?.rain ?? liveWeatherData?.current?.precipitation ?? null;
  const liveTemp = liveWeatherData?.current?.temperature_2m ?? null;
  const liveWind = liveWeatherData?.current?.wind_speed_10m ?? null;

  const liveDischargeData =
    liveHydroWeather?.riverDischarge.status === 'live' ? liveHydroWeather.riverDischarge.data : null;
  const liveDischargeCumecs = liveDischargeData?.daily?.river_discharge?.[0] ?? null;

  // 72h Flood-Risk Prediction (Estimated model combining gauge rise rate + live 72h Open-Meteo forecast or scenario)
  const forecastRainFactorMm = live72hForecastMm !== null ? live72hForecastMm : rainfall.cumulative72hMm * 0.35;
  const projected72hLevel = Number(
    (
      gauge.currentLevelMeters +
      Math.max(0, gauge.riseRateCmPerHour * 0.015) +
      Math.min(0.85, forecastRainFactorMm * 0.004)
    ).toFixed(2)
  );
  const predictedTier =
    projected72hLevel >= gauge.dangerLevelMeters
      ? 'Critical Flood'
      : projected72hLevel >= gauge.warningLevelMeters
        ? 'High Risk'
        : 'Moderate Watch';

  const hydroData = useMemo(() => {
    const levels = [
      ...gauge.historyHours.map((h) => h.levelMeters),
      gauge.warningLevelMeters,
      gauge.dangerLevelMeters,
    ];
    const minVal = Math.min(...levels) - 0.3;
    const maxVal = Math.max(...levels) + 0.3;
    const span = Math.max(0.5, maxVal - minVal);
    const width = 460;
    const height = 128;
    const padX = 14;
    const padY = 14;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;
    const toY = (val: number) => padY + innerH - ((val - minVal) / span) * innerH;
    const pts = gauge.historyHours.map((h, i) => ({
      x: padX + (i / Math.max(1, gauge.historyHours.length - 1)) * innerW,
      y: toY(h.levelMeters),
      ...h,
    }));

    return {
      width,
      height,
      pts,
      polyline: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
      warningY: toY(gauge.warningLevelMeters),
      dangerY: toY(gauge.dangerLevelMeters),
    };
  }, [gauge]);

  const maxRainBar = Math.max(10, ...rainfall.hourlyBarsMm.map((b) => b.mm));

  const criticalCount = activeRiver.nearbyVillages.filter(
    (v) => v.floodRiskLabel === 'Critical Flood'
  ).length;
  const highCount = activeRiver.nearbyVillages.filter(
    (v) => v.floodRiskLabel === 'High Risk'
  ).length;
  const watchCount = activeRiver.nearbyVillages.filter(
    (v) => v.floodRiskLabel === 'Moderate Watch'
  ).length;
  const safeCount = activeRiver.nearbyVillages.filter(
    (v) => v.floodRiskLabel === 'Low / Safe'
  ).length;

  const minSlider = Number((gauge.warningLevelMeters - 1.2).toFixed(2));
  const maxSlider = Number((gauge.dangerLevelMeters + 1.8).toFixed(2));

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden tp-card-3d">
      {/* Top Bar: Title + Tamil Nadu District Selection */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Waves className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
              {t.tnMonitor.title}
            </h2>
            <StatusBadge
              label={`${activeRiver.name} · ${tier}`}
              tone={
                tier === 'Danger' ? 'Critical' : tier === 'Warning' ? 'High' : 'Clear'
              }
            />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{t.tnMonitor.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label
            htmlFor="tn-district-select"
            className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
          >
            {t.tnMonitor.districtLabel}
          </label>
          <select
            id="tn-district-select"
            value={selectedDistrict}
            onChange={(e) => onSelectDistrict(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
          >
            {TAMIL_NADU_DISTRICTS.map((dist) => (
              <option key={dist} value={dist}>
                {dist}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* River Selection Buttons: Cauvery, Vaigai, Thamirabarani, Adyar, Thenpennai */}
      <div className="p-4 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800">
        <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2.5">
          {t.tnMonitor.selectRiverPrompt}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {profiles.map((river) => {
            const isSelected = river.id === activeRiver.id;
            const riverTier = getRiverAlertTier(river.gauge);
            const atRiskCount = river.nearbyVillages.filter(
              (nv) => nv.floodStatus === 'Inundated' || nv.floodStatus === 'Cut Off'
            ).length;
            const matchesDistrict =
              selectedDistrict === 'All Tamil Nadu Districts' ||
              river.primaryDistricts.includes(selectedDistrict) ||
              river.nearbyVillages.some((nv) => nv.district === selectedDistrict);

            return (
              <button
                key={river.id}
                type="button"
                onClick={() => onSelectRiver(river.id)}
                className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 dark:bg-slate-800 border-slate-900 dark:border-cyan-500/80 text-white tp-accent-ring'
                    : matchesDistrict
                      ? 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:border-slate-400 dark:hover:border-slate-600'
                      : 'bg-white/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">{river.name}</span>
                  <StatusBadge
                    label={riverTier}
                    tone={
                      riverTier === 'Danger'
                        ? 'Critical'
                        : riverTier === 'Warning'
                          ? 'High'
                          : 'Clear'
                    }
                  />
                </div>
                <div
                  className={`mt-1 text-[11px] truncate ${
                    isSelected ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {river.primaryDistricts.join(', ')}
                </div>
                <div
                  className={`mt-1.5 text-xs font-mono-tabular ${
                    isSelected ? 'text-slate-200' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {river.gauge.currentLevelMeters.toFixed(2)}m · {river.rainfall.last24hMm}mm ·{' '}
                  {atRiskCount} {isTa ? 'அபாயம்' : 'at risk'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Verified Live Open-Meteo + GloFAS Forecast & 72h Flood Prediction Bar */}
      <div className="px-5 py-3.5 bg-slate-900 text-white border-b border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-5 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              label={
                liveHydroWeather?.weather.status === 'live'
                  ? 'LIVE API: OPEN-METEO'
                  : 'LIVE FEED: UNAVAILABLE'
              }
              tone={liveHydroWeather?.weather.status === 'live' ? 'Clear' : 'High'}
            />
            <span className="text-xs font-semibold text-slate-100">
              {isTa
                ? `${activeRiver.name} நேரடி வானிலை & 72h மழை முன்னறிவிப்பு`
                : `Verified Weather & 72h Forecast (${activeRiver.name})`}
            </span>
          </div>
          {liveWeatherData ? (
            <div className="text-xs text-slate-300 font-mono-tabular">
              Now: {liveRainNow ?? 0} mm/h rain · {liveTemp ?? '—'}°C · {liveWind ?? '—'} km/h wind · 72h Forecast:{' '}
              <span className="text-sky-300 font-semibold">{live72hForecastMm ?? 0} mm</span>
            </div>
          ) : (
            <div className="text-xs text-amber-300">
              Live Open-Meteo endpoint unavailable right now; displaying labeled scenario baseline below.
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              label={
                liveHydroWeather?.riverDischarge.status === 'live'
                  ? 'LIVE API: GLOFAS'
                  : 'GLOFAS: UNAVAILABLE'
              }
              tone={liveHydroWeather?.riverDischarge.status === 'live' ? 'Water' : 'Neutral'}
            />
            <StatusBadge label="TN WRD / CWC: UNAVAILABLE" tone="Neutral" />
          </div>
          <div className="text-xs text-slate-300 font-mono-tabular">
            GloFAS Discharge:{' '}
            <span className="font-semibold text-white">
              {liveDischargeCumecs !== null ? `${liveDischargeCumecs.toFixed(1)} m³/s` : 'Unavailable'}
            </span>{' '}
            · Gauge Sliders: <span className="text-amber-300">Demo / Estimated</span>
          </div>
        </div>

        <div className="lg:col-span-3 flex flex-wrap items-center lg:justify-end gap-2.5">
          <div className="bg-slate-800 border border-slate-700 rounded px-3 py-1.5 text-xs">
            <div className="text-[10px] text-slate-400 uppercase tracking-wide">
              {t.tnMonitor.forecastTitle} (Est.)
            </div>
            <div className="font-mono-tabular font-semibold text-white flex items-center gap-1.5">
              <span>{projected72hLevel.toFixed(2)}m</span>
              <span className="text-amber-300">· {translateRiskLabel(predictedTier, language)}</span>
            </div>
          </div>

          {onRefreshLiveFeed && (
            <button
              type="button"
              onClick={onRefreshLiveFeed}
              disabled={isLoadingLiveFeed}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded text-slate-100 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLiveFeed ? 'animate-spin' : ''}`} />
              {isTa ? 'புதுப்பி' : 'Refresh Live'}
            </button>
          )}
        </div>
      </div>

      {/* River Water-Level Monitoring + Rainfall Monitoring Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800">
        {/* 1. River Water-Level Monitoring */}
        <div className="lg:col-span-6 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t.tnMonitor.waterLevelTitle} — {activeRiver.name}
                </h3>
                <StatusBadge label="DEMO / ESTIMATED" tone="Neutral" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{gauge.stationName}</p>
            </div>
            <button
              type="button"
              onClick={() => onLocateCoords(gauge.coords, gauge.stationName)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              {isTa ? 'வரைபடத்தில் பார்' : 'Focus Gauge'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-md p-3">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {isTa ? 'தற்போதைய மட்டம்' : 'Current Level'}
              </div>
              <div className="text-lg font-bold text-slate-900 dark:text-white font-mono-tabular">
                {gauge.currentLevelMeters.toFixed(2)} m
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono-tabular">
                Danger: {gauge.dangerLevelMeters.toFixed(2)} m
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {isTa ? 'நீர் வெளியேற்றம்' : 'Est. Discharge'}
              </div>
              <div className="text-lg font-bold text-slate-900 dark:text-white font-mono-tabular">
                {gauge.dischargeCusecs.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400">cusecs (demo)</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {isTa ? 'மாற்ற வேகம்' : 'Trend / Rate'}
              </div>
              <div className="text-lg font-bold text-slate-900 dark:text-white font-mono-tabular inline-flex items-center gap-1">
                {gauge.riseRateCmPerHour >= 0 ? (
                  <TrendingUp className="w-4 h-4 text-red-600 dark:text-red-400" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                )}
                {gauge.riseRateCmPerHour >= 0
                  ? `+${gauge.riseRateCmPerHour}`
                  : gauge.riseRateCmPerHour}{' '}
                cm/h
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400">{gauge.trend}</div>
            </div>
          </div>

          {/* Hydrograph SVG */}
          <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-md p-2.5">
            <svg
              viewBox={`0 0 ${hydroData.width} ${hydroData.height}`}
              className="w-full h-28 overflow-visible"
              role="img"
              aria-label={`${activeRiver.name} river water level hydrograph`}
            >
              <line
                x1={14}
                y1={hydroData.dangerY}
                x2={hydroData.width - 14}
                y2={hydroData.dangerY}
                stroke="#ef4444"
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
              <text
                x={hydroData.width - 16}
                y={hydroData.dangerY - 4}
                textAnchor="end"
                className="fill-red-600 dark:fill-red-400 text-[10px] font-semibold"
              >
                Danger {gauge.dangerLevelMeters.toFixed(2)}m
              </text>

              <line
                x1={14}
                y1={hydroData.warningY}
                x2={hydroData.width - 14}
                y2={hydroData.warningY}
                stroke="#f59e0b"
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />
              <text
                x={hydroData.width - 16}
                y={hydroData.warningY + 11}
                textAnchor="end"
                className="fill-amber-700 dark:fill-amber-400 text-[10px] font-semibold"
              >
                Warning {gauge.warningLevelMeters.toFixed(2)}m
              </text>

              <polyline
                fill="none"
                stroke="#06b6d4"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                points={hydroData.polyline}
              />

              {hydroData.pts.map((pt, i) => (
                <g key={pt.hourLabel}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={i === hydroData.pts.length - 1 ? 4 : 2.8}
                    fill={
                      i === hydroData.pts.length - 1 && tier === 'Danger'
                        ? '#ef4444'
                        : '#06b6d4'
                    }
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                  <text
                    x={pt.x}
                    y={hydroData.height - 1}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[10px]"
                  >
                    {pt.hourLabel}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          {/* River Level Simulation Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor={`tn-slider-${activeRiver.id}`}
                className="font-medium text-slate-700 dark:text-slate-300"
              >
                {isTa
                  ? `${activeRiver.name} நீர்மட்ட பயிற்சி சோதனை (Demo):`
                  : `Simulate ${activeRiver.name} Water Level (Demo):`}
              </label>
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {gauge.currentLevelMeters.toFixed(2)} m
              </span>
            </div>
            <input
              id={`tn-slider-${activeRiver.id}`}
              type="range"
              min={minSlider}
              max={maxSlider}
              step={0.05}
              value={gauge.currentLevelMeters}
              onChange={(e) =>
                onAdjustTnRiverLevel(activeRiver.id, Number(e.target.value))
              }
              className="w-full accent-cyan-500 cursor-pointer"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onAdjustTnRiverLevel(activeRiver.id, gauge.currentLevelMeters + 0.35)
                  }
                  className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700 cursor-pointer"
                >
                  +0.35m Surge
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAdjustTnRiverLevel(activeRiver.id, gauge.currentLevelMeters - 0.35)
                  }
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  -0.35m Recede
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  onAdjustTnRiverLevel(activeRiver.id, gauge.baselineLevelMeters)
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* 2. Rainfall Monitoring + Live Open-Meteo Daily Bars */}
        <div className="lg:col-span-6 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CloudRain className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t.tnMonitor.rainfallTitle} — {activeRiver.tamilLabel}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Districts: {activeRiver.primaryDistricts.join(' · ')}
                </p>
              </div>
            </div>
            <StatusBadge
              label={`${rainfall.imdAlertLevel} (Demo)`}
              tone={
                rainfall.imdAlertLevel === 'Red Alert'
                  ? 'Critical'
                  : rainfall.imdAlertLevel === 'Orange Alert'
                    ? 'High'
                    : 'Water'
              }
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-md p-3">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Scenario 24h Rain</div>
              <div className="text-lg font-bold text-slate-900 dark:text-white font-mono-tabular">
                {rainfall.last24hMm} mm
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono-tabular">
                Demo baseline
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Live Open-Meteo 72h</div>
              <div className="text-lg font-bold text-cyan-700 dark:text-cyan-400 font-mono-tabular">
                {live72hForecastMm !== null ? `${live72hForecastMm} mm` : '—'}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400">
                {live72hForecastMm !== null ? 'Live API forecast' : 'Unavailable'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Scenario 72h Total</div>
              <div className="text-lg font-bold text-slate-900 dark:text-white font-mono-tabular">
                {rainfall.cumulative72hMm} mm
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400">Estimated peak</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Soil Saturation</div>
              <div className="text-lg font-bold text-slate-900 dark:text-white font-mono-tabular">
                {rainfall.catchmentSaturationPct}%
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400">Estimated runoff</div>
            </div>
          </div>

          {/* 12h Rainfall Intensity Bars */}
          <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                2-Hourly Basin Rainfall Scenario (mm · Demo)
              </span>
              <span className="text-slate-500 dark:text-slate-400 font-mono-tabular">
                Peak {maxRainBar} mm
              </span>
            </div>
            <div className="grid grid-cols-6 gap-2.5 items-end h-28 pt-2">
              {rainfall.hourlyBarsMm.map((bar) => {
                const heightPct = Math.max(12, Math.round((bar.mm / maxRainBar) * 100));
                return (
                  <div
                    key={bar.label}
                    className="flex flex-col items-center justify-end h-full gap-1"
                  >
                    <span className="text-[10px] font-mono-tabular font-semibold text-slate-700 dark:text-slate-300">
                      {bar.mm}
                    </span>
                    <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-t h-16 flex items-end overflow-hidden">
                      <div
                        className={`w-full rounded-t transition-all ${
                          bar.mm >= 30
                            ? 'bg-red-600'
                            : bar.mm >= 20
                              ? 'bg-amber-500'
                              : 'bg-cyan-500'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                      {bar.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Automatic Nearby Village Identification & Village-Wise Flood-Risk Table */}
      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Radar className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.tnMonitor.nearbyVillagesTitle} — {activeRiver.name} (
              {displayedVillages.length} {isTa ? 'கிராமங்கள்' : 'villages detected'})
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-mono-tabular text-slate-600 dark:text-slate-400">
            <span className="text-red-700 dark:text-red-400 font-semibold">
              {criticalCount} {translateRiskLabel('Critical Flood', language)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-700 dark:text-amber-400 font-semibold">
              {highCount} {translateRiskLabel('High Risk', language)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-cyan-700 dark:text-cyan-400 font-semibold">
              {watchCount} {translateRiskLabel('Moderate Watch', language)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              {safeCount} {translateRiskLabel('Low / Safe', language)}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-5">
                  {isTa ? 'அருகிலுள்ள கிராமம் & மாவட்டம்' : 'Nearby Village & District'}
                </th>
                <th className="py-2.5 px-4">
                  {isTa ? 'வெள்ள அபாய நிலை' : 'Flood-Risk Status'}
                </th>
                <th className="py-2.5 px-4">
                  {isTa ? 'தூரம் & உயரம்' : 'River Distance & Elev.'}
                </th>
                <th className="py-2.5 px-4">
                  {isTa ? 'நீர் ஆழம் & பாதிப்பு' : 'Est. Depth & Impact'}
                </th>
                <th className="py-2.5 px-4">
                  {isTa ? 'அருகிலுள்ள முகாம்' : 'Nearest Safe Shelter'}
                </th>
                <th className="py-2.5 px-5 text-right">
                  {isTa ? 'செயல்' : 'Map Action'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {displayedVillages.map((nv) => {
                const isDistrictMatch =
                  selectedDistrict !== 'All Tamil Nadu Districts' &&
                  nv.district === selectedDistrict;
                const isVillageSelected = selectedTnVillageId === nv.id;

                return (
                  <tr
                    key={nv.id}
                    className={
                      isVillageSelected
                        ? 'bg-amber-50/70 dark:bg-amber-950/35'
                        : isDistrictMatch
                          ? 'bg-cyan-50/40 dark:bg-cyan-950/25'
                          : 'bg-white dark:bg-slate-900 hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
                    }
                  >
                    <td className="py-3 px-5">
                      <button
                        type="button"
                        onClick={() => {
                          if (onSelectTnVillage) onSelectTnVillage(nv, activeRiver.id);
                          onLocateCoords(nv.coords, `${nv.name} (${activeRiver.name})`);
                        }}
                        className="text-left hover:text-cyan-700 dark:hover:text-cyan-400 cursor-pointer"
                      >
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{nv.name}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {nv.district} District, Tamil Nadu · {nv.population.toLocaleString()} pop.
                        </div>
                      </button>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge
                        label={translateRiskLabel(nv.floodRiskLabel, language)}
                        tone={
                          nv.floodRiskLabel === 'Critical Flood'
                            ? 'Critical'
                            : nv.floodRiskLabel === 'High Risk'
                              ? 'High'
                              : nv.floodRiskLabel === 'Moderate Watch'
                                ? 'Water'
                                : 'Clear'
                        }
                      />
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {nv.distanceKm} km from bank · +{nv.elevationAboveBankMeters}m elev.
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {nv.estimatedWaterDepthM > 0
                        ? `~${nv.estimatedWaterDepthM.toFixed(1)}m est. · ${nv.affectedHouseholds} homes`
                        : 'Dry · 0 homes affected'}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Home className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{nv.nearestShelter}</span>
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          if (onSelectTnVillage) onSelectTnVillage(nv, activeRiver.id);
                          onLocateCoords(nv.coords, `${nv.name} (${activeRiver.name})`);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        {isVillageSelected ? (
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <MapPin className="w-3.5 h-3.5" />
                        )}
                        {isTa ? 'காட்டு' : 'Select & Locate'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
