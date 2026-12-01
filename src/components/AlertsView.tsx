import React, { useState } from 'react';
import { BellRing, Check, Search, Users, MapPin } from 'lucide-react';
import { AppLanguage, RuralVillage, SeverityLevel } from '../types/disaster';
import { StatusBadge } from './StatusBadge';

interface AlertsViewProps {
  village: RuralVillage;
  language?: AppLanguage;
  onAcknowledgeAlert: (villageId: string, alertId: string) => void;
  onOpenBroadcast: () => void;
  onLocateCoords: (coords: [number, number], label: string) => void;
  onReassignTeam: (villageId: string, teamId: string, zoneId: string) => void;
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  village,
  language = 'en',
  onAcknowledgeAlert,
  onOpenBroadcast,
  onLocateCoords,
  onReassignTeam,
}) => {
  const [severityFilter, setSeverityFilter] = useState<'All' | SeverityLevel>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const isTa = language === 'ta';

  const filteredAlerts = village.alerts.filter((alert) => {
    const matchesSeverity = severityFilter === 'All' || alert.severity === severityFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      alert.title.toLowerCase().includes(q) ||
      alert.zoneName.toLowerCase().includes(q) ||
      alert.message.toLowerCase().includes(q);
    return matchesSeverity && matchesQuery;
  });

  return (
    <div className="space-y-6">
      {/* Alerts Header & Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4 tp-card-3d">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {isTa
                ? `அவசர எச்சரிக்கைகள் & மீட்புக் குழுக்கள் — ${village.name}`
                : `Emergency Alerts & Field Team Deployment — ${village.name}`}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              {isTa
                ? 'தமிழ் & ஆங்கில அவசர அறிவிப்புகள் மற்றும் மீட்புக் குழு ஒதுக்கீடுகள்.'
                : 'Real-time rural distress dispatches and responder unit assignments.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenBroadcast}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BellRing className="w-3.5 h-3.5" />
            {isTa ? 'புதிய எச்சரிக்கை அனுப்பு' : 'Broadcast New Alert'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700">
            {(['All', 'Critical', 'High', 'Moderate', 'Advisory'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setSeverityFilter(level)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  severityFilter === level
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {level}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search alerts or zones..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
        </div>
      </div>

      {/* Two-Column: Alerts Feed & Rescue Teams */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Alerts Table/List */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Emergency Alert Log</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
              {filteredAlerts.length} alerts
            </span>
          </div>

          {filteredAlerts.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No alerts match your current filter.</p>
              <button
                type="button"
                onClick={() => {
                  setSeverityFilter('All');
                  setSearchQuery('');
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredAlerts.map((alert) => (
                <div key={alert.id} className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge label={alert.severity} tone={alert.severity} />
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {isTa && alert.tamilTitle ? alert.tamilTitle : alert.title}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {alert.zoneName} · {alert.timestamp}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed pt-0.5">
                      {isTa && alert.tamilMessage ? alert.tamilMessage : alert.message}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAcknowledgeAlert(village.id, alert.id)}
                    disabled={alert.acknowledged}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                      alert.acknowledged
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default'
                        : 'bg-slate-900 dark:tp-accent-btn text-white hover:bg-slate-800'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {alert.acknowledged ? 'Acknowledged' : 'Acknowledge'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Rescue Teams Management */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Rescue Units & Assignments</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
              {village.rescueTeams.length} units
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {village.rescueTeams.map((team) => (
              <div key={team.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-slate-600 dark:text-cyan-400 shrink-0" />
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{team.name}</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-tabular">
                      {team.unitType} · {team.crewSize} crew
                    </div>
                  </div>
                  <StatusBadge
                    label={team.status}
                    tone={
                      team.status === 'Active On-Site'
                        ? 'Clear'
                        : team.status === 'En Route'
                          ? 'High'
                          : 'Neutral'
                    }
                  />
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-medium text-slate-800 dark:text-slate-200">Equipment:</span> {team.equipment}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <select
                    aria-label={`Assign ${team.name} to zone`}
                    value={team.assignedZoneId || ''}
                    onChange={(e) => onReassignTeam(village.id, team.id, e.target.value)}
                    className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  >
                    <option value="">Staging / Standby</option>
                    {village.riskZones.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        Assign: {zone.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => onLocateCoords(team.coords, team.name)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Locate
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
