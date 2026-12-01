import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Map as MapIcon,
  Camera,
  ShieldCheck,
  BellRing,
  Menu,
  X,
  Search,
  MapPin,
  HeartPulse,
  Home,
  Navigation,
  Users,
  ArrowRight,
  Check,
  Sparkles,
  CloudRain,
  Maximize2,
  Boxes,
  Radio,
  Utensils,
  Waves,
  Languages,
  Box,
  Palette,
} from 'lucide-react';
import { INITIAL_RURAL_VILLAGES } from './data/ruralDisasters';
import {
  TAMIL_NADU_RIVER_PROFILES,
  TamilNaduNearbyVillage,
  TamilNaduRiverId,
  TamilNaduRiverProfile,
} from './data/tamilNaduRivers';
import {
  AppLanguage,
  FoodShelterAllocation,
  HouseholdEmergencyNeed,
  ImageryAnalysisReport,
  LiveHydroWeatherResponse,
  MissingPersonReport,
  RescueRecommendation,
  ResourceAllocationItem,
  ResourceOperationalStatus,
  RuralVillage,
  SeverityLevel,
  SmartRescuePriority,
  SosBeacon,
} from './types/disaster';
import { DisasterMap, MapFocusTarget } from './components/DisasterMap';
import { ImageryAnalysisView } from './components/ImageryAnalysisView';
import { RescuePlannerView } from './components/RescuePlannerView';
import { AlertsView } from './components/AlertsView';
import { ResourceAllocationView } from './components/ResourceAllocationView';
import { FoodShelterView } from './components/FoodShelterView';
import { RiverFloodIntelligenceView } from './components/RiverFloodIntelligenceView';
import { TamilNaduRiverMonitorPanel } from './components/TamilNaduRiverMonitorPanel';
import { Terrain3DModelView } from './components/Terrain3DModelView';
import { SosTrackerPanel } from './components/SosTrackerPanel';
import { BroadcastAlertModal } from './components/BroadcastAlertModal';
import { StatusBadge } from './components/StatusBadge';
import foodShelterCampImg from './assets/images/food_shelter_camp_1796107213665.jpg';
import {
  buildAutomaticFloodAlert,
  computeSmartRescuePriorities,
  computeUpdatedGauge,
  evaluateNearbyFloodStatus,
  getNearbyVillagesForSector,
  getRiverAlertTier,
  getRiverGaugeForVillage,
} from './utils/floodIntelligence';
import { UI_TEXT } from './utils/i18n';

type ActiveTab =
  | 'operations'
  | 'river-flood'
  | 'model-3d'
  | 'food-shelter'
  | 'resources'
  | 'sos'
  | 'imagery'
  | 'rescue'
  | 'alerts';

type EocColorTheme =
  | 'obsidian-cyan'
  | 'emerald-basin'
  | 'amber-crisis'
  | 'daylight-slate';

export default function App() {
  const [language, setLanguage] = useState<AppLanguage>('en');
  const [colorTheme, setColorTheme] = useState<EocColorTheme>('obsidian-cyan');
  const [shelterImgFailed, setShelterImgFailed] = useState(false);
  const [villages, setVillages] = useState<RuralVillage[]>(INITIAL_RURAL_VILLAGES);
  const [tnRiverProfiles, setTnRiverProfiles] = useState<TamilNaduRiverProfile[]>(
    TAMIL_NADU_RIVER_PROFILES
  );
  const [selectedTnDistrict, setSelectedTnDistrict] = useState<string>(
    'All Tamil Nadu Districts'
  );
  const [selectedTnRiverId, setSelectedTnRiverId] = useState<TamilNaduRiverId>('cauvery');
  const [selectedTnVillageId, setSelectedTnVillageId] = useState<string | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<string>('India');
  const [selectedVillageId, setSelectedVillageId] = useState<string>(INITIAL_RURAL_VILLAGES[0].id);
  const [activeTab, setActiveTab] = useState<ActiveTab>('operations');
  const [villageSearch, setVillageSearch] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [focusTarget, setFocusTarget] = useState<MapFocusTarget | null>(null);
  const [facilityFilter, setFacilityFilter] = useState<'all' | 'facilities' | 'routes'>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showOverviewModal, setShowOverviewModal] = useState(false);
  const [liveHydroWeather, setLiveHydroWeather] = useState<LiveHydroWeatherResponse | null>(null);
  const [isLoadingLiveFeed, setIsLoadingLiveFeed] = useState<boolean>(false);

  const t = UI_TEXT[language];

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', colorTheme !== 'daylight-slate');
    root.setAttribute('data-eoc-theme', colorTheme);
  }, [colorTheme]);

  const countries = useMemo(
    () => Array.from(new Set(villages.map((v) => v.country))),
    [villages]
  );

  const countryVillages = useMemo(
    () =>
      selectedCountry === 'All'
        ? villages
        : villages.filter((v) => v.country === selectedCountry),
    [villages, selectedCountry]
  );

  const selectedVillage = useMemo(
    () => villages.find((v) => v.id === selectedVillageId) || villages[0],
    [villages, selectedVillageId]
  );

  const filteredVillages = useMemo(() => {
    const q = villageSearch.trim().toLowerCase();
    if (!q) return countryVillages;
    return countryVillages.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        (v.nearRiverLabel?.toLowerCase().includes(q) ?? false) ||
        v.region.toLowerCase().includes(q) ||
        v.districtState.toLowerCase().includes(q) ||
        v.disasterType.toLowerCase().includes(q)
    );
  }, [countryVillages, villageSearch]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const handleSelectVillage = (villageId: string) => {
    setSelectedVillageId(villageId);
    setSelectedTnVillageId(null);
    setMobileMenuOpen(false);
    setFocusTarget(null);
    const matchingRiver = tnRiverProfiles.find((r) => r.linkedSectorId === villageId);
    if (matchingRiver) {
      setSelectedTnRiverId(matchingRiver.id);
    }
  };

  const handleLocateOnMap = (coords: [number, number], label: string) => {
    setActiveTab('operations');
    setFocusTarget({ coords, zoom: 15, label, key: Date.now() });
  };

  const handleDispatchToZone = (zoneId: string) => {
    setVillages((prev) =>
      prev.map((v) => {
        if (v.id !== selectedVillage.id) return v;
        const zone = v.riskZones.find((z) => z.id === zoneId);
        if (!zone) return v;
        const candidateIndex = v.rescueTeams.findIndex(
          (t) => t.status === 'Standby' || t.assignedZoneId !== zoneId
        );
        if (candidateIndex === -1) return v;

        const updatedTeams = v.rescueTeams.map((team, idx) => {
          if (idx !== candidateIndex) return team;
          return {
            ...team,
            status: 'En Route' as const,
            assignedZoneId: zone.id,
            assignedZoneName: zone.name,
            coords: [
              (team.coords[0] + zone.center[0]) / 2,
              (team.coords[1] + zone.center[1]) / 2,
            ] as [number, number],
          };
        });

        const assignedName = updatedTeams[candidateIndex].name;
        const updatedResources = v.resources.map((res) => {
          if (res.category !== 'Rescue Teams') return res;
          const nextAssigned = Math.min(res.totalAvailable, res.assignedCount + 1);
          const nextStatus: ResourceOperationalStatus =
            nextAssigned >= res.totalAvailable ? 'Assigned' : 'Partially Allocated';
          return {
            ...res,
            assignedCount: nextAssigned,
            status: nextStatus,
            assignedZoneId: zone.id,
            assignedZoneName: zone.name,
            lastUpdatedBy: 'Command Dispatch Sync',
            lastUpdatedAt: 'Just now',
          };
        });

        showToast(`${assignedName} dispatched to ${zone.name}`);
        return { ...v, rescueTeams: updatedTeams, resources: updatedResources };
      })
    );
  };

  const handleReassignTeam = (villageId: string, teamId: string, zoneId: string) => {
    setVillages((prev) =>
      prev.map((v) => {
        if (v.id !== villageId) return v;
        const zone = v.riskZones.find((z) => z.id === zoneId);
        const updatedTeams = v.rescueTeams.map((team) => {
          if (team.id !== teamId) return team;
          if (!zone) {
            return {
              ...team,
              status: 'Standby' as const,
              assignedZoneId: null,
              assignedZoneName: 'Staging / Standby',
            };
          }
          showToast(`${team.name} assigned to ${zone.name}`);
          return {
            ...team,
            status: 'Active On-Site' as const,
            assignedZoneId: zone.id,
            assignedZoneName: zone.name,
            coords: zone.center,
          };
        });
        return { ...v, rescueTeams: updatedTeams };
      })
    );
  };

  const handleAcknowledgeAlert = (villageId: string, alertId: string) => {
    setVillages((prev) =>
      prev.map((v) => {
        if (v.id !== villageId) return v;
        return {
          ...v,
          alerts: v.alerts.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a)),
        };
      })
    );
    showToast('Emergency alert acknowledged by regional command.');
  };

  const handlePublishAlert = (payload: {
    title: string;
    tamilTitle?: string;
    zoneName: string;
    severity: SeverityLevel;
    message: string;
    tamilMessage?: string;
  }) => {
    setVillages((prev) =>
      prev.map((v) => {
        if (v.id !== selectedVillage.id) return v;
        const newAlert = {
          id: `al-${Date.now()}`,
          title: payload.title,
          tamilTitle: payload.tamilTitle,
          zoneName: payload.zoneName,
          severity: payload.severity,
          timestamp: 'Just now',
          message: payload.message,
          tamilMessage: payload.tamilMessage,
          acknowledged: false,
        };
        return {
          ...v,
          alerts: [newAlert, ...v.alerts],
        };
      })
    );
    showToast(
      language === 'ta' && payload.tamilTitle
        ? `${selectedVillage.name}: ${payload.tamilTitle}`
        : `Alert broadcast to ${selectedVillage.name} (${payload.zoneName}).`
    );
  };

  const handleUpdateImagery = (villageId: string, updated: ImageryAnalysisReport) => {
    setVillages((prev) =>
      prev.map((v) => (v.id === villageId ? { ...v, imagery: updated } : v))
    );
    showToast('Aerial damage telemetry updated from Vision scan.');
  };

  const handleUpdateRecommendations = (
    villageId: string,
    summary: string,
    recommendations: RescueRecommendation[]
  ) => {
    setVillages((prev) =>
      prev.map((v) =>
        v.id === villageId
          ? { ...v, aiOperationalSummary: summary, recommendations }
          : v
      )
    );
    showToast('AI rescue priority queue refreshed.');
  };

  const handleDispatchRecommendation = (villageId: string, recId: string) => {
    setVillages((prev) =>
      prev.map((v) => {
        if (v.id !== villageId) return v;
        const targetRec = v.recommendations.find((r) => r.id === recId);
        if (!targetRec) return v;

        const targetZone = v.riskZones.find((z) => z.id === targetRec.targetZoneId);
        const updatedTeams = v.rescueTeams.map((team) => {
          if (team.id !== targetRec.recommendedTeamId) return team;
          return {
            ...team,
            status: 'Active On-Site' as const,
            assignedZoneId: targetZone?.id || team.assignedZoneId,
            assignedZoneName: targetRec.targetZoneName,
            coords: targetZone?.center || team.coords,
          };
        });

        const updatedRecs = v.recommendations.map((r) =>
          r.id === recId ? { ...r, dispatched: true } : r
        );

        showToast(`Dispatched ${targetRec.recommendedTeamName} to ${targetRec.targetZoneName}.`);
        return { ...v, rescueTeams: updatedTeams, recommendations: updatedRecs };
      })
    );
  };

  const handleUpdateResource = (villageId: string, updatedItem: ResourceAllocationItem) => {
    setVillages((prev) =>
      prev.map((v) => {
        if (v.id !== villageId) return v;
        return {
          ...v,
          resources: v.resources.map((item) =>
            item.id === updatedItem.id ? updatedItem : item
          ),
        };
      })
    );
    showToast(`Updated ${updatedItem.name} (${updatedItem.status}).`);
  };

  const handleAddResource = (villageId: string, newItem: ResourceAllocationItem) => {
    setVillages((prev) =>
      prev.map((v) => {
        if (v.id !== villageId) return v;
        return {
          ...v,
          resources: [newItem, ...v.resources],
        };
      })
    );
    showToast(`Added ${newItem.name} to ${selectedVillage.name} inventory.`);
  };

  const handleAddSos = (villageId: string, beacon: SosBeacon) => {
    setVillages((prev) =>
      prev.map((v) => {
        if (v.id !== villageId) return v;
        return {
          ...v,
          sosRequests: [beacon, ...v.sosRequests],
        };
      })
    );
    showToast(`SOS beacon pinned for ${beacon.callerName} (${beacon.peopleCount} people).`);
  };

  const handleUpdateSosStatus = (
    villageId: string,
    sosId: string,
    status: SosBeacon['status']
  ) => {
    setVillages((prev) =>
      prev.map((v) => {
        if (v.id !== villageId) return v;
        return {
          ...v,
          sosRequests: v.sosRequests.map((s) => (s.id === sosId ? { ...s, status } : s)),
        };
      })
    );
    showToast(`SOS status updated to ${status}.`);
  };

  const handleAddHouseholdNeed = (villageId: string, need: HouseholdEmergencyNeed) => {
    setVillages((prev) =>
      prev.map((v) =>
        v.id === villageId
          ? { ...v, householdNeeds: [need, ...(v.householdNeeds || [])] }
          : v
      )
    );
    showToast(`Logged urgent household need for ${need.householdName}.`);
  };

  const handleToggleHouseholdNeed = (villageId: string, needId: string) => {
    setVillages((prev) =>
      prev.map((v) =>
        v.id === villageId
          ? {
              ...v,
              householdNeeds: (v.householdNeeds || []).map((n) =>
                n.id === needId ? { ...n, fulfilled: !n.fulfilled } : n
              ),
            }
          : v
      )
    );
    showToast('Household emergency need status updated.');
  };

  const handleAddMissingPerson = (villageId: string, report: MissingPersonReport) => {
    setVillages((prev) =>
      prev.map((v) =>
        v.id === villageId
          ? { ...v, missingPersons: [report, ...(v.missingPersons || [])] }
          : v
      )
    );
    showToast(`Missing-person report logged for ${report.personName}.`);
  };

  const handleUpdateMissingStatus = (
    villageId: string,
    reportId: string,
    status: MissingPersonReport['status']
  ) => {
    setVillages((prev) =>
      prev.map((v) =>
        v.id === villageId
          ? {
              ...v,
              missingPersons: (v.missingPersons || []).map((m) =>
                m.id === reportId ? { ...m, status } : m
              ),
            }
          : v
      )
    );
    showToast(`Missing-person status updated to ${status}.`);
  };

  const handleAllocateFoodShelter = (
    villageId: string,
    allocation: FoodShelterAllocation
  ) => {
    setVillages((prev) =>
      prev.map((v) => {
        if (v.id !== villageId) return v;

        const updatedFacilities = v.facilities.map((fac) => {
          if (fac.id !== allocation.shelterId) return fac;
          return {
            ...fac,
            capacityUsed: Math.min(
              fac.capacityTotal,
              fac.capacityUsed + allocation.peopleCount
            ),
          };
        });

        const updatedResources = v.resources.map((res) => {
          if (res.category === 'Temporary Shelters') {
            const nextAssigned = Math.min(
              res.totalAvailable,
              res.assignedCount + allocation.peopleCount
            );
            const remaining = res.totalAvailable - nextAssigned;
            const nextStatus: ResourceOperationalStatus =
              nextAssigned >= res.totalAvailable
                ? 'Assigned'
                : remaining <= Math.max(15, Math.round(res.totalAvailable * 0.1))
                  ? 'Low Stock'
                  : 'Partially Allocated';
            return {
              ...res,
              assignedCount: nextAssigned,
              status: nextStatus,
              assignedZoneName: allocation.shelterName,
              lastUpdatedBy: 'Food & Shelter Desk',
              lastUpdatedAt: 'Just now',
            };
          }
          if (res.category === 'Food & Water Supplies') {
            const nextAssigned = Math.min(
              res.totalAvailable,
              res.assignedCount + allocation.mealPacksCount
            );
            const remaining = res.totalAvailable - nextAssigned;
            const nextStatus: ResourceOperationalStatus =
              nextAssigned >= res.totalAvailable
                ? 'Assigned'
                : remaining <= Math.max(50, Math.round(res.totalAvailable * 0.12))
                  ? 'Low Stock'
                  : 'Partially Allocated';
            return {
              ...res,
              assignedCount: nextAssigned,
              status: nextStatus,
              assignedZoneName: allocation.householdOrWard,
              lastUpdatedBy: 'Food & Shelter Desk',
              lastUpdatedAt: 'Just now',
            };
          }
          return res;
        });

        return {
          ...v,
          facilities: updatedFacilities,
          resources: updatedResources,
          foodShelterAllocations: [allocation, ...(v.foodShelterAllocations || [])],
        };
      })
    );

    showToast(
      `Assigned ${allocation.peopleCount} beds at ${allocation.shelterName} & ${allocation.mealPacksCount} food packs.`
    );
  };

  const handleAdjustRiverLevel = (
    villageId: string,
    nextLevelMeters: number,
    forceAutoAlert = false
  ) => {
    let generatedAlertTitle: string | null = null;

    setVillages((prev) =>
      prev.map((v) => {
        if (v.id !== villageId) return v;

        const prevGauge = getRiverGaugeForVillage(v);
        const prevTier = getRiverAlertTier(prevGauge);
        const updatedGauge = computeUpdatedGauge(prevGauge, nextLevelMeters);
        const nextTier = getRiverAlertTier(updatedGauge);

        const updatedNearby = getNearbyVillagesForSector(v, prev, updatedGauge);
        const delta = updatedGauge.currentLevelMeters - prevGauge.currentLevelMeters;
        const nextDepth = Number(
          Math.max(0.4, v.peakHazardDepthMeters + delta * 0.7).toFixed(1)
        );
        const nextFloodedKm2 = Number(
          Math.max(0.8, v.floodedAreaKm2 + delta * 1.1).toFixed(1)
        );

        const autoArmed = v.autoFloodAlertEnabled ?? true;
        const crossedHigher =
          (prevTier === 'Normal' && (nextTier === 'Warning' || nextTier === 'Danger')) ||
          (prevTier === 'Warning' && nextTier === 'Danger');

        let updatedAlerts = v.alerts;
        if (autoArmed && (crossedHigher || forceAutoAlert)) {
          const autoAlert = buildAutomaticFloodAlert(v, updatedGauge, updatedNearby);
          if (autoAlert) {
            updatedAlerts = [autoAlert, ...v.alerts];
            generatedAlertTitle = autoAlert.title;
          }
        }

        return {
          ...v,
          riverGauge: updatedGauge,
          nearbyVillages: updatedNearby,
          peakHazardDepthMeters: nextDepth,
          floodedAreaKm2: nextFloodedKm2,
          severity: nextTier === 'Danger' ? 'Critical' : nextTier === 'Warning' ? 'High' : v.severity,
          alerts: updatedAlerts,
          lastTelemetrySync: 'Live gauge synced now',
        };
      })
    );

    if (generatedAlertTitle) {
      showToast(generatedAlertTitle);
    }
  };

  const handleToggleAutoAlert = (villageId: string) => {
    setVillages((prev) =>
      prev.map((v) => {
        if (v.id !== villageId) return v;
        const nextEnabled = !(v.autoFloodAlertEnabled ?? true);
        showToast(
          `Automatic flood alerts ${nextEnabled ? 'armed' : 'paused'} for ${v.name}.`
        );
        return { ...v, autoFloodAlertEnabled: nextEnabled };
      })
    );
  };

  const handleDispatchPriorityTarget = (
    villageId: string,
    target: SmartRescuePriority
  ) => {
    setVillages((prev) =>
      prev.map((v) => {
        if (v.id !== villageId) return v;
        const updatedTeams = v.rescueTeams.map((team) => {
          if (team.id !== target.recommendedTeamId) return team;
          return {
            ...team,
            status: 'Active On-Site' as const,
            assignedZoneId: target.zoneId || team.assignedZoneId,
            assignedZoneName: target.targetName,
            coords: target.coords,
          };
        });
        return { ...v, rescueTeams: updatedTeams };
      })
    );
    showToast(
      `Dispatched ${target.recommendedTeamName} to ${target.targetName} (Priority ${target.priorityScore}/100).`
    );
  };

  const activeTnRiverProfile = useMemo(
    () => tnRiverProfiles.find((r) => r.id === selectedTnRiverId) || tnRiverProfiles[0],
    [tnRiverProfiles, selectedTnRiverId]
  );

  const fetchLiveHydroWeather = useCallback(async (lat: number, lon: number) => {
    setIsLoadingLiveFeed(true);
    try {
      const res = await fetch(`/api/live-hydro-weather?lat=${lat}&lon=${lon}`);
      if (res.ok) {
        const json: LiveHydroWeatherResponse = await res.json();
        setLiveHydroWeather(json);
      }
    } catch {
      // Non-fatal: UI explicitly shows live feed as unavailable
    } finally {
      setIsLoadingLiveFeed(false);
    }
  }, []);

  useEffect(() => {
    const coords = activeTnRiverProfile?.coords || selectedVillage.coords;
    fetchLiveHydroWeather(coords[0], coords[1]);
  }, [activeTnRiverProfile?.id, selectedVillage.id, fetchLiveHydroWeather]);

  const handleSelectTnRiver = (riverId: TamilNaduRiverId) => {
    setSelectedTnRiverId(riverId);
    setSelectedTnVillageId(null);
    const target = tnRiverProfiles.find((r) => r.id === riverId);
    if (target) {
      if (target.linkedSectorId) {
        setSelectedVillageId(target.linkedSectorId);
      }
      setFocusTarget({ coords: target.coords, zoom: 12, label: target.name, key: Date.now() });
      showToast(
        language === 'ta'
          ? `${target.name} ஆறு தேர்வு செய்யப்பட்டது — ${target.nearbyVillages.length} அருகிலுள்ள கிராமங்கள் காட்டப்படுகின்றன.`
          : `${target.name} River selected — displaying ${target.nearbyVillages.length} nearby villages & flood-risk telemetry.`
      );
    }
  };

  const handleSelectTnVillage = (nv: TamilNaduNearbyVillage, riverId: TamilNaduRiverId) => {
    setSelectedTnRiverId(riverId);
    setSelectedTnVillageId(nv.id);
    setFocusTarget({ coords: nv.coords, zoom: 14, label: nv.name, key: Date.now() });
    showToast(
      language === 'ta'
        ? `${nv.name} (${nv.district}) — ${nv.floodRiskLabel} · முகாம்: ${nv.nearestShelter}`
        : `${nv.name} (${nv.district}) — ${nv.floodRiskLabel} · Nearest Shelter: ${nv.nearestShelter}`
    );
  };

  const handleSelectTnDistrict = (district: string) => {
    setSelectedTnDistrict(district);
    if (district === 'All Tamil Nadu Districts') return;
    const match = tnRiverProfiles.find(
      (r) =>
        r.primaryDistricts.includes(district) ||
        r.nearbyVillages.some((nv) => nv.district === district)
    );
    if (match) {
      setSelectedTnRiverId(match.id);
      setSelectedTnVillageId(null);
      if (match.linkedSectorId) {
        setSelectedVillageId(match.linkedSectorId);
      }
      setFocusTarget({ coords: match.coords, zoom: 12, label: `${district} · ${match.name}`, key: Date.now() });
      showToast(
        language === 'ta'
          ? `${district} மாவட்டம் தேர்வு — ${match.name} ஆறு & அருகிலுள்ள கிராமங்கள் காட்டப்படுகின்றன.`
          : `${district} District selected — auto-loaded ${match.name} River & nearby villages.`
      );
    }
  };

  const handleAdjustTnRiverLevel = (
    riverId: TamilNaduRiverId,
    nextLevelMeters: number
  ) => {
    let alertBanner: string | null = null;
    let alertTamilBanner: string | null = null;

    setTnRiverProfiles((prev) =>
      prev.map((river) => {
        if (river.id !== riverId) return river;
        const prevTier = getRiverAlertTier(river.gauge);
        const updatedGauge = computeUpdatedGauge(river.gauge, nextLevelMeters);
        const nextTier = getRiverAlertTier(updatedGauge);

        const updatedNearby = river.nearbyVillages.map((nv) => {
          const floodStatus = evaluateNearbyFloodStatus(
            nv.elevationAboveBankMeters,
            updatedGauge
          );
          const floodRiskLabel =
            floodStatus === 'Inundated'
              ? ('Critical Flood' as const)
              : floodStatus === 'Cut Off'
                ? ('High Risk' as const)
                : floodStatus === 'Watch'
                  ? ('Moderate Watch' as const)
                  : ('Low / Safe' as const);
          const estimatedWaterDepthM =
            floodStatus === 'Safe'
              ? 0
              : Math.max(
                  0.2,
                  Number(
                    (
                      updatedGauge.currentLevelMeters -
                      updatedGauge.warningLevelMeters +
                      0.85 -
                      nv.elevationAboveBankMeters
                    ).toFixed(1)
                  )
                );
          const affectedHouseholds =
            floodStatus === 'Safe'
              ? 0
              : floodStatus === 'Watch'
                ? Math.round(nv.population * 0.05)
                : floodStatus === 'Cut Off'
                  ? Math.round(nv.population * 0.13)
                  : Math.round(nv.population * 0.21);

          return {
            ...nv,
            floodStatus,
            floodRiskLabel,
            estimatedWaterDepthM,
            affectedHouseholds,
          };
        });

        const crossedHigher =
          (prevTier === 'Normal' && (nextTier === 'Warning' || nextTier === 'Danger')) ||
          (prevTier === 'Warning' && nextTier === 'Danger');

        if (crossedHigher) {
          const atRisk = updatedNearby.filter(
            (n) => n.floodStatus === 'Inundated' || n.floodStatus === 'Cut Off'
          );
          alertBanner = `AUTO-ALERT: ${river.name} River crossed ${nextTier} Mark (${updatedGauge.currentLevelMeters.toFixed(2)}m) — ${atRisk.length} nearby villages flagged.`;
          alertTamilBanner = `தானியங்கி எச்சரிக்கை: ${river.name} ஆறு ${nextTier} அளவை (${updatedGauge.currentLevelMeters.toFixed(2)} மீ) தாண்டியது — ${atRisk.length} கிராமங்கள் அபாயத்தில் உள்ளன.`;
        }

        return {
          ...river,
          gauge: updatedGauge,
          nearbyVillages: updatedNearby,
        };
      })
    );

    if (alertBanner) {
      const target = tnRiverProfiles.find((r) => r.id === riverId);
      setVillages((prev) =>
        prev.map((v) =>
          v.id === selectedVillage.id
            ? {
                ...v,
                alerts: [
                  {
                    id: `tn-auto-${Date.now()}`,
                    title: alertBanner!,
                    tamilTitle: alertTamilBanner || undefined,
                    zoneName: `${target?.name || riverId} Basin (Tamil Nadu)`,
                    severity: 'Critical',
                    timestamp: 'Auto-triggered now',
                    message: `Scenario telemetry crossed threshold. Review nearby villages along ${target?.name || riverId} for immediate evacuation.`,
                    tamilMessage: `${target?.name || riverId} கரையோர கிராம மக்கள் பாதுகாப்பான முகாம்களுக்கு செல்லவும்.`,
                    acknowledged: false,
                    autoGenerated: true,
                  },
                  ...v.alerts,
                ],
              }
            : v
        )
      );
      showToast(language === 'ta' && alertTamilBanner ? alertTamilBanner : alertBanner);
    }
  };

  const selectedRiverGauge = useMemo(
    () => getRiverGaugeForVillage(selectedVillage),
    [selectedVillage]
  );

  const selectedNearbyVillages = useMemo(
    () => getNearbyVillagesForSector(selectedVillage, villages, selectedRiverGauge),
    [selectedVillage, villages, selectedRiverGauge]
  );

  const selectedSmartPriorities = useMemo(
    () =>
      computeSmartRescuePriorities(
        selectedVillage,
        selectedRiverGauge,
        selectedNearbyVillages
      ),
    [selectedVillage, selectedRiverGauge, selectedNearbyVillages]
  );

  const unacknowledgedCount = selectedVillage.alerts.filter((a) => !a.acknowledged).length;
  const pendingSosCount = selectedVillage.sosRequests.filter((s) => s.status === 'Pending').length;
  const activeMissingCount = (selectedVillage.missingPersons || []).filter(
    (m) => m.status !== 'Located Safe'
  ).length;
  const activeRescueTeamsCount = selectedVillage.rescueTeams.filter(
    (team) => team.status !== 'Standby'
  ).length;
  const standbyRescueTeamsCount = selectedVillage.rescueTeams.filter(
    (team) => team.status === 'Standby'
  ).length;
  const estimatedAffectedHouseholds =
    selectedVillage.affectedHouseholds ??
    Math.max(120, Math.round(selectedVillage.affectedPopulation / 4.2));

  const navItems: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: 'operations', label: t.nav.operations, icon: <MapIcon className="w-4 h-4" /> },
    { id: 'river-flood', label: t.nav.riverFlood, icon: <Waves className="w-4 h-4" /> },
    { id: 'model-3d', label: t.nav.model3d, icon: <Box className="w-4 h-4" /> },
    { id: 'food-shelter', label: t.nav.foodShelter, icon: <Utensils className="w-4 h-4" /> },
    { id: 'resources', label: t.nav.resources, icon: <Boxes className="w-4 h-4" /> },
    {
      id: 'sos',
      label: pendingSosCount > 0 ? `${t.nav.sos} (${pendingSosCount})` : t.nav.sos,
      icon: <Radio className="w-4 h-4" />,
    },
    { id: 'imagery', label: t.nav.imagery, icon: <Camera className="w-4 h-4" /> },
    { id: 'rescue', label: t.nav.rescue, icon: <ShieldCheck className="w-4 h-4" /> },
    {
      id: 'alerts',
      label: unacknowledgedCount > 0 ? `${t.nav.alerts} (${unacknowledgedCount})` : t.nav.alerts,
      icon: <BellRing className="w-4 h-4" />,
    },
  ];

  const totalShelterOpen = selectedVillage.facilities
    .filter((f) => f.type === 'Relief Shelter')
    .reduce((acc, f) => acc + (f.capacityTotal - f.capacityUsed), 0);

  const totalShelterCap = selectedVillage.facilities
    .filter((f) => f.type === 'Relief Shelter')
    .reduce((acc, f) => acc + f.capacityTotal, 0);

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/70 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar (272px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Wordmark */}
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('operations')}
            className="text-left whitespace-nowrap cursor-pointer"
          >
            <div className="text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-tight flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
                style={{ backgroundColor: 'var(--tp-accent)' }}
              />
              TerraPulse
            </div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-tight">
              {t.brandSubtitle}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="p-3 space-y-1 border-b border-slate-200 dark:border-slate-800">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'tp-accent-btn font-semibold shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Country + Rural Region / Village Selector */}
        <div className="flex-1 flex flex-col min-h-0 p-3">
          <div className="px-2 pb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Rural Disaster Sectors
            </span>
            <select
              aria-label="Filter sectors by country"
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              className="px-2 py-0.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c} ({villages.filter((v) => v.country === c).length})
                </option>
              ))}
              <option value="All">All Countries</option>
            </select>
          </div>

          <div className="relative mb-2.5">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={villageSearch}
              onChange={(e) => setVillageSearch(e.target.value)}
              placeholder="Filter Indian village or hazard..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:bg-white dark:focus:bg-slate-800"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {filteredVillages.map((village) => {
              const isSelected = village.id === selectedVillage.id;
              return (
                <button
                  key={village.id}
                  type="button"
                  onClick={() => handleSelectVillage(village.id)}
                  className={`w-full text-left p-3 rounded-md border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 dark:bg-slate-800 border-slate-900 dark:border-cyan-500/70 text-white tp-accent-ring'
                      : 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold truncate">{village.name}</span>
                    <StatusBadge label={village.severity} tone={village.severity} />
                  </div>
                  <div
                    className={`mt-1 text-xs truncate ${
                      isSelected ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {village.nearRiverLabel
                      ? `${village.nearRiverLabel} · ${village.region}`
                      : `${village.country} · ${village.region}`}
                  </div>
                  <div
                    className={`mt-1.5 text-xs font-mono-tabular ${
                      isSelected ? 'text-slate-300' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {village.disasterType} · {village.strandedPopulation.toLocaleString()} stranded
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, theme/language + actions on right */}
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md border border-slate-200 dark:border-slate-700 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="font-semibold text-slate-900 dark:text-white lg:hidden shrink-0">
                TerraPulse
              </span>
              <span className="text-slate-300 dark:text-slate-700 lg:hidden" aria-hidden="true">
                /
              </span>
              <span className="text-slate-500 dark:text-slate-400 hidden lg:inline">TerraPulse</span>
              <span className="text-slate-300 dark:text-slate-700 hidden lg:inline" aria-hidden="true">
                /
              </span>
              <span className="text-slate-500 dark:text-slate-400 hidden md:inline truncate">
                {selectedVillage.region}
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden md:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {selectedVillage.name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* EOC 3D Color Theme Switcher */}
            <div className="inline-flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md">
              <Palette className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <select
                aria-label="Select 3D EOC Color Theme"
                value={colorTheme}
                onChange={(e) => setColorTheme(e.target.value as EocColorTheme)}
                className="bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
              >
                <option value="obsidian-cyan" className="bg-slate-900 text-white">
                  Obsidian Cyan (3D)
                </option>
                <option value="emerald-basin" className="bg-slate-900 text-white">
                  Tactical Emerald (3D)
                </option>
                <option value="amber-crisis" className="bg-slate-900 text-white">
                  Amber Crisis (3D)
                </option>
                <option value="daylight-slate" className="bg-white text-slate-900">
                  Daylight Slate
                </option>
              </select>
            </div>

            {/* Language Toggle EN / தமிழ் */}
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md"
              role="group"
              aria-label="Language switcher"
            >
              <Languages className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 ml-1.5 mr-1 hidden sm:inline" />
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  language === 'en'
                    ? 'tp-accent-btn'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('ta')}
                className={`px-2 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  language === 'ta'
                    ? 'tp-accent-btn'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                தமிழ்
              </button>
            </div>

            <button
              type="button"
              onClick={() => setBroadcastOpen(true)}
              className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.actions.broadcastAlert}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rescue')}
              className="hidden sm:inline-flex px-3 py-2 text-xs font-semibold rounded-md tp-accent-btn transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.actions.aiRescuePlan}
            </button>
          </div>
        </header>

        {/* Main Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-6">
          {/* Selected Village Highlight Banner + Visual System Overview + 7-Column KPI Strip */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden tp-card-3d">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch border-b border-slate-200 dark:border-slate-800">
              <div className="lg:col-span-7 px-5 py-4 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                      {selectedVillage.name}
                    </h1>
                    <StatusBadge label={selectedVillage.severity} tone={selectedVillage.severity} />
                    <StatusBadge label={selectedVillage.disasterType} tone="Water" />
                    {selectedVillage.nearRiverLabel && (
                      <StatusBadge label={selectedVillage.nearRiverLabel} tone="Clear" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                    <span>{selectedVillage.districtState}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <CloudRain className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                      {selectedVillage.weatherSummary}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedVillage.lastTelemetrySync}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="quick-country-select"
                      className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
                    >
                      Country:
                    </label>
                    <select
                      id="quick-country-select"
                      value={selectedCountry}
                      onChange={(e) => setSelectedCountry(e.target.value)}
                      className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
                    >
                      {countries.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value="All">All Countries</option>
                    </select>

                    <label
                      htmlFor="quick-village-select"
                      className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap ml-1"
                    >
                      Switch Village:
                    </label>
                    <select
                      id="quick-village-select"
                      value={selectedVillage.id}
                      onChange={(e) => handleSelectVillage(e.target.value)}
                      className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
                    >
                      <optgroup label="India — Rural & Near-River Disaster Sectors">
                        {countryVillages.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                            {v.nearRiverLabel ? ` (${v.nearRiverLabel})` : ''} — {v.districtState} ({v.disasterType})
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('model-3d')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <Box className="w-3.5 h-3.5" />
                      Open 3D Basin Model
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('imagery')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Inspect Drone & Satellite Feed
                    </button>
                  </div>
                </div>
              </div>

              {/* TerraPulse Visual Architecture Showcase */}
              <div className="lg:col-span-5 relative min-h-[190px] lg:min-h-[168px] bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-200 overflow-hidden">
                <img
                  src="/assets/aistudio/image_398bb18b.png"
                  alt="TerraPulse Rural Disaster Intelligence System overview showing satellite mapping, drone survey, AI hazard detection, and rescue dispatch"
                  referrerPolicy="no-referrer"
                  className="w-full h-full lg:h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent flex items-end justify-between gap-3 p-3.5">
                  <div className="text-white min-w-0">
                    <div className="text-xs font-semibold truncate">
                      TerraPulse Satellite, Drone & Rescue Sync
                    </div>
                    <div className="text-[11px] text-slate-200 truncate">
                      End-to-end rural disaster intelligence pipeline
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowOverviewModal(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-slate-900/80 hover:bg-slate-900 border border-white/25 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    aria-label="Expand TerraPulse architecture illustration"
                  >
                    <Maximize2 className="w-3 h-3" />
                    Expand
                  </button>
                </div>
              </div>
            </div>

            {/* 7-Card EOC Quantitative KPI Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
              <div className="p-3.5 sm:px-4">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {t.kpi.affectedPopulation}
                </div>
                <div className="mt-1 text-xl font-bold text-slate-900 dark:text-white font-mono-tabular">
                  {selectedVillage.affectedPopulation.toLocaleString()}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 font-mono-tabular">
                  {selectedVillage.strandedPopulation.toLocaleString()} stranded
                </div>
              </div>

              <div className="p-3.5 sm:px-4">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {t.kpi.affectedHouseholds}
                </div>
                <div className="mt-1 text-xl font-bold text-slate-900 dark:text-white font-mono-tabular">
                  {estimatedAffectedHouseholds.toLocaleString()}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 font-mono-tabular">
                  {selectedVillage.damagedStructures} structures hit
                </div>
              </div>

              <div className="p-3.5 sm:px-4">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {t.kpi.floodExtent}
                </div>
                <div className="mt-1 text-xl font-bold text-slate-900 dark:text-white font-mono-tabular">
                  {selectedVillage.floodedAreaKm2} km²
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 font-mono-tabular">
                  {selectedVillage.peakHazardDepthMeters}m peak · {selectedVillage.farmlandImpactedPercent}% crop
                </div>
              </div>

              <div className="p-3.5 sm:px-4">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {t.kpi.riverStatus}
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="text-xl font-bold text-slate-900 dark:text-white font-mono-tabular">
                    {selectedRiverGauge.currentLevelMeters.toFixed(2)}m
                  </span>
                  <StatusBadge
                    label={getRiverAlertTier(selectedRiverGauge)}
                    tone={
                      getRiverAlertTier(selectedRiverGauge) === 'Danger'
                        ? 'Critical'
                        : getRiverAlertTier(selectedRiverGauge) === 'Warning'
                          ? 'High'
                          : 'Clear'
                    }
                  />
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 truncate">
                  {selectedRiverGauge.riverName} (Demo)
                </div>
              </div>

              <div className="p-3.5 sm:px-4">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {t.kpi.sosReports}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('sos')}
                    className="text-[11px] font-medium text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    Open
                  </button>
                </div>
                <div className="mt-1 text-xl font-bold text-red-700 dark:text-red-400 font-mono-tabular">
                  {pendingSosCount} SOS · {activeMissingCount} Miss
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 font-mono-tabular">
                  {selectedVillage.sosRequests.length} beacons logged
                </div>
              </div>

              <div className="p-3.5 sm:px-4">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {t.kpi.rescueTeams}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('alerts')}
                    className="text-[11px] font-medium text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    Units
                  </button>
                </div>
                <div className="mt-1 text-xl font-bold text-slate-900 dark:text-white font-mono-tabular">
                  {selectedVillage.rescueTeams.length} Teams
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 font-mono-tabular">
                  {activeRescueTeamsCount} active · {standbyRescueTeamsCount} standby
                </div>
              </div>

              <div className="p-3.5 sm:px-4">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {t.kpi.shelterCapacity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('food-shelter')}
                    className="text-[11px] font-medium text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    Assign
                  </button>
                </div>
                <div className="mt-1 text-xl font-bold text-emerald-700 dark:text-emerald-400 font-mono-tabular">
                  {totalShelterOpen.toLocaleString()} Open
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400 font-mono-tabular">
                  of {totalShelterCap.toLocaleString()} beds ({selectedVillage.facilities.filter((f) => f.type === 'Relief Shelter').length} camps)
                </div>
              </div>
            </div>

            {/* Data Accuracy & Source Transparency Strip */}
            <div className="px-4 py-2 bg-slate-900 text-slate-200 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-white">{t.dataHonesty.bannerTitle}</span>
                <StatusBadge
                  label={
                    liveHydroWeather?.weather.status === 'live'
                      ? 'LIVE: OPEN-METEO WEATHER & GLOFAS'
                      : 'LIVE API: CHECKING / UNAVAILABLE'
                  }
                  tone={liveHydroWeather?.weather.status === 'live' ? 'Clear' : 'High'}
                />
                <StatusBadge label="DEMO: SCENARIO GAUGES & VILLAGES" tone="Neutral" />
                <StatusBadge label="UNAVAILABLE: TN WRD / CWC LIVE FEED" tone="Neutral" />
              </div>
              <span className="text-slate-400 font-mono-tabular">
                {liveHydroWeather?.fetchedAt
                  ? `API synced ${new Date(liveHydroWeather.fetchedAt).toLocaleTimeString()}`
                  : 'Syncing Open-Meteo...'}
              </span>
            </div>
          </section>

          {/* View Switcher Content */}
          {activeTab === 'operations' && (
            <div className="space-y-6">
              {/* Smart River Level Monitoring + Nearby Village Detection + Auto-Alert Strip */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 tp-card-3d">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 min-w-0">
                  <div className="flex items-center gap-2">
                    <Waves className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {selectedRiverGauge.riverName}:
                    </span>
                    <span className="text-xs font-bold font-mono-tabular text-slate-900 dark:text-white">
                      {selectedRiverGauge.currentLevelMeters.toFixed(2)}m
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                      (Danger {selectedRiverGauge.dangerLevelMeters.toFixed(2)}m ·{' '}
                      {selectedRiverGauge.riseRateCmPerHour >= 0
                        ? `+${selectedRiverGauge.riseRateCmPerHour}`
                        : selectedRiverGauge.riseRateCmPerHour}{' '}
                      cm/hr)
                    </span>
                    <StatusBadge
                      label={getRiverAlertTier(selectedRiverGauge)}
                      tone={
                        getRiverAlertTier(selectedRiverGauge) === 'Danger'
                          ? 'Critical'
                          : getRiverAlertTier(selectedRiverGauge) === 'Warning'
                            ? 'High'
                            : 'Clear'
                      }
                    />
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
                    {selectedNearbyVillages.length} nearby villages ·{' '}
                    {
                      selectedNearbyVillages.filter(
                        (nv) => nv.floodStatus === 'Inundated' || nv.floodStatus === 'Cut Off'
                      ).length
                    }{' '}
                    flooded/cut off · Top Priority:{' '}
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {selectedSmartPriorities[0]?.targetName} ({selectedSmartPriorities[0]?.priorityScore}/100)
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      handleAdjustRiverLevel(
                        selectedVillage.id,
                        selectedRiverGauge.currentLevelMeters + 0.35,
                        true
                      )
                    }
                    className="px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/80 rounded hover:bg-red-100 dark:hover:bg-red-900/60 cursor-pointer whitespace-nowrap"
                  >
                    +0.35m Surge & Auto-Alert
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('river-flood')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded tp-accent-btn cursor-pointer whitespace-nowrap"
                  >
                    Open River & Flood AI
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </section>

              {/* Interactive GIS Map + High-Risk Zones Panel */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-8">
                  <DisasterMap
                    villages={villages}
                    selectedVillage={selectedVillage}
                    onSelectVillage={handleSelectVillage}
                    focusTarget={focusTarget}
                    onDispatchToZone={handleDispatchToZone}
                    riverGauge={selectedRiverGauge}
                    nearbyVillages={selectedNearbyVillages}
                    tnRiverProfile={activeTnRiverProfile}
                    tnRiverProfiles={tnRiverProfiles}
                    onSelectTnRiver={handleSelectTnRiver}
                    onSelectTnVillage={handleSelectTnVillage}
                    language={language}
                    heightClass="h-[460px] sm:h-[540px]"
                  />
                </div>

                {/* High-Risk Zones & Stranded Clusters */}
                <div className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden tp-card-3d">
                  <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      High-Risk Village Zones
                    </h2>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                      {selectedVillage.riskZones.length} active
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {selectedVillage.riskZones.map((zone) => (
                      <div key={zone.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleLocateOnMap(zone.center, zone.name)}
                            className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-cyan-600 dark:hover:text-cyan-400 text-left cursor-pointer"
                          >
                            {zone.name}
                          </button>
                          <StatusBadge label={zone.riskLevel} tone={zone.riskLevel} />
                        </div>

                        <div className="text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
                          {zone.strandedCount.toLocaleString()} stranded · {zone.vulnerableCount} vulnerable ·{' '}
                          {zone.hazardMetricLabel}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Access: {zone.accessStatus}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleLocateOnMap(zone.center, zone.name)}
                              className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              Zoom
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDispatchToZone(zone.id)}
                              className="px-2.5 py-1 text-xs font-semibold rounded tp-accent-btn cursor-pointer"
                            >
                              Dispatch
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tamil Nadu District Selection, 5-River Selection, Nearby Villages & Rainfall Monitor */}
              <TamilNaduRiverMonitorPanel
                profiles={tnRiverProfiles}
                selectedDistrict={selectedTnDistrict}
                selectedRiverId={selectedTnRiverId}
                selectedTnVillageId={selectedTnVillageId}
                language={language}
                liveHydroWeather={liveHydroWeather}
                isLoadingLiveFeed={isLoadingLiveFeed}
                onRefreshLiveFeed={() =>
                  fetchLiveHydroWeather(
                    activeTnRiverProfile.coords[0],
                    activeTnRiverProfile.coords[1]
                  )
                }
                onSelectDistrict={handleSelectTnDistrict}
                onSelectRiver={handleSelectTnRiver}
                onSelectTnVillage={handleSelectTnVillage}
                onAdjustTnRiverLevel={handleAdjustTnRiverLevel}
                onLocateCoords={handleLocateOnMap}
              />

              {/* Interactive 3D River Basin, Flood Level & Food Shelter Digital Twin */}
              <Terrain3DModelView
                tnRiver={activeTnRiverProfile}
                tnRiverProfiles={tnRiverProfiles}
                onSelectTnRiver={handleSelectTnRiver}
                onAdjustTnRiverLevel={handleAdjustTnRiverLevel}
                villageName={selectedVillage.name}
                shelterCapacityOpen={totalShelterOpen}
                language={language}
                heightClass="h-[380px] sm:h-[430px]"
                compact
              />

              {/* Three-Column Rural Operational Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                {/* 1. Nearby Hospitals, Shelters & Safe Routes */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden tp-card-3d">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Hospitals, Shelters & Routes
                    </h2>
                    <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-xs">
                      {(['all', 'facilities', 'routes'] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setFacilityFilter(tab)}
                          className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                            facilityFilter === tab
                              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white font-medium shadow-xs'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {(facilityFilter === 'all' || facilityFilter === 'facilities') &&
                      selectedVillage.facilities.map((fac) => (
                        <div key={fac.id} className="p-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {fac.type === 'Hospital' ? (
                                <HeartPulse className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                              ) : (
                                <Home className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              )}
                              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {fac.name}
                              </span>
                            </div>
                            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                              {fac.distanceKm} km · {fac.capacityUsed}/{fac.capacityTotal} used · {fac.routeStatus}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleLocateOnMap(fac.coords, fac.name)}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                            aria-label={`Locate ${fac.name} on map`}
                          >
                            <MapPin className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                    {(facilityFilter === 'all' || facilityFilter === 'routes') &&
                      selectedVillage.safeRoutes.map((route) => (
                        <div key={route.id} className="p-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <Navigation className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {route.name}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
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
                              <span>
                                {route.distanceKm} km
                                {route.etaMinutes ? ` · ${route.etaMinutes}m` : ''}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleLocateOnMap(route.path[0], route.name)}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                            aria-label={`Inspect ${route.name} on map`}
                          >
                            <MapPin className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                  </div>
                </div>

                {/* 2. Satellite & Drone Image Snapshot */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col tp-card-3d">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Drone & Satellite Scan
                    </h2>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {selectedVillage.imagery.capturedAt}
                    </span>
                  </div>

                  <div className="relative aspect-video bg-slate-900">
                    <img
                      src={selectedVillage.imagery.imageUrl}
                      alt={`Aerial reconnaissance frame for ${selectedVillage.name}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 text-white">
                      <div className="text-xs font-semibold">{selectedVillage.imagery.captureTitle}</div>
                      <div className="text-[11px] text-slate-200 font-mono-tabular mt-0.5">
                        {selectedVillage.imagery.damagedBuildingsCount} damaged buildings ·{' '}
                        {selectedVillage.imagery.strandedPeopleCount} people ·{' '}
                        {selectedVillage.imagery.strandedVehiclesCount} vehicles
                      </div>
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {selectedVillage.imagery.severitySummary}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('imagery')}
                      className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
                    >
                      Open Aerial Detection Workspace
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 3. AI Rescue Priorities & Active Alerts */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col tp-card-3d">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      AI Priorities & Alerts
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('rescue')}
                      className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                    >
                      Full Plan
                    </button>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {selectedVillage.recommendations[0] && (
                      <div className="p-4 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                          <Sparkles className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                          <span>Top AI Priority: {selectedVillage.recommendations[0].title}</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {selectedVillage.recommendations[0].rationale}
                        </p>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                            {selectedVillage.recommendations[0].recommendedTeamName}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleDispatchRecommendation(
                                selectedVillage.id,
                                selectedVillage.recommendations[0].id
                              )
                            }
                            disabled={selectedVillage.recommendations[0].dispatched}
                            className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${
                              selectedVillage.recommendations[0].dispatched
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                : 'tp-accent-btn'
                            }`}
                          >
                            {selectedVillage.recommendations[0].dispatched ? 'Dispatched' : 'Dispatch Now'}
                          </button>
                        </div>
                      </div>
                    )}

                    {selectedVillage.alerts.slice(0, 2).map((alert) => (
                      <div key={alert.id} className="p-3.5 flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <StatusBadge label={alert.severity} tone={alert.severity} />
                            <span className="text-xs text-slate-400">{alert.timestamp}</span>
                          </div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {language === 'ta' && alert.tamilTitle ? alert.tamilTitle : alert.title}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                            {language === 'ta' && alert.tamilMessage
                              ? alert.tamilMessage
                              : alert.message}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAcknowledgeAlert(selectedVillage.id, alert.id)}
                          disabled={alert.acknowledged}
                          className={`p-1.5 rounded border shrink-0 cursor-pointer ${
                            alert.acknowledged
                              ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                              : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                          }`}
                          aria-label="Acknowledge alert"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                      <Users className="w-3.5 h-3.5" />
                      {selectedVillage.rescueTeams.filter((t) => t.status === 'Active On-Site').length} units on-site
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('alerts')}
                      className="font-medium text-slate-900 dark:text-slate-100 hover:underline cursor-pointer"
                    >
                      Manage Alerts & Teams
                    </button>
                  </div>
                </div>
              </div>

              {/* Smart Resource Allocation Snapshot on Main Dashboard */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden tp-card-3d">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Smart Resource Allocation — {selectedVillage.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Available, assigned, and remaining inventory across rescue teams, medical units, vehicles, supplies, relief kits, and shelters.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('resources')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md tp-accent-btn whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open Full Resource Console
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-slate-200 dark:bg-slate-800">
                  {selectedVillage.resources.slice(0, 6).map((item) => {
                    const remaining = Math.max(0, item.totalAvailable - item.assignedCount);
                    return (
                      <div key={item.id} className="bg-white dark:bg-slate-900 p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                              {item.category}
                            </div>
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {item.name}
                            </div>
                          </div>
                          <select
                            aria-label={`Coordinator status for ${item.name}`}
                            value={item.status}
                            onChange={(e) =>
                              handleUpdateResource(selectedVillage.id, {
                                ...item,
                                status: e.target.value as ResourceOperationalStatus,
                                lastUpdatedBy: 'R. Verma (District Coordinator)',
                                lastUpdatedAt: 'Just now',
                              })
                            }
                            className="px-2 py-1 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer shrink-0"
                          >
                            <option value="Available">Available</option>
                            <option value="Assigned">Assigned</option>
                            <option value="Partially Allocated">Partially Allocated</option>
                            <option value="Low Stock">Low Stock</option>
                            <option value="Maintenance">Maintenance</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-1 text-xs font-mono-tabular">
                          <div>
                            <div className="text-slate-500 dark:text-slate-400">Available</div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {item.totalAvailable.toLocaleString()}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500 dark:text-slate-400">Assigned</div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {item.assignedCount.toLocaleString()}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500 dark:text-slate-400">Remaining</div>
                            <div
                              className={`font-semibold ${
                                remaining === 0
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                              }`}
                            >
                              {remaining.toLocaleString()}
                            </div>
                          </div>
                        </div>

                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          Zone: {item.assignedZoneName} · {item.lastUpdatedAt}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Household SOS Beacons & India Helplines Strip */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden tp-card-3d">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Household SOS Beacons & India Helplines — {selectedVillage.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-tabular">
                      NDRF: 011-24363260 · Disaster Helpline: 1070 · District Ops: 1077 · Ambulance: 108
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('sos')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Log / Manage SOS Beacons
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {selectedVillage.sosRequests.map((sos) => (
                    <div
                      key={sos.id}
                      className="p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {sos.callerName}
                          </span>
                          <StatusBadge
                            label={sos.status}
                            tone={
                              sos.status === 'Pending'
                                ? 'Critical'
                                : sos.status === 'Dispatched'
                                  ? 'High'
                                  : 'Clear'
                            }
                          />
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                            {sos.peopleCount} people · {sos.phone}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {sos.wardName} · {sos.medicalPriority}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleLocateOnMap(sos.coords, sos.callerName)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          Locate
                        </button>
                        {sos.status === 'Pending' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateSosStatus(selectedVillage.id, sos.id, 'Dispatched')
                            }
                            className="px-2.5 py-1 text-xs font-semibold rounded tp-accent-btn cursor-pointer"
                          >
                            Dispatch
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Food & Shelter Selection Quick Console + Camp Photo */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden tp-card-3d">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Food & Shelter Selection — {selectedVillage.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-tabular">
                      {totalShelterOpen.toLocaleString()} shelter beds open ·{' '}
                      {Math.max(
                        0,
                        (selectedVillage.resources.find((r) => r.category === 'Food & Water Supplies')
                          ?.totalAvailable || 0) -
                          (selectedVillage.resources.find((r) => r.category === 'Food & Water Supplies')
                            ?.assignedCount || 0)
                      ).toLocaleString()}{' '}
                      food & water packs ready · {(selectedVillage.foodShelterAllocations || []).length} confirmed selections
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('food-shelter')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md tp-accent-btn whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Utensils className="w-3.5 h-3.5" />
                    Select Food & Shelter
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {/* Relief Camp Visual Preview */}
                  <div className="lg:col-span-5 relative aspect-video lg:aspect-auto min-h-[210px] bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-hidden">
                    {shelterImgFailed ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-slate-200 p-6 text-center">
                        <Home className="w-9 h-9 text-emerald-400 mb-2" />
                        <p className="text-xs font-semibold">
                          Elevated Relief Shelter & Community Kitchen
                        </p>
                      </div>
                    ) : (
                      <img
                        src={foodShelterCampImg}
                        alt="Elevated Tamil Nadu concrete flood relief camp and community kitchen with water tanks and solar floodlights"
                        referrerPolicy="no-referrer"
                        onError={() => setShelterImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3.5 text-white">
                      <div className="text-xs font-semibold">
                        Elevated Relief Shelter & Community Kitchen
                      </div>
                      <div className="text-[11px] text-slate-200 font-mono-tabular mt-0.5">
                        Hot meals, 7-day dry rations & {totalShelterOpen.toLocaleString()} beds open
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-7 divide-y divide-slate-200 dark:divide-slate-800">
                    {selectedVillage.facilities
                      .filter((f) => f.type === 'Relief Shelter')
                      .map((shelter) => {
                        const openBeds = Math.max(0, shelter.capacityTotal - shelter.capacityUsed);
                        return (
                          <div
                            key={shelter.id}
                            className="p-4 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <Home className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                  {shelter.name}
                                </span>
                                <StatusBadge
                                  label={`${openBeds} beds free`}
                                  tone={openBeds > 50 ? 'Clear' : 'High'}
                                />
                              </div>
                              <div className="text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
                                {shelter.distanceKm} km away · {shelter.capacityUsed}/{shelter.capacityTotal} occupied · {shelter.routeStatus}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleLocateOnMap(shelter.coords, shelter.name)}
                                className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                Locate
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveTab('food-shelter')}
                                className="px-2.5 py-1 text-xs font-semibold rounded tp-accent-btn cursor-pointer"
                              >
                                Assign Food & Beds
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'river-flood' && (
            <RiverFloodIntelligenceView
              villages={villages}
              village={selectedVillage}
              language={language}
              liveHydroWeather={liveHydroWeather}
              isLoadingLiveFeed={isLoadingLiveFeed}
              onRefreshLiveFeed={() =>
                fetchLiveHydroWeather(
                  activeTnRiverProfile.coords[0],
                  activeTnRiverProfile.coords[1]
                )
              }
              selectedTnVillageId={selectedTnVillageId}
              onSelectTnVillage={handleSelectTnVillage}
              onSelectVillage={handleSelectVillage}
              onAdjustRiverLevel={handleAdjustRiverLevel}
              onToggleAutoAlert={handleToggleAutoAlert}
              onAcknowledgeAlert={handleAcknowledgeAlert}
              onDispatchToZone={handleDispatchToZone}
              onDispatchPriorityTarget={handleDispatchPriorityTarget}
              onOpenAiRescueTab={() => setActiveTab('rescue')}
              tnRiverProfiles={tnRiverProfiles}
              selectedTnDistrict={selectedTnDistrict}
              selectedTnRiverId={selectedTnRiverId}
              onSelectTnDistrict={handleSelectTnDistrict}
              onSelectTnRiver={handleSelectTnRiver}
              onAdjustTnRiverLevel={handleAdjustTnRiverLevel}
            />
          )}

          {activeTab === 'model-3d' && (
            <Terrain3DModelView
              tnRiver={activeTnRiverProfile}
              tnRiverProfiles={tnRiverProfiles}
              onSelectTnRiver={handleSelectTnRiver}
              onAdjustTnRiverLevel={handleAdjustTnRiverLevel}
              villageName={selectedVillage.name}
              shelterCapacityOpen={totalShelterOpen}
              language={language}
              heightClass="h-[540px] sm:h-[620px]"
            />
          )}

          {activeTab === 'food-shelter' && (
            <FoodShelterView
              key={selectedVillage.id}
              village={selectedVillage}
              onAllocateFoodShelter={handleAllocateFoodShelter}
              onLocateCoords={handleLocateOnMap}
            />
          )}

          {activeTab === 'resources' && (
            <ResourceAllocationView
              village={selectedVillage}
              onUpdateResource={handleUpdateResource}
              onAddResource={handleAddResource}
            />
          )}

          {activeTab === 'sos' && (
            <SosTrackerPanel
              village={selectedVillage}
              language={language}
              onAddSos={handleAddSos}
              onUpdateSosStatus={handleUpdateSosStatus}
              onAddNeed={handleAddHouseholdNeed}
              onToggleNeedFulfilled={handleToggleHouseholdNeed}
              onAddMissingPerson={handleAddMissingPerson}
              onUpdateMissingStatus={handleUpdateMissingStatus}
              onLocateCoords={handleLocateOnMap}
            />
          )}

          {activeTab === 'imagery' && (
            <ImageryAnalysisView
              village={selectedVillage}
              onUpdateImagery={handleUpdateImagery}
            />
          )}

          {activeTab === 'rescue' && (
            <RescuePlannerView
              village={selectedVillage}
              onUpdateRecommendations={handleUpdateRecommendations}
              onDispatchRecommendation={handleDispatchRecommendation}
              onLocateCoords={handleLocateOnMap}
            />
          )}

          {activeTab === 'alerts' && (
            <AlertsView
              village={selectedVillage}
              language={language}
              onAcknowledgeAlert={handleAcknowledgeAlert}
              onOpenBroadcast={() => setBroadcastOpen(true)}
              onLocateCoords={handleLocateOnMap}
              onReassignTeam={handleReassignTeam}
            />
          )}
        </main>
      </div>

      {/* Broadcast Alert Modal */}
      <BroadcastAlertModal
        isOpen={broadcastOpen}
        village={selectedVillage}
        language={language}
        onClose={() => setBroadcastOpen(false)}
        onPublish={handlePublishAlert}
      />

      {/* Full-View Architecture Image Modal */}
      {showOverviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="TerraPulse System Overview"
          onClick={() => setShowOverviewModal(false)}
        >
          <div
            className="w-full max-w-5xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  TerraPulse – Rural Disaster Intelligence Operations Overview
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Coordinating orbital satellite telemetry, UAV drone reconnaissance, AI risk mapping, and field rescue units
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOverviewModal(false)}
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close overview modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-950 aspect-video w-full">
              <img
                src="/assets/aistudio/image_398bb18b.png"
                alt="TerraPulse Rural Disaster Intelligence Operations Overview"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Action Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-md shadow-lg border border-cyan-500/40 text-xs font-medium flex items-center gap-2.5"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
