import React, { useState } from 'react';
import {
  Sparkles,
  Navigation,
  HeartPulse,
  Home,
  CheckCircle2,
  AlertCircle,
  MapPin,
  ArrowRight,
} from 'lucide-react';
import { RescueRecommendation, RuralVillage } from '../types/disaster';
import { StatusBadge } from './StatusBadge';

interface RescuePlannerViewProps {
  village: RuralVillage;
  onUpdateRecommendations: (
    villageId: string,
    summary: string,
    recommendations: RescueRecommendation[]
  ) => void;
  onDispatchRecommendation: (villageId: string, recId: string) => void;
  onLocateCoords: (coords: [number, number], label: string) => void;
}

export const RescuePlannerView: React.FC<RescuePlannerViewProps> = ({
  village,
  onUpdateRecommendations,
  onDispatchRecommendation,
  onLocateCoords,
}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGeneratePlan = async () => {
    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          villageName: village.name,
          region: village.region,
          disasterType: village.disasterType,
          affectedPopulation: village.affectedPopulation,
          strandedPopulation: village.strandedPopulation,
          vulnerableCount: village.vulnerableCount,
          floodDepthMeters: village.peakHazardDepthMeters,
          zones: village.riskZones.map((z) => ({
            id: z.id,
            name: z.name,
            riskLevel: z.riskLevel,
            strandedCount: z.strandedCount,
            accessStatus: z.accessStatus,
          })),
          teams: village.rescueTeams.map((t) => ({
            id: t.id,
            name: t.name,
            unitType: t.unitType,
            status: t.status,
            crewSize: t.crewSize,
          })),
          facilities: village.facilities.map((f) => ({
            name: f.name,
            type: f.type,
            capacityLabel: `${f.capacityUsed}/${f.capacityTotal}`,
            routeStatus: f.routeStatus,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate rescue prioritization plan.');
      }

      if (Array.isArray(data.recommendations)) {
        onUpdateRecommendations(
          village.id,
          String(data.operationalSummary || village.aiOperationalSummary),
          data.recommendations
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate AI recommendations.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Operational Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-wrap items-start justify-between gap-4 tp-card-3d">
        <div className="max-w-3xl">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            AI Rescue Prioritization & Route Dispatch — {village.name}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            {village.aiOperationalSummary}
          </p>
        </div>

        <button
          type="button"
          onClick={handleGeneratePlan}
          disabled={isGenerating}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:tp-accent-btn rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {isGenerating ? 'Computing Priorities...' : 'Regenerate AI Rescue Plan'}
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 p-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-800 dark:text-red-200">
          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Could not refresh AI Rescue Plan</p>
            <p className="text-xs text-red-700 dark:text-red-300 mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Ranked Rescue Recommendations */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Prioritized Rescue Queue</h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            {village.recommendations.length} active directives
          </span>
        </div>

        {isGenerating ? (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {[1, 2, 3].map((row) => (
              <div key={row} className="p-5 animate-pulse space-y-2.5">
                <div className="h-4 w-1/3 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-3 w-3/4 bg-slate-100 dark:bg-slate-800/70 rounded" />
                <div className="h-3 w-1/2 bg-slate-100 dark:bg-slate-800/70 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {village.recommendations.map((rec) => {
              const targetZone = village.riskZones.find((z) => z.id === rec.targetZoneId);
              return (
                <div
                  key={rec.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="space-y-2 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center justify-center w-6 h-6 text-xs font-semibold rounded bg-slate-900 dark:bg-slate-800 border border-slate-700 text-white font-mono-tabular">
                        {rec.priorityRank}
                      </span>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{rec.title}</h4>
                      <StatusBadge
                        label={rec.urgency}
                        tone={rec.urgency === 'Critical' ? 'Critical' : 'High'}
                      />
                    </div>

                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{rec.rationale}</p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
                      <span>Zone: {rec.targetZoneName}</span>
                      <span aria-hidden="true">·</span>
                      <span>Unit: {rec.recommendedTeamName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rec.estimatedPeopleAssisted.toLocaleString()} residents</span>
                      <span aria-hidden="true">·</span>
                      <span>{rec.etaMinutes} min ETA</span>
                    </div>

                    <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5 shrink-0" />
                      Route: {rec.evacuationRoute}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {targetZone && (
                      <button
                        type="button"
                        onClick={() => onLocateCoords(targetZone.center, targetZone.name)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        View on Map
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDispatchRecommendation(village.id, rec.id)}
                      disabled={rec.dispatched}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        rec.dispatched
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-default'
                          : 'bg-slate-900 dark:tp-accent-btn text-white hover:bg-slate-800'
                      }`}
                    >
                      {rec.dispatched ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Dispatched
                        </>
                      ) : (
                        <>
                          Dispatch Unit
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Nearby Hospitals, Relief Shelters & Evacuation Routes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Nearby Hospitals & Relief Shelters</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
              {village.facilities.length} facilities
            </span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {village.facilities.map((fac) => (
              <div key={fac.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {fac.type === 'Hospital' ? (
                      <HeartPulse className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                    ) : (
                      <Home className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{fac.name}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
                    {fac.type} · {fac.distanceKm} km · Occupancy {fac.capacityUsed}/{fac.capacityTotal}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Access: {fac.routeStatus} · {fac.phone}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onLocateCoords(fac.coords, fac.name)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Locate
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Evacuation Routes & Corridors</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
              {village.safeRoutes.length} corridors
            </span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {village.safeRoutes.map((route) => (
              <div key={route.id} className="p-4 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{route.name}</span>
                    <StatusBadge
                      label={route.status}
                      tone={
                        route.status === 'Clear'
                          ? 'Clear'
                          : route.status === 'Boat Corridor'
                            ? 'Water'
                            : 'Critical'
                      }
                    />
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                    {route.distanceKm} km {route.etaMinutes ? `· ${route.etaMinutes} min transit` : '· Impassable'}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{route.notes}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onLocateCoords(route.path[0], route.name)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Inspect
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
