import React, { useState } from 'react';
import {
  PhoneCall,
  Plus,
  MapPin,
  CheckCircle2,
  Radio,
  ShieldAlert,
  X,
  UserSearch,
  PackageCheck,
} from 'lucide-react';
import {
  AppLanguage,
  EmergencyNeedCategory,
  HouseholdEmergencyNeed,
  MissingPersonReport,
  RuralVillage,
  SeverityLevel,
  SosBeacon,
} from '../types/disaster';
import { StatusBadge } from './StatusBadge';

interface SosTrackerPanelProps {
  village: RuralVillage;
  language?: AppLanguage;
  onAddSos: (villageId: string, beacon: SosBeacon) => void;
  onUpdateSosStatus: (
    villageId: string,
    sosId: string,
    status: SosBeacon['status']
  ) => void;
  onAddNeed?: (villageId: string, need: HouseholdEmergencyNeed) => void;
  onToggleNeedFulfilled?: (villageId: string, needId: string) => void;
  onAddMissingPerson?: (villageId: string, report: MissingPersonReport) => void;
  onUpdateMissingStatus?: (
    villageId: string,
    reportId: string,
    status: MissingPersonReport['status']
  ) => void;
  onLocateCoords: (coords: [number, number], label: string) => void;
}

const NEED_CATEGORIES: EmergencyNeedCategory[] = [
  'Clean Water & Food',
  'Medical / Oxygen',
  'Infant & Maternal Care',
  'Elderly Evacuation',
  'Shelter & Bedding',
];

export const SosTrackerPanel: React.FC<SosTrackerPanelProps> = ({
  village,
  language = 'en',
  onAddSos,
  onUpdateSosStatus,
  onAddNeed,
  onToggleNeedFulfilled,
  onAddMissingPerson,
  onUpdateMissingStatus,
  onLocateCoords,
}) => {
  const isTa = language === 'ta';

  // SOS Form state
  const [showForm, setShowForm] = useState(false);
  const [callerName, setCallerName] = useState('');
  const [phone, setPhone] = useState('');
  const [wardName, setWardName] = useState(village.riskZones[0]?.name || village.name);
  const [peopleCount, setPeopleCount] = useState(4);
  const [medicalPriority, setMedicalPriority] = useState('');

  // Household Need Form state
  const [showNeedForm, setShowNeedForm] = useState(false);
  const [needHousehold, setNeedHousehold] = useState('');
  const [needWard, setNeedWard] = useState(village.riskZones[0]?.name || village.name);
  const [needCategory, setNeedCategory] = useState<EmergencyNeedCategory>('Clean Water & Food');
  const [needUrgency, setNeedUrgency] = useState<SeverityLevel>('High');
  const [needDetails, setNeedDetails] = useState('');

  // Missing Person Form state
  const [showMissingForm, setShowMissingForm] = useState(false);
  const [missingName, setMissingName] = useState('');
  const [missingAge, setMissingAge] = useState(45);
  const [missingLastSeen, setMissingLastSeen] = useState(village.riskZones[0]?.name || village.name);
  const [missingPhone, setMissingPhone] = useState('');
  const [missingDescription, setMissingDescription] = useState('');

  const householdNeeds = village.householdNeeds || [];
  const missingPersons = village.missingPersons || [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!callerName.trim() || !phone.trim()) return;

    const matchedZone = village.riskZones.find((z) => z.name === wardName);
    const baseCoords = matchedZone ? matchedZone.center : village.coords;
    const jitterLat = (Math.random() - 0.5) * 0.004;
    const jitterLng = (Math.random() - 0.5) * 0.004;

    onAddSos(village.id, {
      id: `sos-${Date.now()}`,
      callerName: callerName.trim(),
      phone: phone.trim(),
      wardName,
      peopleCount: Math.max(1, Number(peopleCount) || 1),
      medicalPriority: medicalPriority.trim() || 'Stranded household requesting evacuation',
      status: 'Pending',
      reportedAt: 'Just now',
      coords: [baseCoords[0] + jitterLat, baseCoords[1] + jitterLng],
    });

    setCallerName('');
    setPhone('');
    setMedicalPriority('');
    setShowForm(false);
  };

  const handleNeedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddNeed || !needHousehold.trim() || !needDetails.trim()) return;

    onAddNeed(village.id, {
      id: `need-${Date.now()}`,
      householdName: needHousehold.trim(),
      wardName: needWard,
      needCategory,
      urgency: needUrgency,
      details: needDetails.trim(),
      fulfilled: false,
      reportedAt: 'Just now',
    });

    setNeedHousehold('');
    setNeedDetails('');
    setShowNeedForm(false);
  };

  const handleMissingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddMissingPerson || !missingName.trim() || !missingPhone.trim()) return;

    const matchedZone = village.riskZones.find((z) => z.name === missingLastSeen);
    const baseCoords = matchedZone ? matchedZone.center : village.coords;
    const jitterLat = (Math.random() - 0.5) * 0.004;
    const jitterLng = (Math.random() - 0.5) * 0.004;

    onAddMissingPerson(village.id, {
      id: `mp-${Date.now()}`,
      personName: missingName.trim(),
      age: Math.max(1, Number(missingAge) || 30),
      lastSeenLocation: missingLastSeen,
      description: missingDescription.trim() || 'Last seen near river bank during water rise.',
      reporterPhone: missingPhone.trim(),
      status: 'Missing',
      reportedAt: 'Just now',
      coords: [baseCoords[0] + jitterLat, baseCoords[1] + jitterLng],
    });

    setMissingName('');
    setMissingPhone('');
    setMissingDescription('');
    setShowMissingForm(false);
  };

  return (
    <div className="space-y-6">
      {/* India & Tamil Nadu Disaster Helplines Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {isTa
                ? `SOS அவசர சமிக்ஞைகள், குடும்ப தேவைகள் & காணாமல் போனோர் — ${village.name}`
                : `Rural SOS, Household Needs & Missing-Person Desk — ${village.name}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {village.districtState} ·{' '}
              {isTa
                ? 'அவசர உதவி எண்கள், குடும்ப அத்தியாவசிய தேவைகள் & காணாமல் போனோர் கண்காணிப்பு'
                : 'Live household rescue beacons, urgent needs identification & missing-person tracking'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showForm
              ? isTa
                ? 'படிவத்தை மூடு'
                : 'Close SOS Form'
              : isTa
                ? 'புதிய SOS பதிவு செய்'
                : 'Log Household SOS'}
          </button>
        </div>

        {/* Helpline Numbers */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <div className="p-3.5 sm:px-5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {isTa ? 'NDRF கட்டுப்பாட்டு அறை' : 'NDRF Control Room (India)'}
            </div>
            <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono-tabular flex items-center gap-1.5">
              <PhoneCall className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
              011-24363260
            </div>
          </div>
          <div className="p-3.5 sm:px-5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {isTa ? 'மாநில பேரிடர் உதவி (TNSDMA)' : 'State Disaster Helpline (TN)'}
            </div>
            <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono-tabular">
              1070 (Toll-Free)
            </div>
          </div>
          <div className="p-3.5 sm:px-5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {isTa ? 'மாவட்ட அவசர கட்டுப்பாடு' : 'District Emergency Ops'}
            </div>
            <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono-tabular">
              1077 / 112
            </div>
          </div>
          <div className="p-3.5 sm:px-5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {isTa ? 'மருத்துவ & படகு ஆம்புலன்ஸ்' : 'Medical & Boat Ambulance'}
            </div>
            <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono-tabular">
              108 Emergency
            </div>
          </div>
        </div>
      </div>

      {/* Log New SOS Request Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4 tp-card-3d"
        >
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isTa ? 'புதிய குடும்ப SOS சமிக்ஞை பதிவு' : 'Register New Household SOS Distress Signal'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Caller / Household Name
              </label>
              <input
                type="text"
                required
                value={callerName}
                onChange={(e) => setCallerName(e.target.value)}
                placeholder="e.g. Karthik Family"
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Contact Phone
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91-98XXX-XXXXX"
                className="w-full px-3 py-2 text-xs font-mono-tabular border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Village Ward / Zone
              </label>
              <select
                value={wardName}
                onChange={(e) => setWardName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                {village.riskZones.map((z) => (
                  <option key={z.id} value={z.name}>
                    {z.name}
                  </option>
                ))}
                <option value={village.name}>{village.name}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                People Stranded
              </label>
              <input
                type="number"
                min={1}
                required
                value={peopleCount}
                onChange={(e) => setPeopleCount(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono-tabular border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[240px]">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Medical or Urgent Need
              </label>
              <input
                type="text"
                value={medicalPriority}
                onChange={(e) => setMedicalPriority(e.target.value)}
                placeholder="Elderly mobility support, infant supplies, roof extraction..."
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:tp-accent-btn rounded-md hover:bg-slate-800 cursor-pointer"
            >
              Pin SOS Beacon on Map
            </button>
          </div>
        </form>
      )}

      {/* SOS Beacons List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-red-600 dark:text-red-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isTa ? 'செயலில் உள்ள SOS சமிக்ஞைகள்' : 'Active SOS Distress Signals'}
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            {village.sosRequests.length} beacons
          </span>
        </div>

        {village.sosRequests.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No active household SOS signals logged for {village.name}.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {village.sosRequests.map((sos) => (
              <div
                key={sos.id}
                className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{sos.callerName}</span>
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
                    {sos.wardName} · Reported {sos.reportedAt}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300">{sos.medicalPriority}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLocateCoords(sos.coords, sos.callerName)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Locate
                  </button>

                  {sos.status === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => onUpdateSosStatus(village.id, sos.id, 'Dispatched')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 dark:tp-accent-btn rounded-md hover:bg-slate-800 cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Dispatch Rescue
                    </button>
                  )}

                  {sos.status !== 'Rescued' && (
                    <button
                      type="button"
                      onClick={() => onUpdateSosStatus(village.id, sos.id, 'Rescued')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-md hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Rescued
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Two-Column: Household Emergency Needs Identification & Missing-Person Reporting */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Household Emergency Needs Identification */}
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isTa
                    ? 'குடும்ப அவசர தேவைகள் கண்டறிதல்'
                    : 'Household Emergency Needs Identification'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {householdNeeds.filter((n) => !n.fulfilled).length} open ·{' '}
                  {householdNeeds.filter((n) => n.fulfilled).length} fulfilled
                </p>
              </div>
            </div>

            {onAddNeed && (
              <button
                type="button"
                onClick={() => setShowNeedForm((p) => !p)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 dark:tp-accent-btn rounded-md hover:bg-slate-800 cursor-pointer"
              >
                {showNeedForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                {showNeedForm ? 'Close' : isTa ? 'தேவை சேர்' : 'Log Household Need'}
              </button>
            )}
          </div>

          {showNeedForm && onAddNeed && (
            <form
              onSubmit={handleNeedSubmit}
              className="p-4 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={needHousehold}
                  onChange={(e) => setNeedHousehold(e.target.value)}
                  placeholder="Household / Cluster name"
                  className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
                <select
                  value={needWard}
                  onChange={(e) => setNeedWard(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {village.riskZones.map((z) => (
                    <option key={z.id} value={z.name}>
                      {z.name}
                    </option>
                  ))}
                  <option value={village.name}>{village.name}</option>
                </select>
                <select
                  value={needCategory}
                  onChange={(e) => setNeedCategory(e.target.value as EmergencyNeedCategory)}
                  className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {NEED_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <select
                  value={needUrgency}
                  onChange={(e) => setNeedUrgency(e.target.value as SeverityLevel)}
                  className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Moderate">Moderate</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  value={needDetails}
                  onChange={(e) => setNeedDetails(e.target.value)}
                  placeholder="Specify insulin, drinking water cans, infant milk, boat extraction..."
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 dark:tp-accent-btn rounded hover:bg-blue-700 cursor-pointer shrink-0"
                >
                  Save Need
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {householdNeeds.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No household emergency needs logged yet for {village.name}.
              </div>
            ) : (
              householdNeeds.map((need) => (
                <div key={need.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {need.householdName}
                      </span>
                      <StatusBadge
                        label={need.fulfilled ? 'Fulfilled' : need.urgency}
                        tone={need.fulfilled ? 'Clear' : need.urgency}
                      />
                      <StatusBadge label={need.needCategory} tone="Water" />
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {need.wardName} · {need.reportedAt}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300">{need.details}</p>
                  </div>

                  {onToggleNeedFulfilled && (
                    <button
                      type="button"
                      onClick={() => onToggleNeedFulfilled(village.id, need.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded border shrink-0 cursor-pointer ${
                        need.fulfilled
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                          : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      {need.fulfilled ? 'Fulfilled' : 'Mark Fulfilled'}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Missing-Person Reporting & Tracking */}
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden tp-card-3d">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserSearch className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isTa
                    ? 'காணாமல் போனோர் புகார் & தேடல் கண்காணிப்பு'
                    : 'Missing-Person Reporting & Tracking'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {missingPersons.filter((m) => m.status !== 'Located Safe').length} active search ·{' '}
                  {missingPersons.filter((m) => m.status === 'Located Safe').length} located safe
                </p>
              </div>
            </div>

            {onAddMissingPerson && (
              <button
                type="button"
                onClick={() => setShowMissingForm((p) => !p)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-amber-600 rounded-md hover:bg-amber-700 cursor-pointer"
              >
                {showMissingForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                {showMissingForm ? 'Close' : isTa ? 'புகார் பதிவு' : 'Report Missing'}
              </button>
            )}
          </div>

          {showMissingForm && onAddMissingPerson && (
            <form
              onSubmit={handleMissingSubmit}
              className="p-4 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={missingName}
                  onChange={(e) => setMissingName(e.target.value)}
                  placeholder="Missing person's full name"
                  className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1}
                    max={110}
                    required
                    value={missingAge}
                    onChange={(e) => setMissingAge(Number(e.target.value))}
                    placeholder="Age"
                    className="px-3 py-1.5 text-xs font-mono-tabular border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    required
                    value={missingPhone}
                    onChange={(e) => setMissingPhone(e.target.value)}
                    placeholder="Family phone"
                    className="px-3 py-1.5 text-xs font-mono-tabular border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <select
                value={missingLastSeen}
                onChange={(e) => setMissingLastSeen(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                {village.riskZones.map((z) => (
                  <option key={z.id} value={z.name}>
                    Last seen: {z.name}
                  </option>
                ))}
                <option value={village.name}>Last seen: {village.name}</option>
              </select>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={missingDescription}
                  onChange={(e) => setMissingDescription(e.target.value)}
                  placeholder="Clothing, mobility details, last known activity..."
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 dark:tp-accent-btn rounded hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  Log Report
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {missingPersons.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No missing-person reports active for {village.name}.
              </div>
            ) : (
              missingPersons.map((mp) => (
                <div key={mp.id} className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {mp.personName} ({mp.age} yrs)
                        </span>
                        <StatusBadge
                          label={mp.status}
                          tone={
                            mp.status === 'Missing'
                              ? 'Critical'
                              : mp.status === 'Search Active'
                                ? 'High'
                                : 'Clear'
                          }
                        />
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                        Last seen: {mp.lastSeenLocation} · {mp.reporterPhone} · {mp.reportedAt}
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300">{mp.description}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onLocateCoords(mp.coords, `Last Seen: ${mp.personName}`)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                    >
                      <MapPin className="w-3 h-3" />
                      Locate
                    </button>
                  </div>

                  {onUpdateMissingStatus && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['Missing', 'Search Active', 'Located Safe'] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => onUpdateMissingStatus(village.id, mp.id, status)}
                          className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                            mp.status === status
                              ? 'bg-slate-900 dark:bg-cyan-600 border-slate-900 dark:border-cyan-500 text-white'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                          }`}
                        >
                          {status}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
