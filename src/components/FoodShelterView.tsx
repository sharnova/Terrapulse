import React, { useMemo, useState } from 'react';
import {
  Utensils,
  Home,
  MapPin,
  CheckCircle2,
  Users,
  Droplets,
  LifeBuoy,
} from 'lucide-react';
import { FoodShelterAllocation, RuralVillage } from '../types/disaster';
import { StatusBadge } from './StatusBadge';
import foodShelterCampImg from '../assets/images/food_shelter_camp_1796107213665.jpg';
import dryRationWaterImg from '../assets/images/dry_ration_water_packs_1796107216688.jpg';
import reliefBoatEvacImg from '../assets/images/relief_boat_evacuation_1796107215650.jpg';

interface FoodShelterViewProps {
  village: RuralVillage;
  onAllocateFoodShelter: (
    villageId: string,
    allocation: FoodShelterAllocation
  ) => void;
  onLocateCoords: (coords: [number, number], label: string) => void;
}

const SHELTER_TYPES = [
  'Elevated Concrete Relief Camp Bed',
  'School Upper-Floor Cot',
  'Waterproof Family Tent Unit',
  'Medical / Elderly Priority Bed',
];

const FOOD_PLANS = [
  'Hot Community Kitchen Meals (3x/day)',
  '7-Day Dry Ration & Rice Pack',
  'Safe Drinking Water + ORS Pack',
  'Infant & Maternal Nutrition Pack',
];

export const FoodShelterView: React.FC<FoodShelterViewProps> = ({
  village,
  onAllocateFoodShelter,
  onLocateCoords,
}) => {
  const shelters = useMemo(
    () => village.facilities.filter((f) => f.type === 'Relief Shelter'),
    [village.facilities]
  );

  const [selectedShelterId, setSelectedShelterId] = useState<string>(
    shelters[0]?.id || ''
  );
  const [shelterType, setShelterType] = useState<string>(SHELTER_TYPES[0]);
  const [foodPlan, setFoodPlan] = useState<string>(FOOD_PLANS[0]);
  const [householdOrWard, setHouseholdOrWard] = useState<string>(
    village.riskZones[0]?.name || village.name
  );
  const [peopleCount, setPeopleCount] = useState<number>(6);
  const [mealPacksCount, setMealPacksCount] = useState<number>(12);
  const [imgErrors, setImgErrors] = useState<{
    camp: boolean;
    ration: boolean;
    boat: boolean;
  }>({ camp: false, ration: false, boat: false });

  const activeShelter =
    shelters.find((s) => s.id === selectedShelterId) || shelters[0];

  const foodResource = village.resources.find(
    (r) => r.category === 'Food & Water Supplies'
  );
  const foodRemaining = foodResource
    ? Math.max(0, foodResource.totalAvailable - foodResource.assignedCount)
    : 0;

  const totalBedsOpen = shelters.reduce(
    (sum, s) => sum + Math.max(0, s.capacityTotal - s.capacityUsed),
    0
  );

  const allocations = village.foodShelterAllocations || [];

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShelter || !householdOrWard.trim()) return;

    onAllocateFoodShelter(village.id, {
      id: `fs-${Date.now()}`,
      householdOrWard: householdOrWard.trim(),
      shelterId: activeShelter.id,
      shelterName: activeShelter.name,
      shelterType,
      foodPlan,
      peopleCount: Math.max(1, Number(peopleCount) || 1),
      mealPacksCount: Math.max(1, Number(mealPacksCount) || 1),
      allocatedAt: 'Just now',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Food/Shelter Totals */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden tp-card-3d">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Food & Shelter Selection — {village.name}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Select elevated relief shelters, community kitchen meal plans, and dry ration packs for displaced households.
            </p>
          </div>
          {village.nearRiverLabel && (
            <StatusBadge label={village.nearRiverLabel} tone="Water" />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-4 sm:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Available Shelter Beds
            </div>
            <div className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400 font-mono-tabular">
              {totalBedsOpen.toLocaleString()}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Across {shelters.length} nearby relief camp(s)
            </div>
          </div>

          <div className="p-4 sm:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Food & Water Packs Remaining
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
              {foodRemaining.toLocaleString()}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {foodResource?.name || 'Emergency Rations & Water'}
            </div>
          </div>

          <div className="p-4 sm:px-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Confirmed Allocations
            </div>
            <div className="mt-1 text-2xl font-bold text-cyan-700 dark:text-cyan-400 font-mono-tabular">
              {allocations.length}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Live food & shelter assignments
            </div>
          </div>
        </div>
      </div>

      {/* Visual Shelter Camp, Food Ration & Boat Evacuation Gallery */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden tp-card-3d">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Home className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Field Relief Camp, Ration Stockpile & Evacuation Pier Visuals
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Standard Tamil Nadu EOC Relief Setup Reference
          </span>
        </div>

        <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Primary 16:9 Elevated Relief Shelter Photo */}
          <div className="lg:col-span-7 relative aspect-video rounded-lg overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-700">
            {imgErrors.camp ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-slate-200 p-6 text-center">
                <Home className="w-10 h-10 text-emerald-400 mb-2" />
                <p className="text-sm font-semibold">
                  Elevated Concrete Relief Shelter & Community Kitchen
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {activeShelter?.name || 'Primary Flood Shelter'} · {totalBedsOpen} beds open
                </p>
              </div>
            ) : (
              <img
                src={foodShelterCampImg}
                alt="Elevated Tamil Nadu concrete flood relief shelter and community kitchen with drinking water tanks and solar lighting at dusk"
                referrerPolicy="no-referrer"
                onError={() => setImgErrors((p) => ({ ...p, camp: true }))}
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-4 text-white">
              <div className="text-sm font-semibold">
                {activeShelter?.name || 'Elevated Flood Relief Camp & Community Kitchen'}
              </div>
              <div className="text-xs text-slate-200 mt-0.5 font-mono-tabular">
                {totalBedsOpen.toLocaleString()} elevated beds open · Hot meals, solar lighting & safe water tanks
              </div>
            </div>
          </div>

          {/* Secondary 4:3 Ration Stockpile & Boat Pier Photos */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
            <div className="relative aspect-4/3 lg:aspect-16/7 rounded-lg overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-700">
              {imgErrors.ration ? (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-slate-200 p-4 text-center">
                  <Droplets className="w-8 h-8 text-cyan-400 mb-1.5" />
                  <p className="text-xs font-semibold">Dry Rations & Clean Water Stockpile</p>
                </div>
              ) : (
                <img
                  src={dryRationWaterImg}
                  alt="Organized disaster relief warehouse stocked with rice sacks, sealed dry food ration boxes, and clean drinking water jerrycans"
                  referrerPolicy="no-referrer"
                  onError={() => setImgErrors((p) => ({ ...p, ration: true }))}
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3 text-white">
                <div className="text-xs font-semibold">
                  Dry Rations, Rice & Clean Water Depot
                </div>
                <div className="text-[11px] text-slate-200 font-mono-tabular">
                  {foodRemaining.toLocaleString()} ration & ORS packs ready for dispatch
                </div>
              </div>
            </div>

            <div className="relative aspect-4/3 lg:aspect-16/7 rounded-lg overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-700">
              {imgErrors.boat ? (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-slate-200 p-4 text-center">
                  <LifeBuoy className="w-8 h-8 text-amber-400 mb-1.5" />
                  <p className="text-xs font-semibold">Rescue Boat Ration Supply Pier</p>
                </div>
              ) : (
                <img
                  src={reliefBoatEvacImg}
                  alt="Orange inflatable disaster rescue boat unloading emergency food and drinking water supplies at an elevated riverside pier"
                  referrerPolicy="no-referrer"
                  onError={() => setImgErrors((p) => ({ ...p, boat: true }))}
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3 text-white">
                <div className="text-xs font-semibold">
                  Boat Corridor Evacuation & Supply Pier
                </div>
                <div className="text-[11px] text-slate-200 font-mono-tabular">
                  Last-mile food & medical drop to cut-off river wards
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: Selection Form + Available Relief Shelters */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Selection Form */}
        <form
          onSubmit={handleConfirm}
          className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 tp-card-3d"
        >
          <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
            <Utensils className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Assign Food Ration & Relief Shelter
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Select Relief Shelter / Camp
              </label>
              <select
                value={activeShelter?.id || ''}
                onChange={(e) => setSelectedShelterId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
              >
                {shelters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({Math.max(0, s.capacityTotal - s.capacityUsed)} beds free · {s.distanceKm} km)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Select Shelter Accommodation Type
              </label>
              <select
                value={shelterType}
                onChange={(e) => setShelterType(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
              >
                {SHELTER_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Select Food & Water Package
              </label>
              <select
                value={foodPlan}
                onChange={(e) => setFoodPlan(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
              >
                {FOOD_PLANS.map((plan) => (
                  <option key={plan} value={plan}>
                    {plan}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Household / Village Ward
              </label>
              <input
                type="text"
                required
                value={householdOrWard}
                onChange={(e) => setHouseholdOrWard(e.target.value)}
                placeholder="e.g. Ward 4 Riverside Families"
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                People / Shelter Beds Needed
              </label>
              <input
                type="number"
                min={1}
                max={200}
                required
                value={peopleCount}
                onChange={(e) => setPeopleCount(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono-tabular border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Food & Water Packs to Issue
              </label>
              <input
                type="number"
                min={1}
                max={500}
                required
                value={mealPacksCount}
                onChange={(e) => setMealPacksCount(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono-tabular border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Updates shelter capacity and food stock across TerraPulse automatically.
            </span>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md tp-accent-btn transition-colors whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Confirm Food & Shelter Selection
            </button>
          </div>
        </form>

        {/* Nearby Relief Shelters Picker */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden tp-card-3d">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Nearby Relief Shelters & Kitchens
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
              {shelters.length} camps
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {shelters.map((shelter) => {
              const openBeds = Math.max(0, shelter.capacityTotal - shelter.capacityUsed);
              const isSelected = activeShelter?.id === shelter.id;
              return (
                <div
                  key={shelter.id}
                  className={`p-4 space-y-2 transition-colors ${
                    isSelected
                      ? 'bg-cyan-50/70 dark:bg-cyan-950/30'
                      : 'bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Home className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {shelter.name}
                      </span>
                    </div>
                    <StatusBadge
                      label={`${openBeds} beds free`}
                      tone={openBeds > 50 ? 'Clear' : 'High'}
                    />
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-400 font-mono-tabular">
                    {shelter.distanceKm} km away · {shelter.capacityUsed}/{shelter.capacityTotal} occupied · {shelter.routeStatus}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedShelterId(shelter.id)}
                      className={`px-3 py-1 text-xs font-medium rounded cursor-pointer ${
                        isSelected
                          ? 'tp-accent-btn font-semibold'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {isSelected ? 'Selected Camp' : 'Select This Camp'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onLocateCoords(shelter.coords, shelter.name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Locate
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Confirmed Food & Shelter Allocations Log */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden tp-card-3d">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-600 dark:text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Confirmed Food & Shelter Assignments
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            {allocations.length} records
          </span>
        </div>

        {allocations.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No food & shelter selections logged for {village.name} yet. Use the selector above to assign beds and meal packs.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {allocations.map((item) => (
              <div
                key={item.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.householdOrWard} &rarr; {item.shelterName}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    {item.shelterType} · {item.foodPlan}
                  </div>
                </div>
                <div className="text-xs font-mono-tabular text-slate-700 dark:text-slate-300">
                  {item.peopleCount} beds · {item.mealPacksCount} food packs · {item.allocatedAt}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
